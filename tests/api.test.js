import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import axios, { AxiosError } from 'axios';

test('API requests match backend write contracts and preserve validation errors', async () => {
  // Load the browser service under Node with only its Vite environment replaced.
  const apiSource = (await readFile(new URL('../src/services/api.js', import.meta.url), 'utf8'))
    .replaceAll('import.meta.env', '({})')
    .replace("from 'axios'", `from '${import.meta.resolve('axios')}'`);
  const apiUrl = `data:text/javascript;base64,${Buffer.from(apiSource).toString('base64')}`;
  const backendSource = (await readFile(new URL('../src/services/backendApi.js', import.meta.url), 'utf8'))
    .replace("from './api'", `from '${apiUrl}'`)
    .replace("from '../utils/pagination'", `from '${new URL('../src/utils/pagination.js', import.meta.url).href}'`);
  const originalAdapter = axios.defaults.adapter;
  const originalWindow = global.window;
  const originalStorage = global.localStorage;
  global.window = { location: { origin: 'http://localhost', pathname: '/' } };
  global.localStorage = { getItem: () => null };
  const requests = [];
  let failure = null;
  axios.defaults.adapter = async (config) => {
    requests.push(config);
    if (failure) throw new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, { data: failure, status: 400, headers: {}, config });
    return { data: { code: 'ABC1234' }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    const { backendApi } = await import(`data:text/javascript;base64,${Buffer.from(backendSource).toString('base64')}`);
    await backendApi.decks.create({ title: 'دسته', description: '', is_public: true, category_ids: [1] });
    assert.equal(requests.at(-1).url, '/decks/');
    assert.deepEqual(JSON.parse(requests.at(-1).data), { title: 'دسته', description: '', is_public: true, category_ids: [1] });
    await backendApi.flashcards.partialUpdate(12, { front: 'پرسش', back: 'پاسخ' });
    assert.equal(requests.at(-1).method, 'patch');
    assert.equal(requests.at(-1).url, '/flashcards/12/');
    assert.equal(Object.hasOwn(JSON.parse(requests.at(-1).data), 'deck'), false);
    const batch = { deck: 'ABC-DEF', cards: [{ front: 'پرسش', back: 'پاسخ' }] };
    await backendApi.flashcards.bulkAdd(batch);
    assert.equal(requests.at(-1).method, 'post');
    assert.equal(requests.at(-1).url, '/flashcards/bulk_add/');
    assert.deepEqual(JSON.parse(requests.at(-1).data), batch);
    failure = { cards: [{}, { front: ['این سمت کارت را کامل کنید.'] }] };
    await assert.rejects(() => backendApi.flashcards.bulkAdd(batch), (error) => error.status === 400 && error.details === failure && error.message.includes('این سمت کارت را کامل کنید.'));
    failure = null;
    await backendApi.assignments.partialUpdate(4, { title: 'تکلیف', ends_at: null });
    assert.equal(requests.at(-1).url, '/assignments/4/');
    assert.equal(Object.hasOwn(JSON.parse(requests.at(-1).data), 'is_approved'), false);
    await backendApi.resources.list({ resource_type: 'image', visibility: 'group', group: 3, owned: 'true' });
    const params = new URLSearchParams(requests.at(-1).url.split('?')[1]);
    assert.equal(params.get('owned'), 'true');
    assert.equal(params.get('resource_type'), 'image');
    await backendApi.resources.download(8, true);
    assert.equal(requests.at(-1).url, '/resources/8/download/?preview=true');
    assert.equal(requests.at(-1).responseType, 'blob');
    await backendApi.auth.register({ email: 'student@example.test', password: 'fake-password' });
    assert.equal(requests.at(-1).url, '/auth/registration/');
    assert.deepEqual(JSON.parse(requests.at(-1).data), { email: 'student@example.test', password: 'fake-password' });
    await backendApi.auth.token({ email: 'student@example.test', password: 'fake-password' });
    assert.equal(requests.at(-1).url, '/auth/login/');
    await backendApi.auth.verifyEmail('email-key');
    assert.deepEqual(JSON.parse(requests.at(-1).data), { key: 'email-key' });
    await backendApi.inviteLinks.accept('a'.repeat(43));
    assert.equal(requests.at(-1).url, `/invite-links/${'a'.repeat(43)}/accept/`);
    await backendApi.groups.createInviteLink(3, { expires_in_days: 7, max_uses: null });
    assert.equal(requests.at(-1).url, '/groups/3/invite-links/');
    await backendApi.groups.revokeInviteLink(3, 8);
    assert.equal(requests.at(-1).url, '/groups/3/invite-links/8/revoke/');
    await backendApi.decks.list({ group: 3, page: 2, page_size: 999, publication_status: 'pending' });
    const listParams = new URLSearchParams(requests.at(-1).url.split('?')[1]);
    assert.equal(listParams.get('page_size'), '100');
    assert.equal(listParams.get('page'), '2');
    assert.equal(listParams.get('group'), '3');
    for (const resource of ['decks', 'assignments']) {
      await backendApi[resource].submit('123');
      assert.equal(requests.at(-1).url, `/${resource}/123/submit/`);
      assert.deepEqual(JSON.parse(requests.at(-1).data), {});
      await backendApi[resource].publish('123');
      assert.equal(requests.at(-1).url, `/${resource}/123/publish/`);
      await backendApi[resource].reject('123', 'دلیل رد');
      assert.equal(requests.at(-1).url, `/${resource}/123/reject/`);
      assert.deepEqual(JSON.parse(requests.at(-1).data), { reason: 'دلیل رد' });
    }
    await backendApi.study.enrollment('ABC', true);
    assert.equal(requests.at(-1).url, '/study/ABC/enrollment/');
    assert.deepEqual(JSON.parse(requests.at(-1).data), { is_active: true });
    failure = { code: 'revoked_invitation', detail: 'دعوت باطل شده' };
    await assert.rejects(() => backendApi.inviteLinks.accept('a'.repeat(43)), (error) => error.code === 'revoked_invitation' && error.status === 400);
    failure = { title: ['این عنوان معتبر نیست.'], category_ids: ['دسته‌بندی نامعتبر است.'] };
    await assert.rejects(() => backendApi.decks.create({ title: '' }), (error) => error.message.includes('این عنوان معتبر نیست.') && error.message.includes('دسته‌بندی نامعتبر است.'));
    failure = new Blob([JSON.stringify({ detail: 'تصویر در دسترس نیست' })], { type: 'application/json' });
    await assert.rejects(() => backendApi.resources.download(8, true), /تصویر در دسترس نیست/);
  } finally {
    axios.defaults.adapter = originalAdapter;
    global.window = originalWindow;
    global.localStorage = originalStorage;

  }
});
