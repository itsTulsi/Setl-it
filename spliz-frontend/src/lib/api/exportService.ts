import { apiClient } from './client';

export const exportService = {
  async exportGroupExpensesCsv(groupId: string): Promise<string> {
    return apiClient<string>(`/groups/${groupId}/export.csv`);
  },

  async exportGroupSettlementsCsv(groupId: string): Promise<string> {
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
