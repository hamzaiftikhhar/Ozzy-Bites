'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, AUTH_EXPIRED_EVENT, authApi, customerApi, type ApiCustomer } from '@/lib/api';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

type AuthContextValue = {
  status: AuthStatus;
  customer: ApiCustomer | null;
  requestOtp: (phone: string) => ReturnType<typeof authApi.requestOtp>;
  verifyOtp: (phone: string, otp: string) => Promise<ApiCustomer>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  updateProfile: (body: { name?: string; email?: string | null }) => Promise<ApiCustomer>;
  /** Called after an account deletion or a 401 to drop local login state. */
  clear: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Login state is restored from the HttpOnly session cookie via GET /api/auth/me.
 * Nothing about the session is kept in localStorage.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [customer, setCustomer] = useState<ApiCustomer | null>(null);

  const clear = useCallback(() => {
    setCustomer(null);
    setStatus('anonymous');
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { customer: c } = await authApi.me();
      setCustomer(c);
      setStatus('authenticated');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) clear();
      else setStatus((s) => (s === 'loading' ? 'anonymous' : s));
    }
  }, [clear]);

  useEffect(() => {
    void refresh();
    // Remove PII the previous localStorage-only version kept on the device.
    try {
      localStorage.removeItem('ozzy-bites-customer');
      localStorage.removeItem('ozzy-bites-orders');
    } catch {
      /* ignore */
    }
  }, [refresh]);

  useEffect(() => {
    const onExpired = () => clear();
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [clear]);

  const requestOtp = useCallback((phone: string) => authApi.requestOtp(phone), []);

  const verifyOtp = useCallback(async (phone: string, otp: string) => {
    const { customer: c } = await authApi.verifyOtp(phone, otp);
    setCustomer(c);
    setStatus('authenticated');
    return c;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clear();
    }
  }, [clear]);

  const updateProfile = useCallback(async (body: { name?: string; email?: string | null }) => {
    const { customer: c } = await customerApi.updateProfile(body);
    setCustomer(c);
    return c;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, customer, requestOtp, verifyOtp, logout, refresh, updateProfile, clear }),
    [status, customer, requestOtp, verifyOtp, logout, refresh, updateProfile, clear],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
