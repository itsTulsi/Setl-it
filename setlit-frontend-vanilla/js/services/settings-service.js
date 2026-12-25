import { apiRequest } from '../api.js';

export const settingsService = {
  /**
   * Get authenticated user's preferences.
   */
  async getPreferences() {
    return await apiRequest('/users/me/preferences', { method: 'GET' });
  },

  /**
   * Update authenticated user's preferences.
   * Accepts: { defaultCurrency, locale, theme, expenseUpdates, settlementUpdates, friendRequests, groupInvites, budgetAlerts, emailDigest }
   */
  async updatePreferences(data) {
    return await apiRequest('/users/me/preferences', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  /**
   * Get user's privacy and discoverability settings.
   */
  async getPrivacy() {
    return await apiRequest('/users/me/privacy', { method: 'GET' });
  },

  /**
   * Update discoverability settings.
   * Accepts: { discoverableByName, discoverableByMobile, discoverableByUpi, showEmailToFriends }
   */
  async updatePrivacy(data) {
    return await apiRequest('/users/me/privacy', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  /**
   * Get the current user's profile QR payload and public token.
   */
  async getProfileQr() {
    return await apiRequest('/users/me/profile-qr', { method: 'GET' });
  },

  /**
   * Rotate profile QR token, invalidating prior token immediately.
   */
  async rotateProfileQr() {
    return await apiRequest('/users/me/profile-qr/rotate', { method: 'POST' });
  },

  /**
   * Resolve a public profile token to limited public profile fields.
   */
  async resolveProfileToken(token) {
    return await apiRequest(`/profile-tokens/${encodeURIComponent(token)}`, { method: 'GET' });
  },

  /**
   * Get paginated activity logs for a group.
   */
  async getGroupActivity(groupId, page = 0, size = 20) {
    return await apiRequest(`/groups/${groupId}/activity?page=${page}&size=${size}`, { method: 'GET' });
  },

  /**
   * Get the current budget for a group.
   */
  async getGroupBudget(groupId) {
    return await apiRequest(`/groups/${groupId}/budget`, { method: 'GET' });
  },

  /**
   * Create a group budget (Owner/Admin only).
   * Accepts: { amountPaise, period: 'MONTHLY' | 'WEEKLY' | 'TRIP' | 'YEARLY' }
   */
  async createGroupBudget(groupId, data) {
    return await apiRequest(`/groups/${groupId}/budget`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  /**
   * Upsert/update group budget (Owner/Admin only).
   */
  async updateGroupBudget(groupId, data) {
    return await apiRequest(`/groups/${groupId}/budget`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  /**
   * Delete group budget (Owner/Admin only).
   */
  async deleteGroupBudget(groupId) {
    return await apiRequest(`/groups/${groupId}/budget`, { method: 'DELETE' });
  },

  /**
   * Download expenses CSV stream from backend.
   */
  async exportExpensesCsv(groupId) {
    return await apiRequest(`/groups/${groupId}/export.csv`, {
      method: 'GET',
      responseType: 'text'
    });
  },

  /**
   * Download settlements CSV stream from backend.
   */
  async exportSettlementsCsv(groupId) {
    return await apiRequest(`/groups/${groupId}/settlements/export.csv`, {
      method: 'GET',
      responseType: 'text'
    });
  }
};
