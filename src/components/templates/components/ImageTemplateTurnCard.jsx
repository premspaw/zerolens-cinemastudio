import React from 'react';
import {
  Download,
  Pencil,
  ImagePlus,
  Loader2,
  AlertCircle,
  Maximize2,
  Square,
  RotateCcw,
  Trash2,
  Check,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import { formatElapsed, getLoadingPhaseLabel } from '../hooks/useImageTemplateRemix';

/**
 * Renders a single user prompt + AI response card (loading, error/cancelled, or result)
 * in the Image Template Remix conversation thread.
 */
export function ImageTemplateTurnCard({
  turn,
  activeTurnId,
  elapsedSec,
  downloadingId,
  downloadProgress = 0,
  savedTurnId = null,
  onZoomImage,
  onCancelTurn,
  onRetryTurn,
  onDeleteTurn,
  onDownloadTurn,
  onStartReEdit,
  onUseAsRef,
  onTopUpShorts,
}) {
  const isTurnActive = turn.id === activeTurnId;
  const displayElapsed = isTurnActive ? elapsedSec : 0;
  const isDownloadingThis = downloadingId === turn.id;
  const isSavedThis = savedTurnId === turn.id;

  return (
    <div className="space-y-2.5">
      {/* User Turn Bubble */}
      <div className="flex justify-end">
        <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-[#1B1E2B] border border-[#2A2E3D] px-2.5 py-1.5 space-y-1.5">
          {turn.userPhotos?.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {turn.userPhotos.map((p, idx) => (
                <img
                  key={p.id || idx}
                  src={resolveUrl(p.dataUrl)}
                  alt="Uploaded ref"
                  className="w-11 h-11 rounded-lg object-cover border border-white/15"
                />
              ))}
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-white leading-snug">{turn.prompt}</p>
          </div>
          <div className="flex items-center justify-end gap-1.5 flex-wrap text-[9px] font-mono text-[#C0C2B8]/70">
            {turn.isReEdit && (
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                Re-edit
              </span>
            )}
            {turn.qualityLabel && (
              <span className="px-1.5 py-0.5 rounded bg-white/5 text-[#C0C2B8]">
                {turn.qualityLabel}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* AI Response Card */}
      <div className="flex justify-start">
        <div className="w-full max-w-[300px] sm:max-w-[340px] rounded-2xl rounded-tl-sm bg-[#14161F] border border-[#2A2E3D] overflow-hidden shadow-xl">
          {turn.isLoading ? (
            <div className="relative aspect-[9/16] max-h-[300px] sm:max-h-[340px] w-full flex flex-col items-center justify-between p-3 sm:p-4 text-center bg-gradient-to-b from-[#171A26] via-[#11131B] to-black overflow-hidden">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(213,255,64,0.16),transparent_65%)] animate-pulse" />

              {/* Top Status Pill + Delete Button */}
              <div className="relative z-10 w-full flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 border border-[#D5FF40]/35 text-[10px] font-mono font-bold text-[#D5FF40]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D5FF40] animate-ping" />
                  <span>{turn.qualityLabel || '1K'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteTurn(turn.id)}
                  title="Cancel and delete turn"
                  className="w-7 h-7 rounded-lg bg-white/10 hover:bg-red-500/25 text-[#C0C2B8] hover:text-red-300 border border-white/10 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
                >
                  <Trash2 size={12} />
                </button>
              </div>

              {/* Center Animated Studio Progress Graphic */}
              <div className="relative z-10 flex flex-col items-center space-y-3.5 my-auto w-full max-w-[250px]">
                <div className="relative flex items-center justify-center w-16 h-16">
                  <span className="absolute inset-0 rounded-2xl border-2 border-[#D5FF40]/25 animate-ping" style={{ animationDuration: '2.2s' }} />
                  <div className="relative flex items-center justify-center w-14 h-14 rounded-2xl bg-[#D5FF40]/12 border border-[#D5FF40]/45 shadow-[0_0_25px_rgba(213,255,64,0.22)]">
                    <Loader2 className="w-7 h-7 text-[#D5FF40] animate-spin" />
                  </div>
                </div>

                <div className="space-y-1.5 w-full">
                  <p className="text-xs font-black uppercase text-white tracking-wider">
                    {turn.isReEdit ? 'Applying Edit...' : 'Creating Image...'}
                  </p>
                  <p className="text-[11px] font-medium text-[#D5FF40] leading-snug min-h-[28px] flex items-center justify-center">
                    {getLoadingPhaseLabel(displayElapsed, turn.isReEdit, turn.modelLabel)}
                  </p>
                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mt-1.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D5FF40]/60 via-[#D5FF40] to-emerald-400 transition-all duration-700 ease-out"
                      style={{ width: `${Math.min(95, 16 + displayElapsed * 1.8)}%` }}
                    />
                  </div>
                  <p className="text-[10px] font-mono text-[#C0C2B8]/80 pt-0.5">
                    Elapsed · {formatElapsed(displayElapsed)}
                  </p>
                </div>
              </div>

              {/* Bottom Instant Cancel + Retry Controls */}
              <div className="relative z-10 w-full grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onCancelTurn(turn.id)}
                  className="py-2 px-3 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 hover:text-white border border-red-500/40 text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer touch-manipulation"
                >
                  <Square size={10} className="fill-current" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRetryTurn(turn)}
                  className="py-2 px-3 rounded-xl bg-white/10 hover:bg-[#D5FF40] text-white hover:text-[#0C0C0E] border border-white/20 hover:border-[#D5FF40] text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer touch-manipulation"
                >
                  <RotateCcw size={11} />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          ) : turn.error ? (
            <div className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div
                  className={cn(
                    'flex items-start gap-2 text-xs leading-relaxed',
                    turn.cancelled ? 'text-amber-300' : 'text-red-400'
                  )}
                >
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{turn.error}</span>
                </div>
              </div>

              {(turn.error.toLowerCase().includes('credit') ||
                turn.error.toLowerCase().includes('short') ||
                turn.error.toLowerCase().includes('balance')) && (
                <button
                  type="button"
                  onClick={onTopUpShorts}
                  className="w-full py-2 rounded-xl bg-[#D5FF40] text-[#0C0C0E] text-xs font-black uppercase cursor-pointer touch-manipulation"
                >
                  Top Up Shorts
                </button>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onRetryTurn(turn)}
                  className="py-2 px-3 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer touch-manipulation"
                >
                  <RotateCcw size={12} />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTurn(turn.id)}
                  className="py-2 px-3 rounded-xl bg-white/8 hover:bg-red-500/20 text-[#C0C2B8] hover:text-red-300 border border-white/10 hover:border-red-500/35 font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer touch-manipulation"
                >
                  <Trash2 size={12} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2 p-2">
              <div
                style={{
                  aspectRatio: (turn.snapshot?.ratioObj?.value || '9:16').replace(':', '/'),
                  ...(turn.background === 'transparent'
                    ? {
                        backgroundImage:
                          'linear-gradient(45deg, #1b1e28 25%, transparent 25%), linear-gradient(-45deg, #1b1e28 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b1e28 75%), linear-gradient(-45deg, transparent 75%, #1b1e28 75%)',
                        backgroundSize: '18px 18px',
                        backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                        backgroundColor: '#12141c',
                      }
                    : {}),
                }}
                onClick={() => onZoomImage(turn.resultUrl)}
                className="relative w-full max-h-[52vh] rounded-xl overflow-hidden bg-black flex items-center justify-center group cursor-pointer touch-manipulation"
              >
                <img
                  src={resolveUrl(turn.resultUrl)}
                  alt="Generated result"
                  className="w-full h-full object-contain"
                />

                {/* Top-right expand icon */}
                <span className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white/85 group-hover:text-[#D5FF40] pointer-events-none">
                  <Maximize2 size={12} />
                </span>

                {/* Bottom-right Photo Overlay Save/Download Button with live Preparing % counter */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownloadTurn(turn.resultUrl, turn.id, turn.outputFormat);
                  }}
                  disabled={isDownloadingThis}
                  className={cn(
                    'absolute bottom-2.5 right-2.5 z-10 h-8 px-3 rounded-xl font-black text-[11px] tracking-wide inline-flex items-center justify-center gap-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.75)] active:scale-95 transition-all cursor-pointer touch-manipulation backdrop-blur-md whitespace-nowrap',
                    isSavedThis
                      ? 'bg-emerald-500 text-black border border-emerald-300'
                      : 'bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] border border-[#F0FF9E]/70'
                  )}
                  title="Save to gallery"
                >
                  {isDownloadingThis ? (
                    <>
                      <Loader2 size={12} className="animate-spin shrink-0" />
                      <span className="font-mono tabular-nums">Preparing {downloadProgress || 10}%</span>
                    </>
                  ) : isSavedThis ? (
                    <>
                      <Check size={12} className="stroke-[3] shrink-0" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <Download size={12} className="stroke-[2.5] shrink-0" />
                      <span>Save</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-nowrap">
                <button
                  type="button"
                  onClick={() => (onUseAsRef ? onUseAsRef(turn) : onStartReEdit?.(turn))}
                  title="Attach as reference image"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 font-black text-[11px] uppercase tracking-wide flex items-center justify-center gap-1 whitespace-nowrap active:scale-95 transition-all cursor-pointer touch-manipulation"
                >
                  <ImagePlus size={12} className="text-[#D5FF40] shrink-0" />
                  <span>Use Ref</span>
                </button>

                <button
                  type="button"
                  onClick={() => onZoomImage(turn.resultUrl)}
                  title="Edit, brush, or upscale to 2K / 4K"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 font-black text-[11px] uppercase tracking-wide flex items-center justify-center gap-1 whitespace-nowrap active:scale-95 transition-all cursor-pointer touch-manipulation"
                >
                  <Pencil size={12} className="text-[#D5FF40] shrink-0" />
                  <span>Edit / Upscale</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteTurn(turn.id)}
                  title="Delete generation"
                  aria-label="Delete generation"
                  className="h-8 w-8 rounded-xl bg-white/8 hover:bg-red-500/20 text-[#C0C2B8] hover:text-red-300 border border-white/10 hover:border-red-500/35 flex items-center justify-center active:scale-95 transition-all cursor-pointer touch-manipulation shrink-0"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
