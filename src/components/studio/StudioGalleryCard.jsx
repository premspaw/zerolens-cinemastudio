import React, { useState, useRef } from 'react';
import {
  Film, Sparkles, Image as ImageIcon, Video, Play, Download, Trash2, Eye,
  Maximize2, Wand2, Shield, AlertCircle, Camera, Check, RefreshCw, Loader2, Zap, Copy, CheckCheck, Layers
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl } from '../../config/apiConfig';
import { sanitizeUserErrorMessage } from '../../utils/errorSanitizer';
import { LazyVideo } from '../cinemaStudio/LazyVideo';
import { PremiumGeneratingBackdrop } from '../common/PremiumGeneratingScene';
import { formatRelativeTime } from './studioHelpers';

const StudioGalleryCard = React.memo(function StudioGalleryCard({
  item,
  layout = 'masonry',
  isMobile = false,
  onOpenLightbox,
  onDownload,
  onDeleteItem,
  onUseAsOmniRef,
  onExtendVideo,
  onRetry,
  onUpscale
}) {
  const isVideo = item.type === 'video' || item.url?.includes('.mp4');
  const isScreenshot = item.engine === 'Screenshot' ||
                       item.engine === 'ZeroLens Frame Extract' ||
                       (typeof item.id === 'string' && item.id.startsWith('frame_')) ||
                       (item.prompt && item.prompt.toLowerCase().startsWith('screenshot'));
  const isSequence = item.type === 'sequence' ||
                     item.engine === 'Sequence' ||
                     item.engine === 'Video Sequence';

  const cleanPromptText = (item.prompt || 'Cinematic Asset')
    .replace(/^Screenshot:\s*/i, '')
    .replace(/ZeroLens Frame Extract/i, '')
    .replace(/ZeroLens extracted frame/i, '')
    .trim();

  const rawAspect = (item.aspectRatio || item.aspect || '16:9').trim();

  // Natural aspect ratio styling matching Cinema Studio — never force pillarbox!
  const getAspectClass = () => {
    if (rawAspect === '9:16') return 'aspect-[9/16]';
    if (rawAspect === '1:1') return 'aspect-square';
    if (rawAspect === '4:3') return 'aspect-[4/3]';
    if (rawAspect === '21:9') return 'aspect-[21/9]';
    return 'aspect-video';
  };

  if (item.status === 'generating') {
    return (
      <div
        className={cn(
          "w-full rounded-2xl border border-[#c8f135]/45 bg-[#07080C] relative overflow-hidden shadow-[0_12px_36px_rgba(200,241,53,0.16)] flex flex-col justify-between p-3 sm:p-3.5 text-center group",
          getAspectClass()
        )}
      >
        {/* 3D Parallax Cinematic Mountain Chase Backdrop */}
        <PremiumGeneratingBackdrop variant="studio" />

        {/* Subtle Top & Bottom Readability Scrims */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/75 to-transparent z-[1]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 via-black/65 to-transparent z-[1]"
        />

        {/* Top Badges */}
        <div className="w-full flex items-center justify-between gap-2 z-10 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-black/65 text-[#D5FF40] border border-[#D5FF40]/40 text-[10px] font-bold uppercase tracking-wide flex items-center gap-1.5 shadow-sm">
            <span className="size-1.5 rounded-full bg-[#D5FF40] animate-ping" />
            <span className="truncate max-w-[130px] sm:max-w-[160px]">{item.engine || 'Rendering Video'}</span>
          </span>
          <span className="text-[10px] font-sans font-bold tabular-nums text-neutral-100 px-2 py-0.5 rounded-full bg-black/60 border border-white/15 shrink-0">
            {rawAspect} · {item.duration || 5}s
          </span>
        </div>

        {/* Bottom Clean Bold Status & Cancel */}
        <div className="relative z-10 w-full mt-auto space-y-2 pt-2">
          <div className="text-left space-y-0.5">
            <p className="text-xs sm:text-sm font-extrabold text-white tracking-tight truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              {item.statusLabel || 'Rendering Video Clip'}
            </p>
            <p className="text-[11px] font-medium text-neutral-200/90 line-clamp-1">
              “{cleanPromptText}”
            </p>
          </div>

          <div className="w-full flex items-center justify-between pt-1.5 border-t border-white/15">
            <span className="text-[11px] font-semibold text-[#D5FF40] truncate max-w-[72%] text-left">
              Processing in background
            </span>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onDeleteItem(item.id, e); }}
              className="text-[11px] font-bold text-neutral-200 hover:text-white transition-colors cursor-pointer px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 shrink-0"
              title="Cancel or Dismiss"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (item.status === 'failed' || item.status === 'error') {
    const errLower = (item.error || '').toLowerCase();
    const isPolicyViolation = errLower.includes('responsible ai') || 
                              errLower.includes('celebrities') || 
                              errLower.includes('policy') ||
                              errLower.includes('prohibited') ||
                              errLower.includes('prominent individuals') ||
                              errLower.includes('recognizable') ||
                              errLower.includes('content_blocked') ||
                              errLower.includes('content safety') ||
                              errLower.includes('safety filter') ||
                              errLower.includes('safety_refusal') ||
                              errLower.includes('violates google') ||
                              errLower.includes('moderation') ||
                              errLower.includes('sensitive content');
    const isSeedance = (item.engine || item.model || '').toLowerCase().includes('seedance');
    const engineCtx = isSeedance ? 'seedance' : 'google-omni';

    return (
      <div className={cn(
        "w-full rounded-2xl flex flex-col items-center justify-between p-3 sm:p-3.5 relative overflow-hidden shadow-xl group",
        getAspectClass(),
        isPolicyViolation 
          ? "border-2 border-amber-500/50 bg-gradient-to-b from-[#1c1408] to-[#0f0b04]" 
          : "border border-red-500/30 bg-[#160b0c]"
      )}>
        {/* Top-Right Direct Dismiss Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDeleteItem(item.id, e);
            try {
              window.dispatchEvent(new CustomEvent('zerolens_reset_cooldown'));
            } catch (err) {
              console.debug(err);
            }
          }}
          aria-label="Dismiss Failed Card"
          className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 hover:bg-red-500 text-white/70 hover:text-white transition-colors cursor-pointer z-20 flex items-center justify-center border border-white/10 shadow-md focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
          title="Dismiss Failed Card"
        >
          <Trash2 size={11} />
        </button>

        <div className="flex flex-col items-center justify-center flex-1 gap-1.5 text-center w-full my-auto px-1">
          <div className={cn(
            "size-8 rounded-full flex items-center justify-center shrink-0",
            isPolicyViolation ? "bg-amber-500/20 text-amber-400" : "bg-red-500/10 text-red-400"
          )}>
            <AlertCircle size={18} />
          </div>
          <span className={cn(
            "text-[10px] font-black uppercase tracking-wider",
            isPolicyViolation ? "text-amber-400" : "text-red-400"
          )}>
            {isPolicyViolation ? "Content Policy Restriction" : "Generation Interrupted"}
          </span>
          <p className="text-[9.5px] text-white/80 leading-relaxed font-sans max-h-16 overflow-y-auto px-1 custom-scrollbar text-pretty">
            {sanitizeUserErrorMessage(item.error, engineCtx)}
          </p>
          {isPolicyViolation && (
            <span className="inline-flex items-center gap-1 text-[8px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
              <Check className="size-2.5 shrink-0" />
              <span>Shorts credits refunded automatically</span>
            </span>
          )}
        </div>
        <div className="w-full flex flex-col gap-1 pt-1.5 border-t border-white/5 shrink-0 z-10">
          {isPolicyViolation ? (
            <>
              {isSeedance ? (
                <div className="w-full py-1.5 px-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[8.5px] font-semibold text-center leading-snug flex items-center justify-center gap-1.5">
                  <AlertCircle size={10} className="text-amber-400 shrink-0" />
                  <span>Try with a different prompt, image, or character</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onRetry && onRetry(item, 'seedance'); }}
                  className="w-full py-1 rounded-lg bg-gradient-to-r from-amber-400 to-[#c8f135] text-black text-[9px] font-black uppercase tracking-wider transition-colors cursor-pointer shadow-md hover:brightness-110 flex items-center justify-center gap-1 active:scale-95"
                >
                  <Sparkles size={10} className="fill-black text-black" />
                  <span>Try Seedance 2.0</span>
                </button>
              )}
              <div className="flex gap-1.5 w-full">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteItem(item.id, e);
                    try {
                      window.dispatchEvent(new CustomEvent('zerolens_reset_cooldown'));
                    } catch (err) {
                      console.debug(err);
                    }
                  }}
                  className="flex-1 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-[8.5px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  title="Dismiss card"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onRetry && onRetry(item, 'edit'); }}
                  className="flex-1 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-neutral-200 hover:text-white text-[8.5px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Change Media
                </button>
              </div>
            </>
          ) : (
            <div className="flex gap-1.5 w-full">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onDeleteItem(item.id, e); }}
                className="flex-1 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-[8.5px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onRetry && onRetry(item); }}
                className="flex-1 py-1 rounded-lg bg-[#c8f135]/20 hover:bg-[#c8f135]/30 text-[#c8f135] text-[8.5px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group relative w-full rounded-2xl bg-[#09090f] border border-white/10 hover:border-[#c8f135]/70 overflow-hidden shadow-xl hover:shadow-[0_0_35px_rgba(200,241,53,0.22)] transition-all duration-300 flex flex-col select-none",
        !isMobile && onOpenLightbox && "cursor-pointer",
        getAspectClass()
      )}
      onClick={() => {
        if (!isMobile && onOpenLightbox) onOpenLightbox(item);
      }}
    >
      {/* Media Layer */}
      <div className="w-full h-full relative bg-black overflow-hidden flex items-center justify-center">
        {isVideo ? (
          <LazyVideo src={item.url} aspect={rawAspect} onOpenLightbox={!isMobile && onOpenLightbox ? () => onOpenLightbox(item) : undefined} />
        ) : (
          <img
            src={resolveUrl(item.url)}
            alt={cleanPromptText}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
            decoding="async"
          />
        )}
      </div>

      {/* Badges Top-Left */}
      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-20 pointer-events-none">
        {/* 1080p HD Upscaled Badge */}
        {(item.resolution === '1080p' || item.quality?.includes('1080p') || item.prompt?.includes('1080p') || item.engine?.includes('1080p')) && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-fuchsia-500/90 text-white text-[9px] font-black tracking-wider uppercase backdrop-blur-md border border-fuchsia-400 shadow-[0_0_10px_rgba(217,70,239,0.5)]">
            <Zap size={9} className="fill-white" />
            1080p HD
          </span>
        )}

        {/* Aspect Ratio Pill */}
        <span className="px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold tracking-wider backdrop-blur-md shadow-md border bg-black/80 text-neutral-200 border-white/15 tabular-nums">
          {rawAspect}
        </span>

        {/* Duration / Screenshot / Sequence */}
        {isScreenshot ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md border border-amber-400/40 text-amber-300 text-[9px] font-semibold tracking-wide shadow-md">
            <Camera size={10} />
            Screenshot
          </span>
        ) : isSequence ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md border border-cyan-400/40 text-cyan-300 text-[9px] font-semibold tracking-wide shadow-md">
            <Film size={10} />
            Sequence
          </span>
        ) : (isVideo && item.duration) ? (
          <span className="px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md border border-white/20 text-white/90 text-[9px] font-mono tabular-nums font-medium shadow-md">
            {item.duration}s
          </span>
        ) : null}
      </div>

      {/* Floating Action Buttons Top-Right */}
      <div
        className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 flex items-center gap-1 sm:gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 z-20"
        onClick={e => e.stopPropagation()}
      >

        {/* Use as Omni Reference (Desktop Hover or Lightbox on Mobile) */}
        <button
          type="button"
          onClick={(e) => onUseAsOmniRef(item, e)}
          aria-label={item.type === 'image' ? "Use as Reference Image" : "Use as Reference Video"}
          className="hidden sm:flex p-1 sm:p-2 rounded-lg sm:rounded-xl bg-black/80 hover:bg-[#c8f135] text-white hover:text-black border border-white/20 backdrop-blur-md transition-colors shadow-lg cursor-pointer items-center justify-center focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
          title={item.type === 'image' ? "Use as Reference Image" : "Use as Reference Video"}
        >
          <Layers className="size-[11px] sm:size-[13px]" />
        </button>

        {/* Extend Video with Omni Flash (+4s / +8s) */}
        {isVideo && onExtendVideo && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onExtendVideo(item); }}
            aria-label="Extend Video"
            className="hidden sm:flex p-1 sm:p-2 rounded-lg sm:rounded-xl bg-black/80 hover:bg-[#c8f135] text-[#c8f135] hover:text-black border border-[#c8f135]/40 backdrop-blur-md transition-colors shadow-lg cursor-pointer items-center justify-center focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
            title="Extend Video (+4s with Omni Flash)"
          >
            <Sparkles className="size-[11px] sm:size-[13px]" />
          </button>
        )}

        {/* Upscale (1080p HD / 2K) */}
        {onUpscale && !item.loading && item.status !== 'generating' && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onUpscale(item, e); }}
            aria-label={isVideo ? "Upscale Video" : "Upscale Image"}
            className="hidden sm:flex p-1 sm:p-2 rounded-lg sm:rounded-xl bg-black/80 hover:bg-[#c8f135] text-white hover:text-black border border-white/20 backdrop-blur-md transition-colors shadow-lg cursor-pointer items-center justify-center focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
            title={isVideo ? "Upscale Video to 1080p HD" : "Upscale Image to 2K"}
          >
            <Zap className="size-[11px] sm:size-[13px]" />
          </button>
        )}

        {/* Download — prominent pill on mobile, compact icon button on desktop */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDownload(item.url, item.type, item.id);
          }}
          aria-label="Download Asset"
          className={cn(
            "transition-colors shadow-lg cursor-pointer flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none active:scale-95",
            isMobile
              ? "gap-1 px-2.5 py-1.5 rounded-xl bg-[#c8f135] text-black font-black text-[10px] uppercase tracking-wider border border-[#c8f135]/80"
              : "p-1 sm:p-2 rounded-lg sm:rounded-xl bg-black/80 hover:bg-[#c8f135] text-white hover:text-black border border-white/20 backdrop-blur-md"
          )}
          title="Download Directly to Device"
        >
          <Download className="size-[11px] sm:size-[13px] shrink-0" />
          {isMobile && <span>Download</span>}
        </button>

        {/* Expand / Lightbox (Desktop only — disabled on mobile responsive) */}
        {!isMobile && onOpenLightbox && (
          <button
            type="button"
            onClick={() => onOpenLightbox(item)}
            aria-label="Expand View"
            className="hidden md:flex p-1 sm:p-2 rounded-lg sm:rounded-xl bg-black/80 hover:bg-[#c8f135] text-white hover:text-black border border-white/20 backdrop-blur-md transition-colors shadow-lg cursor-pointer items-center justify-center focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
            title="Expand View / Production Suite"
          >
            <Maximize2 className="size-[11px] sm:size-[13px]" />
          </button>
        )}

        {/* Delete (Desktop Hover or Lightbox on Mobile) */}
        <button
          type="button"
          onClick={(e) => onDeleteItem(item.id, e)}
          aria-label="Delete Asset"
          className="hidden sm:flex p-1 sm:p-2 rounded-lg sm:rounded-xl bg-black/80 hover:bg-red-500 text-white border border-white/20 backdrop-blur-md transition-colors shadow-lg cursor-pointer items-center justify-center focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
          title="Delete Asset"
        >
          <Trash2 className="size-[11px] sm:size-[13px]" />
        </button>
      </div>

      {/* Bottom Metadata & Prompt Overlay */}
      <div className="absolute inset-x-0 bottom-0 p-3 pt-8 bg-gradient-to-t from-black/90 via-black/40 to-transparent flex items-center justify-between gap-3 pointer-events-none z-10">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium text-white/95 truncate drop-shadow-md leading-tight" title={cleanPromptText}>
            {cleanPromptText}
          </p>
          {item.timestamp && (
            <span className="text-[8px] font-mono text-white/50 block mt-0.5">
              {formatRelativeTime(item.timestamp)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {item.resolution && (
            <span className="px-1.5 py-0.5 rounded bg-black/70 border border-white/15 text-[#c8f135] font-black uppercase text-[8px] font-mono backdrop-blur-sm shadow-sm">
              {item.resolution}
            </span>
          )}
          {!isScreenshot && !isSequence && (
            <span className="px-1.5 py-0.5 rounded bg-black/70 border border-white/10 text-white/70 text-[8px] font-bold uppercase font-mono backdrop-blur-sm shadow-sm">
              {item.engine?.toLowerCase().includes('omni') ? 'Omni' : (item.engine?.includes('kling') ? 'Kling' : (item.engine || 'VEO'))}
            </span>
          )}
        </div>
      </div>
    </div>
  );
});


export { StudioGalleryCard };
export default StudioGalleryCard;
