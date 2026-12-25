import { apiClient } from './client';
import { Group, GroupMember, GroupRole, GroupInvitation, GroupInviteLink } from '../../types';
import { demoStore, isDemoSessionActive } from '../demo/demoStore';

export interface CreateGroupPayload {
  name: string;
  description?: string;
  emoji?: string;
}

export interface UpdateGroupPayload {
  name?: string;
  description?: string;
  emoji?: string;
}

export interface AddMemberPayload {
  userId?: string;
  email?: string;
  role?: GroupRole;
}

export const groupService = {
  async listGroups(): Promise<Group[]> {
    if (isDemoSessionActive()) return demoStore.listGroups();
    return apiClient<Group[]>('/groups');
  },

  async listArchivedGroups(): Promise<Group[]> {
    if (isDemoSessionActive()) return demoStore.listArchivedGroups();
    return apiClient<Group[]>('/groups/archived');
  },

  async getGroup(groupId: string): Promise<Group> {
    if (isDemoSessionActive()) return demoStore.getGroup(groupId);
    return apiClient<Group>(`/groups/${groupId}`);
  },

  async createGroup(payload: CreateGroupPayload): Promise<Group> {
    if (isDemoSessionActive()) return demoStore.createGroup(payload);
    return apiClient<Group>('/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateGroup(groupId: string, payload: UpdateGroupPayload): Promise<Group> {
    if (isDemoSessionActive()) return demoStore.updateGroup(groupId, payload);
    return apiClient<Group>(`/groups/${groupId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async archiveGroup(groupId: string): Promise<void> {
    if (isDemoSessionActive()) {
      demoStore.archiveGroup(groupId);
      return;
    }
    return apiClient(`/groups/${groupId}`, {
      method: 'DELETE',
    });
  },

  async restoreGroup(groupId: string): Promise<Group> {
    if (isDemoSessionActive()) return demoStore.restoreGroup(groupId);
    return apiClient<Group>(`/groups/${groupId}/restore`, {
      method: 'POST',
    });
  },

  async getMembers(groupId: string): Promise<GroupMember[]> {
    if (isDemoSessionActive()) return demoStore.getMembers(groupId);
    return apiClient<GroupMember[]>(`/groups/${groupId}/members`);
  },

  async addMember(groupId: string, payload: AddMemberPayload): Promise<GroupMember> {
    if (isDemoSessionActive()) return demoStore.addMember(groupId, payload);
    return apiClient<GroupMember>(`/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async removeMember(groupId: string, memberId: string): Promise<void> {
    if (isDemoSessionActive()) {
      demoStore.removeMember(groupId, memberId);
      return;
    }
    return apiClient(`/groups/${groupId}/members/${memberId}`, {
      method: 'DELETE',
    });
  },

  async updateMemberRole(groupId: string, memberId: string, role: GroupRole): Promise<GroupMember> {
    if (isDemoSessionActive()) return demoStore.updateMemberRole(groupId, memberId, role);
    return apiClient<GroupMember>(`/groups/${groupId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  async getInviteLink(groupId: string): Promise<GroupInviteLink> {
    if (isDemoSessionActive()) return demoStore.getInviteLink(groupId);
    return apiClient<GroupInviteLink>(`/groups/${groupId}/invite-link`, {
      method: 'POST',
    });
  },

  async previewInviteLink(code: string): Promise<GroupInviteLink> {
    if (isDemoSessionActive()) {
      const grp = demoStore.joinByInviteCode(code);
      return { code, groupId: grp.id, groupName: grp.name, groupEmoji: grp.emoji, memberCount: grp.memberCount };
    }
    return apiClient<GroupInviteLink>(`/groups/join/${encodeURIComponent(code)}`);
  },

  async joinByInviteLink(code: string): Promise<Group> {
    if (isDemoSessionActive()) return demoStore.joinByInviteCode(code);
    return apiClient<Group>(`/groups/join/${encodeURIComponent(code)}`, {
      method: 'POST',
    });
  },

  // Group Invitations
  async getGroupInvitations(groupId: string): Promise<GroupInvitation[]> {
    if (isDemoSessionActive()) return demoStore.getGroupInvitations(groupId);
    return apiClient<GroupInvitation[]>(`/groups/${groupId}/invitations`);
  },

  async getUserInvitations(direction: 'incoming' | 'outgoing' = 'incoming'): Promise<GroupInvitation[]> {
    if (isDemoSessionActive()) return demoStore.getUserInvitations(direction);
    return apiClient<GroupInvitation[]>(`/group-invitations?direction=${direction}`);
  },

  async acceptInvitation(invitationId: string): Promise<GroupInvitation> {
    if (isDemoSessionActive()) return demoStore.acceptInvitation(invitationId);
    return apiClient<GroupInvitation>(`/group-invitations/${invitationId}/accept`, {
      method: 'POST',
    });
  },

  async declineInvitation(invitationId: string): Promise<GroupInvitation> {
    if (isDemoSessionActive()) return demoStore.declineInvitation(invitationId);
    return apiClient<GroupInvitation>(`/group-invitations/${invitationId}/decline`, {
      method: 'POST',
    });
  },

  async cancelInvitation(invitationId: string): Promise<void> {
    if (isDemoSessionActive()) {
      demoStore.cancelInvitation(invitationId);
      return;
    }
    return apiClient(`/group-invitations/${invitationId}`, {
      method: 'DELETE',
    });
  },
};
