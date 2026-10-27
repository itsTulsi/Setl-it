package app.spliz.service;

import app.spliz.dto.CreateBudgetRequest;
import app.spliz.dto.GroupBudgetResponse;
import app.spliz.dto.UpdateBudgetRequest;

import java.util.UUID;

public interface GroupBudgetService {

    GroupBudgetResponse getBudget(UUID groupId, UUID currentUserId);

    GroupBudgetResponse createBudget(UUID groupId, CreateBudgetRequest request, UUID currentUserId);

    GroupBudgetResponse putBudget(UUID groupId, CreateBudgetRequest request, UUID currentUserId);

    GroupBudgetResponse updateBudget(UUID groupId, UpdateBudgetRequest request, UUID currentUserId);

    void deleteBudget(UUID groupId, UUID currentUserId);
}
