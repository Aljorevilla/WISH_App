import { Router } from 'express';
import { z } from 'zod';
import type { AuthProvider, WishRepository } from '../storage/repository.js';
import type { AuthenticatedRequest } from '../middleware/requireAuth.js';
import { createRequireAuth } from '../middleware/requireAuth.js';

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters.')
    .max(24, 'Username must be at most 24 characters.')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username can only contain letters, numbers, underscores, dots, and hyphens.'),
  codeName: z
    .string()
    .trim()
    .min(2, 'Code Name must be at least 2 characters.')
    .max(30, 'Code Name must be at most 30 characters.')
    .optional(),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  email: z.string().trim().email().optional(),
});

const resolveUsernameSchema = z.object({
  username: z.string().trim().min(1),
});

export function createAuthRouter(deps: { repo: WishRepository; authProvider: AuthProvider }) {
  const router = Router();
  const requireAuth = createRequireAuth(deps.authProvider);

  router.post('/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input.' });
      return;
    }

    const { username, codeName, password, email } = parsed.data;
    const usernameLower = username.toLowerCase();
    const resolvedCodeName = codeName?.trim() || username;

    const existing = await deps.repo.getUsernameMapping(usernameLower);
    if (existing) {
      res.status(409).json({ error: 'Username is already taken.' });
      return;
    }

    const authEmail = email ? email.toLowerCase() : `${usernameLower}@wishapp.local`;

    try {
      const { uid } = await deps.authProvider.createUser({
        email: authEmail,
        password,
        displayName: username,
      });

      const profile = {
        uid,
        username,
        usernameLower,
        codeName: resolvedCodeName,
        email: email ? email.toLowerCase() : null,
        emailVerified: false,
        createdAt: new Date().toISOString(),
      };

      await deps.repo.createUserProfile(profile, authEmail);
      res.status(201).json({ user: profile, authEmail });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create account.';
      res.status(400).json({ error: message });
    }
  });

  router.post('/resolve-username', async (req, res) => {
    const parsed = resolveUsernameSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Username is required.' });
      return;
    }

    const usernameLower = parsed.data.username.toLowerCase();
    const mapping = await deps.repo.getUsernameMapping(usernameLower);
    if (!mapping) {
      res.status(404).json({ error: 'Invalid username or password.' });
      return;
    }

    res.json({ authEmail: mapping.authEmail });
  });

  router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    const uid = req.user!.uid;
    const profile = await deps.repo.getUserProfile(uid);
    if (!profile) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }

    const groups = await deps.repo.listUserGroups(uid);
    res.json({ user: profile, groups });
  });

  return router;
}
