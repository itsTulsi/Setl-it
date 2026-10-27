package app.spliz.service.impl;

import app.spliz.dto.UserSearchResultResponse;
import app.spliz.entity.FriendRequest;
import app.spliz.entity.User;
import app.spliz.entity.UserPrivacy;
import app.spliz.entity.enums.FriendRequestStatus;
import app.spliz.exception.BadRequestException;
import app.spliz.exception.RateLimitExceededException;
import app.spliz.repository.FriendRequestRepository;
import app.spliz.repository.UserPrivacyRepository;
import app.spliz.repository.UserRepository;
import app.spliz.service.UserDiscoveryRateLimiter;
import app.spliz.service.UserDiscoveryService;
import app.spliz.util.MaskingUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class UserDiscoveryServiceImpl implements UserDiscoveryService {

    private final UserRepository userRepository;
    private final UserPrivacyRepository userPrivacyRepository;
    private final FriendRequestRepository friendRequestRepository;
    private final UserDiscoveryRateLimiter rateLimiter;

    public UserDiscoveryServiceImpl(UserRepository userRepository,
                                    UserPrivacyRepository userPrivacyRepository,
                                    FriendRequestRepository friendRequestRepository,
                                    UserDiscoveryRateLimiter rateLimiter) {
        this.userRepository = userRepository;
        this.userPrivacyRepository = userPrivacyRepository;
        this.friendRequestRepository = friendRequestRepository;
        this.rateLimiter = rateLimiter;
    }

    @Override
    public List<UserSearchResultResponse> searchUsers(String type, String query, UUID currentUserId) {
        // Enforce rate limiting per user
        if (!rateLimiter.tryAcquire(currentUserId.toString())) {
            throw new RateLimitExceededException("Too many search requests. Please slow down.");
        }

        if (type == null || type.isBlank()) {
            throw new BadRequestException("Search type is required and must be 'name', 'mobile', or 'upi'", "type", "Required");
        }

        String searchType = type.trim().toLowerCase();
        if (query == null || query.isBlank()) {
            throw new BadRequestException("Search query cannot be blank", "q", "Required");
        }

        String trimmedQuery = query.trim();
        List<User> matchedUsers;

        switch (searchType) {
            case "name" -> {
                if (trimmedQuery.length() < 2) {
                    throw new BadRequestException("Search query must be at least 2 characters", "q", "Minimum 2 characters");
                }
                matchedUsers = userRepository.searchByName(trimmedQuery, currentUserId);
            }
            case "mobile" -> {
                String normalizedMobile = trimmedQuery;
                if (!normalizedMobile.startsWith("+") && normalizedMobile.matches("\\d{10}")) {
                    normalizedMobile = "+91" + normalizedMobile;
                }
                matchedUsers = userRepository.searchByMobile(normalizedMobile, currentUserId);
            }
            case "upi" -> {
                String normalizedUpi = trimmedQuery.toLowerCase();
                matchedUsers = userRepository.searchByUpi(normalizedUpi, currentUserId);
            }
            default -> throw new BadRequestException("Invalid search type: must be 'name', 'mobile', or 'upi'", "type", "Invalid type");
        }

        if (matchedUsers.isEmpty()) {
            return Collections.emptyList();
        }

        return matchedUsers.stream()
                .map(targetUser -> mapToSearchResult(targetUser, currentUserId))
                .toList();
    }

    private UserSearchResultResponse mapToSearchResult(User targetUser, UUID currentUserId) {
        String initials = computeInitials(targetUser.getDisplayName());

        // Determine friendship status
        String friendshipStatus = "NONE";
        Optional<FriendRequest> activeRequestOpt = friendRequestRepository.findActiveBetween(currentUserId, targetUser.getId());
        if (activeRequestOpt.isPresent()) {
            FriendRequest fr = activeRequestOpt.get();
            if (fr.getStatus() == FriendRequestStatus.ACCEPTED) {
                friendshipStatus = "FRIENDS";
            } else if (fr.getSender().getId().equals(currentUserId)) {
                friendshipStatus = "PENDING_SENT";
            } else {
                friendshipStatus = "PENDING_RECEIVED";
            }
        }

        // Mask contact identifiers based on privacy opt-in
        UserPrivacy privacy = userPrivacyRepository.findById(targetUser.getId()).orElse(null);
        String maskedMobile = null;
        if (privacy != null && privacy.isDiscoverableByMobile()) {
            maskedMobile = MaskingUtils.maskMobile(targetUser.getMobileE164());
        }

        String maskedUpi = null;
        if (privacy != null && privacy.isDiscoverableByUpi()) {
            maskedUpi = MaskingUtils.maskUpi(targetUser.getUpiId());
        }

        return new UserSearchResultResponse(
                targetUser.getId(),
                targetUser.getDisplayName(),
                initials,
                null,
                maskedMobile,
                maskedUpi,
                friendshipStatus
        );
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
