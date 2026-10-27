package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonAlias;

public class UpdatePrivacyRequest {

    @JsonAlias({"byName", "discoverableByName"})
    private Boolean discoverableByName;

    @JsonAlias({"byMobile", "discoverableByMobile"})
    private Boolean discoverableByMobile;

    @JsonAlias({"byUpi", "discoverableByUpi"})
    private Boolean discoverableByUpi;

    @JsonAlias({"showEmailToFriends", "friendsCanSeeEmail"})
    private Boolean friendsCanSeeEmail;

    public UpdatePrivacyRequest() {
    }

    public UpdatePrivacyRequest(Boolean discoverableByName, Boolean discoverableByMobile,
                                Boolean discoverableByUpi, Boolean friendsCanSeeEmail) {
        this.discoverableByName = discoverableByName;
        this.discoverableByMobile = discoverableByMobile;
        this.discoverableByUpi = discoverableByUpi;
        this.friendsCanSeeEmail = friendsCanSeeEmail;
    }

    public Boolean getDiscoverableByName() {
        return discoverableByName;
    }

    public void setDiscoverableByName(Boolean discoverableByName) {
        this.discoverableByName = discoverableByName;
    }

    public Boolean getDiscoverableByMobile() {
        return discoverableByMobile;
    }

    public void setDiscoverableByMobile(Boolean discoverableByMobile) {
        this.discoverableByMobile = discoverableByMobile;
    }

    public Boolean getDiscoverableByUpi() {
        return discoverableByUpi;
    }

    public void setDiscoverableByUpi(Boolean discoverableByUpi) {
        this.discoverableByUpi = discoverableByUpi;
    }

    public Boolean getFriendsCanSeeEmail() {
        return friendsCanSeeEmail;
    }

    public void setFriendsCanSeeEmail(Boolean friendsCanSeeEmail) {
        this.friendsCanSeeEmail = friendsCanSeeEmail;
    }
}
