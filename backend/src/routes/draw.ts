import { Router } from 'express';
import type { AuthenticatedRequest } from '../middleware/requireAuth.js';
import { createRequireAuth } from '../middleware/requireAuth.js';
import { generateDerangement } from '../services/derangement.js';
import type { AuthProvider, WishRepository } from '../storage/repository.js';

export function isDrawOpen(group: { drawDate: string; drawManuallyEnabled: boolean }, nowMs = Date.now()): boolean {
  if (group.drawManuallyEnabled) return true;
  const drawMs = new Date(group.drawDate).getTime();
  return !Number.isNaN(drawMs) && nowMs >= drawMs;
}

export function createDrawRouter(deps: { repo: WishRepository; authProvider: AuthProvider }) {
  const router = Router({ mergeParams: true });
  const requireAuth = createRequireAuth(deps.authProvider);

  router.get('/status', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const uid = req.user!.uid;

    const group = await deps.repo.getGroupById(groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }

    const member = await deps.repo.getMember(groupId, uid);
    if (!member) {
      res.status(403).json({ error: 'You are not a member of this group.' });
      return;
    }

    const members = await deps.repo.listMembers(groupId);
    const canDraw = isDrawOpen(group) && members.length >= 2;
    const existingAssignment = await deps.repo.getAssignment(groupId, uid);

    let assignmentPayload = null;
    if (existingAssignment && existingAssignment.revealed) {
      const recipientWishlist = await deps.repo.listWishlistItems(
        groupId,
        existingAssignment.receiverUid,
      );
      const receiverCodeName = existingAssignment.receiverCodeName || existingAssignment.receiverUsername;
      const receiverDisplayName = group.isAnonymous
        ? receiverCodeName
        : existingAssignment.receiverUsername;
      assignmentPayload = {
        receiverUid: existingAssignment.receiverUid,
        receiverUsername: group.isAnonymous ? receiverCodeName : existingAssignment.receiverUsername,
        receiverCodeName,
        receiverDisplayName,
        revealedAt: existingAssignment.revealedAt,
        wishlist: recipientWishlist,
      };
    }

    res.json({
      canDraw,
      drawDate: group.drawDate,
      drawManuallyEnabled: group.drawManuallyEnabled,
      drawLocked: group.drawLocked,
      participantCount: members.length,
      hasDrawn: Boolean(assignmentPayload),
      assignment: assignmentPayload,
    });
  });

  router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const uid = req.user!.uid;

    const group = await deps.repo.getGroupById(groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }

    const member = await deps.repo.getMember(groupId, uid);
    if (!member) {
      res.status(403).json({ error: 'You are not a member of this group.' });
      return;
    }

    if (!isDrawOpen(group)) {
      res.status(403).json({
        error: 'The draw is not open yet. Please wait until the Draw Date or until the Admin enables drawing.',
      });
      return;
    }

    const members = await deps.repo.listMembers(groupId);
    if (members.length < 2) {
      res.status(400).json({
        error: 'At least 2 participants are needed before anyone can draw.',
      });
      return;
    }

    const assignment = await deps.repo.executeAtomicDraw(
      groupId,
      uid,
      new Date().toISOString(),
      generateDerangement,
    );

    const recipientWishlist = await deps.repo.listWishlistItems(groupId, assignment.receiverUid);
    const receiverCodeName = assignment.receiverCodeName || assignment.receiverUsername;
    const receiverDisplayName = group.isAnonymous ? receiverCodeName : assignment.receiverUsername;

    res.json({
      assignment: {
        receiverUid: assignment.receiverUid,
        receiverUsername: group.isAnonymous ? receiverCodeName : assignment.receiverUsername,
        receiverCodeName,
        receiverDisplayName,
        revealedAt: assignment.revealedAt,
        wishlist: recipientWishlist,
      },
    });
  });

  return router;
}
