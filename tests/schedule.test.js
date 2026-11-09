import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeWeek, weekPayload, weekSlots } from '../src/utils/schedule.js';
import { persianDate } from '../src/utils/errors.js';
const empty = () => Array.from({ length: 28 }, (_, index) => ({ weekday: Math.floor(index / 4), period: index % 4 + 1, subject: null, subject_name: null }));
test('week writes contain exactly 28 unique positions and the current version', () => {
  const slots = empty().reverse();
  const payload = weekPayload({ version: 5 }, slots);
  assert.equal(payload.version, 5);
  assert.equal(payload.slots.length, 28);
  assert.deepEqual(payload.slots[0], { weekday: 0, period: 1, subject: null });
  assert.deepEqual(payload.slots[27], { weekday: 6, period: 4, subject: null });
  assert.throws(() => weekSlots(slots.slice(1)));
  assert.throws(() => weekSlots([...slots.slice(1), slots[1]]));
  assert.throws(() => weekPayload({ version: undefined }, slots));
});
test('conflicts preserve independent remote edits and require decisions for colliding edits', () => {
  const base = empty();
  const local = empty(); local[0].subject = 1; local[1].subject = 2;
  const remote = empty(); remote[0].subject = 3; remote[2].subject = 4;
  const merged = mergeWeek(base, local, remote);
  assert.deepEqual(merged.slots.slice(0, 3).map((slot) => slot.subject), [1, 2, 4]);
  assert.equal(merged.conflicts.length, 1);
  assert.equal(merged.conflicts[0].key, '0:1');
  assert.equal(merged.conflicts[0].theirs.subject, 3);
  remote[0].subject = 1;
  assert.equal(mergeWeek(base, local, remote).conflicts.length, 0);
});
test('Gregorian date-only values display in Persian without timezone shifts', () => {
  assert.equal(persianDate('2026-03-21', 'Pacific/Honolulu'), persianDate('2026-03-21', 'Pacific/Kiritimati'));
  assert.match(persianDate('2026-03-21'), /۱۴۰۵/);
});
