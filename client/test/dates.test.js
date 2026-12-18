import assert from 'node:assert/strict';
import { it } from 'node:test';
import { defaultDue, groupByDay, toInputValue } from '../src/lib/dates.js';

const now = new Date(2026, 5, 10, 12, 0);
const task = (day, hour, completed = false) => ({
  dueAt: new Date(2026, 5, day, hour).toISOString(),
  completed,
});

it('groups tasks by local calendar day', () => {
  const tasks = [task(9, 9), task(10, 9), task(10, 23), task(11, 0), task(17, 9), task(18, 9), task(8, 9, true)];
  const groups = groupByDay(tasks, now).map((group) => [group.label, group.tasks.length]);
  assert.deepEqual(groups, [
    ['Overdue', 2],
    ['Today', 1],
    ['Tomorrow', 1],
    ['Next 7 days', 1],
    ['Later', 1],
    ['Completed', 1],
  ]);
});

it('round-trips dates through the datetime input format', () => {
  const value = toInputValue(new Date(2026, 0, 5, 7, 3));
  assert.equal(value, '2026-01-05T07:03');
  assert.equal(new Date(value).getTime(), new Date(2026, 0, 5, 7, 3).getTime());
});

it('suggests the next 5 pm as the due time', () => {
  assert.equal(toInputValue(defaultDue(now)), '2026-06-10T17:00');
  assert.equal(toInputValue(defaultDue(new Date(2026, 5, 30, 18))), '2026-07-01T17:00');
});
