import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  Award,
  Check,
  Gift,
  Globe,
  Home,
  Lock,
  LogOut,
  MapPin,
  Monitor,
  Music,
  PlaneLanding,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  User as UserIcon,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  DAILY_MISSIONS,
  DAILY_REWARDS,
  formatAltitude,
  formatCash,
  formatCompactNumber,
  getDailyClaimInfo,
  getJetpackById,
  getRebirthMultiplier,
  getRebirthPowerBonus,
  getRebirthRequirement,
  MILESTONES,
  SKY_ZONES,
} from '../game/data';
import {
  GameMode,
  GameSettings,
  GraphicsQuality,
  LeaderboardCategory,
  LeaderboardEntry,
  MissionId,
  ModalType,
  PlayerSaveState,
  SkyZoneId,
  TouchMode,
} from '../game/types';
import { fetchGlobalLeaderboard } from '../firebase/service';

const ModalShell: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, maxWidth = 'max-w-2xl', children }) => (
  <div
    className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6"
    onClick={onClose}
  >
    <div
      className={`hud-surface-strong animate-panel flex max-h-[88vh] w-full ${maxWidth} flex-col overflow-hidden rounded-2xl shadow-2xl`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-bold tracking-wide text-white">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-slate-300">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="modal-scroll flex-1 overflow-y-auto p-5">{children}</div>
    </div>
  </div>
);

export const MissionsModal: React.FC<{
  save: PlayerSaveState;
  onClose: () => void;
  onClaimMission: (id: MissionId) => void;
}> = ({ save, onClose, onClaimMission }) => {
  const [tab, setTab] = useState<'missions' | 'milestones'>('missions');

  return (
    <ModalShell
      title="Goals"
      subtitle={`New goals every day (${save.dailyMissionDate}) · Best: ${formatAltitude(save.bestAltitude)}`}
      onClose={onClose}
    >
      <div className="mb-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('missions')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'missions'
              ? 'bg-amber-500 text-slate-950'
              : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          Today&apos;s Goals ({DAILY_MISSIONS.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('milestones')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'milestones'
              ? 'bg-amber-500 text-slate-950'
              : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          Height Prizes ({save.claimedMilestones.length}/{MILESTONES.length})
        </button>
      </div>

      {tab === 'missions' ? (
        <div className="space-y-3.5">
          {DAILY_MISSIONS.map((def) => {
            const state = save.missions[def.id];
            const done = state.progress >= def.target;
            const pct = Math.min(100, (state.progress / def.target) * 100);
            const progressLabel =
              def.unit === '$'
                ? `${formatCash(state.progress)} / ${formatCash(def.target)}`
                : `${Math.floor(state.progress).toLocaleString('en-US')}${def.unit} / ${def.target.toLocaleString('en-US')}${def.unit}`;

            return (
              <div
                key={def.id}
                className={`rounded-xl border p-4 ${
                  state.claimed
                    ? 'border-emerald-400/30 bg-emerald-500/5'
                    : done
                      ? 'border-amber-400/60 bg-amber-500/10'
                      : 'border-white/10 bg-white/[0.04]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4 shrink-0 text-amber-400" />
                      <h3 className="font-display text-lg font-bold text-white">{def.title}</h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{def.description}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono-num text-sm font-bold text-emerald-400">
                      +{formatCash(def.reward)}
                    </div>
                    <div className="text-[11px] text-slate-400">Reward</div>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-slate-400">Progress</span>
                    <span className="font-mono-num font-semibold text-white">{progressLabel}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        done ? 'bg-emerald-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-3 flex justify-end">
                  {state.claimed ? (
                    <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                      <Check className="h-4 w-4" />
                      Claimed
                    </span>
                  ) : done ? (
                    <button
                      type="button"
                      onClick={() => onClaimMission(def.id)}
                      className="btn-cta-amber rounded-xl px-5 py-2 text-xs font-bold"
                    >
                      Claim {formatCash(def.reward)}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">Keep going</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {MILESTONES.map((ms) => {
            const claimed = save.claimedMilestones.includes(ms.altitude);
            const pct = Math.min(100, (save.bestAltitude / ms.altitude) * 100);
            return (
              <div
                key={ms.altitude}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                  claimed
                    ? 'border-emerald-400/35 bg-emerald-500/10'
                    : 'border-white/10 bg-white/[0.04]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Award
                      className={`h-4 w-4 shrink-0 ${
                        claimed ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    />
                    <h3 className="font-display text-lg font-bold text-white">{ms.label}</h3>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full ${claimed ? 'bg-emerald-400' : 'bg-amber-400'}`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                  <p className="font-mono-num mt-1 text-[11px] text-slate-400">
                    {formatAltitude(Math.min(save.bestAltitude, ms.altitude))} /{' '}
                    {formatAltitude(ms.altitude)}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <div className="font-mono-num text-sm font-bold text-amber-300">
                    +{formatCash(ms.reward)}
                  </div>
                  <div
                    className={`text-[11px] font-semibold ${
                      claimed ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {claimed ? 'Got it' : 'One-time prize'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
};

export const DailyRewardsModal: React.FC<{
  save: PlayerSaveState;
  onClose: () => void;
  onClaimDaily: () => void;
}> = ({ save, onClose, onClaimDaily }) => {
  const info = getDailyClaimInfo(save);
  return (
    <ModalShell
      title="Daily Gifts"
      subtitle={`7-day streak · Day ${info.streakDisplay} of 7`}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {DAILY_REWARDS.map((item) => {
          const isClaimed = info.canClaim
            ? item.day < info.nextDay
            : item.day <= info.streakDisplay;
          const isToday = info.canClaim && item.day === info.nextDay;
          return (
            <div
              key={item.day}
              className={`flex flex-col items-center rounded-xl border p-4 text-center ${
                item.day === 7 ? 'sm:col-span-2' : ''
              } ${
                isToday
                  ? 'border-amber-400 bg-amber-500/15'
                  : isClaimed
                    ? 'border-emerald-400/40 bg-emerald-500/10'
                    : 'border-white/10 bg-white/[0.04]'
              }`}
            >
              <span className="text-xs font-semibold text-slate-300">{item.label}</span>
              <Gift
                className={`my-2.5 h-7 w-7 ${
                  isToday ? 'text-amber-300' : isClaimed ? 'text-emerald-400' : 'text-slate-400'
                }`}
              />
              <span className="font-mono-num text-base font-bold text-white">
                {formatCash(item.reward)}
              </span>
              <span className="mt-1 text-[11px] text-slate-300">
                {isClaimed ? 'Got it' : isToday ? 'Open!' : 'Locked'}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-col items-center gap-2 border-t border-white/10 pt-5">
        {info.canClaim ? (
          <button
            type="button"
            onClick={onClaimDaily}
            className="btn-cta-amber w-full max-w-xs rounded-xl px-6 py-3 text-sm font-bold"
          >
            Get Day {info.nextDay} · {formatCash(info.reward)}
          </button>
        ) : (
          <div className="text-center">
            <p className="text-sm font-semibold text-emerald-400">
              You got today&apos;s gift!
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Come back tomorrow for the next gift.
            </p>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export const RebirthModal: React.FC<{
  save: PlayerSaveState;
  onClose: () => void;
  onRebirth: () => void;
}> = ({ save, onClose, onRebirth }) => {
  const req = getRebirthRequirement(save.rebirths);
  const currentMult = getRebirthMultiplier(save.rebirths);
  const nextMult = getRebirthMultiplier(save.rebirths + 1);
  const currentPower = Math.round((getRebirthPowerBonus(save.rebirths) - 1) * 100);
  const nextPower = Math.round((getRebirthPowerBonus(save.rebirths + 1) - 1) * 100);
  const hasCash = save.cash >= req.cashRequired;
  const hasAlt = save.bestAltitude >= req.altitudeRequired;
  const canRebirth = hasCash && hasAlt;

  const nextUnlockNote =
    save.rebirths === 0
      ? 'Phoenix Ascend jetpack + Starlight Gold suit'
      : save.rebirths === 1
        ? 'Void Strider jetpack + Cosmic Prism suit'
        : save.rebirths === 2
          ? 'Celestial Crown jetpack + Celestial Halo suit'
          : 'More cash & faster flying forever';

  return (
    <ModalShell
      title="Rebirth"
      subtitle={`Rebirths: ${save.rebirths} · Cash boost: ${currentMult}x`}
      onClose={onClose}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <p className="text-xs text-slate-400">Cash Boost</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {currentMult}x <span className="text-amber-400">→ {nextMult}x</span>
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <p className="text-xs text-slate-400">Extra Power Forever</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            +{currentPower}% <span className="text-emerald-400">→ +{nextPower}%</span>
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
        <h3 className="text-sm font-semibold text-white">Next Rebirth Prize</h3>
        <p className="mt-1 text-xs text-amber-300">{nextUnlockNote}</p>
        <p className="mt-3 text-xs leading-relaxed text-slate-300">
          Rebirth resets your cash, 5 upgrades, and shop jetpacks back to Rookie.
          You keep your rebirths, cash boost, rebirth jetpacks &amp; suits, best height,
          unlocked worlds, top 10 flights, and total cash earned.
        </p>
      </div>

      <div className="mt-4 space-y-2.5">
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm">
          <span className="text-slate-300">Cash Needed</span>
          <span className={`font-mono-num font-bold ${hasCash ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatCash(save.cash)} / {formatCash(req.cashRequired)}
          </span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm">
          <span className="text-slate-300">Best Height Needed</span>
          <span className={`font-mono-num font-bold ${hasAlt ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatAltitude(save.bestAltitude)} / {formatAltitude(req.altitudeRequired)}
          </span>
        </div>
      </div>

      <button
        type="button"
        disabled={!canRebirth}
        onClick={onRebirth}
        className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-display text-lg font-bold transition-colors ${
          canRebirth
            ? 'bg-purple-500 text-white hover:bg-purple-400'
            : 'cursor-not-allowed border border-white/10 bg-white/5 text-slate-400'
        }`}
      >
        <RotateCcw className="h-5 w-5" />
        {canRebirth ? `Rebirth to ${save.rebirths + 1}` : 'Not ready yet'}
      </button>
    </ModalShell>
  );
};

export const WorldsModal: React.FC<{
  save: PlayerSaveState;
  onClose: () => void;
  onSelectZone: (id: SkyZoneId) => void;
}> = ({ save, onClose, onSelectZone }) => (
  <ModalShell
    title="Worlds"
    subtitle={`Best height: ${formatAltitude(save.bestAltitude)} · Pick where to start`}
    onClose={onClose}
  >
    <div className="space-y-3">
      {SKY_ZONES.map((zone) => {
        const unlocked = save.bestAltitude >= zone.unlockAltitude;
        const selected = save.selectedZoneId === zone.id;
        return (
          <div
            key={zone.id}
            className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
              selected
                ? 'border-amber-400/80 bg-amber-500/10'
                : 'border-white/10 bg-white/[0.04]'
            }`}
          >
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <div
                className="h-12 w-12 shrink-0 rounded-xl border border-white/20"
                style={{
                  background: `linear-gradient(180deg, ${zone.skyTop}, ${zone.skyMid}, ${zone.skyHorizon})`,
                }}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0" style={{ color: zone.accentHex }} />
                  <h3 className="font-display text-lg font-bold text-white">{zone.name}</h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-300">{zone.description}</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {zone.unlockAltitude === 0
                    ? 'Start world'
                    : `Opens at ${formatAltitude(zone.unlockAltitude)}`}
                </p>
              </div>
            </div>

            {selected ? (
              <span className="shrink-0 whitespace-nowrap text-xs font-bold text-amber-300">
                Picked
              </span>
            ) : unlocked ? (
              <button
                type="button"
                onClick={() => onSelectZone(zone.id)}
                className="btn-cta-sky shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold"
              >
                Pick
              </button>
            ) : (
              <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-xs text-slate-400">
                <Lock className="h-3.5 w-3.5" />
                {formatAltitude(zone.unlockAltitude)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  </ModalShell>
);

export const LeaderboardModal: React.FC<{
  user: User | null;
  save: PlayerSaveState;
  onClose: () => void;
  onSignIn: () => void;
}> = ({ user, save, onClose, onSignIn }) => {
  const [boardScope, setBoardScope] = useState<'global' | 'local'>('global');
  const [category, setCategory] = useState<LeaderboardCategory>('bestAltitude');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBoard = async (cat: LeaderboardCategory) => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchGlobalLeaderboard(cat, 25);
      setEntries(rows);
    } catch {
      setError('Could not load scores right now. Try again in a moment.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (boardScope === 'global') {
      loadBoard(category);
    }
  }, [boardScope, category]);

  const tabs: { id: LeaderboardCategory; label: string }[] = [
    { id: 'bestAltitude', label: 'Best Height' },
    { id: 'totalMoneyEarned', label: 'Total Cash' },
    { id: 'totalFlights', label: 'Flights' },
    { id: 'rebirths', label: 'Rebirths' },
  ];

  const formatScore = (row: LeaderboardEntry): string => {
    if (category === 'bestAltitude') return formatAltitude(row.bestAltitude);
    if (category === 'totalMoneyEarned') return formatCash(row.totalMoneyEarned);
    if (category === 'totalFlights') return formatCompactNumber(row.totalFlights);
    return `${row.rebirths}`;
  };

  return (
    <ModalShell
      title={boardScope === 'global' ? 'Top Scores' : 'My Top 10'}
      subtitle={
        boardScope === 'global'
          ? 'Online scores from real players'
          : 'Your best flights on this device'
      }
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setBoardScope('global')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              boardScope === 'global'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            Online Top
          </button>
          <button
            type="button"
            onClick={() => setBoardScope('local')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              boardScope === 'local'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            My Top 10 ({save.localTop10.length})
          </button>
        </div>

        {boardScope === 'global' && (
          <button
            type="button"
            onClick={() => loadBoard(category)}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        )}
      </div>

      {boardScope === 'local' ? (
        save.localTop10.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-10 text-center">
            <Trophy className="mx-auto h-9 w-9 text-amber-400/80" />
            <p className="mt-3 font-display text-lg font-bold text-white">No flights yet</p>
            <p className="mt-1 text-xs text-slate-400">
              Finish a flight to save your best runs here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]">
            {save.localTop10.map((run, idx) => (
              <div
                key={`${run.date}_${run.alt}_${idx}`}
                className={`flex items-center justify-between gap-3 px-4 py-3 text-sm ${
                  idx === 0 ? 'bg-amber-500/10' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`font-mono-num w-7 text-center text-sm font-bold ${
                      idx === 0
                        ? 'text-amber-400'
                        : idx === 1
                          ? 'text-slate-200'
                          : idx === 2
                            ? 'text-orange-400'
                            : 'text-slate-500'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">{run.jetpackName}</div>
                    <div className="text-[11px] text-slate-400">
                      {run.date}
                      <span className="mx-1.5 text-slate-600">·</span>
                      Rebirth {run.rebirths}
                      <span className="mx-1.5 text-slate-600">·</span>
                      +{formatCash(run.payout)}
                    </div>
                  </div>
                </div>
                <div className="font-mono-num shrink-0 text-right text-sm font-bold text-amber-300">
                  {formatAltitude(run.alt)}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  category === t.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {!user && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/30 bg-sky-500/10 px-4 py-3">
              <div className="flex items-center gap-2.5 text-xs text-sky-100">
                <Globe className="h-4 w-4 shrink-0 text-sky-300" />
                <span>
                  Sign in with Google to put your best ({formatAltitude(save.bestAltitude)}) on the
                  online list.
                </span>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="btn-cta-sky shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-bold"
              >
                Sign in
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-14 text-slate-300">
              <RefreshCw className="h-6 w-6 animate-spin text-amber-400" />
              <p className="mt-2.5 text-sm">Loading scores…</p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-6 text-center">
              <p className="text-sm text-rose-200">{error}</p>
              <button
                type="button"
                onClick={() => loadBoard(category)}
                className="mt-3 rounded-lg bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                Retry
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-10 text-center">
              <Trophy className="mx-auto h-9 w-9 text-amber-400/80" />
              <p className="mt-3 font-display text-lg font-bold text-white">No scores yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Sign in with Google and fly to be #1!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]">
              {entries.map((row, idx) => {
                const isMe = user?.uid === row.userId;
                const jp = getJetpackById(row.equippedJetpack);
                return (
                  <div
                    key={row.userId}
                    className={`flex items-center justify-between gap-3 px-4 py-3 text-sm ${
                      isMe ? 'bg-amber-500/10' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`font-mono-num w-7 text-center text-sm font-bold ${
                          idx === 0
                            ? 'text-amber-400'
                            : idx === 1
                              ? 'text-slate-200'
                              : idx === 2
                                ? 'text-orange-400'
                                : 'text-slate-500'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">
                          {row.displayName} {isMe ? '(You)' : ''}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {jp.name}
                          <span className="mx-1.5 text-slate-600">·</span>
                          Rebirth {row.rebirths}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono-num shrink-0 text-right text-sm font-bold text-amber-300">
                      {formatScore(row)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </ModalShell>
  );
};

export const SettingsModal: React.FC<{
  save: PlayerSaveState;
  mode: GameMode;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onOpenModal: (modal: ModalType) => void;
  onManualLand: () => void;
  onReturnHome: () => void;
  onResetSave: () => void;
}> = ({
  save,
  mode,
  onClose,
  onUpdateSettings,
  onToggleSound,
  onToggleMusic,
  onOpenModal,
  onManualLand,
  onReturnHome,
  onResetSave,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const { settings } = save;

  const graphicsOpts: { id: GraphicsQuality; label: string }[] = [
    { id: 'low', label: 'Low' },
    { id: 'med', label: 'Medium' },
    { id: 'high', label: 'High' },
  ];

  const touchOpts: { id: TouchMode; label: string }[] = [
    { id: 'auto', label: 'Auto' },
    { id: 'always', label: 'Always' },
    { id: 'hide', label: 'Hide' },
  ];

  const toggleItems: {
    key: 'vsync120' | 'shake' | 'speedLines' | 'particles' | 'showFps';
    label: string;
    desc: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'vsync120',
      label: 'Extra Smooth Physics',
      desc: 'Smoother flying math on fast screens',
      icon: <Activity className="h-4 w-4 text-sky-300" />,
    },
    {
      key: 'shake',
      label: 'Camera Shake',
      desc: 'Small bump feel when boosting or crashing',
      icon: <Wind className="h-4 w-4 text-amber-300" />,
    },
    {
      key: 'speedLines',
      label: 'Wind Lines',
      desc: 'Air streaks when you fly fast',
      icon: <Sparkles className="h-4 w-4 text-cyan-300" />,
    },
    {
      key: 'particles',
      label: 'Sparks & Smoke',
      desc: 'Flames, smoke & pickup sparks',
      icon: <Sparkles className="h-4 w-4 text-rose-300" />,
    },
    {
      key: 'showFps',
      label: 'Show Speed (FPS)',
      desc: 'Show game speed number while flying',
      icon: <Monitor className="h-4 w-4 text-emerald-300" />,
    },
  ];

  return (
    <ModalShell
      title="Menu & Settings"
      subtitle="Quick jump, picture, controls & save"
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      {/* Quick Jump Hub */}
      <div className="mb-5">
        <div className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Quick Menu
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          <MenuTile icon={<ShoppingBag className="h-4 w-4 text-amber-300" />} label="Shop" onClick={() => onOpenModal('shop')} />
          <MenuTile icon={<Target className="h-4 w-4 text-sky-300" />} label="Goals" onClick={() => onOpenModal('missions')} />
          <MenuTile icon={<Gift className="h-4 w-4 text-emerald-300" />} label="Daily" onClick={() => onOpenModal('daily')} />
          <MenuTile icon={<RotateCcw className="h-4 w-4 text-purple-300" />} label="Rebirth" onClick={() => onOpenModal('rebirth')} />
          <MenuTile icon={<Trophy className="h-4 w-4 text-yellow-300" />} label="Ranks" onClick={() => onOpenModal('leaderboard')} />
          <MenuTile icon={<MapPin className="h-4 w-4 text-rose-300" />} label="Worlds" onClick={() => onOpenModal('worlds')} />
          <MenuTile icon={<UserIcon className="h-4 w-4 text-sky-200" />} label="Account" onClick={() => onOpenModal('account')} />
          {mode === 'flying' ? (
            <MenuTile
              icon={<PlaneLanding className="h-4 w-4 text-emerald-300" />}
              label="Land"
              accent
              onClick={() => {
                onClose();
                onManualLand();
              }}
            />
          ) : (
            <MenuTile
              icon={<Home className="h-4 w-4 text-slate-200" />}
              label="Title"
              onClick={() => {
                onClose();
                onReturnHome();
              }}
            />
          )}
        </div>
      </div>

      {/* Graphics & Touch Segmented Controls */}
      <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Monitor className="h-3.5 w-3.5 text-amber-300" />
            Picture Quality
          </div>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            {graphicsOpts.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ graphics: opt.id })}
                className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                  settings.graphics === opt.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Smartphone className="h-3.5 w-3.5 text-sky-300" />
            Phone Buttons
          </div>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            {touchOpts.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ touchMode: opt.id })}
                className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                  settings.touchMode === opt.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Audio */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onToggleSound}
          className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${
            save.soundMuted
              ? 'border-white/10 bg-white/5 text-slate-400'
              : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {save.soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          Sound: {save.soundMuted ? 'Off' : 'On'}
        </button>
        <button
          type="button"
          onClick={onToggleMusic}
          className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${
            save.musicMuted
              ? 'border-white/10 bg-white/5 text-slate-400'
              : 'border-sky-400/40 bg-sky-500/10 text-sky-300'
          }`}
        >
          <Music className="h-4 w-4" />
          Music: {save.musicMuted ? 'Off' : 'On'}
        </button>
      </div>

      {/* Gameplay & Visual Toggles */}
      <div className="mt-4 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
        {toggleItems.map((item) => {
          const active = settings[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onUpdateSettings({ [item.key]: !active })}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5">
                  {item.icon}
                </div>
                <div>
                  <div className="text-xs font-bold text-white">{item.label}</div>
                  <div className="text-[11px] text-slate-400">{item.desc}</div>
                </div>
              </div>
              <span
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-white/10 text-slate-400'
                }`}
              >
                {active ? 'ON' : 'OFF'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Footer Actions & Two-Step Save Reset */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
        <div className="flex items-center gap-2">
          {mode === 'flying' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onManualLand();
              }}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30"
            >
              <PlaneLanding className="h-3.5 w-3.5" />
              Land Now
            </button>
          )}
          {mode !== 'home' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onReturnHome();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/15"
            >
              <Home className="h-3.5 w-3.5" />
              Title Screen
            </button>
          )}
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Save
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-rose-300">Clear your save?</span>
            <button
              type="button"
              onClick={() => {
                setConfirmReset(false);
                onResetSave();
                onClose();
              }}
              className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-400"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

const MenuTile: React.FC<{
  icon: React.ReactNode;
  label: string;
  accent?: boolean;
  onClick: () => void;
}> = ({ icon, label, accent = false, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-[11px] font-semibold transition-colors ${
      accent
        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
        : 'border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/10 hover:text-white'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

export const AccountModal: React.FC<{
  user: User | null;
  save: PlayerSaveState;
  syncMessage: string;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateName: (name: string) => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
}> = ({
  user,
  save,
  syncMessage,
  onClose,
  onSignIn,
  onSignOut,
  onUpdateName,
  onToggleSound,
  onToggleMusic,
}) => {
  const [nameInput, setNameInput] = useState(save.displayName);

  return (
    <ModalShell title="Account & Sound" subtitle={syncMessage} onClose={onClose} maxWidth="max-w-lg">
      <div className="space-y-5">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Your Name
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={nameInput}
              maxLength={24}
              onChange={(e) => setNameInput(e.target.value)}
              className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              placeholder="SkyPilot"
            />
            <button
              type="button"
              onClick={() => onUpdateName(nameInput)}
              className="btn-cta-amber rounded-xl px-4 py-2.5 text-xs font-bold"
            >
              Save
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onToggleSound}
            className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
              save.soundMuted
                ? 'border-white/10 bg-white/5 text-slate-400'
                : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {save.soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            Sound: {save.soundMuted ? 'Off' : 'On'}
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
              save.musicMuted
                ? 'border-white/10 bg-white/5 text-slate-400'
                : 'border-sky-400/40 bg-sky-500/10 text-sky-300'
            }`}
          >
            <Music className="h-4 w-4" />
            Music: {save.musicMuted ? 'Off' : 'On'}
          </button>
        </div>

        <div className="border-t border-white/10 pt-4">
          {user ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
                  {user.displayName || 'Google Pilot'}
                </p>
                <p className="truncate text-xs text-slate-400">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/15"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 text-center">
              <p className="text-xs text-slate-300">
                Your game is saved on this device right now. Sign in with Google to save it online
                and join the Top Scores list.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="w-full rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-200"
              >
                Sign in with Google
              </button>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
