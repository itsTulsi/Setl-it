package app.spliz.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class RegisterRequest {

    @NotBlank(message = "Name is required")
    @Size(max = 80, message = "Name must not exceed 80 characters")
    private String name;

    @NotBlank(message = "Email is required")
    @Email(message = "Email must be valid")
    @Size(max = 254, message = "Email must not exceed 254 characters")
    private String email;

    @NotBlank(message = "Mobile is required")
    @Pattern(regexp = "^\\+[1-9]\\d{6,14}$", message = "Mobile must be in canonical E.164 format (e.g. +919876543210)")
    private String mobile;

    @NotBlank(message = "UPI ID is required")
    @Size(max = 100, message = "UPI ID must not exceed 100 characters")
    private String upiId;

    @NotBlank(message = "Password is required")
    @Size(min = 8, max = 128, message = "Password must be at least 8 characters")
    private String password;

    @Valid
    private DiscoverabilityDto discoverability = new DiscoverabilityDto();

    public RegisterRequest() {
    }

    public RegisterRequest(String name, String email, String mobile, String upiId, String password) {
        this.name = name;
        this.email = email;
        this.mobile = mobile;
        this.upiId = upiId;
        this.password = password;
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

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public DiscoverabilityDto getDiscoverability() {
        return discoverability;
    }

    public void setDiscoverability(DiscoverabilityDto discoverability) {
        this.discoverability = discoverability;
    }
}
