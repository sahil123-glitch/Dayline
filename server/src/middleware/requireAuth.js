import { HttpError } from '../lib/httpError.js';
import { findSession, SESSION_COOKIE } from '../lib/sessions.js';

/** Rejects the request unless it carries a live session; sets req.user. */
export async function requireAuth(req, res, next) {
  const session = await findSession(req.cookies[SESSION_COOKIE]);
  if (!session?.user) throw new HttpError(401, 'Please sign in to continue.');
  req.session = session;
  req.user = session.user;
  next();
}
