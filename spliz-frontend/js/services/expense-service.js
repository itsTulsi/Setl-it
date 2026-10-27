import { apiRequest } from '../api.js';

export const expenseService = {
  /**
   * List all active expenses for a group, sorted by date descending.
   */
  async getGroupExpenses(groupId) {
    return await apiRequest(`/groups/${groupId}/expenses`, { method: 'GET' });
  },

  /**
   * Get single expense details including shares.
   */
  async getExpense(groupId, expenseId) {
    return await apiRequest(`/groups/${groupId}/expenses/${expenseId}`, { method: 'GET' });
  },

  /**
   * Create a new group expense.
   * Accepts: { description, amountPaise, paidByMemberId, splitMethod, expenseDate, category, participants }
   */
  async createExpense(groupId, data) {
    return await apiRequest(`/groups/${groupId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  /**
   * Update an existing expense.
   * Accepts: { description, amountPaise, paidByMemberId, splitMethod, expenseDate, category, participants }
   */
  async updateExpense(groupId, expenseId, data) {
    return await apiRequest(`/groups/${groupId}/expenses/${expenseId}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  },

  /**
   * Soft-delete an expense.
   */
  async deleteExpense(groupId, expenseId) {
    return await apiRequest(`/groups/${groupId}/expenses/${expenseId}`, { method: 'DELETE' });
  },

  /**
   * Get member balances for a group.
   * Returns: GroupBalancesResponse { groupId, balances: [ { memberId, userId, displayName, netBalancePaise, totalPaidPaise, totalSharePaise } ], currency }
   */
  async getGroupBalances(groupId) {
    return await apiRequest(`/groups/${groupId}/balances`, { method: 'GET' });
  },

  /**
   * Get calculated settlement suggestions.
   * Returns: GroupSettlementSuggestionsResponse { groupId, suggestions: [ { fromMemberId, fromDisplayName, toMemberId, toDisplayName, amountPaise } ] }
   */
  async getSettlementSuggestions(groupId) {
    return await apiRequest(`/groups/${groupId}/settlement-suggestions`, { method: 'GET' });
  },

  /**
   * Record a completed payment settlement.
   * Accepts: { paidByMemberId, paidToMemberId, amountPaise, settlementDate, note }
   */
  async recordSettlement(groupId, data) {
    return await apiRequest(`/groups/${groupId}/settlements`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  /**
   * List recorded settlements for a group.
   */
  async getGroupSettlements(groupId) {
    return await apiRequest(`/groups/${groupId}/settlements`, { method: 'GET' });
  }
};
