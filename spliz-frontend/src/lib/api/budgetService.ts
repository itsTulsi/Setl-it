import { apiClient } from './client';
import { GroupBudget, BudgetPeriod } from '../../types';

export interface SetBudgetPayload {
  amountPaise: number;
  period: BudgetPeriod;
}

export const budgetService = {
  async getGroupBudget(groupId: string): Promise<GroupBudget | null> {
    try {
      return await apiClient<GroupBudget>(`/groups/${groupId}/budget`);
    } catch (err: any) {
      if (err?.status === 404) {
        return null;
      }
      throw err;
    }
  },

  async setGroupBudget(groupId: string, payload: SetBudgetPayload): Promise<GroupBudget> {
    return apiClient<GroupBudget>(`/groups/${groupId}/budget`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async updateGroupBudget(groupId: string, payload: Partial<SetBudgetPayload>): Promise<GroupBudget> {
    return apiClient<GroupBudget>(`/groups/${groupId}/budget`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteGroupBudget(groupId: string): Promise<void> {
    return apiClient(`/groups/${groupId}/budget`, {
      method: 'DELETE',
    });
  },
};
