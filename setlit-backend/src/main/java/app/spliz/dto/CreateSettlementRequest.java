package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public class CreateSettlementRequest {

    @NotNull(message = "Paying member ID is required")
    @JsonAlias({"fromMemberId", "paidByMemberId", "from", "paidBy"})
    private UUID paidByMemberId;

    @NotNull(message = "Receiving member ID is required")
    @JsonAlias({"toMemberId", "paidToMemberId", "to", "paidTo"})
    private UUID paidToMemberId;

    @NotNull(message = "Amount in paise is required")
    @Min(value = 1, message = "Amount must be at least 1 paise")
    private Long amountPaise;

    private LocalDate settlementDate;

    @Size(max = 160, message = "Note must not exceed 160 characters")
    private String note;

    @Size(max = 30)
    private String paymentMethod;

    public CreateSettlementRequest() {
    }

    public CreateSettlementRequest(UUID paidByMemberId, UUID paidToMemberId, Long amountPaise, LocalDate settlementDate, String note) {
        this.paidByMemberId = paidByMemberId;
        this.paidToMemberId = paidToMemberId;
        this.amountPaise = amountPaise;
        this.settlementDate = settlementDate;
        this.note = note;
    }

    public UUID getPaidByMemberId() {
        return paidByMemberId;
    }

    public void setPaidByMemberId(UUID paidByMemberId) {
        this.paidByMemberId = paidByMemberId;
    }

    public UUID getPaidToMemberId() {
        return paidToMemberId;
    }

    public void setPaidToMemberId(UUID paidToMemberId) {
        this.paidToMemberId = paidToMemberId;
    }

    public Long getAmountPaise() {
        return amountPaise;
    }

    public void setAmountPaise(Long amountPaise) {
        this.amountPaise = amountPaise;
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

    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }
}
