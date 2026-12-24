package app.spliz.service.impl;

import app.spliz.dto.CreateInvitationRequest;
import app.spliz.dto.GroupInvitationResponse;
import app.spliz.entity.Group;
import app.spliz.entity.GroupInvitation;
import app.spliz.entity.GroupMember;
import app.spliz.entity.User;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.InvitationStatus;
import app.spliz.event.AppEvent;
import app.spliz.exception.BadRequestException;
import app.spliz.exception.DuplicateResourceException;
import app.spliz.exception.ForbiddenException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.GroupInvitationRepository;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.repository.UserRepository;
import app.spliz.service.GroupInvitationService;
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
public class GroupInvitationServiceImpl implements GroupInvitationService {

    private final GroupInvitationRepository groupInvitationRepository;
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final UserRepository userRepository;
    private final app.spliz.service.ActivityLogService activityLogService;
    private final SseEmitterService sseEmitterService;

    public GroupInvitationServiceImpl(
            GroupInvitationRepository groupInvitationRepository,
            GroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            UserRepository userRepository,
            app.spliz.service.ActivityLogService activityLogService,
            SseEmitterService sseEmitterService) {
        this.groupInvitationRepository = groupInvitationRepository;
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.userRepository = userRepository;
        this.activityLogService = activityLogService;
        this.sseEmitterService = sseEmitterService;
    }

    @Override
    public GroupInvitationResponse createInvitation(UUID groupId, CreateInvitationRequest request, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        if (caller.getRole() != GroupRole.OWNER && caller.getRole() != GroupRole.ADMIN) {
            throw new ForbiddenException("Only group owners and admins can send invitations");
        }

        User targetUser;
        if (request.getInviteeUserId() != null) {
            targetUser = userRepository.findById(request.getInviteeUserId())
                    .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + request.getInviteeUserId()));
        } else if (request.getEmail() != null && !request.getEmail().isBlank()) {
            String normalizedEmail = request.getEmail().trim().toLowerCase();
            targetUser = userRepository.findByEmail(normalizedEmail)
                    .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + request.getEmail()));
        } else {
            throw new BadRequestException("Must provide either inviteeUserId or email", "inviteeUserId", "Required");
        }

        if (targetUser.getId().equals(currentUserId)) {
            throw new BadRequestException("You cannot invite yourself to a group", "inviteeUserId", "Cannot invite self");
        }

        if (groupMemberRepository.existsByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, targetUser.getId())) {
            throw new DuplicateResourceException("User is already an active member of this group", "inviteeUserId", "Already a member");
        }

        if (groupInvitationRepository.existsByGroup_IdAndInvitee_IdAndStatus(groupId, targetUser.getId(), InvitationStatus.PENDING)) {
            throw new DuplicateResourceException("A pending invitation already exists for this user", "inviteeUserId", "Already invited");
        }

        Instant expiresAt = Instant.now().plus(7, ChronoUnit.DAYS);
        GroupInvitation invitation = new GroupInvitation(group, caller.getUser(), targetUser, expiresAt);
        invitation.setStatus(InvitationStatus.PENDING);

        GroupInvitation saved = groupInvitationRepository.save(invitation);
        activityLogService.log(group, caller.getUser(), "INVITATION_SENT", "GROUP_INVITATION", saved.getId(), "Sent group invitation to " + targetUser.getDisplayName());

        sseEmitterService.sendToUser(targetUser.getId(), AppEvent.of("group.invitation.created", saved.getId(), groupId, currentUserId));
        sseEmitterService.sendToUser(currentUserId, AppEvent.of("group.invitation.created", saved.getId(), groupId, currentUserId));

        return mapToInvitationResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<GroupInvitationResponse> getGroupInvitations(UUID groupId, UUID currentUserId) {
        groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        if (caller.getRole() != GroupRole.OWNER && caller.getRole() != GroupRole.ADMIN) {
            throw new ForbiddenException("Only group owners and admins can view pending invitations");
        }

        return groupInvitationRepository.findByGroup_IdAndStatusOrderByCreatedAtDesc(groupId, InvitationStatus.PENDING).stream()
                .map(this::mapToInvitationResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<GroupInvitationResponse> getUserInvitations(String direction, UUID currentUserId) {
        if ("incoming".equalsIgnoreCase(direction)) {
            return groupInvitationRepository.findByInvitee_IdAndStatusOrderByCreatedAtDesc(currentUserId, InvitationStatus.PENDING).stream()
                    .map(this::mapToInvitationResponse)
                    .toList();
        } else {
            return groupInvitationRepository.findByInviter_IdAndStatusOrderByCreatedAtDesc(currentUserId, InvitationStatus.PENDING).stream()
                    .map(this::mapToInvitationResponse)
                    .toList();
        }
    }

    @Override
    public GroupInvitationResponse acceptInvitation(UUID invitationId, UUID currentUserId) {
        GroupInvitation invitation = groupInvitationRepository.findById(invitationId)
                .orElseThrow(() -> new ResourceNotFoundException("Group invitation not found with id: " + invitationId));

        if (!invitation.getInvitee().getId().equals(currentUserId)) {
            throw new ForbiddenException("You are not authorized to accept this invitation");
        }

        if (invitation.getStatus() != InvitationStatus.PENDING) {
            throw new BadRequestException("Invitation is no longer pending (current status: " + invitation.getStatus() + ")");
        }

        if (invitation.getExpiresAt().isBefore(Instant.now())) {
            invitation.setStatus(InvitationStatus.EXPIRED);
            invitation.setRespondedAt(Instant.now());
            groupInvitationRepository.save(invitation);
            throw new BadRequestException("Invitation has expired");
        }

        Group group = invitation.getGroup();
        if (group.getArchivedAt() != null) {
            throw new BadRequestException("Group has been archived");
        }

        // 1. Update invitation status to ACCEPTED
        invitation.setStatus(InvitationStatus.ACCEPTED);
        invitation.setRespondedAt(Instant.now());
        GroupInvitation savedInvitation = groupInvitationRepository.save(invitation);

        // 2. Add as GroupMember atomically
        Optional<GroupMember> existingMemberOpt = groupMemberRepository.findByGroup_IdAndUser_Id(group.getId(), currentUserId);
        GroupMember savedMember;
        if (existingMemberOpt.isPresent()) {
            GroupMember existing = existingMemberOpt.get();
            existing.setLeftAt(null);
            existing.setJoinedAt(Instant.now());
            existing.setRole(GroupRole.MEMBER);
            savedMember = groupMemberRepository.save(existing);
        } else {
            GroupMember newMember = new GroupMember(group, invitation.getInvitee(), GroupRole.MEMBER);
            savedMember = groupMemberRepository.save(newMember);
        }

        activityLogService.log(
                group,
                invitation.getInvitee(),
                "INVITATION_ACCEPTED",
                "GROUP_INVITATION",
                savedInvitation.getId(),
                invitation.getInvitee().getDisplayName() + " accepted invitation to join group"
        );

        sseEmitterService.sendToGroup(group.getId(), AppEvent.of("group.member.added", savedMember.getId(), group.getId(), currentUserId));
        sseEmitterService.sendToGroup(group.getId(), AppEvent.of("group.invitation.accepted", savedInvitation.getId(), group.getId(), currentUserId));
        sseEmitterService.sendToUser(currentUserId, AppEvent.of("group.invitation.accepted", savedInvitation.getId(), group.getId(), currentUserId));

        return mapToInvitationResponse(savedInvitation);
    }

    @Override
    public GroupInvitationResponse declineInvitation(UUID invitationId, UUID currentUserId) {
        GroupInvitation invitation = groupInvitationRepository.findById(invitationId)
                .orElseThrow(() -> new ResourceNotFoundException("Group invitation not found with id: " + invitationId));

        if (!invitation.getInvitee().getId().equals(currentUserId)) {
            throw new ForbiddenException("You are not authorized to decline this invitation");
        }

        if (invitation.getStatus() != InvitationStatus.PENDING) {
            throw new BadRequestException("Invitation is no longer pending (current status: " + invitation.getStatus() + ")");
        }

        invitation.setStatus(InvitationStatus.DECLINED);
        invitation.setRespondedAt(Instant.now());
        GroupInvitation saved = groupInvitationRepository.save(invitation);

        activityLogService.log(
                invitation.getGroup(),
                invitation.getInvitee(),
                "INVITATION_DECLINED",
                "GROUP_INVITATION",
                saved.getId(),
                invitation.getInvitee().getDisplayName() + " declined group invitation"
        );

        sseEmitterService.sendToUser(invitation.getInviter().getId(), AppEvent.of("group.invitation.declined", saved.getId(), invitation.getGroup().getId(), currentUserId));
        sseEmitterService.sendToUser(currentUserId, AppEvent.of("group.invitation.declined", saved.getId(), invitation.getGroup().getId(), currentUserId));

        return mapToInvitationResponse(saved);
    }

    @Override
    public void cancelInvitation(UUID invitationId, UUID currentUserId) {
        GroupInvitation invitation = groupInvitationRepository.findById(invitationId)
                .orElseThrow(() -> new ResourceNotFoundException("Group invitation not found with id: " + invitationId));

        boolean isInviter = invitation.getInviter().getId().equals(currentUserId);
        boolean isOwner = invitation.getGroup().getOwner().getId().equals(currentUserId);

        if (!isInviter && !isOwner) {
            throw new ForbiddenException("Only the inviter or group owner can cancel this invitation");
        }

        if (invitation.getStatus() != InvitationStatus.PENDING) {
            throw new BadRequestException("Only pending invitations can be cancelled");
        }

        invitation.setStatus(InvitationStatus.CANCELLED);
        invitation.setRespondedAt(Instant.now());
        groupInvitationRepository.save(invitation);

        User caller = userRepository.findById(currentUserId).orElse(invitation.getInviter());
        activityLogService.log(
                invitation.getGroup(),
                caller,
                "INVITATION_CANCELLED",
                "GROUP_INVITATION",
                invitation.getId(),
                "Cancelled group invitation for " + invitation.getInvitee().getDisplayName()
        );

        sseEmitterService.sendToUser(invitation.getInvitee().getId(), AppEvent.of("group.invitation.cancelled", invitation.getId(), invitation.getGroup().getId(), currentUserId));
        sseEmitterService.sendToUser(currentUserId, AppEvent.of("group.invitation.cancelled", invitation.getId(), invitation.getGroup().getId(), currentUserId));
    }

    private GroupInvitationResponse mapToInvitationResponse(GroupInvitation invitation) {
        return new GroupInvitationResponse(
                invitation.getId(),
                invitation.getGroup().getId(),
                invitation.getGroup().getName(),
                invitation.getGroup().getEmoji(),
                invitation.getGroup().getDescription(),
                invitation.getInviter().getId(),
                invitation.getInviter().getDisplayName(),
                invitation.getInvitee().getId(),
                invitation.getInvitee().getDisplayName(),
                invitation.getInvitee().getEmail(),
                invitation.getStatus(),
                invitation.getExpiresAt(),
                invitation.getCreatedAt(),
                invitation.getRespondedAt()
        );
    }
}
