import { ZodError } from 'zod';
import { HttpError } from '../lib/httpError.js';

function toHttpError(error) {
  if (error instanceof HttpError) return error;

  if (error instanceof ZodError) {
    const fields = {};
    for (const issue of error.issues) fields[issue.path[0] ?? 'form'] ??= issue.message;
    return new HttpError(400, 'Please check the highlighted fields.', fields);
  }

  // Unique index violation; email is the only unique field a user can supply.
  if (error.code === 11000 && error.keyPattern?.email) {
    const message = 'An account with this email already exists.';
    return new HttpError(409, message, { email: message });
  }

  // Errors raised by Express itself, such as malformed JSON
  if (error.status >= 400 && error.status < 500) {
    return new HttpError(error.status, 'The request could not be read.');
  }

  return null;
}

// Express recognises error handlers by their four parameters.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const known = toHttpError(error);
  if (!known) console.error(error);

  res.status(known?.status ?? 500).json({
    message: known?.message ?? 'Something went wrong on our side. Please try again.',
    fields: known?.fields,
  });
}
