package app.spliz.service;

import app.spliz.dto.CreateFriendRequest;
import app.spliz.dto.FriendRequestResponse;
import app.spliz.dto.FriendResponse;

import java.util.List;
import java.util.UUID;

public interface FriendService {

    FriendRequestResponse sendFriendRequest(CreateFriendRequest request, UUID currentUserId);

    List<FriendRequestResponse> getFriendRequests(String direction, UUID currentUserId);

    FriendRequestResponse acceptFriendRequest(UUID requestId, UUID currentUserId);

    FriendRequestResponse declineFriendRequest(UUID requestId, UUID currentUserId);

    void cancelFriendRequest(UUID requestId, UUID currentUserId);

    List<FriendResponse> getFriends(UUID currentUserId);

    void removeFriend(UUID friendUserId, UUID currentUserId);
}
