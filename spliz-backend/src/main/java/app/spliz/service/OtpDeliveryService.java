package app.spliz.service;

import app.spliz.entity.enums.OtpPurpose;

public interface OtpDeliveryService {

    void sendOtp(String canonicalMobile, String code, OtpPurpose purpose);
}
