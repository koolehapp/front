import test from 'node:test';
import assert from 'node:assert/strict';
import { appendPastedCards, getPastedCards, inspectBulkCards, parseBulkCards } from '../src/utils/bulkCards.js';

test('JSON list and wrapped payload import only card text, including multiline Persian', () => {
  const cards = [{ front: ' پرسش ', back: 'پاسخ\nچندخطی', id: 12, deck: 'OTHER' }];
  const expected = [{ front: 'پرسش', back: 'پاسخ\nچندخطی' }];
  assert.deepEqual(parseBulkCards(JSON.stringify(cards)), expected);
  assert.deepEqual(parseBulkCards(JSON.stringify({ deck: 'OTHER', cards })), expected);
  assert.deepEqual(parseBulkCards('```json\n' + JSON.stringify(cards) + '\n```'), expected);
  for (const data of ['{}', '[null]', '[{"front":3,"back":"b"}]', '[{"front":"a"}]', 'null', 'no-json', 'a\tb', 'a,b']) assert.throws(() => parseBulkCards(data));
});

test('paste intercepts card arrays only; ordinary text and unrelated JSON remain ordinary paste', () => {
  for (const text of ['hello', '[1,2]', '{"a":1}', '[{"front":"text"}]', '[invalid', 'a\tb']) assert.equal(getPastedCards(text), null);
  assert.deepEqual(getPastedCards('[{"front":"a","back":"b"}]'), [{ front: 'a', back: 'b' }]);
  assert.throws(() => getPastedCards('[{"front":4,"back":"b"}]'));
  assert.throws(() => getPastedCards('[]'));
});

test('1–500 cards accepted; empty and oversized imports fail without truncation', () => {
  const cards = Array.from({ length: 500 }, (_, index) => ({ front: String(index), back: 'answer' }));
  assert.equal(parseBulkCards(JSON.stringify(cards)).length, 500);
  cards.push({ front: '501', back: 'answer' });
  assert.throws(() => parseBulkCards(JSON.stringify(cards)), /۵۰۰/);
  assert.throws(() => parseBulkCards('[]'));
});

test('paste appends without overwriting either side and removes only completely blank rows', () => {
  const partial = { id: '1', front: '', back: 'keep this answer' };
  const complete = { id: '2', front: 'a', back: 'b' };
  const incoming = [{ front: 'new', back: 'answer' }];
  const current = [partial, { id: 'blank', front: ' ', back: '' }, complete];
  assert.deepEqual(appendPastedCards(current, incoming), [partial, complete, ...incoming]);
  assert.equal(current.length, 3);
  assert.throws(() => appendPastedCards(Array(500).fill(complete), incoming), /ظرفیت/);
  assert.deepEqual(appendPastedCards([{ front: '', back: '' }], incoming), incoming);
});

test('review flags missing sides and duplicates without deleting user data', () => {
  assert.deepEqual(inspectBulkCards([
    { front: ' a ', back: 'b' }, { front: 'a', back: 'b' },
    { front: 'a', back: 'different' }, { front: ' ', back: 'b' },
    { front: 'c', back: '\n' },
  ], [{ front: 'a', back: 'b' }]), [
    { front: false, back: false, duplicate: true },
    { front: false, back: false, duplicate: true },
    { front: false, back: false, duplicate: false },
    { front: true, back: false, duplicate: false },
    { front: false, back: true, duplicate: false },
  ]);
});
