package app.spliz.controller;

import app.spliz.dto.UserSearchResultResponse;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.security.CustomUserDetails;
import app.spliz.service.UserDiscoveryService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/users")
public class UserSearchController {

    private final UserDiscoveryService userDiscoveryService;

    public UserSearchController(UserDiscoveryService userDiscoveryService) {
        this.userDiscoveryService = userDiscoveryService;
    }

    private UUID getAuthenticatedUserId(CustomUserDetails userDetails) {
        if (userDetails == null) {
            throw new InvalidCredentialsException("Full authentication is required to access this resource");
        }
        return userDetails.getUserId();
    }

    @GetMapping("/search")
    public ResponseEntity<List<UserSearchResultResponse>> searchUsers(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String q,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        List<UserSearchResultResponse> results = userDiscoveryService.searchUsers(type, q, currentUserId);
        return ResponseEntity.ok(results);
    }
}
