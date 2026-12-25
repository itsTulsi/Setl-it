package app.spliz.dto;

import java.time.Instant;
import java.util.UUID;

public class PaymentReminderResponse {
    private UUID id;
    private UUID groupId;
    private String groupName;
    private UUID fromUserId;
    private String fromName;
    private UUID toUserId;
    private String toName;
    private Long amountPaise;
    private String message;
    private Instant createdAt;
    private Instant readAt;

    public PaymentReminderResponse() {
    }

    public PaymentReminderResponse(UUID id, UUID groupId, String groupName, UUID fromUserId, String fromName,
                                   UUID toUserId, String toName, Long amountPaise, String message,
                                   Instant createdAt, Instant readAt) {
        this.id = id;
        this.groupId = groupId;
        this.groupName = groupName;
        this.fromUserId = fromUserId;
        this.fromName = fromName;
        this.toUserId = toUserId;
        this.toName = toName;
        this.amountPaise = amountPaise;
        this.message = message;
        this.createdAt = createdAt;
        this.readAt = readAt;
    }

    public UUID getId() { return id; }
    public UUID getGroupId() { return groupId; }
    public String getGroupName() { return groupName; }
    public UUID getFromUserId() { return fromUserId; }
    public String getFromName() { return fromName; }
    public UUID getToUserId() { return toUserId; }
    public String getToName() { return toName; }
    public Long getAmountPaise() { return amountPaise; }
    public String getMessage() { return message; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getReadAt() { return readAt; }
}
