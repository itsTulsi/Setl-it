package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.entity.Group;
import app.spliz.entity.GroupMember;
import app.spliz.entity.PaymentReminder;
import app.spliz.entity.User;
import app.spliz.event.AppEvent;
import app.spliz.exception.ForbiddenException;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.repository.PaymentReminderRepository;
import app.spliz.repository.UserRepository;
import app.spliz.security.CustomUserDetails;
import app.spliz.service.ActivityLogService;
import app.spliz.service.BalanceService;
import app.spliz.service.ExpenseService;
import app.spliz.service.SettlementService;
import app.spliz.service.SseEmitterService;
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
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final UserRepository userRepository;
    private final PaymentReminderRepository paymentReminderRepository;
    private final ActivityLogService activityLogService;
    private final SseEmitterService sseEmitterService;

    public ExpenseController(
            ExpenseService expenseService,
            BalanceService balanceService,
            SettlementService settlementService,
            GroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            UserRepository userRepository,
            PaymentReminderRepository paymentReminderRepository,
            ActivityLogService activityLogService,
            SseEmitterService sseEmitterService) {
        this.expenseService = expenseService;
        this.balanceService = balanceService;
        this.settlementService = settlementService;
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.userRepository = userRepository;
        this.paymentReminderRepository = paymentReminderRepository;
        this.activityLogService = activityLogService;
        this.sseEmitterService = sseEmitterService;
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

    @GetMapping("/expenses/{expenseId}/comments")
    public ResponseEntity<List<ExpenseCommentResponse>> getExpenseComments(
            @PathVariable UUID groupId,
            @PathVariable UUID expenseId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        return ResponseEntity.ok(expenseService.getComments(groupId, expenseId, currentUserId));
    }

    @PostMapping("/expenses/{expenseId}/comments")
    public ResponseEntity<ExpenseCommentResponse> addExpenseComment(
            @PathVariable UUID groupId,
            @PathVariable UUID expenseId,
            @Valid @RequestBody CreateCommentRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(expenseService.addComment(groupId, expenseId, request.getBody(), currentUserId));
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

    @PostMapping("/settlements/{settlementId}/confirm")
    public ResponseEntity<SettlementResponse> confirmSettlement(
            @PathVariable UUID groupId,
            @PathVariable UUID settlementId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        return ResponseEntity.ok(settlementService.confirmSettlement(groupId, settlementId, currentUserId));
    }

    @PostMapping("/reminders")
    public ResponseEntity<PaymentReminderResponse> sendReminder(
            @PathVariable UUID groupId,
            @Valid @RequestBody CreateReminderRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found"));
        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not a member of this group"));
        User toUser = userRepository.findById(request.getToUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Recipient not found"));

        String msg = request.getMessage() != null && !request.getMessage().isBlank()
                ? request.getMessage().trim()
                : caller.getUser().getDisplayName() + " reminded you about ₹"
                        + java.math.BigDecimal.valueOf(request.getAmountPaise(), 2).toPlainString()
                        + " in " + group.getName();

        PaymentReminder saved = paymentReminderRepository.save(
                new PaymentReminder(group, caller.getUser(), toUser, request.getAmountPaise(), msg)
        );
        activityLogService.log(group, caller.getUser(), "REMINDER_SENT", "REMINDER", saved.getId(), msg);
        sseEmitterService.sendToUser(toUser.getId(), AppEvent.of("reminder.created", saved.getId(), groupId, currentUserId));

        return ResponseEntity.status(HttpStatus.CREATED).body(new PaymentReminderResponse(
                saved.getId(), groupId, group.getName(), caller.getUser().getId(),
                caller.getUser().getDisplayName(), toUser.getId(), toUser.getDisplayName(),
                saved.getAmountPaise(), saved.getMessage(), saved.getCreatedAt(), saved.getReadAt()
        ));
    }
}
