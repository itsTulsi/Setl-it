package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class UserPrivacyDto {

    @JsonAlias({"byName", "discoverableByName"})
    private boolean discoverableByName;

    @JsonAlias({"byMobile", "discoverableByMobile"})
    private boolean discoverableByMobile;

    @JsonAlias({"byUpi", "discoverableByUpi"})
    private boolean discoverableByUpi;

    @JsonAlias({"showEmailToFriends", "friendsCanSeeEmail"})
    private boolean friendsCanSeeEmail;

    private Instant updatedAt;

    public UserPrivacyDto() {
    }

    public UserPrivacyDto(boolean discoverableByName, boolean discoverableByMobile,
                          boolean discoverableByUpi, boolean friendsCanSeeEmail,
                          Instant updatedAt) {
        this.discoverableByName = discoverableByName;
        this.discoverableByMobile = discoverableByMobile;
        this.discoverableByUpi = discoverableByUpi;
        this.friendsCanSeeEmail = friendsCanSeeEmail;
        this.updatedAt = updatedAt;
    }

    public boolean isDiscoverableByName() {
        return discoverableByName;
    }

    public void setDiscoverableByName(boolean discoverableByName) {
        this.discoverableByName = discoverableByName;
    }

    public boolean isDiscoverableByMobile() {
        return discoverableByMobile;
    }

    public void setDiscoverableByMobile(boolean discoverableByMobile) {
        this.discoverableByMobile = discoverableByMobile;
    }

    public boolean isDiscoverableByUpi() {
        return discoverableByUpi;
    }

    public void setDiscoverableByUpi(boolean discoverableByUpi) {
        this.discoverableByUpi = discoverableByUpi;
    }

    public boolean isFriendsCanSeeEmail() {
        return friendsCanSeeEmail;
    }

    public void setFriendsCanSeeEmail(boolean friendsCanSeeEmail) {
        this.friendsCanSeeEmail = friendsCanSeeEmail;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
