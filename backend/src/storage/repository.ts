import type {
  DrawAssignment,
  EmailOtpRecord,
  GroupMember,
  GroupRecord,
  UserGroupSummary,
  UsernameMapping,
  UserProfile,
  VenuePhoto,
  WishlistItem,
} from '../types/domain.js';

export interface AuthProvider {
  createUser(params: { email: string; password: string; displayName: string }): Promise<{ uid: string }>;
  verifyIdToken(idToken: string): Promise<{ uid: string; email?: string }>;
}

export interface WishRepository {
  // Users & usernames
  getUsernameMapping(usernameLower: string): Promise<UsernameMapping | null>;
  createUserProfile(profile: UserProfile, authEmail: string): Promise<void>;
  getUserProfile(uid: string): Promise<UserProfile | null>;
  markUserEmailVerified(uid: string, email: string): Promise<void>;

  // Email OTPs
  saveEmailOtp(emailKey: string, record: EmailOtpRecord): Promise<void>;
  getEmailOtp(emailKey: string): Promise<EmailOtpRecord | null>;
  updateEmailOtp(emailKey: string, patch: Partial<EmailOtpRecord>): Promise<void>;

  // Groups & Members
  createGroup(group: GroupRecord, adminMember: GroupMember): Promise<void>;
  getGroupById(groupId: string): Promise<GroupRecord | null>;
  getGroupByCode(groupCode: string): Promise<GroupRecord | null>;
  getGroupByInviteToken(inviteToken: string): Promise<GroupRecord | null>;
  updateGroup(groupId: string, patch: Partial<GroupRecord>): Promise<GroupRecord>;

  addMember(groupId: string, member: GroupMember): Promise<void>;
  getMember(groupId: string, uid: string): Promise<GroupMember | null>;
  listMembers(groupId: string): Promise<GroupMember[]>;
  listUserGroups(uid: string): Promise<UserGroupSummary[]>;
  updateMemberCodeName(groupId: string, uid: string, codeName: string): Promise<void>;

  // Venue Photos
  listVenuePhotos(groupId: string): Promise<VenuePhoto[]>;
  createVenuePhoto(photo: VenuePhoto): Promise<void>;
  getVenuePhoto(groupId: string, photoId: string): Promise<VenuePhoto | null>;
  updateVenuePhoto(
    groupId: string,
    photoId: string,
    patch: Partial<Pick<VenuePhoto, 'imageDataUrl' | 'caption' | 'updatedAt'>>,
  ): Promise<VenuePhoto>;
  deleteVenuePhoto(groupId: string, photoId: string): Promise<void>;

  // Wishlists
  listWishlistItems(groupId: string, ownerUid: string): Promise<WishlistItem[]>;
  countWishlistItemsByGroup(groupId: string): Promise<Map<string, number>>;
  createWishlistItem(item: WishlistItem): Promise<void>;
  getWishlistItem(groupId: string, itemId: string): Promise<WishlistItem | null>;
  updateWishlistItem(
    groupId: string,
    itemId: string,
    patch: Partial<Pick<WishlistItem, 'title' | 'notes' | 'estimatedPricePhp' | 'productUrl' | 'imageDataUrl' | 'updatedAt'>>,
  ): Promise<WishlistItem>;
  deleteWishlistItem(groupId: string, itemId: string): Promise<void>;

  // Assignments & Atomic Draw
  getAssignment(groupId: string, giverUid: string): Promise<DrawAssignment | null>;
  executeAtomicDraw(
    groupId: string,
    giverUid: string,
    nowIso: string,
    generateMap: (memberUids: string[]) => Map<string, string>,
  ): Promise<DrawAssignment>;
}
