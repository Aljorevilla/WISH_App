import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import type { AppEnv } from '../config/env.js';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export function createEmailSender(env: AppEnv): EmailSender {
  if (env.emailProvider === 'resend') {
    if (!env.resendApiKey) {
      throw new Error('EMAIL_PROVIDER is "resend" but RESEND_API_KEY is missing in backend/.env');
    }
    const resend = new Resend(env.resendApiKey);
    return {
      async send(message: EmailMessage): Promise<void> {
        const { error } = await resend.emails.send({
          from: env.emailFrom,
          to: message.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
        });
        if (error) {
          throw new Error(`Resend email failed: ${error.message}`);
        }
      },
    };
  }

  // Default: SMTP (e.g., Gmail App Password)
  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: env.smtpUser && env.smtpPass ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
  });

  return {
    async send(message: EmailMessage): Promise<void> {
      await transporter.sendMail({
        from: env.emailFrom,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });
    },
  };
}

export function buildOtpEmail(to: string, code: string): EmailMessage {
  return {
    to,
    subject: `Your WISH APP verification code: ${code}`,
    text: `Your WISH APP verification code is ${code}. It expires in 10 minutes. If you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="margin: 0 0 8px; color: #0f172a;">WISH APP Verification</h2>
        <p style="color: #475569; margin: 0 0 20px;">Use the 6-digit code below to verify your email and create your exchange gift group:</p>
        <div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; text-align: center; padding: 16px; background: #f8fafc; border-radius: 8px; color: #4f46e5;">
          ${code}
        </div>
        <p style="color: #64748b; font-size: 13px; margin: 20px 0 0;">This code expires in 10 minutes.</p>
      </div>
    `,
  };
}

export function buildInviteEmail(params: {
  to: string;
  groupName: string;
  celebrationName: string;
  celebrationDate: string;
  priceMinPhp: number;
  priceMaxPhp: number;
  welcomeMessage: string;
  inviteUrl: string;
}): EmailMessage {
  const safeMessage = params.welcomeMessage
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const safeGroup = params.groupName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return {
    to: params.to,
    subject: `You're invited to ${params.groupName} (${params.celebrationName}) on WISH APP!`,
    text: [
      `You've been invited to join "${params.groupName}" for ${params.celebrationName}!`,
      `Celebration Date: ${params.celebrationDate}`,
      `Gift Price Range: PHP ${params.priceMinPhp} - PHP ${params.priceMaxPhp}`,
      params.welcomeMessage ? `\nMessage from Admin:\n${params.welcomeMessage}\n` : '',
      `Join here: ${params.inviteUrl}`,
    ].join('\n'),
    html: `
      <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="margin: 0 0 8px; color: #0f172a;">You're Invited to ${safeGroup}!</h2>
        <p style="color: #475569; margin: 0 0 16px;">Celebration: <strong>${params.celebrationName}</strong> &bull; Date: <strong>${params.celebrationDate}</strong></p>
        <p style="color: #475569; margin: 0 0 16px;">Gift Budget: <strong>₱${params.priceMinPhp.toLocaleString()} – ₱${params.priceMaxPhp.toLocaleString()} PHP</strong></p>
        ${safeMessage ? `<blockquote style="margin: 16px 0; padding: 12px 16px; background: #f8fafc; border-left: 4px solid #4f46e5; color: #334155;">${safeMessage}</blockquote>` : ''}
        <a href="${params.inviteUrl}" style="display: inline-block; margin-top: 12px; padding: 12px 24px; background: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">
          Join Exchange Gift Group
        </a>
        <p style="color: #64748b; font-size: 12px; margin: 20px 0 0;">Click the button above to log in or create your account and join the celebration.</p>
      </div>
    `,
  };
}
