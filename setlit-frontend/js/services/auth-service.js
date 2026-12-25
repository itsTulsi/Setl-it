import { apiRequest, setAuthToken, clearAuthToken, setCachedUser, getCachedUser, getAuthToken } from '../api.js';

export const authService = {
  /**
   * Register a new user account.
   * Expects: { name, email, mobile, upiId, password, discoverability: { name, mobile, upi } }
   */
  async register(data) {
    const response = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    return response;
  },

  /**
   * Sign in with email and password.
   * Expects: { email, password }
   * Returns: UserResponse with token
   */
  async login(email, password, remember = true) {
    const payload = {
      email: email.trim().toLowerCase(),
      password
    };

    const response = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    if (response?.token) {
      setAuthToken(response.token, remember);
    }
    setCachedUser(response, remember);
    return response;
  },

  /**
   * Log out of current session.
   */
  async logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch (err) {
      console.warn('Backend logout call returned error, clearing local tokens:', err);
    } finally {
      clearAuthToken();
      sessionStorage.removeItem('spliz_demo_session');
      localStorage.removeItem('spliz_demo_session');
    }
  },

  /**
   * Get current authenticated user profile.
   */
  async getCurrentUser() {
    const user = await apiRequest('/auth/me', { method: 'GET' });
    if (user) {
      setCachedUser(user);
    }
    return user;
  },

  /**
   * Check if a token or session is locally present.
   */
  hasToken() {
    return Boolean(getAuthToken());
  },

  /**
   * Get cached user without calling the network.
   */
  getCachedUser() {
    return getCachedUser();
  }
};
