package app.spliz.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "expense_shares", uniqueConstraints = {
    @UniqueConstraint(name = "uq_expense_member_share", columnNames = {"expense_id", "member_id"})
})
public class ExpenseShare {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "expense_id", nullable = false)
    private Expense expense;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    private GroupMember member;

    @Column(name = "share_paise", nullable = false)
    private Long sharePaise;

    @Column(name = "percentage_basis_points")
    private Integer percentageBasisPoints;

    @Column(name = "share_units")
    private Integer shareUnits;

    public ExpenseShare() {
    }

    public ExpenseShare(Expense expense, GroupMember member, Long sharePaise) {
        this.expense = expense;
        this.member = member;
        this.sharePaise = sharePaise;
    }

    public ExpenseShare(Expense expense, GroupMember member, Long sharePaise, Integer percentageBasisPoints) {
        this.expense = expense;
        this.member = member;
        this.sharePaise = sharePaise;
        this.percentageBasisPoints = percentageBasisPoints;
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
    }

    public BigDecimal getShareInRupees() {
        return sharePaise == null ? null : BigDecimal.valueOf(sharePaise, 2);
    }

    public void setShareInRupees(BigDecimal amount) {
        this.sharePaise = amount == null ? null : amount.movePointRight(2).longValueExact();
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public Expense getExpense() {
        return expense;
    }

    public void setExpense(Expense expense) {
        this.expense = expense;
    }

    public GroupMember getMember() {
        return member;
    }

    public void setMember(GroupMember member) {
        this.member = member;
    }

    public Long getSharePaise() {
        return sharePaise;
    }

    public void setSharePaise(Long sharePaise) {
        this.sharePaise = sharePaise;
    }

    public Integer getPercentageBasisPoints() {
        return percentageBasisPoints;
    }

    public void setPercentageBasisPoints(Integer percentageBasisPoints) {
        this.percentageBasisPoints = percentageBasisPoints;
    }

    public Integer getShareUnits() {
        return shareUnits;
    }

    public void setShareUnits(Integer shareUnits) {
        this.shareUnits = shareUnits;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        ExpenseShare that = (ExpenseShare) o;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}
