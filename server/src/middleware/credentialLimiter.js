import { rateLimit } from 'express-rate-limit';

/** Slows down password guessing: only failed attempts count towards the limit. */
export const createCredentialLimiter = (attempts) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: attempts,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: 'Too many attempts. Please wait 15 minutes and try again.' },
  });
