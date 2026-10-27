package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.security.CustomUserDetails;
import app.spliz.service.BalanceService;
import app.spliz.service.ExpenseService;
import app.spliz.service.SettlementService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/groups/{groupId}")
public class ExpenseController {

    private final ExpenseService expenseService;
    private final BalanceService balanceService;
    private final SettlementService settlementService;

    public ExpenseController(
            ExpenseService expenseService,
            BalanceService balanceService,
            SettlementService settlementService) {
        this.expenseService = expenseService;
        this.balanceService = balanceService;
        this.settlementService = settlementService;
    }

    private UUID getAuthenticatedUserId(CustomUserDetails userDetails) {
        if (userDetails == null) {
            throw new InvalidCredentialsException("Full authentication is required to access this resource");
        }
        return userDetails.getUserId();
    }

    // --- Expense Management ---

    @PostMapping("/expenses")
    public ResponseEntity<ExpenseResponse> createExpense(
            @PathVariable UUID groupId,
            @Valid @RequestBody CreateExpenseRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        ExpenseResponse response = expenseService.createExpense(groupId, request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/expenses")
    public ResponseEntity<List<ExpenseResponse>> getGroupExpenses(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        List<ExpenseResponse> response = expenseService.getGroupExpenses(groupId, currentUserId);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/expenses/{expenseId}")
    public ResponseEntity<ExpenseResponse> getExpense(
            @PathVariable UUID groupId,
            @PathVariable UUID expenseId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        ExpenseResponse response = expenseService.getExpense(groupId, expenseId, currentUserId);
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/expenses/{expenseId}")
    public ResponseEntity<ExpenseResponse> updateExpense(
            @PathVariable UUID groupId,
            @PathVariable UUID expenseId,
            @Valid @RequestBody UpdateExpenseRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        ExpenseResponse response = expenseService.updateExpense(groupId, expenseId, request, currentUserId);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/expenses/{expenseId}")
    public ResponseEntity<Void> deleteExpense(
            @PathVariable UUID groupId,
            @PathVariable UUID expenseId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        expenseService.deleteExpense(groupId, expenseId, currentUserId);
        return ResponseEntity.noContent().build();
    }

    // --- Balances ---

    @GetMapping("/balances")
    public ResponseEntity<GroupBalancesResponse> getGroupBalances(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupBalancesResponse response = balanceService.getGroupBalances(groupId, currentUserId);
        return ResponseEntity.ok(response);
    }

    // --- Settlement Suggestions ---

    @GetMapping("/settlement-suggestions")
    public ResponseEntity<GroupSettlementSuggestionsResponse> getSettlementSuggestions(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupSettlementSuggestionsResponse response = balanceService.getSettlementSuggestions(groupId, currentUserId);
        return ResponseEntity.ok(response);
    }

    // --- Recorded Settlements ---

    @PostMapping("/settlements")
    public ResponseEntity<SettlementResponse> recordSettlement(
            @PathVariable UUID groupId,
            @Valid @RequestBody CreateSettlementRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        SettlementResponse response = settlementService.recordSettlement(groupId, request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/settlements")
    public ResponseEntity<List<SettlementResponse>> getGroupSettlements(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        List<SettlementResponse> response = settlementService.getGroupSettlements(groupId, currentUserId);
        return ResponseEntity.ok(response);
    }
}
