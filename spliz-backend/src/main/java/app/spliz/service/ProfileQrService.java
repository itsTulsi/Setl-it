package app.spliz.service;

import app.spliz.dto.ProfileQrResponse;
import app.spliz.dto.PublicProfileResponse;

import java.util.UUID;

public interface ProfileQrService {

    ProfileQrResponse getProfileQr(UUID currentUserId);

    ProfileQrResponse rotateProfileQr(UUID currentUserId);

    PublicProfileResponse resolveProfileToken(String token);
}
