package app.spliz.service;

import app.spliz.dto.OtpRequestDto;
import app.spliz.dto.OtpVerifyDto;
import app.spliz.dto.UserResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

public interface OtpService {

    void requestOtp(OtpRequestDto request, HttpServletRequest httpRequest);

    UserResponse verifyOtp(OtpVerifyDto request, HttpServletRequest httpRequest, HttpServletResponse httpResponse);
}
