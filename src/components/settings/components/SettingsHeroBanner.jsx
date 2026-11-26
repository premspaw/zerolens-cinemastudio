import React, { useEffect, useRef, useState } from 'react';
import { Shield, Check, Copy, Zap } from 'lucide-react';

function useAnimatedCount(target, durationMs = 650) {
  const numericTarget = Number(target) || 0;
  const [display, setDisplay] = useState(numericTarget);
  const prevRef = useRef(0);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = numericTarget;
    if (startVal === endVal) {
      setDisplay(endVal);
      return undefined;
    }
    let rafId = 0;
    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - startTime) / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (endVal - startVal) * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [numericTarget, durationMs]);

  return display;
}

export default function SettingsHeroBanner({
  profile,
  authUser,
  displayName,
  displayEmail,
  firstWord,
  userCredits,
  currentTier,
  isAdmin,
  copiedId,
  handleCopyUserId,
  setShowAuditModal,
  handleTopUpRenew,
}) {
  const animatedCredits = useAnimatedCount(userCredits, 700);
  const shortId = (profile?.id || authUser?.id || '').slice(0, 8);
  const expiresAt = profile?.credits_expires_at ? new Date(profile.credits_expires_at) : null;
  const isExpired = Boolean(expiresAt && !isNaN(expiresAt.getTime()) && expiresAt.getTime() <= Date.now());
  const expiresLabel =
    expiresAt && !isNaN(expiresAt.getTime())
      ? expiresAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : null;

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#11131A] p-4 sm:px-6 sm:py-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Identity */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D5FF40]/35 bg-[#171A24] sm:size-12">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={displayName || 'Creator'}
                className="size-full object-cover"
              />
            ) : (
              <span className="text-base font-extrabold uppercase text-[#D5FF40] sm:text-lg">
                {firstWord.charAt(0)}
              </span>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-bold text-white sm:text-lg">
                {displayName || 'ZeroLens Creator'}
              </h1>
              <span className="rounded-md border border-white/10 bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#D5FF40]">
                {currentTier}
              </span>
              {isAdmin && (
                <span className="rounded-md border border-red-500/30 bg-red-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-red-300">
                  Admin
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#8E94A6]">
              {displayEmail && <span className="truncate">{displayEmail}</span>}
              {shortId && (
                <button
                  type="button"
                  onClick={handleCopyUserId}
                  aria-label="Copy user ID"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-[#8E94A6] transition-colors hover:text-[#D5FF40] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] rounded"
                >
                  <span>{shortId}</span>
                  {copiedId ? (
                    <Check className="size-3 text-[#00FF87]" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                </button>
              )}
              {expiresLabel && (
                <span
                  className={
                    isExpired
                      ? 'font-mono text-[11px] text-red-300'
                      : 'font-mono text-[11px] text-[#8E94A6]'
                  }
                >
                  {isExpired ? `Expired ${expiresLabel}` : `Valid until ${expiresLabel}`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Balance + Single Primary CTA */}
        <div className="flex items-center justify-between gap-4 border-t border-white/[0.07] pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
          <div className="flex items-center gap-2.5">
            <div className="relative flex size-9 items-center justify-center rounded-xl bg-[#D5FF40]/10 border border-[#D5FF40]/30 shrink-0">
              <span className="absolute inset-0 rounded-xl border border-[#D5FF40]/40 animate-ping opacity-25" />
              <Zap className="size-4 fill-[#D5FF40] text-[#D5FF40] drop-shadow-[0_0_8px_rgba(213,255,64,0.6)]" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-[#D5FF40] tabular-nums leading-none">
                {animatedCredits.toLocaleString('en-IN')}
              </span>
              <span className="font-mono text-[11px] font-medium uppercase text-[#8E94A6]">
                Shorts
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAuditModal(true)}
                className="hidden md:inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#181C26] px-3 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-red-400/40 hover:text-red-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
              >
                <Shield className="size-3.5" />
                <span>Audit</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleTopUpRenew}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#D5FF40] px-4 py-2 text-xs font-bold text-[#08090C] transition-colors hover:bg-[#C4F02E] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
            >
              <Zap className="size-3.5 fill-current" />
              <span>Buy Shorts</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
