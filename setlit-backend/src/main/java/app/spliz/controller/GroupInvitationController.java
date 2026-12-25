package app.spliz.controller;

import app.spliz.dto.GroupInvitationResponse;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.security.CustomUserDetails;
import app.spliz.service.GroupInvitationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/group-invitations")
public class GroupInvitationController {

    private final GroupInvitationService groupInvitationService;

    public GroupInvitationController(GroupInvitationService groupInvitationService) {
        this.groupInvitationService = groupInvitationService;
    }

    private UUID getAuthenticatedUserId(CustomUserDetails userDetails) {
        if (userDetails == null) {
            throw new InvalidCredentialsException("Full authentication is required to access this resource");
        }
        return userDetails.getUserId();
    }

    @GetMapping
    public ResponseEntity<List<GroupInvitationResponse>> getUserInvitations(
            @RequestParam(defaultValue = "incoming") String direction,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        List<GroupInvitationResponse> response = groupInvitationService.getUserInvitations(direction, currentUserId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/accept")
    public ResponseEntity<GroupInvitationResponse> acceptInvitation(
            @PathVariable UUID id,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupInvitationResponse response = groupInvitationService.acceptInvitation(id, currentUserId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/decline")
    public ResponseEntity<GroupInvitationResponse> declineInvitation(
            @PathVariable UUID id,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupInvitationResponse response = groupInvitationService.declineInvitation(id, currentUserId);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> cancelInvitation(
            @PathVariable UUID id,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        groupInvitationService.cancelInvitation(id, currentUserId);
        return ResponseEntity.noContent().build();
    }
}
