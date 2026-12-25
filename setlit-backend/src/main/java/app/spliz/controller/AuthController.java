package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.security.CustomUserDetails;
import app.spliz.service.AccountTokenService;
import app.spliz.service.AuthService;
import app.spliz.service.OtpService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final OtpService otpService;
    private final AccountTokenService accountTokenService;

    public AuthController(
            AuthService authService,
            OtpService otpService,
            AccountTokenService accountTokenService) {
        this.authService = authService;
        this.otpService = otpService;
        this.accountTokenService = accountTokenService;
    }

    @GetMapping("/csrf")
    public ResponseEntity<Map<String, String>> csrf(CsrfToken csrfToken) {
        return ResponseEntity.ok(Map.of(
                "headerName", csrfToken.getHeaderName(),
                "token", csrfToken.getToken()
        ));
    }

    @PostMapping("/register")
    public ResponseEntity<UserResponse> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        UserResponse response = authService.register(request, httpRequest, httpResponse);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<UserResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        UserResponse response = authService.login(request, httpRequest, httpResponse);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        authService.logout(httpRequest, httpResponse);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> getCurrentUser(@AuthenticationPrincipal CustomUserDetails userDetails) {
        if (userDetails == null) {
            throw new InvalidCredentialsException("Full authentication is required to access this resource");
        }
        UserResponse response = authService.getCurrentUser(userDetails.getUserId());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/otp/request")
    public ResponseEntity<MessageResponse> requestOtp(
            @Valid @RequestBody OtpRequestDto request,
            HttpServletRequest httpRequest) {
        otpService.requestOtp(request, httpRequest);
        return ResponseEntity.ok(new MessageResponse(
                "If this mobile number is eligible, a one-time passcode has been issued in the local development log."
        ));
    }

    @PostMapping("/otp/verify")
    public ResponseEntity<UserResponse> verifyOtp(
            @Valid @RequestBody OtpVerifyDto request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        UserResponse response = otpService.verifyOtp(request, httpRequest, httpResponse);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/email/verify/request")
    public ResponseEntity<MessageResponse> requestEmailVerification(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        if (userDetails == null) {
            throw new InvalidCredentialsException("Full authentication is required to access this resource");
        }
        accountTokenService.requestEmailVerification(userDetails.getUserId());
        return ResponseEntity.ok(new MessageResponse("Verification link has been sent via the configured email adapter."));
    }

    @PostMapping("/email/verify/confirm")
    public ResponseEntity<MessageResponse> confirmEmailVerification(
            @Valid @RequestBody TokenConfirmRequest request) {
        accountTokenService.confirmEmailVerification(request.getToken());
        return ResponseEntity.ok(new MessageResponse("Email verified successfully."));
    }

    @PostMapping("/password/forgot")
    public ResponseEntity<MessageResponse> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request) {
        accountTokenService.requestPasswordReset(request.getEmail());
        return ResponseEntity.ok(new MessageResponse(
                "If an active account exists for this email, a password reset link has been issued."
        ));
    }

    @PostMapping("/password/reset")
    public ResponseEntity<MessageResponse> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request) {
        accountTokenService.resetPassword(request.getToken(), request.getNewPassword());
        return ResponseEntity.ok(new MessageResponse("Password has been reset successfully."));
    }
}
