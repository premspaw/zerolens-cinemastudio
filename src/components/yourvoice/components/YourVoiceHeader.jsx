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

export default function YourVoiceHeader({
  setIsSettingsOpen,
  currentVoiceObj,
  activeVoiceDisplayName,
  selectedStyle,
  selectedLanguage,
  shorts,
  studioMode,
  setStudioMode,
  ttsEngine,
  clonedVoicesCount = 0,
  elevenLabsConfigured = true,
}) {
  const usesElevenLabs = studioMode !== 'tts' || ttsEngine === 'elevenlabs';

  return (
    <header className="shrink-0 border-b border-white/[0.08] bg-[#0C0C0E] z-20 font-['Poppins',sans-serif]">
      {/* Top Bar */}
      <div className="min-h-14 sm:h-16 px-3 py-2 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#D5FF40]/20 to-neutral-900 border border-[#D5FF40]/40 flex items-center justify-center shrink-0 shadow-inner">
            <Volume2 className="w-4 h-4 text-[#D5FF40]" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-black uppercase tracking-tight text-white flex items-center gap-2 truncate">
                Your Voice Studio
              </h1>
              <span className="hidden sm:inline-flex text-[8px] font-black uppercase tracking-widest bg-[#D5FF40]/15 text-[#D5FF40] px-2 py-0.5 rounded-full border border-[#D5FF40]/30">
                Gemini + ElevenLabs
              </span>
            </div>
            <p className="text-[10px] text-[#C0C2B8] truncate">
              AI speech synthesis, instant voice cloning, voice changer, sound effects & audio isolation
            </p>
          </div>
        </div>

        {/* Right header controls */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Active Settings Pill */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-[#D5FF40]/40 transition-all text-xs font-semibold group cursor-pointer"
            title="Configure all voice parameters"
          >
            <div className="w-2 h-2 rounded-full bg-[#D5FF40] animate-pulse" />
            <span className="text-[#D5FF40] font-black text-[11px] uppercase tracking-wider">
              {activeVoiceDisplayName}
            </span>
            <span className="text-[10px] text-white/40">·</span>
            <span className="text-[10px] text-[#C0C2B8]">
              {studioMode === 'tts' ? (ttsEngine === 'elevenlabs' ? 'ElevenLabs' : `Gemini · ${selectedStyle}`) : STUDIO_MODES.find(m => m.id === studioMode)?.label}
            </span>
            {studioMode === 'tts' && (
              <>
                <span className="text-[10px] text-white/40">·</span>
                <span className="text-[10px] text-[#C0C2B8]">{selectedLanguage}</span>
              </>
            )}
            <SlidersHorizontal className="w-3.5 h-3.5 text-white/40 group-hover:text-[#D5FF40] transition-colors ml-1" />
          </button>

          {/* Shorts Balance Badge */}
          <div className="flex items-center gap-1.5 bg-[#D5FF40]/10 border border-[#D5FF40]/30 rounded-xl px-3 py-1.5 shadow-[0_0_15px_rgba(213,255,64,0.15)]">
            <Sparkles className="w-3.5 h-3.5 text-[#D5FF40]" />
            <span className="text-xs font-black text-[#D5FF40] font-mono">{shorts}⚡</span>
          </div>

          {/* Open Full Settings Trigger */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-[#D5FF40]/20 hover:text-[#D5FF40] border border-white/10 hover:border-[#D5FF40]/40 text-white/70 flex items-center justify-center transition-all cursor-pointer shadow-sm"
            title="Open Full Voice Settings"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Studio Mode Tabs Bar */}
      <div className="px-3 sm:px-6 pb-2.5 flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
        {STUDIO_MODES.map((m) => {
          const Icon = MODE_ICONS[m.id] || Mic;
          const active = studioMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setStudioMode(m.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all shrink-0 cursor-pointer border ${
                active
                  ? 'bg-[#D5FF40] text-black border-[#D5FF40] shadow-[0_0_15px_rgba(213,255,64,0.25)] font-black'
                  : 'bg-white/[0.03] hover:bg-white/[0.07] text-[#C0C2B8] hover:text-white border-white/10'
              }`}
              title={m.desc}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{m.label}</span>
              {m.id === 'clone' && clonedVoicesCount > 0 && (
                <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded-full ${
                  active ? 'bg-black/20 text-black' : 'bg-[#D5FF40]/20 text-[#D5FF40]'
                }`}>
                  {clonedVoicesCount}
                </span>
              )}
              {m.badge && m.id !== 'clone' && (
                <span className={`hidden sm:inline text-[8px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded ${
                  active ? 'bg-black/15 text-black' : 'bg-white/10 text-white/60'
                }`}>
                  11Labs
                </span>
              )}
            </button>
          );
        })}

        {usesElevenLabs && !elevenLabsConfigured && (
          <div className="ml-auto hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-300 text-[10px] font-semibold shrink-0">
            <AlertTriangle className="w-3 h-3" />
            <span>Set ELEVENLABS_API_KEY in server .env</span>
          </div>
        )}
      </div>
    </header>
  );
}
