package app.spliz.service;

import app.spliz.dto.CreateExpenseRequest;
import app.spliz.dto.ExpenseResponse;
import app.spliz.dto.UpdateExpenseRequest;

import java.util.List;
import java.util.UUID;

public interface ExpenseService {

    ExpenseResponse createExpense(UUID groupId, CreateExpenseRequest request, UUID currentUserId);

    List<ExpenseResponse> getGroupExpenses(UUID groupId, UUID currentUserId);

    ExpenseResponse getExpense(UUID groupId, UUID expenseId, UUID currentUserId);

    ExpenseResponse updateExpense(UUID groupId, UUID expenseId, UpdateExpenseRequest request, UUID currentUserId);

    void deleteExpense(UUID groupId, UUID expenseId, UUID currentUserId);
}
