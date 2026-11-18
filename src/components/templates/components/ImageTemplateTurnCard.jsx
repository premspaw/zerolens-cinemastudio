import React from 'react';
import {
  Download,
  Pencil,
  Loader2,
  AlertCircle,
  Maximize2,
  Square,
  RotateCcw,
  Trash2,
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
  isGenerating,
  downloadingId,
  onZoomImage,
  onCancelTurn,
  onRetryTurn,
  onDeleteTurn,
  onDownloadTurn,
  onStartReEdit,
  onTopUpShorts,
}) {
  const isTurnActive = turn.id === activeTurnId;
  const displayElapsed = isTurnActive ? elapsedSec : 0;

  return (
    <div className="space-y-2.5">
      {/* User Turn Bubble */}
      <div className="flex justify-end">
        <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-[#1B1E2B] border border-[#2A2E3D] p-2.5 space-y-2">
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
          <div className="flex items-center justify-end gap-1.5 text-[9px] font-mono text-[#C0C2B8]/70">
            {turn.isReEdit && (
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                Re-edit
              </span>
            )}
            <span>{turn.modelLabel}</span>
          </div>
        </div>
      </div>

      {/* AI Response Card */}
      <div className="flex justify-start">
        <div className="w-full max-w-[340px] sm:max-w-[360px] rounded-2xl rounded-tl-sm bg-[#14161F] border border-[#2A2E3D] overflow-hidden shadow-xl">
          {turn.isLoading ? (
            <div className="relative aspect-[9/16] max-h-[380px] w-full flex flex-col items-center justify-center p-5 text-center space-y-4 bg-gradient-to-b from-[#171A26] via-[#11131B] to-black overflow-hidden">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(213,255,64,0.14),transparent_65%)] animate-pulse" />

              <div className="relative flex items-center justify-center w-14 h-14 rounded-2xl bg-[#D5FF40]/10 border border-[#D5FF40]/35">
                <Loader2 className="w-7 h-7 text-[#D5FF40] animate-spin" />
              </div>

              <div className="relative space-y-1.5 w-full max-w-[240px]">
                <p className="text-xs font-black uppercase text-white tracking-wider">
                  {turn.isReEdit ? 'Applying Edit...' : 'Creating Image...'}
                </p>
                <p className="text-[11px] font-medium text-[#D5FF40]/90">
                  {getLoadingPhaseLabel(displayElapsed, turn.isReEdit, turn.modelLabel)}
                </p>
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mt-2">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#D5FF40]/50 via-[#D5FF40] to-[#D5FF40]/50 transition-all duration-1000 ease-out"
                    style={{ width: `${Math.min(92, 12 + displayElapsed * 1.4)}%` }}
                  />
                </div>
                <p className="text-[10px] font-mono text-[#C0C2B8]/75 pt-0.5">
                  {turn.modelLabel} · {formatElapsed(displayElapsed)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onCancelTurn(turn.id)}
                className="relative px-4 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 hover:text-white border border-red-500/35 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer touch-manipulation"
              >
                <Square size={11} className="fill-current" />
                <span>Cancel</span>
              </button>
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
                  disabled={isGenerating}
                  className="py-2 px-3 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer touch-manipulation disabled:opacity-50"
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
            <div className="space-y-2.5 p-2.5">
              <button
                type="button"
                onClick={() => onZoomImage(turn.resultUrl)}
                className="relative w-full rounded-xl overflow-hidden bg-black block group cursor-pointer touch-manipulation"
              >
                <img
                  src={resolveUrl(turn.resultUrl)}
                  alt="Generated result"
                  className="w-full max-h-[55vh] object-contain mx-auto"
                />
                <span className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white/80 group-hover:text-[#D5FF40]">
                  <Maximize2 size={12} />
                </span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onDownloadTurn(turn.resultUrl, turn.id)}
                  disabled={downloadingId === turn.id}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer touch-manipulation disabled:opacity-60"
                >
                  {downloadingId === turn.id ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={() => onStartReEdit(turn)}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer touch-manipulation"
                >
                  <Pencil size={13} className="text-[#D5FF40]" />
                  <span>Re-edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteTurn(turn.id)}
                  title="Delete generation"
                  aria-label="Delete generation"
                  className="p-2.5 rounded-xl bg-white/8 hover:bg-red-500/20 text-[#C0C2B8] hover:text-red-300 border border-white/10 hover:border-red-500/35 flex items-center justify-center active:scale-95 transition-all cursor-pointer touch-manipulation shrink-0"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
