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

export interface UserGroupSummary {
  groupId: string;
  name: string;
  celebrationName: string;
  celebrationDate: string;
  drawDate: string;
  role: 'admin' | 'participant';
  hasDrawn: boolean;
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
  eventPlaceName?: string;
  eventLocation?: string;
  drawLocked: boolean;
}

export interface GroupRecord extends GroupPreview {
  celebrationType: CelebrationPreset;
  drawManuallyEnabled: boolean;
  groupCode: string;
  inviteToken: string;
  adminUid: string;
  createdAt: string;
}

export interface MemberSummary {
  uid: string;
  username: string;
  displayName: string;
  role: 'admin' | 'participant';
  joinedAt: string;
  hasDrawn: boolean;
  wishlistCount: number;
}

export interface VenuePhoto {
  id: string;
  groupId: string;
  imageDataUrl: string;
  caption: string;
  createdAt: string;
  updatedAt: string;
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

export interface DrawAssignmentPayload {
  receiverUid: string;
  receiverUsername: string;
  receiverCodeName: string;
  receiverDisplayName: string;
  revealedAt: string | null;
  wishlist: WishlistItem[];
}

export interface DrawStatusResponse {
  canDraw: boolean;
  drawDate: string;
  drawManuallyEnabled: boolean;
  drawLocked: boolean;
  participantCount: number;
  hasDrawn: boolean;
  assignment: DrawAssignmentPayload | null;
}
