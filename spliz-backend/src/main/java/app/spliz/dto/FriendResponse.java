package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class FriendResponse {

    private UUID userId;
    private String displayName;
    private String initials;
    private String avatarUrl;
    private String email;
    private String maskedMobile;
    private String maskedUpi;
    private Instant since;

    public FriendResponse() {
    }

    public FriendResponse(UUID userId, String displayName, String initials, String avatarUrl,
                          String email, String maskedMobile, String maskedUpi, Instant since) {
        this.userId = userId;
        this.displayName = displayName;
        this.initials = initials;
        this.avatarUrl = avatarUrl;
        this.email = email;
        this.maskedMobile = maskedMobile;
        this.maskedUpi = maskedUpi;
        this.since = since;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    @JsonProperty("id")
    public UUID getId() {
        return userId;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getInitials() {
        return initials;
    }

    public void setInitials(String initials) {
        this.initials = initials;
    }

    public String getAvatarUrl() {
        return avatarUrl;
    }

    public void setAvatarUrl(String avatarUrl) {
        this.avatarUrl = avatarUrl;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getMaskedMobile() {
        return maskedMobile;
    }

    public void setMaskedMobile(String maskedMobile) {
        this.maskedMobile = maskedMobile;
    }

    public String getMaskedUpi() {
        return maskedUpi;
    }

    public void setMaskedUpi(String maskedUpi) {
        this.maskedUpi = maskedUpi;
    }

    public Instant getSince() {
        return since;
    }

    public void setSince(Instant since) {
        this.since = since;
    }
}
