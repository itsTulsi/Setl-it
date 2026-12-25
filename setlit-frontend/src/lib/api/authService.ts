import { apiClient, setStoredToken, getStoredToken } from './client';
import { User, UserPreferences, UserPrivacy } from '../../types';
import { demoStore, isDemoSessionActive } from '../demo/demoStore';
import { syncSavedPreferences } from '../formatters';

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  mobile: string;
  upiId?: string;
  discoverability?: {
    name: boolean;
    mobile: boolean;
    upi: boolean;
  };
}

export interface OtpRequestPayload {
  mobile: string;
  purpose?: 'LOGIN' | 'VERIFY_MOBILE';
}

export interface OtpVerifyPayload {
  mobile: string;
  code: string;
  purpose?: 'LOGIN' | 'VERIFY_MOBILE';
  rememberMe?: boolean;
}

export const authService = {
  async login(payload: LoginRequest): Promise<User> {
    const res = await apiClient<User>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: payload.email,
        password: payload.password,
      }),
    });
    if (res?.token) {
      setStoredToken(res.token, payload.rememberMe ?? true);
    }
    return res;
  },

  async register(payload: RegisterRequest): Promise<User> {
    const res = await apiClient<User>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res?.token) {
      setStoredToken(res.token, true);
    }
    return res;
  },

  async requestOtp(payload: OtpRequestPayload): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({
        mobile: payload.mobile,
        purpose: payload.purpose || 'LOGIN',
      }),
    });
  },

  async verifyOtp(payload: OtpVerifyPayload): Promise<User> {
    const res = await apiClient<User>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({
        mobile: payload.mobile,
        code: payload.code,
        purpose: payload.purpose || 'LOGIN',
      }),
    });
    if (res?.token) {
      setStoredToken(res.token, payload.rememberMe ?? true);
    }
    return res;
  },

  async requestEmailVerification(): Promise<{ message: string }> {
    if (isDemoSessionActive()) {
      return { message: 'Demo workspace email is verified locally.' };
    }
    return apiClient<{ message: string }>('/auth/email/verify/request', {
      method: 'POST',
    });
  },

  async confirmEmailVerification(token: string): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/auth/email/verify/confirm', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/auth/password/forgot', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    return apiClient<{ message: string }>('/auth/password/reset', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
  },

  async logout(): Promise<void> {
    try {
      await apiClient('/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout errors
    } finally {
      setStoredToken(null);
    }
  },

  async getCurrentUser(): Promise<User> {
    return apiClient<User>('/users/me');
  },

  async updateProfile(payload: { name?: string; displayName?: string; mobile?: string; upiId?: string }): Promise<User> {
    if (isDemoSessionActive()) {
      return {
        id: 'usr_demo_alice',
        name: payload.displayName ?? payload.name ?? 'Alice Wonder',
        displayName: payload.displayName ?? payload.name ?? 'Alice Wonder',
        email: 'demo@setlit.app',
        mobile: payload.mobile || '+91 98765 43210',
        upiId: payload.upiId ?? 'demo@setlit',
      };
    }
    return apiClient<User>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify({
        displayName: payload.displayName ?? payload.name,
        mobile: payload.mobile,
        upiId: payload.upiId,
      }),
    });
  },

  async changePassword(payload: { oldPassword?: string; currentPassword?: string; newPassword: string }): Promise<void> {
    if (isDemoSessionActive()) {
      throw new Error('Password changes are disabled in browser demo mode.');
    }
    const body = {
      currentPassword: payload.currentPassword || payload.oldPassword,
      newPassword: payload.newPassword,
    };
    return apiClient('/users/me/password', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  async getPreferences(): Promise<UserPreferences> {
    const prefs = isDemoSessionActive()
      ? demoStore.getPreferences()
      : await apiClient<UserPreferences>('/users/me/preferences');
    syncSavedPreferences(prefs);
    return prefs;
  },

  async updatePreferences(payload: UserPreferences): Promise<UserPreferences> {
    const prefs = isDemoSessionActive()
      ? demoStore.updatePreferences(payload)
      : await apiClient<UserPreferences>('/users/me/preferences', {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
    syncSavedPreferences(prefs);
    return prefs;
  },

  async getPrivacy(): Promise<UserPrivacy> {
    if (isDemoSessionActive()) return demoStore.getPrivacy();
    return apiClient<UserPrivacy>('/users/me/privacy');
  },

  async updatePrivacy(payload: UserPrivacy): Promise<UserPrivacy> {
    if (isDemoSessionActive()) return demoStore.updatePrivacy(payload);
    return apiClient<UserPrivacy>('/users/me/privacy', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  hasToken(): boolean {
    return !!getStoredToken();
  },
};
