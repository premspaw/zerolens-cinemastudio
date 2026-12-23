import React from 'react';
import {
  Film, Sparkles, Download, Trash2,
  Maximize2, AlertCircle, Camera, Check, Zap, Layers
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl, resolveThumbnailUrl } from '../../config/apiConfig';
import { markImageCached } from '../../utils/imageCache';
import { sanitizeUserErrorMessage } from '../../utils/errorSanitizer';
import { LazyVideo } from '../cinemaStudio/LazyVideo';
import { CinemaSetGeneratingCard } from '../cinemaStudio/components/CinemaSetGeneratingCard';
import { GallerySaveButton } from '../common/GallerySaveButton';
import { useAppStore } from '../../store';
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
  const isWideAspect = rawAspect === '16:9' || rawAspect === '21:9' || rawAspect === '4:3';

  // On mobile (<sm), use natural aspect ratios so 2-col cards never crush or distort;
  // in bento grid mode on sm+, the parent cell enforces proportional width & height.
  const getAspectClass = () => {
    const aspect =
      rawAspect === '9:16'
        ? 'aspect-[9/16]'
        : rawAspect === '1:1'
        ? 'aspect-square'
        : rawAspect === '4:3'
        ? 'aspect-[4/3]'
        : rawAspect === '21:9'
        ? 'aspect-[21/9]'
        : 'aspect-video';
    if (layout === 'bento') return `${aspect} sm:aspect-auto sm:h-full`;
    return aspect;
  };

  if (item.status === 'generating') {
    return (
      <div
        className={cn(
          "w-full rounded-2xl border border-[#D5FF40]/45 bg-[#07090F] relative overflow-hidden shadow-[0_14px_38px_rgba(213,255,64,0.16)] group",
          getAspectClass()
        )}
      >
        <CinemaSetGeneratingCard
          type={item.type === 'image' ? 'image' : 'video'}
          engineLabel={item.engine || 'Cinema Engine'}
          aspectLabel={rawAspect}
          durationSec={item.duration || 5}
          promptText={cleanPromptText}
          progressMsg={item.statusLabel || ''}
          isWide={isWideAspect}
          onCancel={(e) => {
            e.stopPropagation();
            onDeleteItem(item.id, e);
          }}
        />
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
        "w-full min-h-[160px] sm:min-h-0 rounded-2xl flex flex-col items-center justify-between p-3 sm:p-3.5 relative overflow-hidden shadow-xl group",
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
              <span>Coins refunded automatically</span>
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
        onOpenLightbox && "cursor-pointer",
        layout === 'bento' && "sm:h-full"
      )}
      onClick={() => {
        if (onOpenLightbox) onOpenLightbox(item);
      }}
    >
      {/* Media Container */}
      <div className={cn("relative w-full overflow-hidden bg-black", getAspectClass())}>
        {/* Media Layer */}
        <div className="absolute inset-0 bg-black overflow-hidden flex items-center justify-center">
          {isVideo ? (
            <LazyVideo src={item.url} aspect={rawAspect} onOpenLightbox={!isMobile && onOpenLightbox ? () => onOpenLightbox(item) : undefined} />
          ) : (
            <img
              src={resolveThumbnailUrl(item.url, { width: 480, quality: 76 })}
              alt={cleanPromptText}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
              decoding="async"
              onLoad={(e) => markImageCached(e.currentTarget.currentSrc || e.currentTarget.src)}
            />
          )}
        </div>

        {/* Badges Top-Left */}
        <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 flex items-center gap-1 sm:gap-1.5 z-20 pointer-events-none max-w-[65%] flex-wrap">
          {/* 1080p HD Upscaled Badge */}
          {(item.resolution === '1080p' || item.quality?.includes('1080p') || item.prompt?.includes('1080p') || item.engine?.includes('1080p')) && (
            <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-fuchsia-500/90 text-white text-[8px] sm:text-[9px] font-black tracking-wider uppercase backdrop-blur-md border border-fuchsia-400 shadow-[0_0_10px_rgba(217,70,239,0.5)]">
              <Zap size={9} className="fill-white" />
              <span className="hidden sm:inline">1080p </span>HD
            </span>
          )}

          {/* Aspect Ratio Pill — high-contrast so 9:16 / 16:9 / 1:1 is immediately visible */}
          <span className="px-2 py-0.5 rounded-md text-[9.5px] sm:text-[10px] font-mono font-black tracking-wider backdrop-blur-md shadow-md border bg-black/85 text-[#c8f135] border-[#c8f135]/45 tabular-nums">
            {rawAspect}
          </span>

          {/* Duration / Screenshot / Sequence */}
          {isScreenshot ? (
            <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md border border-amber-400/40 text-amber-300 text-[8px] sm:text-[9px] font-semibold tracking-wide shadow-md">
              <Camera size={10} />
              <span className="hidden sm:inline">Screenshot</span>
            </span>
          ) : isSequence ? (
            <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md border border-cyan-400/40 text-cyan-300 text-[8px] sm:text-[9px] font-semibold tracking-wide shadow-md">
              <Film size={10} />
              <span className="hidden sm:inline">Sequence</span>
            </span>
          ) : (isVideo && item.duration) ? (
            <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md border border-white/20 text-white/90 text-[8px] sm:text-[9px] font-mono tabular-nums font-medium shadow-md">
              {item.duration}s
            </span>
          ) : null}
        </div>

        {/* Floating Action Buttons Top-Right (Delete only on mobile; full action bar on desktop hover) */}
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

          {/* Desktop-only top-right download icon (mobile uses the full-width bottom bar below the clip) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDownload(item.url, item.type, item.id);
            }}
            aria-label="Download Asset"
            className="hidden sm:flex p-2 rounded-xl bg-black/80 hover:bg-[#c8f135] text-white hover:text-black border border-white/20 backdrop-blur-md transition-colors shadow-lg cursor-pointer items-center justify-center focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none active:scale-95"
            title="Download Directly to Device"
          >
            <Download className="size-[13px] shrink-0" />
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

          {/* Delete (Visible on mobile & desktop hover) */}
          <button
            type="button"
            onClick={(e) => onDeleteItem(item.id, e)}
            aria-label="Delete Asset"
            className="flex p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-black/75 sm:bg-black/80 hover:bg-red-500 text-white/90 hover:text-white border border-white/20 backdrop-blur-md transition-colors shadow-lg cursor-pointer items-center justify-center focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none active:scale-95"
            title="Delete Asset"
          >
            <Trash2 className="size-3 sm:size-[13px]" />
          </button>
        </div>

        {/* Bottom Metadata & Prompt Overlay */}
        <div className={cn(
          "absolute inset-x-0 bottom-0 p-2 sm:p-3 pt-6 sm:pt-8 bg-gradient-to-t from-black/90 via-black/45 to-transparent flex items-center justify-between gap-2 sm:gap-3 pointer-events-none z-10",
          isVideo && "pl-10 sm:pl-10"
        )}>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] sm:text-[11px] font-medium text-white/95 truncate drop-shadow-md leading-tight" title={cleanPromptText}>
              {cleanPromptText}
            </p>
            {item.timestamp && (
              <span className="text-[8px] font-mono text-white/50 block mt-0.5">
                {formatRelativeTime(item.timestamp)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {item.resolution && (
              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-black/70 border border-white/15 text-[#c8f135] font-black uppercase text-[8px] font-mono backdrop-blur-sm shadow-sm">
                {item.resolution}
              </span>
            )}
            {!isScreenshot && !isSequence && (
              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-black/70 border border-white/10 text-white/70 text-[8px] font-bold uppercase font-mono backdrop-blur-sm shadow-sm">
                {item.engine?.toLowerCase().includes('omni') ? 'Omni' : (item.engine?.includes('kling') ? 'Kling' : (item.engine || 'VEO'))}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Full-Width Parallel Bottom Download Bar (below clip — easy tap, zero overlap with Delete or video controls) */}
      {item.url && (
        <div
          className="sm:hidden p-1.5 bg-[#0B0D13] border-t border-white/[0.08] shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <GallerySaveButton
            url={resolveUrl(item.url)}
            filename={`cinema_${item.id || Date.now()}.${isVideo ? 'mp4' : 'png'}`}
            kind={isVideo ? 'video' : 'image'}
            title={isVideo ? 'ZeroLens Cinema Video' : 'ZeroLens Cinema Image'}
            idleLabel="Save to Gallery"
            iconSize={13}
            ariaLabel={isVideo ? 'Save video to gallery' : 'Save image to gallery'}
            onNotify={(msg, tone) => useAppStore.getState().showToast?.(msg, tone || 'info')}
            className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-[#D5FF40] hover:brightness-105 text-[#08090C] text-[11.5px] font-extrabold tracking-tight shadow-[0_2px_10px_rgba(213,255,64,0.2)]"
          />
        </div>
      )}
    </div>
  );
});


export { StudioGalleryCard };
export default StudioGalleryCard;
