package app.spliz.dto;

import app.spliz.entity.enums.GroupRole;

import java.util.UUID;

public class AddMemberRequest {

    private UUID userId;
    private String email;
    private GroupRole role = GroupRole.MEMBER;

    public AddMemberRequest() {
    }

    public AddMemberRequest(UUID userId, GroupRole role) {
        this.userId = userId;
        this.role = role != null ? role : GroupRole.MEMBER;
    }

    public AddMemberRequest(String email, GroupRole role) {
        this.email = email;
        this.role = role != null ? role : GroupRole.MEMBER;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public GroupRole getRole() {
        return role;
    }

    public void setRole(GroupRole role) {
        this.role = role;
    }
}
