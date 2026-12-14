import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { AppEnv } from './config/env.js';
import type { EmailSender } from './services/emailService.js';
import type { AuthProvider, WishRepository } from './storage/repository.js';
import { createAuthRouter } from './routes/auth.js';
import { createOtpRouter } from './routes/otp.js';
import { createGroupsRouter } from './routes/groups.js';
import { createWishlistsRouter } from './routes/wishlists.js';
import { createVenuePhotosRouter } from './routes/venuePhotos.js';
import { createDrawRouter } from './routes/draw.js';

export interface AppDependencies {
  env: AppEnv;
  repo: WishRepository;
  authProvider: AuthProvider;
  emailSender: EmailSender;
}

export function createApp(deps: AppDependencies) {
  const app = express();

  const allowedOrigins = deps.env.corsOrigin.split(',').map((s) => s.trim());
  const lanOriginRegex = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/;
  const vercelOriginRegex = /^https:\/\/[a-z0-9-]+\.vercel\.app$/;

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          lanOriginRegex.test(origin) ||
          vercelOriginRegex.test(origin)
        ) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'wish-app-backend',
      firebaseConfigured: Boolean(
        deps.env.firebaseProjectId && deps.env.firebaseClientEmail && deps.env.firebasePrivateKey,
      ),
    });
  });

  app.use('/api/auth', createAuthRouter({ repo: deps.repo, authProvider: deps.authProvider }));
  app.use('/api/otp', createOtpRouter({ repo: deps.repo, emailSender: deps.emailSender, env: deps.env }));
  app.use(
    '/api/groups',
    createGroupsRouter({
      repo: deps.repo,
      authProvider: deps.authProvider,
      emailSender: deps.emailSender,
      env: deps.env,
    }),
  );
  app.use(
    '/api/groups/:groupId/wishlists',
    createWishlistsRouter({ repo: deps.repo, authProvider: deps.authProvider }),
  );
  app.use(
    '/api/groups/:groupId/venue-photos',
    createVenuePhotosRouter({ repo: deps.repo, authProvider: deps.authProvider }),
  );
  app.use(
    '/api/groups/:groupId/draw',
    createDrawRouter({ repo: deps.repo, authProvider: deps.authProvider }),
  );

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[WISH_APP_ERROR]', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
