import crypto from 'node:crypto';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const VERIFICATION_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const MAX_OTP_ATTEMPTS = 5;

export function hashEmailKey(email: string): string {
  return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

export function createOtpPayload(email: string) {
  const code = generateOtpCode();
  const salt = crypto.randomBytes(16).toString('hex');
  const now = Date.now();
  return {
    code,
    emailKey: hashEmailKey(email),
    record: {
      email: email.trim().toLowerCase(),
      otpHash: hashOtp(code, salt),
      salt,
      expiresAt: new Date(now + OTP_TTL_MS).toISOString(),
      attempts: 0,
      verified: false,
      createdAt: new Date(now).toISOString(),
    },
  };
}

export function verifyOtpCode(code: string, otpHash: string, salt: string): boolean {
  const candidate = hashOtp(code.trim(), salt);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(otpHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Creates an HMAC-signed short-lived token proving the given email passed OTP verification.
 */
export function signEmailVerificationToken(email: string, secret: string): string {
  const normalized = email.trim().toLowerCase();
  const exp = Date.now() + VERIFICATION_TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ email: normalized, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyEmailVerificationToken(
  token: string,
  secret: string,
): { email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      exp?: number;
    };
    if (!parsed.email || !parsed.exp || Date.now() > parsed.exp) return null;
    return { email: parsed.email };
  } catch {
    return null;
  }
}
