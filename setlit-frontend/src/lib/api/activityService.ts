import { apiClient } from './client';
import { ActivityLog } from '../../types';
import { demoStore, isDemoSessionActive } from '../demo/demoStore';

export const activityService = {
  async getGroupActivity(groupId: string, page = 0, size = 30): Promise<ActivityLog[]> {
    if (isDemoSessionActive()) return demoStore.getGroupActivity(groupId);
    const res = await apiClient<any>(`/groups/${groupId}/activity?page=${page}&size=${size}`);
    const list = res?.content || res?.items || (Array.isArray(res) ? res : []);
    return list.map((log: any) => ({
      id: log.id,
      groupId: log.groupId,
      actorId: log.actorId,
      actorName: log.actorName || log.actorDisplayName || 'Member',
      actorDisplayName: log.actorDisplayName || log.actorName || 'Member',
      eventType: log.eventType || log.entityType || 'UNKNOWN',
      entityType: log.entityType,
      entityId: log.entityId,
      description: log.safeSummary || log.description || log.message || 'Activity event',
      safeSummary: log.safeSummary || log.description || log.message || 'Activity event',
      createdAt: log.createdAt || log.date || new Date().toISOString(),
    }));
  },

  async getUserActivity(groupIds: string[] = []): Promise<ActivityLog[]> {
    if (!groupIds || groupIds.length === 0) return [];
    if (isDemoSessionActive()) return demoStore.getUserActivity(groupIds);
    const promises = groupIds.map((id) => this.getGroupActivity(id));
    const results = await Promise.all(promises);
    return results.flat().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  },
};
