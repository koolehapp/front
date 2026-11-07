import axios from 'axios';

const API_URL = new URL(import.meta.env.VITE_API_URL || '/api', window.location.origin).href.replace(/\/$/, '');
const API_DELAY_MS = Math.max(0, Number(import.meta.env.VITE_API_DELAY_MS || 0));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 10000,
});

let refreshPromise = null;
let refreshSession = null;

const refreshAccessToken = () => {
  const refresh = localStorage.getItem('refresh_token');
  if (!refresh) return Promise.reject(new Error('No refresh token'));
  const sessionId = localStorage.getItem('kooleh:session');
  if (!refreshPromise || refreshSession !== sessionId) {
    refreshSession = sessionId;
    const pending = axiosInstance.post('/auth/token/refresh/', { refresh }, {
      _skipAuthRefresh: true,
    }).then(({ data }) => {
      if (localStorage.getItem('refresh_token') !== refresh || localStorage.getItem('kooleh:session') !== sessionId) throw new Error('نشست تغییر کرده است.');
      if (!data?.access) throw new Error('Refresh response did not include an access token');
      localStorage.setItem('access_token', data.access);
      if (data.refresh) localStorage.setItem('refresh_token', data.refresh);
      return data.access;
    }).finally(() => { if (refreshPromise === pending) { refreshPromise = null; refreshSession = null; } });
    refreshPromise = pending;
  }
  return refreshPromise;
};

axiosInstance.interceptors.request.use((config) => {
  const url = new URL(config.url, `${API_URL.replace(/\/$/, '')}/`);
  if (url.origin !== new URL(API_URL, window.location.origin).origin) throw new Error('مقصد درخواست معتبر نیست.');
  const token = localStorage.getItem('access_token');
  const anonymous = /\/auth\/(login|registration|google|token)\//.test(config.url) || (config.method === 'get' && /^\/invite-links\/[^/]+\/$/.test(config.url));
  config._sessionToken = token;
  config._sessionId = localStorage.getItem('kooleh:session');
  config._anonymous = anonymous;
  if (token && !anonymous) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const ensureCurrentSession = (response) => {
  if (!response.config._anonymous && response.config._sessionId !== localStorage.getItem('kooleh:session')) {
    const stale = new Error('نشست تغییر کرده است.');
    stale.code = 'session_changed';
    throw stale;
  }
  return response;
};

axiosInstance.interceptors.response.use(
  ensureCurrentSession,
  async error => {
    const request = error.config;
    if (error.response?.status !== 401 || !request || request._skipAuthRefresh || request._retried || request._anonymous || request.url?.includes('/auth-token/')) {
      return Promise.reject(error);
    }
    if (request._sessionId !== localStorage.getItem('kooleh:session')) return Promise.reject(error);
    if (request._sessionToken !== localStorage.getItem('access_token') && localStorage.getItem('access_token')) {
      request._retried = true;
      return axiosInstance(request);
    }
    request._retried = true;
    const previousRefresh = localStorage.getItem('refresh_token');
    try {
      const access = await refreshAccessToken();
      request.headers.Authorization = `Bearer ${access}`;
      return axiosInstance(request);
    } catch (refreshError) {
      if (localStorage.getItem('refresh_token') !== previousRefresh || request._sessionId !== localStorage.getItem('kooleh:session')) return Promise.reject(refreshError);
      if (['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(refreshError.code) || refreshError.response?.status >= 500 || refreshError.response?.status === 429) return Promise.reject(refreshError);
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('username');
      window.dispatchEvent(new Event('auth:expired'));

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
    return ensureCurrentSession(response).data;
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
    if ([403, 404].includes(error.response?.status) && method.toUpperCase() !== 'GET' && !body?.code) window.dispatchEvent(new Event('access:changed'));
    const apiError = new Error(message);
    apiError.details = body;
    apiError.status = error.response?.status;
    apiError.code = body?.code || error.code;
    throw apiError;
  }
};
