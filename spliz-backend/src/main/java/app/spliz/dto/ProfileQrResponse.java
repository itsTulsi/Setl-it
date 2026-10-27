package app.spliz.dto;

import java.time.Instant;

public class ProfileQrResponse {

    private String token;
    private String qrPayload;
    private String profileLink;
    private Instant createdAt;
    private Instant expiresAt;

    public ProfileQrResponse() {
    }

    public ProfileQrResponse(String token, String qrPayload, String profileLink, Instant createdAt, Instant expiresAt) {
        this.token = token;
        this.qrPayload = qrPayload;
        this.profileLink = profileLink;
        this.createdAt = createdAt;
        this.expiresAt = expiresAt;
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public String getQrPayload() {
        return qrPayload;
    }

    public void setQrPayload(String qrPayload) {
        this.qrPayload = qrPayload;
    }

    public String getProfileLink() {
        return profileLink;
    }

    public void setProfileLink(String profileLink) {
        this.profileLink = profileLink;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(Instant expiresAt) {
        this.expiresAt = expiresAt;
    }
}
