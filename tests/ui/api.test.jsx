import { afterEach, expect, it, vi } from 'vitest';
import axios, { AxiosError } from 'axios';
import { backendApi } from '../../src/services/backendApi';
const previous = axios.defaults.adapter;
// Each api instance uses axios.defaults.adapter at creation, so install a routed
// adapter on the actual service instance through the exported test-free request config.
import { api } from '../../src/services/api';
afterEach(() => { axios.defaults.adapter = previous; });
const response = (config, data) => ({ data, status: 200, statusText: 'OK', headers: {}, config });
it('rejects responses from an earlier account before callers can cache them', async () => {
  localStorage.setItem('kooleh:session', 'first');
  localStorage.setItem('access_token', 'first-access');
  let release;
  const request = api('/users/me/', 'GET', null, { adapter: (config) => new Promise((resolve) => { release = () => resolve(response(config, { username: 'first' })); }) });
  await vi.waitFor(() => expect(release).toBeTypeOf('function'));
  localStorage.setItem('kooleh:session', 'second'); localStorage.setItem('access_token', 'second-access');
  release();
  await expect(request).rejects.toMatchObject({ code: 'session_changed' });
});
it('preserves structured machine errors and field validation', async () => {
  const body = { code: 'revoked_invitation', detail: 'revoked', title: ['invalid'] };
  await expect(api('/assignments/', 'POST', {}, { adapter: async (config) => { throw new AxiosError('bad', 'ERR_BAD_REQUEST', config, null, { status: 400, data: body }); } })).rejects.toMatchObject({ code: 'revoked_invitation', status: 400, details: body });
});
it('refuses arbitrary request origins before transmitting authorization', async () => {
  await expect(api('https://untrusted.example/steal')).rejects.toThrow('مقصد درخواست معتبر نیست');
});
it('uses anonymous requests for public invite preview and registration', async () => {
  localStorage.setItem('access_token', 'private-token');
  const adapter = async (config) => {
    expect(config.headers.Authorization).toBeUndefined();
    return response(config, {});
  };
  await api(`/invite-links/${'a'.repeat(43)}/`, 'GET', null, { adapter });
  await api('/auth/registration/', 'POST', { email: 'test@example.test', password: 'fake-password' }, { adapter });
  expect(backendApi.auth.register).toBeTypeOf('function');
});
