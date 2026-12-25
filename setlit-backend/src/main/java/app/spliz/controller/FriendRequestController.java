package app.spliz.controller;

import app.spliz.dto.CreateFriendRequest;
import app.spliz.dto.FriendRequestResponse;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.security.CustomUserDetails;
import app.spliz.service.FriendService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/friend-requests")
public class FriendRequestController {

    private final FriendService friendService;

    public FriendRequestController(FriendService friendService) {
        this.friendService = friendService;
    }

    private UUID getAuthenticatedUserId(CustomUserDetails userDetails) {
        if (userDetails == null) {
            throw new InvalidCredentialsException("Full authentication is required to access this resource");
        }
        return userDetails.getUserId();
    }

    @PostMapping
    public ResponseEntity<FriendRequestResponse> sendFriendRequest(
            @Valid @RequestBody CreateFriendRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        FriendRequestResponse response = friendService.sendFriendRequest(request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<FriendRequestResponse>> getFriendRequests(
            @RequestParam(defaultValue = "incoming") String direction,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        List<FriendRequestResponse> response = friendService.getFriendRequests(direction, currentUserId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/accept")
    public ResponseEntity<FriendRequestResponse> acceptFriendRequest(
            @PathVariable UUID id,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        FriendRequestResponse response = friendService.acceptFriendRequest(id, currentUserId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/decline")
    public ResponseEntity<FriendRequestResponse> declineFriendRequest(
            @PathVariable UUID id,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        FriendRequestResponse response = friendService.declineFriendRequest(id, currentUserId);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> cancelFriendRequest(
            @PathVariable UUID id,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        friendService.cancelFriendRequest(id, currentUserId);
        return ResponseEntity.noContent().build();
    }
}
