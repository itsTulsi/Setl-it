package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.security.CustomUserDetails;
import app.spliz.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/users/me")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    private UUID getAuthenticatedUserId(CustomUserDetails userDetails) {
        if (userDetails == null) {
            throw new InvalidCredentialsException("Full authentication is required to access this resource");
        }
        return userDetails.getUserId();
    }

    @GetMapping
    public ResponseEntity<UserProfileResponse> getMyProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        UserProfileResponse response = userService.getProfile(currentUserId);
        return ResponseEntity.ok(response);
    }

    @PatchMapping
    public ResponseEntity<UserProfileResponse> updateMyProfile(
            @Valid @RequestBody UpdateProfileRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        UserProfileResponse response = userService.updateProfile(currentUserId, request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/preferences")
    public ResponseEntity<UserPreferencesDto> getMyPreferences(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        UserPreferencesDto response = userService.getPreferences(currentUserId);
        return ResponseEntity.ok(response);
    }

    @PutMapping("/preferences")
    public ResponseEntity<UserPreferencesDto> updateMyPreferences(
            @Valid @RequestBody UpdatePreferencesRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        UserPreferencesDto response = userService.updatePreferences(currentUserId, request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/privacy")
    public ResponseEntity<UserPrivacyDto> getMyPrivacy(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        UserPrivacyDto response = userService.getPrivacy(currentUserId);
        return ResponseEntity.ok(response);
    }

    @PutMapping("/privacy")
    public ResponseEntity<UserPrivacyDto> updateMyPrivacy(
            @Valid @RequestBody UpdatePrivacyRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        UserPrivacyDto response = userService.updatePrivacy(currentUserId, request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/password")
    public ResponseEntity<Void> changeMyPasswordPost(
            @Valid @RequestBody ChangePasswordRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        userService.changePassword(currentUserId, request);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/password")
    public ResponseEntity<Void> changeMyPasswordPut(
            @Valid @RequestBody ChangePasswordRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        userService.changePassword(currentUserId, request);
        return ResponseEntity.noContent().build();
    }
}
