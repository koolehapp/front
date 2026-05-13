import { createContext, useState, useEffect } from 'react';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem('access_token'));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token) {
      localStorage.setItem('access_token', token);
    } else {
      localStorage.removeItem('access_token');
    }
  }, [token]);

  const login = async (username, password) => {
    setLoading(true);
    try {
      // درخواست به API لاگین
      const response = await fetch(`${import.meta.env.VITE_API_URL}auth/token/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();
      
      if (response.ok && data.access) {
        setToken(data.access);
        return { success: true };
      } else {
        return { success: false, error: 'نام کاربری یا رمز عبور اشتباه است' };
      }
    } catch (error) {
      return { success: false, error: 'خطا در ارتباط با سرور' };
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = async (code) => {
    setLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}auth/google/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          code, 
          redirect_uri: `${window.location.origin}/login/`
        })
      });

      const data = await response.json();
      
      if (response.ok && data.access) {
        setToken(data.access);
        return { success: true };
      } else {
        return { success: false, error: 'خطا در ورود با گوگل' };
      }
    } catch (error) {
      return { success: false, error: 'خطا در ارتباط با سرور' };
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setToken(null);
  };

  return (
    <AuthContext.Provider value={{ 
      token, 
      loading,
      login, 
      loginWithGoogle,
      logout 
    }}>
      {children}
    </AuthContext.Provider>
  );
};