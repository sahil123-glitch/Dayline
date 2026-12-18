import { Router } from 'express';
import { HttpError } from '../lib/httpError.js';
import { hashPassword, verifyPassword } from '../lib/passwords.js';
import { endSession, startSession } from '../lib/sessions.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { User } from '../models/User.js';
import { loginSchema, registerSchema } from '../validation.js';

export function authRoutes(credentialLimiter) {
  const router = Router();

  router.post('/register', credentialLimiter, async (req, res) => {
    const { name, email, password } = registerSchema.parse(req.body);
    // The unique index on email rejects duplicates, even for simultaneous requests.
    const user = await User.create({ name, email, passwordHash: await hashPassword(password) });
    await startSession(res, user._id);
    res.status(201).json({ user });
  });

  router.post('/login', credentialLimiter, async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = await User.findOne({ email }).select('+passwordHash');
    const matches = await verifyPassword(password, user?.passwordHash);
    if (!user || !matches) throw new HttpError(401, 'Email or password is incorrect.');
    await startSession(res, user._id);
    res.json({ user });
  });

  router.post('/logout', async (req, res) => {
    await endSession(req, res);
    res.status(204).end();
  });

  router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

  return router;
}
