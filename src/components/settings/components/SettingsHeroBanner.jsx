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
  return (
    <div className="relative rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white/[0.05] via-[#0C0C0E] to-black border border-white/10 p-4 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden font-['Poppins',sans-serif]">
      <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-[#D5FF40]/10 to-transparent pointer-events-none" />
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 relative z-10">
        {/* LEFT CATEGORY: User Identity & Account Info */}
        <div className="flex items-center gap-3.5 sm:gap-5 min-w-0">
          <div className="relative shrink-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#D5FF40] via-emerald-500 to-teal-600 p-[2px] shadow-[0_0_20px_rgba(213,255,64,0.25)]">
              <div className="w-full h-full rounded-[10px] sm:rounded-[14px] bg-[#0c0c14] flex items-center justify-center overflow-hidden">
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xl sm:text-2xl font-black text-[#D5FF40] uppercase">
                    {firstWord.charAt(0)}
                  </span>
                )}
              </div>
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#D5FF40] border-2 border-black animate-pulse" />
          </div>

          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <h1 className="text-base sm:text-xl font-black text-white tracking-tight uppercase truncate">
                {displayName || 'ZeroLens Creator'}
              </h1>
              <span className="text-[9px] sm:text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30">
                {currentTier} PLAN
              </span>
              {isAdmin && (
                <span className="text-[9px] sm:text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/40 flex items-center gap-1 shadow-[0_0_12px_rgba(239,68,68,0.25)]">
                  <Shield size={10} className="text-red-400" />
                  ADMIN
                </span>
              )}
            </div>
            <p className="text-xs text-[#C0C2B8] font-mono truncate">{displayEmail}</p>
            
            <div className="flex items-center gap-2 pt-0.5 text-[10px] text-zinc-400 font-mono">
              <span className="bg-white/5 border border-white/10 px-2 py-0.5 rounded-md text-zinc-300">
                ID: {(profile?.id || authUser?.id || '').slice(0, 10)}...
              </span>
              <button
                type="button"
                onClick={handleCopyUserId}
                className="text-zinc-400 hover:text-[#D5FF40] flex items-center gap-1 cursor-pointer transition-colors py-0.5 px-2 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 active:scale-95"
                title="Copy full User ID"
              >
                {copiedId ? <Check size={11} className="text-[#D5FF40]" /> : <Copy size={11} />}
                <span>{copiedId ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT CATEGORY: Shorts Balance & Quick Actions */}
        <div className="flex items-center justify-between md:justify-end gap-3 sm:gap-4 bg-white/[0.03] border border-white/10 p-3 sm:p-3.5 rounded-2xl shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#D5FF40]/12 border border-[#D5FF40]/25 flex items-center justify-center text-[#D5FF40] shrink-0">
              <Coins className="w-5 h-5 text-[#D5FF40]" />
            </div>
            <div>
              <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-400 block">
                Shorts Balance
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-black text-[#D5FF40] tracking-tight tabular-nums">{userCredits}</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-zinc-300">
                  <Zap className="w-3 h-3 text-[#D5FF40]" />
                  Available
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 border-l border-white/10 pl-3 sm:pl-4">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAuditModal(true)}
                className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 active:scale-95"
                title="User Audit"
              >
                <Shield size={12} />
                <span>Audit</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleTopUpRenew}
              className="px-4 py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-black text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(213,255,64,0.35)] active:scale-95 cursor-pointer flex items-center gap-1.5"
            >
              <Zap size={13} className="fill-black text-black" />
              <span>Top Up ⚡</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

