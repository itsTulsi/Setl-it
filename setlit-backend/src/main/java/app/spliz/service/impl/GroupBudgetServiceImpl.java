package app.spliz.service.impl;

import app.spliz.dto.CreateBudgetRequest;
import app.spliz.dto.GroupBudgetResponse;
import app.spliz.dto.UpdateBudgetRequest;
import app.spliz.entity.Group;
import app.spliz.entity.GroupBudget;
import app.spliz.entity.GroupMember;
import app.spliz.entity.User;
import app.spliz.entity.enums.BudgetPeriod;
import app.spliz.entity.enums.GroupRole;
import app.spliz.event.AppEvent;
import app.spliz.exception.BadRequestException;
import app.spliz.exception.DuplicateResourceException;
import app.spliz.exception.ForbiddenException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.GroupBudgetRepository;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.repository.UserRepository;
import app.spliz.service.ActivityLogService;
import app.spliz.service.GroupBudgetService;
import app.spliz.service.SseEmitterService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Service
@Transactional
public class GroupBudgetServiceImpl implements GroupBudgetService {

    private final GroupBudgetRepository groupBudgetRepository;
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final UserRepository userRepository;
    private final ActivityLogService activityLogService;
    private final SseEmitterService sseEmitterService;

    public GroupBudgetServiceImpl(
            GroupBudgetRepository groupBudgetRepository,
            GroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            UserRepository userRepository,
            ActivityLogService activityLogService,
            SseEmitterService sseEmitterService) {
        this.groupBudgetRepository = groupBudgetRepository;
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.userRepository = userRepository;
        this.activityLogService = activityLogService;
        this.sseEmitterService = sseEmitterService;
    }

    @Override
    @Transactional(readOnly = true)
    public GroupBudgetResponse getBudget(UUID groupId, UUID currentUserId) {
        groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        GroupBudget budget = groupBudgetRepository.findByGroup_Id(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("No budget set for group: " + groupId));

        return mapToResponse(budget);
    }

    @Override
    public GroupBudgetResponse createBudget(UUID groupId, CreateBudgetRequest request, UUID currentUserId) {
        Group group = validateAdminOrOwnerAccess(groupId, currentUserId);
        validateAmount(request.getAmountPaise());

        BudgetPeriod period = request.getPeriod() != null ? request.getPeriod() : BudgetPeriod.MONTHLY;

        Optional<GroupBudget> existingOpt = groupBudgetRepository.findByGroup_IdAndPeriod(groupId, period);
        if (existingOpt.isPresent()) {
            throw new DuplicateResourceException("A budget for period " + period + " already exists for this group");
        }

        User caller = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + currentUserId));

        GroupBudget budget = new GroupBudget(group, request.getAmountPaise(), period, caller);
        GroupBudget saved = groupBudgetRepository.save(budget);

        activityLogService.log(
                group,
                caller,
                "BUDGET_CREATED",
                "GROUP_BUDGET",
                saved.getId(),
                "Set group budget to " + formatAmount(saved.getAmountPaise()) + " (" + period + ")"
        );

        return mapToResponse(saved);
    }

    @Override
    public GroupBudgetResponse putBudget(UUID groupId, CreateBudgetRequest request, UUID currentUserId) {
        Group group = validateAdminOrOwnerAccess(groupId, currentUserId);
        validateAmount(request.getAmountPaise());

        BudgetPeriod period = request.getPeriod() != null ? request.getPeriod() : BudgetPeriod.MONTHLY;
        User caller = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + currentUserId));

        Optional<GroupBudget> existingOpt = groupBudgetRepository.findByGroup_Id(groupId);
        GroupBudget budget;
        String eventType;

        if (existingOpt.isPresent()) {
            budget = existingOpt.get();
            budget.setAmountPaise(request.getAmountPaise());
            budget.setPeriod(period);
            budget.setUpdatedAt(Instant.now());
            eventType = "BUDGET_UPDATED";
        } else {
            budget = new GroupBudget(group, request.getAmountPaise(), period, caller);
            eventType = "BUDGET_CREATED";
        }

        GroupBudget saved = groupBudgetRepository.save(budget);
        activityLogService.log(
                group,
                caller,
                eventType,
                "GROUP_BUDGET",
                saved.getId(),
                "Updated group budget to " + formatAmount(saved.getAmountPaise()) + " (" + period + ")"
        );

        sseEmitterService.sendToGroup(groupId, AppEvent.of("budget.updated", saved.getId(), groupId, currentUserId));

        return mapToResponse(saved);
    }

    @Override
    public GroupBudgetResponse updateBudget(UUID groupId, UpdateBudgetRequest request, UUID currentUserId) {
        Group group = validateAdminOrOwnerAccess(groupId, currentUserId);
        validateAmount(request.getAmountPaise());

        GroupBudget budget = groupBudgetRepository.findByGroup_Id(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("No budget found to update for group: " + groupId));

        budget.setAmountPaise(request.getAmountPaise());
        if (request.getPeriod() != null) {
            budget.setPeriod(request.getPeriod());
        }
        budget.setUpdatedAt(Instant.now());

        GroupBudget saved = groupBudgetRepository.save(budget);
        User caller = userRepository.findById(currentUserId).orElse(null);

        activityLogService.log(
                group,
                caller,
                "BUDGET_UPDATED",
                "GROUP_BUDGET",
                saved.getId(),
                "Updated group budget to " + formatAmount(saved.getAmountPaise()) + " (" + saved.getPeriod() + ")"
        );

        sseEmitterService.sendToGroup(groupId, AppEvent.of("budget.updated", saved.getId(), groupId, currentUserId));

        return mapToResponse(saved);
    }

    @Override
    public void deleteBudget(UUID groupId, UUID currentUserId) {
        Group group = validateAdminOrOwnerAccess(groupId, currentUserId);

        GroupBudget budget = groupBudgetRepository.findByGroup_Id(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("No budget found to delete for group: " + groupId));

        UUID budgetId = budget.getId();
        groupBudgetRepository.delete(budget);

        User caller = userRepository.findById(currentUserId).orElse(null);
        activityLogService.log(
                group,
                caller,
                "BUDGET_DELETED",
                "GROUP_BUDGET",
                budgetId,
                "Deleted group budget"
        );

        sseEmitterService.sendToGroup(groupId, AppEvent.of("budget.updated", budgetId, groupId, currentUserId));
    }

    private Group validateAdminOrOwnerAccess(UUID groupId, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        if (caller.getRole() != GroupRole.OWNER && caller.getRole() != GroupRole.ADMIN) {
            throw new ForbiddenException("Only group owners and admins can manage the budget");
        }

        return group;
    }

    private void validateAmount(Long amountPaise) {
        if (amountPaise == null || amountPaise <= 0) {
            throw new BadRequestException("Budget amount must be positive", "amountPaise", "Must be greater than 0");
        }
    }

    private String formatAmount(Long paise) {
        if (paise == null) return "₹0.00";
        BigDecimal rupees = BigDecimal.valueOf(paise, 2);
        return "₹" + rupees.toPlainString();
    }

    private GroupBudgetResponse mapToResponse(GroupBudget b) {
        return new GroupBudgetResponse(
                b.getId(),
                b.getGroup().getId(),
                b.getAmountPaise(),
                b.getPeriod(),
                b.getCreatedBy().getId(),
                b.getCreatedAt(),
                b.getUpdatedAt()
        );
    }
}
