import { apiRequest } from '../api.js';

export const userService = {
  /**
   * Get authenticated user's profile details.
   */
  async getProfile() {
    return await apiRequest('/users/me', { method: 'GET' });
  },

  /**
   * Update authenticated user's profile details.
   * Accepts: { name, upiId, mobile, email }
   */
  async updateProfile(data) {
    return await apiRequest('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  },

  /**
   * Search users for discovery and friend requests.
   * @param {string} type - 'name', 'mobile', or 'upi'
   * @param {string} query - search term
   */
  async searchUsers(type = 'name', query = '') {
    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (query) params.append('q', query.trim());
    return await apiRequest(`/users/search?${params.toString()}`, { method: 'GET' });
  }
};
