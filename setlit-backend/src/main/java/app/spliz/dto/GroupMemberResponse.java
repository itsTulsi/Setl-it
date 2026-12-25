package app.spliz.dto;

import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.InvitationStatus;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class GroupMemberResponse {

    private UUID id;
    private UUID userId;
    private String name;
    private String email;
    private String upiId;
    private GroupRole role;
    private Instant joinedAt;
    private Instant leftAt;
    private Boolean pendingInvite;
    private UUID invitationId;
    private InvitationStatus invitationStatus;

    public GroupMemberResponse() {
    }

    public GroupMemberResponse(UUID id, UUID userId, String name, String email, GroupRole role, Instant joinedAt, Instant leftAt) {
        this.id = id;
        this.userId = userId;
        this.name = name;
        this.email = email;
        this.role = role;
        this.joinedAt = joinedAt;
        this.leftAt = leftAt;
        this.pendingInvite = false;
    }

    public GroupMemberResponse(UUID id, UUID userId, String name, String email, GroupRole role,
                               Instant joinedAt, Instant leftAt,
                               Boolean pendingInvite, UUID invitationId, InvitationStatus invitationStatus) {
        this.id = id;
        this.userId = userId;
        this.name = name;
        this.email = email;
        this.role = role;
        this.joinedAt = joinedAt;
        this.leftAt = leftAt;
        this.pendingInvite = pendingInvite;
        this.invitationId = invitationId;
        this.invitationStatus = invitationStatus;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getUpiId() {
        return upiId;
    }

    public void setUpiId(String upiId) {
        this.upiId = upiId;
    }

    public GroupRole getRole() {
        return role;
    }

    public void setRole(GroupRole role) {
        this.role = role;
    }

    public Instant getJoinedAt() {
        return joinedAt;
    }

    public void setJoinedAt(Instant joinedAt) {
        this.joinedAt = joinedAt;
    }

    public Instant getLeftAt() {
        return leftAt;
    }

    public void setLeftAt(Instant leftAt) {
        this.leftAt = leftAt;
    }

    public Boolean getPendingInvite() {
        return pendingInvite;
    }

    public void setPendingInvite(Boolean pendingInvite) {
        this.pendingInvite = pendingInvite;
    }

    public UUID getInvitationId() {
        return invitationId;
    }

    public void setInvitationId(UUID invitationId) {
        this.invitationId = invitationId;
    }

    public InvitationStatus getInvitationStatus() {
        return invitationStatus;
    }

    public void setInvitationStatus(InvitationStatus invitationStatus) {
        this.invitationStatus = invitationStatus;
    }
}
