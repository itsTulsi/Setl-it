package app.spliz.service.impl;

import app.spliz.dto.*;
import app.spliz.entity.Group;
import app.spliz.entity.GroupInvitation;
import app.spliz.entity.GroupInviteLink;
import app.spliz.entity.GroupMember;
import app.spliz.entity.User;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.InvitationStatus;
import app.spliz.event.AppEvent;
import app.spliz.exception.BadRequestException;
import app.spliz.exception.DuplicateResourceException;
import app.spliz.exception.ForbiddenException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.FriendRequestRepository;
import app.spliz.repository.GroupInvitationRepository;
import app.spliz.repository.GroupInviteLinkRepository;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.repository.UserRepository;
import app.spliz.service.GroupService;
import app.spliz.service.SseEmitterService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@Transactional
public class GroupServiceImpl implements GroupService {

    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final UserRepository userRepository;
    private final FriendRequestRepository friendRequestRepository;
    private final GroupInvitationRepository groupInvitationRepository;
    private final GroupInviteLinkRepository groupInviteLinkRepository;
    private final app.spliz.service.ActivityLogService activityLogService;
    private final SseEmitterService sseEmitterService;

    public GroupServiceImpl(
            GroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            UserRepository userRepository,
            FriendRequestRepository friendRequestRepository,
            GroupInvitationRepository groupInvitationRepository,
            GroupInviteLinkRepository groupInviteLinkRepository,
            app.spliz.service.ActivityLogService activityLogService,
            SseEmitterService sseEmitterService) {
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.userRepository = userRepository;
        this.friendRequestRepository = friendRequestRepository;
        this.groupInvitationRepository = groupInvitationRepository;
        this.groupInviteLinkRepository = groupInviteLinkRepository;
        this.activityLogService = activityLogService;
        this.sseEmitterService = sseEmitterService;
    }

    @Override
    public GroupResponse createGroup(CreateGroupRequest request, UUID currentUserId) {
        User creator = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + currentUserId));

        String name = request.getName().trim();
        String description = request.getDescription() != null ? request.getDescription().trim() : null;
        String emoji = request.getEmoji() != null && !request.getEmoji().isBlank() ? request.getEmoji().trim() : "👥";

        Group group = new Group(name, description, emoji, creator);
        Group savedGroup = groupRepository.save(group);

        GroupMember ownerMember = new GroupMember(savedGroup, creator, GroupRole.OWNER);
        GroupMember savedOwnerMember = groupMemberRepository.save(ownerMember);

        activityLogService.log(savedGroup, creator, "GROUP_CREATED", "GROUP", savedGroup.getId(), "Created group '" + savedGroup.getName() + "'");

        sseEmitterService.sendToUser(currentUserId, AppEvent.of("group.created", savedGroup.getId(), savedGroup.getId(), currentUserId));

        GroupMemberResponse ownerResponse = mapToMemberResponse(savedOwnerMember);
        return mapToGroupResponse(savedGroup, GroupRole.OWNER, 1, List.of(ownerResponse));
    }

    @Override
    @Transactional(readOnly = true)
    public List<GroupResponse> getUserGroups(UUID currentUserId) {
        List<Group> activeGroups = groupRepository.findActiveGroupsByUserId(currentUserId);

        return activeGroups.stream().map(group -> {
            GroupMember membership = groupMemberRepository
                    .findByGroup_IdAndUser_IdAndLeftAtIsNull(group.getId(), currentUserId)
                    .orElse(null);
            GroupRole role = membership != null ? membership.getRole() : GroupRole.MEMBER;
            int count = groupMemberRepository.countByGroup_IdAndLeftAtIsNull(group.getId());
            return mapToGroupResponse(group, role, count, null);
        }).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<GroupResponse> getArchivedGroups(UUID currentUserId) {
        List<Group> archived = groupRepository.findArchivedGroupsByUserId(currentUserId);
        return archived.stream().map(group -> {
            GroupMember membership = groupMemberRepository
                    .findByGroup_IdAndUser_IdAndLeftAtIsNull(group.getId(), currentUserId)
                    .orElse(null);
            GroupRole role = membership != null ? membership.getRole() : GroupRole.MEMBER;
            int count = groupMemberRepository.countByGroup_IdAndLeftAtIsNull(group.getId());
            return mapToGroupResponse(group, role, count, null);
        }).toList();
    }

    @Override
    public GroupResponse restoreGroup(UUID groupId, UUID currentUserId) {
        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository
                .findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        if (caller.getRole() != GroupRole.OWNER) {
            throw new ForbiddenException("Only the group owner can restore an archived group");
        }

        group.setArchivedAt(null);
        group.setUpdatedAt(Instant.now());
        Group restored = groupRepository.save(group);
        int count = groupMemberRepository.countByGroup_IdAndLeftAtIsNull(groupId);
        activityLogService.log(restored, caller.getUser(), "GROUP_RESTORED", "GROUP", restored.getId(), "Restored group '" + restored.getName() + "'");
        return mapToGroupResponse(restored, caller.getRole(), count, null);
    }

    @Override
    public GroupInviteLinkResponse getOrCreateInviteLink(UUID groupId, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));
        GroupMember caller = groupMemberRepository
                .findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));
        if (caller.getRole() != GroupRole.OWNER && caller.getRole() != GroupRole.ADMIN) {
            throw new ForbiddenException("Only group owners and admins can generate invite links");
        }

        GroupInviteLink link = groupInviteLinkRepository
                .findFirstByGroup_IdAndRevokedAtIsNullOrderByCreatedAtDesc(groupId)
                .orElseGet(() -> {
                    String code = UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
                    return groupInviteLinkRepository.save(new GroupInviteLink(group, code, caller.getUser()));
                });

        int count = groupMemberRepository.countByGroup_IdAndLeftAtIsNull(groupId);
        return new GroupInviteLinkResponse(link.getCode(), group.getId(), group.getName(), group.getEmoji(), count, link.getCreatedAt());
    }

    @Override
    @Transactional(readOnly = true)
    public GroupInviteLinkResponse previewInviteLink(String code) {
        GroupInviteLink link = groupInviteLinkRepository.findByCodeIgnoreCaseAndRevokedAtIsNull(code.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Invite link not found or expired"));
        Group group = link.getGroup();
        if (group.getArchivedAt() != null) {
            throw new ResourceNotFoundException("This group is archived");
        }
        int count = groupMemberRepository.countByGroup_IdAndLeftAtIsNull(group.getId());
        return new GroupInviteLinkResponse(link.getCode(), group.getId(), group.getName(), group.getEmoji(), count, link.getCreatedAt());
    }

    @Override
    public GroupResponse joinByInviteLink(String code, UUID currentUserId) {
        GroupInviteLink link = groupInviteLinkRepository.findByCodeIgnoreCaseAndRevokedAtIsNull(code.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Invite link not found or expired"));
        Group group = link.getGroup();
        if (group.getArchivedAt() != null) {
            throw new BadRequestException("Cannot join an archived group", "code", "Group archived");
        }
        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Optional<GroupMember> existing = groupMemberRepository.findByGroup_IdAndUser_Id(group.getId(), currentUserId);
        GroupMember member;
        if (existing.isPresent()) {
            member = existing.get();
            if (member.getLeftAt() != null) {
                member.setLeftAt(null);
                member.setRole(GroupRole.MEMBER);
                member = groupMemberRepository.save(member);
            }
        } else {
            member = groupMemberRepository.save(new GroupMember(group, user, GroupRole.MEMBER));
            activityLogService.log(group, user, "MEMBER_JOINED", "GROUP_MEMBER", member.getId(), user.getDisplayName() + " joined via invite link");
            sseEmitterService.sendToGroup(group.getId(), AppEvent.of("group.member.joined", member.getId(), group.getId(), currentUserId));
        }

        int count = groupMemberRepository.countByGroup_IdAndLeftAtIsNull(group.getId());
        return mapToGroupResponse(group, member.getRole(), count, null);
    }

    @Override
    @Transactional(readOnly = true)
    public GroupResponse getGroupDetails(UUID groupId, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember currentMember = groupMemberRepository
                .findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        List<GroupMember> activeMembers = groupMemberRepository
                .findByGroup_IdAndLeftAtIsNullOrderByJoinedAtAsc(groupId);

        List<GroupMemberResponse> memberResponses = activeMembers.stream()
                .map(this::mapToMemberResponse)
                .toList();

        return mapToGroupResponse(group, currentMember.getRole(), activeMembers.size(), memberResponses);
    }

    @Override
    public GroupResponse updateGroup(UUID groupId, UpdateGroupRequest request, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember currentMember = groupMemberRepository
                .findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        if (currentMember.getRole() != GroupRole.OWNER && currentMember.getRole() != GroupRole.ADMIN) {
            throw new ForbiddenException("Only group owners and admins can update group details");
        }

        if (request.getName() != null && !request.getName().isBlank()) {
            group.setName(request.getName().trim());
        }
        if (request.getDescription() != null) {
            group.setDescription(request.getDescription().trim());
        }
        if (request.getEmoji() != null) {
            group.setEmoji(request.getEmoji().trim());
        }
        group.setUpdatedAt(Instant.now());

        Group updatedGroup = groupRepository.save(group);
        int memberCount = groupMemberRepository.countByGroup_IdAndLeftAtIsNull(groupId);

        activityLogService.log(updatedGroup, currentMember.getUser(), "GROUP_UPDATED", "GROUP", updatedGroup.getId(), "Updated group details");

        sseEmitterService.sendToGroup(groupId, AppEvent.of("group.updated", updatedGroup.getId(), groupId, currentUserId));

        return mapToGroupResponse(updatedGroup, currentMember.getRole(), memberCount, null);
    }

    @Override
    public void archiveGroup(UUID groupId, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember currentMember = groupMemberRepository
                .findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        if (currentMember.getRole() != GroupRole.OWNER) {
            throw new ForbiddenException("Only the group owner can delete or archive the group");
        }

        group.setArchivedAt(Instant.now());
        groupRepository.save(group);

        activityLogService.log(group, currentMember.getUser(), "GROUP_ARCHIVED", "GROUP", group.getId(), "Archived group '" + group.getName() + "'");
        sseEmitterService.sendToGroup(groupId, AppEvent.of("group.archived", group.getId(), groupId, currentUserId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<GroupMemberResponse> getGroupMembers(UUID groupId, UUID currentUserId) {
        groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        return groupMemberRepository.findByGroup_IdAndLeftAtIsNullOrderByJoinedAtAsc(groupId).stream()
                .map(this::mapToMemberResponse)
                .toList();
    }

    @Override
    public GroupMemberResponse addMember(UUID groupId, AddMemberRequest request, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        if (caller.getRole() != GroupRole.OWNER && caller.getRole() != GroupRole.ADMIN) {
            throw new ForbiddenException("Only group owners and admins can add members to the group");
        }

        User targetUser;
        if (request.getUserId() != null) {
            targetUser = userRepository.findById(request.getUserId())
                    .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + request.getUserId()));
        } else if (request.getEmail() != null && !request.getEmail().isBlank()) {
            String normalizedEmail = request.getEmail().trim().toLowerCase();
            targetUser = userRepository.findByEmail(normalizedEmail)
                    .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + request.getEmail()));
        } else {
            throw new BadRequestException("Must provide either userId or email", "userId", "Required");
        }

        if (targetUser.getId().equals(currentUserId)) {
            throw new BadRequestException("You cannot add yourself to a group", "userId", "Cannot add self");
        }

        Optional<GroupMember> existingMemberOpt = groupMemberRepository.findByGroup_IdAndUser_Id(groupId, targetUser.getId());
        GroupRole requestedRole = request.getRole() != null ? request.getRole() : GroupRole.MEMBER;

        if (existingMemberOpt.isPresent() && existingMemberOpt.get().getLeftAt() == null) {
            throw new DuplicateResourceException("User is already an active member of this group", "userId", "Already a member");
        }

        // Check friendship: accepted friend may be directly added; non-friend receives pending invitation
        boolean isFriend = friendRequestRepository.areFriends(currentUserId, targetUser.getId());

        if (isFriend) {
            GroupMember savedMember;
            if (existingMemberOpt.isPresent()) {
                GroupMember existing = existingMemberOpt.get();
                existing.setLeftAt(null);
                existing.setJoinedAt(Instant.now());
                existing.setRole(requestedRole);
                savedMember = groupMemberRepository.save(existing);
            } else {
                GroupMember newMember = new GroupMember(group, targetUser, requestedRole);
                savedMember = groupMemberRepository.save(newMember);
            }

            // Resolve any existing pending invitation
            groupInvitationRepository.findByGroup_IdAndInvitee_IdAndStatus(groupId, targetUser.getId(), InvitationStatus.PENDING)
                    .ifPresent(inv -> {
                        inv.setStatus(InvitationStatus.ACCEPTED);
                        inv.setRespondedAt(Instant.now());
                        groupInvitationRepository.save(inv);
                    });

            activityLogService.log(group, caller.getUser(), "MEMBER_ADDED", "GROUP_MEMBER", savedMember.getId(), "Added " + targetUser.getDisplayName() + " to group");

            sseEmitterService.sendToGroup(groupId, AppEvent.of("group.member.added", savedMember.getId(), groupId, currentUserId));
            sseEmitterService.sendToUser(targetUser.getId(), AppEvent.of("group.member.added", savedMember.getId(), groupId, currentUserId));

            return mapToMemberResponse(savedMember);
        } else {
            // Non-friend: create pending invitation instead of direct membership
            if (groupInvitationRepository.existsByGroup_IdAndInvitee_IdAndStatus(groupId, targetUser.getId(), InvitationStatus.PENDING)) {
                throw new DuplicateResourceException("Pending invitation already exists for this user", "userId", "Already invited");
            }

            Instant expiresAt = Instant.now().plus(7, ChronoUnit.DAYS);
            GroupInvitation invitation = new GroupInvitation(group, caller.getUser(), targetUser, expiresAt);
            invitation.setStatus(InvitationStatus.PENDING);
            GroupInvitation savedInvitation = groupInvitationRepository.save(invitation);

            activityLogService.log(group, caller.getUser(), "INVITATION_SENT", "GROUP_INVITATION", savedInvitation.getId(), "Sent group invitation to " + targetUser.getDisplayName());

            sseEmitterService.sendToUser(targetUser.getId(), AppEvent.of("group.invitation.created", savedInvitation.getId(), groupId, currentUserId));
            sseEmitterService.sendToUser(currentUserId, AppEvent.of("group.invitation.created", savedInvitation.getId(), groupId, currentUserId));

            return new GroupMemberResponse(
                    null,
                    targetUser.getId(),
                    targetUser.getDisplayName(),
                    targetUser.getEmail(),
                    requestedRole,
                    null,
                    null,
                    true,
                    savedInvitation.getId(),
                    InvitationStatus.PENDING
            );
        }
    }

    @Override
    public void removeMember(UUID groupId, UUID memberOrUserId, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        // Match by GroupMember id OR target User id
        Optional<GroupMember> targetOpt = groupMemberRepository.findById(memberOrUserId)
                .filter(m -> m.getGroup().getId().equals(groupId) && m.getLeftAt() == null);
        if (targetOpt.isEmpty()) {
            targetOpt = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, memberOrUserId);
        }

        GroupMember targetMember = targetOpt.orElseThrow(() ->
                new ResourceNotFoundException("Active member not found in this group with id: " + memberOrUserId));

        boolean isSelfRemoval = targetMember.getUser().getId().equals(currentUserId);

        if (isSelfRemoval) {
            if (caller.getRole() == GroupRole.OWNER) {
                int activeCount = groupMemberRepository.countByGroup_IdAndLeftAtIsNull(groupId);
                if (activeCount > 1) {
                    throw new BadRequestException("Group owner cannot leave while other members exist in the group. Transfer ownership or archive the group.");
                }
            }
        } else {
            if (caller.getRole() == GroupRole.MEMBER) {
                throw new ForbiddenException("Regular members cannot remove other members from the group");
            }
            if (targetMember.getRole() == GroupRole.OWNER) {
                throw new ForbiddenException("Cannot remove the group owner");
            }
            if (caller.getRole() == GroupRole.ADMIN && targetMember.getRole() == GroupRole.ADMIN) {
                throw new ForbiddenException("Admins cannot remove other admins; only the owner can");
            }
        }

        targetMember.setLeftAt(Instant.now());
        groupMemberRepository.save(targetMember);

        activityLogService.log(
                group,
                caller.getUser(),
                isSelfRemoval ? "MEMBER_LEFT" : "MEMBER_REMOVED",
                "GROUP_MEMBER",
                targetMember.getId(),
                isSelfRemoval ? caller.getUser().getDisplayName() + " left the group" : "Removed " + targetMember.getUser().getDisplayName() + " from group"
        );

        sseEmitterService.sendToGroup(groupId, AppEvent.of("group.member.removed", targetMember.getId(), groupId, currentUserId));
        sseEmitterService.sendToUser(targetMember.getUser().getId(), AppEvent.of("group.member.removed", targetMember.getId(), groupId, currentUserId));
    }

    @Override
    public GroupMemberResponse updateMemberRole(UUID groupId, UUID memberOrUserId, UpdateMemberRoleRequest request, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        if (caller.getRole() != GroupRole.OWNER) {
            throw new ForbiddenException("Only the group owner can change member roles");
        }

        Optional<GroupMember> targetOpt = groupMemberRepository.findById(memberOrUserId)
                .filter(m -> m.getGroup().getId().equals(groupId) && m.getLeftAt() == null);
        if (targetOpt.isEmpty()) {
            targetOpt = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, memberOrUserId);
        }

        GroupMember targetMember = targetOpt.orElseThrow(() ->
                new ResourceNotFoundException("Active member not found in this group with id: " + memberOrUserId));

        if (targetMember.getUser().getId().equals(currentUserId)) {
            throw new BadRequestException("Owner role cannot be changed");
        }
        if (request.getRole() == GroupRole.OWNER) {
            throw new BadRequestException("Cannot assign OWNER role via role update");
        }

        targetMember.setRole(request.getRole());
        GroupMember savedMember = groupMemberRepository.save(targetMember);

        activityLogService.log(
                group,
                caller.getUser(),
                "MEMBER_ROLE_UPDATED",
                "GROUP_MEMBER",
                savedMember.getId(),
                "Updated role of " + targetMember.getUser().getDisplayName() + " to " + request.getRole()
        );

        return mapToMemberResponse(savedMember);
    }

    private GroupResponse mapToGroupResponse(Group group, GroupRole currentUserRole, int memberCount, List<GroupMemberResponse> members) {
        return new GroupResponse(
                group.getId(),
                group.getName(),
                group.getDescription(),
                group.getEmoji(),
                group.getOwner().getId(),
                group.getOwner().getDisplayName(),
                currentUserRole,
                memberCount,
                members,
                group.getCreatedAt(),
                group.getUpdatedAt(),
                group.getArchivedAt()
        );
    }

    private GroupMemberResponse mapToMemberResponse(GroupMember member) {
        GroupMemberResponse res = new GroupMemberResponse(
                member.getId(),
                member.getUser().getId(),
                member.getUser().getDisplayName(),
                member.getUser().getEmail(),
                member.getRole(),
                member.getJoinedAt(),
                member.getLeftAt()
        );
        res.setUpiId(member.getUser().getUpiId());
        return res;
    }
}
