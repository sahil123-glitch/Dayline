import { config } from '../config.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { hashPassword } from './passwords.js';

// Public on purpose: this account exists so that reviewers can try the app.
export const DEMO_EMAIL = 'demo@example.com';
export const DEMO_PASSWORD = 'demo-pass-123';

export const isDemoUser = (user) => config.demoAccount && user.email === DEMO_EMAIL;

function daysFromNow(days, hour) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
}

const sampleTasks = () => [
  {
    title: 'Pay electricity bill',
    description: 'Account number is on the last statement.',
    priority: 'high',
    dueAt: daysFromNow(-2, 12),
  },
  { title: 'Renew library books', priority: 'low', dueAt: daysFromNow(-1, 18) },
  {
    title: 'Review project notes',
    description: 'Reply to the two open questions first.',
    priority: 'medium',
    dueAt: daysFromNow(1, 11),
  },
  {
    title: 'Send the weekly update',
    description: 'What was finished, what is next, and anything blocked.',
    priority: 'high',
    dueAt: daysFromNow(1, 17),
  },
  { title: 'Dentist appointment', priority: 'medium', dueAt: daysFromNow(3, 14) },
  {
    title: 'Plan weekend trip',
    description: 'Compare train times and book a room.',
    priority: 'low',
    dueAt: daysFromNow(5, 19),
  },
  { title: 'Renew passport', priority: 'medium', dueAt: daysFromNow(40, 10) },
  {
    title: 'Set up development environment',
    priority: 'high',
    dueAt: daysFromNow(-3, 10),
    completed: true,
    completedAt: daysFromNow(-3, 9),
  },
];

/** Creates the demo account, or puts it back to its original state. */
export async function resetDemoAccount() {
  const user = await User.findOneAndUpdate(
    { email: DEMO_EMAIL },
    { name: 'Demo User', passwordHash: await hashPassword(DEMO_PASSWORD) },
    { upsert: true, returnDocument: 'after' },
  );
  await Task.deleteMany({ owner: user._id });
  await Task.insertMany(sampleTasks().map((task) => ({ ...task, owner: user._id })));
}
