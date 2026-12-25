package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class UserResponse {

    private UUID id;
    private String name;
    private String email;
    private String mobileMasked;
    private String upiMasked;
    private boolean emailVerified;
    private boolean mobileVerified;
    private String token;

    public UserResponse() {
    }

    public UserResponse(UUID id, String name, String email, String mobileMasked, String upiMasked,
                        boolean emailVerified, boolean mobileVerified) {
        this.id = id;
        this.name = name;
        this.email = email;
        this.mobileMasked = mobileMasked;
        this.upiMasked = upiMasked;
        this.emailVerified = emailVerified;
        this.mobileVerified = mobileVerified;
    }

    public UserResponse(UUID id, String name, String email, String mobileMasked, String upiMasked,
                        boolean emailVerified, boolean mobileVerified, String token) {
        this(id, name, email, mobileMasked, upiMasked, emailVerified, mobileVerified);
        this.token = token;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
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

    public String getMobileMasked() {
        return mobileMasked;
    }

    public void setMobileMasked(String mobileMasked) {
        this.mobileMasked = mobileMasked;
    }

    public String getUpiMasked() {
        return upiMasked;
    }

    public void setUpiMasked(String upiMasked) {
        this.upiMasked = upiMasked;
    }

    public boolean isEmailVerified() {
        return emailVerified;
    }

    public void setEmailVerified(boolean emailVerified) {
        this.emailVerified = emailVerified;
    }

    public boolean isMobileVerified() {
        return mobileVerified;
    }

    public void setMobileVerified(boolean mobileVerified) {
        this.mobileVerified = mobileVerified;
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }
}
