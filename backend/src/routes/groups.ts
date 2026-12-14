import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { AppEnv } from '../config/env.js';
import type { AuthenticatedRequest } from '../middleware/requireAuth.js';
import { createRequireAuth } from '../middleware/requireAuth.js';
import type { EmailSender } from '../services/emailService.js';
import { buildInviteEmail } from '../services/emailService.js';
import { verifyEmailVerificationToken } from '../services/otpService.js';
import type { AuthProvider, WishRepository } from '../storage/repository.js';
import { CELEBRATION_PRESETS, type GroupPreview, type GroupRecord } from '../types/domain.js';

const createGroupSchema = z
  .object({
    verificationToken: z.string().min(10, 'Email verification is required.'),
    isAnonymous: z.boolean().default(false),
    name: z.string().trim().min(2, 'Group name is required.').max(80),
    celebrationType: z.enum(CELEBRATION_PRESETS),
    customCelebrationName: z.string().trim().max(60).optional(),
    celebrationDate: z.string().min(4, 'Celebration date is required.'),
    drawDate: z.string().min(4, 'Draw date is required.'),
    priceMinPhp: z.number().min(0, 'Minimum price must be 0 or greater.'),
    priceMaxPhp: z.number().min(0, 'Maximum price must be 0 or greater.'),
    welcomeMessage: z.string().trim().max(500).default(''),
    eventPlaceName: z.string().trim().max(120).optional().default(''),
    eventLocation: z.string().trim().max(300).optional().default(''),
  })
  .refine((data) => data.priceMaxPhp >= data.priceMinPhp, {
    message: 'Maximum price must be greater than or equal to minimum price.',
    path: ['priceMaxPhp'],
  })
  .refine(
    (data) =>
      data.celebrationType !== 'Custom' ||
      (data.customCelebrationName && data.customCelebrationName.trim().length >= 2),
    {
      message: 'Please enter a custom celebration name.',
      path: ['customCelebrationName'],
    },
  );

const updateGroupSchema = z
  .object({
    isAnonymous: z.boolean().optional(),
    name: z.string().trim().min(2).max(80).optional(),
    celebrationType: z.enum(CELEBRATION_PRESETS).optional(),
    customCelebrationName: z.string().trim().max(60).optional(),
    celebrationDate: z.string().min(4).optional(),
    drawDate: z.string().min(4).optional(),
    drawManuallyEnabled: z.boolean().optional(),
    priceMinPhp: z.number().min(0).optional(),
    priceMaxPhp: z.number().min(0).optional(),
    welcomeMessage: z.string().trim().max(500).optional(),
    eventPlaceName: z.string().trim().max(120).optional(),
    eventLocation: z.string().trim().max(300).optional(),
  })
  .refine(
    (data) =>
      data.priceMinPhp === undefined ||
      data.priceMaxPhp === undefined ||
      data.priceMaxPhp >= data.priceMinPhp,
    { message: 'Maximum price must be greater than or equal to minimum price.' },
  );

const validateCodeSchema = z.object({
  code: z.string().trim().min(1, 'Group code is required.'),
});

const joinGroupSchema = z
  .object({
    groupCode: z.string().trim().optional(),
    inviteToken: z.string().trim().optional(),
  })
  .refine((d) => Boolean(d.groupCode || d.inviteToken), {
    message: 'Either groupCode or inviteToken is required.',
  });

const sendEmailInvitesSchema = z.object({
  emails: z.array(z.string().trim().email('Invalid email address in invite list.')).min(1).max(50),
});

const updateCodeNameSchema = z.object({
  codeName: z
    .string()
    .trim()
    .min(2, 'Code Name must be at least 2 characters.')
    .max(30, 'Code Name must be at most 30 characters.'),
});

function toPreview(group: GroupRecord): GroupPreview {
  return {
    id: group.id,
    name: group.name,
    isAnonymous: Boolean(group.isAnonymous),
    celebrationName: group.celebrationName,
    celebrationDate: group.celebrationDate,
    drawDate: group.drawDate,
    priceMinPhp: group.priceMinPhp,
    priceMaxPhp: group.priceMaxPhp,
    welcomeMessage: group.welcomeMessage,
    eventPlaceName: group.eventPlaceName ?? '',
    eventLocation: group.eventLocation ?? '',
    drawLocked: group.drawLocked,
  };
}

function generateGroupCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return `WISH-${suffix}`;
}

export function createGroupsRouter(deps: {
  repo: WishRepository;
  authProvider: AuthProvider;
  emailSender: EmailSender;
  env: AppEnv;
}) {
  const router = Router();
  const requireAuth = createRequireAuth(deps.authProvider);

  // Public: Validate a Group Code from the Welcome Page
  router.post('/validate-code', async (req, res) => {
    const parsed = validateCodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Group code is required.' });
      return;
    }

    const group = await deps.repo.getGroupByCode(parsed.data.code);
    if (!group) {
      res.status(404).json({ exists: false, error: 'Not Existing code' });
      return;
    }

    res.json({ exists: true, group: toPreview(group) });
  });

  // Public: Validate an Invitation Link token (skips Group Code entry)
  router.get('/invites/:token', async (req, res) => {
    const group = await deps.repo.getGroupByInviteToken(String(req.params.token));
    if (!group) {
      res.status(404).json({ error: 'Invitation link is invalid or has expired.' });
      return;
    }

    res.json({ group: toPreview(group) });
  });

  // Authenticated: Create a new Group (requires verified Admin email token)
  router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = createGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid group details.' });
      return;
    }

    const verified = verifyEmailVerificationToken(
      parsed.data.verificationToken,
      deps.env.otpSecret,
    );
    if (!verified) {
      res.status(403).json({ error: 'Email verification token is invalid or expired. Please verify your email again.' });
      return;
    }

    const uid = req.user!.uid;
    const profile = await deps.repo.getUserProfile(uid);
    if (!profile) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }

    await deps.repo.markUserEmailVerified(uid, verified.email);

    const now = new Date().toISOString();
    const celebrationName =
      parsed.data.celebrationType === 'Custom'
        ? parsed.data.customCelebrationName!.trim()
        : parsed.data.celebrationType;

    const group: GroupRecord = {
      id: crypto.randomUUID(),
      name: parsed.data.name,
      isAnonymous: parsed.data.isAnonymous,
      celebrationType: parsed.data.celebrationType,
      celebrationName,
      celebrationDate: parsed.data.celebrationDate,
      drawDate: parsed.data.drawDate,
      drawManuallyEnabled: false,
      drawLocked: false,
      priceMinPhp: parsed.data.priceMinPhp,
      priceMaxPhp: parsed.data.priceMaxPhp,
      welcomeMessage: parsed.data.welcomeMessage,
      eventPlaceName: parsed.data.eventPlaceName,
      eventLocation: parsed.data.eventLocation,
      groupCode: generateGroupCode(),
      inviteToken: crypto.randomBytes(16).toString('base64url'),
      adminUid: uid,
      createdAt: now,
    };

    await deps.repo.createGroup(group, {
      uid,
      username: profile.username,
      codeName: profile.codeName || profile.username,
      role: 'admin',
      joinedAt: now,
      hasDrawn: false,
      drawnAt: null,
    });

    const inviteUrl = `${deps.env.appBaseUrl}/invite/${group.inviteToken}`;
    res.status(201).json({ group, inviteUrl });
  });

  // Authenticated: Join a Group via groupCode or inviteToken
  router.post('/join', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = joinGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid join request.' });
      return;
    }

    const group = parsed.data.inviteToken
      ? await deps.repo.getGroupByInviteToken(parsed.data.inviteToken)
      : await deps.repo.getGroupByCode(parsed.data.groupCode!);

    if (!group) {
      res.status(404).json({ error: parsed.data.groupCode ? 'Not Existing code' : 'Invitation link is invalid.' });
      return;
    }

    const uid = req.user!.uid;
    const existingMember = await deps.repo.getMember(group.id, uid);
    if (existingMember) {
      res.json({ joined: true, alreadyMember: true, groupId: group.id, role: existingMember.role });
      return;
    }

    if (group.drawLocked) {
      res.status(409).json({ error: 'The gift draw has already started for this group, so new participants can no longer join.' });
      return;
    }

    const profile = await deps.repo.getUserProfile(uid);
    if (!profile) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }

    await deps.repo.addMember(group.id, {
      uid,
      username: profile.username,
      codeName: profile.codeName || profile.username,
      role: 'participant',
      joinedAt: new Date().toISOString(),
      hasDrawn: false,
      drawnAt: null,
    });

    res.status(201).json({ joined: true, alreadyMember: false, groupId: group.id, role: 'participant' });
  });

  // Authenticated Member: Get Group Details + Participant Summary
  router.get('/:groupId', requireAuth, async (req: AuthenticatedRequest, res) => {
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
    const wishlistCounts = await deps.repo.countWishlistItemsByGroup(groupId);
    const inviteUrl = `${deps.env.appBaseUrl}/invite/${group.inviteToken}`;

    res.json({
      group,
      role: member.role,
      myCodeName: member.codeName || member.username,
      inviteUrl,
      members: members.map((m) => ({
        uid: m.uid,
        username: m.username,
        displayName: m.username,
        role: m.role,
        joinedAt: m.joinedAt,
        hasDrawn: m.hasDrawn,
        wishlistCount: wishlistCounts.get(m.uid) ?? 0,
      })),
    });
  });

  // Authenticated Member: Update own Code Name (only before Secret Santa draw starts)
  router.patch('/:groupId/members/me/codename', requireAuth, async (req: AuthenticatedRequest, res) => {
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

    if (group.drawLocked || member.hasDrawn) {
      res.status(409).json({
        error: 'Code Name can no longer be edited once the Secret Santa draw has started.',
      });
      return;
    }

    const parsed = updateCodeNameSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid Code Name.' });
      return;
    }

    await deps.repo.updateMemberCodeName(groupId, uid, parsed.data.codeName);
    res.json({ codeName: parsed.data.codeName });
  });

  // Admin-only: Update Group Settings or Toggle Draw
  router.patch('/:groupId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const uid = req.user!.uid;

    const group = await deps.repo.getGroupById(groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    if (group.adminUid !== uid) {
      res.status(403).json({ error: 'Only the group Admin can update group settings.' });
      return;
    }

    const parsed = updateGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid update payload.' });
      return;
    }

    const patch: Partial<GroupRecord> = {};
    if (parsed.data.isAnonymous !== undefined) patch.isAnonymous = parsed.data.isAnonymous;
    if (parsed.data.name !== undefined) patch.name = parsed.data.name;
    if (parsed.data.celebrationType !== undefined) {
      patch.celebrationType = parsed.data.celebrationType;
      patch.celebrationName =
        parsed.data.celebrationType === 'Custom'
          ? (parsed.data.customCelebrationName?.trim() || group.celebrationName)
          : parsed.data.celebrationType;
    } else if (parsed.data.customCelebrationName !== undefined && group.celebrationType === 'Custom') {
      patch.celebrationName = parsed.data.customCelebrationName.trim();
    }
    if (parsed.data.celebrationDate !== undefined) patch.celebrationDate = parsed.data.celebrationDate;
    if (parsed.data.drawDate !== undefined) patch.drawDate = parsed.data.drawDate;
    if (parsed.data.drawManuallyEnabled !== undefined) {
      patch.drawManuallyEnabled = parsed.data.drawManuallyEnabled;
    }
    if (parsed.data.priceMinPhp !== undefined) patch.priceMinPhp = parsed.data.priceMinPhp;
    if (parsed.data.priceMaxPhp !== undefined) patch.priceMaxPhp = parsed.data.priceMaxPhp;
    if (parsed.data.welcomeMessage !== undefined) patch.welcomeMessage = parsed.data.welcomeMessage;
    if (parsed.data.eventPlaceName !== undefined) patch.eventPlaceName = parsed.data.eventPlaceName;
    if (parsed.data.eventLocation !== undefined) patch.eventLocation = parsed.data.eventLocation;

    const updated = await deps.repo.updateGroup(groupId, patch);
    res.json({ group: updated });
  });

  // Admin-only: Send Email Invitations
  router.post('/:groupId/invites/email', requireAuth, async (req: AuthenticatedRequest, res) => {
    const groupId = String(req.params.groupId);
    const uid = req.user!.uid;

    const group = await deps.repo.getGroupById(groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    if (group.adminUid !== uid) {
      res.status(403).json({ error: 'Only the group Admin can send email invitations.' });
      return;
    }

    const parsed = sendEmailInvitesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid email list.' });
      return;
    }

    const inviteUrl = `${deps.env.appBaseUrl}/invite/${group.inviteToken}`;
    const sent: string[] = [];
    const failed: { email: string; reason: string }[] = [];

    for (const email of parsed.data.emails) {
      try {
        await deps.emailSender.send(
          buildInviteEmail({
            to: email,
            groupName: group.name,
            celebrationName: group.celebrationName,
            celebrationDate: group.celebrationDate,
            priceMinPhp: group.priceMinPhp,
            priceMaxPhp: group.priceMaxPhp,
            welcomeMessage: group.welcomeMessage,
            inviteUrl,
          }),
        );
        sent.push(email);
      } catch (err) {
        failed.push({
          email,
          reason: err instanceof Error ? err.message : 'Email send failed',
        });
      }
    }

    res.json({ sent, failed, inviteUrl });
  });

  return router;
}
