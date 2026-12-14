import type { Firestore } from 'firebase-admin/firestore';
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

export class FirestoreRepository implements WishRepository {
  constructor(private readonly db: Firestore) {}

  async getUsernameMapping(usernameLower: string): Promise<UsernameMapping | null> {
    const snap = await this.db.collection('usernames').doc(usernameLower).get();
    return snap.exists ? (snap.data() as UsernameMapping) : null;
  }

  async createUserProfile(profile: UserProfile, authEmail: string): Promise<void> {
    const batch = this.db.batch();
    batch.set(this.db.collection('users').doc(profile.uid), profile);
    batch.set(this.db.collection('usernames').doc(profile.usernameLower), {
      uid: profile.uid,
      authEmail,
    });
    await batch.commit();
  }

  async getUserProfile(uid: string): Promise<UserProfile | null> {
    const snap = await this.db.collection('users').doc(uid).get();
    return snap.exists ? (snap.data() as UserProfile) : null;
  }

  async markUserEmailVerified(uid: string, email: string): Promise<void> {
    await this.db.collection('users').doc(uid).set({ email, emailVerified: true }, { merge: true });
  }

  async saveEmailOtp(emailKey: string, record: EmailOtpRecord): Promise<void> {
    await this.db.collection('emailOtps').doc(emailKey).set(record);
  }

  async getEmailOtp(emailKey: string): Promise<EmailOtpRecord | null> {
    const snap = await this.db.collection('emailOtps').doc(emailKey).get();
    return snap.exists ? (snap.data() as EmailOtpRecord) : null;
  }

  async updateEmailOtp(emailKey: string, patch: Partial<EmailOtpRecord>): Promise<void> {
    await this.db.collection('emailOtps').doc(emailKey).set(patch, { merge: true });
  }

  async createGroup(group: GroupRecord, adminMember: GroupMember): Promise<void> {
    const batch = this.db.batch();
    const groupRef = this.db.collection('groups').doc(group.id);
    batch.set(groupRef, group);
    batch.set(groupRef.collection('members').doc(adminMember.uid), adminMember);
    batch.set(
      this.db.collection('users').doc(adminMember.uid).collection('memberships').doc(group.id),
      { groupId: group.id, role: adminMember.role, joinedAt: adminMember.joinedAt },
    );
    await batch.commit();
  }

  async getGroupById(groupId: string): Promise<GroupRecord | null> {
    const snap = await this.db.collection('groups').doc(groupId).get();
    return snap.exists ? (snap.data() as GroupRecord) : null;
  }

  async getGroupByCode(groupCode: string): Promise<GroupRecord | null> {
    const upper = groupCode.trim().toUpperCase();
    const snap = await this.db.collection('groups').where('groupCode', '==', upper).limit(1).get();
    if (snap.empty) return null;
    return snap.docs[0].data() as GroupRecord;
  }

  async getGroupByInviteToken(inviteToken: string): Promise<GroupRecord | null> {
    const snap = await this.db
      .collection('groups')
      .where('inviteToken', '==', inviteToken)
      .limit(1)
      .get();
    if (snap.empty) return null;
    return snap.docs[0].data() as GroupRecord;
  }

  async updateGroup(groupId: string, patch: Partial<GroupRecord>): Promise<GroupRecord> {
    const ref = this.db.collection('groups').doc(groupId);
    await ref.set(patch, { merge: true });
    const snap = await ref.get();
    return snap.data() as GroupRecord;
  }

  async addMember(groupId: string, member: GroupMember): Promise<void> {
    const batch = this.db.batch();
    batch.set(this.db.collection('groups').doc(groupId).collection('members').doc(member.uid), member);
    batch.set(
      this.db.collection('users').doc(member.uid).collection('memberships').doc(groupId),
      { groupId, role: member.role, joinedAt: member.joinedAt },
    );
    await batch.commit();
  }

  async getMember(groupId: string, uid: string): Promise<GroupMember | null> {
    const snap = await this.db
      .collection('groups')
      .doc(groupId)
      .collection('members')
      .doc(uid)
      .get();
    return snap.exists ? (snap.data() as GroupMember) : null;
  }

  async listMembers(groupId: string): Promise<GroupMember[]> {
    const snap = await this.db.collection('groups').doc(groupId).collection('members').get();
    return snap.docs.map((d) => d.data() as GroupMember);
  }

  async listUserGroups(uid: string): Promise<UserGroupSummary[]> {
    const membershipSnaps = await this.db
      .collection('users')
      .doc(uid)
      .collection('memberships')
      .get();
    const summaries: UserGroupSummary[] = [];

    for (const doc of membershipSnaps.docs) {
      const { groupId } = doc.data() as { groupId: string };
      const [groupSnap, memberSnap] = await Promise.all([
        this.db.collection('groups').doc(groupId).get(),
        this.db.collection('groups').doc(groupId).collection('members').doc(uid).get(),
      ]);
      if (!groupSnap.exists || !memberSnap.exists) continue;
      const g = groupSnap.data() as GroupRecord;
      const member = memberSnap.data() as GroupMember;
      summaries.push({
        groupId: g.id,
        name: g.name,
        celebrationName: g.celebrationName,
        celebrationDate: g.celebrationDate,
        drawDate: g.drawDate,
        role: member.role,
        hasDrawn: member.hasDrawn,
      });
    }

    return summaries;
  }

  async updateMemberCodeName(groupId: string, uid: string, codeName: string): Promise<void> {
    const batch = this.db.batch();
    batch.set(
      this.db.collection('groups').doc(groupId).collection('members').doc(uid),
      { codeName },
      { merge: true },
    );
    batch.set(this.db.collection('users').doc(uid), { codeName }, { merge: true });
    await batch.commit();
  }

  async listVenuePhotos(groupId: string): Promise<VenuePhoto[]> {
    const snap = await this.db
      .collection('groups')
      .doc(groupId)
      .collection('venuePhotos')
      .get();
    return snap.docs
      .map((d) => d.data() as VenuePhoto)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async createVenuePhoto(photo: VenuePhoto): Promise<void> {
    await this.db
      .collection('groups')
      .doc(photo.groupId)
      .collection('venuePhotos')
      .doc(photo.id)
      .set(photo);
  }

  async getVenuePhoto(groupId: string, photoId: string): Promise<VenuePhoto | null> {
    const snap = await this.db
      .collection('groups')
      .doc(groupId)
      .collection('venuePhotos')
      .doc(photoId)
      .get();
    return snap.exists ? (snap.data() as VenuePhoto) : null;
  }

  async updateVenuePhoto(
    groupId: string,
    photoId: string,
    patch: Partial<Pick<VenuePhoto, 'imageDataUrl' | 'caption' | 'updatedAt'>>,
  ): Promise<VenuePhoto> {
    const ref = this.db
      .collection('groups')
      .doc(groupId)
      .collection('venuePhotos')
      .doc(photoId);
    await ref.set(patch, { merge: true });
    const snap = await ref.get();
    return snap.data() as VenuePhoto;
  }

  async deleteVenuePhoto(groupId: string, photoId: string): Promise<void> {
    await this.db
      .collection('groups')
      .doc(groupId)
      .collection('venuePhotos')
      .doc(photoId)
      .delete();
  }

  async listWishlistItems(groupId: string, ownerUid: string): Promise<WishlistItem[]> {
    const snap = await this.db
      .collection('groups')
      .doc(groupId)
      .collection('wishlists')
      .where('ownerUid', '==', ownerUid)
      .get();
    return snap.docs
      .map((d) => d.data() as WishlistItem)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async countWishlistItemsByGroup(groupId: string): Promise<Map<string, number>> {
    const snap = await this.db.collection('groups').doc(groupId).collection('wishlists').get();
    const counts = new Map<string, number>();
    for (const doc of snap.docs) {
      const item = doc.data() as WishlistItem;
      counts.set(item.ownerUid, (counts.get(item.ownerUid) ?? 0) + 1);
    }
    return counts;
  }

  async createWishlistItem(item: WishlistItem): Promise<void> {
    await this.db
      .collection('groups')
      .doc(item.groupId)
      .collection('wishlists')
      .doc(item.id)
      .set(item);
  }

  async getWishlistItem(groupId: string, itemId: string): Promise<WishlistItem | null> {
    const snap = await this.db
      .collection('groups')
      .doc(groupId)
      .collection('wishlists')
      .doc(itemId)
      .get();
    return snap.exists ? (snap.data() as WishlistItem) : null;
  }

  async updateWishlistItem(
    groupId: string,
    itemId: string,
    patch: Partial<Pick<WishlistItem, 'title' | 'notes' | 'estimatedPricePhp' | 'productUrl' | 'imageDataUrl' | 'updatedAt'>>,
  ): Promise<WishlistItem> {
    const ref = this.db.collection('groups').doc(groupId).collection('wishlists').doc(itemId);
    await ref.set(patch, { merge: true });
    const snap = await ref.get();
    return snap.data() as WishlistItem;
  }

  async deleteWishlistItem(groupId: string, itemId: string): Promise<void> {
    await this.db.collection('groups').doc(groupId).collection('wishlists').doc(itemId).delete();
  }

  async getAssignment(groupId: string, giverUid: string): Promise<DrawAssignment | null> {
    const snap = await this.db
      .collection('groups')
      .doc(groupId)
      .collection('assignments')
      .doc(giverUid)
      .get();
    return snap.exists ? (snap.data() as DrawAssignment) : null;
  }

  async executeAtomicDraw(
    groupId: string,
    giverUid: string,
    nowIso: string,
    generateMap: (memberUids: string[]) => Map<string, string>,
  ): Promise<DrawAssignment> {
    const groupRef = this.db.collection('groups').doc(groupId);
    const membersRef = groupRef.collection('members');
    const assignmentsRef = groupRef.collection('assignments');

    return this.db.runTransaction(async (tx) => {
      const groupSnap = await tx.get(groupRef);
      if (!groupSnap.exists) throw new Error('Group not found');

      const membersSnap = await tx.get(membersRef);
      const membersList = membersSnap.docs.map((d) => d.data() as GroupMember);
      const memberByUid = new Map(membersList.map((m) => [m.uid, m]));
      if (!memberByUid.has(giverUid)) {
        throw new Error('Not a member of this group');
      }

      const existingAssignmentsSnap = await tx.get(assignmentsRef);
      let myAssignment: DrawAssignment | undefined;

      if (existingAssignmentsSnap.empty) {
        const pairs = generateMap(membersList.map((m) => m.uid));
        for (const [gUid, rUid] of pairs.entries()) {
          const receiver = memberByUid.get(rUid)!;
          const isRequester = gUid === giverUid;
          const record: DrawAssignment = {
            giverUid: gUid,
            receiverUid: rUid,
            receiverUsername: receiver.username,
            receiverCodeName: receiver.codeName || receiver.username,
            revealed: isRequester,
            revealedAt: isRequester ? nowIso : null,
          };
          tx.set(assignmentsRef.doc(gUid), record);
          if (isRequester) {
            myAssignment = record;
          }
        }
        tx.set(groupRef, { drawLocked: true }, { merge: true });
        tx.set(membersRef.doc(giverUid), { hasDrawn: true, drawnAt: nowIso }, { merge: true });
        return myAssignment!;
      }

      const myRef = assignmentsRef.doc(giverUid);
      const mySnap = await tx.get(myRef);
      if (!mySnap.exists) {
        throw new Error('No assignment found for this participant.');
      }
      myAssignment = mySnap.data() as DrawAssignment;
      if (!myAssignment.revealed) {
        const updated: DrawAssignment = {
          ...myAssignment,
          revealed: true,
          revealedAt: nowIso,
        };
        tx.set(myRef, updated);
        tx.set(membersRef.doc(giverUid), { hasDrawn: true, drawnAt: nowIso }, { merge: true });
        return updated;
      }
      return myAssignment;
    });
  }
}
