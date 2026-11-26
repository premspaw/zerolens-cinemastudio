import React from 'react';
import {
  Maximize2,
  Wand2,
  FolderPlus,
  FolderOpen,
  CheckCircle2,
  Loader2,
  Download,
} from 'lucide-react';
import { resolveUrl } from '../../../../config/apiConfig';
import { cn } from '../../../../lib/utils';

export default function TurntableGeneratedView({
  generatedImage,
  activeMode,
  tilt,
  setIsExpanded,
  setInpaintOpen,
  saveToProjectBox,
  savingToProjectBox,
  savedToProjectBoxOk,
  activeProjectTitle,
  onOpenProjectBox,
  downloadImage,
}) {
  return (
    <div className="z-20 w-full max-w-4xl flex flex-col items-center gap-4 font-sans">
      {/* 3D Tilted Beveled Glass Frame */}
      <div
        className="relative w-full max-h-[58dvh] rounded-3xl overflow-hidden border border-[#D5FF40]/45 bg-[#06080C]/95 shadow-[0_28px_80px_rgba(0,0,0,0.85),0_0_40px_rgba(213,255,64,0.12),inset_0_1px_0_rgba(255,255,255,0.22)] group flex items-center justify-center transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${tilt.y}deg) rotateY(${tilt.x}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <img
          src={resolveUrl(generatedImage)}
          alt={
            activeMode === 'location'
              ? 'Generated Cinematic Location'
              : activeMode === 'prop'
              ? 'Generated Studio Prop'
              : 'Generated Character Sheet'
          }
          className="max-w-full max-h-[58dvh] w-auto h-auto object-contain object-center"
        />

        {/* Mode Pill */}
        <div className="absolute top-3.5 left-3.5 flex items-center gap-2 bg-[#090B10]/85 backdrop-blur-md border border-white/[0.14] px-3 py-1 rounded-xl shadow-lg">
          <span className="size-2 rounded-full bg-[#D5FF40] shadow-[0_0_8px_#D5FF40]" />
          <span className="text-[11px] font-bold text-white">
            {activeMode === 'location'
              ? '16:9 Location Plate'
              : activeMode === 'prop'
              ? 'Isolated Studio Prop'
              : '3-Panel Character Sheet'}
          </span>
        </div>

        {/* Fullscreen Expand Button */}
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          aria-label="Inspect full screen"
          className="absolute top-3.5 right-3.5 size-9 rounded-xl bg-[#090B10]/85 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] transition-colors flex items-center justify-center border border-white/20 shadow-xl cursor-pointer"
          title="Inspect Full Screen"
        >
          <Maximize2 className="size-4" />
        </button>
      </div>

      {/* Tactile 3D Action Dock */}
      <div className="w-full max-w-2xl flex flex-wrap items-center justify-center gap-2">
        {/* Primary: Save to Project Box */}
        <button
          type="button"
          onClick={() => saveToProjectBox?.()}
          disabled={savingToProjectBox || savedToProjectBoxOk}
          className={cn(
            'flex-1 min-w-[170px] flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-extrabold transition-all cursor-pointer',
            savedToProjectBoxOk
              ? 'bg-emerald-500/20 border border-emerald-400/50 text-[#00FF87]'
              : 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] hover:brightness-105 text-[#090B0F] border-t border-white/60 shadow-[0_3px_0_#6E8B10,0_10px_22px_rgba(213,255,64,0.22)] active:translate-y-[1px] active:shadow-[0_1px_0_#6E8B10]'
          )}
        >
          {savingToProjectBox ? (
            <Loader2 className="size-4 animate-spin" />
          ) : savedToProjectBoxOk ? (
            <CheckCircle2 className="size-4" />
          ) : (
            <FolderPlus className="size-4" />
          )}
          <span className="truncate">
            {savedToProjectBoxOk
              ? `Saved in ${activeProjectTitle || 'Project Box'}`
              : activeProjectTitle
              ? `Save to ${activeProjectTitle}`
              : 'Save to Project Box'}
          </span>
        </button>

        {onOpenProjectBox && (
          <button
            type="button"
            onClick={onOpenProjectBox}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-gradient-to-b from-[#1A1F2E] to-[#10141F] hover:from-[#22283B] hover:to-[#151A28] border border-white/[0.12] shadow-[0_3px_0_#05070B,inset_0_1px_0_rgba(255,255,255,0.1)] active:translate-y-[1px] text-white text-xs font-bold transition-all cursor-pointer"
          >
            <FolderOpen className="size-3.5 text-[#D5FF40]" />
            <span>Open Box</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setInpaintOpen(true)}
          className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-gradient-to-b from-[#1A1F2E] to-[#10141F] hover:from-[#22283B] hover:to-[#151A28] border border-white/[0.12] shadow-[0_3px_0_#05070B,inset_0_1px_0_rgba(255,255,255,0.1)] active:translate-y-[1px] text-white text-xs font-bold transition-all cursor-pointer"
        >
          <Wand2 className="size-3.5 text-[#D5FF40]" />
          <span>Brush Retouch</span>
        </button>

        <button
          type="button"
          onClick={downloadImage}
          aria-label="Download PNG"
          title="Download High-Res PNG"
          className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-gradient-to-b from-[#1A1F2E] to-[#10141F] hover:from-[#22283B] hover:to-[#151A28] border border-white/[0.12] shadow-[0_3px_0_#05070B,inset_0_1px_0_rgba(255,255,255,0.1)] active:translate-y-[1px] text-white hover:text-[#D5FF40] text-xs font-bold transition-all cursor-pointer"
        >
          <Download className="size-3.5" />
          <span>Download</span>
        </button>
      </div>
    </div>
  );
}
