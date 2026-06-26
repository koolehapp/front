import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || `${window.location.origin}/api`;
const API_DELAY_MS = Math.max(0, Number(import.meta.env.VITE_API_DELAY_MS || 0));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const axiosInstance = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
});

axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosInstance.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      // فقط لاگ اوت می‌کنیم بدون درخواست اضافی
      localStorage.removeItem('access_token');
      // اگر در صفحه اصلی نیستیم، رفرش می‌کنیم
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const api = async (endpoint, method = 'GET', data = null) => {
  try {
    const response = await axiosInstance({ url: endpoint, method, data });
    if (API_DELAY_MS > 0) {
      await sleep(API_DELAY_MS);
    }
    return response.data;
  } catch (error) {
    if (API_DELAY_MS > 0) {
      await sleep(API_DELAY_MS);
    }
    const message = error.response?.data?.detail || 
                   error.response?.data?.message || 
                   error.message || 
                   'خطای سرور';
    throw new Error(message);
  }
};
