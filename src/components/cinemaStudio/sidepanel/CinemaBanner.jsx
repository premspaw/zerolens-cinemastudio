import React, { useEffect, useRef } from 'react';
import { cn } from '../../../lib/utils';

const DEFAULT_BANNER_MEDIA = '/media/cinema/orbital-observatory';

// Per-mode banner videos; swap individual paths here when custom loops are added per tab.
const MODE_BANNER_MEDIA = {
  'magi-2': '/media/cinema/storm-duel',
  'omni-multi': DEFAULT_BANNER_MEDIA,
  'seedance-2.5': '/media/cinema/market-chase',
  'transition': '/media/cinema/cliff-transition',
  'remix': '/media/cinema/serum-commercial-edit',
};

export function CinemaBanner({ modeKey = 'magi-2', children }) {
  const videoRef = useRef(null);
  const isCinema = modeKey === 'magi-2';
  const mediaPath = MODE_BANNER_MEDIA[modeKey] || DEFAULT_BANNER_MEDIA;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = true;

    const syncPlayback = () => {
      if (visible && !document.hidden && !reducedMotion.matches) {
        if (video.paused) void video.play().catch(() => {});
      } else {
        video.pause();
      }
    };

    // Cinema is pinned above the scroll area. The drawer's entrance transform
    // can report the banner as offscreen until the drawer settles.
    const observer = isCinema ? null : new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.15;
      syncPlayback();
    }, { threshold: 0.15 });

    observer?.observe(video);
    document.addEventListener('visibilitychange', syncPlayback);
    reducedMotion.addEventListener('change', syncPlayback);
    syncPlayback();

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
      reducedMotion.removeEventListener('change', syncPlayback);
      video.pause();
    };
  }, [isCinema, mediaPath]);

  return (
    <div className={cn(
      'shrink-0 relative z-40 pb-1.5 border-b border-white/[0.08] bg-neutral-950/95',
      isCinema ? 'px-2.5 pt-2.5' : 'px-2 pt-2'
    )}>
      <div className="relative isolate h-[124px] rounded-xl border border-white/[0.14] bg-[#0B0F17] shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
          <video
            key={mediaPath}
            ref={videoRef}
            src={`${mediaPath}.mp4`}
            poster={`${mediaPath}.webp`}
            autoPlay={!isCinema}
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
            className="absolute inset-0 size-full object-cover scale-[1.02]"
          />
          <div
            aria-hidden="true"
            className={cn('absolute inset-0 bg-gradient-to-t', isCinema
              ? 'from-black/90 via-black/10 to-transparent'
              : 'from-black/90 via-black/40 to-black/25')}
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />
        </div>

        {children}
      </div>
    </div>
  );
}
