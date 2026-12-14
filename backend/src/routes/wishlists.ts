import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../middleware/requireAuth.js';
import { createRequireAuth } from '../middleware/requireAuth.js';
import type { AuthProvider, WishRepository } from '../storage/repository.js';

export const MAX_WISHLISTS_PER_USER = 5;

const wishlistItemSchema = z.object({
  title: z.string().trim().min(1, 'Item name is required.').max(120),
  notes: z.string().trim().max(400).optional().default(''),
  estimatedPricePhp: z.number().min(0).nullable().optional().default(null),
  productUrl: z
    .string()
    .trim()
    .url('Please enter a valid URL.')
    .or(z.literal(''))
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  imageDataUrl: z
    .string()
    .max(450_000, 'Image is too large. Please choose a smaller image.')
    .refine((v) => v.startsWith('data:image/'), 'Invalid image format.')
    .nullable()
    .optional()
    .default(null),
});

export function createWishlistsRouter(deps: { repo: WishRepository; authProvider: AuthProvider }) {
  const router = Router({ mergeParams: true });
  const requireAuth = createRequireAuth(deps.authProvider);

  router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const uid = req.user!.uid;

    const member = await deps.repo.getMember(groupId, uid);
    if (!member) {
      res.status(403).json({ error: 'You are not a member of this group.' });
      return;
    }

    const items = await deps.repo.listWishlistItems(groupId, uid);
    res.json({ items });
  });

  router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const uid = req.user!.uid;

    const member = await deps.repo.getMember(groupId, uid);
    if (!member) {
      res.status(403).json({ error: 'You are not a member of this group.' });
      return;
    }

    const existingItems = await deps.repo.listWishlistItems(groupId, uid);
    if (existingItems.length >= MAX_WISHLISTS_PER_USER) {
      res.status(400).json({
        error: `You can only add up to ${MAX_WISHLISTS_PER_USER} wishlists per group.`,
      });
      return;
    }

    const parsed = wishlistItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid wishlist item.' });
      return;
    }

    const now = new Date().toISOString();
    const item = {
      id: crypto.randomUUID(),
      groupId,
      ownerUid: uid,
      title: parsed.data.title,
      notes: parsed.data.notes,
      estimatedPricePhp: parsed.data.estimatedPricePhp,
      productUrl: parsed.data.productUrl,
      imageDataUrl: parsed.data.imageDataUrl,
      createdAt: now,
      updatedAt: now,
    };

    await deps.repo.createWishlistItem(item);
    const count = existingItems.length + 1;
    const remaining = Math.max(0, MAX_WISHLISTS_PER_USER - count);
    res.status(201).json({
      item,
      count,
      remaining,
      maxWishlists: MAX_WISHLISTS_PER_USER,
    });
  });

  router.patch('/:itemId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const itemId = String(req.params.itemId);
    const uid = req.user!.uid;

    const existing = await deps.repo.getWishlistItem(groupId, itemId);
    if (!existing) {
      res.status(404).json({ error: 'Wishlist item not found.' });
      return;
    }
    if (existing.ownerUid !== uid) {
      res.status(403).json({ error: 'You can only edit your own wishlist items.' });
      return;
    }

    const parsed = wishlistItemSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid update.' });
      return;
    }

    const updated = await deps.repo.updateWishlistItem(groupId, itemId, {
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    });
    res.json({ item: updated });
  });

  router.delete('/:itemId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const itemId = String(req.params.itemId);
    const uid = req.user!.uid;

    const existing = await deps.repo.getWishlistItem(groupId, itemId);
    if (!existing) {
      res.status(404).json({ error: 'Wishlist item not found.' });
      return;
    }
    if (existing.ownerUid !== uid) {
      res.status(403).json({ error: 'You can only delete your own wishlist items.' });
      return;
    }

    await deps.repo.deleteWishlistItem(groupId, itemId);
    res.status(204).send();
  });

  return router;
}
