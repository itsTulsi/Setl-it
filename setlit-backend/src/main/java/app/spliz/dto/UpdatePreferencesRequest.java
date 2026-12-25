package app.spliz.dto;

import app.spliz.entity.enums.SplitMethod;
import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.Size;

import java.util.Map;
import java.util.UUID;

public class UpdatePreferencesRequest {

    @Size(max = 30, message = "Theme must not exceed 30 characters")
    private String theme;

    @Size(max = 30, message = "Date format must not exceed 30 characters")
    private String dateFormat;

    @JsonAlias({"defaultSplit", "defaultSplitMethod"})
    private SplitMethod defaultSplitMethod;

    @Size(max = 40, message = "Default category must not exceed 40 characters")
    private String defaultCategory;

    @JsonAlias({"defaultGroup", "defaultGroupId"})
    private UUID defaultGroupId;

    @JsonAlias({"expenseUpdates", "notifyExpenseChanges"})
    private Boolean notifyExpenseChanges;

    @JsonAlias({"settlementUpdates", "notifySettlements"})
    private Boolean notifySettlements;

    @JsonAlias({"friendRequests", "notifyFriendRequests"})
    private Boolean notifyFriendRequests;

    @JsonAlias({"groupInvites", "notifyGroupInvitations"})
    private Boolean notifyGroupInvitations;

    @JsonAlias({"budgetAlerts", "notifyBudgetAlerts"})
    private Boolean notifyBudgetAlerts;

    @JsonAlias({"emailDigest", "notifyEmailDigest"})
    private Boolean notifyEmailDigest;

    // Optional nested notifications map if client sends { notifications: { ... } }
    private Map<String, Boolean> notifications;

    public UpdatePreferencesRequest() {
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

    public Boolean getNotifyExpenseChanges() {
        if (notifyExpenseChanges != null) return notifyExpenseChanges;
        if (notifications != null) {
            return notifications.getOrDefault("expenseUpdates", notifications.get("notifyExpenseChanges"));
        }
        return null;
    }

    public void setNotifyExpenseChanges(Boolean notifyExpenseChanges) {
        this.notifyExpenseChanges = notifyExpenseChanges;
    }

    public Boolean getNotifySettlements() {
        if (notifySettlements != null) return notifySettlements;
        if (notifications != null) {
            return notifications.getOrDefault("settlementUpdates", notifications.get("notifySettlements"));
        }
        return null;
    }

    public void setNotifySettlements(Boolean notifySettlements) {
        this.notifySettlements = notifySettlements;
    }

    public Boolean getNotifyFriendRequests() {
        if (notifyFriendRequests != null) return notifyFriendRequests;
        if (notifications != null) {
            return notifications.getOrDefault("friendRequests", notifications.get("notifyFriendRequests"));
        }
        return null;
    }

    public void setNotifyFriendRequests(Boolean notifyFriendRequests) {
        this.notifyFriendRequests = notifyFriendRequests;
    }

    public Boolean getNotifyGroupInvitations() {
        if (notifyGroupInvitations != null) return notifyGroupInvitations;
        if (notifications != null) {
            return notifications.getOrDefault("groupInvites", notifications.get("notifyGroupInvitations"));
        }
        return null;
    }

    public void setNotifyGroupInvitations(Boolean notifyGroupInvitations) {
        this.notifyGroupInvitations = notifyGroupInvitations;
    }

    public Boolean getNotifyBudgetAlerts() {
        if (notifyBudgetAlerts != null) return notifyBudgetAlerts;
        if (notifications != null) {
            return notifications.getOrDefault("budgetAlerts", notifications.get("notifyBudgetAlerts"));
        }
        return null;
    }

    public void setNotifyBudgetAlerts(Boolean notifyBudgetAlerts) {
        this.notifyBudgetAlerts = notifyBudgetAlerts;
    }

    public Boolean getNotifyEmailDigest() {
        if (notifyEmailDigest != null) return notifyEmailDigest;
        if (notifications != null) {
            return notifications.getOrDefault("emailDigest", notifications.get("notifyEmailDigest"));
        }
        return null;
    }

    public void setNotifyEmailDigest(Boolean notifyEmailDigest) {
        this.notifyEmailDigest = notifyEmailDigest;
    }

    public Map<String, Boolean> getNotifications() {
        return notifications;
    }

    public void setNotifications(Map<String, Boolean> notifications) {
        this.notifications = notifications;
    }
}
