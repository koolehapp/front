import { Fragment, useState, useEffect, useCallback, useRef } from 'react';
import { AuthContext } from './auth-context';
import { backendApi } from '../services/backendApi';
import { setDashboardCache } from '../state/dashboardCache';
import { errorMessage } from '../utils/errors';

const initialSession = () => ({ token: localStorage.getItem('access_token'), user: null, error: '', epoch: 0 });
export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(initialSession);
  const [retry, setRetry] = useState(0);
  const attempt = useRef(0);
  const logout = useCallback(() => {
    attempt.current += 1;
    localStorage.setItem('kooleh:session', crypto.randomUUID());
    for (const key of ['username', 'access_token', 'refresh_token']) localStorage.removeItem(key);
    setDashboardCache(null);
    setSession((current) => ({ token: null, user: null, error: '', epoch: current.epoch + 1 }));
  }, []);

  useEffect(() => {
    if (!session.token || session.user) return;
    let active = true;
    backendApi.profile.me().then((user) => {
      if (active) setSession((current) => ({ ...current, user, error: '' }));
    }).catch((error) => {
      if (active) setSession((current) => ({ ...current, error: errorMessage(error) }));
    });
    return () => { active = false; };
  }, [session.token, session.user, retry]);

  useEffect(() => {
    const expired = () => logout();
    const synchronize = (event) => {
      if (event.key !== 'kooleh:session') return;
      attempt.current += 1;
      setDashboardCache(null);
      setSession((current) => ({ ...initialSession(), epoch: current.epoch + 1 }));
    };
    const permissionsChanged = () => { setDashboardCache(null); setSession((current) => ({ ...current, epoch: current.epoch + 1 })); };
    window.addEventListener('access:changed', permissionsChanged);
    window.addEventListener('auth:expired', expired);
    window.addEventListener('storage', synchronize);
    return () => { window.removeEventListener('access:changed', permissionsChanged); window.removeEventListener('auth:expired', expired); window.removeEventListener('storage', synchronize); };
  }, [logout]);

  const authenticate = useCallback(async (method, payload) => {
    const id = ++attempt.current;
    try {
      const data = await method(payload);
      if (id !== attempt.current) return { success: false, error: 'نشست تغییر کرده است.' };
      if (!data.access || !data.refresh) throw new Error('پاسخ ورود معتبر نیست.');
      localStorage.setItem('access_token', data.access);
      localStorage.setItem('refresh_token', data.refresh);
      localStorage.setItem('kooleh:session', crypto.randomUUID());
      setDashboardCache(null);
      setSession((current) => ({ token: data.access, user: null, error: '', epoch: current.epoch + 1 }));
      return { success: true, user: data.user };
    } catch (error) {
      return { success: false, error: errorMessage(error), code: error.code, details: error.details };
    }
  }, []);
  const login = useCallback((identity, password) => authenticate(backendApi.auth.token, {
    [identity.includes('@') ? 'email' : 'username']: identity.trim(), password,
  }), [authenticate]);
  const loginWithGoogle = useCallback((credential) => authenticate(backendApi.auth.google, { credential }), [authenticate]);
  const loginWithGoogleCode = useCallback((code) => authenticate(backendApi.auth.google, { code }), [authenticate]);
  const updateUser = (data) => setSession((current) => ({ ...current, user: { ...current.user, ...data } }));
  const retryProfile = () => { setSession((current) => ({ ...current, error: '' })); setRetry((value) => value + 1); };
  return <AuthContext.Provider value={{ ...session, loading: Boolean(session.token && !session.user && !session.error), login, loginWithGoogle, loginWithGoogleCode, logout, updateUser, retryProfile }}>
    <Fragment key={session.epoch}>{children}</Fragment>
  </AuthContext.Provider>;
};
