package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class UserSearchResultResponse {

    private UUID id;
    private String displayName;
    private String initials;
    private String avatarUrl;
    private String maskedMobile;
    private String maskedUpi;
    private String friendshipStatus; // NONE, PENDING_SENT, PENDING_RECEIVED, FRIENDS

    public UserSearchResultResponse() {
    }

    public UserSearchResultResponse(UUID id, String displayName, String initials, String avatarUrl,
                                    String maskedMobile, String maskedUpi, String friendshipStatus) {
        this.id = id;
        this.displayName = displayName;
        this.initials = initials;
        this.avatarUrl = avatarUrl;
        this.maskedMobile = maskedMobile;
        this.maskedUpi = maskedUpi;
        this.friendshipStatus = friendshipStatus;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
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

    public String getFriendshipStatus() {
        return friendshipStatus;
    }

    public void setFriendshipStatus(String friendshipStatus) {
        this.friendshipStatus = friendshipStatus;
    }
}
