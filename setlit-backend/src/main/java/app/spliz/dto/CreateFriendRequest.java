package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public class CreateFriendRequest {

    @NotNull(message = "Recipient user ID is required")
    @JsonProperty("recipientUserId")
    @JsonAlias({"recipientId", "userId"})
    private UUID recipientUserId;

    public CreateFriendRequest() {
    }

    public CreateFriendRequest(UUID recipientUserId) {
        this.recipientUserId = recipientUserId;
    }

    public UUID getRecipientUserId() {
        return recipientUserId;
    }

    public void setRecipientUserId(UUID recipientUserId) {
        this.recipientUserId = recipientUserId;
    }
}
