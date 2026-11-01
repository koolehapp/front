import test from 'node:test';
import assert from 'node:assert/strict';
import { assignmentPayload, localDeadline } from '../src/utils/assignmentForm.js';

test('editing preserves the server deadline precision when the field was not changed', () => {
  const task = { ends_at: '2026-11-03T08:25:46.123Z' };
  const payload = assignmentPayload({ title: '  تکلیف  ', description: '', group: 99, ends_at: localDeadline(task.ends_at), is_approved: true }, task);
  assert.deepEqual(payload, { title: 'تکلیف', description: '' });
});

test('creation converts the local deadline and sends the group; edits can clear the deadline', () => {
  const form = { title: 'تکلیف', description: 'توضیح', group: '7', ends_at: '2026-11-03T12:30' };
  assert.deepEqual(assignmentPayload(form), { title: form.title, description: form.description, group: '7', ends_at: new Date(form.ends_at).toISOString() });
  const edit = assignmentPayload({ ...form, ends_at: '' }, { ends_at: '2026-11-03T08:25:00Z' });
  assert.equal(edit.ends_at, null);
  assert.equal('group' in edit, false);
});
