package app.spliz.service;

import app.spliz.dto.UserSearchResultResponse;

import java.util.List;
import java.util.UUID;

public interface UserDiscoveryService {
    List<UserSearchResultResponse> searchUsers(String type, String query, UUID currentUserId);
}
