import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../middleware/requireAuth.js';
import { createRequireAuth } from '../middleware/requireAuth.js';
import type { AuthProvider, WishRepository } from '../storage/repository.js';

export const MAX_VENUE_PHOTOS = 10;

const createVenuePhotoSchema = z.object({
  imageDataUrl: z
    .string()
    .min(1, 'Photo image is required.')
    .max(450_000, 'Photo is too large. Please choose a smaller image.')
    .refine((v) => v.startsWith('data:image/'), 'Invalid image format.'),
  caption: z.string().trim().max(120, 'Caption must be at most 120 characters.').optional().default(''),
});

const updateVenuePhotoSchema = z.object({
  imageDataUrl: z
    .string()
    .max(450_000, 'Photo is too large. Please choose a smaller image.')
    .refine((v) => v.startsWith('data:image/'), 'Invalid image format.')
    .optional(),
  caption: z.string().trim().max(120, 'Caption must be at most 120 characters.').optional(),
});

export function createVenuePhotosRouter(deps: { repo: WishRepository; authProvider: AuthProvider }) {
  const router = Router({ mergeParams: true });
  const requireAuth = createRequireAuth(deps.authProvider);

  // Any group member can view venue photos
  router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const uid = req.user!.uid;

    const member = await deps.repo.getMember(groupId, uid);
    if (!member) {
      res.status(403).json({ error: 'You are not a member of this group.' });
      return;
    }

    const photos = await deps.repo.listVenuePhotos(groupId);
    res.json({ photos, maxPhotos: MAX_VENUE_PHOTOS });
  });

  // Admin-only: add a venue photo
  router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const uid = req.user!.uid;

    const group = await deps.repo.getGroupById(groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    if (group.adminUid !== uid) {
      res.status(403).json({ error: 'Only the group Admin can add venue photos.' });
      return;
    }

    const existing = await deps.repo.listVenuePhotos(groupId);
    if (existing.length >= MAX_VENUE_PHOTOS) {
      res.status(400).json({ error: `You can only upload up to ${MAX_VENUE_PHOTOS} venue photos.` });
      return;
    }

    const parsed = createVenuePhotoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid venue photo.' });
      return;
    }

    const now = new Date().toISOString();
    const photo = {
      id: crypto.randomUUID(),
      groupId,
      imageDataUrl: parsed.data.imageDataUrl,
      caption: parsed.data.caption,
      createdAt: now,
      updatedAt: now,
    };

    await deps.repo.createVenuePhoto(photo);
    res.status(201).json({ photo });
  });

  // Admin-only: update a venue photo caption or image
  router.patch('/:photoId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const photoId = String(req.params.photoId);
    const uid = req.user!.uid;

    const group = await deps.repo.getGroupById(groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    if (group.adminUid !== uid) {
      res.status(403).json({ error: 'Only the group Admin can edit venue photos.' });
      return;
    }

    const existing = await deps.repo.getVenuePhoto(groupId, photoId);
    if (!existing) {
      res.status(404).json({ error: 'Venue photo not found.' });
      return;
    }

    const parsed = updateVenuePhotoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid update.' });
      return;
    }

    const updated = await deps.repo.updateVenuePhoto(groupId, photoId, {
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    });
    res.json({ photo: updated });
  });

  // Admin-only: delete a venue photo
  router.delete('/:photoId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const photoId = String(req.params.photoId);
    const uid = req.user!.uid;

    const group = await deps.repo.getGroupById(groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    if (group.adminUid !== uid) {
      res.status(403).json({ error: 'Only the group Admin can delete venue photos.' });
      return;
    }

    const existing = await deps.repo.getVenuePhoto(groupId, photoId);
    if (!existing) {
      res.status(404).json({ error: 'Venue photo not found.' });
      return;
    }

    await deps.repo.deleteVenuePhoto(groupId, photoId);
    res.status(204).send();
  });

  return router;
}
