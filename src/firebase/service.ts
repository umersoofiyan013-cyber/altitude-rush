import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  createDefaultSave,
  normalizeSave,
  STORAGE_KEY,
} from '../game/data';
import {
  JetpackId,
  LeaderboardCategory,
  LeaderboardEntry,
  PlayerSaveState,
} from '../game/types';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './config';

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 24);
  return cleaned.length >= 2 ? cleaned : 'SkyPilot';
}

export function loadLocalSave(): PlayerSaveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveState>;
    return normalizeSave(parsed);
  } catch {
    return createDefaultSave();
  }
}

export function writeLocalSave(save: PlayerSaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function mergeSaves(localSave: PlayerSaveState, cloudSave: PlayerSaveState): PlayerSaveState {
  const preferCloud = cloudSave.updatedAtMs >= localSave.updatedAtMs;
  const primary = preferCloud ? cloudSave : localSave;
  const secondary = preferCloud ? localSave : cloudSave;

  // Union one-time milestones & owned jetpacks so progress is never lost
  const claimedMilestones = Array.from(
    new Set([...primary.claimedMilestones, ...secondary.claimedMilestones])
  );
  const ownedJetpacks = Array.from(
    new Set<JetpackId>([...primary.ownedJetpacks, ...secondary.ownedJetpacks])
  );

  const rebirths = Math.max(primary.rebirths, secondary.rebirths);
  const bestAltitude = Math.max(primary.bestAltitude, secondary.bestAltitude);
  const totalMoneyEarned = Math.max(primary.totalMoneyEarned, secondary.totalMoneyEarned);
  const totalFlights = Math.max(primary.totalFlights, secondary.totalFlights);

  // Use the newer daily claim date if either claimed today to prevent duplicate daily claims
  const lastDailyClaimDate =
    [primary.lastDailyClaimDate, secondary.lastDailyClaimDate]
      .filter((d): d is string => Boolean(d))
      .sort()
      .pop() ?? null;

  return normalizeSave({
    ...primary,
    bestAltitude,
    totalMoneyEarned,
    totalFlights,
    rebirths,
    ownedJetpacks,
    claimedMilestones,
    dailyStreak: Math.max(primary.dailyStreak, secondary.dailyStreak),
    lastDailyClaimDate,
    updatedAtMs: Date.now(),
  });
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadCloudPlayerSave(userId: string): Promise<PlayerSaveState | null> {
  const path = `players/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'players', userId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return normalizeSave({
      cash: Number(data.cash) || 0,
      totalMoneyEarned: Number(data.totalMoneyEarned) || 0,
      bestAltitude: Number(data.bestAltitude) || 0,
      totalFlights: Number(data.totalFlights) || 0,
      rebirths: Number(data.rebirths) || 0,
      equippedJetpackId: (data.equippedJetpackId as JetpackId) || 'rookie',
      ownedJetpacks: Array.isArray(data.ownedJetpacks) ? (data.ownedJetpacks as JetpackId[]) : ['rookie'],
      equippedSuitId: (data.equippedSuitId as PlayerSaveState['equippedSuitId']) || 'standard',
      selectedZoneId: (data.selectedZoneId as PlayerSaveState['selectedZoneId']) || 'blue_sky',
      claimedMilestones: Array.isArray(data.claimedMilestones) ? (data.claimedMilestones as number[]) : [],
      dailyStreak: Number(data.dailyStreak) || 0,
      lastDailyClaimDate: typeof data.lastDailyClaimDate === 'string' ? data.lastDailyClaimDate : null,
      dailyMissionDate: typeof data.dailyMissionDate === 'string' ? data.dailyMissionDate : undefined,
      missions: (data.missions as PlayerSaveState['missions']) || undefined,
      soundMuted: Boolean(data.soundMuted),
      musicMuted: Boolean(data.musicMuted),
      displayName: typeof data.displayName === 'string' ? data.displayName : 'SkyPilot',
      updatedAtMs:
        data.updatedAt instanceof Timestamp
          ? data.updatedAt.toMillis()
          : Number(data.updatedAtMs) || 0,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudPlayerAndLeaderboard(
  user: User,
  save: PlayerSaveState
): Promise<void> {
  const safeName = sanitizeDisplayName(save.displayName || user.displayName || 'SkyPilot');
  const playerPath = `players/${user.uid}`;
  const boardPath = `leaderboard/${user.uid}`;

  // Clamp arrays strictly within blueprint bounds
  const ownedJetpacks = save.ownedJetpacks.slice(0, 16);
  const claimedMilestones = save.claimedMilestones.slice(0, 16);

  const playerPayload = {
    userId: user.uid,
    displayName: safeName,
    cash: Math.max(0, Math.min(1_000_000_000_000, Math.floor(save.cash))),
    totalMoneyEarned: Math.max(0, Math.min(1_000_000_000_000, Math.floor(save.totalMoneyEarned))),
    bestAltitude: Math.max(0, Math.min(10_000_000, Math.floor(save.bestAltitude))),
    totalFlights: Math.max(0, Math.min(10_000_000, Math.floor(save.totalFlights))),
    rebirths: Math.max(0, Math.min(10_000, Math.floor(save.rebirths))),
    equippedJetpackId: save.equippedJetpackId,
    ownedJetpacks,
    equippedSuitId: save.equippedSuitId,
    selectedZoneId: save.selectedZoneId,
    claimedMilestones,
    dailyStreak: Math.max(0, Math.min(7, Math.floor(save.dailyStreak))),
    lastDailyClaimDate: save.lastDailyClaimDate ?? '',
    dailyMissionDate: save.dailyMissionDate,
    missions: {
      fly_500: {
        progress: Math.max(0, Math.min(500, Math.floor(save.missions.fly_500.progress))),
        claimed: Boolean(save.missions.fly_500.claimed),
      },
      collect_10: {
        progress: Math.max(0, Math.min(10, Math.floor(save.missions.collect_10.progress))),
        claimed: Boolean(save.missions.collect_10.claimed),
      },
      earn_2000: {
        progress: Math.max(0, Math.min(2000, Math.floor(save.missions.earn_2000.progress))),
        claimed: Boolean(save.missions.earn_2000.claimed),
      },
    },
    soundMuted: Boolean(save.soundMuted),
    musicMuted: Boolean(save.musicMuted),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'players', user.uid), playerPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, playerPath);
  }

  const leaderboardPayload = {
    userId: user.uid,
    displayName: safeName,
    bestAltitude: playerPayload.bestAltitude,
    totalMoneyEarned: playerPayload.totalMoneyEarned,
    totalFlights: playerPayload.totalFlights,
    rebirths: playerPayload.rebirths,
    equippedJetpack: save.equippedJetpackId,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'leaderboard', user.uid), leaderboardPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, boardPath);
  }
}

export async function fetchGlobalLeaderboard(
  category: LeaderboardCategory,
  maxRows = 25
): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, 'leaderboard'),
      orderBy(category, 'desc'),
      orderBy(documentId(), 'asc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        userId: String(data.userId || d.id),
        displayName: sanitizeDisplayName(String(data.displayName || 'SkyPilot')),
        bestAltitude: Math.max(0, Math.floor(Number(data.bestAltitude) || 0)),
        totalMoneyEarned: Math.max(0, Math.floor(Number(data.totalMoneyEarned) || 0)),
        totalFlights: Math.max(0, Math.floor(Number(data.totalFlights) || 0)),
        rebirths: Math.max(0, Math.floor(Number(data.rebirths) || 0)),
        equippedJetpack: (data.equippedJetpack as JetpackId) || 'rookie',
        updatedAtMs:
          data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
