import React from 'react';
import { Zap } from 'lucide-react';

export default function TurntableLoadingState({
  activeMode,
  activeStatuses,
  statusIndex,
}) {
  return (
    <div className="z-30 flex flex-col items-center justify-center space-y-5 max-w-md w-full text-center p-7 rounded-3xl bg-gradient-to-b from-[#151A28]/95 to-[#0B0E16]/95 border border-[#D5FF40]/35 backdrop-blur-2xl shadow-[0_24px_70px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)] font-sans">
      {/* 3D Spinning Core */}
      <div className="relative size-20 flex items-center justify-center">
        <div
          className="absolute inset-0 rounded-full border-2 border-dashed border-[#D5FF40]/40 animate-spin"
          style={{ animationDuration: '4s' }}
        />
        <div
          className="absolute inset-2 rounded-full border-2 border-t-transparent border-b-transparent border-[#D5FF40] animate-spin"
          style={{ animationDuration: '1.2s', animationDirection: 'reverse' }}
        />
        <div className="size-10 rounded-2xl bg-[#D5FF40]/15 border border-[#D5FF40]/60 flex items-center justify-center shadow-[0_0_24px_rgba(213,255,64,0.35)]">
          <Zap className="size-5 text-[#D5FF40]" />
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="inline-block px-3 py-0.5 rounded-full bg-[#D5FF40]/15 border border-[#D5FF40]/35 text-[#D5FF40] text-[11px] font-bold">
          {activeMode === 'location'
            ? 'Rendering Location Plate'
            : activeMode === 'prop'
            ? 'Rendering Studio Prop'
            : 'Rendering 3-Panel Sheet'}
        </span>
        <p className="text-xs font-medium text-[#C0C2B8] min-h-[20px]">
          {activeStatuses[statusIndex]}
        </p>
      </div>

      <div className="w-full space-y-1.5 pt-2 border-t border-white/[0.08]">
        <div className="flex justify-between text-[11px] font-medium text-[#8E95A8] tabular-nums">
          <span>Stage Progress</span>
          <span className="text-[#D5FF40]">
            Step {statusIndex + 1} of {activeStatuses.length}
          </span>
        </div>
        <div className="w-full h-1.5 bg-[#07090D] rounded-full overflow-hidden border border-white/[0.08]">
          <div
            className="h-full bg-gradient-to-r from-[#00FF87] to-[#D5FF40] rounded-full transition-transform duration-500 origin-left"
            style={{
              transform: `scaleX(${(statusIndex + 1) / activeStatuses.length})`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
