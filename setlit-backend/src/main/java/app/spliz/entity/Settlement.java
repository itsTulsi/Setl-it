package app.spliz.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "settlements")
public class Settlement {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id", nullable = false)
    private Group group;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "paid_by_member_id", nullable = false)
    private GroupMember paidByMember;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "paid_to_member_id", nullable = false)
    private GroupMember paidToMember;

    @Column(name = "amount_paise", nullable = false)
    private Long amountPaise;

    @Column(name = "note", length = 160)
    private String note;

    @Column(name = "settlement_date", nullable = false)
    private LocalDate settlementDate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recorded_by", nullable = false)
    private User recordedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "payment_method", length = 30)
    private String paymentMethod = "UPI";

    @Column(name = "confirmed_by_receiver", nullable = false)
    private boolean confirmedByReceiver = false;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;

    public Settlement() {
    }

    public Settlement(Group group, GroupMember paidByMember, GroupMember paidToMember,
                      Long amountPaise, LocalDate settlementDate, User recordedBy) {
        this.group = group;
        this.paidByMember = paidByMember;
        this.paidToMember = paidToMember;
        this.amountPaise = amountPaise;
        this.settlementDate = settlementDate;
        this.recordedBy = recordedBy;
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public BigDecimal getAmountInRupees() {
        return amountPaise == null ? null : BigDecimal.valueOf(amountPaise, 2);
    }

    public void setAmountInRupees(BigDecimal amount) {
        this.amountPaise = amount == null ? null : amount.movePointRight(2).longValueExact();
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public Group getGroup() {
        return group;
    }

    public void setGroup(Group group) {
        this.group = group;
    }

    public GroupMember getPaidByMember() {
        return paidByMember;
    }

    public void setPaidByMember(GroupMember paidByMember) {
        this.paidByMember = paidByMember;
    }

    public GroupMember getPaidToMember() {
        return paidToMember;
    }

    public void setPaidToMember(GroupMember paidToMember) {
        this.paidToMember = paidToMember;
    }

    public Long getAmountPaise() {
        return amountPaise;
    }

    public void setAmountPaise(Long amountPaise) {
        this.amountPaise = amountPaise;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public LocalDate getSettlementDate() {
        return settlementDate;
    }

    public void setSettlementDate(LocalDate settlementDate) {
        this.settlementDate = settlementDate;
    }

    public User getRecordedBy() {
        return recordedBy;
    }

    public void setRecordedBy(User recordedBy) {
        this.recordedBy = recordedBy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public void setPaymentMethod(String paymentMethod) {
        this.paymentMethod = paymentMethod;
    }

    public boolean isConfirmedByReceiver() {
        return confirmedByReceiver;
    }

    public void setConfirmedByReceiver(boolean confirmedByReceiver) {
        this.confirmedByReceiver = confirmedByReceiver;
    }

    public Instant getConfirmedAt() {
        return confirmedAt;
    }

    public void setConfirmedAt(Instant confirmedAt) {
        this.confirmedAt = confirmedAt;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        Settlement that = (Settlement) o;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}
