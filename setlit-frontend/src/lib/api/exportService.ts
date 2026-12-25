import { apiClient } from './client';
import { demoStore, isDemoSessionActive } from '../demo/demoStore';

export const exportService = {
  async exportGroupExpensesCsv(groupId: string): Promise<string> {
    if (isDemoSessionActive()) {
      const expenses = demoStore.getGroupExpenses(groupId);
      const header = 'Date,Description,Category,PaidBy,SplitMethod,AmountINR';
      const rows = expenses.map((e) =>
        [
          e.expenseDate,
          `"${(e.description || '').replace(/"/g, '""')}"`,
          e.category,
          `"${(e.paidByName || '').replace(/"/g, '""')}"`,
          e.splitMethod,
          (e.amountPaise / 100).toFixed(2),
        ].join(',')
      );
      return [header, ...rows].join('\n');
    }
    return apiClient<string>(`/groups/${groupId}/export.csv`);
  },

  async exportGroupSettlementsCsv(groupId: string): Promise<string> {
    if (isDemoSessionActive()) {
      const settlements = demoStore.getGroupSettlements(groupId);
      const header = 'Date,PaidBy,PaidTo,AmountINR,Note';
      const rows = settlements.map((s) =>
        [
          s.settlementDate,
          `"${(s.paidByName || '').replace(/"/g, '""')}"`,
          `"${(s.paidToName || '').replace(/"/g, '""')}"`,
          (s.amountPaise / 100).toFixed(2),
          `"${(s.note || '').replace(/"/g, '""')}"`,
        ].join(',')
      );
      return [header, ...rows].join('\n');
    }
    return apiClient<string>(`/groups/${groupId}/settlements/export.csv`);
  },

  downloadCsv(content: string, filename: string): void {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },
};
