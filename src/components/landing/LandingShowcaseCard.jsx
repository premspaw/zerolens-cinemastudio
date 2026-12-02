import React, { useEffect, useRef, useState } from 'react';
import { Play, Sparkles } from 'lucide-react';
import { landingVideoPoster } from '../../config/landingMedia';
import { observePreviewSlot } from '../../lib/previewBudget';
import { hasPreviewMediaError, syncPreviewPlayback } from '../../lib/previewPlayback';
import { usePrefersReducedMotion, useViewportInView } from '../../lib/useViewportInView';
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

  const nearView = useViewportInView(containerRef, { once: true, margin: '200px' });
  const inView = useViewportInView(containerRef, { margin: '0px' });
  const reducedMotion = usePrefersReducedMotion();

  const [pageVisible, setPageVisible] = useState(() => (typeof document !== 'undefined' ? !document.hidden : true));
  const [hasSlot, setHasSlot] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const isImageItem = item?.mediaType === 'image';
  const resolvedSrc = resolveLandingAsset(item?.src);
  const poster = isImageItem
    ? resolvedSrc
    : item?.poster || landingVideoPoster(item?.src) || landingVideoPoster(resolvedSrc);

  // Defer heavy MP4 network requests until after initial LCP/load window (or first user interaction)
  // so Slow 4G / mobile initial page load never downloads multi-MB video files before interactive paint.
  const [deferredReady, setDeferredReady] = useState(false);
  useEffect(() => {
    if (deferredReady || isImageItem) return undefined;
    const conn = typeof navigator !== 'undefined' ? navigator.connection || navigator.mozConnection || navigator.webkitConnection : null;
    const isConstrainedNetwork = Boolean(
      conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g'
    );
    let done = false;
    let timer = null;
    const activate = () => {
      if (done) return;
      done = true;
      setDeferredReady(true);
    };
    const scheduleAutoActivate = () => {
      if (done || (isConstrainedNetwork && poster)) return;
      // Wait 6.5s after window load unless user interacts earlier (keeps Slow 4G initial payload minimal)
      const delayMs = priority ? 6500 : 7500;
      timer = window.setTimeout(activate, delayMs);
    };
    if (document.readyState === 'complete') {
      scheduleAutoActivate();
    } else {
      window.addEventListener('load', scheduleAutoActivate, { once: true });
    }
    window.addEventListener('pointerdown', activate, { once: true, passive: true });
    window.addEventListener('touchstart', activate, { once: true, passive: true });
    window.addEventListener('scroll', activate, { once: true, passive: true, capture: true });
    window.addEventListener('mousemove', activate, { once: true, passive: true });
    window.addEventListener('keydown', activate, { once: true, passive: true });
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('load', scheduleAutoActivate);
      window.removeEventListener('pointerdown', activate);
      window.removeEventListener('touchstart', activate);
      window.removeEventListener('scroll', activate, true);
      window.removeEventListener('mousemove', activate);
      window.removeEventListener('keydown', activate);
    };
  }, [deferredReady, isImageItem, poster, priority]);

  const eligible =
    deferredReady &&
    !isImageItem &&
    Boolean(resolvedSrc) &&
    inView &&
    pageVisible &&
    !reducedMotion &&
    !videoFailed &&
    !previewPaused;
  const shouldPlay = eligible && (!playbackGroup || hasSlot || hovered);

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
        if (!active && !hovered) syncPreviewPlayback(videoRef.current, false);
        setHasSlot(active);
        if (active) setHasStarted(true);
      },
    });
  }, [playbackGroup, resolvedSrc, eligible, hovered]);

  useEffect(() => {
    const video = videoRef.current;
    syncPreviewPlayback(video, shouldPlay && (!playbackGroup || slotGrantedRef.current || hovered));
    return () => syncPreviewPlayback(video, false);
  }, [resolvedSrc, nearView, shouldPlay, playbackGroup, hovered]);

  // Strict lazy load: ONLY attach <video src> when granted an active playback slot (or hovered),
  // preventing 15-20 cards from downloading MP4 chunks simultaneously.
  const attachSrc =
    deferredReady &&
    nearView &&
    !videoFailed &&
    (!playbackGroup || hasSlot || hasStarted || hovered);

  return (
    <button
      ref={containerRef}
      type="button"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onPlay?.(item)}
      aria-label={`Play ${item?.name || 'studio reel'}`}
      style={{ contentVisibility: 'auto' }}
      className={cn(
        'group relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#11131A] text-left cursor-pointer',
        'transition-transform duration-200 ease-out active:scale-[0.98] hover:border-[#D5FF40]/45',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07080B]',
        aspectClass,
        className
      )}
    >
      {/* Crisp guaranteed poster / 4K creative image base layer */}
      {poster ? (
        <img
          src={poster}
          alt={item?.alt || item?.name || 'Studio creative preview'}
          width={360}
          height={560}
          loading={priority ? 'eager' : 'lazy'}
          fetchpriority={priority ? 'high' : undefined}
          decoding={priority ? 'sync' : 'async'}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#161A25] via-[#11141D] to-[#0B0D12]"
        />
      )}

      {/* Progressive video layer — fades in once playing, silently hides on codec/network error */}
      {!isImageItem && resolvedSrc && !videoFailed && (
        <video
          ref={videoRef}
          src={attachSrc ? resolvedSrc : undefined}
          muted
          loop
          playsInline
          preload={shouldPlay ? 'metadata' : 'none'}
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

      {/* Persistent touch-friendly play/preview indicator */}
      <span
        aria-hidden="true"
        className="absolute right-3 top-3 inline-flex size-8 items-center justify-center rounded-full border border-white/20 bg-black/70 text-[#D5FF40] transition-transform duration-150 ease-out group-hover:scale-105 group-hover:bg-[#D5FF40] group-hover:text-[#08090C]"
      >
        {isImageItem ? (
          <Sparkles className="size-3.5" />
        ) : (
          <Play className="size-3.5 fill-current translate-x-[0.5px]" />
        )}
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
