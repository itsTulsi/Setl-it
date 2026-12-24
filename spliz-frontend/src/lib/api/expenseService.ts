import { apiClient } from './client';
import { Expense, SplitMethod } from '../../types';

export interface ParticipantShareRequest {
  memberId: string;
  sharePaise?: number;
  percentageBasisPoints?: number;
}

export interface CreateExpensePayload {
  description: string;
  category: string;
  amountPaise: number;
  splitMethod: SplitMethod;
  paidByMemberId: string;
  expenseDate: string;
  participants: ParticipantShareRequest[];
}

export interface UpdateExpensePayload {
  description?: string;
  category?: string;
  amountPaise?: number;
  splitMethod?: SplitMethod;
  paidByMemberId?: string;
  expenseDate?: string;
  participants?: ParticipantShareRequest[];
}

export const expenseService = {
  async getGroupExpenses(groupId: string): Promise<Expense[]> {
    return apiClient<Expense[]>(`/groups/${groupId}/expenses`);
  },

  async getExpense(groupId: string, expenseId: string): Promise<Expense> {
    return apiClient<Expense>(`/groups/${groupId}/expenses/${expenseId}`);
  },

  async createExpense(groupId: string, payload: CreateExpensePayload): Promise<Expense> {
    return apiClient<Expense>(`/groups/${groupId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateExpense(groupId: string, expenseId: string, payload: UpdateExpensePayload): Promise<Expense> {
    return apiClient<Expense>(`/groups/${groupId}/expenses/${expenseId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteExpense(groupId: string, expenseId: string): Promise<void> {
    return apiClient(`/groups/${groupId}/expenses/${expenseId}`, {
      method: 'DELETE',
    });
  },
};
