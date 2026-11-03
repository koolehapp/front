import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || `${window.location.origin}/api`;
const API_DELAY_MS = Math.max(0, Number(import.meta.env.VITE_API_DELAY_MS || 0));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 10000,
});

let refreshPromise = null;

const refreshAccessToken = () => {
  const refresh = localStorage.getItem('refresh_token');
  if (!refresh) return Promise.reject(new Error('No refresh token'));
  if (!refreshPromise) {
    refreshPromise = axiosInstance.post('/auth-token/refresh/', { refresh }, {
      _skipAuthRefresh: true,
    }).then(({ data }) => {
      if (!data?.access) throw new Error('Refresh response did not include an access token');
      localStorage.setItem('access_token', data.access);
      if (data.refresh) localStorage.setItem('refresh_token', data.refresh);
      return data.access;
    }).finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
};

axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosInstance.interceptors.response.use(
  response => response,
  async error => {
    const request = error.config;
    if (error.response?.status !== 401 || !request || request._skipAuthRefresh || request._retried || request.url?.includes('/auth-token/')) {
      return Promise.reject(error);
    }
    request._retried = true;
    try {
      const access = await refreshAccessToken();
      request.headers.Authorization = `Bearer ${access}`;
      return axiosInstance(request);
    } catch (refreshError) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('username');
      window.dispatchEvent(new Event('auth:expired'));
      if (window.location.pathname !== '/login') window.location.href = '/login';
      return Promise.reject(refreshError);
    }
  }
);

export const api = async (endpoint, method = 'GET', data = null, config = {}) => {
  try {
    const response = await axiosInstance({ url: endpoint, method, data, ...config });
    if (API_DELAY_MS > 0) {
      await sleep(API_DELAY_MS);
    }
    return response.data;
  } catch (error) {
    if (API_DELAY_MS > 0) {
      await sleep(API_DELAY_MS);
    }
    let body = error.response?.data;
    if (body instanceof Blob && body.type.includes('json')) {
      try { body = JSON.parse(await body.text()); } catch { /* Keep fallback message. */ }
    }
    const flatten = (value) => Array.isArray(value)
      ? value.map(flatten).join('، ')
      : value && typeof value === 'object'
        ? Object.entries(value).map(([key, detail]) => `${key}: ${flatten(detail)}`).join('؛ ')
        : String(value ?? '');
    const message = body?.detail || body?.message ||
      (body && !(body instanceof Blob) && typeof body === 'object' ? flatten(body) : '') ||
      error.message || 'خطای سرور';
    const apiError = new Error(message);
    apiError.details = body;
    apiError.status = error.response?.status;
    throw apiError;
  }
};
