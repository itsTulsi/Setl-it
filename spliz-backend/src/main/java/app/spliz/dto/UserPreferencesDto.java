package app.spliz.dto;

import app.spliz.entity.enums.SplitMethod;
import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class UserPreferencesDto {

    private String theme;
    private String dateFormat;

    @JsonAlias({"defaultSplit", "defaultSplitMethod"})
    private SplitMethod defaultSplitMethod;

    private String defaultCategory;

    @JsonAlias({"defaultGroup", "defaultGroupId"})
    private UUID defaultGroupId;

    @JsonAlias({"expenseUpdates", "notifyExpenseChanges"})
    private boolean notifyExpenseChanges;

    @JsonAlias({"settlementUpdates", "notifySettlements"})
    private boolean notifySettlements;

    @JsonAlias({"friendRequests", "notifyFriendRequests"})
    private boolean notifyFriendRequests;

    @JsonAlias({"groupInvites", "notifyGroupInvitations"})
    private boolean notifyGroupInvitations;

    @JsonAlias({"budgetAlerts", "notifyBudgetAlerts"})
    private boolean notifyBudgetAlerts;

    @JsonAlias({"emailDigest", "notifyEmailDigest"})
    private boolean notifyEmailDigest;

    private Instant updatedAt;

    public UserPreferencesDto() {
    }

    public UserPreferencesDto(String theme, String dateFormat, SplitMethod defaultSplitMethod,
                              String defaultCategory, UUID defaultGroupId,
                              boolean notifyExpenseChanges, boolean notifySettlements,
                              boolean notifyFriendRequests, boolean notifyGroupInvitations,
                              boolean notifyBudgetAlerts, boolean notifyEmailDigest,
                              Instant updatedAt) {
        this.theme = theme;
        this.dateFormat = dateFormat;
        this.defaultSplitMethod = defaultSplitMethod;
        this.defaultCategory = defaultCategory;
        this.defaultGroupId = defaultGroupId;
        this.notifyExpenseChanges = notifyExpenseChanges;
        this.notifySettlements = notifySettlements;
        this.notifyFriendRequests = notifyFriendRequests;
        this.notifyGroupInvitations = notifyGroupInvitations;
        this.notifyBudgetAlerts = notifyBudgetAlerts;
        this.notifyEmailDigest = notifyEmailDigest;
        this.updatedAt = updatedAt;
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
}
