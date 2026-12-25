package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class SettlementSuggestionResponse {

    private UUID fromMemberId;
    private UUID fromUserId;
    private String fromDisplayName;
    private UUID toMemberId;
    private UUID toUserId;
    private String toDisplayName;
    private Long amountPaise;
    private String toUpiId;

    public SettlementSuggestionResponse() {
    }

    public SettlementSuggestionResponse(UUID fromMemberId, UUID fromUserId, String fromDisplayName,
                                        UUID toMemberId, UUID toUserId, String toDisplayName,
                                        Long amountPaise) {
        this(fromMemberId, fromUserId, fromDisplayName, toMemberId, toUserId, toDisplayName, amountPaise, null);
    }

    public SettlementSuggestionResponse(UUID fromMemberId, UUID fromUserId, String fromDisplayName,
                                        UUID toMemberId, UUID toUserId, String toDisplayName,
                                        Long amountPaise, String toUpiId) {
        this.fromMemberId = fromMemberId;
        this.fromUserId = fromUserId;
        this.fromDisplayName = fromDisplayName;
        this.toMemberId = toMemberId;
        this.toUserId = toUserId;
        this.toDisplayName = toDisplayName;
        this.amountPaise = amountPaise;
        this.toUpiId = toUpiId;
    }

    public UUID getFromMemberId() {
        return fromMemberId;
    }

    public void setFromMemberId(UUID fromMemberId) {
        this.fromMemberId = fromMemberId;
    }

    public UUID getFromUserId() {
        return fromUserId;
    }

    public void setFromUserId(UUID fromUserId) {
        this.fromUserId = fromUserId;
    }

    public String getFromDisplayName() {
        return fromDisplayName;
    }

    public void setFromDisplayName(String fromDisplayName) {
        this.fromDisplayName = fromDisplayName;
    }

    public UUID getToMemberId() {
        return toMemberId;
    }

    public void setToMemberId(UUID toMemberId) {
        this.toMemberId = toMemberId;
    }

    public UUID getToUserId() {
        return toUserId;
    }

    public void setToUserId(UUID toUserId) {
        this.toUserId = toUserId;
    }

    public String getToDisplayName() {
        return toDisplayName;
    }

    public void setToDisplayName(String toDisplayName) {
        this.toDisplayName = toDisplayName;
    }

    public Long getAmountPaise() {
        return amountPaise;
    }

    public void setAmountPaise(Long amountPaise) {
        this.amountPaise = amountPaise;
    }

    public String getToUpiId() {
        return toUpiId;
    }

    public void setToUpiId(String toUpiId) {
        this.toUpiId = toUpiId;
    }
}
