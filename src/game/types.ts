export type SkyZoneId =
  | 'blue_sky'
  | 'cloud_kingdom'
  | 'sunset_zone'
  | 'space'
  | 'galaxy';

export type JetpackId =
  | 'rookie'
  | 'sky_scout'
  | 'nova_boost'
  | 'cosmic_pro'
  | 'thunder_jet'
  | 'dragon_engine'
  | 'galaxy_wings'
  | 'infinite_reactor'
  | 'phoenix_ascend'
  | 'void_strider'
  | 'celestial_crown';

export type UpgradeId = 'tank' | 'power' | 'pull' | 'landing' | 'lucky';

export type SuitCosmeticId =
  | 'standard'
  | 'starlight_gold'
  | 'cosmic_prism'
  | 'celestial_halo';

export type PowerUpType =
  | 'coin'
  | 'fuel'
  | 'money_bag'
  | 'speed'
  | 'shield'
  | 'magnet';

export interface JetpackConfig {
  id: JetpackId;
  name: string;
  price: number;
  power: number;
  fuelCapacity: number;
  boostSpeed: number;
  flameColor: string;
  flameCoreColor: string;
  bodyColor: string;
  accentColor: string;
  glowColor: string;
  style:
    | 'classic'
    | 'scout'
    | 'nova'
    | 'cosmic'
    | 'thunder'
    | 'dragon'
    | 'galaxy'
    | 'reactor'
    | 'phoenix'
    | 'void'
    | 'celestial';
  rebirthRequired?: number;
  description: string;
}

export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  maxLevel: number;
  baseCost: number;
  costMult: number;
  description: string;
}

export interface SuitCosmeticConfig {
  id: SuitCosmeticId;
  name: string;
  rebirthRequired: number;
  jacketColor: string;
  trimColor: string;
  visorColor: string;
  helmetColor: string;
  description: string;
}

export interface SkyZoneConfig {
  id: SkyZoneId;
  name: string;
  unlockAltitude: number;
  musicMood: 'bright' | 'airy' | 'warm' | 'space' | 'galaxy';
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  cloudColor: string;
  accentHex: string;
  sunColor: string;
  ambientSky: string;
  ambientGround: string;
  description: string;
}

export interface MilestoneConfig {
  altitude: number;
  reward: number;
  label: string;
}

export interface DailyRewardConfig {
  day: number;
  reward: number;
  label: string;
}

export type MissionId = 'fly_500' | 'collect_10' | 'earn_2000';

export interface MissionDefinition {
  id: MissionId;
  title: string;
  description: string;
  target: number;
  reward: number;
  unit: string;
}

export interface DailyMissionProgress {
  progress: number;
  claimed: boolean;
}

export type GraphicsQuality = 'low' | 'med' | 'high';
export type TouchMode = 'auto' | 'always' | 'hide';

export interface GameSettings {
  graphics: GraphicsQuality;
  vsync120: boolean;
  touchMode: TouchMode;
  shake: boolean;
  speedLines: boolean;
  particles: boolean;
  showFps: boolean;
}

export interface LocalRunRecord {
  alt: number;
  payout: number;
  jetpackName: string;
  date: string;
  rebirths: number;
}

export interface PlayerSaveState {
  version: number;
  cash: number;
  totalMoneyEarned: number;
  bestAltitude: number;
  totalFlights: number;
  rebirths: number;
  equippedJetpackId: JetpackId;
  ownedJetpacks: JetpackId[];
  upgrades: Record<UpgradeId, number>;
  equippedSuitId: SuitCosmeticId;
  selectedZoneId: SkyZoneId;
  launchMode: 'ground' | 'best';
  claimedMilestones: number[];
  dailyStreak: number;
  lastDailyClaimDate: string | null;
  dailyMissionDate: string;
  missions: Record<MissionId, DailyMissionProgress>;
  localTop10: LocalRunRecord[];
  settings: GameSettings;
  soundMuted: boolean;
  musicMuted: boolean;
  displayName: string;
  updatedAtMs: number;
}

export type GameMode = 'home' | 'flying' | 'results';

export interface FlightTelemetry {
  altitude: number;
  maxAltitude: number;
  speed: number;
  fuel: number;
  maxFuel: number;
  boost: number;
  maxBoost: number;
  windSpeed: number;
  earnings: number;
  bonusEarnings: number;
  collectiblesCount: number;
  coinsCollected: number;
  powerUpsCollected: number;
  activeZone: SkyZoneId;
  shieldActive: boolean;
  speedTimer: number;
  magnetTimer: number;
  isBoosting: boolean;
  isThrusting: boolean;
  isRecovering: boolean;
  fps: number;
}

export interface FlightResult {
  maxAltitude: number;
  distanceEarnings: number;
  coinEarnings: number;
  moneyBagBonus: number;
  milestoneBonus: number;
  milestonesHit: MilestoneConfig[];
  newlyUnlockedZones: SkyZoneConfig[];
  totalEarned: number;
  collectiblesCount: number;
  powerUpsCollected: number;
  coinsCollected: number;
  isNewBest: boolean;
  previousBest: number;
  highestZone: SkyZoneId;
  multiplierUsed: number;
  landedReason: 'fuel_empty' | 'manual_land' | 'crash';
}

export type LeaderboardCategory =
  | 'bestAltitude'
  | 'totalMoneyEarned'
  | 'totalFlights'
  | 'rebirths';

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  bestAltitude: number;
  totalMoneyEarned: number;
  totalFlights: number;
  rebirths: number;
  equippedJetpack: JetpackId;
  updatedAtMs: number;
}

export interface CelebrationBanner {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  variant?: 'default' | 'zone';
  sprinkles?: boolean;
  palette?: string[];
}

export type ModalType =
  | 'none'
  | 'shop'
  | 'missions'
  | 'daily'
  | 'rebirth'
  | 'leaderboard'
  | 'worlds'
  | 'settings'
  | 'account';
