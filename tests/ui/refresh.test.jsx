import { expect, it, vi } from 'vitest';

it('shares a single refresh across concurrent 401 responses and retries both with fresh JWT', async () => {
  vi.resetModules();
  const { default: axios, AxiosError } = await import('axios');
  const original = axios.defaults.adapter;
  const requests = [];
  localStorage.setItem('access_token', 'old'); localStorage.setItem('refresh_token', 'refresh-old'); localStorage.setItem('kooleh:session', 'one-account');
  axios.defaults.adapter = async (config) => {
    requests.push(config);
    if (config.url === '/auth/token/refresh/') {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { data: { access: 'fresh', refresh: 'refresh-new' }, status: 200, config, headers: {} };
    }
    if (config.headers.Authorization === 'Bearer old') throw new AxiosError('expired', 'ERR_BAD_REQUEST', config, null, { status: 401, data: { detail: 'expired' } });
    return { data: { username: 'student' }, status: 200, config, headers: {} };
  };
  try {
    const { api } = await import('../../src/services/api');
    const values = await Promise.all([api('/users/me/'), api('/home/')]);
    expect(values).toHaveLength(2);
    expect(requests.filter((request) => request.url === '/auth/token/refresh/')).toHaveLength(1);
    expect(requests.slice(-2).every((request) => request.headers.Authorization === 'Bearer fresh')).toBe(true);
    expect(localStorage.getItem('refresh_token')).toBe('refresh-new');
  } finally { axios.defaults.adapter = original; }
});
it('does not overwrite or expire a newer account when an old refresh arrives late', async () => {
  vi.resetModules();
  const { default: axios, AxiosError } = await import('axios');
  const original = axios.defaults.adapter;
  let release;
  localStorage.setItem('access_token', 'old'); localStorage.setItem('refresh_token', 'refresh-old'); localStorage.setItem('kooleh:session', 'first');
  axios.defaults.adapter = async (config) => {
    if (config.url === '/auth/token/refresh/') return new Promise((resolve) => { release = () => resolve({ data: { access: 'stale', refresh: 'stale-refresh' }, status: 200, config, headers: {} }); });
    throw new AxiosError('expired', 'ERR_BAD_REQUEST', config, null, { status: 401, data: {} });
  };
  try {
    const { api } = await import('../../src/services/api');
    const request = api('/users/me/');
    const rejected = expect(request).rejects.toThrow('نشست تغییر کرده');
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    localStorage.setItem('kooleh:session', 'second'); localStorage.setItem('access_token', 'second-access'); localStorage.setItem('refresh_token', 'second-refresh');
    release(); await rejected;
    expect(localStorage.getItem('access_token')).toBe('second-access');
    expect(localStorage.getItem('refresh_token')).toBe('second-refresh');
  } finally { axios.defaults.adapter = original; }
});
