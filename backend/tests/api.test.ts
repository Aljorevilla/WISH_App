import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import type { EmailMessage, EmailSender } from '../src/services/emailService.js';
import { InMemoryRepository } from '../src/storage/inMemoryRepository.js';
import type { AuthProvider } from '../src/storage/repository.js';

function createTestHarness() {
  const repo = new InMemoryRepository();
  const sentEmails: EmailMessage[] = [];
  let userSeq = 1;
  const tokens = new Map<string, { uid: string; email?: string }>();

  const authProvider: AuthProvider = {
    async createUser({ email }) {
      const uid = `uid-${userSeq++}`;
      tokens.set(`token-${uid}`, { uid, email });
      return { uid };
    },
    async verifyIdToken(idToken) {
      const found = tokens.get(idToken);
      if (!found) throw new Error('Invalid token');
      return found;
    },
  };

  const emailSender: EmailSender = {
    async send(message) {
      sentEmails.push(message);
    },
  };

  const env = {
    ...loadEnv(),
    otpSecret: 'test-secret-key-for-unit-tests',
    appBaseUrl: 'http://localhost:5173',
  };

  const app = createApp({ env, repo, authProvider, emailSender });
  return { app, sentEmails };
}

describe('WISH APP Backend API', () => {
  it('responds to /api/health', async () => {
    const { app } = createTestHarness();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('supports full Admin OTP -> Create Group -> Code/Invite Join -> Wishlist -> Secret Santa Draw flow', async () => {
    const { app, sentEmails } = createTestHarness();

    // 1. Register Admin & Participant accounts
    const adminReg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'admin_claire', password: 'password123', email: 'claire@example.com' });
    expect(adminReg.status).toBe(201);
    const adminToken = `token-${adminReg.body.user.uid}`;

    // Duplicate username rejected
    const dupReg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'Admin_Claire', password: 'password123' });
    expect(dupReg.status).toBe(409);

    // 2. Admin sends & verifies email OTP
    const otpSend = await request(app)
      .post('/api/otp/send')
      .send({ email: 'claire@example.com' });
    expect(otpSend.status).toBe(200);
    expect(sentEmails.length).toBe(1);

    const otpMatch = sentEmails[0].text.match(/\b(\d{6})\b/);
    expect(otpMatch).not.toBeNull();
    const otpCode = otpMatch![1];

    // Wrong OTP rejected
    const badOtp = await request(app)
      .post('/api/otp/verify')
      .send({ email: 'claire@example.com', code: '000000' });
    expect(badOtp.status).toBe(400);

    // Correct OTP returns verificationToken
    const goodOtp = await request(app)
      .post('/api/otp/verify')
      .send({ email: 'claire@example.com', code: otpCode });
    expect(goodOtp.status).toBe(200);
    const verificationToken = goodOtp.body.verificationToken as string;

    // 3. Create Group with Custom celebration & future draw date
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const createGroupRes = await request(app)
      .post('/api/groups')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        verificationToken,
        name: 'Team Barkada Exchange',
        celebrationType: 'Custom',
        customCelebrationName: 'Year-End Fiesta',
        celebrationDate: '2026-12-25',
        drawDate: futureDate,
        priceMinPhp: 300,
        priceMaxPhp: 500,
        welcomeMessage: 'Bring something fun and wrapped!',
      });
    expect(createGroupRes.status).toBe(201);
    const group = createGroupRes.body.group;
    expect(group.celebrationName).toBe('Year-End Fiesta');
    expect(group.groupCode).toMatch(/^WISH-/);

    // 4. Validate invalid vs valid Group Code
    const badCode = await request(app)
      .post('/api/groups/validate-code')
      .send({ code: 'WISH-NOPE99' });
    expect(badCode.status).toBe(404);
    expect(badCode.body.error).toBe('Not Existing code');

    const goodCode = await request(app)
      .post('/api/groups/validate-code')
      .send({ code: group.groupCode });
    expect(goodCode.status).toBe(200);
    expect(goodCode.body.group.name).toBe('Team Barkada Exchange');

    // 5. Participant 1 joins via Group Code; Participant 2 joins via Invite Link (no code)
    const p1Reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'marco', password: 'password123' });
    const p1Token = `token-${p1Reg.body.user.uid}`;

    const p1Join = await request(app)
      .post('/api/groups/join')
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ groupCode: group.groupCode });
    expect(p1Join.status).toBe(201);

    const invitePreview = await request(app).get(`/api/groups/invites/${group.inviteToken}`);
    expect(invitePreview.status).toBe(200);
    expect(invitePreview.body.group.welcomeMessage).toBe('Bring something fun and wrapped!');

    const p2Reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'sofia', password: 'password123' });
    const p2Token = `token-${p2Reg.body.user.uid}`;

    const p2Join = await request(app)
      .post('/api/groups/join')
      .set('Authorization', `Bearer ${p2Token}`)
      .send({ inviteToken: group.inviteToken });
    expect(p2Join.status).toBe(201);

    // 6. Participant cannot update group or send email invites (403)
    const forbiddenUpdate = await request(app)
      .patch(`/api/groups/${group.id}`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ drawManuallyEnabled: true });
    expect(forbiddenUpdate.status).toBe(403);

    // Admin can send email invites
    const emailInvites = await request(app)
      .post(`/api/groups/${group.id}/invites/email`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ emails: ['friend@example.com'] });
    expect(emailInvites.status).toBe(200);
    expect(emailInvites.body.sent).toEqual(['friend@example.com']);
    expect(sentEmails.length).toBe(2);

    // 7. Wishlists CRUD
    const wAdmin = await request(app)
      .post(`/api/groups/${group.id}/wishlists`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Scented Candle', notes: 'Vanilla', estimatedPricePhp: 450 });
    expect(wAdmin.status).toBe(201);

    await request(app)
      .post(`/api/groups/${group.id}/wishlists`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ title: 'Coffee Mug', notes: 'Matte black', estimatedPricePhp: 350 });

    await request(app)
      .post(`/api/groups/${group.id}/wishlists`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({ title: 'Desk Lamp', notes: 'Warm light', estimatedPricePhp: 499 });

    // 8. Draw is blocked before Draw Date
    const earlyDraw = await request(app)
      .post(`/api/groups/${group.id}/draw`)
      .set('Authorization', `Bearer ${p1Token}`);
    expect(earlyDraw.status).toBe(403);

    // Admin enables Draw manually
    const enableDraw = await request(app)
      .patch(`/api/groups/${group.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ drawManuallyEnabled: true });
    expect(enableDraw.status).toBe(200);

    // All 3 participants draw
    const dAdmin = await request(app)
      .post(`/api/groups/${group.id}/draw`)
      .set('Authorization', `Bearer ${adminToken}`);
    const dP1 = await request(app)
      .post(`/api/groups/${group.id}/draw`)
      .set('Authorization', `Bearer ${p1Token}`);
    const dP2 = await request(app)
      .post(`/api/groups/${group.id}/draw`)
      .set('Authorization', `Bearer ${p2Token}`);

    expect(dAdmin.status).toBe(200);
    expect(dP1.status).toBe(200);
    expect(dP2.status).toBe(200);

    // Verify no self-draw and recipient wishlist is returned
    expect(dAdmin.body.assignment.receiverUsername).not.toBe('admin_claire');
    expect(dP1.body.assignment.receiverUsername).not.toBe('marco');
    expect(dP2.body.assignment.receiverUsername).not.toBe('sofia');
    expect(dAdmin.body.assignment.wishlist.length).toBe(1);
    expect(dP1.body.assignment.wishlist.length).toBe(1);
    expect(dP2.body.assignment.wishlist.length).toBe(1);

    // Repeat draw is idempotent
    const dP1Again = await request(app)
      .post(`/api/groups/${group.id}/draw`)
      .set('Authorization', `Bearer ${p1Token}`);
    expect(dP1Again.body.assignment.receiverUsername).toBe(dP1.body.assignment.receiverUsername);

    // 9. Admin group details do NOT expose participant codeName
    const adminGroupView = await request(app)
      .get(`/api/groups/${group.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminGroupView.status).toBe(200);
    for (const m of adminGroupView.body.members) {
      expect(m.codeName).toBeUndefined();
    }

    // 10. Code Name edit is blocked (409) once draw has started
    const lateCodeName = await request(app)
      .patch(`/api/groups/${group.id}/members/me/codename`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ codeName: 'LateChange' });
    expect(lateCodeName.status).toBe(409);

    // 11. Venue Photos CRUD (Admin allowed, Participant 403)
    const sampleImg = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const forbiddenPhoto = await request(app)
      .post(`/api/groups/${group.id}/venue-photos`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ imageDataUrl: sampleImg, caption: 'Hack' });
    expect(forbiddenPhoto.status).toBe(403);

    const addPhoto = await request(app)
      .post(`/api/groups/${group.id}/venue-photos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ imageDataUrl: sampleImg, caption: 'Main Hall' });
    expect(addPhoto.status).toBe(201);
    const photoId = addPhoto.body.photo.id as string;

    const listPhotos = await request(app)
      .get(`/api/groups/${group.id}/venue-photos`)
      .set('Authorization', `Bearer ${p1Token}`);
    expect(listPhotos.status).toBe(200);
    expect(listPhotos.body.photos.length).toBe(1);

    const editPhoto = await request(app)
      .patch(`/api/groups/${group.id}/venue-photos/${photoId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ caption: 'Main Hall Updated' });
    expect(editPhoto.status).toBe(200);
    expect(editPhoto.body.photo.caption).toBe('Main Hall Updated');

    const delPhoto = await request(app)
      .delete(`/api/groups/${group.id}/venue-photos/${photoId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delPhoto.status).toBe(204);

    // 12. 5-wishlist-per-person limit (p1 already has 1 item -> add 4 more -> 6th fails with 400)
    for (let i = 2; i <= 5; i++) {
      const res = await request(app)
        .post(`/api/groups/${group.id}/wishlists`)
        .set('Authorization', `Bearer ${p1Token}`)
        .send({ title: `Wish #${i}` });
      expect(res.status).toBe(201);
      expect(res.body.count).toBe(i);
      expect(res.body.remaining).toBe(5 - i);
    }
    const sixthWish = await request(app)
      .post(`/api/groups/${group.id}/wishlists`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ title: 'Wish #6' });
    expect(sixthWish.status).toBe(400);
  });

  it('allows participant to edit Code Name before draw starts', async () => {
    const { app, sentEmails } = createTestHarness();

    const adminReg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'host1', codeName: 'OldAlias', password: 'password123', email: 'host1@example.com' });
    const adminToken = `token-${adminReg.body.user.uid}`;

    await request(app).post('/api/otp/send').send({ email: 'host1@example.com' });
    const otpCode = sentEmails[0].text.match(/\b(\d{6})\b/)![1];
    const otpVerify = await request(app).post('/api/otp/verify').send({ email: 'host1@example.com', code: otpCode });

    const groupRes = await request(app)
      .post('/api/groups')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        verificationToken: otpVerify.body.verificationToken,
        name: 'Pre-Draw Test',
        celebrationType: 'Christmas',
        celebrationDate: '2026-12-25',
        drawDate: new Date(Date.now() + 86400000).toISOString(),
        priceMinPhp: 300,
        priceMaxPhp: 500,
      });
    const groupId = groupRes.body.group.id;

    const updateRes = await request(app)
      .patch(`/api/groups/${groupId}/members/me/codename`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ codeName: 'NewFrosty' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.codeName).toBe('NewFrosty');

    const details = await request(app)
      .get(`/api/groups/${groupId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(details.body.myCodeName).toBe('NewFrosty');
  });
});
