package app.spliz.dto;

import java.time.Instant;
import java.util.UUID;

public class ExpenseCommentResponse {
    private UUID id;
    private UUID expenseId;
    private UUID authorUserId;
    private String authorName;
    private String body;
    private Instant createdAt;

    public ExpenseCommentResponse() {
    }

    public ExpenseCommentResponse(UUID id, UUID expenseId, UUID authorUserId, String authorName, String body, Instant createdAt) {
        this.id = id;
        this.expenseId = expenseId;
        this.authorUserId = authorUserId;
        this.authorName = authorName;
        this.body = body;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getExpenseId() { return expenseId; }
    public UUID getAuthorUserId() { return authorUserId; }
    public String getAuthorName() { return authorName; }
    public String getBody() { return body; }
    public Instant getCreatedAt() { return createdAt; }
}
