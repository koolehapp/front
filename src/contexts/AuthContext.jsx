import { createContext, useState, useEffect, useCallback } from 'react';
import { backendApi } from '../services/backendApi';

export const AuthContext = createContext();

const getLoginErrorMessage = (error) => {
  const message = error?.message || '';
  if (/unable to log in with provided credentials|non_field_errors/i.test(message)) {
    return 'نام کاربری یا رمز عبور اشتباه است.';
  }
  return message || 'ورود انجام نشد. دوباره تلاش کنید.';
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem('access_token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('access_token')));

  const fetchProfile = async () => {
    try {
      const data = await backendApi.profile.me();
      setUser(data);
      return data;
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      return null;
    }
  };

  useEffect(() => {
    if (token) {
      localStorage.setItem('access_token', token);
      if (!user) {
        fetchProfile().finally(() => setLoading(false));
      }
    } else {
      localStorage.removeItem('access_token');
      setUser(null);
    }
  }, [token]);

  useEffect(() => {
    const handleExpired = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, []);

  const login = async (username, password) => {
    setLoading(true);
    try {
      const data = await backendApi.auth.token({ username, password });
      if (data.access) {
        localStorage.setItem('access_token', data.access);
        if (data.refresh) localStorage.setItem('refresh_token', data.refresh);
        setToken(data.access);
        localStorage.setItem('username', username);
        const profile = await fetchProfile();
        return { success: true, user: profile };
      }
      return { success: false, error: 'نام کاربری یا رمز اشتباه' };
    } catch (err) { return { success: false, error: getLoginErrorMessage(err) }; }
    finally { setLoading(false); }
  };

  const completeGoogleLogin = useCallback(async (payload) => {
    setLoading(true);
    try {
      const data = await backendApi.auth.google(payload);
      if (data.access) {
        localStorage.setItem('access_token', data.access);
        if (data.refresh) localStorage.setItem('refresh_token', data.refresh);
        setToken(data.access);
        const profile = await fetchProfile();
        return { success: true, user: profile };
      }
      return { success: false, error: 'خطا در ورود با گوگل' };
    } catch (err) { return { success: false, error: getLoginErrorMessage(err) }; }
    finally { setLoading(false); }
  }, []);

  const loginWithGoogle = useCallback(
    (credential) => completeGoogleLogin({ credential }),
    [completeGoogleLogin],
  );
  const loginWithGoogleCode = useCallback(
    (code) => completeGoogleLogin({ code }),
    [completeGoogleLogin],
  );

  const logout = () => {
    setToken(null);
    localStorage.removeItem('username');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    setUser(null);
  };
  const updateUser = (newData) => setUser(prev => ({ ...prev, ...newData }));

  return (
    <AuthContext.Provider value={{
      token,
      user,
      loading,
      login,
      loginWithGoogle,
      loginWithGoogleCode,
      logout,
      updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
