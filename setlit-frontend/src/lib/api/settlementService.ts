import { apiClient } from './client';
import { Settlement, SettlementSuggestion, Balance, PaymentReminder } from '../../types';
import { demoStore, isDemoSessionActive } from '../demo/demoStore';

export interface CreateSettlementPayload {
  paidByMemberId: string;
  paidToMemberId: string;
  amountPaise: number;
  settlementDate: string;
  note?: string;
  paymentMethod?: 'UPI' | 'CASH' | 'BANK_TRANSFER' | string;
}

export const settlementService = {
  async getGroupSettlements(groupId: string): Promise<Settlement[]> {
    if (isDemoSessionActive()) return demoStore.getGroupSettlements(groupId);
    return apiClient<Settlement[]>(`/groups/${groupId}/settlements`);
  },

  async recordSettlement(groupId: string, payload: CreateSettlementPayload): Promise<Settlement> {
    if (isDemoSessionActive()) return demoStore.recordSettlement(groupId, payload);
    return apiClient<Settlement>(`/groups/${groupId}/settlements`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async confirmSettlement(groupId: string, settlementId: string): Promise<Settlement> {
    if (isDemoSessionActive()) {
      return {
        id: settlementId,
        groupId,
        paidByMemberId: '',
        paidToMemberId: '',
        amountPaise: 0,
        settlementDate: '',
        confirmedByReceiver: true,
        confirmedAt: new Date().toISOString(),
      };
    }
    return apiClient<Settlement>(`/groups/${groupId}/settlements/${settlementId}/confirm`, {
      method: 'POST',
    });
  },

  async sendReminder(payload: {
    groupId: string;
    toUserId: string;
    toName: string;
    amountPaise: number;
    message?: string;
  }): Promise<PaymentReminder> {
    if (isDemoSessionActive()) {
      return demoStore.sendReminder(payload) as PaymentReminder;
    }
    return apiClient<PaymentReminder>(`/groups/${payload.groupId}/reminders`, {
      method: 'POST',
      body: JSON.stringify({
        toUserId: payload.toUserId,
        amountPaise: payload.amountPaise,
        message: payload.message,
      }),
    });
  },

  async getBalances(groupId: string): Promise<Balance[]> {
    if (isDemoSessionActive()) return demoStore.getBalances(groupId);
    const res = await apiClient<any>(`/groups/${groupId}/balances`);
    const list = res?.members || res?.memberBalances || res?.balances || (Array.isArray(res) ? res : []);
    return list.map((b: any) => ({
      memberId: b.memberId || b.id,
      userId: b.userId,
      memberName: b.displayName || b.memberName || 'Member',
      displayName: b.displayName || b.memberName || 'Member',
      netBalancePaise: typeof b.netBalancePaise === 'number' ? b.netBalancePaise : 0,
    }));
  },

  async getSettlementSuggestions(groupId: string): Promise<SettlementSuggestion[]> {
    if (isDemoSessionActive()) return demoStore.getSettlementSuggestions(groupId);
    const res = await apiClient<any>(`/groups/${groupId}/settlement-suggestions`);
    const list = res?.suggestions || (Array.isArray(res) ? res : []);
    return list.map((s: any) => ({
      ...s,
      fromName: s.fromDisplayName || s.fromName || 'Member',
      fromDisplayName: s.fromDisplayName || s.fromName || 'Member',
      toName: s.toDisplayName || s.toName || 'Member',
      toDisplayName: s.toDisplayName || s.toName || 'Member',
    }));
  },
};
