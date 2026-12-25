import { apiClient } from './client';
import { Expense, ExpenseComment, ExpensePayer, SplitMethod } from '../../types';
import { demoStore, isDemoSessionActive } from '../demo/demoStore';

export interface ParticipantShareRequest {
  memberId: string;
  sharePaise?: number;
  percentageBasisPoints?: number;
  shareUnits?: number;
}

export interface CreateExpensePayload {
  description: string;
  category: string;
  amountPaise: number;
  splitMethod: SplitMethod;
  paidByMemberId: string;
  expenseDate: string;
  participants: ParticipantShareRequest[];
  payers?: ExpensePayer[];
  recurrenceInterval?: string;
  billNote?: string;
  billImageData?: string;
}

export interface UpdateExpensePayload {
  description?: string;
  category?: string;
  amountPaise?: number;
  splitMethod?: SplitMethod;
  paidByMemberId?: string;
  expenseDate?: string;
  participants?: ParticipantShareRequest[];
  payers?: ExpensePayer[];
  recurrenceInterval?: string;
  billNote?: string;
  billImageData?: string;
}

export const expenseService = {
  async getGroupExpenses(groupId: string): Promise<Expense[]> {
    if (isDemoSessionActive()) return demoStore.getGroupExpenses(groupId);
    return apiClient<Expense[]>(`/groups/${groupId}/expenses`);
  },

  async getExpense(groupId: string, expenseId: string): Promise<Expense> {
    if (isDemoSessionActive()) return demoStore.getExpense(groupId, expenseId);
    return apiClient<Expense>(`/groups/${groupId}/expenses/${expenseId}`);
  },

  async createExpense(groupId: string, payload: CreateExpensePayload): Promise<Expense> {
    if (isDemoSessionActive()) return demoStore.createExpense(groupId, payload);
    return apiClient<Expense>(`/groups/${groupId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateExpense(groupId: string, expenseId: string, payload: UpdateExpensePayload): Promise<Expense> {
    if (isDemoSessionActive()) return demoStore.updateExpense(groupId, expenseId, payload);
    return apiClient<Expense>(`/groups/${groupId}/expenses/${expenseId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteExpense(groupId: string, expenseId: string): Promise<void> {
    if (isDemoSessionActive()) {
      demoStore.deleteExpense(groupId, expenseId);
      return;
    }
    return apiClient(`/groups/${groupId}/expenses/${expenseId}`, {
      method: 'DELETE',
    });
  },

  async getComments(groupId: string, expenseId: string): Promise<ExpenseComment[]> {
    if (isDemoSessionActive()) return [];
    return apiClient<ExpenseComment[]>(`/groups/${groupId}/expenses/${expenseId}/comments`);
  },

  async addComment(groupId: string, expenseId: string, body: string): Promise<ExpenseComment> {
    if (isDemoSessionActive()) {
      return {
        id: `cmt_${Date.now()}`,
        expenseId,
        authorUserId: 'usr_demo_alice',
        authorName: 'Alice Wonder',
        body,
        createdAt: new Date().toISOString(),
      };
    }
    return apiClient<ExpenseComment>(`/groups/${groupId}/expenses/${expenseId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },
};
