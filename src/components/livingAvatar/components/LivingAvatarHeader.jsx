import React from 'react';
import { Waveform, Lightning } from '@phosphor-icons/react';

export function LivingAvatarHeader({ userShorts }) {
  return (
    <header className="px-4 sm:px-6 lg:px-8 py-4 border-b border-[#242836] bg-[#0A0B0E]/90 backdrop-blur-xl flex items-center justify-between gap-3 z-20 sticky top-0">
      <div className="flex items-center gap-3 min-w-0">
        <div className="size-10 rounded-2xl bg-[#D5FF40]/10 border border-[#D5FF40]/25 flex items-center justify-center shrink-0">
          <Waveform weight="duotone" className="size-5 text-[#D5FF40]" />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate text-balance">
            Living Avatar Studio
          </h1>
          <p className="text-xs text-[#9CA3AF] truncate">
            Multi-angle identity lock and real-time voice stage
          </p>
        </div>
      </div>

      {/* Credit Tracker */}
      <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#12141C] border border-[#242836] shrink-0">
        <Lightning weight="fill" className="size-4 text-[#D5FF40]" />
        <span className="text-xs font-medium text-[#9CA3AF] hidden sm:inline">Shorts</span>
        <span className="text-xs font-bold text-[#D5FF40] tabular-nums">{userShorts}</span>
      </div>
    </header>
  );
}
