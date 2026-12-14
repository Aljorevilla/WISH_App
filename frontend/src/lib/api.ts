import { auth } from './firebase';
import type {
  CelebrationPreset,
  DrawAssignmentPayload,
  DrawStatusResponse,
  GroupPreview,
  GroupRecord,
  MemberSummary,
  UserGroupSummary,
  UserProfile,
  VenuePhoto,
  WishlistItem,
} from '../types';

function resolveApiBase(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
  if (
    typeof window !== 'undefined' &&
    configured.includes('localhost') &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    // When accessed from a mobile phone on the same Wi-Fi LAN, route via Vite's /api proxy
    return '/api';
  }
  return configured;
}

const API_BASE = resolveApiBase();

async function request<T>(path: string, options: RequestInit = {}, authenticated = false): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (authenticated) {
    const user = auth.currentUser;
    if (!user) throw new Error('You must be logged in.');
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  register(payload: { username: string; codeName: string; password: string; email?: string }) {
    return request<{ user: UserProfile; authEmail: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  resolveUsername(username: string) {
    return request<{ authEmail: string }>('/auth/resolve-username', {
      method: 'POST',
      body: JSON.stringify({ username }),
    });
  },
  me() {
    return request<{ user: UserProfile; groups: UserGroupSummary[] }>('/auth/me', {}, true);
  },

  // Email OTP (Admin group creation)
  sendOtp(email: string) {
    return request<{ sent: boolean; message: string; expiresAt: string }>('/otp/send', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },
  verifyOtp(email: string, code: string) {
    return request<{ verified: boolean; email: string; verificationToken: string }>('/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
  },

  // Groups & Invites
  validateGroupCode(code: string) {
    return request<{ exists: boolean; group: GroupPreview }>('/groups/validate-code', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },
  getInvitePreview(token: string) {
    return request<{ group: GroupPreview }>(`/groups/invites/${encodeURIComponent(token)}`);
  },
  createGroup(payload: {
    verificationToken: string;
    isAnonymous: boolean;
    name: string;
    celebrationType: CelebrationPreset;
    customCelebrationName?: string;
    celebrationDate: string;
    drawDate: string;
    priceMinPhp: number;
    priceMaxPhp: number;
    welcomeMessage: string;
    eventPlaceName?: string;
    eventLocation?: string;
  }) {
    return request<{ group: GroupRecord; inviteUrl: string }>(
      '/groups',
      { method: 'POST', body: JSON.stringify(payload) },
      true,
    );
  },
  joinGroup(payload: { groupCode?: string; inviteToken?: string }) {
    return request<{ joined: boolean; alreadyMember: boolean; groupId: string; role: 'admin' | 'participant' }>(
      '/groups/join',
      { method: 'POST', body: JSON.stringify(payload) },
      true,
    );
  },
  getGroupDetails(groupId: string) {
    return request<{
      group: GroupRecord;
      role: 'admin' | 'participant';
      myCodeName: string;
      inviteUrl: string;
      members: MemberSummary[];
    }>(`/groups/${groupId}`, {}, true);
  },
  updateMyCodeName(groupId: string, codeName: string) {
    return request<{ codeName: string }>(
      `/groups/${groupId}/members/me/codename`,
      { method: 'PATCH', body: JSON.stringify({ codeName }) },
      true,
    );
  },
  listVenuePhotos(groupId: string) {
    return request<{ photos: VenuePhoto[]; maxPhotos: number }>(
      `/groups/${groupId}/venue-photos`,
      {},
      true,
    );
  },
  addVenuePhoto(groupId: string, payload: { imageDataUrl: string; caption?: string }) {
    return request<{ photo: VenuePhoto }>(
      `/groups/${groupId}/venue-photos`,
      { method: 'POST', body: JSON.stringify(payload) },
      true,
    );
  },
  updateVenuePhoto(
    groupId: string,
    photoId: string,
    payload: Partial<{ imageDataUrl: string; caption: string }>,
  ) {
    return request<{ photo: VenuePhoto }>(
      `/groups/${groupId}/venue-photos/${photoId}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true,
    );
  },
  deleteVenuePhoto(groupId: string, photoId: string) {
    return request<void>(`/groups/${groupId}/venue-photos/${photoId}`, { method: 'DELETE' }, true);
  },
  updateGroup(
    groupId: string,
    payload: Partial<{
      isAnonymous: boolean;
      name: string;
      celebrationType: CelebrationPreset;
      customCelebrationName: string;
      celebrationDate: string;
      drawDate: string;
      drawManuallyEnabled: boolean;
      priceMinPhp: number;
      priceMaxPhp: number;
      welcomeMessage: string;
      eventPlaceName: string;
      eventLocation: string;
    }>,
  ) {
    return request<{ group: GroupRecord }>(
      `/groups/${groupId}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true,
    );
  },
  sendEmailInvites(groupId: string, emails: string[]) {
    return request<{ sent: string[]; failed: { email: string; reason: string }[]; inviteUrl: string }>(
      `/groups/${groupId}/invites/email`,
      { method: 'POST', body: JSON.stringify({ emails }) },
      true,
    );
  },

  // Wishlists
  listMyWishlist(groupId: string) {
    return request<{ items: WishlistItem[] }>(`/groups/${groupId}/wishlists/me`, {}, true);
  },
  addWishlistItem(
    groupId: string,
    payload: {
      title: string;
      notes?: string;
      estimatedPricePhp?: number | null;
      productUrl?: string | null;
      imageDataUrl?: string | null;
    },
  ) {
    return request<{ item: WishlistItem; count: number; remaining: number; maxWishlists: number }>(
      `/groups/${groupId}/wishlists`,
      { method: 'POST', body: JSON.stringify(payload) },
      true,
    );
  },
  updateWishlistItem(
    groupId: string,
    itemId: string,
    payload: Partial<{
      title: string;
      notes: string;
      estimatedPricePhp: number | null;
      productUrl: string | null;
      imageDataUrl: string | null;
    }>,
  ) {
    return request<{ item: WishlistItem }>(
      `/groups/${groupId}/wishlists/${itemId}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true,
    );
  },
  deleteWishlistItem(groupId: string, itemId: string) {
    return request<void>(`/groups/${groupId}/wishlists/${itemId}`, { method: 'DELETE' }, true);
  },

  // Draw
  getDrawStatus(groupId: string) {
    return request<DrawStatusResponse>(`/groups/${groupId}/draw/status`, {}, true);
  },
  performDraw(groupId: string) {
    return request<{ assignment: DrawAssignmentPayload }>(
      `/groups/${groupId}/draw`,
      { method: 'POST' },
      true,
    );
  },
};
