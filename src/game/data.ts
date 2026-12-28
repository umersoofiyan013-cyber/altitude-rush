import {
  DailyRewardConfig,
  JetpackConfig,
  JetpackId,
  MilestoneConfig,
  MissionDefinition,
  MissionId,
  PlayerSaveState,
  SkyZoneConfig,
  SkyZoneId,
  SuitCosmeticConfig,
  SuitCosmeticId,
  UpgradeConfig,
  UpgradeId,
} from './types';

export const SAVE_VERSION = 2;
export const STORAGE_KEY = 'jetpack_rise_save_v1';

export const CORE_UPGRADES: UpgradeConfig[] = [
  {
    id: 'tank',
    name: 'Bigger Tank',
    maxLevel: 12,
    baseCost: 120,
    costMult: 1.58,
    description: 'More fuel so you can fly longer.',
  },
  {
    id: 'power',
    name: 'More Power',
    maxLevel: 12,
    baseCost: 150,
    costMult: 1.62,
    description: 'Fly up faster and save yourself easier.',
  },
  {
    id: 'pull',
    name: 'Coin Pull',
    maxLevel: 10,
    baseCost: 140,
    costMult: 1.65,
    description: 'Pulls nearby coins and money bags to you.',
  },
  {
    id: 'landing',
    name: 'Safe Landing',
    maxLevel: 8,
    baseCost: 180,
    costMult: 1.72,
    description: 'Lose less cash if you crash, earn more on safe landings.',
  },
  {
    id: 'lucky',
    name: 'Lucky Pay',
    maxLevel: 12,
    baseCost: 200,
    costMult: 1.68,
    description: 'Earn more cash on every flight.',
  },
];

export function getUpgradeCost(u: UpgradeConfig, level: number): number {
  return Math.round(u.baseCost * Math.pow(u.costMult, level));
}

export function createEmptyUpgrades(): Record<UpgradeId, number> {
  return { tank: 0, power: 0, pull: 0, landing: 0, lucky: 0 };
}

export const JETPACKS: JetpackConfig[] = [
  {
    id: 'rookie',
    name: 'Rookie',
    price: 0,
    power: 1.0,
    fuelCapacity: 100,
    boostSpeed: 1.0,
    flameColor: '#ff7a18',
    flameCoreColor: '#fff2a6',
    bodyColor: '#64748b',
    accentColor: '#f97316',
    glowColor: '#fb923c',
    style: 'classic',
    description: 'Simple starter jetpack for your first flights.',
  },
  {
    id: 'sky_scout',
    name: 'Sky Scout',
    price: 250,
    power: 1.35,
    fuelCapacity: 140,
    boostSpeed: 1.25,
    flameColor: '#fbbf24',
    flameCoreColor: '#fffbeb',
    bodyColor: '#3b82f6',
    accentColor: '#fbbf24',
    glowColor: '#f59e0b',
    style: 'scout',
    description: 'Light wings that help you reach 500m fast.',
  },
  {
    id: 'nova_boost',
    name: 'Nova Boost',
    price: 900,
    power: 1.8,
    fuelCapacity: 190,
    boostSpeed: 1.55,
    flameColor: '#06b6d4',
    flameCoreColor: '#e0f2fe',
    bodyColor: '#0f172a',
    accentColor: '#22d3ee',
    glowColor: '#38bdf8',
    style: 'nova',
    description: 'Strong blue flames with a fast speed boost.',
  },
  {
    id: 'cosmic_pro',
    name: 'Cosmic Pro',
    price: 2400,
    power: 2.35,
    fuelCapacity: 255,
    boostSpeed: 1.9,
    flameColor: '#6366f1',
    flameCoreColor: '#e0e7ff',
    bodyColor: '#312e81',
    accentColor: '#818cf8',
    glowColor: '#a5b4fc',
    style: 'cosmic',
    description: 'Big purple jets made for Cloud Kingdom.',
  },
  {
    id: 'thunder_jet',
    name: 'Thunder Jet',
    price: 5000,
    power: 3.0,
    fuelCapacity: 330,
    boostSpeed: 2.3,
    flameColor: '#facc15',
    flameCoreColor: '#ffffff',
    bodyColor: '#1e293b',
    accentColor: '#fde047',
    glowColor: '#facc15',
    style: 'thunder',
    description: 'Three yellow jets that fly right through wind.',
  },
  {
    id: 'dragon_engine',
    name: 'Dragon Engine',
    price: 12000,
    power: 3.9,
    fuelCapacity: 430,
    boostSpeed: 2.8,
    flameColor: '#ef4444',
    flameCoreColor: '#fef08a',
    bodyColor: '#7f1d1d',
    accentColor: '#f59e0b',
    glowColor: '#f87171',
    style: 'dragon',
    description: 'Big dragon wings built for the Sunset Zone.',
  },
  {
    id: 'galaxy_wings',
    name: 'Galaxy Wings',
    price: 30000,
    power: 5.2,
    fuelCapacity: 580,
    boostSpeed: 3.45,
    flameColor: '#a855f7',
    flameCoreColor: '#67e8f9',
    bodyColor: '#1e1b4b',
    accentColor: '#2dd4bf',
    glowColor: '#c084fc',
    style: 'galaxy',
    description: 'Wide star wings made for flying into Space.',
  },
  {
    id: 'infinite_reactor',
    name: 'Infinite Reactor',
    price: 100000,
    power: 7.0,
    fuelCapacity: 820,
    boostSpeed: 4.3,
    flameColor: '#10b981',
    flameCoreColor: '#fef9c3',
    bodyColor: '#0f172a',
    accentColor: '#34d399',
    glowColor: '#6ee7b7',
    style: 'reactor',
    description: 'Spinning green ring engine that blasts past the stars.',
  },
  {
    id: 'phoenix_ascend',
    name: 'Phoenix Ascend',
    price: 0,
    rebirthRequired: 1,
    power: 8.4,
    fuelCapacity: 940,
    boostSpeed: 4.9,
    flameColor: '#f97316',
    flameCoreColor: '#fffbeb',
    bodyColor: '#b45309',
    accentColor: '#fde047',
    glowColor: '#fbbf24',
    style: 'phoenix',
    description: 'Rebirth 1 gift. Golden fire wings with huge lift.',
  },
  {
    id: 'void_strider',
    name: 'Void Strider',
    price: 0,
    rebirthRequired: 2,
    power: 10.6,
    fuelCapacity: 1180,
    boostSpeed: 5.7,
    flameColor: '#14b8a6',
    flameCoreColor: '#f0fdfa',
    bodyColor: '#090d16',
    accentColor: '#2dd4bf',
    glowColor: '#5eead4',
    style: 'void',
    description: 'Rebirth 2 gift. Super fast dark emerald jets.',
  },
  {
    id: 'celestial_crown',
    name: 'Celestial Crown',
    price: 0,
    rebirthRequired: 3,
    power: 13.5,
    fuelCapacity: 1500,
    boostSpeed: 6.8,
    flameColor: '#e879f9',
    flameCoreColor: '#ffffff',
    bodyColor: '#f8fafc',
    accentColor: '#f472b6',
    glowColor: '#f5d0fe',
    style: 'celestial',
    description: 'Rebirth 3 gift. The strongest jetpack in the game.',
  },
];

export const SUIT_COSMETICS: SuitCosmeticConfig[] = [
  {
    id: 'standard',
    name: 'Classic Pilot',
    rebirthRequired: 0,
    jacketColor: '#2563eb',
    trimColor: '#f8fafc',
    visorColor: '#38bdf8',
    helmetColor: '#f8fafc',
    description: 'Your normal flight suit.',
  },
  {
    id: 'starlight_gold',
    name: 'Starlight Gold',
    rebirthRequired: 1,
    jacketColor: '#d97706',
    trimColor: '#fef08a',
    visorColor: '#facc15',
    helmetColor: '#1e293b',
    description: 'Unlocked after 1 Rebirth.',
  },
  {
    id: 'cosmic_prism',
    name: 'Cosmic Prism',
    rebirthRequired: 2,
    jacketColor: '#4f46e5',
    trimColor: '#2dd4bf',
    visorColor: '#67e8f9',
    helmetColor: '#0f172a',
    description: 'Unlocked after 2 Rebirths.',
  },
  {
    id: 'celestial_halo',
    name: 'Celestial Halo',
    rebirthRequired: 3,
    jacketColor: '#f8fafc',
    trimColor: '#f472b6',
    visorColor: '#e879f9',
    helmetColor: '#fef9c3',
    description: 'Unlocked after 3 Rebirths. Comes with a gold halo.',
  },
];

export const SKY_ZONES: SkyZoneConfig[] = [
  {
    id: 'blue_sky',
    name: 'Blue Sky',
    unlockAltitude: 0,
    musicMood: 'bright',
    skyTop: '#1d6fe8',
    skyMid: '#5aa7f8',
    skyHorizon: '#c5e6ff',
    fogColor: '#a8d8ff',
    cloudColor: '#ffffff',
    accentHex: '#38bdf8',
    sunColor: '#fff5d6',
    ambientSky: '#93c5fd',
    ambientGround: '#3b82f6',
    description: 'Bright sunny sky with birds and green islands.',
  },
  {
    id: 'cloud_kingdom',
    name: 'Cloud Kingdom',
    unlockAltitude: 1000,
    musicMood: 'airy',
    skyTop: '#3b82c4',
    skyMid: '#8bc3e8',
    skyHorizon: '#fef0d7',
    fogColor: '#dbeafe',
    cloudColor: '#fff8ec',
    accentHex: '#fbbf24',
    sunColor: '#ffe8a3',
    ambientSky: '#bae6fd',
    ambientGround: '#fde68a',
    description: 'Floating islands high above warm golden clouds.',
  },
  {
    id: 'sunset_zone',
    name: 'Sunset Zone',
    unlockAltitude: 5000,
    musicMood: 'warm',
    skyTop: '#4c1d63',
    skyMid: '#c2415c',
    skyHorizon: '#ffb469',
    fogColor: '#d97757',
    cloudColor: '#ffd4a3',
    accentHex: '#fb7185',
    sunColor: '#ffad5a',
    ambientSky: '#f472b6',
    ambientGround: '#ea580c',
    description: 'Orange sunset sky glowing high above the world.',
  },
  {
    id: 'space',
    name: 'Space',
    unlockAltitude: 10000,
    musicMood: 'space',
    skyTop: '#020617',
    skyMid: '#0b1530',
    skyHorizon: '#1e3a8a',
    fogColor: '#0b1530',
    cloudColor: '#64748b',
    accentHex: '#60a5fa',
    sunColor: '#e0f2fe',
    ambientSky: '#3b82f6',
    ambientGround: '#0f172a',
    description: 'Dark starry sky high above the Earth.',
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    unlockAltitude: 25000,
    musicMood: 'galaxy',
    skyTop: '#090218',
    skyMid: '#1f0b42',
    skyHorizon: '#0f3d4c',
    fogColor: '#1a0c38',
    cloudColor: '#c084fc',
    accentHex: '#2dd4bf',
    sunColor: '#f5d0fe',
    ambientSky: '#a855f7',
    ambientGround: '#0f766e',
    description: 'Bright glowing stars and colorful space rings.',
  },
];

export const MILESTONES: MilestoneConfig[] = [
  { altitude: 100, reward: 100, label: '100m Liftoff' },
  { altitude: 500, reward: 500, label: '500m Stratos' },
  { altitude: 1000, reward: 1500, label: '1,000m Cloud Kingdom' },
  { altitude: 5000, reward: 5000, label: '5,000m Sunset Zone' },
  { altitude: 10000, reward: 15000, label: '10,000m Orbital Space' },
];

export const DAILY_REWARDS: DailyRewardConfig[] = [
  { day: 1, reward: 150, label: 'Day 1' },
  { day: 2, reward: 350, label: 'Day 2' },
  { day: 3, reward: 700, label: 'Day 3' },
  { day: 4, reward: 1250, label: 'Day 4' },
  { day: 5, reward: 2500, label: 'Day 5' },
  { day: 6, reward: 5000, label: 'Day 6' },
  { day: 7, reward: 12000, label: 'Day 7 Jackpot' },
];

export const DAILY_MISSIONS: MissionDefinition[] = [
  {
    id: 'fly_500',
    title: 'Fly 500 meters',
    description: 'Fly a total of 500 meters today.',
    target: 500,
    reward: 400,
    unit: 'm',
  },
  {
    id: 'collect_10',
    title: 'Get 10 power-ups',
    description: 'Pick up fuel, cash bags, speed, shields, or magnets.',
    target: 10,
    reward: 600,
    unit: '',
  },
  {
    id: 'earn_2000',
    title: 'Earn $2,000',
    description: 'Make $2,000 from flying today.',
    target: 2000,
    reward: 1000,
    unit: '$',
  },
];

export function getUtcDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPreviousUtcDateKey(date: Date = new Date()): string {
  const prev = new Date(date.getTime() - 24 * 60 * 60 * 1000);
  return getUtcDateKey(prev);
}

export function getJetpackById(id: JetpackId): JetpackConfig {
  return JETPACKS.find((j) => j.id === id) ?? JETPACKS[0];
}

export function getSuitById(id: SuitCosmeticId): SuitCosmeticConfig {
  return SUIT_COSMETICS.find((s) => s.id === id) ?? SUIT_COSMETICS[0];
}

export function getZoneById(id: SkyZoneId): SkyZoneConfig {
  return SKY_ZONES.find((z) => z.id === id) ?? SKY_ZONES[0];
}

export function getZoneForAltitude(altitude: number, baseZoneId: SkyZoneId): SkyZoneConfig {
  const baseZone = getZoneById(baseZoneId);
  let active = baseZone;
  for (const zone of SKY_ZONES) {
    if (altitude >= zone.unlockAltitude && zone.unlockAltitude >= active.unlockAltitude) {
      active = zone;
    }
  }
  return active;
}

export function getRebirthMultiplier(rebirths: number): number {
  if (rebirths <= 0) return 1;
  if (rebirths === 1) return 2;
  if (rebirths === 2) return 3.5;
  if (rebirths === 3) return 5.5;
  return 5.5 + (rebirths - 3) * 2;
}

export function getRebirthPowerBonus(rebirths: number): number {
  return 1 + Math.min(rebirths, 10) * 0.15;
}

export function getRebirthRequirement(currentRebirths: number): {
  cashRequired: number;
  altitudeRequired: number;
} {
  if (currentRebirths === 0) {
    return { cashRequired: 25000, altitudeRequired: 2500 };
  }
  if (currentRebirths === 1) {
    return { cashRequired: 100000, altitudeRequired: 7500 };
  }
  if (currentRebirths === 2) {
    return { cashRequired: 350000, altitudeRequired: 15000 };
  }
  const extra = currentRebirths - 2;
  return {
    cashRequired: Math.round(350000 * Math.pow(2.4, extra)),
    altitudeRequired: 15000 + extra * 5000,
  };
}

export function createEmptyMissions(): Record<MissionId, { progress: number; claimed: boolean }> {
  return {
    fly_500: { progress: 0, claimed: false },
    collect_10: { progress: 0, claimed: false },
    earn_2000: { progress: 0, claimed: false },
  };
}

export function createDefaultSave(): PlayerSaveState {
  return {
    version: SAVE_VERSION,
    cash: 0,
    totalMoneyEarned: 0,
    bestAltitude: 0,
    totalFlights: 0,
    rebirths: 0,
    equippedJetpackId: 'rookie',
    ownedJetpacks: ['rookie'],
    upgrades: createEmptyUpgrades(),
    equippedSuitId: 'standard',
    selectedZoneId: 'blue_sky',
    launchMode: 'ground',
    claimedMilestones: [],
    dailyStreak: 0,
    lastDailyClaimDate: null,
    dailyMissionDate: getUtcDateKey(),
    missions: createEmptyMissions(),
    localTop10: [],
    settings: {
      graphics: 'high',
      vsync120: true,
      touchMode: 'auto',
      shake: true,
      speedLines: true,
      particles: true,
      showFps: false,
    },
    soundMuted: false,
    musicMuted: false,
    displayName: 'SkyPilot',
    updatedAtMs: Date.now(),
  };
}

export function normalizeSave(raw: Partial<PlayerSaveState> | null | undefined): PlayerSaveState {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;

  const today = getUtcDateKey();
  const validJetpacks = new Set(JETPACKS.map((j) => j.id));
  const validSuits = new Set(SUIT_COSMETICS.map((s) => s.id));
  const validZones = new Set(SKY_ZONES.map((z) => z.id));

  const rebirths = Math.max(0, Math.floor(Number(raw.rebirths) || 0));
  const ownedSet = new Set<JetpackId>(['rookie']);
  if (Array.isArray(raw.ownedJetpacks)) {
    for (const id of raw.ownedJetpacks) {
      if (validJetpacks.has(id)) ownedSet.add(id);
    }
  }
  for (const jp of JETPACKS) {
    if (jp.rebirthRequired && rebirths >= jp.rebirthRequired) {
      ownedSet.add(jp.id);
    }
  }

  const equippedJetpackId: JetpackId =
    raw.equippedJetpackId && ownedSet.has(raw.equippedJetpackId)
      ? raw.equippedJetpackId
      : 'rookie';

  const equippedSuitId: SuitCosmeticId =
    raw.equippedSuitId &&
    validSuits.has(raw.equippedSuitId) &&
    getSuitById(raw.equippedSuitId).rebirthRequired <= rebirths
      ? raw.equippedSuitId
      : 'standard';

  const bestAltitude = Math.max(0, Math.floor(Number(raw.bestAltitude) || 0));
  const selectedZoneId: SkyZoneId =
    raw.selectedZoneId &&
    validZones.has(raw.selectedZoneId) &&
    bestAltitude >= getZoneById(raw.selectedZoneId).unlockAltitude
      ? raw.selectedZoneId
      : 'blue_sky';

  const claimedMilestones = Array.isArray(raw.claimedMilestones)
    ? Array.from(
        new Set(
          raw.claimedMilestones
            .map((m) => Math.floor(Number(m)))
            .filter((m) => MILESTONES.some((ms) => ms.altitude === m))
        )
      )
    : [];

  const missionsSameDay = raw.dailyMissionDate === today;
  const missions = createEmptyMissions();
  if (missionsSameDay && raw.missions) {
    for (const def of DAILY_MISSIONS) {
      const m = raw.missions[def.id];
      if (m) {
        missions[def.id] = {
          progress: Math.max(0, Math.min(def.target, Math.floor(Number(m.progress) || 0))),
          claimed: Boolean(m.claimed),
        };
      }
    }
  }

  const upgrades = createEmptyUpgrades();
  if (raw.upgrades && typeof raw.upgrades === 'object') {
    for (const u of CORE_UPGRADES) {
      upgrades[u.id] = Math.max(0, Math.min(u.maxLevel, Math.floor(Number(raw.upgrades[u.id]) || 0)));
    }
  }

  const rawSettings = raw.settings;
  const settings = {
    graphics:
      rawSettings && ['low', 'med', 'high'].includes(rawSettings.graphics)
        ? rawSettings.graphics
        : 'high',
    vsync120: rawSettings?.vsync120 !== undefined ? Boolean(rawSettings.vsync120) : true,
    touchMode:
      rawSettings && ['auto', 'always', 'hide'].includes(rawSettings.touchMode)
        ? rawSettings.touchMode
        : 'auto',
    shake: rawSettings?.shake !== undefined ? Boolean(rawSettings.shake) : true,
    speedLines: rawSettings?.speedLines !== undefined ? Boolean(rawSettings.speedLines) : true,
    particles: rawSettings?.particles !== undefined ? Boolean(rawSettings.particles) : true,
    showFps: Boolean(rawSettings?.showFps),
  } as PlayerSaveState['settings'];

  const localTop10 = Array.isArray(raw.localTop10)
    ? raw.localTop10
        .filter((r) => r && typeof r === 'object')
        .slice(0, 10)
        .map((r) => ({
          alt: Math.max(0, Math.floor(Number(r.alt) || 0)),
          payout: Math.max(0, Math.floor(Number(r.payout) || 0)),
          jetpackName: String(r.jetpackName || 'Rookie').slice(0, 28),
          date: String(r.date || today).slice(0, 10),
          rebirths: Math.max(0, Math.floor(Number(r.rebirths) || 0)),
        }))
    : [];

  const rawName = typeof raw.displayName === 'string' ? raw.displayName.trim() : '';
  const safeName = rawName.replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 24) || 'SkyPilot';

  return {
    version: SAVE_VERSION,
    cash: Math.max(0, Math.floor(Number(raw.cash) || 0)),
    totalMoneyEarned: Math.max(0, Math.floor(Number(raw.totalMoneyEarned) || 0)),
    bestAltitude,
    totalFlights: Math.max(0, Math.floor(Number(raw.totalFlights) || 0)),
    rebirths,
    equippedJetpackId,
    ownedJetpacks: Array.from(ownedSet),
    upgrades,
    equippedSuitId,
    selectedZoneId,
    launchMode: raw.launchMode === 'best' && bestAltitude >= 20 ? 'best' : 'ground',
    claimedMilestones,
    dailyStreak: Math.max(0, Math.min(7, Math.floor(Number(raw.dailyStreak) || 0))),
    lastDailyClaimDate:
      typeof raw.lastDailyClaimDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastDailyClaimDate)
        ? raw.lastDailyClaimDate
        : null,
    dailyMissionDate: today,
    missions,
    localTop10,
    settings,
    soundMuted: Boolean(raw.soundMuted),
    musicMuted: Boolean(raw.musicMuted),
    displayName: safeName,
    updatedAtMs: Math.max(0, Math.floor(Number(raw.updatedAtMs) || Date.now())),
  };
}

export function getDailyClaimInfo(save: PlayerSaveState): {
  canClaim: boolean;
  nextDay: number;
  streakDisplay: number;
  reward: number;
} {
  const today = getUtcDateKey();
  const yesterday = getPreviousUtcDateKey();
  if (save.lastDailyClaimDate === today) {
    const claimedDay = Math.max(1, Math.min(7, save.dailyStreak || 1));
    return {
      canClaim: false,
      nextDay: claimedDay,
      streakDisplay: claimedDay,
      reward: DAILY_REWARDS[claimedDay - 1].reward,
    };
  }
  let nextDay = 1;
  if (save.lastDailyClaimDate === yesterday && save.dailyStreak >= 1) {
    nextDay = (save.dailyStreak % 7) + 1;
  }
  return {
    canClaim: true,
    nextDay,
    streakDisplay: nextDay - 1,
    reward: DAILY_REWARDS[nextDay - 1].reward,
  };
}

export function formatCash(amount: number): string {
  return '$' + Math.floor(amount).toLocaleString('en-US');
}

export function formatAltitude(meters: number): string {
  return `${Math.floor(meters).toLocaleString('en-US')} m`;
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 100_000) return `${Math.round(num / 1_000)}K`;
  return Math.floor(num).toLocaleString('en-US');
}
