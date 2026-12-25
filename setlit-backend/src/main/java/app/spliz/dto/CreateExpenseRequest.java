package app.spliz.dto;

import app.spliz.entity.enums.SplitMethod;
import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public class CreateExpenseRequest {

    @NotBlank(message = "Description is required")
    @Size(max = 160, message = "Description must not exceed 160 characters")
    private String description;

    @NotNull(message = "Amount in paise is required")
    @Min(value = 1, message = "Amount must be at least 1 paise")
    private Long amountPaise;

    @JsonAlias({"paidByUserId", "paidByMemberId", "paidBy"})
    private UUID paidByMemberId;

    private LocalDate expenseDate;

    @Size(max = 40, message = "Category must not exceed 40 characters")
    private String category;

    @NotNull(message = "Split method is required")
    private SplitMethod splitMethod = SplitMethod.EQUAL;

    @NotEmpty(message = "At least one participant is required")
    @Valid
    private List<ParticipantShareRequest> participants;

    private List<ExpensePayerDto> payers;

    @Size(max = 20)
    private String recurrenceInterval;

    @Size(max = 500)
    private String billNote;

    private String billImageData;

    public CreateExpenseRequest() {
    }

    public CreateExpenseRequest(String description, Long amountPaise, UUID paidByMemberId,
                                LocalDate expenseDate, String category, SplitMethod splitMethod,
                                List<ParticipantShareRequest> participants) {
        this.description = description;
        this.amountPaise = amountPaise;
        this.paidByMemberId = paidByMemberId;
        this.expenseDate = expenseDate;
        this.category = category;
        this.splitMethod = splitMethod;
        this.participants = participants;
    }

    public CreateExpenseRequest(String description, Long amountPaise, String category,
                                LocalDate expenseDate, SplitMethod splitMethod, UUID paidByMemberId,
                                List<ParticipantShareRequest> participants) {
        this.description = description;
        this.amountPaise = amountPaise;
        this.category = category;
        this.expenseDate = expenseDate;
        this.splitMethod = splitMethod;
        this.paidByMemberId = paidByMemberId;
        this.participants = participants;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Long getAmountPaise() {
        return amountPaise;
    }

    public void setAmountPaise(Long amountPaise) {
        this.amountPaise = amountPaise;
    }

    public UUID getPaidByMemberId() {
        return paidByMemberId;
    }

    public void setPaidByMemberId(UUID paidByMemberId) {
        this.paidByMemberId = paidByMemberId;
    }

    public LocalDate getExpenseDate() {
        return expenseDate;
    }

    public void setExpenseDate(LocalDate expenseDate) {
        this.expenseDate = expenseDate;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public SplitMethod getSplitMethod() {
        return splitMethod;
    }

    public void setSplitMethod(SplitMethod splitMethod) {
        this.splitMethod = splitMethod;
    }

    public List<ParticipantShareRequest> getParticipants() {
        return participants;
    }

    public void setParticipants(List<ParticipantShareRequest> participants) {
        this.participants = participants;
    }

    public List<ExpensePayerDto> getPayers() { return payers; }
    public void setPayers(List<ExpensePayerDto> payers) { this.payers = payers; }
    public String getRecurrenceInterval() { return recurrenceInterval; }
    public void setRecurrenceInterval(String recurrenceInterval) { this.recurrenceInterval = recurrenceInterval; }
    public String getBillNote() { return billNote; }
    public void setBillNote(String billNote) { this.billNote = billNote; }
    public String getBillImageData() { return billImageData; }
    public void setBillImageData(String billImageData) { this.billImageData = billImageData; }
}
