import { apiClient } from './client';
import { GroupBudget, BudgetPeriod } from '../../types';
import { demoStore, isDemoSessionActive } from '../demo/demoStore';

export interface SetBudgetPayload {
  amountPaise: number;
  period: BudgetPeriod;
}

export const budgetService = {
  async getGroupBudget(groupId: string): Promise<GroupBudget | null> {
    if (isDemoSessionActive()) return demoStore.getGroupBudget(groupId);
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
    if (isDemoSessionActive()) return demoStore.setGroupBudget(groupId, { groupId, ...payload });
    return apiClient<GroupBudget>(`/groups/${groupId}/budget`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async updateGroupBudget(groupId: string, payload: Partial<SetBudgetPayload>): Promise<GroupBudget> {
    if (isDemoSessionActive()) {
      const existing = demoStore.getGroupBudget(groupId);
      return demoStore.setGroupBudget(groupId, {
        groupId,
        amountPaise: payload.amountPaise ?? existing?.amountPaise ?? 0,
        period: payload.period ?? existing?.period ?? 'MONTHLY',
      });
    }
    return apiClient<GroupBudget>(`/groups/${groupId}/budget`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteGroupBudget(groupId: string): Promise<void> {
    if (isDemoSessionActive()) {
      demoStore.deleteGroupBudget(groupId);
      return;
    }
    return apiClient(`/groups/${groupId}/budget`, {
      method: 'DELETE',
    });
  },
};
