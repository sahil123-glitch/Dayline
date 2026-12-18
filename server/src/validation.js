import { z } from 'zod';
import { PRIORITIES } from './models/Task.js';

// Every request body and query string is parsed here. Unknown keys (such as an
// "owner" field) are dropped, and objects can't reach a MongoDB query where a
// string is expected.

const name = z.string('Enter your name.').trim().min(1, 'Enter your name.').max(80, 'Use 80 characters or fewer.');

const email = z
  .string('Enter your email address.')
  .trim()
  .toLowerCase()
  .max(254, 'Enter a valid email address.')
  .pipe(z.email('Enter a valid email address.'));

const newPassword = z
  .string('Enter a password.')
  .min(8, 'Use at least 8 characters.')
  // bcrypt ignores everything after 72 bytes
  .refine((value) => Buffer.byteLength(value) <= 72, 'Use a shorter password (72 characters at most).');

const existingPassword = z.string('Enter your password.').min(1, 'Enter your password.').max(1000, 'Password is incorrect.');

export const registerSchema = z.object({ name, email, password: newPassword });

export const loginSchema = z.object({ email, password: existingPassword });

export const profileSchema = z.object({ name, email, currentPassword: z.string().max(1000).optional() });

export const changePasswordSchema = z.object({ currentPassword: existingPassword, newPassword });

const taskFields = z.object({
  title: z.string('Enter a title.').trim().min(1, 'Enter a title.').max(120, 'Use 120 characters or fewer.'),
  description: z.string().trim().max(2000, 'Use 2,000 characters or fewer.').optional(),
  priority: z.enum(PRIORITIES, 'Choose low, medium or high.').optional(),
  dueAt: z.iso
    .datetime({ offset: true, error: 'Choose a due date and time.' })
    .transform((value) => new Date(value)),
});

export const createTaskSchema = taskFields;

export const updateTaskSchema = taskFields
  .extend({ completed: z.boolean() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update.');

export const taskQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'completed', 'overdue', 'upcoming']).default('all'),
  priority: z.enum(PRIORITIES).optional(),
  search: z.string().trim().max(100).default(''),
  sort: z.enum(['due', 'priority', 'newest']).default('due'),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
