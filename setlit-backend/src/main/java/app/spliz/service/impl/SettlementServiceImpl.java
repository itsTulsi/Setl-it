package app.spliz.service.impl;

import app.spliz.dto.CreateSettlementRequest;
import app.spliz.dto.SettlementResponse;
import app.spliz.entity.Group;
import app.spliz.entity.GroupMember;
import app.spliz.entity.Settlement;
import app.spliz.entity.enums.GroupRole;
import app.spliz.event.AppEvent;
import app.spliz.exception.BadRequestException;
import app.spliz.exception.ForbiddenException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.repository.SettlementRepository;
import app.spliz.service.SettlementService;
import app.spliz.service.SseEmitterService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@Transactional
public class SettlementServiceImpl implements SettlementService {

    private final SettlementRepository settlementRepository;
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final app.spliz.service.ActivityLogService activityLogService;
    private final SseEmitterService sseEmitterService;

    public SettlementServiceImpl(
            SettlementRepository settlementRepository,
            GroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            app.spliz.service.ActivityLogService activityLogService,
            SseEmitterService sseEmitterService) {
        this.settlementRepository = settlementRepository;
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.activityLogService = activityLogService;
        this.sseEmitterService = sseEmitterService;
    }

    @Override
    public SettlementResponse recordSettlement(UUID groupId, CreateSettlementRequest request, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        if (request.getAmountPaise() == null || request.getAmountPaise() <= 0) {
            throw new BadRequestException("Settlement amount must be positive in paise", "amountPaise", "Must be positive");
        }

        GroupMember paidByMember = resolveMember(groupId, request.getPaidByMemberId(), "paidByMemberId");
        GroupMember paidToMember = resolveMember(groupId, request.getPaidToMemberId(), "paidToMemberId");

        if (paidByMember.getId().equals(paidToMember.getId())) {
            throw new BadRequestException("Paying member and receiving member must be different", "paidToMemberId", "Cannot be same member");
        }

        // Caller must be payer, payee, or group owner/admin
        boolean isPayer = paidByMember.getUser().getId().equals(currentUserId);
        boolean isPayee = paidToMember.getUser().getId().equals(currentUserId);
        boolean isPrivileged = caller.getRole() == GroupRole.OWNER || caller.getRole() == GroupRole.ADMIN;

        if (!isPayer && !isPayee && !isPrivileged) {
            throw new ForbiddenException("Only the paying member, receiving member, or group admins can record this settlement");
        }

        LocalDate settlementDate = request.getSettlementDate() != null ? request.getSettlementDate() : LocalDate.now();

        Settlement settlement = new Settlement(
                group,
                paidByMember,
                paidToMember,
                request.getAmountPaise(),
                settlementDate,
                caller.getUser()
        );
        settlement.setNote(request.getNote() != null ? request.getNote().trim() : null);
        settlement.setPaymentMethod(request.getPaymentMethod() != null ? request.getPaymentMethod().trim().toUpperCase() : "UPI");
        if (isPayee) {
            settlement.setConfirmedByReceiver(true);
            settlement.setConfirmedAt(Instant.now());
        }

        Settlement saved = settlementRepository.save(settlement);

        activityLogService.log(
                group,
                caller.getUser(),
                "SETTLEMENT_RECORDED",
                "SETTLEMENT",
                saved.getId(),
                "Recorded settlement of ₹" + java.math.BigDecimal.valueOf(saved.getAmountPaise(), 2).toPlainString()
                        + " from " + paidByMember.getUser().getDisplayName() + " to " + paidToMember.getUser().getDisplayName()
        );

        sseEmitterService.sendToGroup(groupId, AppEvent.of("settlement.created", saved.getId(), groupId, currentUserId));
        sseEmitterService.sendToGroup(groupId, AppEvent.of("balance.updated", saved.getId(), groupId, currentUserId));

        return mapToSettlementResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<SettlementResponse> getGroupSettlements(UUID groupId, UUID currentUserId) {
        groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        List<Settlement> settlements = settlementRepository.findByGroup_IdOrderBySettlementDateDescCreatedAtDesc(groupId);
        return settlements.stream().map(this::mapToSettlementResponse).toList();
    }

    private GroupMember resolveMember(UUID groupId, UUID memberOrUserId, String fieldName) {
        if (memberOrUserId == null) {
            throw new BadRequestException("Member ID is required", fieldName, "Required");
        }

        Optional<GroupMember> memberOpt = groupMemberRepository.findById(memberOrUserId)
                .filter(m -> m.getGroup().getId().equals(groupId) && m.getLeftAt() == null);

        if (memberOpt.isEmpty()) {
            memberOpt = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, memberOrUserId);
        }

        return memberOpt.orElseThrow(() ->
                new BadRequestException("Member with ID " + memberOrUserId + " is not an active member of this group", fieldName, "Invalid group member"));
    }

    @Override
    public SettlementResponse confirmSettlement(UUID groupId, UUID settlementId, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        GroupMember caller = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        Settlement settlement = settlementRepository.findByIdAndGroup_Id(settlementId, groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Settlement not found with id: " + settlementId));

        boolean isReceiver = settlement.getPaidToMember().getUser().getId().equals(currentUserId);
        if (!isReceiver) {
            throw new ForbiddenException("Only the receiving member can confirm receipt of this payment");
        }

        if (!settlement.isConfirmedByReceiver()) {
            settlement.setConfirmedByReceiver(true);
            settlement.setConfirmedAt(Instant.now());
            settlement = settlementRepository.save(settlement);

            activityLogService.log(
                    group,
                    caller.getUser(),
                    "SETTLEMENT_CONFIRMED",
                    "SETTLEMENT",
                    settlement.getId(),
                    caller.getUser().getDisplayName() + " confirmed receipt of ₹"
                            + java.math.BigDecimal.valueOf(settlement.getAmountPaise(), 2).toPlainString()
            );
            sseEmitterService.sendToGroup(groupId, AppEvent.of("settlement.confirmed", settlement.getId(), groupId, currentUserId));
        }

        return mapToSettlementResponse(settlement);
    }

    private SettlementResponse mapToSettlementResponse(Settlement s) {
        SettlementResponse res = new SettlementResponse(
                s.getId(),
                s.getGroup().getId(),
                s.getPaidByMember().getId(),
                s.getPaidByMember().getUser().getId(),
                s.getPaidByMember().getUser().getDisplayName(),
                s.getPaidToMember().getId(),
                s.getPaidToMember().getUser().getId(),
                s.getPaidToMember().getUser().getDisplayName(),
                s.getAmountPaise(),
                "INR",
                s.getSettlementDate(),
                s.getNote(),
                s.getRecordedBy().getId(),
                s.getRecordedBy().getDisplayName(),
                s.getCreatedAt()
        );
        res.setPaymentMethod(s.getPaymentMethod());
        res.setConfirmedByReceiver(s.isConfirmedByReceiver());
        res.setConfirmedAt(s.getConfirmedAt());
        return res;
    }
}
