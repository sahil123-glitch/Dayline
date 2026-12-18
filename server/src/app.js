import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { HttpError } from './lib/httpError.js';
import { createCredentialLimiter } from './middleware/credentialLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/requireAuth.js';
import { authRoutes } from './routes/auth.js';
import { profileRoutes } from './routes/profile.js';
import { taskRoutes } from './routes/tasks.js';

const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp({ credentialAttempts = 20 } = {}) {
  const app = express();
  const credentialLimiter = createCredentialLimiter(credentialAttempts);

  app.set('trust proxy', config.trustProxy);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { upgradeInsecureRequests: config.isProduction ? [] : null },
      },
    }),
  );
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());

  // API responses hold private data, so no cache may keep them.
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes(credentialLimiter));
  app.use('/api/profile', requireAuth, profileRoutes(credentialLimiter));
  app.use('/api/tasks', requireAuth, taskRoutes());
  app.use('/api', (req, res, next) => next(new HttpError(404, 'Endpoint not found.')));

  // After `npm run build`, the API also serves the React app from one origin.
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
