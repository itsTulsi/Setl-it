import { apiRequest } from '../api.js';

export const socialService = {
  /**
   * Get list of accepted friends for the authenticated user.
   */
  async getFriends() {
    return await apiRequest('/friends', { method: 'GET' });
  },

  /**
   * Remove an existing friendship.
   */
  async removeFriend(userId) {
    return await apiRequest(`/friends/${userId}`, { method: 'DELETE' });
  },

  /**
   * Send a new friend request.
   * Accepts: { recipientUserId }
   */
  async sendFriendRequest(recipientUserId) {
    return await apiRequest('/friend-requests', {
      method: 'POST',
      body: JSON.stringify({ recipientUserId })
    });
  },

  /**
   * List pending friend requests.
   * @param {'incoming' | 'outgoing'} direction
   */
  async getFriendRequests(direction = 'incoming') {
    return await apiRequest(`/friend-requests?direction=${direction}`, { method: 'GET' });
  },

  /**
   * Accept an incoming friend request.
   */
  async acceptFriendRequest(requestId) {
    return await apiRequest(`/friend-requests/${requestId}/accept`, { method: 'POST' });
  },

  /**
   * Decline an incoming friend request.
   */
  async declineFriendRequest(requestId) {
    return await apiRequest(`/friend-requests/${requestId}/decline`, { method: 'POST' });
  },

  /**
   * Cancel an outgoing pending friend request.
   */
  async cancelFriendRequest(requestId) {
    return await apiRequest(`/friend-requests/${requestId}`, { method: 'DELETE' });
  },

  /**
   * List group invitations for the authenticated user.
   * @param {'incoming' | 'outgoing'} direction
   */
  async getUserInvitations(direction = 'incoming') {
    return await apiRequest(`/group-invitations?direction=${direction}`, { method: 'GET' });
  },

  /**
   * Accept an incoming group invitation.
   */
  async acceptGroupInvitation(invitationId) {
    return await apiRequest(`/group-invitations/${invitationId}/accept`, { method: 'POST' });
  },

  /**
   * Decline an incoming group invitation.
   */
  async declineGroupInvitation(invitationId) {
    return await apiRequest(`/group-invitations/${invitationId}/decline`, { method: 'POST' });
  },

  /**
   * Cancel a pending group invitation (inviter or owner).
   */
  async cancelGroupInvitation(invitationId) {
    return await apiRequest(`/group-invitations/${invitationId}`, { method: 'DELETE' });
  }
};
