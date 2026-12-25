package app.spliz.service.impl;

import app.spliz.dto.OtpRequestDto;
import app.spliz.dto.OtpVerifyDto;
import app.spliz.dto.UserResponse;
import app.spliz.entity.OtpChallenge;
import app.spliz.entity.User;
import app.spliz.entity.enums.OtpPurpose;
import app.spliz.entity.enums.UserStatus;
import app.spliz.exception.ApiException;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.exception.RateLimitExceededException;
import app.spliz.repository.OtpChallengeRepository;
import app.spliz.repository.UserRepository;
import app.spliz.service.AuthService;
import app.spliz.service.OtpDeliveryService;
import app.spliz.service.OtpService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Optional;

@Service
public class OtpServiceImpl implements OtpService {

    private static final Duration OTP_TTL = Duration.ofMinutes(5);
    private static final Duration RATE_WINDOW = Duration.ofMinutes(5);
    private static final int MAX_REQUESTS_PER_MOBILE = 5;
    private static final int MAX_REQUESTS_PER_IP = 15;
    private static final int MAX_ATTEMPTS_PER_CHALLENGE = 5;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final OtpChallengeRepository otpChallengeRepository;
    private final UserRepository userRepository;
    private final AuthService authService;
    private final ObjectProvider<OtpDeliveryService> otpDeliveryServiceProvider;
    private final byte[] hmacSecret;

    public OtpServiceImpl(
            OtpChallengeRepository otpChallengeRepository,
            UserRepository userRepository,
            AuthService authService,
            ObjectProvider<OtpDeliveryService> otpDeliveryServiceProvider,
            Environment environment,
            @Value("${OTP_HMAC_SECRET:spliz-dev-otp-hmac-secret-change-in-production}") String secret) {
        this.otpChallengeRepository = otpChallengeRepository;
        this.userRepository = userRepository;
        this.authService = authService;
        this.otpDeliveryServiceProvider = otpDeliveryServiceProvider;
        if (environment.acceptsProfiles(Profiles.of("prod"))
                && "spliz-dev-otp-hmac-secret-change-in-production".equals(secret)) {
            throw new IllegalStateException("OTP_HMAC_SECRET must be set in production");
        }
        this.hmacSecret = secret.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    @Transactional
    public void requestOtp(OtpRequestDto request, HttpServletRequest httpRequest) {
        OtpDeliveryService deliveryService = otpDeliveryServiceProvider.getIfAvailable();
        if (deliveryService == null) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "OTP_UNAVAILABLE",
                    "OTP delivery service is not configured for this environment"
            );
        }

        String mobile = request.getMobile().trim();
        OtpPurpose purpose = request.getPurpose();
        Instant now = Instant.now();
        Instant windowStart = now.minus(RATE_WINDOW);

        long mobileCount = otpChallengeRepository.countByMobileE164AndCreatedAtAfter(mobile, windowStart);
        if (mobileCount >= MAX_REQUESTS_PER_MOBILE) {
            throw new RateLimitExceededException("Too many OTP requests for this mobile number. Please try again later.");
        }

        String ipAddress = extractClientIp(httpRequest);
        if (ipAddress != null && !ipAddress.isBlank()) {
            long ipCount = otpChallengeRepository.countByIpAddressAndCreatedAtAfter(ipAddress, windowStart);
            if (ipCount >= MAX_REQUESTS_PER_IP) {
                throw new RateLimitExceededException("Too many OTP requests from this IP address. Please try again later.");
            }
        }

        // Invalidate prior unconsumed challenges for the same destination & purpose
        List<OtpChallenge> activeChallenges = otpChallengeRepository
                .findByMobileE164AndPurposeAndConsumedAtIsNull(mobile, purpose);
        for (OtpChallenge existing : activeChallenges) {
            existing.setConsumedAt(now);
        }
        if (!activeChallenges.isEmpty()) {
            otpChallengeRepository.saveAll(activeChallenges);
        }

        // Avoid enumerating unregistered accounts on LOGIN: only deliver if an active user exists,
        // while always returning the same generic 200 response from the controller.
        if (purpose == OtpPurpose.LOGIN) {
            Optional<User> userOpt = userRepository.findByMobileE164(mobile);
            if (userOpt.isEmpty() || userOpt.get().getStatus() != UserStatus.ACTIVE) {
                return;
            }
        }

        String code = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        String verifier = computeVerifier(mobile, purpose, code);

        OtpChallenge challenge = new OtpChallenge(mobile, purpose, verifier, now.plus(OTP_TTL));
        challenge.setMaxAttempts(MAX_ATTEMPTS_PER_CHALLENGE);
        challenge.setIpAddress(ipAddress);
        if (httpRequest != null) {
            String ua = httpRequest.getHeader("User-Agent");
            if (ua != null && ua.length() > 255) {
                ua = ua.substring(0, 255);
            }
            challenge.setUserAgent(ua);
        }
        otpChallengeRepository.save(challenge);

        deliveryService.sendOtp(mobile, code, purpose);
    }

    @Override
    @Transactional(noRollbackFor = {InvalidCredentialsException.class, RateLimitExceededException.class})
    public UserResponse verifyOtp(
            OtpVerifyDto request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String mobile = request.getMobile().trim();
        String code = request.getCode().trim();
        OtpPurpose purpose = request.getPurpose();
        Instant now = Instant.now();

        OtpChallenge challenge = otpChallengeRepository
                .findTopByMobileE164AndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(mobile, purpose)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid or expired verification code"));

        if (challenge.getExpiresAt().isBefore(now)) {
            challenge.setConsumedAt(now);
            otpChallengeRepository.save(challenge);
            throw new InvalidCredentialsException("Verification code has expired");
        }

        if (challenge.getAttemptCount() >= challenge.getMaxAttempts()) {
            challenge.setConsumedAt(now);
            otpChallengeRepository.save(challenge);
            throw new RateLimitExceededException("Maximum OTP verification attempts exceeded. Please request a new code.");
        }

        String expectedVerifier = challenge.getOtpVerifier();
        String actualVerifier = computeVerifier(mobile, purpose, code);
        boolean matches = MessageDigest.isEqual(
                expectedVerifier.getBytes(StandardCharsets.UTF_8),
                actualVerifier.getBytes(StandardCharsets.UTF_8)
        );

        if (!matches) {
            int nextAttempts = challenge.getAttemptCount() + 1;
            challenge.setAttemptCount(nextAttempts);
            if (nextAttempts >= challenge.getMaxAttempts()) {
                challenge.setConsumedAt(now);
            }
            otpChallengeRepository.save(challenge);
            throw new InvalidCredentialsException("Invalid or expired verification code");
        }

        // Consume atomically once
        challenge.setConsumedAt(now);
        otpChallengeRepository.save(challenge);

        User user = userRepository.findByMobileE164(mobile)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid or expired verification code"));

        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new InvalidCredentialsException("Account is " + user.getStatus());
        }

        // Note: Mock OTP never marks mobileVerified = true since no real SMS was delivered.
        return authService.establishSessionForUser(user, httpRequest, httpResponse);
    }

    private String computeVerifier(String mobile, OtpPurpose purpose, String code) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(hmacSecret, "HmacSHA256"));
            String payload = mobile + "|" + purpose.name() + "|" + code;
            byte[] digest = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(digest);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to compute OTP verifier", e);
        }
    }

    private String extractClientIp(HttpServletRequest request) {
        if (request == null) return null;
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            String first = xff.split(",")[0].trim();
            return first.length() > 45 ? first.substring(0, 45) : first;
        }
        String addr = request.getRemoteAddr();
        return addr != null && addr.length() > 45 ? addr.substring(0, 45) : addr;
    }
}
