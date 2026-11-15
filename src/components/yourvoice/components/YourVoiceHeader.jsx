import React from 'react';
import { Volume2, SlidersHorizontal, Sparkles, Settings2 } from 'lucide-react';

export default function YourVoiceHeader({
  setIsSettingsOpen,
  currentVoiceObj,
  voiceName,
  selectedStyle,
  selectedLanguage,
  shorts
}) {
  return (
    <header className="shrink-0 min-h-14 sm:h-16 border-b border-white/[0.08] px-3 py-2 sm:px-6 flex items-center justify-between gap-2 bg-[#0C0C0E] z-20 font-['Poppins',sans-serif]">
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
              AI Voice Synthesis
            </span>
          </div>
          <p className="text-[10px] text-[#C0C2B8] truncate">
            Ultra-realistic speech generation with directional performance controls
          </p>
        </div>
      </div>

      {/* Right header controls: Active summary, balance badge, settings button */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        
        {/* Active Settings Pill */}
        <button
          onClick={() => setIsSettingsOpen(true)}
          className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-[#D5FF40]/40 transition-all text-xs font-semibold group cursor-pointer"
          title="Configure all voice parameters"
        >
          <div className="w-2 h-2 rounded-full bg-[#D5FF40] animate-pulse" />
          <span className="text-[#D5FF40] font-black text-[11px] uppercase tracking-wider">
            {currentVoiceObj?.gender === 'Female' ? '♀' : '♂'} {voiceName}
          </span>
          <span className="text-[10px] text-white/40">·</span>
          <span className="text-[10px] text-[#C0C2B8]">{selectedStyle}</span>
          <span className="text-[10px] text-white/40">·</span>
          <span className="text-[10px] text-[#C0C2B8]">{selectedLanguage}</span>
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
    </header>
  );
}

