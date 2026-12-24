import { apiClient } from './client';
import { Settlement, SettlementSuggestion, Balance } from '../../types';

export interface CreateSettlementPayload {
  paidByMemberId: string;
  paidToMemberId: string;
  amountPaise: number;
  settlementDate: string;
  note?: string;
}

export const settlementService = {
  async getGroupSettlements(groupId: string): Promise<Settlement[]> {
    return apiClient<Settlement[]>(`/groups/${groupId}/settlements`);
  },

  async recordSettlement(groupId: string, payload: CreateSettlementPayload): Promise<Settlement> {
    return apiClient<Settlement>(`/groups/${groupId}/settlements`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getBalances(groupId: string): Promise<Balance[]> {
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
