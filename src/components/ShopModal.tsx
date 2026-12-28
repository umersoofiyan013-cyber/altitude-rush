import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Eye,
  Flame,
  Fuel,
  Lock,
  Magnet,
  RotateCw,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  CORE_UPGRADES,
  formatCash,
  getJetpackById,
  getSuitById,
  getUpgradeCost,
  JETPACKS,
  SUIT_COSMETICS,
} from '../game/data';
import {
  JetpackConfig,
  JetpackId,
  PlayerSaveState,
  SuitCosmeticId,
  UpgradeId,
} from '../game/types';

interface ShopModalProps {
  save: PlayerSaveState;
  onClose: () => void;
  onBuyJetpack: (jetpack: JetpackConfig) => void;
  onEquipJetpack: (id: JetpackId) => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onEquipSuit: (id: SuitCosmeticId) => void;
  onPreviewChange: (jetpackId: JetpackId, suitId: SuitCosmeticId, isMobileLayout: boolean) => void;
  onPreviewAngle: (preset: 'back' | 'three_quarter' | 'front' | 'spin') => void;
  onPreviewDrag: (deltaRadians: number) => void;
  onPreviewBurst: (colorHex?: string) => void;
}

const UPGRADE_META: Record<UpgradeId, { icon: React.ReactNode; color: string }> = {
  tank: { icon: <Fuel className="h-4 w-4 text-sky-300" />, color: '#38bdf8' },
  power: { icon: <Zap className="h-4 w-4 text-amber-300" />, color: '#fbbf24' },
  pull: { icon: <Magnet className="h-4 w-4 text-rose-300" />, color: '#fb7185' },
  landing: { icon: <ShieldCheck className="h-4 w-4 text-emerald-300" />, color: '#34d399' },
  lucky: { icon: <Coins className="h-4 w-4 text-yellow-300" />, color: '#facc15' },
};

export const ShopModal: React.FC<ShopModalProps> = ({
  save,
  onClose,
  onBuyJetpack,
  onEquipJetpack,
  onBuyUpgrade,
  onEquipSuit,
  onPreviewChange,
  onPreviewAngle,
  onPreviewDrag,
  onPreviewBurst,
}) => {
  const [tab, setTab] = useState<'jetpacks' | 'upgrades' | 'suits'>('jetpacks');
  const [previewJetpackId, setPreviewJetpackId] = useState<JetpackId>(save.equippedJetpackId);
  const [previewSuitId, setPreviewSuitId] = useState<SuitCosmeticId>(save.equippedSuitId);
  const [activeAngle, setActiveAngle] = useState<'back' | 'three_quarter' | 'front'>('three_quarter');
  const [isSpinning, setIsSpinning] = useState(false);
  const [isMobileLayout, setIsMobileLayout] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  );

  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  useEffect(() => {
    const onResize = () => setIsMobileLayout(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Keep live 3D character synced with whatever jetpack/suit user is inspecting
  useEffect(() => {
    onPreviewChange(previewJetpackId, previewSuitId, isMobileLayout);
  }, [isMobileLayout, onPreviewChange, previewJetpackId, previewSuitId]);

  // Sync preview if equipped jetpack changes externally (e.g., right after buying)
  useEffect(() => {
    setPreviewJetpackId(save.equippedJetpackId);
  }, [save.equippedJetpackId]);

  useEffect(() => {
    setPreviewSuitId(save.equippedSuitId);
  }, [save.equippedSuitId]);

  const equippedJp = getJetpackById(save.equippedJetpackId);
  const previewJp = getJetpackById(previewJetpackId);
  const previewSuit = getSuitById(previewSuitId);

  const previewOwned = save.ownedJetpacks.includes(previewJp.id);
  const previewEquipped = save.equippedJetpackId === previewJp.id;
  const previewRebirthLocked =
    Boolean(previewJp.rebirthRequired) && save.rebirths < (previewJp.rebirthRequired ?? 0);
  const previewCanAfford = save.cash >= previewJp.price;

  const previewSuitLocked = save.rebirths < previewSuit.rebirthRequired;
  const previewSuitEquipped = save.equippedSuitId === previewSuit.id;

  const maxPower = 13.5;
  const maxFuel = 1500;
  const maxBoost = 6.8;

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    lastXRef.current = e.clientX;
    setIsSpinning(false);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    onPreviewDrag(dx * 0.014);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const selectAngle = (preset: 'back' | 'three_quarter' | 'front') => {
    setActiveAngle(preset);
    setIsSpinning(false);
    onPreviewAngle(preset);
  };

  const toggleSpin = () => {
    setIsSpinning((prev) => !prev);
    onPreviewAngle('spin');
  };

  const triggerBuyJetpack = (jp: JetpackConfig) => {
    setPreviewJetpackId(jp.id);
    onBuyJetpack(jp);
    onPreviewBurst(jp.flameColor);
  };

  const triggerEquipJetpack = (jp: JetpackConfig) => {
    setPreviewJetpackId(jp.id);
    onEquipJetpack(jp.id);
    onPreviewBurst(jp.flameColor);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex flex-col md:flex-row">
      {/* ================= OPEN 3D CHARACTER SHOWCASE STAGE ================= */}
      <div
        className="pointer-events-auto relative flex h-[42vh] w-full flex-col justify-between p-3 sm:p-5 md:h-full md:flex-1"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        style={{ cursor: 'grab' }}
      >
        {/* Subtle scrim along bottom edge so text over bright sky is razor sharp */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,13,24,0) 0%, rgba(7,13,24,0.72) 100%)',
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-24"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,13,24,0.58) 0%, rgba(7,13,24,0) 100%)',
          }}
        />

        {/* Top-left subtle showcase header */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div>
            <div
              className="font-display text-lg font-bold tracking-wide text-white sm:text-xl"
              style={{ textShadow: '0 2px 12px rgba(2,6,23,0.65)' }}
            >
              {tab === 'suits' ? previewSuit.name : previewJp.name}
            </div>
            <div
              className="text-xs font-medium text-slate-200/90"
              style={{ textShadow: '0 2px 8px rgba(2,6,23,0.75)' }}
            >
              {tab === 'suits'
                ? previewSuitEquipped
                  ? 'Wearing this · Drag to turn'
                  : previewSuitLocked
                    ? `Get at Rebirth ${previewSuit.rebirthRequired} · Drag to turn`
                    : 'Trying it on · Drag to turn'
                : previewEquipped
                  ? 'Wearing now · Drag to turn'
                  : previewOwned
                    ? 'You own this · Drag to turn'
                    : previewRebirthLocked
                      ? `Rebirth ${previewJp.rebirthRequired} only · Trying it on`
                      : `Trying it on · ${formatCash(previewJp.price)}`}
            </div>
          </div>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            aria-label="Close shop"
            className="hud-surface flex h-10 w-10 items-center justify-center rounded-xl text-slate-200 transition-colors hover:bg-white/15 hover:text-white md:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Bottom-center interactive camera presets & live action bar */}
        <div
          className="relative z-10 mx-auto flex w-full max-w-md flex-col items-center gap-2"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Compact turntable camera switcher */}
          <div className="hud-surface flex items-center gap-1 rounded-xl p-1">
            <AngleBtn label="Back" active={!isSpinning && activeAngle === 'back'} onClick={() => selectAngle('back')} />
            <AngleBtn label="3/4" active={!isSpinning && activeAngle === 'three_quarter'} onClick={() => selectAngle('three_quarter')} />
            <AngleBtn label="Front" active={!isSpinning && activeAngle === 'front'} onClick={() => selectAngle('front')} />
            <button
              type="button"
              onClick={toggleSpin}
              className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                isSpinning
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <RotateCw className={`h-3.5 w-3.5 ${isSpinning ? 'animate-spin' : ''}`} />
              Spin
            </button>
            <button
              type="button"
              onClick={() => onPreviewBurst(previewJp.flameColor)}
              className="flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-amber-300 transition-colors hover:bg-amber-500/20"
            >
              <Flame className="h-3.5 w-3.5" />
              Test
            </button>
          </div>

          {/* Direct CTA for whatever is currently shown on the character */}
          {tab === 'jetpacks' && !previewEquipped && (
            <div className="hidden w-full max-w-xs md:block">
              {previewOwned ? (
                <button
                  type="button"
                  onClick={() => triggerEquipJetpack(previewJp)}
                  className="btn-cta-sky flex w-full items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold"
                >
                  Wear {previewJp.name}
                </button>
              ) : previewRebirthLocked ? (
                <div className="hud-surface flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-slate-300">
                  <Lock className="h-3.5 w-3.5 text-purple-300" />
                  Need Rebirth {previewJp.rebirthRequired}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!previewCanAfford}
                  onClick={() => triggerBuyJetpack(previewJp)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold ${
                    previewCanAfford
                      ? 'btn-cta-emerald'
                      : 'hud-surface cursor-not-allowed text-slate-400'
                  }`}
                >
                  Buy &amp; Wear · {formatCash(previewJp.price)}
                </button>
              )}
            </div>
          )}

          {tab === 'suits' && !previewSuitEquipped && !previewSuitLocked && (
            <button
              type="button"
              onClick={() => {
                onEquipSuit(previewSuit.id);
                onPreviewBurst(previewSuit.visorColor);
              }}
              className="btn-cta-sky hidden w-full max-w-xs items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold md:flex"
            >
              Wear {previewSuit.name}
            </button>
          )}
        </div>
      </div>

      {/* ================= RIGHT / BOTTOM SHOP DRAWER ================= */}
      <div className="hud-drawer animate-drawer pointer-events-auto flex h-[58vh] w-full flex-col border-t md:h-full md:w-[430px] md:border-t-0 md:border-l lg:w-[470px]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Shop
            </h2>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
              <span>
                Cash{' '}
                <strong className="font-mono-num font-bold text-amber-400">
                  {formatCash(save.cash)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Rebirth{' '}
                <strong className="font-mono-num font-semibold text-white">
                  {save.rebirths}
                </strong>
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shop"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="border-b border-white/10 px-5 py-3">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => setTab('jetpacks')}
              className={`whitespace-nowrap rounded-lg py-2 text-xs font-bold transition-colors ${
                tab === 'jetpacks'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Jetpacks ({JETPACKS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`whitespace-nowrap rounded-lg py-2 text-xs font-bold transition-colors ${
                tab === 'upgrades'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Upgrades ({CORE_UPGRADES.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('suits')}
              className={`whitespace-nowrap rounded-lg py-2 text-xs font-bold transition-colors ${
                tab === 'suits'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Suits ({SUIT_COSMETICS.length})
            </button>
          </div>
        </div>

        {/* Scrollable catalog */}
        <div className="modal-scroll flex-1 overflow-y-auto px-4 py-3.5 sm:px-5">
          {tab === 'jetpacks' && (
            <div className="space-y-3">
              {JETPACKS.map((jp) => {
                const isExclusive = Boolean(jp.rebirthRequired);
                const lockedByRebirth = isExclusive && save.rebirths < (jp.rebirthRequired ?? 0);
                const owned = save.ownedJetpacks.includes(jp.id);
                const equipped = save.equippedJetpackId === jp.id;
                const isPreviewing = previewJetpackId === jp.id;
                const canAfford = save.cash >= jp.price;

                const powerDelta = jp.power - equippedJp.power;
                const fuelDelta = jp.fuelCapacity - equippedJp.fuelCapacity;
                const boostDelta = jp.boostSpeed - equippedJp.boostSpeed;

                return (
                  <div
                    key={jp.id}
                    onClick={() => setPreviewJetpackId(jp.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPreviewJetpackId(jp.id);
                      }
                    }}
                    className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                      isPreviewing
                        ? 'border-amber-400/80 bg-amber-500/10'
                        : equipped
                          ? 'border-emerald-400/45 bg-emerald-500/[0.06]'
                          : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15"
                          style={{
                            background: `linear-gradient(135deg, ${jp.bodyColor}, ${jp.flameColor})`,
                          }}
                        >
                          <Flame className="h-4 w-4 text-white drop-shadow" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-display truncate text-base font-bold text-white">
                              {jp.name}
                            </h3>
                            {isPreviewing && !equipped && (
                              <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-amber-300">
                                <Eye className="h-3 w-3" />
                                Looking
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {isExclusive
                              ? `Rebirth ${jp.rebirthRequired} only`
                              : jp.price === 0
                                ? 'Free starter pack'
                                : formatCash(jp.price)}
                            {equipped ? ' · On' : owned ? ' · Owned' : ''}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                        {equipped ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300">
                            <Check className="h-3.5 w-3.5" />
                            On
                          </span>
                        ) : owned ? (
                          <button
                            type="button"
                            onClick={() => triggerEquipJetpack(jp)}
                            className="btn-cta-sky rounded-lg px-3.5 py-1.5 text-[11px] font-bold"
                          >
                            Wear
                          </button>
                        ) : lockedByRebirth ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
                            <Lock className="h-3 w-3" />
                            R{jp.rebirthRequired}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => triggerBuyJetpack(jp)}
                            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                              canAfford
                                ? 'btn-cta-emerald'
                                : 'cursor-not-allowed border border-white/10 bg-white/5 text-slate-400'
                            }`}
                          >
                            {formatCash(jp.price)}
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
                      {jp.description}
                    </p>

                    <div className="mt-3 grid grid-cols-3 gap-2.5">
                      <CompactStat
                        label="Power"
                        value={`${jp.power.toFixed(1)}x`}
                        pct={(jp.power / maxPower) * 100}
                        color={jp.accentColor}
                        delta={!equipped ? powerDelta : 0}
                        deltaFmt={(d) => `${d > 0 ? '+' : ''}${d.toFixed(1)}x`}
                      />
                      <CompactStat
                        label="Fuel"
                        value={`${jp.fuelCapacity}`}
                        pct={(jp.fuelCapacity / maxFuel) * 100}
                        color="#38bdf8"
                        delta={!equipped ? fuelDelta : 0}
                        deltaFmt={(d) => `${d > 0 ? '+' : ''}${d}`}
                      />
                      <CompactStat
                        label="Boost"
                        value={`${jp.boostSpeed.toFixed(1)}x`}
                        pct={(jp.boostSpeed / maxBoost) * 100}
                        color={jp.flameColor}
                        delta={!equipped ? boostDelta : 0}
                        deltaFmt={(d) => `${d > 0 ? '+' : ''}${d.toFixed(1)}x`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="space-y-3">
              {CORE_UPGRADES.map((u) => {
                const level = save.upgrades[u.id] ?? 0;
                const maxed = level >= u.maxLevel;
                const cost = getUpgradeCost(u, level);
                const canAfford = !maxed && save.cash >= cost;
                const meta = UPGRADE_META[u.id];

                return (
                  <div
                    key={u.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      maxed
                        ? 'border-emerald-400/40 bg-emerald-500/[0.08]'
                        : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5">
                          {meta.icon}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-bold text-white">{u.name}</h3>
                          <p className="font-mono-num text-[11px] text-slate-400">
                            Lv {level} / {u.maxLevel}
                          </p>
                        </div>
                      </div>

                      {maxed ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                          Max
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            onBuyUpgrade(u.id);
                            onPreviewBurst(meta.color);
                          }}
                          className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                            canAfford
                              ? 'btn-cta-emerald'
                              : 'cursor-not-allowed border border-white/10 bg-white/5 text-slate-400'
                          }`}
                        >
                          {formatCash(cost)}
                        </button>
                      )}
                    </div>

                    <p className="mt-2 text-xs text-slate-300">{u.description}</p>

                    {/* Segmented level bar */}
                    <div className="mt-3 flex gap-1">
                      {Array.from({ length: u.maxLevel }).map((_, i) => (
                        <div
                          key={i}
                          className="h-1.5 flex-1 rounded-full transition-colors"
                          style={{
                            backgroundColor:
                              i < level ? meta.color : 'rgba(255, 255, 255, 0.09)',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'suits' && (
            <div className="space-y-3">
              {SUIT_COSMETICS.map((suit) => {
                const locked = save.rebirths < suit.rebirthRequired;
                const equipped = save.equippedSuitId === suit.id;
                const isPreviewing = previewSuitId === suit.id;

                return (
                  <div
                    key={suit.id}
                    onClick={() => setPreviewSuitId(suit.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPreviewSuitId(suit.id);
                      }
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-4 transition-colors ${
                      isPreviewing
                        ? 'border-amber-400/80 bg-amber-500/10'
                        : equipped
                          ? 'border-emerald-400/45 bg-emerald-500/[0.06]'
                          : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20"
                        style={{
                          background: `linear-gradient(135deg, ${suit.jacketColor}, ${suit.visorColor})`,
                        }}
                      >
                        <Sparkles className="h-5 w-5 text-white drop-shadow" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display truncate text-base font-bold text-white">
                            {suit.name}
                          </h3>
                          {isPreviewing && !equipped && (
                            <span className="shrink-0 text-[10px] font-semibold text-amber-300">
                              Looking
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-300">{suit.description}</p>
                      </div>
                    </div>

                    <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                      {equipped ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                          On
                        </span>
                      ) : locked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                          <Lock className="h-3.5 w-3.5" />
                          R{suit.rebirthRequired}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewSuitId(suit.id);
                            onEquipSuit(suit.id);
                            onPreviewBurst(suit.visorColor);
                          }}
                          className="btn-cta-sky rounded-lg px-3.5 py-1.5 text-[11px] font-bold"
                        >
                          Wear
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const AngleBtn: React.FC<{ label: string; active: boolean; onClick: () => void }> = ({
  label,
  active,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
      active
        ? 'bg-amber-500 text-slate-950'
        : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`}
  >
    {label}
  </button>
);

const CompactStat: React.FC<{
  label: string;
  value: string;
  pct: number;
  color: string;
  delta: number;
  deltaFmt: (n: number) => string;
}> = ({ label, value, pct, color, delta, deltaFmt }) => (
  <div>
    <div className="mb-1 flex items-baseline justify-between gap-1 text-[10px]">
      <span className="text-slate-400">{label}</span>
      <span className="font-mono-num font-bold text-white">{value}</span>
    </div>
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full rounded-full transition-all duration-200"
        style={{ width: `${Math.min(100, Math.max(8, pct))}%`, backgroundColor: color }}
      />
    </div>
    {Math.abs(delta) > 0.01 && (
      <div
        className={`font-mono-num mt-0.5 text-[9px] font-semibold ${
          delta > 0 ? 'text-emerald-400' : 'text-rose-400'
        }`}
      >
        {deltaFmt(delta)}
      </div>
    )}
  </div>
);
