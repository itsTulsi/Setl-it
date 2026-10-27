package app.spliz.dto;

import app.spliz.entity.enums.BudgetPeriod;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public class CreateBudgetRequest {

    @NotNull(message = "Budget amount is required")
    @Positive(message = "Budget amount must be positive")
    private Long amountPaise;

    private BudgetPeriod period = BudgetPeriod.MONTHLY;

    public CreateBudgetRequest() {
    }

    public CreateBudgetRequest(Long amountPaise, BudgetPeriod period) {
        this.amountPaise = amountPaise;
        this.period = period != null ? period : BudgetPeriod.MONTHLY;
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
        this.period = period != null ? period : BudgetPeriod.MONTHLY;
    }
}
