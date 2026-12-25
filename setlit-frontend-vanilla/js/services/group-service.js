import { apiRequest } from '../api.js';

export const groupService = {
  /**
   * Get all active groups the authenticated user belongs to.
   */
  async getUserGroups() {
    return await apiRequest('/groups', { method: 'GET' });
  },

  /**
   * Get full details of a specific group, including its member list.
   */
  async getGroupDetails(groupId) {
    return await apiRequest(`/groups/${groupId}`, { method: 'GET' });
  },

  /**
   * Create a new group.
   * Accepts: { name, description, emoji }
   */
  async createGroup(data) {
    return await apiRequest('/groups', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  /**
   * Update group details.
   * Accepts: { name, description, emoji }
   */
  async updateGroup(groupId, data) {
    return await apiRequest(`/groups/${groupId}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  },

  /**
   * Archive / soft-delete a group (Owner only).
   */
  async archiveGroup(groupId) {
    return await apiRequest(`/groups/${groupId}`, { method: 'DELETE' });
  },

  /**
   * List active members of a group.
   */
  async getMembers(groupId) {
    return await apiRequest(`/groups/${groupId}/members`, { method: 'GET' });
  },

  /**
   * Add a member to the group (friends are added directly; non-friends trigger a pending invite).
   * Accepts: { userId, email, role }
   */
  async addMember(groupId, data) {
    return await apiRequest(`/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  /**
   * Remove a member from the group or leave the group.
   */
  async removeMember(groupId, memberId) {
    return await apiRequest(`/groups/${groupId}/members/${memberId}`, { method: 'DELETE' });
  },

  /**
   * Update a member's role (OWNER only).
   * Accepts: { role: 'ADMIN' | 'MEMBER' }
   */
  async updateMemberRole(groupId, memberId, role) {
    return await apiRequest(`/groups/${groupId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role })
    });
  },

  /**
   * Send an explicit group invitation to a user.
   * Accepts: { inviteeUserId, email }
   */
  async createInvitation(groupId, data) {
    return await apiRequest(`/groups/${groupId}/invitations`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  /**
   * List pending invitations sent for a group.
   */
  async getGroupInvitations(groupId) {
    return await apiRequest(`/groups/${groupId}/invitations`, { method: 'GET' });
  }
};
