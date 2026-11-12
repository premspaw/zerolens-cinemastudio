import React from 'react';
import { Zap, Sparkles } from 'lucide-react';

export default function TurntableLoadingState({
  activeMode,
  activeStatuses,
  statusIndex,
}) {
  return (
    <div className="z-30 flex flex-col items-center justify-center space-y-5 max-w-md text-center p-8 bg-black/80 border border-[#D5FF40]/30 rounded-3xl backdrop-blur-2xl shadow-[0_0_60px_rgba(213,255,64,0.15)] animate-pulse font-['Poppins',sans-serif]">
      {/* Spinning Holographic Core */}
      <div className="relative w-24 h-24 flex items-center justify-center">
        <div 
          className="absolute inset-0 rounded-full border-2 border-dashed border-[#D5FF40]/40 animate-spin"
          style={{ animationDuration: '4s' }}
        />
        <div 
          className="absolute inset-2 rounded-full border-2 border-t-transparent border-b-transparent border-[#D5FF40] animate-spin"
          style={{ animationDuration: '1.2s', animationDirection: 'reverse' }}
        />
        <div className="w-10 h-10 rounded-full bg-[#D5FF40]/20 border border-[#D5FF40] flex items-center justify-center shadow-[0_0_30px_#D5FF40]">
          <Zap className="w-5 h-5 text-[#D5FF40] animate-bounce" />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D5FF40]/15 border border-[#D5FF40]/40 text-[#D5FF40] text-[9px] font-black uppercase tracking-[0.2em]">
          <Sparkles className="w-3 h-3 animate-spin" />
          <span>
            {activeMode === 'location'
              ? 'Scouting Cinematic Location'
              : activeMode === 'prop'
              ? 'Synthesizing Studio Prop'
              : 'Generating Character Sheet'}
          </span>
        </div>
        <h4 className="text-sm font-black text-white uppercase tracking-wider">
          {activeMode === 'location'
            ? 'Rendering Pure Cinematic Environment'
            : activeMode === 'prop'
            ? 'Synthesizing Isolated Studio Prop'
            : 'Synthesizing 3-Panel Turnaround'}
        </h4>
        <p className="text-xs text-white/50 font-mono leading-relaxed h-8 flex items-center justify-center">
          {activeStatuses[statusIndex]}
        </p>
      </div>

      {/* Progress Bar */}
      <div className="w-full space-y-1.5 pt-2 border-t border-white/10">
        <div className="flex justify-between text-[8px] font-mono uppercase text-white/40">
          <span>Progress</span>
          <span className="text-[#D5FF40]">
            {activeMode === 'location'
              ? 'Widescreen 16:9 • Strictly No Humans'
              : activeMode === 'prop'
              ? 'Seamless Gray Studio Backdrop • Isolated'
              : 'Close-up • Front • Back'}
          </span>
        </div>
        <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden border border-white/10">
          <div 
            className="h-full bg-gradient-to-r from-cyan-400 via-[#D5FF40] to-emerald-400 rounded-full animate-pulse"
            style={{ width: `${((statusIndex + 1) / activeStatuses.length) * 100}%`, transition: 'width 0.8s ease' }}
          />
        </div>
      </div>
    </div>
  );
}

