package app.spliz.service.impl;

import app.spliz.entity.Expense;
import app.spliz.entity.ExpenseShare;
import app.spliz.entity.Settlement;
import app.spliz.exception.ForbiddenException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.ExpenseRepository;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.repository.SettlementRepository;
import app.spliz.service.CsvExportService;
import app.spliz.util.CsvUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class CsvExportServiceImpl implements CsvExportService {

    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final ExpenseRepository expenseRepository;
    private final app.spliz.repository.ExpenseShareRepository expenseShareRepository;
    private final SettlementRepository settlementRepository;

    public CsvExportServiceImpl(
            GroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            ExpenseRepository expenseRepository,
            app.spliz.repository.ExpenseShareRepository expenseShareRepository,
            SettlementRepository settlementRepository) {
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.expenseRepository = expenseRepository;
        this.expenseShareRepository = expenseShareRepository;
        this.settlementRepository = settlementRepository;
    }

    @Override
    public String exportGroupExpensesCsv(UUID groupId, UUID currentUserId) {
        validateGroupAccess(groupId, currentUserId);

        List<Expense> expenses = expenseRepository
                .findByGroup_IdAndDeletedAtIsNullOrderByExpenseDateDescCreatedAtDesc(groupId);

        StringBuilder sb = new StringBuilder();

        // CSV Header
        List<String> headers = List.of(
                "Expense ID",
                "Date",
                "Description",
                "Category",
                "Split Method",
                "Total Amount (INR)",
                "Total Amount (Paise)",
                "Paid By ID",
                "Paid By Name",
                "Participant ID",
                "Participant Name",
                "Share Amount (INR)",
                "Share Amount (Paise)"
        );
        sb.append(CsvUtils.toCsvLine(headers));

        for (Expense expense : expenses) {
            String expenseId = expense.getId().toString();
            String date = expense.getExpenseDate() != null ? expense.getExpenseDate().toString() : "";
            String description = expense.getDescription();
            String category = expense.getCategory() != null ? expense.getCategory() : "General";
            String splitMethod = expense.getSplitMethod() != null ? expense.getSplitMethod().name() : "";
            String totalInr = formatPaiseToInr(expense.getAmountPaise());
            String totalPaise = String.valueOf(expense.getAmountPaise());

            String paidById = expense.getPaidByMember() != null && expense.getPaidByMember().getUser() != null
                    ? expense.getPaidByMember().getUser().getId().toString() : "";
            String paidByName = expense.getPaidByMember() != null && expense.getPaidByMember().getUser() != null
                    ? expense.getPaidByMember().getUser().getDisplayName() : "";

            List<ExpenseShare> shares = expenseShareRepository.findByExpense_Id(expense.getId());

            if (shares == null || shares.isEmpty()) {
                List<String> row = List.of(
                        expenseId, date, description, category, splitMethod,
                        totalInr, totalPaise, paidById, paidByName, "", "", "0.00", "0"
                );
                sb.append(CsvUtils.toCsvLine(row));
            } else {
                for (ExpenseShare share : shares) {
                    String partId = share.getMember() != null && share.getMember().getUser() != null
                            ? share.getMember().getUser().getId().toString() : "";
                    String partName = share.getMember() != null && share.getMember().getUser() != null
                            ? share.getMember().getUser().getDisplayName() : "";
                    String shareInr = formatPaiseToInr(share.getSharePaise());
                    String sharePaise = String.valueOf(share.getSharePaise());

                    List<String> row = List.of(
                            expenseId, date, description, category, splitMethod,
                            totalInr, totalPaise, paidById, paidByName,
                            partId, partName, shareInr, sharePaise
                    );
                    sb.append(CsvUtils.toCsvLine(row));
                }
            }
        }

        return sb.toString();
    }

    @Override
    public String exportGroupSettlementsCsv(UUID groupId, UUID currentUserId) {
        validateGroupAccess(groupId, currentUserId);

        List<Settlement> settlements = settlementRepository
                .findByGroup_IdOrderBySettlementDateDescCreatedAtDesc(groupId);

        StringBuilder sb = new StringBuilder();

        // CSV Header
        List<String> headers = List.of(
                "Settlement ID",
                "Date",
                "Paid By ID",
                "Paid By Name",
                "Paid To ID",
                "Paid To Name",
                "Amount (INR)",
                "Amount (Paise)",
                "Note"
        );
        sb.append(CsvUtils.toCsvLine(headers));

        for (Settlement s : settlements) {
            String settlementId = s.getId().toString();
            String date = s.getSettlementDate() != null ? s.getSettlementDate().toString() : "";
            String paidById = s.getPaidByMember() != null && s.getPaidByMember().getUser() != null
                    ? s.getPaidByMember().getUser().getId().toString() : "";
            String paidByName = s.getPaidByMember() != null && s.getPaidByMember().getUser() != null
                    ? s.getPaidByMember().getUser().getDisplayName() : "";

            String paidToId = s.getPaidToMember() != null && s.getPaidToMember().getUser() != null
                    ? s.getPaidToMember().getUser().getId().toString() : "";
            String paidToName = s.getPaidToMember() != null && s.getPaidToMember().getUser() != null
                    ? s.getPaidToMember().getUser().getDisplayName() : "";

            String amountInr = formatPaiseToInr(s.getAmountPaise());
            String amountPaise = String.valueOf(s.getAmountPaise());
            String note = s.getNote() != null ? s.getNote() : "";

            List<String> row = List.of(
                    settlementId, date, paidById, paidByName, paidToId, paidToName, amountInr, amountPaise, note
            );
            sb.append(CsvUtils.toCsvLine(row));
        }

        return sb.toString();
    }

    private void validateGroupAccess(UUID groupId, UUID currentUserId) {
        groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));
    }

    private String formatPaiseToInr(Long paise) {
        if (paise == null) return "0.00";
        return BigDecimal.valueOf(paise, 2).toPlainString();
    }
}
