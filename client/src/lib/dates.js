const DAY = 24 * 60 * 60 * 1000;

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const dayYearFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const longFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' });
const todayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Calendar days from `now` to `date`; rounding absorbs 23 and 25 hour days. */
export const daysBetween = (now, date) => Math.round((startOfDay(date) - startOfDay(now)) / DAY);

export const formatToday = (now = new Date()) => todayFormat.format(now);

export const formatLong = (value) => longFormat.format(new Date(value));

export function formatDue(value, now = new Date()) {
  const date = new Date(value);
  const days = daysBetween(now, date);
  const time = timeFormat.format(date);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Tomorrow, ${time}`;
  if (days === -1) return `Yesterday, ${time}`;
  const format = date.getFullYear() === now.getFullYear() ? dayFormat : dayYearFormat;
  return `${format.format(date)}, ${time}`;
}

export const isOverdue = (task, now = new Date()) => !task.completed && new Date(task.dueAt) < now;

function groupLabel(task, now) {
  if (task.completed) return 'Completed';
  if (isOverdue(task, now)) return 'Overdue';
  const days = daysBetween(now, new Date(task.dueAt));
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  // Same cut-off as the API's "upcoming" filter
  return new Date(task.dueAt) - now <= 7 * DAY ? 'Next 7 days' : 'Later';
}

/** Splits a list that is already sorted by due date into labelled runs. */
export function groupByDay(tasks, now = new Date()) {
  const groups = [];
  for (const task of tasks) {
    const label = groupLabel(task, now);
    if (groups.at(-1)?.label !== label) groups.push({ label, tasks: [] });
    groups.at(-1).tasks.push(task);
  }
  return groups;
}

/** Converts a date to the local "YYYY-MM-DDTHH:mm" a datetime-local input uses. */
export function toInputValue(value) {
  const date = new Date(value);
  const pad = (number) => String(number).padStart(2, '0');
  const day = [String(date.getFullYear()).padStart(4, '0'), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The next 5 pm: today if it is still ahead, otherwise tomorrow. */
export function defaultDue(now = new Date()) {
  const due = startOfDay(now);
  due.setHours(17);
  if (due <= now) due.setDate(due.getDate() + 1);
  return due;
}
