package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonAlias;

import java.util.UUID;

public class CreateInvitationRequest {

    @JsonAlias({"userId", "inviteeUserId", "inviteeId"})
    private UUID inviteeUserId;

    private String email;

    public CreateInvitationRequest() {
    }

    public CreateInvitationRequest(UUID inviteeUserId) {
        this.inviteeUserId = inviteeUserId;
    }

    public CreateInvitationRequest(String email) {
        this.email = email;
    }

    public CreateInvitationRequest(UUID inviteeUserId, String email) {
        this.inviteeUserId = inviteeUserId;
        this.email = email;
    }

    public UUID getInviteeUserId() {
        return inviteeUserId;
    }

    public void setInviteeUserId(UUID inviteeUserId) {
        this.inviteeUserId = inviteeUserId;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }
}
