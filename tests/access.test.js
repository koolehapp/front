import test from 'node:test';
import assert from 'node:assert/strict';
import { canDeleteGroup, canEditGroup, canManageAssignment, isDeckOwner } from '../src/utils/access.js';

test('only the creator can manage a deck, including while the profile is loading', () => {
  const deck = { creator: 'author', is_public: true, is_following: true };
  assert.equal(isDeckOwner(deck, { username: 'author' }), true);
  assert.equal(isDeckOwner(deck, { username: 'follower' }), false);
  assert.equal(isDeckOwner(deck, null), false);
  assert.equal(isDeckOwner({}, {}), false);
});

test('group admins edit; only owners delete', () => {
  for (const [role, edit, remove] of [['owner', true, true], ['admin', true, false], ['member', false, false], [null, false, false]]) {
    assert.equal(canEditGroup({ current_role: role }), edit);
    assert.equal(canDeleteGroup({ current_role: role }), remove);
  }
});

test('assignment author loses write access after approval; managers retain access', () => {
  for (const approved of [false, true]) {
    const task = { created_by: 'author', is_approved: approved, can_approve: false };
    assert.equal(canManageAssignment(task, { username: 'author' }), !approved);
    assert.equal(canManageAssignment(task, { username: 'other' }), false);
    assert.equal(canManageAssignment(task, null), false);
    assert.equal(canManageAssignment({ ...task, can_approve: true }, { username: 'manager' }), true);
  }
});
