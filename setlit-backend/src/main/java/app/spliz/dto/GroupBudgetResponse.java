package app.spliz.dto;

import app.spliz.entity.enums.BudgetPeriod;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public class GroupBudgetResponse {

    private UUID id;
    private UUID groupId;
    private Long amountPaise;
    private BigDecimal amountRupees;
    private BudgetPeriod period;
    private UUID createdBy;
    private Instant createdAt;
    private Instant updatedAt;

    public GroupBudgetResponse() {
    }

    public GroupBudgetResponse(UUID id, UUID groupId, Long amountPaise, BudgetPeriod period,
                               UUID createdBy, Instant createdAt, Instant updatedAt) {
        this.id = id;
        this.groupId = groupId;
        this.amountPaise = amountPaise;
        this.amountRupees = amountPaise != null ? BigDecimal.valueOf(amountPaise, 2) : null;
        this.period = period;
        this.createdBy = createdBy;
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

    public Long getAmountPaise() {
        return amountPaise;
    }

    public void setAmountPaise(Long amountPaise) {
        this.amountPaise = amountPaise;
        this.amountRupees = amountPaise != null ? BigDecimal.valueOf(amountPaise, 2) : null;
    }

    public BigDecimal getAmountRupees() {
        return amountRupees;
    }

    public BudgetPeriod getPeriod() {
        return period;
    }

    public void setPeriod(BudgetPeriod period) {
        this.period = period;
    }

    public UUID getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(UUID createdBy) {
        this.createdBy = createdBy;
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
}
