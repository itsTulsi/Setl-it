package app.spliz.service;

import app.spliz.dto.GroupBalancesResponse;
import app.spliz.dto.GroupSettlementSuggestionsResponse;

import java.util.UUID;

public interface BalanceService {

    GroupBalancesResponse getGroupBalances(UUID groupId, UUID currentUserId);

    GroupSettlementSuggestionsResponse getSettlementSuggestions(UUID groupId, UUID currentUserId);
}
