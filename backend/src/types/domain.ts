export const CELEBRATION_PRESETS = [
  'Christmas',
  'Halloween',
  'New Year',
  "Valentine's Day",
  'Birthday',
  'Thanksgiving',
  'Anniversary',
  'Custom',
] as const;

export type CelebrationPreset = (typeof CELEBRATION_PRESETS)[number];

export interface UserProfile {
  uid: string;
  username: string;
  usernameLower: string;
  codeName: string;
  email: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export interface UsernameMapping {
  uid: string;
  authEmail: string;
}

export interface EmailOtpRecord {
  email: string;
  otpHash: string;
  salt: string;
  expiresAt: string;
  attempts: number;
  verified: boolean;
  createdAt: string;
}

export interface GroupRecord {
  id: string;
  name: string;
  isAnonymous: boolean;
  celebrationType: CelebrationPreset;
  celebrationName: string;
  celebrationDate: string;
  drawDate: string;
  drawManuallyEnabled: boolean;
  drawLocked: boolean;
  priceMinPhp: number;
  priceMaxPhp: number;
  welcomeMessage: string;
  eventPlaceName: string;
  eventLocation: string;
  groupCode: string;
  inviteToken: string;
  adminUid: string;
  createdAt: string;
}

export interface GroupMember {
  uid: string;
  username: string;
  codeName: string;
  role: 'admin' | 'participant';
  joinedAt: string;
  hasDrawn: boolean;
  drawnAt: string | null;
}

export interface WishlistItem {
  id: string;
  groupId: string;
  ownerUid: string;
  title: string;
  notes: string;
  estimatedPricePhp: number | null;
  productUrl: string | null;
  imageDataUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VenuePhoto {
  id: string;
  groupId: string;
  imageDataUrl: string;
  caption: string;
  createdAt: string;
  updatedAt: string;
}

export interface DrawAssignment {
  giverUid: string;
  receiverUid: string;
  receiverUsername: string;
  receiverCodeName: string;
  revealed: boolean;
  revealedAt: string | null;
}

export interface GroupPreview {
  id: string;
  name: string;
  isAnonymous: boolean;
  celebrationName: string;
  celebrationDate: string;
  drawDate: string;
  priceMinPhp: number;
  priceMaxPhp: number;
  welcomeMessage: string;
  eventPlaceName: string;
  eventLocation: string;
  drawLocked: boolean;
}

export interface UserGroupSummary {
  groupId: string;
  name: string;
  celebrationName: string;
  celebrationDate: string;
  drawDate: string;
  role: 'admin' | 'participant';
  hasDrawn: boolean;
}
