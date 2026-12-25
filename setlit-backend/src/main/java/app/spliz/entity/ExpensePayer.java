package app.spliz.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "expense_payers")
public class ExpensePayer {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "expense_id", nullable = false)
    private Expense expense;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    private GroupMember member;

    @Column(name = "amount_paise", nullable = false)
    private Long amountPaise;

    public ExpensePayer() {
    }

    public ExpensePayer(Expense expense, GroupMember member, Long amountPaise) {
        this.expense = expense;
        this.member = member;
        this.amountPaise = amountPaise;
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID();
    }

    public UUID getId() { return id; }
    public Expense getExpense() { return expense; }
    public void setExpense(Expense expense) { this.expense = expense; }
    public GroupMember getMember() { return member; }
    public void setMember(GroupMember member) { this.member = member; }
    public Long getAmountPaise() { return amountPaise; }
    public void setAmountPaise(Long amountPaise) { this.amountPaise = amountPaise; }
}
