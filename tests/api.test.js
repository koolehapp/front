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
    .replace("from './api'", `from '${apiUrl}'`);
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
