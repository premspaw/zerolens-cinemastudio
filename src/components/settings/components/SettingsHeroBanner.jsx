import React from 'react';
import { Shield, Check, Copy, Coins, Zap } from 'lucide-react';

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
  handleTopUpRenew
}) {
  const shortId = (profile?.id || authUser?.id || '').slice(0, 10);
  const expiresAt = profile?.credits_expires_at ? new Date(profile.credits_expires_at) : null;
  const isExpired = Boolean(expiresAt && !isNaN(expiresAt.getTime()) && expiresAt.getTime() <= Date.now());
  const expiresLabel = expiresAt && !isNaN(expiresAt.getTime())
    ? expiresAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

  return (
    <section className="rounded-2xl bg-[#11131A] border border-white/10 p-4 sm:p-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* User Identity */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="size-12 sm:size-14 rounded-xl bg-[#181C26] border border-[#D5FF40]/40 flex items-center justify-center overflow-hidden shrink-0">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt={displayName || 'Creator'} className="size-full object-cover" />
            ) : (
              <span className="text-lg sm:text-xl font-bold text-[#D5FF40] uppercase">
                {firstWord.charAt(0)}
              </span>
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-xl font-bold text-white tracking-tight text-balance truncate">
                {displayName || 'ZeroLens Creator'}
              </h1>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                {currentTier} Plan
              </span>
              {isAdmin && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-500/15 text-red-300 border border-red-500/30 inline-flex items-center gap-1">
                  <Shield className="size-3" />
                  Admin
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap text-xs text-zinc-400">
              {displayEmail && <span className="truncate">{displayEmail}</span>}
              {shortId && (
                <button
                  type="button"
                  onClick={handleCopyUserId}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-mono text-zinc-300 hover:text-[#D5FF40] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                  title="Copy full User ID"
                >
                  <span>ID: {shortId}</span>
                  {copiedId ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
                </button>
              )}
              {expiresLabel && (
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                    isExpired
                      ? 'bg-red-500/15 text-red-300 border-red-500/30'
                      : 'bg-white/5 text-zinc-300 border-white/10'
                  }`}
                >
                  {isExpired ? `Expired (${expiresLabel})` : `Valid until ${expiresLabel}`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Shorts Balance & Primary Action */}
        <div className="flex items-center justify-between md:justify-end gap-3 sm:gap-4 bg-[#0B0D13] border border-white/10 p-3 sm:px-4 sm:py-3 rounded-xl shrink-0">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-[#D5FF40]/12 border border-[#D5FF40]/25 flex items-center justify-center text-[#D5FF40] shrink-0">
              <Coins className="size-5" />
            </div>
            <div>
              <span className="text-[11px] font-medium text-zinc-400 block">
                Shorts Balance
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-[#D5FF40] tabular-nums leading-none">
                  {Number(userCredits).toLocaleString('en-IN')}
                </span>
                <span className="text-[11px] font-medium text-zinc-400">
                  Available
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 border-l border-white/10 pl-3">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAuditModal(true)}
                className="hidden md:inline-flex px-2.5 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-semibold transition-colors items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              >
                <Shield className="size-3.5" />
                <span>Audit</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleTopUpRenew}
              className="px-3.5 py-2 rounded-lg bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-bold text-xs transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Zap className="size-3.5 fill-black" />
              <span>Buy Shorts</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
