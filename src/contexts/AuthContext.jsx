import { createContext, useState, useEffect, useCallback } from 'react';
import { backendApi } from '../services/backendApi';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem('access_token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchProfile = async () => {
    try {
      const data = await backendApi.profile.me();
      setUser(data);
      return data;
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      setToken(null);
      localStorage.removeItem('access_token');
      setUser(null);
      return null;
    }
  };

  useEffect(() => {
    if (token) {
      localStorage.setItem('access_token', token);
      if (!user) {
        fetchProfile();
      }
    } else {
      localStorage.removeItem('access_token');
      setUser(null);
    }
  }, [token]);

  const login = async (username, password) => {
    setLoading(true);
    try {
      const data = await backendApi.auth.token({ username, password });
      if (data.access) {
        localStorage.setItem('access_token', data.access);
        setToken(data.access);
        localStorage.setItem('username', username);
        const profile = await fetchProfile();
        return { success: true, user: profile };
      }
      return { success: false, error: 'نام کاربری یا رمز اشتباه' };
    } catch (err) { return { success: false, error: err.message }; }
    finally { setLoading(false); }
  };

  const completeGoogleLogin = useCallback(async (payload) => {
    setLoading(true);
    try {
      const data = await backendApi.auth.google(payload);
      if (data.access) {
        localStorage.setItem('access_token', data.access);
        setToken(data.access);
        const profile = await fetchProfile();
        return { success: true, user: profile };
      }
      return { success: false, error: 'خطا در ورود با گوگل' };
    } catch (err) { return { success: false, error: err.message }; }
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
