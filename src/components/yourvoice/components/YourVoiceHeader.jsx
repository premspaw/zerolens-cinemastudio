import React from 'react';
import {
  Volume2,
  SlidersHorizontal,
  Sparkles,
  Settings2,
  Mic,
  CopyPlus,
  Wand2,
  AudioLines,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { STUDIO_MODES } from '../yourVoiceConstants';

const MODE_ICONS = {
  tts: Mic,
  clone: CopyPlus,
  'voice-changer': Wand2,
  sfx: AudioLines,
  'audio-isolation': ShieldCheck,
};

const YourVoiceHeader = React.memo(function YourVoiceHeader({
  setIsSettingsOpen,
  activeVoiceDisplayName,
  shorts,
  studioMode,
  setStudioMode,
  ttsEngine,
  clonedVoicesCount = 0,
  elevenLabsConfigured = true,
}) {
  return (
    <header className="lg:hidden shrink-0 w-full max-w-full overflow-x-hidden border-b border-white/[0.08] bg-[#0C0C0E] z-20 font-['Poppins',sans-serif]">
      {/* Desktop Top Bar (hidden on mobile to eliminate wasted 'Voice Studio' header lane) */}
      <div className="hidden sm:flex sm:h-14 px-6 items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#D5FF40]/20 to-neutral-900 border border-[#D5FF40]/40 flex items-center justify-center shrink-0 shadow-inner">
            <Volume2 className="w-4 h-4 text-[#D5FF40]" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-black uppercase tracking-tight text-white truncate">
                Voice Studio
              </h1>
              <span className="inline-flex text-[8px] font-black uppercase tracking-widest bg-[#D5FF40]/15 text-[#D5FF40] px-2 py-0.5 rounded-full border border-[#D5FF40]/30">
                {studioMode === 'tts' && ttsEngine === 'gemini' ? 'Google Voices' : 'Pro Voice'}
              </span>
            </div>
            <p className="text-[10px] text-[#C0C2B8] truncate">
              AI text-to-speech, instant voice cloning, voice changer, SFX &amp; audio isolator
            </p>
          </div>
        </div>

        {/* Right header controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Active Voice Pill */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-[#D5FF40]/40 transition-all text-xs font-semibold group cursor-pointer"
            title="Configure voice parameters"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-[#D5FF40] animate-pulse" />
            <span className="text-[#D5FF40] font-black text-[10.5px] tracking-tight max-w-[200px] truncate">
              {activeVoiceDisplayName}
            </span>
            <SlidersHorizontal className="w-3 h-3 text-white/40 group-hover:text-[#D5FF40] transition-colors" />
          </button>

          {/* Shorts Balance Badge */}
          <div className="flex items-center gap-1 bg-[#D5FF40]/10 border border-[#D5FF40]/30 rounded-xl px-2.5 py-1 shadow-[0_0_15px_rgba(213,255,64,0.15)]">
            <Sparkles className="w-3 h-3 text-[#D5FF40]" />
            <span className="text-[11px] sm:text-xs font-black text-[#D5FF40] font-mono">{shorts}⚡</span>
          </div>

          {/* Open Full Settings Trigger */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="w-8 h-8 rounded-xl bg-white/5 hover:bg-[#D5FF40]/20 hover:text-[#D5FF40] border border-white/10 hover:border-[#D5FF40]/40 text-white/70 flex items-center justify-center transition-all cursor-pointer shadow-sm"
            title="Open Full Voice Settings"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Single-Lane Studio Mode Pills (serves as the sole top bar on mobile) */}
      <div className="px-2.5 sm:px-6 py-2 sm:pt-0 sm:pb-2 flex items-center flex-nowrap gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar">
        {STUDIO_MODES.map((m) => {
          const Icon = MODE_ICONS[m.id] || Mic;
          const active = studioMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setStudioMode(m.id)}
              className={`flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-[10.5px] font-bold transition-all shrink-0 cursor-pointer border whitespace-nowrap ${
                active
                  ? 'bg-[#D5FF40] text-black border-[#D5FF40] shadow-[0_0_12px_rgba(213,255,64,0.25)] font-black'
                  : 'bg-white/[0.03] hover:bg-white/[0.07] text-[#C0C2B8] hover:text-white border-white/10'
              }`}
              title={m.desc}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span>{m.shortLabel || m.label}</span>
              {m.id === 'clone' && clonedVoicesCount > 0 && (
                <span className={`text-[8.5px] font-mono px-1 rounded-full ${
                  active ? 'bg-black/20 text-black' : 'bg-[#D5FF40]/20 text-[#D5FF40]'
                }`}>
                  {clonedVoicesCount}
                </span>
              )}
            </button>
          );
        })}

        {/* Mobile inline Settings trigger so removing the mobile header lane loses zero controls */}
        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          className="sm:hidden ml-auto w-7 h-7 rounded-lg bg-white/5 hover:bg-[#D5FF40]/20 hover:text-[#D5FF40] border border-white/10 text-white/75 flex items-center justify-center shrink-0 transition-all cursor-pointer"
          title="Voice Settings"
          aria-label="Open Voice Settings"
        >
          <Settings2 className="w-3.5 h-3.5" />
        </button>

        {!elevenLabsConfigured && (
          <div className="ml-auto hidden lg:flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-400/30 text-amber-300 text-[9.5px] font-semibold shrink-0">
            <AlertTriangle className="w-3 h-3" />
            <span>ELEVENLABS_API_KEY missing</span>
          </div>
        )}
      </div>
    </header>
  );
});

export default YourVoiceHeader;
