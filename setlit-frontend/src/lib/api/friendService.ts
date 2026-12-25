import { apiClient } from './client';
import { Friend, FriendRequest, DiscoveredUser, ProfileQr } from '../../types';
import { demoStore, isDemoSessionActive } from '../demo/demoStore';

export const friendService = {
  async getFriends(): Promise<Friend[]> {
    if (isDemoSessionActive()) return demoStore.getFriends();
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
    if (isDemoSessionActive()) return demoStore.getFriendRequests(direction);
    return apiClient<FriendRequest[]>(`/friend-requests?direction=${direction}`);
  },

  async sendFriendRequest(recipientUserId: string): Promise<FriendRequest> {
    if (isDemoSessionActive()) return demoStore.sendFriendRequest(recipientUserId);
    return apiClient<FriendRequest>('/friend-requests', {
      method: 'POST',
      body: JSON.stringify({ recipientUserId }),
    });
  },

  async acceptFriendRequest(requestId: string): Promise<FriendRequest> {
    if (isDemoSessionActive()) return demoStore.acceptFriendRequest(requestId);
    return apiClient<FriendRequest>(`/friend-requests/${requestId}/accept`, {
      method: 'POST',
    });
  },

  async declineFriendRequest(requestId: string): Promise<FriendRequest> {
    if (isDemoSessionActive()) return demoStore.declineFriendRequest(requestId);
    return apiClient<FriendRequest>(`/friend-requests/${requestId}/decline`, {
      method: 'POST',
    });
  },

  async cancelFriendRequest(requestId: string): Promise<void> {
    if (isDemoSessionActive()) {
      demoStore.cancelFriendRequest(requestId);
      return;
    }
    return apiClient(`/friend-requests/${requestId}`, {
      method: 'DELETE',
    });
  },

  async removeFriend(friendUserId: string): Promise<void> {
    if (isDemoSessionActive()) {
      demoStore.removeFriend(friendUserId);
      return;
    }
    return apiClient(`/friends/${friendUserId}`, {
      method: 'DELETE',
    });
  },

  async searchUsers(query: string, type: 'name' | 'mobile' | 'upi' = 'name'): Promise<DiscoveredUser[]> {
    if (!query || !query.trim()) return [];
    if (isDemoSessionActive()) return demoStore.searchUsers(query);
    return apiClient<DiscoveredUser[]>(`/users/search?type=${type}&q=${encodeURIComponent(query.trim())}`);
  },

  async getProfileQr(): Promise<ProfileQr> {
    if (isDemoSessionActive()) return demoStore.getProfileQr();
    return apiClient<ProfileQr>('/users/me/profile-qr');
  },

  async rotateProfileQr(): Promise<ProfileQr> {
    if (isDemoSessionActive()) return demoStore.rotateProfileQr();
    return apiClient<ProfileQr>('/users/me/profile-qr/rotate', {
      method: 'POST',
    });
  },

  async resolveProfileToken(token: string): Promise<DiscoveredUser> {
    if (isDemoSessionActive()) return demoStore.resolveProfileToken(token);
    return apiClient<DiscoveredUser>(`/profile-tokens/${token}`);
  },
};
