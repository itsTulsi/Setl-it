package app.spliz.dto;

import app.spliz.entity.enums.OtpPurpose;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public class OtpVerifyDto {

    @NotBlank(message = "Mobile number is required")
    @Pattern(regexp = "^\\+[1-9]\\d{6,14}$", message = "Mobile must be in canonical E.164 format (e.g. +919876543210)")
    private String mobile;

    @NotBlank(message = "OTP code is required")
    @Pattern(regexp = "^\\d{6}$", message = "OTP code must be a 6-digit number")
    private String code;

    private OtpPurpose purpose = OtpPurpose.LOGIN;

    public OtpVerifyDto() {
    }

    public OtpVerifyDto(String mobile, String code, OtpPurpose purpose) {
        this.mobile = mobile;
        this.code = code;
        this.purpose = purpose != null ? purpose : OtpPurpose.LOGIN;
    }

    public String getMobile() {
        return mobile;
    }

    public void setMobile(String mobile) {
        this.mobile = mobile;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public OtpPurpose getPurpose() {
        return purpose != null ? purpose : OtpPurpose.LOGIN;
    }

    public void setPurpose(OtpPurpose purpose) {
        this.purpose = purpose != null ? purpose : OtpPurpose.LOGIN;
    }
}
