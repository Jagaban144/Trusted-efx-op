import {
  DocumentData,
  DocumentSnapshot,
  QueryConstraint,
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Checkin,
  CurrencyCode,
  CustomMilestone,
  LIMITS,
  RecoveryWorkspace,
  ResetLog,
  SupportContact,
  Tracker,
  UserProfile,
} from '../types/recovery';
import { createSeedWorkspace } from '../utils/seedData';
import { OperationType, db, handleFirestoreError } from './firebase';

const LOCAL_STORAGE_KEY = 'clearpath_recovery_workspace_v1';

export const CHECKINS_PAGE_SIZE = 20;
export const RESETS_PAGE_SIZE = 10;
export const MILESTONES_LIMIT = 50;
export const CONTACTS_LIMIT = 50;
export const TRACKERS_LIMIT = 25;

export interface PaginatedResult<T> {
  items: T[];
  lastDoc: DocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export interface CloudBootstrapResult {
  profile: UserProfile;
  trackers: Tracker[];
  activeCheckins: PaginatedResult<Checkin>;
  activeMilestones: CustomMilestone[];
}

export function loadLocalWorkspace(): RecoveryWorkspace {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedWorkspace();
      saveLocalWorkspace(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as RecoveryWorkspace;
    if (!parsed || !Array.isArray(parsed.trackers) || !parsed.profile) {
      const seed = createSeedWorkspace();
      saveLocalWorkspace(seed);
      return seed;
    }
    // Backfill longestPastStreakDays for existing local previews saved before migration
    const migratedTrackers = parsed.trackers.map((t) => {
      if (typeof t.longestPastStreakDays === 'number') return t;
      const pastMax = (parsed.resets ?? [])
        .filter((r) => r.trackerId === t.id)
        .reduce((max, r) => Math.max(max, Math.floor(r.streakDays || 0)), 0);
      return { ...t, longestPastStreakDays: pastMax };
    });
    return { ...parsed, trackers: migratedTrackers };
  } catch {
    return createSeedWorkspace();
  }
}

export function saveLocalWorkspace(workspace: RecoveryWorkspace): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(workspace));
  } catch {
    // Ignore storage quota issues in restricted preview environments
  }
}

function clamp(str: string, max: number): string {
  return str.slice(0, max);
}

function clampTriggers(triggers: string[]): string[] {
  return triggers
    .map((t) => clamp(t.trim(), LIMITS.triggerLen))
    .filter(Boolean)
    .slice(0, LIMITS.maxTriggers);
}

function mapTrackerDoc(id: string, uid: string, data: DocumentData): Tracker {
  return {
    id,
    ownerId: uid,
    name: String(data.name ?? ''),
    category: data.category,
    startDateIso: String(data.startDateIso ?? new Date().toISOString()),
    dailyCost: Number(data.dailyCost ?? 0),
    dailyHours: Number(data.dailyHours ?? 0),
    currency: (data.currency ?? 'USD') as CurrencyCode,
    motivation: String(data.motivation ?? ''),
    longestPastStreakDays: Math.max(0, Math.floor(Number(data.longestPastStreakDays ?? 0))),
  };
}

function mapCheckinDoc(id: string, uid: string, data: DocumentData): Checkin {
  return {
    id,
    ownerId: uid,
    trackerId: String(data.trackerId ?? ''),
    dateKey: String(data.dateKey ?? ''),
    mood: data.mood,
    urgeLevel: Number(data.urgeLevel ?? 0),
    triggers: Array.isArray(data.triggers) ? data.triggers.map(String) : [],
    note: String(data.note ?? ''),
    pledged: Boolean(data.pledged),
  };
}

function mapResetDoc(id: string, uid: string, data: DocumentData): ResetLog {
  return {
    id,
    ownerId: uid,
    trackerId: String(data.trackerId ?? ''),
    previousStartIso: String(data.previousStartIso ?? ''),
    resetAtIso: String(data.resetAtIso ?? ''),
    streakDays: Number(data.streakDays ?? 0),
    note: String(data.note ?? ''),
  };
}

function mapMilestoneDoc(id: string, uid: string, data: DocumentData): CustomMilestone {
  return {
    id,
    ownerId: uid,
    trackerId: String(data.trackerId ?? ''),
    title: String(data.title ?? ''),
    targetDays: Number(data.targetDays ?? 1),
    rewardNote: String(data.rewardNote ?? ''),
  };
}

function mapContactDoc(id: string, uid: string, data: DocumentData): SupportContact {
  return {
    id,
    ownerId: uid,
    name: String(data.name ?? ''),
    role: data.role,
    phone: String(data.phone ?? ''),
    note: String(data.note ?? ''),
  };
}

// --- Scoped, Ordered, Deterministically Paginated Reads ---

export async function fetchCheckinsPage(
  uid: string,
  trackerId: string,
  cursor?: DocumentSnapshot<DocumentData> | null,
  pageSize: number = CHECKINS_PAGE_SIZE
): Promise<PaginatedResult<Checkin>> {
  const path = `users/${uid}/checkins`;
  try {
    const constraints: QueryConstraint[] = [
      where('ownerId', '==', uid),
      where('trackerId', '==', trackerId),
      orderBy('dateKey', 'desc'),
      orderBy(documentId(), 'desc'),
    ];
    if (cursor) {
      constraints.push(startAfter(cursor));
    }
    // Request pageSize + 1 to detect whether older pages exist without an extra count query
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

    return {
      items: pageDocs.map((d) => mapCheckinDoc(d.id, uid, d.data())),
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchResetsPage(
  uid: string,
  trackerId: string,
  cursor?: DocumentSnapshot<DocumentData> | null,
  pageSize: number = RESETS_PAGE_SIZE
): Promise<PaginatedResult<ResetLog>> {
  const path = `users/${uid}/resets`;
  try {
    const constraints: QueryConstraint[] = [
      where('ownerId', '==', uid),
      where('trackerId', '==', trackerId),
      orderBy('resetAtIso', 'desc'),
      orderBy(documentId(), 'desc'),
    ];
    if (cursor) {
      constraints.push(startAfter(cursor));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

    return {
      items: pageDocs.map((d) => mapResetDoc(d.id, uid, d.data())),
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchTrackerMilestones(
  uid: string,
  trackerId: string
): Promise<CustomMilestone[]> {
  const path = `users/${uid}/customMilestones`;
  try {
    const snap = await getDocs(
      query(
        collection(db, path),
        where('ownerId', '==', uid),
        where('trackerId', '==', trackerId),
        limit(MILESTONES_LIMIT)
      )
    );
    return snap.docs.map((d) => mapMilestoneDoc(d.id, uid, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSupportContacts(uid: string): Promise<SupportContact[]> {
  const path = `users/${uid}/contacts`;
  try {
    const snap = await getDocs(
      query(collection(db, path), where('ownerId', '==', uid), limit(CONTACTS_LIMIT))
    );
    return snap.docs.map((d) => mapContactDoc(d.id, uid, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Lightweight boot: reads ONLY profile, trackers, and active tracker's first page of check-ins + milestones.
// Contacts and reset history are lazy-loaded only when the user opens Support or Journal.
export async function fetchCloudBootstrap(
  uid: string,
  authDisplayName: string,
  authEmail: string
): Promise<CloudBootstrapResult | null> {
  const userPath = `users/${uid}`;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) {
      return null;
    }
    const profileData = userSnap.data() as UserProfile;

    const trackersSnap = await getDocs(
      query(collection(db, `users/${uid}/trackers`), where('ownerId', '==', uid), limit(TRACKERS_LIMIT))
    );
    const trackers = trackersSnap.docs.map((d) => mapTrackerDoc(d.id, uid, d.data()));
    const activeTrackerId =
      trackers.find((t) => t.id === profileData.activeTrackerId)?.id ?? trackers[0]?.id ?? '';

    const [activeCheckins, activeMilestones] = activeTrackerId
      ? await Promise.all([
          fetchCheckinsPage(uid, activeTrackerId, null, CHECKINS_PAGE_SIZE),
          fetchTrackerMilestones(uid, activeTrackerId),
        ])
      : [{ items: [], lastDoc: null, hasMore: false }, []];

    return {
      profile: {
        ownerId: uid,
        displayName: profileData.displayName || authDisplayName || 'Member',
        email: profileData.email || authEmail || '',
        currency: (profileData.currency ?? 'USD') as CurrencyCode,
        activeTrackerId,
      },
      trackers,
      activeCheckins,
      activeMilestones,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

// On-demand bounded export fetch so full backup reads only happen when explicitly requested
export async function fetchCloudExportWorkspace(
  uid: string,
  profile: UserProfile,
  trackers: Tracker[]
): Promise<RecoveryWorkspace> {
  const path = `users/${uid}`;
  try {
    const [checkinsSnap, resetsSnap, milestonesSnap, contactsSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, `users/${uid}/checkins`),
          where('ownerId', '==', uid),
          orderBy('dateKey', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(500)
        )
      ),
      getDocs(
        query(
          collection(db, `users/${uid}/resets`),
          where('ownerId', '==', uid),
          orderBy('resetAtIso', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(200)
        )
      ),
      getDocs(
        query(collection(db, `users/${uid}/customMilestones`), where('ownerId', '==', uid), limit(200))
      ),
      getDocs(
        query(collection(db, `users/${uid}/contacts`), where('ownerId', '==', uid), limit(CONTACTS_LIMIT))
      ),
    ]);

    return {
      profile,
      trackers,
      checkins: checkinsSnap.docs.map((d) => mapCheckinDoc(d.id, uid, d.data())),
      resets: resetsSnap.docs.map((d) => mapResetDoc(d.id, uid, d.data())),
      customMilestones: milestonesSnap.docs.map((d) => mapMilestoneDoc(d.id, uid, d.data())),
      contacts: contactsSnap.docs.map((d) => mapContactDoc(d.id, uid, d.data())),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Atomic Batched Writes ---

export async function provisionNewCloudUser(
  uid: string,
  displayName: string,
  email: string,
  seedWorkspace?: RecoveryWorkspace
): Promise<RecoveryWorkspace> {
  const safeName = clamp((displayName || 'Member').trim() || 'Member', LIMITS.displayName);
  const safeEmail = clamp(email || 'member@example.com', LIMITS.email);

  const source = seedWorkspace ?? createSeedWorkspace();
  const trackers: Tracker[] = source.trackers.slice(0, 5).map((t) => {
    const pastMax = source.resets
      .filter((r) => r.trackerId === t.id)
      .reduce((max, r) => Math.max(max, Math.floor(r.streakDays || 0)), Math.floor(t.longestPastStreakDays ?? 0));
    return {
      ...t,
      ownerId: uid,
      longestPastStreakDays: pastMax,
    };
  });
  const activeTrackerId = trackers[0]?.id ?? '';

  const profile: UserProfile = {
    ownerId: uid,
    displayName: safeName,
    email: safeEmail,
    currency: source.profile.currency || 'USD',
    activeTrackerId,
  };

  try {
    // Batch 1: Profile + trackers together so existsAfter(activeTrackerId) succeeds atomically
    const baseBatch = writeBatch(db);
    baseBatch.set(doc(db, 'users', uid), {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const t of trackers) {
      baseBatch.set(doc(db, `users/${uid}/trackers`, t.id), {
        ownerId: uid,
        name: clamp(t.name.trim(), LIMITS.trackerName),
        category: t.category,
        startDateIso: t.startDateIso,
        dailyCost: t.dailyCost,
        dailyHours: t.dailyHours,
        currency: t.currency,
        motivation: clamp(t.motivation, LIMITS.motivation),
        longestPastStreakDays: t.longestPastStreakDays,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await baseBatch.commit();

    const trackerIds = new Set(trackers.map((t) => t.id));
    const checkins = source.checkins
      .filter((c) => trackerIds.has(c.trackerId))
      .slice(0, 10)
      .map((c) => ({ ...c, ownerId: uid }));
    const resets = source.resets
      .filter((r) => trackerIds.has(r.trackerId))
      .slice(0, 5)
      .map((r) => ({ ...r, ownerId: uid }));
    const customMilestones = source.customMilestones
      .filter((m) => trackerIds.has(m.trackerId))
      .slice(0, 10)
      .map((m) => ({ ...m, ownerId: uid }));
    const contacts = source.contacts.slice(0, 5).map((ct) => ({ ...ct, ownerId: uid }));

    // Batch 2: Dependent seed documents committed after trackers exist
    if (checkins.length || resets.length || customMilestones.length || contacts.length) {
      const childBatch = writeBatch(db);
      for (const c of checkins) {
        childBatch.set(doc(db, `users/${uid}/checkins`, c.id), {
          ownerId: uid,
          trackerId: c.trackerId,
          dateKey: c.dateKey,
          mood: c.mood,
          urgeLevel: c.urgeLevel,
          triggers: clampTriggers(c.triggers),
          note: clamp(c.note, LIMITS.note),
          pledged: c.pledged,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const r of resets) {
        childBatch.set(doc(db, `users/${uid}/resets`, r.id), {
          ownerId: uid,
          trackerId: r.trackerId,
          previousStartIso: r.previousStartIso,
          resetAtIso: r.resetAtIso,
          streakDays: r.streakDays,
          note: clamp(r.note, LIMITS.resetNote),
          createdAt: serverTimestamp(),
        });
      }
      for (const m of customMilestones) {
        childBatch.set(doc(db, `users/${uid}/customMilestones`, m.id), {
          ownerId: uid,
          trackerId: m.trackerId,
          title: clamp(m.title.trim(), LIMITS.milestoneTitle),
          targetDays: m.targetDays,
          rewardNote: clamp(m.rewardNote, LIMITS.milestoneReward),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const ct of contacts) {
        childBatch.set(doc(db, `users/${uid}/contacts`, ct.id), {
          ownerId: uid,
          name: clamp(ct.name.trim(), LIMITS.contactName),
          role: ct.role,
          phone: clamp(ct.phone, LIMITS.contactPhone),
          note: clamp(ct.note, LIMITS.contactNote),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await childBatch.commit();
    }

    return {
      profile,
      trackers,
      checkins,
      resets,
      customMilestones,
      contacts,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function cloudUpdateProfile(
  uid: string,
  patch: Partial<Pick<UserProfile, 'displayName' | 'currency' | 'activeTrackerId'>>
) {
  const path = `users/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.displayName !== undefined) {
      clean.displayName = clamp(patch.displayName.trim(), LIMITS.displayName);
    }
    if (patch.currency !== undefined) clean.currency = patch.currency;
    if (patch.activeTrackerId !== undefined) clean.activeTrackerId = patch.activeTrackerId;
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Atomic batch: creates tracker AND switches profile.activeTrackerId in one round trip
export async function cloudCreateTrackerAndActivate(uid: string, tracker: Tracker) {
  const path = `users/${uid}/trackers/${tracker.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, `users/${uid}/trackers`, tracker.id), {
      ownerId: uid,
      name: clamp(tracker.name.trim(), LIMITS.trackerName),
      category: tracker.category,
      startDateIso: tracker.startDateIso,
      dailyCost: tracker.dailyCost,
      dailyHours: tracker.dailyHours,
      currency: tracker.currency,
      motivation: clamp(tracker.motivation, LIMITS.motivation),
      longestPastStreakDays: Math.max(0, Math.floor(tracker.longestPastStreakDays)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      activeTrackerId: tracker.id,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudUpdateTracker(uid: string, tracker: Tracker) {
  const path = `users/${uid}/trackers/${tracker.id}`;
  try {
    await updateDoc(doc(db, `users/${uid}/trackers`, tracker.id), {
      name: clamp(tracker.name.trim(), LIMITS.trackerName),
      category: tracker.category,
      startDateIso: tracker.startDateIso,
      dailyCost: tracker.dailyCost,
      dailyHours: tracker.dailyHours,
      currency: tracker.currency,
      motivation: clamp(tracker.motivation, LIMITS.motivation),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Atomic batch: deletes tracker AND updates profile.activeTrackerId if it pointed to the deleted tracker
export async function cloudDeleteTrackerAndSwitch(
  uid: string,
  trackerId: string,
  nextActiveTrackerId: string | null
) {
  const path = `users/${uid}/trackers/${trackerId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, `users/${uid}/trackers`, trackerId));
    if (nextActiveTrackerId !== null) {
      batch.update(doc(db, 'users', uid), {
        activeTrackerId: nextActiveTrackerId,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudSaveCheckin(uid: string, checkin: Checkin, isNew: boolean) {
  const path = `users/${uid}/checkins/${checkin.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, `users/${uid}/checkins`, checkin.id), {
        ownerId: uid,
        trackerId: checkin.trackerId,
        dateKey: checkin.dateKey,
        mood: checkin.mood,
        urgeLevel: checkin.urgeLevel,
        triggers: clampTriggers(checkin.triggers),
        note: clamp(checkin.note, LIMITS.note),
        pledged: checkin.pledged,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, `users/${uid}/checkins`, checkin.id), {
        dateKey: checkin.dateKey,
        mood: checkin.mood,
        urgeLevel: checkin.urgeLevel,
        triggers: clampTriggers(checkin.triggers),
        note: clamp(checkin.note, LIMITS.note),
        pledged: checkin.pledged,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function cloudDeleteCheckin(uid: string, checkinId: string) {
  const path = `users/${uid}/checkins/${checkinId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/checkins`, checkinId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Atomic batch: writes reset log, restarts startDateIso, and monotonically updates longestPastStreakDays
export async function cloudLogReset(
  uid: string,
  reset: ResetLog,
  newStartIso: string,
  nextLongestPastStreakDays: number
) {
  const path = `users/${uid}/resets/${reset.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, `users/${uid}/resets`, reset.id), {
      ownerId: uid,
      trackerId: reset.trackerId,
      previousStartIso: reset.previousStartIso,
      resetAtIso: reset.resetAtIso,
      streakDays: reset.streakDays,
      note: clamp(reset.note, LIMITS.resetNote),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, `users/${uid}/trackers`, reset.trackerId), {
      startDateIso: newStartIso,
      longestPastStreakDays: Math.max(0, Math.floor(nextLongestPastStreakDays)),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudSaveMilestone(uid: string, milestone: CustomMilestone, isNew: boolean) {
  const path = `users/${uid}/customMilestones/${milestone.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, `users/${uid}/customMilestones`, milestone.id), {
        ownerId: uid,
        trackerId: milestone.trackerId,
        title: clamp(milestone.title.trim(), LIMITS.milestoneTitle),
        targetDays: milestone.targetDays,
        rewardNote: clamp(milestone.rewardNote, LIMITS.milestoneReward),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, `users/${uid}/customMilestones`, milestone.id), {
        title: clamp(milestone.title.trim(), LIMITS.milestoneTitle),
        targetDays: milestone.targetDays,
        rewardNote: clamp(milestone.rewardNote, LIMITS.milestoneReward),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function cloudDeleteMilestone(uid: string, milestoneId: string) {
  const path = `users/${uid}/customMilestones/${milestoneId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/customMilestones`, milestoneId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudSaveContact(uid: string, contact: SupportContact, isNew: boolean) {
  const path = `users/${uid}/contacts/${contact.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, `users/${uid}/contacts`, contact.id), {
        ownerId: uid,
        name: clamp(contact.name.trim(), LIMITS.contactName),
        role: contact.role,
        phone: clamp(contact.phone, LIMITS.contactPhone),
        note: clamp(contact.note, LIMITS.contactNote),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, `users/${uid}/contacts`, contact.id), {
        name: clamp(contact.name.trim(), LIMITS.contactName),
        role: contact.role,
        phone: clamp(contact.phone, LIMITS.contactPhone),
        note: clamp(contact.note, LIMITS.contactNote),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function cloudDeleteContact(uid: string, contactId: string) {
  const path = `users/${uid}/contacts/${contactId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/contacts`, contactId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
