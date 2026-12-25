package app.spliz.dto;

import app.spliz.entity.enums.SplitMethod;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class ExpenseResponse {

    private UUID id;
    private UUID groupId;
    private String description;
    private Long amountPaise;
    private String currency;
    private String category;
    private LocalDate expenseDate;
    private SplitMethod splitMethod;
    private UUID paidByMemberId;
    private UUID paidByUserId;
    private String paidByName;
    private UUID createdById;
    private String createdByName;
    private List<ExpenseShareResponse> participants;
    private List<ExpensePayerDto> payers;
    private String recurrenceInterval;
    private String billNote;
    private String billImageData;
    private Instant createdAt;
    private Instant updatedAt;

    public ExpenseResponse() {
    }

    public ExpenseResponse(UUID id, UUID groupId, String description, Long amountPaise,
                           String currency, String category, LocalDate expenseDate,
                           SplitMethod splitMethod, UUID paidByMemberId, UUID paidByUserId,
                           String paidByName, UUID createdById, String createdByName,
                           List<ExpenseShareResponse> participants, Instant createdAt, Instant updatedAt) {
        this.id = id;
        this.groupId = groupId;
        this.description = description;
        this.amountPaise = amountPaise;
        this.currency = currency;
        this.category = category;
        this.expenseDate = expenseDate;
        this.splitMethod = splitMethod;
        this.paidByMemberId = paidByMemberId;
        this.paidByUserId = paidByUserId;
        this.paidByName = paidByName;
        this.createdById = createdById;
        this.createdByName = createdByName;
        this.participants = participants;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getGroupId() {
        return groupId;
    }

    public void setGroupId(UUID groupId) {
        this.groupId = groupId;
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

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public LocalDate getExpenseDate() {
        return expenseDate;
    }

    public void setExpenseDate(LocalDate expenseDate) {
        this.expenseDate = expenseDate;
    }

    public SplitMethod getSplitMethod() {
        return splitMethod;
    }

    public void setSplitMethod(SplitMethod splitMethod) {
        this.splitMethod = splitMethod;
    }

    public UUID getPaidByMemberId() {
        return paidByMemberId;
    }

    public void setPaidByMemberId(UUID paidByMemberId) {
        this.paidByMemberId = paidByMemberId;
    }

    public UUID getPaidByUserId() {
        return paidByUserId;
    }

    public void setPaidByUserId(UUID paidByUserId) {
        this.paidByUserId = paidByUserId;
    }

    public String getPaidByName() {
        return paidByName;
    }

    public void setPaidByName(String paidByName) {
        this.paidByName = paidByName;
    }

    public UUID getCreatedById() {
        return createdById;
    }

    public void setCreatedById(UUID createdById) {
        this.createdById = createdById;
    }

    public String getCreatedByName() {
        return createdByName;
    }

    public void setCreatedByName(String createdByName) {
        this.createdByName = createdByName;
    }

    public List<ExpenseShareResponse> getParticipants() {
        return participants;
    }

    public List<ExpenseShareResponse> getShares() {
        return participants;
    }

    public void setParticipants(List<ExpenseShareResponse> participants) {
        this.participants = participants;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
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
