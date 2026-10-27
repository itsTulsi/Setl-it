package app.spliz.dto;

import app.spliz.entity.enums.InvitationStatus;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class GroupInvitationResponse {

    private UUID id;
    private UUID groupId;
    private String groupName;
    private String groupEmoji;
    private String groupDescription;
    private UUID inviterId;
    private String inviterName;
    private UUID inviteeId;
    private String inviteeName;
    private String inviteeEmail;
    private InvitationStatus status;
    private Instant expiresAt;
    private Instant createdAt;
    private Instant respondedAt;

    public GroupInvitationResponse() {
    }

    public GroupInvitationResponse(
            UUID id, UUID groupId, String groupName, String groupEmoji, String groupDescription,
            UUID inviterId, String inviterName,
            UUID inviteeId, String inviteeName, String inviteeEmail,
            InvitationStatus status, Instant expiresAt, Instant createdAt, Instant respondedAt) {
        this.id = id;
        this.groupId = groupId;
        this.groupName = groupName;
        this.groupEmoji = groupEmoji;
        this.groupDescription = groupDescription;
        this.inviterId = inviterId;
        this.inviterName = inviterName;
        this.inviteeId = inviteeId;
        this.inviteeName = inviteeName;
        this.inviteeEmail = inviteeEmail;
        this.status = status;
        this.expiresAt = expiresAt;
        this.createdAt = createdAt;
        this.respondedAt = respondedAt;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getGroupId() {
        return groupId;
    }

    public void setGroupId(UUID groupId) {
        this.groupId = groupId;
    }

    public String getGroupName() {
        return groupName;
    }

    public void setGroupName(String groupName) {
        this.groupName = groupName;
    }

    public String getGroupEmoji() {
        return groupEmoji;
    }

    public void setGroupEmoji(String groupEmoji) {
        this.groupEmoji = groupEmoji;
    }

    public String getGroupDescription() {
        return groupDescription;
    }

    public void setGroupDescription(String groupDescription) {
        this.groupDescription = groupDescription;
    }

    public UUID getInviterId() {
        return inviterId;
    }

    public void setInviterId(UUID inviterId) {
        this.inviterId = inviterId;
    }

    public String getInviterName() {
        return inviterName;
    }

    public void setInviterName(String inviterName) {
        this.inviterName = inviterName;
    }

    public UUID getInviteeId() {
        return inviteeId;
    }

    public void setInviteeId(UUID inviteeId) {
        this.inviteeId = inviteeId;
    }

    public String getInviteeName() {
        return inviteeName;
    }

    public void setInviteeName(String inviteeName) {
        this.inviteeName = inviteeName;
    }

    public String getInviteeEmail() {
        return inviteeEmail;
    }

    public void setInviteeEmail(String inviteeEmail) {
        this.inviteeEmail = inviteeEmail;
    }

    public InvitationStatus getStatus() {
        return status;
    }

    public void setStatus(InvitationStatus status) {
        this.status = status;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(Instant expiresAt) {
        this.expiresAt = expiresAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getRespondedAt() {
        return respondedAt;
    }

    public void setRespondedAt(Instant respondedAt) {
        this.respondedAt = respondedAt;
    }
}
