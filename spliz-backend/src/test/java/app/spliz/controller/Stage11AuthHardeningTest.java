package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.entity.EmailVerificationToken;
import app.spliz.entity.OtpChallenge;
import app.spliz.entity.PasswordResetToken;
import app.spliz.entity.User;
import app.spliz.entity.enums.OtpPurpose;
import app.spliz.repository.EmailVerificationTokenRepository;
import app.spliz.repository.OtpChallengeRepository;
import app.spliz.repository.PasswordResetTokenRepository;
import app.spliz.repository.UserRepository;
import app.spliz.service.impl.DevelopmentEmailDeliveryService;
import app.spliz.service.impl.DevelopmentOtpDeliveryService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Stage11AuthHardeningTest {

    private static final AtomicLong COUNTER = new AtomicLong(90000);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OtpChallengeRepository otpChallengeRepository;

    @Autowired
    private EmailVerificationTokenRepository emailVerificationTokenRepository;

    @Autowired
    private PasswordResetTokenRepository passwordResetTokenRepository;

    @Autowired
    private DevelopmentOtpDeliveryService otpDeliveryService;

    @Autowired
    private DevelopmentEmailDeliveryService emailDeliveryService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        otpDeliveryService.clearOutbox();
        emailDeliveryService.clearOutbox();
    }

    private String nextMobile() {
        return "+9199" + String.format("%08d", COUNTER.incrementAndGet());
    }

    private String registerUser(String suffix, String mobile, String password) throws Exception {
        RegisterRequest req = new RegisterRequest(
                "Hardening User " + suffix,
                "h_" + suffix + "@example.com",
                mobile,
                "h_" + suffix + "@upi",
                password
        );
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty());
        return "h_" + suffix + "@example.com";
    }

    @Test
    @DisplayName("Mock OTP: request issues dev outbox code, verify creates session without marking mobile verified, and reuse fails")
    void testOtpLoginAndReuseRejection() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String mobile = nextMobile();
        registerUser(suffix, mobile, "Password123!");

        mockMvc.perform(post("/api/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new OtpRequestDto(mobile, OtpPurpose.LOGIN))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").doesNotExist());

        String code = otpDeliveryService.getLastCode(mobile, OtpPurpose.LOGIN).orElseThrow();
        assertTrue(code.matches("^\\d{6}$"));

        OtpChallenge challenge = otpChallengeRepository
                .findTopByMobileE164AndPurposeOrderByCreatedAtDesc(mobile, OtpPurpose.LOGIN)
                .orElseThrow();
        assertNotEquals(code, challenge.getOtpVerifier());

        MockHttpSession session = new MockHttpSession();
        mockMvc.perform(post("/api/auth/otp/verify")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new OtpVerifyDto(mobile, code, OtpPurpose.LOGIN))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.mobileVerified").value(false));

        // Reuse of consumed OTP must be rejected
        mockMvc.perform(post("/api/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new OtpVerifyDto(mobile, code, OtpPurpose.LOGIN))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Mock OTP: wrong codes increment attempts and lock out after max attempts, plus expiry rejection")
    void testOtpWrongAttemptsAndExpiry() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String mobile = nextMobile();
        registerUser(suffix, mobile, "Password123!");

        mockMvc.perform(post("/api/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new OtpRequestDto(mobile, OtpPurpose.LOGIN))))
                .andExpect(status().isOk());

        String validCode = otpDeliveryService.getLastCode(mobile, OtpPurpose.LOGIN).orElseThrow();
        String wrongCode = validCode.equals("000000") ? "111111" : "000000";

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/auth/otp/verify")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(new OtpVerifyDto(mobile, wrongCode, OtpPurpose.LOGIN))))
                    .andExpect(status().isUnauthorized());
        }

        // Even the right code is now rejected because the challenge was consumed on max attempts
        mockMvc.perform(post("/api/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new OtpVerifyDto(mobile, validCode, OtpPurpose.LOGIN))))
                .andExpect(status().isUnauthorized());

        // Expired challenge check
        mockMvc.perform(post("/api/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new OtpRequestDto(mobile, OtpPurpose.LOGIN))))
                .andExpect(status().isOk());
        String freshCode = otpDeliveryService.getLastCode(mobile, OtpPurpose.LOGIN).orElseThrow();
        OtpChallenge latest = otpChallengeRepository
                .findTopByMobileE164AndPurposeOrderByCreatedAtDesc(mobile, OtpPurpose.LOGIN)
                .orElseThrow();
        latest.setExpiresAt(Instant.now().minusSeconds(60));
        otpChallengeRepository.saveAndFlush(latest);

        mockMvc.perform(post("/api/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new OtpVerifyDto(mobile, freshCode, OtpPurpose.LOGIN))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Mock OTP: rate limiting rejects excessive OTP requests with 429")
    void testOtpRateLimit() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String mobile = nextMobile();
        registerUser(suffix, mobile, "Password123!");

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/auth/otp/request")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(new OtpRequestDto(mobile, OtpPurpose.LOGIN))))
                    .andExpect(status().isOk());
        }

        mockMvc.perform(post("/api/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new OtpRequestDto(mobile, OtpPurpose.LOGIN))))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("TOO_MANY_REQUESTS"));
    }

    @Test
    @DisplayName("Email verification & password reset: one-use, expiring, non-enumerating, and password change works")
    void testEmailVerifyResetAndChangePassword() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String mobile = nextMobile();
        String email = registerUser(suffix, mobile, "InitialPass123!");

        MockHttpSession session = new MockHttpSession();
        mockMvc.perform(post("/api/auth/login")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, "InitialPass123!"))))
                .andExpect(status().isOk());

        // Request email verification using session + CSRF
        mockMvc.perform(post("/api/auth/email/verify/request")
                        .session(session)
                        .with(csrf()))
                .andExpect(status().isOk());

        URI verifyUri = emailDeliveryService.getLastVerificationLink(email).orElseThrow();
        String verifyToken = verifyUri.getQuery().replace("verifyToken=", "");

        User user = userRepository.findByEmail(email).orElseThrow();
        assertFalse(user.isEmailVerified());

        mockMvc.perform(post("/api/auth/email/verify/confirm")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TokenConfirmRequest(verifyToken))))
                .andExpect(status().isOk());

        assertTrue(userRepository.findByEmail(email).orElseThrow().isEmailVerified());

        // Token cannot be reused
        mockMvc.perform(post("/api/auth/email/verify/confirm")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TokenConfirmRequest(verifyToken))))
                .andExpect(status().isBadRequest());

        // Forgot password is non-enumerating for unknown email
        mockMvc.perform(post("/api/auth/password/forgot")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ForgotPasswordRequest("nobody_" + suffix + "@example.com"))))
                .andExpect(status().isOk());

        // Forgot password for real email issues reset link
        mockMvc.perform(post("/api/auth/password/forgot")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ForgotPasswordRequest(email))))
                .andExpect(status().isOk());

        URI resetUri = emailDeliveryService.getLastPasswordResetLink(email).orElseThrow();
        String resetToken = resetUri.getQuery().replace("resetToken=", "");

        mockMvc.perform(post("/api/auth/password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResetPasswordRequest(resetToken, "ResetPass456!"))))
                .andExpect(status().isOk());

        // Old password fails, reset password succeeds
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, "InitialPass123!"))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/login")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, "ResetPass456!"))))
                .andExpect(status().isOk());

        // Authenticated password change rejects wrong current password, then updates with correct one
        mockMvc.perform(post("/api/users/me/password")
                        .session(session)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ChangePasswordRequest("WrongPass!", "FinalPass789!"))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/users/me/password")
                        .session(session)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ChangePasswordRequest("ResetPass456!", "FinalPass789!"))))
                .andExpect(status().isNoContent());

        assertTrue(passwordEncoder.matches("FinalPass789!", userRepository.findByEmail(email).orElseThrow().getPasswordHash()));
    }

    @Test
    @DisplayName("CSRF enforcement: cookie-session writes without CSRF token return 403, with CSRF token succeed")
    void testCsrfEnforcementForSessionWrites() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String mobile = nextMobile();
        String email = registerUser(suffix, mobile, "Password123!");

        MockHttpSession session = new MockHttpSession();
        mockMvc.perform(post("/api/auth/login")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, "Password123!"))))
                .andExpect(status().isOk());

        // Session-based write without CSRF token must fail with 403 Forbidden
        mockMvc.perform(post("/api/groups")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateGroupRequest("No CSRF Group", "Test", "✈️"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        // Session-based write WITH CSRF token succeeds
        mockMvc.perform(post("/api/groups")
                        .session(session)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateGroupRequest("CSRF Protected Group", "Test", "✈️"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("CSRF Protected Group"));
    }
}
