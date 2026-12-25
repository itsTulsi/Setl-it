package app.spliz.controller;

import app.spliz.dto.ProfileQrResponse;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.security.CustomUserDetails;
import app.spliz.service.ProfileQrService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/users/me/profile-qr")
public class ProfileQrController {

    private final ProfileQrService profileQrService;

    public ProfileQrController(ProfileQrService profileQrService) {
        this.profileQrService = profileQrService;
    }

    private UUID getAuthenticatedUserId(CustomUserDetails userDetails) {
        if (userDetails == null) {
            throw new InvalidCredentialsException("Full authentication is required to access this resource");
        }
        return userDetails.getUserId();
    }

    @GetMapping
    public ResponseEntity<ProfileQrResponse> getProfileQr(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        ProfileQrResponse response = profileQrService.getProfileQr(currentUserId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/rotate")
    public ResponseEntity<ProfileQrResponse> rotateProfileQr(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        ProfileQrResponse response = profileQrService.rotateProfileQr(currentUserId);
        return ResponseEntity.ok(response);
    }
}
