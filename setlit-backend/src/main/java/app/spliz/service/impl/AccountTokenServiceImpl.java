package app.spliz.service.impl;

import app.spliz.entity.EmailVerificationToken;
import app.spliz.entity.PasswordResetToken;
import app.spliz.entity.User;
import app.spliz.entity.enums.UserStatus;
import app.spliz.exception.ApiException;
import app.spliz.exception.BadRequestException;
import app.spliz.exception.RateLimitExceededException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.EmailVerificationTokenRepository;
import app.spliz.repository.PasswordResetTokenRepository;
import app.spliz.repository.UserRepository;
import app.spliz.service.AccountTokenService;
import app.spliz.service.EmailDeliveryService;
import app.spliz.service.UserDiscoveryRateLimiter;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;

@Service
public class AccountTokenServiceImpl implements AccountTokenService {

    private static final Duration EMAIL_VERIFY_TTL = Duration.ofMinutes(30);
    private static final Duration PASSWORD_RESET_TTL = Duration.ofMinutes(15);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final EmailVerificationTokenRepository emailVerificationTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final ObjectProvider<EmailDeliveryService> emailDeliveryServiceProvider;
    private final String publicAppUrl;
    private final UserDiscoveryRateLimiter rateLimiter = new UserDiscoveryRateLimiter();

    public AccountTokenServiceImpl(
            UserRepository userRepository,
            EmailVerificationTokenRepository emailVerificationTokenRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            PasswordEncoder passwordEncoder,
            ObjectProvider<EmailDeliveryService> emailDeliveryServiceProvider,
            @Value("${APP_PUBLIC_URL:http://localhost:5500}") String publicAppUrl) {
        this.userRepository = userRepository;
        this.emailVerificationTokenRepository = emailVerificationTokenRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailDeliveryServiceProvider = emailDeliveryServiceProvider;
        this.publicAppUrl = publicAppUrl.endsWith("/")
                ? publicAppUrl.substring(0, publicAppUrl.length() - 1)
                : publicAppUrl;
        this.rateLimiter.setMaxRequestsPerWindow(5);
        this.rateLimiter.setWindowMillis(300_000L);
    }

    @Override
    @Transactional
    public void requestEmailVerification(UUID userId) {
        EmailDeliveryService emailService = requireEmailDeliveryService();

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (!rateLimiter.tryAcquire("verify-email:" + userId)) {
            throw new RateLimitExceededException("Too many verification requests. Please wait before trying again.");
        }

        if (user.isEmailVerified()) {
            return;
        }

        String rawToken = generateToken();
        String tokenHash = hashToken(rawToken);

        EmailVerificationToken entity = new EmailVerificationToken(
                user,
                tokenHash,
                Instant.now().plus(EMAIL_VERIFY_TTL)
        );
        emailVerificationTokenRepository.save(entity);

        URI link = URI.create(publicAppUrl + "/settings?verifyToken=" + rawToken);
        emailService.sendVerificationEmail(user.getEmail(), link);
    }

    @Override
    @Transactional
    public void confirmEmailVerification(String rawToken) {
        String tokenHash = hashToken(rawToken.trim());
        Instant now = Instant.now();

        EmailVerificationToken token = emailVerificationTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new BadRequestException("Invalid or expired verification token", "token", "Invalid token"));

        if (token.getUsedAt() != null || token.getExpiresAt().isBefore(now)) {
            throw new BadRequestException("Invalid or expired verification token", "token", "Expired or already used");
        }

        token.setUsedAt(now);
        emailVerificationTokenRepository.save(token);

        User user = token.getUser();
        user.setEmailVerified(true);
        user.setUpdatedAt(now);
        userRepository.save(user);
    }

    @Override
    @Transactional
    public void requestPasswordReset(String email) {
        EmailDeliveryService emailService = requireEmailDeliveryService();
        String normalizedEmail = email.trim().toLowerCase();

        if (!rateLimiter.tryAcquire("reset-password:" + normalizedEmail)) {
            throw new RateLimitExceededException("Too many password reset requests. Please try again later.");
        }

        Optional<User> userOpt = userRepository.findByEmail(normalizedEmail);
        if (userOpt.isEmpty() || userOpt.get().getStatus() != UserStatus.ACTIVE) {
            // Non-enumerating: return silently without disclosing whether email is registered
            return;
        }

        User user = userOpt.get();
        String rawToken = generateToken();
        String tokenHash = hashToken(rawToken);

        PasswordResetToken entity = new PasswordResetToken(
                user,
                tokenHash,
                Instant.now().plus(PASSWORD_RESET_TTL)
        );
        passwordResetTokenRepository.save(entity);

        URI link = URI.create(publicAppUrl + "/login?resetToken=" + rawToken);
        emailService.sendPasswordResetEmail(user.getEmail(), link);
    }

    @Override
    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        String tokenHash = hashToken(rawToken.trim());
        Instant now = Instant.now();

        PasswordResetToken token = passwordResetTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new BadRequestException("Invalid or expired password reset token", "token", "Invalid token"));

        if (token.getUsedAt() != null || token.getExpiresAt().isBefore(now)) {
            throw new BadRequestException("Invalid or expired password reset token", "token", "Expired or already used");
        }

        token.setUsedAt(now);
        passwordResetTokenRepository.save(token);

        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setUpdatedAt(now);
        userRepository.save(user);
    }

    private EmailDeliveryService requireEmailDeliveryService() {
        EmailDeliveryService service = emailDeliveryServiceProvider.getIfAvailable();
        if (service == null) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "EMAIL_UNAVAILABLE",
                    "Email delivery service is not configured for this environment"
            );
        }
        return service;
    }

    private String generateToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to hash token", e);
        }
    }
}
