package app.spliz.service.impl;

import app.spliz.dto.CreateFriendRequest;
import app.spliz.dto.FriendRequestResponse;
import app.spliz.dto.FriendResponse;
import app.spliz.entity.FriendRequest;
import app.spliz.entity.User;
import app.spliz.entity.UserPrivacy;
import app.spliz.entity.enums.FriendRequestStatus;
import app.spliz.event.AppEvent;
import app.spliz.exception.BadRequestException;
import app.spliz.exception.DuplicateResourceException;
import app.spliz.exception.ForbiddenException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.FriendRequestRepository;
import app.spliz.repository.UserPrivacyRepository;
import app.spliz.repository.UserRepository;
import app.spliz.service.FriendService;
import app.spliz.service.SseEmitterService;
import app.spliz.util.MaskingUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class FriendServiceImpl implements FriendService {

    private final FriendRequestRepository friendRequestRepository;
    private final UserRepository userRepository;
    private final UserPrivacyRepository userPrivacyRepository;
    private final SseEmitterService sseEmitterService;

    public FriendServiceImpl(FriendRequestRepository friendRequestRepository,
                             UserRepository userRepository,
                             UserPrivacyRepository userPrivacyRepository,
                             SseEmitterService sseEmitterService) {
        this.friendRequestRepository = friendRequestRepository;
        this.userRepository = userRepository;
        this.userPrivacyRepository = userPrivacyRepository;
        this.sseEmitterService = sseEmitterService;
    }

    @Override
    public FriendRequestResponse sendFriendRequest(CreateFriendRequest request, UUID currentUserId) {
        if (request == null || request.getRecipientUserId() == null) {
            throw new BadRequestException("Recipient user ID is required", "recipientUserId", "Required");
        }

        UUID recipientId = request.getRecipientUserId();

        if (currentUserId.equals(recipientId)) {
            throw new BadRequestException("Cannot send a friend request to yourself", "recipientUserId", "Cannot add self");
        }

        User sender = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Sender user not found with id: " + currentUserId));

        User recipient = userRepository.findById(recipientId)
                .orElseThrow(() -> new ResourceNotFoundException("Recipient user not found with id: " + recipientId));

        if (friendRequestRepository.areFriends(currentUserId, recipientId)) {
            throw new DuplicateResourceException("You are already friends with this user", "recipientUserId", "Already friends");
        }

        if (friendRequestRepository.findBySender_IdAndRecipient_IdAndStatus(currentUserId, recipientId, FriendRequestStatus.PENDING).isPresent()) {
            throw new DuplicateResourceException("A friend request has already been sent to this user", "recipientUserId", "Request already pending");
        }

        if (friendRequestRepository.findBySender_IdAndRecipient_IdAndStatus(recipientId, currentUserId, FriendRequestStatus.PENDING).isPresent()) {
            throw new DuplicateResourceException("A friend request from this user is already pending for you", "recipientUserId", "Pending request exists in reverse direction");
        }

        FriendRequest friendRequest = new FriendRequest(sender, recipient);
        friendRequest.setStatus(FriendRequestStatus.PENDING);
        friendRequest.setCreatedAt(Instant.now());

        FriendRequest saved = friendRequestRepository.save(friendRequest);
        sseEmitterService.sendToUser(recipientId, AppEvent.of("friend_request.created", saved.getId(), null, currentUserId));
        return mapToResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<FriendRequestResponse> getFriendRequests(String direction, UUID currentUserId) {
        String dir = (direction == null || direction.isBlank()) ? "incoming" : direction.trim().toLowerCase();
        List<FriendRequest> requests;

        if ("incoming".equals(dir)) {
            requests = friendRequestRepository.findByRecipient_IdAndStatusOrderByCreatedAtDesc(currentUserId, FriendRequestStatus.PENDING);
        } else if ("outgoing".equals(dir)) {
            requests = friendRequestRepository.findBySender_IdAndStatusOrderByCreatedAtDesc(currentUserId, FriendRequestStatus.PENDING);
        } else {
            throw new BadRequestException("Invalid direction: must be 'incoming' or 'outgoing'", "direction", "Invalid direction");
        }

        return requests.stream().map(this::mapToResponse).toList();
    }

    @Override
    public FriendRequestResponse acceptFriendRequest(UUID requestId, UUID currentUserId) {
        FriendRequest request = friendRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Friend request not found with id: " + requestId));

        if (!request.getRecipient().getId().equals(currentUserId)) {
            throw new ForbiddenException("Only the recipient can accept a friend request");
        }

        if (request.getStatus() != FriendRequestStatus.PENDING) {
            throw new BadRequestException("Friend request is not pending");
        }

        if (friendRequestRepository.areFriends(request.getSender().getId(), request.getRecipient().getId())) {
            throw new DuplicateResourceException("Already friends with this user");
        }

        request.setStatus(FriendRequestStatus.ACCEPTED);
        request.setRespondedAt(Instant.now());

        FriendRequest saved = friendRequestRepository.save(request);
        sseEmitterService.sendToUser(request.getSender().getId(), AppEvent.of("friend_request.accepted", saved.getId(), null, currentUserId));
        sseEmitterService.sendToUser(currentUserId, AppEvent.of("friend_request.accepted", saved.getId(), null, currentUserId));
        return mapToResponse(saved);
    }

    @Override
    public FriendRequestResponse declineFriendRequest(UUID requestId, UUID currentUserId) {
        FriendRequest request = friendRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Friend request not found with id: " + requestId));

        if (!request.getRecipient().getId().equals(currentUserId)) {
            throw new ForbiddenException("Only the recipient can decline a friend request");
        }

        if (request.getStatus() != FriendRequestStatus.PENDING) {
            throw new BadRequestException("Friend request is not pending");
        }

        request.setStatus(FriendRequestStatus.DECLINED);
        request.setRespondedAt(Instant.now());

        FriendRequest saved = friendRequestRepository.save(request);
        sseEmitterService.sendToUser(request.getSender().getId(), AppEvent.of("friend_request.declined", saved.getId(), null, currentUserId));
        sseEmitterService.sendToUser(currentUserId, AppEvent.of("friend_request.declined", saved.getId(), null, currentUserId));
        return mapToResponse(saved);
    }

    @Override
    public void cancelFriendRequest(UUID requestId, UUID currentUserId) {
        FriendRequest request = friendRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Friend request not found with id: " + requestId));

        if (!request.getSender().getId().equals(currentUserId)) {
            throw new ForbiddenException("Only the sender can cancel a friend request");
        }

        if (request.getStatus() != FriendRequestStatus.PENDING) {
            throw new BadRequestException("Friend request is not pending");
        }

        request.setStatus(FriendRequestStatus.CANCELLED);
        request.setRespondedAt(Instant.now());
        friendRequestRepository.save(request);
        sseEmitterService.sendToUser(request.getRecipient().getId(), AppEvent.of("friend_request.cancelled", request.getId(), null, currentUserId));
        sseEmitterService.sendToUser(currentUserId, AppEvent.of("friend_request.cancelled", request.getId(), null, currentUserId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<FriendResponse> getFriends(UUID currentUserId) {
        List<FriendRequest> acceptedRequests = friendRequestRepository.findAllAcceptedForUser(currentUserId);
        List<FriendResponse> friends = new ArrayList<>();

        for (FriendRequest fr : acceptedRequests) {
            User friend = fr.getSender().getId().equals(currentUserId) ? fr.getRecipient() : fr.getSender();
            UserPrivacy privacy = userPrivacyRepository.findById(friend.getId()).orElse(null);

            String email = (privacy != null && privacy.isFriendsCanSeeEmail()) ? friend.getEmail() : null;
            String maskedMobile = MaskingUtils.maskMobile(friend.getMobileE164());
            String maskedUpi = MaskingUtils.maskUpi(friend.getUpiId());
            String initials = computeInitials(friend.getDisplayName());
            Instant since = fr.getRespondedAt() != null ? fr.getRespondedAt() : fr.getCreatedAt();

            friends.add(new FriendResponse(
                    friend.getId(),
                    friend.getDisplayName(),
                    initials,
                    null,
                    email,
                    maskedMobile,
                    maskedUpi,
                    since
            ));
        }

        return friends;
    }

    @Override
    public void removeFriend(UUID friendUserId, UUID currentUserId) {
        if (currentUserId.equals(friendUserId)) {
            throw new BadRequestException("Cannot remove yourself as a friend");
        }

        FriendRequest friendship = friendRequestRepository.findAcceptedBetween(currentUserId, friendUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Friendship not found with user: " + friendUserId));

        friendship.setStatus(FriendRequestStatus.CANCELLED);
        friendship.setRespondedAt(Instant.now());
        friendRequestRepository.save(friendship);
        sseEmitterService.sendToUser(friendUserId, AppEvent.of("friend.removed", friendship.getId(), null, currentUserId));
        sseEmitterService.sendToUser(currentUserId, AppEvent.of("friend.removed", friendship.getId(), null, currentUserId));
    }

    private FriendRequestResponse mapToResponse(FriendRequest fr) {
        return new FriendRequestResponse(
                fr.getId(),
                fr.getSender().getId(),
                fr.getSender().getDisplayName(),
                fr.getRecipient().getId(),
                fr.getRecipient().getDisplayName(),
                fr.getStatus(),
                fr.getCreatedAt(),
                fr.getRespondedAt()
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
