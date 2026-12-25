package app.spliz.service;

import app.spliz.dto.CreateSettlementRequest;
import app.spliz.dto.SettlementResponse;

import java.util.List;
import java.util.UUID;

public interface SettlementService {

    SettlementResponse recordSettlement(UUID groupId, CreateSettlementRequest request, UUID currentUserId);

    List<SettlementResponse> getGroupSettlements(UUID groupId, UUID currentUserId);

    SettlementResponse confirmSettlement(UUID groupId, UUID settlementId, UUID currentUserId);
}
