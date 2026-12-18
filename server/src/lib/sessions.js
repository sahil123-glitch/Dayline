import { createHash, randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { Session } from '../models/Session.js';

export const SESSION_COOKIE = 'dayline_session';

const cookieOptions = {
  httpOnly: true, // not readable from JavaScript
  sameSite: 'lax', // not sent with cross-site form posts or fetches
  secure: config.isProduction,
  path: '/',
};

// Only the hash is stored, so a leaked database cannot be used to sign in.
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export async function startSession(res, userId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + config.sessionDays * 24 * 60 * 60 * 1000);
  await Session.create({ tokenHash: hashToken(token), user: userId, expiresAt });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, expires: expiresAt });
}

export async function findSession(token) {
  if (typeof token !== 'string' || !token) return null;
  // MongoDB's TTL cleanup runs about once a minute, so check the expiry too.
  return Session.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  }).populate('user');
}

export async function endSession(req, res) {
  const token = req.cookies[SESSION_COOKIE];
  if (typeof token === 'string') await Session.deleteOne({ tokenHash: hashToken(token) });
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}

export const endOtherSessions = (userId, currentSessionId) =>
  Session.deleteMany({ user: userId, _id: { $ne: currentSessionId } });
