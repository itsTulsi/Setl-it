package app.spliz.dto;

import java.util.UUID;

public class ExpensePayerDto {
    private UUID memberId;
    private String displayName;
    private Long amountPaise;

    public ExpensePayerDto() {
    }

    public ExpensePayerDto(UUID memberId, String displayName, Long amountPaise) {
        this.memberId = memberId;
        this.displayName = displayName;
        this.amountPaise = amountPaise;
    }

    public UUID getMemberId() { return memberId; }
    public void setMemberId(UUID memberId) { this.memberId = memberId; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public Long getAmountPaise() { return amountPaise; }
    public void setAmountPaise(Long amountPaise) { this.amountPaise = amountPaise; }
}
