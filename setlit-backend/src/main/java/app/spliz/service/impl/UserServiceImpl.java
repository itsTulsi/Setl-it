package app.spliz.service.impl;

import app.spliz.dto.*;
import app.spliz.entity.User;
import app.spliz.entity.UserPreferences;
import app.spliz.entity.UserPrivacy;
import app.spliz.exception.BadRequestException;
import app.spliz.exception.DuplicateResourceException;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.UserPreferencesRepository;
import app.spliz.repository.UserPrivacyRepository;
import app.spliz.repository.UserRepository;
import app.spliz.service.UserService;
import app.spliz.util.MaskingUtils;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class UserServiceImpl implements UserService {

    private static final Pattern E164_PATTERN = Pattern.compile("^\\+[1-9]\\d{6,14}$");

    private final UserRepository userRepository;
    private final UserPreferencesRepository userPreferencesRepository;
    private final UserPrivacyRepository userPrivacyRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final PasswordEncoder passwordEncoder;

    public UserServiceImpl(
            UserRepository userRepository,
            UserPreferencesRepository userPreferencesRepository,
            UserPrivacyRepository userPrivacyRepository,
            GroupMemberRepository groupMemberRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.userPreferencesRepository = userPreferencesRepository;
        this.userPrivacyRepository = userPrivacyRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return toUserProfileResponse(user);
    }

    @Override
    @Transactional
    public UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (request.getDisplayName() != null) {
            String name = request.getDisplayName().trim();
            if (name.length() < 2) {
                throw new BadRequestException("Display name must be at least 2 characters", "displayName", "Must be at least 2 characters");
            }
            user.setDisplayName(name);
        }

        if (request.getMobile() != null && !request.getMobile().trim().isEmpty()) {
            String newMobile = request.getMobile().trim();
            if (!E164_PATTERN.matcher(newMobile).matches()) {
                throw new BadRequestException("Mobile must be in canonical E.164 format (e.g. +919876543210)", "mobile", "Invalid format");
            }
            if (!newMobile.equals(user.getMobileE164())) {
                userRepository.findByMobileE164(newMobile).ifPresent(existing -> {
                    if (!existing.getId().equals(userId)) {
                        throw new DuplicateResourceException("Mobile number already registered by another user", "mobile", "Already registered");
                    }
                });
                user.setMobileE164(newMobile);
                // Contact changes require fresh verification
                user.setMobileVerified(false);
            }
        }

        if (request.getUpiId() != null && !request.getUpiId().trim().isEmpty()) {
            String newUpi = request.getUpiId().trim().toLowerCase();
            if (!newUpi.equalsIgnoreCase(user.getUpiId())) {
                userRepository.findByUpiId(newUpi).ifPresent(existing -> {
                    if (!existing.getId().equals(userId)) {
                        throw new DuplicateResourceException("UPI ID already registered by another user", "upiId", "Already registered");
                    }
                });
                user.setUpiId(newUpi);
            }
        }

        user.setUpdatedAt(Instant.now());
        User savedUser = userRepository.save(user);
        return toUserProfileResponse(savedUser);
    }

    @Override
    @Transactional
    public UserPreferencesDto getPreferences(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        UserPreferences preferences = userPreferencesRepository.findById(userId)
                .orElseGet(() -> {
                    UserPreferences defaults = new UserPreferences(user);
                    return userPreferencesRepository.save(defaults);
                });

        return toPreferencesDto(preferences);
    }

    @Override
    @Transactional
    public UserPreferencesDto updatePreferences(UUID userId, UpdatePreferencesRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        UserPreferences preferences = userPreferencesRepository.findById(userId)
                .orElseGet(() -> new UserPreferences(user));

        if (request.getTheme() != null) {
            preferences.setTheme(request.getTheme().trim());
        }

        if (request.getDateFormat() != null) {
            preferences.setDateFormat(request.getDateFormat().trim());
        }

        if (request.getDefaultSplitMethod() != null) {
            preferences.setDefaultSplitMethod(request.getDefaultSplitMethod());
        }

        if (request.getDefaultCategory() != null) {
            preferences.setDefaultCategory(request.getDefaultCategory().trim());
        }

        if (request.getDefaultGroupId() != null) {
            boolean isMember = groupMemberRepository.existsByGroup_IdAndUser_IdAndLeftAtIsNull(
                    request.getDefaultGroupId(), userId);
            if (!isMember) {
                throw new BadRequestException(
                        "User is not an active member of the specified default group",
                        "defaultGroupId",
                        "Invalid group membership"
                );
            }
            preferences.setDefaultGroupId(request.getDefaultGroupId());
        }

        if (request.getNotifyExpenseChanges() != null) {
            preferences.setNotifyExpenseChanges(request.getNotifyExpenseChanges());
        }

        if (request.getNotifySettlements() != null) {
            preferences.setNotifySettlements(request.getNotifySettlements());
        }

        if (request.getNotifyFriendRequests() != null) {
            preferences.setNotifyFriendRequests(request.getNotifyFriendRequests());
        }

        if (request.getNotifyGroupInvitations() != null) {
            preferences.setNotifyGroupInvitations(request.getNotifyGroupInvitations());
        }

        if (request.getNotifyBudgetAlerts() != null) {
            preferences.setNotifyBudgetAlerts(request.getNotifyBudgetAlerts());
        }

        if (request.getNotifyEmailDigest() != null) {
            preferences.setNotifyEmailDigest(request.getNotifyEmailDigest());
        }

        preferences.setUpdatedAt(Instant.now());
        UserPreferences saved = userPreferencesRepository.save(preferences);
        return toPreferencesDto(saved);
    }

    @Override
    @Transactional
    public UserPrivacyDto getPrivacy(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        UserPrivacy privacy = userPrivacyRepository.findById(userId)
                .orElseGet(() -> {
                    UserPrivacy defaults = new UserPrivacy(user);
                    return userPrivacyRepository.save(defaults);
                });

        return toPrivacyDto(privacy);
    }

    @Override
    @Transactional
    public UserPrivacyDto updatePrivacy(UUID userId, UpdatePrivacyRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        UserPrivacy privacy = userPrivacyRepository.findById(userId)
                .orElseGet(() -> new UserPrivacy(user));

        if (request.getDiscoverableByName() != null) {
            privacy.setDiscoverableByName(request.getDiscoverableByName());
        }

        if (request.getDiscoverableByMobile() != null) {
            privacy.setDiscoverableByMobile(request.getDiscoverableByMobile());
        }

        if (request.getDiscoverableByUpi() != null) {
            privacy.setDiscoverableByUpi(request.getDiscoverableByUpi());
        }

        if (request.getFriendsCanSeeEmail() != null) {
            privacy.setFriendsCanSeeEmail(request.getFriendsCanSeeEmail());
        }

        privacy.setUpdatedAt(Instant.now());
        UserPrivacy saved = userPrivacyRepository.save(privacy);
        return toPrivacyDto(saved);
    }

    @Override
    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new InvalidCredentialsException("Current password is incorrect");
        }

        if (passwordEncoder.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw new BadRequestException(
                    "New password must be different from current password",
                    "newPassword",
                    "Must differ from current password"
            );
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);
    }

    private UserProfileResponse toUserProfileResponse(User user) {
        return new UserProfileResponse(
                user.getId(),
                user.getDisplayName(),
                user.getEmail(),
                user.getMobileE164(),
                MaskingUtils.maskMobile(user.getMobileE164()),
                user.getUpiId(),
                user.isEmailVerified(),
                user.isMobileVerified(),
                user.getStatus().name(),
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }

    private UserPreferencesDto toPreferencesDto(UserPreferences p) {
        return new UserPreferencesDto(
                p.getTheme(),
                p.getDateFormat(),
                p.getDefaultSplitMethod(),
                p.getDefaultCategory(),
                p.getDefaultGroupId(),
                p.isNotifyExpenseChanges(),
                p.isNotifySettlements(),
                p.isNotifyFriendRequests(),
                p.isNotifyGroupInvitations(),
                p.isNotifyBudgetAlerts(),
                p.isNotifyEmailDigest(),
                p.getUpdatedAt()
        );
    }

    private UserPrivacyDto toPrivacyDto(UserPrivacy p) {
        return new UserPrivacyDto(
                p.isDiscoverableByName(),
                p.isDiscoverableByMobile(),
                p.isDiscoverableByUpi(),
                p.isFriendsCanSeeEmail(),
                p.getUpdatedAt()
        );
    }
}
