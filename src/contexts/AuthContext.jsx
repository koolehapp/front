import { createContext, useState, useEffect } from 'react';
import { backendApi } from '../services/backendApi';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem('access_token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token) {
      localStorage.setItem('access_token', token);
      const savedUsername = localStorage.getItem('username');
      setUser({ username: savedUsername || 'کاربر', email: '' });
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
        setToken(data.access);
        localStorage.setItem('username', username);
        return { success: true };
      }
      return { success: false, error: 'نام کاربری یا رمز اشتباه' };
    } catch (err) { return { success: false, error: err.message }; }
    finally { setLoading(false); }
  };

  const loginWithGoogle = async (code) => {
    setLoading(true);
    try {
      const data = await backendApi.auth.google({ code, redirect_uri: `${window.location.origin}/login/` });
      if (data.access) { setToken(data.access); return { success: true }; }
      return { success: false, error: 'خطا در ورود با گوگل' };
    } catch (err) { return { success: false, error: err.message }; }
    finally { setLoading(false); }
  };

  const logout = () => { setToken(null); localStorage.removeItem('username'); };
  const updateUser = (newData) => setUser(prev => ({ ...prev, ...newData }));

  return (
    <AuthContext.Provider value={{ token, user, loading, login, loginWithGoogle, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};
