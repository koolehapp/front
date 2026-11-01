import test from 'node:test';
import assert from 'node:assert/strict';
import { practiceCards, recordStudyAnswer } from '../src/utils/studySession.js';

test('practice includes owned and followed decks across pages, independently of search and due date', async () => {
  const queries = [];
  const requested = [];
  const api = { decks: {
    list: async (query) => {
      queries.push(query);
      return query.page === '2' ? { results: [{ code: 'followed', is_following: true }], next: null } : {
        results: [{ code: 'mine', creator: 'me' }, { code: 'public', creator: 'other', is_public: true }],
        next: 'https://example.test/api/decks/?page=2',
      };
    },
    retrieve: async (code) => {
      requested.push(code);
      return { cards: code === 'mine' ? [{ id: 1, due: false }, { id: 2 }] : [{ id: 2 }, { id: 3 }] };
    },
  } };
  const cards = await practiceCards(api, { username: 'me' });
  assert.deepEqual(queries, [{}, { page: '2' }]);
  assert.deepEqual(requested, ['mine', 'followed']);
  assert.deepEqual(cards.map((card) => card.id), [1, 2, 3]);
});

test('practice fails as a whole when a deck cannot be loaded', async () => {
  const api = { decks: {
    list: async () => [{ code: 'ok', creator: 'me' }, { code: 'broken', is_following: true }],
    retrieve: async (code) => { if (code === 'broken') throw new Error('offline'); return { cards: [{ id: 1 }] }; },
  } };
  await assert.rejects(practiceCards(api, { username: 'me' }), /offline/);
  api.decks.retrieve = async () => ({});
  await assert.rejects(practiceCards(api, { username: 'me' }), /کامل نشد/);
});

test('practice handles empty libraries, deck routes and repeating pagination', async () => {
  let reads = 0;
  const api = { decks: {
    list: async () => [{ code: 'one', creator: 'me' }, { code: 'two', creator: 'me' }],
    retrieve: async (code) => { reads++; assert.equal(code, 'two'); return { cards: [] }; },
  } };
  assert.deepEqual(await practiceCards(api, { username: 'me' }, 'two'), []);
  assert.equal(reads, 1);
  api.decks.list = async () => ({ results: [], next: '?page=2' });
  await assert.rejects(practiceCards(api, { username: 'me' }), /کامل نشد/);
  await assert.rejects(practiceCards(api, null), /دوباره/);
});

test('practice answers never send writes; scheduled answers preserve success and failure behavior', async () => {
  const calls = [];
  const api = { study: { review: async (...args) => calls.push(args) } };
  await recordStudyAnswer(api, 'practice', 12, true);
  await recordStudyAnswer(api, 'practice', 12, false);
  assert.deepEqual(calls, []);
  await recordStudyAnswer(api, 'due', 12, true);
  await recordStudyAnswer(api, 'due', 13, false);
  assert.deepEqual(calls, [[12, { success: true }], [13, { success: false }]]);
  api.study.review = async () => { throw new Error('offline'); };
  await assert.rejects(recordStudyAnswer(api, 'due', 14, true), /offline/);
});
