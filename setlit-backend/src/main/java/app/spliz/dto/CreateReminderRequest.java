package app.spliz.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public class CreateReminderRequest {
    @NotNull(message = "Recipient user ID is required")
    private UUID toUserId;

    @NotNull(message = "Amount in paise is required")
    @Min(value = 1, message = "Amount must be positive")
    private Long amountPaise;

    @Size(max = 300, message = "Message cannot exceed 300 characters")
    private String message;

    public UUID getToUserId() { return toUserId; }
    public void setToUserId(UUID toUserId) { this.toUserId = toUserId; }
    public Long getAmountPaise() { return amountPaise; }
    public void setAmountPaise(Long amountPaise) { this.amountPaise = amountPaise; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
