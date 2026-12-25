package app.spliz.service;

import app.spliz.dto.*;

import java.util.List;
import java.util.UUID;

public interface GroupService {

    GroupResponse createGroup(CreateGroupRequest request, UUID currentUserId);

    List<GroupResponse> getUserGroups(UUID currentUserId);

    List<GroupResponse> getArchivedGroups(UUID currentUserId);

    GroupResponse restoreGroup(UUID groupId, UUID currentUserId);

    GroupInviteLinkResponse getOrCreateInviteLink(UUID groupId, UUID currentUserId);

    GroupInviteLinkResponse previewInviteLink(String code);

    GroupResponse joinByInviteLink(String code, UUID currentUserId);

    GroupResponse getGroupDetails(UUID groupId, UUID currentUserId);

    GroupResponse updateGroup(UUID groupId, UpdateGroupRequest request, UUID currentUserId);

    void archiveGroup(UUID groupId, UUID currentUserId);

    List<GroupMemberResponse> getGroupMembers(UUID groupId, UUID currentUserId);

    GroupMemberResponse addMember(UUID groupId, AddMemberRequest request, UUID currentUserId);

    void removeMember(UUID groupId, UUID memberOrUserId, UUID currentUserId);

    GroupMemberResponse updateMemberRole(UUID groupId, UUID memberOrUserId, UpdateMemberRoleRequest request, UUID currentUserId);
}
