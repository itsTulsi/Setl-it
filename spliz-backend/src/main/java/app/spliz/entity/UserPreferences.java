package app.spliz.entity;

import app.spliz.entity.enums.SplitMethod;
import jakarta.persistence.*;
import org.springframework.data.domain.Persistable;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "user_preferences")
public class UserPreferences implements Persistable<UUID> {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    @Transient
    private boolean isNew = true;

    @Column(name = "theme", length = 30)
    private String theme = "system";

    @Column(name = "date_format", length = 30)
    private String dateFormat = "YYYY-MM-DD";

    @Enumerated(EnumType.STRING)
    @Column(name = "default_split_method", length = 20)
    private SplitMethod defaultSplitMethod = SplitMethod.EQUAL;

    @Column(name = "default_category", length = 40)
    private String defaultCategory;

    @Column(name = "default_group_id")
    private UUID defaultGroupId;

    @Column(name = "notify_expense_changes", nullable = false)
    private boolean notifyExpenseChanges = true;

    @Column(name = "notify_settlements", nullable = false)
    private boolean notifySettlements = true;

    @Column(name = "notify_friend_requests", nullable = false)
    private boolean notifyFriendRequests = true;

    @Column(name = "notify_group_invitations", nullable = false)
    private boolean notifyGroupInvitations = true;

    @Column(name = "notify_budget_alerts", nullable = false)
    private boolean notifyBudgetAlerts = true;

    @Column(name = "notify_email_digest", nullable = false)
    private boolean notifyEmailDigest = false;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UserPreferences() {
    }

    public UserPreferences(User user) {
        this.user = user;
        if (user != null) {
            this.userId = user.getId();
        }
    }

    @PrePersist
    @PreUpdate
    protected void onPersistOrUpdate() {
        if (updatedAt == null) {
            updatedAt = Instant.now();
        }
    }

    @Override
    public UUID getId() {
        return userId;
    }

    @Override
    public boolean isNew() {
        return isNew;
    }

    @PostLoad
    @PostPersist
    protected void markNotNew() {
        this.isNew = false;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
        if (user != null) {
            this.userId = user.getId();
        }
    }

    public String getTheme() {
        return theme;
    }

    public void setTheme(String theme) {
        this.theme = theme;
    }

    public String getDateFormat() {
        return dateFormat;
    }

    public void setDateFormat(String dateFormat) {
        this.dateFormat = dateFormat;
    }

    public SplitMethod getDefaultSplitMethod() {
        return defaultSplitMethod;
    }

    public void setDefaultSplitMethod(SplitMethod defaultSplitMethod) {
        this.defaultSplitMethod = defaultSplitMethod;
    }

    public String getDefaultCategory() {
        return defaultCategory;
    }

    public void setDefaultCategory(String defaultCategory) {
        this.defaultCategory = defaultCategory;
    }

    public UUID getDefaultGroupId() {
        return defaultGroupId;
    }

    public void setDefaultGroupId(UUID defaultGroupId) {
        this.defaultGroupId = defaultGroupId;
    }

    public boolean isNotifyExpenseChanges() {
        return notifyExpenseChanges;
    }

    public void setNotifyExpenseChanges(boolean notifyExpenseChanges) {
        this.notifyExpenseChanges = notifyExpenseChanges;
    }

    public boolean isNotifySettlements() {
        return notifySettlements;
    }

    public void setNotifySettlements(boolean notifySettlements) {
        this.notifySettlements = notifySettlements;
    }

    public boolean isNotifyFriendRequests() {
        return notifyFriendRequests;
    }

    public void setNotifyFriendRequests(boolean notifyFriendRequests) {
        this.notifyFriendRequests = notifyFriendRequests;
    }

    public boolean isNotifyGroupInvitations() {
        return notifyGroupInvitations;
    }

    public void setNotifyGroupInvitations(boolean notifyGroupInvitations) {
        this.notifyGroupInvitations = notifyGroupInvitations;
    }

    public boolean isNotifyBudgetAlerts() {
        return notifyBudgetAlerts;
    }

    public void setNotifyBudgetAlerts(boolean notifyBudgetAlerts) {
        this.notifyBudgetAlerts = notifyBudgetAlerts;
    }

    public boolean isNotifyEmailDigest() {
        return notifyEmailDigest;
    }

    public void setNotifyEmailDigest(boolean notifyEmailDigest) {
        this.notifyEmailDigest = notifyEmailDigest;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        UserPreferences that = (UserPreferences) o;
        return Objects.equals(userId, that.userId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(userId);
    }
}
