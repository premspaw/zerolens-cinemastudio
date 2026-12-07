import React, { useEffect, useRef } from 'react';

const BANNER_PATH = '/media/real-estate/walkthrough-banner';

export default function PropertyBanner({ children, topRightAction = null }) {
  const videoRef = useRef(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView = true;

    const syncPlayback = () => {
      if (inView && !document.hidden && !reducedMotion.matches) {
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.15;
      syncPlayback();
    }, { threshold: 0.15 });

    observer.observe(video);
    reducedMotion.addEventListener('change', syncPlayback);
    document.addEventListener('visibilitychange', syncPlayback);
    syncPlayback();

    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener('change', syncPlayback);
      document.removeEventListener('visibilitychange', syncPlayback);
      video.pause();
    };
  }, []);

  return (
    <div className="shrink-0 relative z-40 px-2.5 pt-2.5 pb-1.5 border-b border-white/[0.08] bg-neutral-950/95">
      <div className="relative isolate h-[128px] rounded-xl border border-white/[0.14] bg-[#0B0F17] shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl bg-[#0e0c0a]">
          <video
            ref={videoRef}
            src={`${BANNER_PATH}.mp4`}
            poster={`${BANNER_PATH}.webp`}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
            className="absolute inset-x-0 top-1.5 h-[calc(100%-0.375rem)] w-full object-cover object-top"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
        </div>
        {children}
        {topRightAction && (
          <div className="absolute right-2.5 top-2.5 z-40 md:hidden">
            {topRightAction}
          </div>
        )}
      </div>
    </div>
  );
}
