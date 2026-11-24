import test from 'node:test';
import assert from 'node:assert/strict';
import { practiceCards, dueCards, readingCards, reviewPayload, ratings } from '../src/utils/studySession.js';

const card = { card_id: 12, front: 'سؤال', turn_id: 'turn-id', content_version: 3, state_version: 2, back: '<script>text</script>' };

test('reading returns ordered full content only from the reading endpoint', async () => {
  const calls = [];
  const api = { decks: { reading: async (code) => { calls.push(code); return [{ id: 2, position: 2 }, { id: 1, position: 1, front: '<b>متن</b>', back: 'پاسخ' }]; } } };
  assert.deepEqual(await practiceCards(api, null, 'CLASS'), [{ id: 1, position: 1, front: '<b>متن</b>', back: 'پاسخ' }, { id: 2, position: 2 }]);
  assert.deepEqual(calls, ['CLASS']);
  assert.deepEqual(readingCards([]), []);
  assert.throws(() => readingCards({ results: [] }), /کامل نشد/);
});

test('due queue strips answer fields and rejects malformed cards', () => {
  assert.deepEqual(dueCards([{ ...card, deck_code: 'A' }]), [{ card_id: 12, front: 'سؤال', turn_id: 'turn-id', content_version: 3, state_version: 2, deck_code: 'A' }]);
  assert.throws(() => dueCards([{ ...card, state_version: undefined }]), /معتبر نیست/);
});

test('FSRS review payload uses the four ratings and stable retry event id', () => {
  const original = crypto.randomUUID;
  let sequence = 0;
  crypto.randomUUID = () => `event-${++sequence}`;
  try {
    assert.deepEqual(ratings.map(({ value }) => value), ['again', 'hard', 'good', 'easy']);
    const first = reviewPayload(card, 'good');
    const retry = { ...first };
    assert.deepEqual(retry, { turn_id: 'turn-id', event_id: 'event-1', rating: 'good', content_version: 3, state_version: 2 });
    assert.throws(() => reviewPayload(card, true), /ارزیابی معتبر/);
  } finally { crypto.randomUUID = original; }
});
