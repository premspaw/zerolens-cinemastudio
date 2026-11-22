import React, { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { Play } from 'lucide-react';
import { landingVideoPoster } from '../../config/landingMedia';
import { observePreviewSlot } from '../../lib/previewBudget';
import { hasPreviewMediaError, syncPreviewPlayback } from '../../lib/previewPlayback';
import { cn } from '../../lib/utils';
import { resolveLandingAsset } from './landingData';

export default function LandingShowcaseCard({
  item,
  onPlay,
  playbackGroup = 'landing-gallery',
  previewPaused = false,
  priority = false,
  className = '',
  aspectClass = 'aspect-[9/14]',
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const slotGrantedRef = useRef(false);

  const nearView = useInView(containerRef, { once: true, margin: '200px' });
  const inView = useInView(containerRef, { margin: '0px' });
  const reducedMotion = useReducedMotion();

  const [pageVisible, setPageVisible] = useState(() => (typeof document !== 'undefined' ? !document.hidden : true));
  const [hasSlot, setHasSlot] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const resolvedSrc = resolveLandingAsset(item?.src);
  const poster = item?.poster || landingVideoPoster(item?.src) || landingVideoPoster(resolvedSrc);

  const eligible = Boolean(resolvedSrc) && inView && pageVisible && !reducedMotion && !videoFailed && !previewPaused;
  const shouldPlay = eligible && (!playbackGroup || hasSlot);

  useEffect(() => {
    setVideoFailed(false);
    setVideoReady(false);
    setHasStarted(false);
  }, [resolvedSrc]);

  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    return observePreviewSlot({
      group: playbackGroup,
      element: containerRef.current,
      source: resolvedSrc,
      eligible,
      onChange(active) {
        slotGrantedRef.current = active;
        if (!active) syncPreviewPlayback(videoRef.current, false);
        setHasSlot(active);
        if (active) setHasStarted(true);
      },
    });
  }, [playbackGroup, resolvedSrc, eligible]);

  useEffect(() => {
    const video = videoRef.current;
    syncPreviewPlayback(video, shouldPlay && (!playbackGroup || slotGrantedRef.current));
    return () => syncPreviewPlayback(video, false);
  }, [resolvedSrc, nearView, shouldPlay, playbackGroup]);

  const attachSrc = nearView && !videoFailed && (!playbackGroup || hasSlot || hasStarted || !poster);

  return (
    <button
      ref={containerRef}
      type="button"
      onClick={() => onPlay?.(item)}
      aria-label={`Play ${item?.name || 'studio reel'}`}
      className={cn(
        'group relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#11131A] text-left cursor-pointer',
        'transition-transform duration-200 ease-out active:scale-[0.98] hover:border-[#D5FF40]/45',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07080B]',
        aspectClass,
        className
      )}
    >
      {/* Crisp guaranteed poster base layer */}
      {poster ? (
        <img
          src={poster}
          alt={item?.name || 'Studio reel preview'}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding={priority ? 'sync' : 'async'}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#161A25] via-[#11141D] to-[#0B0D12]"
        />
      )}

      {/* Progressive video layer — fades in once playing, silently hides on codec/network error */}
      {resolvedSrc && !videoFailed && (
        <video
          ref={videoRef}
          src={attachSrc ? resolvedSrc : undefined}
          poster={poster || undefined}
          muted
          loop
          playsInline
          preload="metadata"
          onCanPlay={() => {
            setVideoFailed(false);
            syncPreviewPlayback(videoRef.current, shouldPlay && (!playbackGroup || slotGrantedRef.current));
          }}
          onPlaying={() => setVideoReady(true)}
          onError={() => {
            if (hasPreviewMediaError(videoRef.current)) {
              setVideoFailed(true);
              setVideoReady(false);
            }
          }}
          className={cn(
            'absolute inset-0 h-full w-full object-cover transition-opacity duration-200',
            videoReady || !poster ? 'opacity-100' : 'opacity-0'
          )}
        />
      )}

      {/* Readability scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/90 via-black/45 to-transparent"
      />

      {/* Persistent touch-friendly play indicator */}
      <span
        aria-hidden="true"
        className="absolute right-3 top-3 inline-flex size-8 items-center justify-center rounded-full border border-white/20 bg-black/70 text-[#D5FF40] transition-transform duration-150 ease-out group-hover:scale-105 group-hover:bg-[#D5FF40] group-hover:text-[#08090C]"
      >
        <Play className="size-3.5 fill-current translate-x-[0.5px]" />
      </span>

      {/* Bottom metadata */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 sm:p-3.5">
        <span className="inline-flex items-center rounded-md border border-[#D5FF40]/30 bg-black/75 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#D5FF40]">
          {item?.tag || 'Studio'}
        </span>
        <p className="mt-1.5 truncate text-sm font-semibold text-white">
          {item?.name || 'Studio Reel'}
        </p>
      </div>
    </button>
  );
}
