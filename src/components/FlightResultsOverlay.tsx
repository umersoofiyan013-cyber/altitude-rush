import React, { useEffect, useState } from 'react';
import { Award, Play, ShoppingBag, Trophy } from 'lucide-react';
import { formatAltitude, formatCash, getZoneById } from '../game/data';
import { FlightResult } from '../game/types';

interface FlightResultsOverlayProps {
  result: FlightResult;
  onPlayAgain: () => void;
  onOpenShop: () => void;
  onReturnHome: () => void;
}

export const FlightResultsOverlay: React.FC<FlightResultsOverlayProps> = ({
  result,
  onPlayAgain,
  onOpenShop,
  onReturnHome,
}) => {
  const [displayedEarned, setDisplayedEarned] = useState(0);

  useEffect(() => {
    const duration = 950;
    const start = performance.now();
    let raf = 0;

    const animate = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayedEarned(Math.round(result.totalEarned * eased));
      if (t < 1) raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [result.totalEarned]);

  const bonusTotal = result.moneyBagBonus + result.milestoneBonus;
  const highestZone = getZoneById(result.highestZone);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4">
      <div className="hud-surface-strong animate-panel w-full max-w-lg rounded-2xl p-6 shadow-2xl">
        <div className="text-center">
          {result.isNewBest && (
            <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-300 uppercase">
              <Trophy className="h-4 w-4" />
              New Best Height!
            </div>
          )}
          <h2
            className={`font-display text-3xl font-bold tracking-wide ${
              result.landedReason === 'crash' ? 'text-rose-400' : 'text-white'
            }`}
          >
            {result.landedReason === 'crash'
              ? 'Crash!'
              : result.landedReason === 'manual_land'
                ? 'Nice Landing!'
                : 'Out of Fuel'}
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Top world: <span className="font-semibold text-white">{highestZone.name}</span>
            <span className="mx-2 text-slate-600">·</span>
            Cash Boost: <span className="font-mono-num text-amber-300">{result.multiplierUsed}x</span>
            {result.landedReason === 'crash' && (
              <>
                <span className="mx-2 text-slate-600">·</span>
                <span className="text-rose-300">Buy Safe Landing to lose less cash</span>
              </>
            )}
          </p>
        </div>

        {/* Hero animated cash payout */}
        <div className="my-5 border-y border-white/10 py-4 text-center">
          <div className="text-xs font-semibold tracking-wider text-amber-200 uppercase">
            Cash Earned
          </div>
          <div className="font-display font-mono-num mt-1 text-5xl font-bold text-amber-400">
            +{formatCash(displayedEarned)}
          </div>
        </div>

        {/* Breakdown grid with clean hairlines */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <div className="flex items-baseline justify-between border-b border-white/10 pb-2">
            <span className="text-xs text-slate-400">Top Height</span>
            <span className="font-mono-num font-bold text-white">
              {formatAltitude(result.maxAltitude)}
            </span>
          </div>
          <div className="flex items-baseline justify-between border-b border-white/10 pb-2">
            <span className="text-xs text-slate-400">Flight Cash</span>
            <span className="font-mono-num font-bold text-emerald-400">
              {formatCash(result.distanceEarnings + result.coinEarnings)}
            </span>
          </div>
          <div className="flex items-baseline justify-between border-b border-white/10 pb-2">
            <span className="text-xs text-slate-400">Bonuses</span>
            <span className="font-mono-num font-bold text-amber-300">
              {formatCash(bonusTotal)}
            </span>
          </div>
          <div className="flex items-baseline justify-between border-b border-white/10 pb-2">
            <span className="text-xs text-slate-400">Items</span>
            <span className="font-mono-num font-bold text-sky-300">
              {result.collectiblesCount} ({result.powerUpsCollected} boosts)
            </span>
          </div>
        </div>

        {(result.milestonesHit.length > 0 || result.newlyUnlockedZones.length > 0) && (
          <div className="mt-4 space-y-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            {result.milestonesHit.map((ms) => (
              <div key={ms.altitude} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 text-amber-300" />
                  {ms.label} bonus
                </span>
                <span className="font-mono-num font-bold text-amber-300">
                  +{formatCash(ms.reward)}
                </span>
              </div>
            ))}
            {result.newlyUnlockedZones.map((z) => (
              <div key={z.id} className="font-semibold text-sky-200">
                New world unlocked: {z.name}
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="btn-cta-amber flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 font-display text-xl font-bold tracking-wide"
          >
            <Play className="h-6 w-6 fill-current" />
            PLAY AGAIN
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenShop}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/15"
            >
              <ShoppingBag className="h-4 w-4 text-amber-300" />
              Open Shop
            </button>
            <button
              type="button"
              onClick={onReturnHome}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/15"
            >
              Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
