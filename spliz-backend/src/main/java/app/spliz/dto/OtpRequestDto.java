package app.spliz.dto;

import app.spliz.entity.enums.OtpPurpose;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public class OtpRequestDto {

    @NotBlank(message = "Mobile number is required")
    @Pattern(regexp = "^\\+[1-9]\\d{6,14}$", message = "Mobile must be in canonical E.164 format (e.g. +919876543210)")
    private String mobile;

    private OtpPurpose purpose = OtpPurpose.LOGIN;

    public OtpRequestDto() {
    }

    public OtpRequestDto(String mobile, OtpPurpose purpose) {
        this.mobile = mobile;
        this.purpose = purpose != null ? purpose : OtpPurpose.LOGIN;
    }

    public String getMobile() {
        return mobile;
    }

    public void setMobile(String mobile) {
        this.mobile = mobile;
    }

    public OtpPurpose getPurpose() {
        return purpose != null ? purpose : OtpPurpose.LOGIN;
    }

    public void setPurpose(OtpPurpose purpose) {
        this.purpose = purpose != null ? purpose : OtpPurpose.LOGIN;
    }
}
