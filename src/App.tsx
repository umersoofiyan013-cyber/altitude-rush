import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Fuel,
  Gift,
  Magnet,
  MapPin,
  Menu,
  Play,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  Target,
  Trophy,
  User as UserIcon,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { AreaSprinklers } from './components/AreaSprinklers';
import { FlightResultsOverlay } from './components/FlightResultsOverlay';
import {
  AccountModal,
  DailyRewardsModal,
  LeaderboardModal,
  MissionsModal,
  RebirthModal,
  SettingsModal,
  WorldsModal,
} from './components/GameModals';
import { ShopModal } from './components/ShopModal';
import { auth, testFirestoreConnection } from './firebase/config';
import {
  loadCloudPlayerSave,
  loadLocalSave,
  mergeSaves,
  sanitizeDisplayName,
  saveCloudPlayerAndLeaderboard,
  signInWithGoogle,
  signOutUser,
  writeLocalSave,
} from './firebase/service';
import {
  CORE_UPGRADES,
  createDefaultSave,
  createEmptyUpgrades,
  DAILY_MISSIONS,
  DAILY_REWARDS,
  formatAltitude,
  formatCash,
  getDailyClaimInfo,
  getJetpackById,
  getRebirthMultiplier,
  getRebirthRequirement,
  getUpgradeCost,
  getUtcDateKey,
  getZoneById,
  MILESTONES,
  normalizeSave,
} from './game/data';
import { JetpackEngine } from './game/JetpackEngine';
import { soundEngine } from './game/sound';
import {
  CelebrationBanner,
  FlightResult,
  FlightTelemetry,
  GameMode,
  GameSettings,
  JetpackConfig,
  JetpackId,
  MissionId,
  ModalType,
  PlayerSaveState,
  SkyZoneId,
  SuitCosmeticId,
  UpgradeId,
} from './game/types';

const INITIAL_TELEMETRY: FlightTelemetry = {
  altitude: 0,
  maxAltitude: 0,
  speed: 0,
  fuel: 100,
  maxFuel: 100,
  boost: 100,
  maxBoost: 100,
  windSpeed: 0,
  earnings: 0,
  bonusEarnings: 0,
  collectiblesCount: 0,
  coinsCollected: 0,
  powerUpsCollected: 0,
  activeZone: 'blue_sky',
  shieldActive: false,
  speedTimer: 0,
  magnetTimer: 0,
  isBoosting: false,
  isThrusting: false,
  isRecovering: false,
  fps: 60,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<JetpackEngine | null>(null);
  const userRef = useRef<User | null>(null);
  const saveRef = useRef<PlayerSaveState>(loadLocalSave());

  const [save, setSave] = useState<PlayerSaveState>(() => saveRef.current);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncMessage, setSyncMessage] = useState('Saved on this device');
  const [mode, setMode] = useState<GameMode>('home');
  const [activeModal, setActiveModal] = useState<ModalType>('none');
  const [telemetry, setTelemetry] = useState<FlightTelemetry>(INITIAL_TELEMETRY);
  const [flightResult, setFlightResult] = useState<FlightResult | null>(null);
  const [banner, setBanner] = useState<CelebrationBanner | null>(null);
  const [sprinkleBurst, setSprinkleBurst] = useState<{
    id: string;
    accent: string;
    palette?: string[];
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [webglReady, setWebglReady] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const bannerTimerRef = useRef<number | null>(null);
  const sprinkleTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia?.('(pointer: coarse)');
    const update = () => {
      setIsTouchDevice(Boolean(mq?.matches || window.innerWidth < 768));
    };
    update();
    window.addEventListener('resize', update);
    mq?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const showBanner = useCallback((b: CelebrationBanner) => {
    setBanner(b);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    const duration = b.variant === 'zone' ? 3400 : 2700;
    bannerTimerRef.current = window.setTimeout(() => setBanner(null), duration);

    if (b.sprinkles) {
      setSprinkleBurst({ id: b.id, accent: b.accent, palette: b.palette });
      if (sprinkleTimerRef.current) window.clearTimeout(sprinkleTimerRef.current);
      sprinkleTimerRef.current = window.setTimeout(() => setSprinkleBurst(null), 3600);
    }
  }, []);

  const persistSave = useCallback((next: PlayerSaveState, pushCloud = true) => {
    const normalized = normalizeSave({ ...next, updatedAtMs: Date.now() });
    saveRef.current = normalized;
    setSave(normalized);
    writeLocalSave(normalized);

    const activeUser = userRef.current;
    if (pushCloud && activeUser) {
      setSyncMessage('Saving online…');
      saveCloudPlayerAndLeaderboard(activeUser, normalized)
        .then(() => {
          setSyncMessage('Saved online & on Top Scores');
        })
        .catch(() => {
          setSyncMessage('Saved here · Will save online later');
        });
    }
  }, []);

  const handleFlightEnd = useCallback(
    (res: FlightResult) => {
      setFlightResult(res);
      setMode('results');

      const cur = saveRef.current;
      const newClaimed = Array.from(
        new Set([...cur.claimedMilestones, ...res.milestonesHit.map((m) => m.altitude)])
      );
      const today = getUtcDateKey();
      const baseMissions =
        cur.dailyMissionDate === today
          ? cur.missions
          : {
              fly_500: { progress: 0, claimed: false },
              collect_10: { progress: 0, claimed: false },
              earn_2000: { progress: 0, claimed: false },
            };

      const equippedName = getJetpackById(cur.equippedJetpackId).name;
      const nextTop10 = [
        ...cur.localTop10,
        {
          alt: Math.max(0, Math.floor(res.maxAltitude)),
          payout: Math.max(0, Math.floor(res.totalEarned)),
          jetpackName: equippedName,
          date: today,
          rebirths: cur.rebirths,
        },
      ]
        .sort((a, b) => b.alt - a.alt || b.payout - a.payout)
        .slice(0, 10);

      const nextSave = normalizeSave({
        ...cur,
        cash: cur.cash + res.totalEarned,
        totalMoneyEarned: cur.totalMoneyEarned + res.totalEarned,
        bestAltitude: Math.max(cur.bestAltitude, res.maxAltitude),
        totalFlights: cur.totalFlights + 1,
        claimedMilestones: newClaimed,
        dailyMissionDate: today,
        localTop10: nextTop10,
        missions: {
          fly_500: {
            ...baseMissions.fly_500,
            progress: Math.min(500, baseMissions.fly_500.progress + res.maxAltitude),
          },
          collect_10: {
            ...baseMissions.collect_10,
            progress: Math.min(10, baseMissions.collect_10.progress + res.powerUpsCollected),
          },
          earn_2000: {
            ...baseMissions.earn_2000,
            progress: Math.min(2000, baseMissions.earn_2000.progress + res.totalEarned),
          },
        },
      });
      persistSave(nextSave, true);
    },
    [persistSave]
  );

  // Initialize Three.js WebGL Engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new JetpackEngine(mount, {
      onTelemetry: (t) => setTelemetry(t),
      onBanner: (b) => showBanner(b),
      onFlightEnd: (res) => handleFlightEnd(res),
      onWebGLStatus: (ok, message) => {
        setWebglReady(ok);
        setWebglError(ok ? null : message || '3D view is not available.');
      },
    });
    engineRef.current = engine;
    engine.syncPlayerConfig({
      jetpackId: saveRef.current.equippedJetpackId,
      suitId: saveRef.current.equippedSuitId,
      selectedZoneId: saveRef.current.selectedZoneId,
      rebirths: saveRef.current.rebirths,
      bestAltitude: saveRef.current.bestAltitude,
      claimedMilestones: saveRef.current.claimedMilestones,
      upgrades: saveRef.current.upgrades,
      settings: saveRef.current.settings,
    });

    return () => {
      engine.dispose();
      engineRef.current = null;
      soundEngine.dispose();
    };
  }, [handleFlightEnd, showBanner]);

  // Keep engine synced with live shop preview state
  useEffect(() => {
    if (activeModal !== 'shop') {
      engineRef.current?.setShopPreview(false);
    }
  }, [activeModal]);

  const handleShopPreviewChange = useCallback(
    (jetpackId: JetpackId, suitId: SuitCosmeticId, isMobileLayout: boolean) => {
      engineRef.current?.setShopPreview(true, jetpackId, suitId, isMobileLayout);
    },
    []
  );

  const handleShopPreviewAngle = useCallback(
    (preset: 'back' | 'three_quarter' | 'front' | 'spin') => {
      soundEngine.playClick();
      engineRef.current?.setShopPreviewAngle(preset);
    },
    []
  );

  const handleShopPreviewDrag = useCallback((deltaRadians: number) => {
    engineRef.current?.rotateShopPreview(deltaRadians);
  }, []);

  const handleShopPreviewBurst = useCallback((colorHex?: string) => {
    soundEngine.playClick();
    engineRef.current?.pulsePreviewBurst(colorHex);
  }, []);

  // Keep engine synced with player equipment, upgrades, settings & stats
  useEffect(() => {
    soundEngine.setMuted(save.soundMuted, save.musicMuted);
    engineRef.current?.syncPlayerConfig({
      jetpackId: save.equippedJetpackId,
      suitId: save.equippedSuitId,
      selectedZoneId: save.selectedZoneId,
      rebirths: save.rebirths,
      bestAltitude: save.bestAltitude,
      claimedMilestones: save.claimedMilestones,
      upgrades: save.upgrades,
      settings: save.settings,
    });
  }, [
    save.bestAltitude,
    save.claimedMilestones,
    save.equippedJetpackId,
    save.equippedSuitId,
    save.musicMuted,
    save.rebirths,
    save.selectedZoneId,
    save.settings,
    save.soundMuted,
    save.upgrades,
  ]);

  // Firebase connection test + auth readiness gate
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      userRef.current = nextUser;
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        setSyncMessage('Loading your save…');
        try {
          const cloud = await loadCloudPlayerSave(nextUser.uid);
          if (cloud) {
            const merged = mergeSaves(saveRef.current, cloud);
            persistSave(merged, true);
            showToast('Online save loaded!');
          } else {
            const named = normalizeSave({
              ...saveRef.current,
              displayName:
                saveRef.current.displayName === 'SkyPilot' && nextUser.displayName
                  ? sanitizeDisplayName(nextUser.displayName)
                  : saveRef.current.displayName,
            });
            persistSave(named, true);
          }
        } catch {
          setSyncMessage('Saved here · Online save off');
        }
      } else {
        setSyncMessage('Saved on this device');
      }
    });
    return () => unsub();
  }, [persistSave, showToast]);

  // Derived HUD info
  const equippedJetpack = useMemo(() => getJetpackById(save.equippedJetpackId), [save.equippedJetpackId]);
  const activeZone = useMemo(
    () => getZoneById(mode === 'flying' ? telemetry.activeZone : save.selectedZoneId),
    [mode, save.selectedZoneId, telemetry.activeZone]
  );
  const dailyInfo = useMemo(() => getDailyClaimInfo(save), [save]);
  const claimableMissionsCount = useMemo(
    () =>
      DAILY_MISSIONS.filter((d) => {
        const m = save.missions[d.id];
        return m.progress >= d.target && !m.claimed;
      }).length,
    [save.missions]
  );
  const canRebirthNow = useMemo(() => {
    const req = getRebirthRequirement(save.rebirths);
    return save.cash >= req.cashRequired && save.bestAltitude >= req.altitudeRequired;
  }, [save.bestAltitude, save.cash, save.rebirths]);

  const nextMilestone = useMemo(
    () => MILESTONES.find((m) => m.altitude > telemetry.maxAltitude && !save.claimedMilestones.includes(m.altitude)),
    [save.claimedMilestones, telemetry.maxAltitude]
  );

  const showTouchControls =
    save.settings.touchMode === 'always' ||
    (save.settings.touchMode === 'auto' && isTouchDevice);

  // Actions
  const startFlight = () => {
    soundEngine.unlock();
    setActiveModal('none');
    setFlightResult(null);
    setMode('flying');
    const launchFromBest = saveRef.current.launchMode === 'best' && saveRef.current.bestAltitude >= 20;
    engineRef.current?.startFlight(launchFromBest);
  };

  const returnHome = () => {
    soundEngine.playClick();
    engineRef.current?.clearInputs();
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    if (sprinkleTimerRef.current) window.clearTimeout(sprinkleTimerRef.current);
    setBanner(null);
    setSprinkleBurst(null);
    setFlightResult(null);
    setMode('home');
    engineRef.current?.returnHome();
  };

  const handleSetLaunchMode = (nextMode: 'ground' | 'best') => {
    if (nextMode === 'best' && save.bestAltitude < 20) return;
    soundEngine.playClick();
    persistSave({ ...save, launchMode: nextMode }, false);
  };

  const handleBuyJetpack = (jp: JetpackConfig) => {
    if (save.ownedJetpacks.includes(jp.id)) return;
    if (jp.rebirthRequired && save.rebirths < jp.rebirthRequired) return;
    if (save.cash < jp.price) return;
    soundEngine.playPurchase();
    persistSave({
      ...save,
      cash: save.cash - jp.price,
      ownedJetpacks: [...save.ownedJetpacks, jp.id],
      equippedJetpackId: jp.id,
    });
    showToast(`Bought & wearing ${jp.name}!`);
  };

  const handleEquipJetpack = (id: JetpackId) => {
    if (!save.ownedJetpacks.includes(id)) return;
    soundEngine.playClick();
    persistSave({ ...save, equippedJetpackId: id });
  };

  const handleBuyUpgrade = (id: UpgradeId) => {
    const def = CORE_UPGRADES.find((u) => u.id === id);
    if (!def) return;
    const level = save.upgrades[id] ?? 0;
    if (level >= def.maxLevel) return;
    const cost = getUpgradeCost(def, level);
    if (save.cash < cost) return;
    soundEngine.playPurchase();
    persistSave(
      {
        ...save,
        cash: save.cash - cost,
        upgrades: {
          ...save.upgrades,
          [id]: level + 1,
        },
      },
      true
    );
    showToast(`${def.name} is now Lv ${level + 1}!`);
  };

  const handleEquipSuit = (id: SuitCosmeticId) => {
    soundEngine.playClick();
    persistSave({ ...save, equippedSuitId: id });
  };

  const handleClaimMission = (id: MissionId) => {
    const def = DAILY_MISSIONS.find((d) => d.id === id);
    if (!def) return;
    const state = save.missions[id];
    if (state.claimed || state.progress < def.target) return;
    soundEngine.playPurchase();
    persistSave({
      ...save,
      cash: save.cash + def.reward,
      totalMoneyEarned: save.totalMoneyEarned + def.reward,
      missions: {
        ...save.missions,
        [id]: { ...state, claimed: true },
      },
    });
    showToast(`Goal prize: +${formatCash(def.reward)}`);
  };

  const handleClaimDaily = () => {
    const info = getDailyClaimInfo(save);
    if (!info.canClaim) return;
    const reward = DAILY_REWARDS[info.nextDay - 1].reward;
    soundEngine.playMilestone();
    persistSave({
      ...save,
      cash: save.cash + reward,
      totalMoneyEarned: save.totalMoneyEarned + reward,
      dailyStreak: info.nextDay,
      lastDailyClaimDate: getUtcDateKey(),
    });
    showBanner({
      id: `daily_${Date.now()}`,
      title: `Day ${info.nextDay}: +${formatCash(reward)}`,
      subtitle: 'Daily gift claimed',
      accent: '#facc15',
    });
  };

  const handleRebirth = () => {
    const req = getRebirthRequirement(save.rebirths);
    if (save.cash < req.cashRequired || save.bestAltitude < req.altitudeRequired) return;
    const nextRebirths = save.rebirths + 1;
    const rebirthJetpacks: JetpackId[] = ['rookie'];
    let bestExclusive: JetpackId = 'rookie';
    if (nextRebirths >= 1) {
      rebirthJetpacks.push('phoenix_ascend');
      bestExclusive = 'phoenix_ascend';
    }
    if (nextRebirths >= 2) {
      rebirthJetpacks.push('void_strider');
      bestExclusive = 'void_strider';
    }
    if (nextRebirths >= 3) {
      rebirthJetpacks.push('celestial_crown');
      bestExclusive = 'celestial_crown';
    }

    const bestSuit: SuitCosmeticId =
      nextRebirths >= 3
        ? 'celestial_halo'
        : nextRebirths >= 2
          ? 'cosmic_prism'
          : 'starlight_gold';

    soundEngine.playRebirth();
    engineRef.current?.spawnRebirthBurst();
    persistSave({
      ...save,
      cash: 0,
      rebirths: nextRebirths,
      ownedJetpacks: rebirthJetpacks,
      upgrades: createEmptyUpgrades(),
      equippedJetpackId: bestExclusive,
      equippedSuitId: bestSuit,
    });
    setActiveModal('none');
    showBanner({
      id: `rebirth_${nextRebirths}`,
      title: `Rebirth ${nextRebirths} Done!`,
      subtitle: `You now earn ${getRebirthMultiplier(nextRebirths)}x cash forever`,
      accent: '#c084fc',
    });
  };

  const handleSelectZone = (zoneId: SkyZoneId) => {
    const zone = getZoneById(zoneId);
    if (save.bestAltitude < zone.unlockAltitude) return;
    soundEngine.playClick();
    persistSave({ ...save, selectedZoneId: zoneId });
    setActiveModal('none');
    showToast(`Start world set to ${zone.name}`);
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    soundEngine.playClick();
    persistSave(
      {
        ...save,
        settings: { ...save.settings, ...patch },
      },
      false
    );
  };

  const handleResetSave = () => {
    soundEngine.playClick();
    const fresh = createDefaultSave();
    persistSave(fresh, false);
    setFlightResult(null);
    setMode('home');
    engineRef.current?.returnHome();
    showToast('Save cleared. Starting fresh!');
  };

  const handleSignIn = async () => {
    soundEngine.playClick();
    try {
      await signInWithGoogle();
    } catch {
      showToast('Sign in did not go through.');
    }
  };

  const handleSignOut = async () => {
    soundEngine.playClick();
    await signOutUser();
    showToast('Signed out. Your save is still here.');
  };

  const handleUpdateName = (name: string) => {
    const safe = sanitizeDisplayName(name);
    soundEngine.playClick();
    persistSave({ ...save, displayName: safe });
    showToast(`Name changed to ${safe}`);
  };

  const toggleSound = () => {
    soundEngine.unlock();
    const nextMuted = !save.soundMuted;
    persistSave({ ...save, soundMuted: nextMuted }, false);
    if (!nextMuted) soundEngine.playClick();
  };

  const toggleMusic = () => {
    soundEngine.unlock();
    const nextMuted = !save.musicMuted;
    persistSave({ ...save, musicMuted: nextMuted }, false);
    soundEngine.playClick();
  };

  const fuelPct = telemetry.maxFuel > 0 ? (telemetry.fuel / telemetry.maxFuel) * 100 : 0;
  const boostPct = telemetry.maxBoost > 0 ? (telemetry.boost / telemetry.maxBoost) * 100 : 0;
  const canLaunchBest = save.bestAltitude >= 20;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b1628] text-slate-100">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Graceful WebGL fallback */}
      {!webglReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#0b1628] via-[#13284b] to-[#0b1628] p-6 text-center">
          <h1 className="font-display text-4xl font-bold text-white">Altitude Rush</h1>
          <p className="mt-2 max-w-sm text-sm text-slate-300">
            {webglError || 'Loading 3D world…'}
          </p>
        </div>
      )}

      {/* Celebration Sprinklers (Confetti & sparkles across the screen on new area) */}
      {sprinkleBurst && (
        <AreaSprinklers
          key={`sprinkles_${sprinkleBurst.id}`}
          burstKey={sprinkleBurst.id}
          accent={sprinkleBurst.accent}
          palette={sprinkleBurst.palette}
        />
      )}

      {/* Celebration Banner (Upgraded New Area Popup / Compact alerts) */}
      {banner &&
        (banner.variant === 'zone' ? (
          <div
            key={banner.id}
            className="animate-zone-popup pointer-events-none fixed top-24 left-1/2 z-30 w-[min(92vw,360px)] rounded-2xl border-2 px-6 py-4 text-center"
            style={{
              background: 'linear-gradient(180deg, rgba(16, 25, 44, 0.96) 0%, rgba(7, 11, 21, 0.96) 100%)',
              borderColor: banner.accent,
              boxShadow: `0 0 38px ${banner.accent}66, 0 18px 40px rgba(2, 6, 23, 0.65)`,
            }}
          >
            <div
              className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] uppercase"
              style={{ color: banner.accent }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              New Area!
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <div className="font-display text-3xl font-bold tracking-wide text-white">
              {banner.title}
            </div>
            <div className="mt-1 text-xs font-medium text-slate-200">{banner.subtitle}</div>
          </div>
        ) : (
          <div
            key={banner.id}
            className="animate-milestone pointer-events-none fixed top-24 left-1/2 z-30 w-max max-w-[90vw] rounded-2xl border px-5 py-2.5 text-center shadow-2xl"
            style={{
              background: 'rgba(10, 16, 30, 0.92)',
              borderColor: banner.accent,
            }}
          >
            <div className="font-display text-xl font-bold tracking-wide" style={{ color: banner.accent }}>
              {banner.title}
            </div>
            <div className="text-xs font-medium text-slate-200">{banner.subtitle}</div>
          </div>
        ))}

      {/* Lightweight Toast */}
      {toast && (
        <div className="hud-surface-strong pointer-events-none fixed top-20 right-4 z-50 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* ================= HOME / LAUNCHPAD HUD ================= */}
      {mode === 'home' && activeModal !== 'shop' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
          {/* Subtle readability scrim at top & bottom sky edges */}
          <div
            className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-36"
            style={{
              background:
                'linear-gradient(180deg, rgba(7,13,24,0.48) 0%, rgba(7,13,24,0) 100%)',
            }}
          />
          <div
            className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-44"
            style={{
              background:
                'linear-gradient(0deg, rgba(7,13,24,0.62) 0%, rgba(7,13,24,0) 100%)',
            }}
          />

          {/* Top bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="pointer-events-auto hud-surface flex items-center gap-4 rounded-2xl px-4 py-2.5">
              <div>
                <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Cash
                </div>
                <div className="font-mono-num text-base font-bold leading-tight text-amber-400 sm:text-lg">
                  {formatCash(save.cash)}
                </div>
              </div>
              <div className="h-7 w-px bg-white/10" />
              <div>
                <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Best
                </div>
                <div className="font-mono-num text-base font-bold leading-tight text-white sm:text-lg">
                  {formatAltitude(save.bestAltitude)}
                </div>
              </div>
              <div className="hidden h-7 w-px bg-white/10 sm:block" />
              <div className="hidden sm:block">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Cash Boost
                </div>
                <div className="font-mono-num text-base font-bold leading-tight text-purple-300">
                  {getRebirthMultiplier(save.rebirths)}x · R{save.rebirths}
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={save.soundMuted ? 'Unmute sound' : 'Mute sound'}
                className="hud-surface flex h-11 w-11 items-center justify-center rounded-xl text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
              >
                {save.soundMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveModal('account');
                }}
                className="hud-surface flex h-11 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/15"
              >
                <UserIcon className="h-4 w-4 text-sky-300" />
                <span className="max-w-[96px] truncate">{user ? save.displayName : 'Sign In'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveModal('settings');
                }}
                aria-label="Open menu"
                className="hud-surface flex h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/15"
              >
                <Menu className="h-4 w-4 text-amber-300" />
                <span className="hidden sm:inline">Menu</span>
              </button>
            </div>
          </div>

          {/* Floating Hero Title (Upper center, keeps pilot totally clear!) */}
          <div className="pointer-events-none mx-auto -mt-auto mb-auto pt-2 text-center sm:pt-3">
            <h1
              className="font-display text-4xl font-bold tracking-wider text-white sm:text-6xl"
              style={{
                textShadow: '0 8px 28px rgba(2, 6, 23, 0.65), 0 2px 6px rgba(2, 6, 23, 0.5)',
              }}
            >
              ALTITUDE RUSH
            </h1>
            <p
              className="mt-1.5 text-xs font-semibold tracking-wide text-slate-100 sm:text-sm"
              style={{ textShadow: '0 2px 10px rgba(2, 6, 23, 0.78)' }}
            >
              {equippedJetpack.name}
              <span className="mx-2 text-slate-400" aria-hidden="true">·</span>
              {activeZone.name}
            </p>
          </div>

          {/* Bottom Unified Launch Dock */}
          <div className="pointer-events-auto mx-auto flex w-full max-w-4xl flex-col items-center gap-2.5">
            {/* Launch Mode Switch + Primary Launch CTA row */}
            <div className="flex w-full max-w-md flex-col items-center gap-2 sm:max-w-xl sm:flex-row sm:justify-center sm:gap-3">
              <div className="hud-surface flex items-center gap-1 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => handleSetLaunchMode('ground')}
                  className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                    save.launchMode === 'ground'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Start: Ground
                </button>
                <button
                  type="button"
                  disabled={!canLaunchBest}
                  onClick={() => handleSetLaunchMode('best')}
                  className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                    save.launchMode === 'best' && canLaunchBest
                      ? 'bg-sky-500 text-slate-950'
                      : canLaunchBest
                        ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                        : 'cursor-not-allowed text-slate-500'
                  }`}
                >
                  Start: Best ({formatAltitude(save.bestAltitude)})
                </button>
              </div>

              <button
                type="button"
                onClick={startFlight}
                className="btn-cta-amber flex w-full max-w-[240px] items-center justify-center gap-2.5 rounded-2xl px-8 py-3.5 font-display text-2xl font-bold tracking-wider sm:w-52"
              >
                <Play className="h-6 w-6 fill-current" />
                FLY
              </button>
            </div>

            <div className="hud-surface flex w-full items-center justify-between gap-1 overflow-x-auto rounded-2xl p-1.5 sm:justify-center sm:gap-2">
              <DockButton
                icon={<ShoppingBag className="h-4 w-4 text-amber-300" />}
                label="Shop"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveModal('shop');
                }}
              />
              <DockButton
                icon={<Target className="h-4 w-4 text-sky-300" />}
                label="Goals"
                alert={claimableMissionsCount > 0}
                onClick={() => {
                  soundEngine.playClick();
                  setActiveModal('missions');
                }}
              />
              <DockButton
                icon={<Gift className="h-4 w-4 text-emerald-300" />}
                label="Daily"
                alert={dailyInfo.canClaim}
                onClick={() => {
                  soundEngine.playClick();
                  setActiveModal('daily');
                }}
              />
              <DockButton
                icon={<RotateCcw className="h-4 w-4 text-purple-300" />}
                label="Rebirth"
                alert={canRebirthNow}
                onClick={() => {
                  soundEngine.playClick();
                  setActiveModal('rebirth');
                }}
              />
              <DockButton
                icon={<MapPin className="h-4 w-4 text-rose-300" />}
                label="Worlds"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveModal('worlds');
                }}
              />
              <DockButton
                icon={<Trophy className="h-4 w-4 text-yellow-300" />}
                label="Ranks"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveModal('leaderboard');
                }}
              />
            </div>

            {!authReady && (
              <div className="text-[11px] text-slate-300">Checking account…</div>
            )}
          </div>
        </div>
      )}

      {/* ================= ACTIVE FLIGHT HUD ================= */}
      {mode === 'flying' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
          {/* Top Flight Bar */}
          <div className="flex items-start justify-between gap-2">
            {/* Left: Earnings + Active Power-Ups with live draining bars */}
            <div className="space-y-2">
              <div className="hud-surface rounded-2xl px-4 py-2.5">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Earned
                </div>
                <div className="font-mono-num text-lg font-bold leading-tight text-emerald-400 sm:text-xl">
                  +{formatCash(telemetry.earnings + telemetry.bonusEarnings)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300">
                  {telemetry.collectiblesCount} items · {telemetry.speed >= 0 ? `+${telemetry.speed}` : telemetry.speed} m/s
                </div>
              </div>

              {(telemetry.shieldActive || telemetry.speedTimer > 0 || telemetry.magnetTimer > 0) && (
                <div className="flex flex-col gap-1.5">
                  {telemetry.shieldActive && (
                    <div className="hud-surface flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold text-sky-300">
                      <Shield className="h-3.5 w-3.5 shrink-0" />
                      <span>Shield On</span>
                    </div>
                  )}
                  {telemetry.speedTimer > 0 && (
                    <div className="hud-surface w-36 rounded-xl px-3 py-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-cyan-300">
                        <span className="flex items-center gap-1.5">
                          <Zap className="h-3.5 w-3.5" />
                          Speed
                        </span>
                        <span className="font-mono-num">{telemetry.speedTimer.toFixed(1)}s</span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-cyan-400"
                          style={{ width: `${Math.min(100, (telemetry.speedTimer / 6) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {telemetry.magnetTimer > 0 && (
                    <div className="hud-surface w-36 rounded-xl px-3 py-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-rose-300">
                        <span className="flex items-center gap-1.5">
                          <Magnet className="h-3.5 w-3.5" />
                          Magnet
                        </span>
                        <span className="font-mono-num">{telemetry.magnetTimer.toFixed(1)}s</span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-rose-400"
                          style={{ width: `${Math.min(100, (telemetry.magnetTimer / 8) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Center: Prominent Altitude Altimeter */}
            <div className="hud-surface min-w-[148px] rounded-2xl px-5 py-2.5 text-center sm:min-w-[210px]">
              <div className="font-display font-mono-num text-3xl font-bold leading-none text-white sm:text-4xl">
                {formatAltitude(telemetry.altitude)}
              </div>
              <div className="mt-1 text-[11px] font-medium text-slate-300">
                {save.bestAltitude > 0 && telemetry.altitude > save.bestAltitude ? (
                  <span className="font-bold text-amber-300">Best Height! · {activeZone.name}</span>
                ) : (
                  <>
                    {activeZone.name}
                    {nextMilestone ? ` · Next ${formatAltitude(nextMilestone.altitude)}` : ''}
                  </>
                )}
              </div>
              {nextMilestone && (
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-150"
                    style={{
                      width: `${Math.min(100, (telemetry.maxAltitude / nextMilestone.altitude) * 100)}%`,
                    }}
                  />
                </div>
              )}
            </div>

            {/* Right: Wind, Sound, Menu, Land, FPS */}
            <div className="pointer-events-auto flex flex-col items-end gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label="Toggle sound"
                  className="hud-surface flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
                >
                  {save.soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.clearInputs();
                    soundEngine.playClick();
                    setActiveModal('settings');
                  }}
                  aria-label="Open menu"
                  className="hud-surface flex h-10 w-10 items-center justify-center rounded-xl text-amber-300 transition-colors hover:bg-white/15"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerManualLand()}
                  className="hud-surface h-10 rounded-xl px-3.5 text-xs font-bold text-slate-100 transition-colors hover:bg-white/15"
                >
                  Land
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {save.settings.showFps && (
                  <div className="hud-surface font-mono-num rounded-xl px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                    {telemetry.fps} FPS
                  </div>
                )}
                <div className="hud-surface flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-medium text-slate-200">
                  <Wind className="h-3.5 w-3.5 text-sky-300" />
                  <span className="font-mono-num">{telemetry.windSpeed} mph</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Bars + Mid-fall Recovery Cue + Controls */}
          <div className="pointer-events-auto mx-auto flex w-full max-w-2xl flex-col gap-2.5">
            {telemetry.isRecovering && (
              <div className="mx-auto rounded-xl border border-amber-400/70 bg-amber-500/20 px-4 py-1.5 text-center font-display text-xs font-bold tracking-wider text-amber-200">
                HOLD BOOST TO GO UP
              </div>
            )}

            {/* Fuel & Boost gauges */}
            <div className="hud-surface grid grid-cols-2 gap-4 rounded-2xl px-4 py-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                    <Fuel className={`h-3.5 w-3.5 ${fuelPct < 25 ? 'text-rose-400' : 'text-emerald-400'}`} />
                    Fuel
                  </span>
                  <span className="font-mono-num font-bold text-white">{Math.round(fuelPct)}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      fuelPct < 25 ? 'bg-rose-500' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.max(0, fuelPct)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    Boost
                  </span>
                  <span className="font-mono-num font-bold text-white">{Math.round(boostPct)}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-100"
                    style={{ width: `${Math.max(0, boostPct)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Touch & Mouse Quick Controls */}
            {showTouchControls && (
              <div className="flex items-center justify-between gap-2 sm:justify-center sm:gap-3">
                <button
                  type="button"
                  aria-label="Steer left"
                  onPointerDown={() => engineRef.current?.setControls({ left: true })}
                  onPointerUp={() => engineRef.current?.setControls({ left: false })}
                  onPointerLeave={() => engineRef.current?.setControls({ left: false })}
                  onPointerCancel={() => engineRef.current?.clearInputs()}
                  onTouchCancel={() => engineRef.current?.clearInputs()}
                  className="hud-surface flex h-12 w-16 items-center justify-center rounded-xl text-white active:bg-white/20"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>

                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setControls({ boost: true })}
                  onPointerUp={() => engineRef.current?.setControls({ boost: false })}
                  onPointerLeave={() => engineRef.current?.setControls({ boost: false })}
                  onPointerCancel={() => engineRef.current?.clearInputs()}
                  onTouchCancel={() => engineRef.current?.clearInputs()}
                  className={`btn-cta-amber flex h-12 flex-1 items-center justify-center gap-2 rounded-xl font-display text-base font-bold tracking-wider sm:w-48 sm:flex-none ${
                    telemetry.isBoosting ? 'scale-[0.98] brightness-110' : ''
                  }`}
                >
                  <Flame className="h-5 w-5 fill-current" />
                  BOOST
                </button>

                <button
                  type="button"
                  aria-label="Steer right"
                  onPointerDown={() => engineRef.current?.setControls({ right: true })}
                  onPointerUp={() => engineRef.current?.setControls({ right: false })}
                  onPointerLeave={() => engineRef.current?.setControls({ right: false })}
                  onPointerCancel={() => engineRef.current?.clearInputs()}
                  onTouchCancel={() => engineRef.current?.clearInputs()}
                  className="hud-surface flex h-12 w-16 items-center justify-center rounded-xl text-white active:bg-white/20"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </div>
            )}
            <div className="hidden text-center text-[11px] font-medium text-slate-200/80 sm:block">
              A / D or Arrows to move · Hold Space to boost
            </div>
          </div>
        </div>
      )}

      {/* ================= FLIGHT RESULTS OVERLAY ================= */}
      {mode === 'results' && flightResult && activeModal !== 'shop' && (
        <FlightResultsOverlay
          result={flightResult}
          onPlayAgain={startFlight}
          onOpenShop={() => {
            soundEngine.playClick();
            setActiveModal('shop');
          }}
          onReturnHome={returnHome}
        />
      )}

      {/* ================= MODALS ================= */}
      {activeModal === 'shop' && (
        <ShopModal
          save={save}
          onClose={() => setActiveModal('none')}
          onBuyJetpack={handleBuyJetpack}
          onEquipJetpack={handleEquipJetpack}
          onBuyUpgrade={handleBuyUpgrade}
          onEquipSuit={handleEquipSuit}
          onPreviewChange={handleShopPreviewChange}
          onPreviewAngle={handleShopPreviewAngle}
          onPreviewDrag={handleShopPreviewDrag}
          onPreviewBurst={handleShopPreviewBurst}
        />
      )}
      {activeModal === 'missions' && (
        <MissionsModal
          save={save}
          onClose={() => setActiveModal('none')}
          onClaimMission={handleClaimMission}
        />
      )}
      {activeModal === 'daily' && (
        <DailyRewardsModal
          save={save}
          onClose={() => setActiveModal('none')}
          onClaimDaily={handleClaimDaily}
        />
      )}
      {activeModal === 'rebirth' && (
        <RebirthModal
          save={save}
          onClose={() => setActiveModal('none')}
          onRebirth={handleRebirth}
        />
      )}
      {activeModal === 'worlds' && (
        <WorldsModal
          save={save}
          onClose={() => setActiveModal('none')}
          onSelectZone={handleSelectZone}
        />
      )}
      {activeModal === 'leaderboard' && (
        <LeaderboardModal
          user={user}
          save={save}
          onClose={() => setActiveModal('none')}
          onSignIn={handleSignIn}
        />
      )}
      {activeModal === 'settings' && (
        <SettingsModal
          save={save}
          mode={mode}
          onClose={() => setActiveModal('none')}
          onUpdateSettings={handleUpdateSettings}
          onToggleSound={toggleSound}
          onToggleMusic={toggleMusic}
          onOpenModal={(nextModal) => {
            soundEngine.playClick();
            setActiveModal(nextModal);
          }}
          onManualLand={() => engineRef.current?.triggerManualLand()}
          onReturnHome={returnHome}
          onResetSave={handleResetSave}
        />
      )}
      {activeModal === 'account' && (
        <AccountModal
          user={user}
          save={save}
          syncMessage={syncMessage}
          onClose={() => setActiveModal('none')}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onUpdateName={handleUpdateName}
          onToggleSound={toggleSound}
          onToggleMusic={toggleMusic}
        />
      )}
    </div>
  );
}

const DockButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  alert?: boolean;
  onClick: () => void;
}> = ({ icon, label, alert = false, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`relative flex min-w-[68px] flex-1 flex-col items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-semibold transition-colors sm:flex-none sm:flex-row sm:gap-2 sm:px-4 sm:py-2.5 sm:text-xs ${
      alert
        ? 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
        : 'text-slate-200 hover:bg-white/10 hover:text-white'
    }`}
  >
    {icon}
    <span className="whitespace-nowrap">{label}</span>
    {alert && (
      <span className="text-[10px] font-bold text-amber-400" aria-label="Action available">
        !
      </span>
    )}
  </button>
);
