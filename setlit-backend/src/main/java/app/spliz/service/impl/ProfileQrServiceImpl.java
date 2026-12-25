package app.spliz.service.impl;

import app.spliz.dto.ProfileQrResponse;
import app.spliz.dto.PublicProfileResponse;
import app.spliz.entity.ProfileToken;
import app.spliz.entity.User;
import app.spliz.entity.UserPrivacy;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.ProfileTokenRepository;
import app.spliz.repository.UserPrivacyRepository;
import app.spliz.repository.UserRepository;
import app.spliz.service.ProfileQrService;
import app.spliz.util.MaskingUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@Transactional
public class ProfileQrServiceImpl implements ProfileQrService {

    private final ProfileTokenRepository profileTokenRepository;
    private final UserRepository userRepository;
    private final UserPrivacyRepository userPrivacyRepository;
    private final String appPublicUrl;
    private final SecureRandom secureRandom = new SecureRandom();

    public ProfileQrServiceImpl(
            ProfileTokenRepository profileTokenRepository,
            UserRepository userRepository,
            UserPrivacyRepository userPrivacyRepository,
            @Value("${APP_PUBLIC_URL:http://localhost:8080}") String appPublicUrl) {
        this.profileTokenRepository = profileTokenRepository;
        this.userRepository = userRepository;
        this.userPrivacyRepository = userPrivacyRepository;
        this.appPublicUrl = appPublicUrl.replaceAll("/$", "");
    }

    @Override
    public ProfileQrResponse getProfileQr(UUID currentUserId) {
        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + currentUserId));

        Optional<ProfileToken> existingOpt = profileTokenRepository
                .findFirstByUser_IdAndRevokedAtIsNullOrderByCreatedAtDesc(currentUserId);

        if (existingOpt.isPresent() && existingOpt.get().isValid()) {
            ProfileToken existing = existingOpt.get();
            String link = buildProfileLink(existing.getToken());
            return new ProfileQrResponse(existing.getToken(), link, link, existing.getCreatedAt(), existing.getExpiresAt());
        }

        return createNewToken(user);
    }

    @Override
    public ProfileQrResponse rotateProfileQr(UUID currentUserId) {
        User user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + currentUserId));

        // Revoke all existing active tokens for this user
        List<ProfileToken> activeTokens = profileTokenRepository.findByUser_IdAndRevokedAtIsNull(currentUserId);
        Instant now = Instant.now();
        for (ProfileToken token : activeTokens) {
            token.setRevokedAt(now);
            profileTokenRepository.save(token);
        }

        return createNewToken(user);
    }

    @Override
    @Transactional(readOnly = true)
    public PublicProfileResponse resolveProfileToken(String token) {
        if (token == null || token.isBlank()) {
            throw new ResourceNotFoundException("Profile token cannot be blank");
        }

        String hash = hashToken(token.trim());
        ProfileToken profileToken = profileTokenRepository.findByTokenHashAndRevokedAtIsNull(hash)
                .orElseThrow(() -> new ResourceNotFoundException("Profile token not found or has been revoked"));

        if (!profileToken.isValid()) {
            throw new ResourceNotFoundException("Profile token is not valid or has expired");
        }

        User user = profileToken.getUser();
        UserPrivacy privacy = userPrivacyRepository.findById(user.getId()).orElse(null);

        String maskedMobile = null;
        if (privacy != null && privacy.isDiscoverableByMobile()) {
            maskedMobile = MaskingUtils.maskMobile(user.getMobileE164());
        }

        String maskedUpi = null;
        if (privacy != null && privacy.isDiscoverableByUpi()) {
            maskedUpi = MaskingUtils.maskUpi(user.getUpiId());
        }

        String initials = computeInitials(user.getDisplayName());

        return new PublicProfileResponse(
                user.getId(),
                user.getDisplayName(),
                initials,
                null,
                maskedMobile,
                maskedUpi
        );
    }

    private ProfileQrResponse createNewToken(User user) {
        String rawToken = generateSecureToken();
        String hash = hashToken(rawToken);

        ProfileToken token = new ProfileToken(user, rawToken, hash, null);
        ProfileToken saved = profileTokenRepository.save(token);

        String link = buildProfileLink(rawToken);
        return new ProfileQrResponse(rawToken, link, link, saved.getCreatedAt(), saved.getExpiresAt());
    }

    private String buildProfileLink(String token) {
        return appPublicUrl + "/api/profile-tokens/" + token;
    }

    private String generateSecureToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String hashToken(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(token.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) {
                    hexString.append('0');
                }
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 algorithm not available", e);
        }
    }

    private String computeInitials(String displayName) {
        if (displayName == null || displayName.isBlank()) {
            return "";
        }
        String[] parts = displayName.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String part : parts) {
            if (!part.isEmpty() && Character.isLetter(part.charAt(0))) {
                sb.append(Character.toUpperCase(part.charAt(0)));
                if (sb.length() == 2) {
                    break;
                }
            }
        }
        if (sb.length() == 0) {
            for (String part : parts) {
                if (!part.isEmpty()) {
                    sb.append(Character.toUpperCase(part.charAt(0)));
                    if (sb.length() == 2) {
                        break;
                    }
                }
            }
        }
        return sb.toString();
    }
}
