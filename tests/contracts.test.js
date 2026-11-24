import test from 'node:test';
import assert from 'node:assert/strict';
import { safeInviteDestination, rememberInvite, loginDestination, clearInvite } from '../src/utils/destination.js';
import { allPages, pageQuery } from '../src/utils/pagination.js';
import { canEditContent, canModerate, canManageAssignment } from '../src/utils/access.js';
import { persianDate, errorMessage } from '../src/utils/errors.js';
import { setDashboardCache, getDashboardCache, upsertDeckInDashboardCache } from '../src/state/dashboardCache.js';

test('invitation return accepts only an internal token path and survives auth steps', () => {
  const previous = global.localStorage;
  const storage = new Map();
  global.localStorage = { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) };
  try {
    const path = `/invite/${'a'.repeat(43)}`;
    for (const invalid of ['https://evil.test', '//evil.test', '/\\evil.test', '/invite/x', path + '?next=//evil.test', '/invite/' + '%61'.repeat(43), '/profile', null]) assert.equal(safeInviteDestination(invalid), null);
    assert.equal(rememberInvite(path), path);
    rememberInvite('https://evil.test');
    assert.equal(loginDestination(), path);
    clearInvite(); assert.equal(loginDestination(), '/');
    setDashboardCache({ decks: [{ code: 'private' }] });
    storage.set('kooleh:session', 'another-account');
    upsertDeckInDashboardCache({ code: 'stale-write' });
    assert.equal(getDashboardCache(), null);
  } finally { global.localStorage = previous; }
});
test('pagination preserves filters, caps size and never follows supplied destinations', async () => {
  assert.deepEqual(pageQuery({ page: -1, page_size: 999, group: 3 }), { page: 1, page_size: 100, group: 3 });
  const calls = [];
  const values = await allPages(async (query) => { calls.push(query); return query.page === '2' ? { results: [2], next: null } : { results: [1], next: 'https://evil.test/steal/?page=2' }; }, { group: 3 });
  assert.deepEqual(values, [1, 2]); assert.equal(calls[1].group, 3);
  await assert.rejects(allPages(async () => ({ results: [], next: '?page=1' })), /کامل نشد/);
});
test('publication rights require matching member role; pending authors cannot edit', () => {
  const content = { creator: 'author', created_by: 'author', group: 1, visibility: 'class' };
  const manager = { id: 1, is_member: true, current_role: 'admin' };
  for (const status of ['draft', 'pending', 'published', 'rejected']) {
    const value = { ...content, publication_status: status };
    assert.equal(canEditContent(value, { username: 'author' }), ['draft', 'rejected'].includes(status));
    assert.equal(canManageAssignment(value, { username: 'author' }), ['draft', 'rejected'].includes(status));
    assert.equal(canEditContent(value, { username: 'manager' }, manager), status === 'published');
    assert.equal(canModerate(value, { ...manager, id: 2 }), false);
    assert.equal(canModerate(value, { ...manager, is_member: false }), false);
    assert.equal(canEditContent(value, { username: 'other' }, { ...manager, current_role: 'member' }), false);
  }
});
test('Gregorian date-only values remain the same day; errors use machine codes', () => {
  assert.equal(persianDate('2026-11-07', 'Pacific/Honolulu'), persianDate('2026-11-07', 'Asia/Tehran'));
  assert.match(persianDate('2026-11-07'), /۱۴۰۵/);
  assert.match(errorMessage({ code: 'exhausted_invitation', message: 'raw' }), /ظرفیت/);
  assert.match(errorMessage({ status: 404 }), /دسترسی/);
});
