import React from 'react';
import {
  Volume2,
  Sparkles,
  Settings2,
  AlertTriangle,
} from 'lucide-react';
import { STUDIO_MODES } from '../yourVoiceConstants';

/* ── Custom 3D Beveled SVG Tool Icons (ZeroLens Studio Standard) ── */
function Voice3DIcon({ mode, active }) {
  const glow = active ? 'drop-shadow-[0_4px_12px_rgba(213,255,64,0.4)]' : 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]';

  if (mode === 'clone') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className={`size-10 shrink-0 ${glow}`} aria-hidden="true">
        <defs>
          <linearGradient id="yv3d_clone_bg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={active ? '#3B2854' : '#241C35'} />
            <stop offset="100%" stopColor="#0E0B16" />
          </linearGradient>
          <linearGradient id="yv3d_clone_fg" x1="10" y1="10" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F0ABFC" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="32" height="32" rx="10" fill="url(#yv3d_clone_bg)" stroke={active ? '#D5FF40' : 'rgba(216,180,254,0.35)'} strokeWidth="1.25" />
        <path d="M11 5.5H29" stroke="rgba(255,255,255,0.35)" strokeWidth="1" strokeLinecap="round" />
        <circle cx="16.5" cy="17" r="4" fill="url(#yv3d_clone_fg)" />
        <path d="M10.5 28.5C11 24 13.5 22 16.5 22C19.5 22 22 24 22.5 28.5" stroke="url(#yv3d_clone_fg)" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="25.5" cy="16" r="3" fill="#D5FF40" fillOpacity="0.9" />
        <path d="M23 26.5C23.7 23.5 25.2 22 27.5 22C29.3 22 30.5 23.2 31 25.5" stroke="#D5FF40" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (mode === 'voice-changer') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className={`size-10 shrink-0 ${glow}`} aria-hidden="true">
        <defs>
          <linearGradient id="yv3d_chg_bg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={active ? '#16384B' : '#122431'} />
            <stop offset="100%" stopColor="#091018" />
          </linearGradient>
          <linearGradient id="yv3d_chg_fg" x1="10" y1="10" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#BAE6FD" />
            <stop offset="100%" stopColor="#0EA5E9" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="32" height="32" rx="10" fill="url(#yv3d_chg_bg)" stroke={active ? '#D5FF40' : 'rgba(56,189,248,0.35)'} strokeWidth="1.25" />
        <path d="M11 5.5H29" stroke="rgba(255,255,255,0.35)" strokeWidth="1" strokeLinecap="round" />
        <path d="M13 27L24 16" stroke="url(#yv3d_chg_fg)" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M25 11L26.3 13.7L29 15L26.3 16.3L25 19L23.7 16.3L21 15L23.7 13.7L25 11Z" fill="#D5FF40" />
        <circle cx="15" cy="14" r="1.5" fill="#7DD3FC" />
        <circle cx="27" cy="24" r="1.5" fill="#7DD3FC" />
      </svg>
    );
  }

  if (mode === 'sfx') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className={`size-10 shrink-0 ${glow}`} aria-hidden="true">
        <defs>
          <linearGradient id="yv3d_sfx_bg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={active ? '#422B12' : '#2A1D0E'} />
            <stop offset="100%" stopColor="#120C07" />
          </linearGradient>
          <linearGradient id="yv3d_sfx_fg" x1="10" y1="10" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="32" height="32" rx="10" fill="url(#yv3d_sfx_bg)" stroke={active ? '#D5FF40' : 'rgba(251,191,36,0.38)'} strokeWidth="1.25" />
        <path d="M11 5.5H29" stroke="rgba(255,255,255,0.35)" strokeWidth="1" strokeLinecap="round" />
        <path d="M11 22V18M15.5 26V14M20 29V11M24.5 25V15M29 22V18" stroke="url(#yv3d_sfx_fg)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (mode === 'audio-isolation') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className={`size-10 shrink-0 ${glow}`} aria-hidden="true">
        <defs>
          <linearGradient id="yv3d_iso_bg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={active ? '#123D32' : '#0E2822'} />
            <stop offset="100%" stopColor="#07120F" />
          </linearGradient>
          <linearGradient id="yv3d_iso_fg" x1="10" y1="10" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A7F3D0" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="32" height="32" rx="10" fill="url(#yv3d_iso_bg)" stroke={active ? '#D5FF40' : 'rgba(52,211,153,0.38)'} strokeWidth="1.25" />
        <path d="M11 5.5H29" stroke="rgba(255,255,255,0.35)" strokeWidth="1" strokeLinecap="round" />
        <path d="M20 10L28 13.5V19.5C28 24.5 24.6 28.4 20 30C15.4 28.4 12 24.5 12 19.5V13.5L20 10Z" fill="url(#yv3d_iso_fg)" fillOpacity="0.22" stroke="url(#yv3d_iso_fg)" strokeWidth="2" strokeLinejoin="round" />
        <path d="M16.5 20L19 22.5L24 17.5" stroke="#D5FF40" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Default: Text to Speech (3D Studio Mic)
  return (
    <svg viewBox="0 0 40 40" fill="none" className={`size-10 shrink-0 ${glow}`} aria-hidden="true">
      <defs>
        <linearGradient id="yv3d_tts_bg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#2E3B14' : '#1A2210'} />
          <stop offset="100%" stopColor="#0B0E07" />
        </linearGradient>
        <linearGradient id="yv3d_tts_fg" x1="14" y1="10" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F2FF9E" />
          <stop offset="100%" stopColor="#A3D61A" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="32" height="32" rx="10" fill="url(#yv3d_tts_bg)" stroke={active ? '#D5FF40' : 'rgba(213,255,64,0.35)'} strokeWidth="1.25" />
      <path d="M11 5.5H29" stroke="rgba(255,255,255,0.38)" strokeWidth="1" strokeLinecap="round" />
      <rect x="16.5" y="10.5" width="7" height="12" rx="3.5" fill="url(#yv3d_tts_fg)" />
      <path d="M13 19.5C13 23.4 16.1 26.5 20 26.5C23.9 26.5 27 23.4 27 19.5M20 26.5V30M16.5 30H23.5" stroke="#D5FF40" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const YourVoiceDesktopRail = React.memo(function YourVoiceDesktopRail({
  studioMode,
  setStudioMode,
  shorts,
  clonedVoicesCount = 0,
  elevenLabsConfigured = true,
  setIsSettingsOpen,
}) {
  return (
    <aside className="hidden lg:flex lg:w-[270px] xl:w-[290px] shrink-0 h-full flex-col border-r border-white/[0.08] bg-[#0A0B10]/95 backdrop-blur-xl z-20 font-['Poppins',sans-serif] overflow-hidden">
      {/* Compact Brand + Shorts Header */}
      <div className="shrink-0 px-3.5 py-3 border-b border-white/[0.07] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="size-8 rounded-xl bg-gradient-to-br from-[#D5FF40]/20 to-neutral-900 border border-[#D5FF40]/40 flex items-center justify-center shrink-0">
            <Volume2 className="size-4 text-[#D5FF40]" />
          </div>
          <h1 className="text-sm font-black uppercase tracking-tight text-white truncate leading-none">
            Voice Studio
          </h1>
        </div>

        <div className="flex items-center gap-1 bg-[#D5FF40]/10 border border-[#D5FF40]/30 rounded-xl px-2 py-1 shrink-0">
          <Sparkles className="size-3 text-[#D5FF40]" />
          <span className="text-[11px] font-black text-[#D5FF40] font-mono tabular-nums">{shorts}⚡</span>
        </div>
      </div>

      {/* Clean 3D Tools Switcher (Zero duplicate composer controls) */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-2.5 space-y-1.5">
        {STUDIO_MODES.map((m) => {
          const active = studioMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setStudioMode(m.id)}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left transition-all cursor-pointer border ${
                active
                  ? 'bg-gradient-to-r from-[#D5FF40]/16 via-[#D5FF40]/8 to-transparent border-[#D5FF40]/50 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_18px_rgba(0,0,0,0.45)]'
                  : 'bg-white/[0.025] hover:bg-white/[0.06] border-white/[0.04] hover:border-white/15 text-white/80 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Voice3DIcon mode={m.id} active={active} />
                <div className="min-w-0">
                  <span className="block text-xs font-extrabold leading-tight truncate">
                    {m.shortLabel || m.label}
                  </span>
                  <span className="block text-[10px] text-white/45 truncate mt-0.5">
                    {m.desc}
                  </span>
                </div>
              </div>
              {m.id === 'clone' && clonedVoicesCount > 0 && (
                <span
                  className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                    active ? 'bg-[#D5FF40] text-black' : 'bg-[#D5FF40]/15 text-[#D5FF40]'
                  }`}
                >
                  {clonedVoicesCount}
                </span>
              )}
            </button>
          );
        })}

        {!elevenLabsConfigured && (
          <div className="mt-2 flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-300 text-[10px] font-semibold">
            <AlertTriangle className="size-3.5 shrink-0" />
            <span>ELEVENLABS_API_KEY missing</span>
          </div>
        )}
      </div>

      {/* Bottom Voice Settings Button (Tactile 3D Beveled Control) */}
      <div className="shrink-0 p-3 border-t border-white/[0.08] bg-[#07080C]/90">
        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          className="group w-full h-12 px-3 rounded-2xl border border-[#D5FF40]/35 hover:border-[#D5FF40]/75 bg-gradient-to-b from-[#202617] via-[#141810] to-[#0C0F0A] hover:from-[#29321D] hover:to-[#11150D] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_18px_rgba(0,0,0,0.55)] flex items-center gap-3 text-left transition-all active:scale-[0.985] cursor-pointer"
        >
          <span className="size-8 rounded-xl bg-gradient-to-b from-[#E5FF7A] via-[#C8F135] to-[#8FB810] text-black flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_4px_12px_rgba(200,241,53,0.3)] group-hover:scale-105 transition-transform">
            <Settings2 className="size-4 stroke-[2.4]" />
          </span>
          <div className="min-w-0 flex-1">
            <span className="block text-[13px] font-extrabold tracking-tight text-white group-hover:text-[#E5FF7A] transition-colors leading-tight">
              Voice Settings
            </span>
            <span className="block text-[10px] text-white/50 truncate mt-0.5">
              Voices, tone &amp; quality
            </span>
          </div>
        </button>
      </div>
    </aside>
  );
});

export default YourVoiceDesktopRail;
