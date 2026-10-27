package app.spliz.service;

import app.spliz.dto.CreateInvitationRequest;
import app.spliz.dto.GroupInvitationResponse;

import java.util.List;
import java.util.UUID;

public interface GroupInvitationService {

    GroupInvitationResponse createInvitation(UUID groupId, CreateInvitationRequest request, UUID currentUserId);

    List<GroupInvitationResponse> getGroupInvitations(UUID groupId, UUID currentUserId);

    List<GroupInvitationResponse> getUserInvitations(String direction, UUID currentUserId);

    GroupInvitationResponse acceptInvitation(UUID invitationId, UUID currentUserId);

    GroupInvitationResponse declineInvitation(UUID invitationId, UUID currentUserId);

    void cancelInvitation(UUID invitationId, UUID currentUserId);
}
