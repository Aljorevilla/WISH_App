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
import type { WishRepository } from './repository.js';

export class InMemoryRepository implements WishRepository {
  private users = new Map<string, UserProfile>();
  private usernames = new Map<string, UsernameMapping>();
  private otps = new Map<string, EmailOtpRecord>();
  private groups = new Map<string, GroupRecord>();
  private members = new Map<string, Map<string, GroupMember>>();
  private wishlists = new Map<string, Map<string, WishlistItem>>();
  private venuePhotos = new Map<string, Map<string, VenuePhoto>>();
  private assignments = new Map<string, Map<string, DrawAssignment>>();

  async getUsernameMapping(usernameLower: string): Promise<UsernameMapping | null> {
    return this.usernames.get(usernameLower) ?? null;
  }

  async createUserProfile(profile: UserProfile, authEmail: string): Promise<void> {
    this.users.set(profile.uid, { ...profile });
    this.usernames.set(profile.usernameLower, { uid: profile.uid, authEmail });
  }

  async getUserProfile(uid: string): Promise<UserProfile | null> {
    const u = this.users.get(uid);
    return u ? { ...u } : null;
  }

  async markUserEmailVerified(uid: string, email: string): Promise<void> {
    const u = this.users.get(uid);
    if (u) {
      this.users.set(uid, { ...u, email, emailVerified: true });
    }
  }

  async saveEmailOtp(emailKey: string, record: EmailOtpRecord): Promise<void> {
    this.otps.set(emailKey, { ...record });
  }

  async getEmailOtp(emailKey: string): Promise<EmailOtpRecord | null> {
    const rec = this.otps.get(emailKey);
    return rec ? { ...rec } : null;
  }

  async updateEmailOtp(emailKey: string, patch: Partial<EmailOtpRecord>): Promise<void> {
    const rec = this.otps.get(emailKey);
    if (rec) {
      this.otps.set(emailKey, { ...rec, ...patch });
    }
  }

  async createGroup(group: GroupRecord, adminMember: GroupMember): Promise<void> {
    this.groups.set(group.id, { ...group });
    const memberMap = new Map<string, GroupMember>();
    memberMap.set(adminMember.uid, { ...adminMember });
    this.members.set(group.id, memberMap);
    this.wishlists.set(group.id, new Map());
    this.venuePhotos.set(group.id, new Map());
    this.assignments.set(group.id, new Map());
  }

  async getGroupById(groupId: string): Promise<GroupRecord | null> {
    const g = this.groups.get(groupId);
    return g ? { ...g } : null;
  }

  async getGroupByCode(groupCode: string): Promise<GroupRecord | null> {
    const upper = groupCode.trim().toUpperCase();
    for (const g of this.groups.values()) {
      if (g.groupCode.toUpperCase() === upper) return { ...g };
    }
    return null;
  }

  async getGroupByInviteToken(inviteToken: string): Promise<GroupRecord | null> {
    for (const g of this.groups.values()) {
      if (g.inviteToken === inviteToken) return { ...g };
    }
    return null;
  }

  async updateGroup(groupId: string, patch: Partial<GroupRecord>): Promise<GroupRecord> {
    const g = this.groups.get(groupId);
    if (!g) throw new Error('Group not found');
    const updated = { ...g, ...patch };
    this.groups.set(groupId, updated);
    return { ...updated };
  }

  async addMember(groupId: string, member: GroupMember): Promise<void> {
    const map = this.members.get(groupId) ?? new Map<string, GroupMember>();
    map.set(member.uid, { ...member });
    this.members.set(groupId, map);
  }

  async getMember(groupId: string, uid: string): Promise<GroupMember | null> {
    const m = this.members.get(groupId)?.get(uid);
    return m ? { ...m } : null;
  }

  async listMembers(groupId: string): Promise<GroupMember[]> {
    const map = this.members.get(groupId);
    if (!map) return [];
    return Array.from(map.values()).map((m) => ({ ...m }));
  }

  async listUserGroups(uid: string): Promise<UserGroupSummary[]> {
    const results: UserGroupSummary[] = [];
    for (const [groupId, map] of this.members.entries()) {
      const m = map.get(uid);
      if (!m) continue;
      const g = this.groups.get(groupId);
      if (!g) continue;
      results.push({
        groupId: g.id,
        name: g.name,
        celebrationName: g.celebrationName,
        celebrationDate: g.celebrationDate,
        drawDate: g.drawDate,
        role: m.role,
        hasDrawn: m.hasDrawn,
      });
    }
    return results;
  }

  async updateMemberCodeName(groupId: string, uid: string, codeName: string): Promise<void> {
    const member = this.members.get(groupId)?.get(uid);
    if (member) {
      this.members.get(groupId)!.set(uid, { ...member, codeName });
    }
    const user = this.users.get(uid);
    if (user) {
      this.users.set(uid, { ...user, codeName });
    }
  }

  async listVenuePhotos(groupId: string): Promise<VenuePhoto[]> {
    const map = this.venuePhotos.get(groupId);
    if (!map) return [];
    return Array.from(map.values())
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((p) => ({ ...p }));
  }

  async createVenuePhoto(photo: VenuePhoto): Promise<void> {
    const map = this.venuePhotos.get(photo.groupId) ?? new Map<string, VenuePhoto>();
    map.set(photo.id, { ...photo });
    this.venuePhotos.set(photo.groupId, map);
  }

  async getVenuePhoto(groupId: string, photoId: string): Promise<VenuePhoto | null> {
    const p = this.venuePhotos.get(groupId)?.get(photoId);
    return p ? { ...p } : null;
  }

  async updateVenuePhoto(
    groupId: string,
    photoId: string,
    patch: Partial<Pick<VenuePhoto, 'imageDataUrl' | 'caption' | 'updatedAt'>>,
  ): Promise<VenuePhoto> {
    const map = this.venuePhotos.get(groupId);
    const existing = map?.get(photoId);
    if (!map || !existing) throw new Error('Venue photo not found');
    const updated = { ...existing, ...patch };
    map.set(photoId, updated);
    return { ...updated };
  }

  async deleteVenuePhoto(groupId: string, photoId: string): Promise<void> {
    this.venuePhotos.get(groupId)?.delete(photoId);
  }

  async listWishlistItems(groupId: string, ownerUid: string): Promise<WishlistItem[]> {
    const map = this.wishlists.get(groupId);
    if (!map) return [];
    return Array.from(map.values())
      .filter((item) => item.ownerUid === ownerUid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((item) => ({ ...item }));
  }

  async countWishlistItemsByGroup(groupId: string): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    const map = this.wishlists.get(groupId);
    if (!map) return counts;
    for (const item of map.values()) {
      counts.set(item.ownerUid, (counts.get(item.ownerUid) ?? 0) + 1);
    }
    return counts;
  }

  async createWishlistItem(item: WishlistItem): Promise<void> {
    const map = this.wishlists.get(item.groupId) ?? new Map<string, WishlistItem>();
    map.set(item.id, { ...item });
    this.wishlists.set(item.groupId, map);
  }

  async getWishlistItem(groupId: string, itemId: string): Promise<WishlistItem | null> {
    const item = this.wishlists.get(groupId)?.get(itemId);
    return item ? { ...item } : null;
  }

  async updateWishlistItem(
    groupId: string,
    itemId: string,
    patch: Partial<Pick<WishlistItem, 'title' | 'notes' | 'estimatedPricePhp' | 'productUrl' | 'imageDataUrl' | 'updatedAt'>>,
  ): Promise<WishlistItem> {
    const map = this.wishlists.get(groupId);
    const existing = map?.get(itemId);
    if (!map || !existing) throw new Error('Wishlist item not found');
    const updated = { ...existing, ...patch };
    map.set(itemId, updated);
    return { ...updated };
  }

  async deleteWishlistItem(groupId: string, itemId: string): Promise<void> {
    this.wishlists.get(groupId)?.delete(itemId);
  }

  async getAssignment(groupId: string, giverUid: string): Promise<DrawAssignment | null> {
    const a = this.assignments.get(groupId)?.get(giverUid);
    return a ? { ...a } : null;
  }

  async executeAtomicDraw(
    groupId: string,
    giverUid: string,
    nowIso: string,
    generateMap: (memberUids: string[]) => Map<string, string>,
  ): Promise<DrawAssignment> {
    const group = this.groups.get(groupId);
    if (!group) throw new Error('Group not found');

    const memberMap = this.members.get(groupId);
    if (!memberMap || !memberMap.has(giverUid)) {
      throw new Error('Not a member of this group');
    }

    const assignmentMap = this.assignments.get(groupId) ?? new Map<string, DrawAssignment>();
    this.assignments.set(groupId, assignmentMap);

    // Lazy-generate all derangement pairings on first draw
    if (assignmentMap.size === 0) {
      const membersList = Array.from(memberMap.values());
      const memberByUid = new Map(membersList.map((m) => [m.uid, m]));
      const pairs = generateMap(membersList.map((m) => m.uid));
      for (const [gUid, rUid] of pairs.entries()) {
        const receiver = memberByUid.get(rUid)!;
        assignmentMap.set(gUid, {
          giverUid: gUid,
          receiverUid: rUid,
          receiverUsername: receiver.username,
          receiverCodeName: receiver.codeName || receiver.username,
          revealed: false,
          revealedAt: null,
        });
      }
      this.groups.set(groupId, { ...group, drawLocked: true });
    }

    const myAssignment = assignmentMap.get(giverUid);
    if (!myAssignment) {
      throw new Error('No assignment found for this participant.');
    }

    if (!myAssignment.revealed) {
      const updated: DrawAssignment = {
        ...myAssignment,
        revealed: true,
        revealedAt: nowIso,
      };
      assignmentMap.set(giverUid, updated);

      const member = memberMap.get(giverUid)!;
      memberMap.set(giverUid, { ...member, hasDrawn: true, drawnAt: nowIso });
      return { ...updated };
    }

    return { ...myAssignment };
  }
}
