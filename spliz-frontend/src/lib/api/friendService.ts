import { apiClient } from './client';
import { Friend, FriendRequest, DiscoveredUser, ProfileQr } from '../../types';

export const friendService = {
  async getFriends(): Promise<Friend[]> {
    const list = await apiClient<any[]>('/friends');
    return (Array.isArray(list) ? list : []).map((f: any) => ({
      ...f,
      id: f.id || f.userId,
      userId: f.userId || f.id,
      name: f.displayName || f.name || 'Friend',
      displayName: f.displayName || f.name || 'Friend',
      mobile: f.maskedMobile || f.mobile,
      upiId: f.maskedUpi || f.upiId,
      friendsSince: f.since || f.friendsSince,
    }));
  },

  async getFriendRequests(direction: 'incoming' | 'outgoing' = 'incoming'): Promise<FriendRequest[]> {
    return apiClient<FriendRequest[]>(`/friend-requests?direction=${direction}`);
  },

  async sendFriendRequest(recipientUserId: string): Promise<FriendRequest> {
    return apiClient<FriendRequest>('/friend-requests', {
      method: 'POST',
      body: JSON.stringify({ recipientUserId }),
    });
  },

  async acceptFriendRequest(requestId: string): Promise<FriendRequest> {
    return apiClient<FriendRequest>(`/friend-requests/${requestId}/accept`, {
      method: 'POST',
    });
  },

  async declineFriendRequest(requestId: string): Promise<FriendRequest> {
    return apiClient<FriendRequest>(`/friend-requests/${requestId}/decline`, {
      method: 'POST',
    });
  },

  async cancelFriendRequest(requestId: string): Promise<void> {
    return apiClient(`/friend-requests/${requestId}`, {
      method: 'DELETE',
    });
  },

  async removeFriend(friendUserId: string): Promise<void> {
    return apiClient(`/friends/${friendUserId}`, {
      method: 'DELETE',
    });
  },

  async searchUsers(query: string, type: 'name' | 'mobile' | 'upi' = 'name'): Promise<DiscoveredUser[]> {
    if (!query || !query.trim()) return [];
    return apiClient<DiscoveredUser[]>(`/users/search?type=${type}&q=${encodeURIComponent(query.trim())}`);
  },

  async getProfileQr(): Promise<ProfileQr> {
    return apiClient<ProfileQr>('/users/me/profile-qr');
  },

  async rotateProfileQr(): Promise<ProfileQr> {
    return apiClient<ProfileQr>('/users/me/profile-qr/rotate', {
      method: 'POST',
    });
  },

  async resolveProfileToken(token: string): Promise<DiscoveredUser> {
    return apiClient<DiscoveredUser>(`/profile-tokens/${token}`);
  },
};
