import { apiClient } from './client';
import { Group, GroupMember, GroupRole, GroupInvitation } from '../../types';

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
    return apiClient<Group[]>('/groups');
  },

  async getGroup(groupId: string): Promise<Group> {
    return apiClient<Group>(`/groups/${groupId}`);
  },

  async createGroup(payload: CreateGroupPayload): Promise<Group> {
    return apiClient<Group>('/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateGroup(groupId: string, payload: UpdateGroupPayload): Promise<Group> {
    return apiClient<Group>(`/groups/${groupId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async archiveGroup(groupId: string): Promise<void> {
    return apiClient(`/groups/${groupId}`, {
      method: 'DELETE',
    });
  },

  async getMembers(groupId: string): Promise<GroupMember[]> {
    return apiClient<GroupMember[]>(`/groups/${groupId}/members`);
  },

  async addMember(groupId: string, payload: AddMemberPayload): Promise<GroupMember> {
    return apiClient<GroupMember>(`/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async removeMember(groupId: string, memberId: string): Promise<void> {
    return apiClient(`/groups/${groupId}/members/${memberId}`, {
      method: 'DELETE',
    });
  },

  async updateMemberRole(groupId: string, memberId: string, role: GroupRole): Promise<GroupMember> {
    return apiClient<GroupMember>(`/groups/${groupId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  // Group Invitations
  async getGroupInvitations(groupId: string): Promise<GroupInvitation[]> {
    return apiClient<GroupInvitation[]>(`/groups/${groupId}/invitations`);
  },

  async getUserInvitations(direction: 'incoming' | 'outgoing' = 'incoming'): Promise<GroupInvitation[]> {
    return apiClient<GroupInvitation[]>(`/group-invitations?direction=${direction}`);
  },

  async acceptInvitation(invitationId: string): Promise<GroupInvitation> {
    return apiClient<GroupInvitation>(`/group-invitations/${invitationId}/accept`, {
      method: 'POST',
    });
  },

  async declineInvitation(invitationId: string): Promise<GroupInvitation> {
    return apiClient<GroupInvitation>(`/group-invitations/${invitationId}/decline`, {
      method: 'POST',
    });
  },

  async cancelInvitation(invitationId: string): Promise<void> {
    return apiClient(`/group-invitations/${invitationId}`, {
      method: 'DELETE',
    });
  },
};
