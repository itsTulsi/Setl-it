package app.spliz.dto;

import app.spliz.entity.enums.BudgetPeriod;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public class UpdateBudgetRequest {

    @NotNull(message = "Budget amount is required")
    @Positive(message = "Budget amount must be positive")
    private Long amountPaise;

    private BudgetPeriod period;

    public UpdateBudgetRequest() {
    }

    public UpdateBudgetRequest(Long amountPaise, BudgetPeriod period) {
        this.amountPaise = amountPaise;
        this.period = period;
    }

    public Long getAmountPaise() {
        return amountPaise;
    }

    public void setAmountPaise(Long amountPaise) {
        this.amountPaise = amountPaise;
    }

    public BudgetPeriod getPeriod() {
        return period;
    }

    public void setPeriod(BudgetPeriod period) {
        this.period = period;
    }
}
