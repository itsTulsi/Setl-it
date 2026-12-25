package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class SettlementResponse {

    private UUID id;
    private UUID groupId;
    private UUID paidByMemberId;
    private UUID paidByUserId;
    private String paidByName;
    private UUID paidToMemberId;
    private UUID paidToUserId;
    private String paidToName;
    private Long amountPaise;
    private String currency;
    private LocalDate settlementDate;
    private String note;
    private String paymentMethod;
    private boolean confirmedByReceiver;
    private Instant confirmedAt;
    private UUID recordedById;
    private String recordedByName;
    private Instant createdAt;

    public SettlementResponse() {
    }

    public SettlementResponse(UUID id, UUID groupId, UUID paidByMemberId, UUID paidByUserId,
                              String paidByName, UUID paidToMemberId, UUID paidToUserId,
                              String paidToName, Long amountPaise, String currency,
                              LocalDate settlementDate, String note, UUID recordedById,
                              String recordedByName, Instant createdAt) {
        this.id = id;
        this.groupId = groupId;
        this.paidByMemberId = paidByMemberId;
        this.paidByUserId = paidByUserId;
        this.paidByName = paidByName;
        this.paidToMemberId = paidToMemberId;
        this.paidToUserId = paidToUserId;
        this.paidToName = paidToName;
        this.amountPaise = amountPaise;
        this.currency = currency;
        this.settlementDate = settlementDate;
        this.note = note;
        this.recordedById = recordedById;
        this.recordedByName = recordedByName;
        this.createdAt = createdAt;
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

    public UUID getPaidToMemberId() {
        return paidToMemberId;
    }

    public void setPaidToMemberId(UUID paidToMemberId) {
        this.paidToMemberId = paidToMemberId;
    }

    public UUID getPaidToUserId() {
        return paidToUserId;
    }

    public void setPaidToUserId(UUID paidToUserId) {
        this.paidToUserId = paidToUserId;
    }

    public String getPaidToName() {
        return paidToName;
    }

    public void setPaidToName(String paidToName) {
        this.paidToName = paidToName;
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

    public LocalDate getSettlementDate() {
        return settlementDate;
    }

    public void setSettlementDate(LocalDate settlementDate) {
        this.settlementDate = settlementDate;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public UUID getRecordedById() {
        return recordedById;
    }

    public void setRecordedById(UUID recordedById) {
        this.recordedById = recordedById;
    }

    public String getCreatedByName() {
        return recordedByName;
    }

    public void setCreatedByName(String recordedByName) {
        this.recordedByName = recordedByName;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }
    public boolean isConfirmedByReceiver() { return confirmedByReceiver; }
    public void setConfirmedByReceiver(boolean confirmedByReceiver) { this.confirmedByReceiver = confirmedByReceiver; }
    public Instant getConfirmedAt() { return confirmedAt; }
    public void setConfirmedAt(Instant confirmedAt) { this.confirmedAt = confirmedAt; }
}
