import { Router } from 'express';
import { z } from 'zod';
import type { AppEnv } from '../config/env.js';
import type { EmailSender } from '../services/emailService.js';
import { buildOtpEmail } from '../services/emailService.js';
import {
  createOtpPayload,
  hashEmailKey,
  MAX_OTP_ATTEMPTS,
  signEmailVerificationToken,
  verifyOtpCode,
} from '../services/otpService.js';
import type { WishRepository } from '../storage/repository.js';

const sendOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  code: z.string().trim().regex(/^\d{6}$/, 'Verification code must be 6 digits.'),
});

export function createOtpRouter(deps: {
  repo: WishRepository;
  emailSender: EmailSender;
  env: AppEnv;
}) {
  const router = Router();

  router.post('/send', async (req, res) => {
    const parsed = sendOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid email.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const { code, emailKey, record } = createOtpPayload(email);
    await deps.repo.saveEmailOtp(emailKey, record);

    try {
      await deps.emailSender.send(buildOtpEmail(email, code));
      res.json({
        sent: true,
        message: 'Verification code sent to your email.',
        expiresAt: record.expiresAt,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send verification email.';
      res.status(502).json({ error: `Email delivery failed: ${message}` });
    }
  });

  router.post('/verify', async (req, res) => {
    const parsed = verifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const emailKey = hashEmailKey(email);
    const record = await deps.repo.getEmailOtp(emailKey);

    if (!record) {
      res.status(400).json({ error: 'No verification code found for this email. Please request a new one.' });
      return;
    }

    if (new Date(record.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: 'Verification code has expired. Please request a new one.' });
      return;
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      res.status(429).json({ error: 'Too many failed attempts. Please request a new verification code.' });
      return;
    }

    const ok = verifyOtpCode(parsed.data.code, record.otpHash, record.salt);
    if (!ok) {
      await deps.repo.updateEmailOtp(emailKey, { attempts: record.attempts + 1 });
      res.status(400).json({ error: 'Incorrect verification code.' });
      return;
    }

    await deps.repo.updateEmailOtp(emailKey, { verified: true });
    const verificationToken = signEmailVerificationToken(email, deps.env.otpSecret);

    res.json({
      verified: true,
      email,
      verificationToken,
    });
  });

  return router;
}
