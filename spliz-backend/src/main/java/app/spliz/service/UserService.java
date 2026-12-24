package app.spliz.service;

import app.spliz.dto.*;

import java.util.UUID;

public interface UserService {

    UserProfileResponse getProfile(UUID userId);

    UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request);

    UserPreferencesDto getPreferences(UUID userId);

    UserPreferencesDto updatePreferences(UUID userId, UpdatePreferencesRequest request);

    UserPrivacyDto getPrivacy(UUID userId);

    UserPrivacyDto updatePrivacy(UUID userId, UpdatePrivacyRequest request);

    void changePassword(UUID userId, ChangePasswordRequest request);
}
