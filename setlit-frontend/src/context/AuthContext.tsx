import React, { createContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { User } from '../types';
import { authService, LoginRequest, RegisterRequest, OtpVerifyPayload } from '../lib/api/authService';
import { ApiError, setStoredToken } from '../lib/api/client';

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  authError: string | null;
  isAuthenticated: boolean;
  isDemoMode: boolean;
  login: (payload: LoginRequest) => Promise<void>;
  verifyOtpLogin: (payload: OtpVerifyPayload) => Promise<void>;
  register: (payload: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  enableDemoMode: () => void;
  disableDemoMode: () => void;
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_USER: User = {
  id: 'usr_demo_alice',
  name: 'Alice Wonder',
  displayName: 'Alice Wonder',
  email: 'demo@setlit.app',
  mobile: '+91 98765 43210',
  mobileE164: '+919876543210',
  upiId: 'demo@setlit',
  initials: 'AW',
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const refreshUser = useCallback(async () => {
    setLoading(true);
    setAuthError(null);
    if (isDemoMode) {
      setUser(DEMO_USER);
      setLoading(false);
      return;
    }

    try {
      const me = await authService.getCurrentUser();
      setUser(me);
      authService.getPreferences().catch(() => null);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setStoredToken(null);
        setUser(null);
      } else if (authService.hasToken()) {
        // Network/5xx error when user had a session — surface truthfully rather than silent demo fallback
        setAuthError(err instanceof Error ? err.message : 'Unable to reach Setl-it backend.');
        setUser(null);
      } else {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, [isDemoMode]);

  useEffect(() => {
    const demo = sessionStorage.getItem('setlit_demo_session');
    if (demo && !authService.hasToken()) {
      setIsDemoMode(true);
      setUser(DEMO_USER);
      setLoading(false);
    } else {
      refreshUser();
    }
  }, [refreshUser]);

  const login = useCallback(async (payload: LoginRequest) => {
    setAuthError(null);
    sessionStorage.removeItem('setlit_demo_session');
    sessionStorage.removeItem('spliz_demo_session');
    localStorage.removeItem('setlit_demo_session');
    localStorage.removeItem('spliz_demo_session');
    setIsDemoMode(false);
    await authService.login(payload);
    const profile = await authService.getCurrentUser();
    setUser(profile);
    authService.getPreferences().catch(() => null);
  }, []);

  const verifyOtpLogin = useCallback(async (payload: OtpVerifyPayload) => {
    setAuthError(null);
    sessionStorage.removeItem('setlit_demo_session');
    sessionStorage.removeItem('spliz_demo_session');
    localStorage.removeItem('setlit_demo_session');
    localStorage.removeItem('spliz_demo_session');
    setIsDemoMode(false);
    await authService.verifyOtp(payload);
    const profile = await authService.getCurrentUser();
    setUser(profile);
    authService.getPreferences().catch(() => null);
  }, []);

  const register = useCallback(async (payload: RegisterRequest) => {
    setAuthError(null);
    sessionStorage.removeItem('setlit_demo_session');
    sessionStorage.removeItem('spliz_demo_session');
    localStorage.removeItem('setlit_demo_session');
    localStorage.removeItem('spliz_demo_session');
    setIsDemoMode(false);
    await authService.register(payload);
    const profile = await authService.getCurrentUser();
    setUser(profile);
    authService.getPreferences().catch(() => null);
  }, []);

  const logout = useCallback(async () => {
    sessionStorage.removeItem('setlit_demo_session');
    sessionStorage.removeItem('spliz_demo_session');
    sessionStorage.removeItem('setlit_demo_store_v1');
    localStorage.removeItem('setlit_demo_session');
    localStorage.removeItem('spliz_demo_session');
    setIsDemoMode(false);
    setAuthError(null);
    setUser(null);
    await authService.logout();
  }, []);

  const enableDemoMode = useCallback(() => {
    sessionStorage.setItem('setlit_demo_session', 'true');
    setIsDemoMode(true);
    setAuthError(null);
    setUser(DEMO_USER);
  }, []);

  const disableDemoMode = useCallback(() => {
    sessionStorage.removeItem('setlit_demo_session');
    sessionStorage.removeItem('spliz_demo_session');
    sessionStorage.removeItem('setlit_demo_store_v1');
    localStorage.removeItem('setlit_demo_session');
    localStorage.removeItem('spliz_demo_session');
    setIsDemoMode(false);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        isAuthenticated: !!user,
        isDemoMode,
        login,
        verifyOtpLogin,
        register,
        logout,
        enableDemoMode,
        disableDemoMode,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
