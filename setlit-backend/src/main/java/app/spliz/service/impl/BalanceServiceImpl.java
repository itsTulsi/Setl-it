package app.spliz.service.impl;

import app.spliz.dto.*;
import app.spliz.entity.Expense;
import app.spliz.entity.ExpensePayer;
import app.spliz.entity.ExpenseShare;
import app.spliz.entity.Group;
import app.spliz.entity.GroupMember;
import app.spliz.entity.Settlement;
import app.spliz.exception.ForbiddenException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.ExpensePayerRepository;
import app.spliz.repository.ExpenseRepository;
import app.spliz.repository.ExpenseShareRepository;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.repository.SettlementRepository;
import app.spliz.service.BalanceService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@Transactional(readOnly = true)
public class BalanceServiceImpl implements BalanceService {

    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final ExpenseRepository expenseRepository;
    private final ExpenseShareRepository expenseShareRepository;
    private final ExpensePayerRepository expensePayerRepository;
    private final SettlementRepository settlementRepository;

    public BalanceServiceImpl(
            GroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            ExpenseRepository expenseRepository,
            ExpenseShareRepository expenseShareRepository,
            ExpensePayerRepository expensePayerRepository,
            SettlementRepository settlementRepository) {
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.expenseRepository = expenseRepository;
        this.expenseShareRepository = expenseShareRepository;
        this.expensePayerRepository = expensePayerRepository;
        this.settlementRepository = settlementRepository;
    }

    @Override
    public GroupBalancesResponse getGroupBalances(UUID groupId, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        List<GroupMember> activeMembers = groupMemberRepository.findByGroup_IdAndLeftAtIsNullOrderByJoinedAtAsc(groupId);
        Map<UUID, Long> balanceMap = calculateNetBalances(groupId, activeMembers);

        List<Expense> activeExpenses = expenseRepository.findByGroup_IdAndDeletedAtIsNullOrderByExpenseDateDescCreatedAtDesc(groupId);
        long totalSpend = activeExpenses.stream().mapToLong(Expense::getAmountPaise).sum();

        List<MemberBalanceResponse> memberBalances = activeMembers.stream().map(m -> new MemberBalanceResponse(
                m.getId(),
                m.getUser().getId(),
                m.getUser().getDisplayName(),
                balanceMap.getOrDefault(m.getId(), 0L)
        )).toList();

        return new GroupBalancesResponse(groupId, "INR", memberBalances, totalSpend);
    }

    @Override
    public GroupSettlementSuggestionsResponse getSettlementSuggestions(UUID groupId, UUID currentUserId) {
        Group group = groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        List<GroupMember> activeMembers = groupMemberRepository.findByGroup_IdAndLeftAtIsNullOrderByJoinedAtAsc(groupId);
        Map<UUID, Long> balanceMap = calculateNetBalances(groupId, activeMembers);
        Map<UUID, GroupMember> memberMap = new HashMap<>();
        activeMembers.forEach(m -> memberMap.put(m.getId(), m));

        // Separate into debtors (netBalance < 0) and creditors (netBalance > 0)
        List<BalanceEntry> debtors = new ArrayList<>();
        List<BalanceEntry> creditors = new ArrayList<>();

        for (Map.Entry<UUID, Long> entry : balanceMap.entrySet()) {
            long net = entry.getValue();
            if (net < 0) {
                debtors.add(new BalanceEntry(entry.getKey(), -net));
            } else if (net > 0) {
                creditors.add(new BalanceEntry(entry.getKey(), net));
            }
        }

        // Sort deterministically: descending by amount, then member ID
        debtors.sort(Comparator.comparingLong(BalanceEntry::getAmount).reversed()
                .thenComparing(b -> b.getMemberId().toString()));
        creditors.sort(Comparator.comparingLong(BalanceEntry::getAmount).reversed()
                .thenComparing(b -> b.getMemberId().toString()));

        // Greedy Min-Cash-Flow matching
        List<SettlementSuggestionResponse> suggestions = new ArrayList<>();
        int dIdx = 0;
        int cIdx = 0;

        while (dIdx < debtors.size() && cIdx < creditors.size()) {
            BalanceEntry debtor = debtors.get(dIdx);
            BalanceEntry creditor = creditors.get(cIdx);

            long settleAmount = Math.min(debtor.getAmount(), creditor.getAmount());
            if (settleAmount > 0) {
                GroupMember fromMember = memberMap.get(debtor.getMemberId());
                GroupMember toMember = memberMap.get(creditor.getMemberId());

                suggestions.add(new SettlementSuggestionResponse(
                        fromMember.getId(),
                        fromMember.getUser().getId(),
                        fromMember.getUser().getDisplayName(),
                        toMember.getId(),
                        toMember.getUser().getId(),
                        toMember.getUser().getDisplayName(),
                        settleAmount,
                        toMember.getUser().getUpiId()
                ));
            }

            debtor.setAmount(debtor.getAmount() - settleAmount);
            creditor.setAmount(creditor.getAmount() - settleAmount);

            if (debtor.getAmount() == 0) {
                dIdx++;
            }
            if (creditor.getAmount() == 0) {
                cIdx++;
            }
        }

        return new GroupSettlementSuggestionsResponse(groupId, "INR", suggestions);
    }

    private Map<UUID, Long> calculateNetBalances(UUID groupId, List<GroupMember> activeMembers) {
        Map<UUID, Long> balances = new LinkedHashMap<>();
        for (GroupMember m : activeMembers) {
            balances.put(m.getId(), 0L);
        }

        // 1. Process active expenses and their shares
        List<Expense> expenses = expenseRepository.findByGroup_IdAndDeletedAtIsNullOrderByExpenseDateDescCreatedAtDesc(groupId);
        for (Expense expense : expenses) {
            List<ExpensePayer> payers = expensePayerRepository.findByExpense_Id(expense.getId());
            if (!payers.isEmpty()) {
                for (ExpensePayer p : payers) {
                    UUID pid = p.getMember().getId();
                    balances.put(pid, balances.getOrDefault(pid, 0L) + p.getAmountPaise());
                }
            } else {
                UUID payerId = expense.getPaidByMember().getId();
                balances.put(payerId, balances.getOrDefault(payerId, 0L) + expense.getAmountPaise());
            }

            List<ExpenseShare> shares = expenseShareRepository.findByExpense_Id(expense.getId());
            for (ExpenseShare share : shares) {
                UUID participantId = share.getMember().getId();
                balances.put(participantId, balances.getOrDefault(participantId, 0L) - share.getSharePaise());
            }
        }

        // 2. Process recorded settlements
        List<Settlement> settlements = settlementRepository.findByGroup_IdOrderBySettlementDateDescCreatedAtDesc(groupId);
        for (Settlement settlement : settlements) {
            UUID payerId = settlement.getPaidByMember().getId();
            UUID payeeId = settlement.getPaidToMember().getId();

            // Payer gave money: net balance increases (debt reduced or credit increased)
            balances.put(payerId, balances.getOrDefault(payerId, 0L) + settlement.getAmountPaise());
            // Payee received money: net balance decreases (credit reduced or debt increased)
            balances.put(payeeId, balances.getOrDefault(payeeId, 0L) - settlement.getAmountPaise());
        }

        return balances;
    }

    private static class BalanceEntry {
        private final UUID memberId;
        private long amount;

        public BalanceEntry(UUID memberId, long amount) {
            this.memberId = memberId;
            this.amount = amount;
        }

        public UUID getMemberId() {
            return memberId;
        }

        public long getAmount() {
            return amount;
        }

        public void setAmount(long amount) {
            this.amount = amount;
        }
    }
}
