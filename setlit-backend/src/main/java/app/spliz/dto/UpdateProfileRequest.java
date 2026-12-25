package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class UpdateProfileRequest {

    @JsonAlias({"name", "displayName"})
    @Size(min = 2, max = 80, message = "Display name must be between 2 and 80 characters")
    private String displayName;

    @Pattern(regexp = "^$|^\\+[1-9]\\d{6,14}$", message = "Mobile must be in canonical E.164 format (e.g. +919876543210)")
    private String mobile;

    @JsonAlias({"upi", "upiId"})
    @Size(max = 100, message = "UPI ID must not exceed 100 characters")
    private String upiId;

    public UpdateProfileRequest() {
    }

    public UpdateProfileRequest(String displayName, String mobile, String upiId) {
        this.displayName = displayName;
        this.mobile = mobile;
        this.upiId = upiId;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getMobile() {
        return mobile;
    }

    public void setMobile(String mobile) {
        this.mobile = mobile;
    }

    public String getUpiId() {
        return upiId;
    }

    public void setUpiId(String upiId) {
        this.upiId = upiId;
    }
}
