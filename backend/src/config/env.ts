import dotenv from 'dotenv';

dotenv.config();

export interface AppEnv {
  port: number;
  corsOrigin: string;
  appBaseUrl: string;
  otpSecret: string;
  firebaseProjectId: string;
  firebaseClientEmail: string;
  firebasePrivateKey: string;
  emailProvider: 'smtp' | 'resend';
  emailFrom: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  resendApiKey: string;
}

export function loadEnv(): AppEnv {
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '';
  const vercelUrl = vercelHost ? `https://${vercelHost}` : '';
  return {
    port: Number(process.env.PORT ?? 4000),
    corsOrigin: process.env.CORS_ORIGIN ?? (vercelUrl || 'http://localhost:5173'),
    appBaseUrl: (process.env.APP_BASE_URL ?? (vercelUrl || 'http://localhost:5173')).replace(/\/$/, ''),
    otpSecret: process.env.OTP_SECRET ?? 'dev-insecure-otp-secret-change-in-prod',
    firebaseProjectId: (process.env.FIREBASE_PROJECT_ID ?? '').trim(),
    firebaseClientEmail: (process.env.FIREBASE_CLIENT_EMAIL ?? '').trim(),
    firebasePrivateKey: (process.env.FIREBASE_PRIVATE_KEY ?? '')
      .trim()
      .replace(/^["']|["']$/g, '')
      .replace(/\\n/g, '\n'),
    emailProvider: (process.env.EMAIL_PROVIDER === 'resend' ? 'resend' : 'smtp'),
    emailFrom: process.env.EMAIL_FROM ?? 'WISH APP <no-reply@wishapp.local>',
    smtpHost: process.env.SMTP_HOST ?? 'smtp.gmail.com',
    smtpPort: Number(process.env.SMTP_PORT ?? 587),
    smtpSecure: process.env.SMTP_SECURE === 'true',
    smtpUser: process.env.SMTP_USER ?? '',
    smtpPass: process.env.SMTP_PASS ?? '',
    resendApiKey: process.env.RESEND_API_KEY ?? '',
  };
}
