import { Router } from 'express';
import { isDemoUser } from '../lib/demoAccount.js';
import { HttpError } from '../lib/httpError.js';
import { hashPassword, verifyPassword } from '../lib/passwords.js';
import { endOtherSessions } from '../lib/sessions.js';
import { User } from '../models/User.js';
import { changePasswordSchema, profileSchema } from '../validation.js';

async function confirmPassword(userId, password = '') {
  const { passwordHash } = await User.findById(userId).select('+passwordHash').orFail();
  if (!(await verifyPassword(password, passwordHash))) {
    const message = 'Current password is incorrect.';
    throw new HttpError(400, message, { currentPassword: message });
  }
}

// The demo login is shared, so one visitor must not lock out the others.
function protectDemoAccount(req, res, next) {
  if (isDemoUser(req.user)) {
    throw new HttpError(403, "The demo account's profile can't be changed. Create your own account to try this.");
  }
  next();
}

export function profileRoutes(credentialLimiter) {
  const router = Router();

  router.get('/', (req, res) => res.json({ user: req.user }));

  router.patch('/', protectDemoAccount, credentialLimiter, async (req, res) => {
    const { name, email, currentPassword } = profileSchema.parse(req.body);
    // The email is the sign-in name, so changing it needs the password.
    if (email !== req.user.email) await confirmPassword(req.user._id, currentPassword);
    req.user.set({ name, email });
    await req.user.save();
    res.json({ user: req.user });
  });

  router.put('/password', protectDemoAccount, credentialLimiter, async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    await confirmPassword(req.user._id, currentPassword);
    await User.updateOne({ _id: req.user._id }, { passwordHash: await hashPassword(newPassword) });
    await endOtherSessions(req.user._id, req.session._id);
    res.status(204).end();
  });

  return router;
}
