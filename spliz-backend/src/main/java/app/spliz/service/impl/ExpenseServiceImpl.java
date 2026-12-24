package app.spliz.service.impl;

import app.spliz.dto.*;
import app.spliz.entity.Expense;
import app.spliz.entity.ExpenseShare;
import app.spliz.entity.Group;
import app.spliz.entity.GroupMember;
import app.spliz.entity.User;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.SplitMethod;
import app.spliz.event.AppEvent;
import app.spliz.exception.BadRequestException;
import app.spliz.exception.ForbiddenException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.ExpenseRepository;
import app.spliz.repository.ExpenseShareRepository;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.service.ExpenseService;
import app.spliz.service.SseEmitterService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
@Transactional
public class ExpenseServiceImpl implements ExpenseService {

    private final ExpenseRepository expenseRepository;
    private final ExpenseShareRepository expenseShareRepository;
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final app.spliz.service.ActivityLogService activityLogService;
    private final SseEmitterService sseEmitterService;

    public ExpenseServiceImpl(
            ExpenseRepository expenseRepository,
            ExpenseShareRepository expenseShareRepository,
            GroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            app.spliz.service.ActivityLogService activityLogService,
            SseEmitterService sseEmitterService) {
        this.expenseRepository = expenseRepository;
        this.expenseShareRepository = expenseShareRepository;
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.activityLogService = activityLogService;
        this.sseEmitterService = sseEmitterService;
    }

    @Override
    public ExpenseResponse createExpense(UUID groupId, CreateExpenseRequest request, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        if (request.getAmountPaise() == null || request.getAmountPaise() <= 0) {
            throw new BadRequestException("Amount must be a positive integer in paise", "amountPaise", "Must be positive");
        }

        GroupMember payer = resolveMember(groupId, request.getPaidByMemberId(), caller);
        LocalDate expenseDate = request.getExpenseDate() != null ? request.getExpenseDate() : LocalDate.now();

        // 1. Validate participants and calculate allocations BEFORE persisting expense
        List<ExpenseShareAllocation> allocations = calculateAndValidateAllocations(
                groupId, request.getAmountPaise(), request.getSplitMethod(), request.getParticipants());

        // 2. Persist expense
        Expense expense = new Expense(
                group,
                caller.getUser(),
                payer,
                request.getDescription().trim(),
                request.getAmountPaise(),
                expenseDate,
                request.getSplitMethod()
        );
        expense.setCategory(request.getCategory() != null ? request.getCategory().trim() : null);
        expense.setCurrency("INR");
        Expense savedExpense = expenseRepository.save(expense);

        // 3. Persist shares
        List<ExpenseShare> shares = new ArrayList<>();
        for (ExpenseShareAllocation alloc : allocations) {
            shares.add(new ExpenseShare(savedExpense, alloc.member(), alloc.sharePaise(), alloc.basisPoints()));
        }
        List<ExpenseShare> savedShares = expenseShareRepository.saveAll(shares);

        activityLogService.log(group, caller.getUser(), "EXPENSE_CREATED", "EXPENSE", savedExpense.getId(), "Created expense '" + savedExpense.getDescription() + "'");

        sseEmitterService.sendToGroup(groupId, AppEvent.of("expense.created", savedExpense.getId(), groupId, currentUserId));
        sseEmitterService.sendToGroup(groupId, AppEvent.of("balance.updated", savedExpense.getId(), groupId, currentUserId));

        return mapToExpenseResponse(savedExpense, savedShares);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ExpenseResponse> getGroupExpenses(UUID groupId, UUID currentUserId) {
        groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        List<Expense> expenses = expenseRepository.findByGroup_IdAndDeletedAtIsNullOrderByExpenseDateDescCreatedAtDesc(groupId);

        return expenses.stream().map(e -> {
            List<ExpenseShare> shares = expenseShareRepository.findByExpense_Id(e.getId());
            return mapToExpenseResponse(e, shares);
        }).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ExpenseResponse getExpense(UUID groupId, UUID expenseId, UUID currentUserId) {
        groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        Expense expense = expenseRepository.findByIdAndGroup_IdAndDeletedAtIsNull(expenseId, groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense not found with id: " + expenseId));

        List<ExpenseShare> shares = expenseShareRepository.findByExpense_Id(expense.getId());
        return mapToExpenseResponse(expense, shares);
    }

    @Override
    public ExpenseResponse updateExpense(UUID groupId, UUID expenseId, UpdateExpenseRequest request, UUID currentUserId) {
        groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        Expense expense = expenseRepository.findByIdAndGroup_IdAndDeletedAtIsNull(expenseId, groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense not found with id: " + expenseId));

        // Check permissions: creator, payer, OWNER, or ADMIN
        boolean isCreator = expense.getCreatedBy().getId().equals(currentUserId);
        boolean isPayer = expense.getPaidByMember().getUser().getId().equals(currentUserId);
        boolean isPrivileged = caller.getRole() == GroupRole.OWNER || caller.getRole() == GroupRole.ADMIN;

        if (!isCreator && !isPayer && !isPrivileged) {
            throw new ForbiddenException("Only the expense creator, payer, or group admins can edit this expense");
        }

        if (request.getDescription() != null && !request.getDescription().isBlank()) {
            expense.setDescription(request.getDescription().trim());
        }
        if (request.getCategory() != null) {
            expense.setCategory(request.getCategory().trim());
        }
        if (request.getExpenseDate() != null) {
            expense.setExpenseDate(request.getExpenseDate());
        }
        if (request.getPaidByMemberId() != null) {
            GroupMember payer = resolveMember(groupId, request.getPaidByMemberId(), caller);
            expense.setPaidByMember(payer);
        }

        Long amountPaise = request.getAmountPaise() != null ? request.getAmountPaise() : expense.getAmountPaise();
        if (amountPaise <= 0) {
            throw new BadRequestException("Amount must be a positive integer in paise", "amountPaise", "Must be positive");
        }
        expense.setAmountPaise(amountPaise);

        SplitMethod splitMethod = request.getSplitMethod() != null ? request.getSplitMethod() : expense.getSplitMethod();
        expense.setSplitMethod(splitMethod);
        expense.setUpdatedAt(Instant.now());

        List<ExpenseShare> shares;
        if (request.getParticipants() != null) {
            // Validate new allocations BEFORE modifying existing shares
            List<ExpenseShareAllocation> allocations = calculateAndValidateAllocations(
                    groupId, amountPaise, splitMethod, request.getParticipants());

            expenseShareRepository.deleteByExpense_Id(expense.getId());
            expenseShareRepository.flush();

            List<ExpenseShare> newShares = new ArrayList<>();
            for (ExpenseShareAllocation alloc : allocations) {
                newShares.add(new ExpenseShare(expense, alloc.member(), alloc.sharePaise(), alloc.basisPoints()));
            }
            shares = expenseShareRepository.saveAll(newShares);
        } else {
            shares = expenseShareRepository.findByExpense_Id(expense.getId());
        }

        Expense saved = expenseRepository.save(expense);
        activityLogService.log(expense.getGroup(), caller.getUser(), "EXPENSE_UPDATED", "EXPENSE", saved.getId(), "Updated expense '" + saved.getDescription() + "'");

        sseEmitterService.sendToGroup(groupId, AppEvent.of("expense.updated", saved.getId(), groupId, currentUserId));
        sseEmitterService.sendToGroup(groupId, AppEvent.of("balance.updated", saved.getId(), groupId, currentUserId));

        return mapToExpenseResponse(saved, shares);
    }

    @Override
    public void deleteExpense(UUID groupId, UUID expenseId, UUID currentUserId) {
        groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        Expense expense = expenseRepository.findByIdAndGroup_IdAndDeletedAtIsNull(expenseId, groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense not found with id: " + expenseId));

        boolean isCreator = expense.getCreatedBy().getId().equals(currentUserId);
        boolean isPayer = expense.getPaidByMember().getUser().getId().equals(currentUserId);
        boolean isPrivileged = caller.getRole() == GroupRole.OWNER || caller.getRole() == GroupRole.ADMIN;

        if (!isCreator && !isPayer && !isPrivileged) {
            throw new ForbiddenException("Only the expense creator, payer, or group admins can delete this expense");
        }

        expense.setDeletedAt(Instant.now());
        expenseRepository.save(expense);

        activityLogService.log(expense.getGroup(), caller.getUser(), "EXPENSE_DELETED", "EXPENSE", expense.getId(), "Deleted expense '" + expense.getDescription() + "'");

        sseEmitterService.sendToGroup(groupId, AppEvent.of("expense.deleted", expense.getId(), groupId, currentUserId));
        sseEmitterService.sendToGroup(groupId, AppEvent.of("balance.updated", expense.getId(), groupId, currentUserId));
    }

    private GroupMember resolveMember(UUID groupId, UUID memberOrUserId, GroupMember fallback) {
        if (memberOrUserId == null) {
            return fallback;
        }

        Optional<GroupMember> memberOpt = groupMemberRepository.findById(memberOrUserId)
                .filter(m -> m.getGroup().getId().equals(groupId) && m.getLeftAt() == null);

        if (memberOpt.isEmpty()) {
            memberOpt = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, memberOrUserId);
        }

        return memberOpt.orElseThrow(() ->
                new BadRequestException("Member with ID " + memberOrUserId + " is not an active member of this group", "paidByMemberId", "Invalid group member"));
    }

    private record ExpenseShareAllocation(GroupMember member, long sharePaise, Integer basisPoints) {}

    private List<ExpenseShareAllocation> calculateAndValidateAllocations(
            UUID groupId, Long amountPaise, SplitMethod splitMethod,
            List<ParticipantShareRequest> participantRequests) {

        if (participantRequests == null || participantRequests.isEmpty()) {
            throw new BadRequestException("At least one participant is required", "participants", "Cannot be empty");
        }

        // 1. Resolve each participant to an active GroupMember, checking for invalid members and duplicates
        Set<UUID> seenMembers = new HashSet<>();
        List<GroupMember> participants = new ArrayList<>();
        Map<UUID, ParticipantShareRequest> requestMap = new LinkedHashMap<>();

        for (ParticipantShareRequest pReq : participantRequests) {
            if (pReq.getMemberId() == null) {
                throw new BadRequestException("Participant member ID is required", "participants", "Missing memberId");
            }
            GroupMember member = resolveMember(groupId, pReq.getMemberId(), null);
            if (!seenMembers.add(member.getId())) {
                throw new BadRequestException("Duplicate participant in split: " + member.getUser().getDisplayName(), "participants", "Duplicate participant");
            }
            participants.add(member);
            requestMap.put(member.getId(), pReq);
        }

        List<ExpenseShareAllocation> allocations = new ArrayList<>();

        if (splitMethod == SplitMethod.EQUAL) {
            int n = participants.size();
            long base = amountPaise / n;
            int remainder = (int) (amountPaise % n);

            // Deterministic sort: by member ID string
            participants.sort(Comparator.comparing(m -> m.getId().toString()));

            for (int i = 0; i < n; i++) {
                GroupMember m = participants.get(i);
                long sharePaise = base + (i < remainder ? 1L : 0L);
                allocations.add(new ExpenseShareAllocation(m, sharePaise, null));
            }

        } else if (splitMethod == SplitMethod.EXACT) {
            long totalExact = 0;
            for (GroupMember m : participants) {
                ParticipantShareRequest pReq = requestMap.get(m.getId());
                Long share = pReq.getSharePaise();
                if (share == null || share < 0) {
                    throw new BadRequestException("Exact share for participant must be a non-negative integer", "participants", "Invalid sharePaise");
                }
                totalExact += share;
                allocations.add(new ExpenseShareAllocation(m, share, null));
            }
            if (totalExact != amountPaise) {
                throw new BadRequestException("Sum of exact shares (" + totalExact + " paise) does not equal expense amount (" + amountPaise + " paise)", "participants", "Mismatched total");
            }

        } else if (splitMethod == SplitMethod.PERCENTAGE) {
            int totalBasisPoints = 0;
            for (GroupMember m : participants) {
                ParticipantShareRequest pReq = requestMap.get(m.getId());
                Integer bp = pReq.getPercentageBasisPoints();
                if (bp == null || bp < 0) {
                    throw new BadRequestException("Percentage basis points must be a non-negative integer", "participants", "Invalid basis points");
                }
                totalBasisPoints += bp;
            }
            if (totalBasisPoints != 10000) {
                throw new BadRequestException("Sum of percentage basis points (" + totalBasisPoints + ") must equal 10000 (100%)", "participants", "Invalid percentage sum");
            }

            // Deterministic calculation without floating point
            // Sort by basis points descending, then member ID string
            participants.sort(Comparator.<GroupMember, Integer>comparing(m -> requestMap.get(m.getId()).getPercentageBasisPoints()).reversed()
                    .thenComparing(m -> m.getId().toString()));

            long allocatedSum = 0;
            Map<UUID, Long> calculatedShares = new LinkedHashMap<>();
            for (GroupMember m : participants) {
                int bp = requestMap.get(m.getId()).getPercentageBasisPoints();
                long rawShare = (amountPaise * bp) / 10000;
                calculatedShares.put(m.getId(), rawShare);
                allocatedSum += rawShare;
            }

            int remainder = (int) (amountPaise - allocatedSum);
            for (int i = 0; i < remainder; i++) {
                GroupMember m = participants.get(i);
                calculatedShares.put(m.getId(), calculatedShares.get(m.getId()) + 1L);
            }

            for (GroupMember m : participants) {
                int bp = requestMap.get(m.getId()).getPercentageBasisPoints();
                allocations.add(new ExpenseShareAllocation(m, calculatedShares.get(m.getId()), bp));
            }
        }

        return allocations;
    }

    private ExpenseResponse mapToExpenseResponse(Expense e, List<ExpenseShare> shares) {
        List<ExpenseShareResponse> shareResponses = shares.stream().map(s -> new ExpenseShareResponse(
                s.getId(),
                s.getMember().getId(),
                s.getMember().getUser().getId(),
                s.getMember().getUser().getDisplayName(),
                s.getSharePaise(),
                s.getPercentageBasisPoints()
        )).toList();

        return new ExpenseResponse(
                e.getId(),
                e.getGroup().getId(),
                e.getDescription(),
                e.getAmountPaise(),
                e.getCurrency(),
                e.getCategory(),
                e.getExpenseDate(),
                e.getSplitMethod(),
                e.getPaidByMember().getId(),
                e.getPaidByMember().getUser().getId(),
                e.getPaidByMember().getUser().getDisplayName(),
                e.getCreatedBy().getId(),
                e.getCreatedBy().getDisplayName(),
                shareResponses,
                e.getCreatedAt(),
                e.getUpdatedAt()
        );
    }
}
