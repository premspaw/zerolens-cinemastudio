import React, { useEffect, useMemo, useState } from 'react';
import LandingShowcaseCard from './LandingShowcaseCard';
import { cn } from '../../lib/utils';

function getViewportTier() {
  if (typeof window === 'undefined') return 'desktop';
  if (window.innerWidth >= 1280) return 'wide';
  if (window.innerWidth >= 640) return 'desktop';
  return 'mobile';
}

export default function LiveShowcaseMarquee({
  reels = [],
  onPlay,
  previewPaused = false,
}) {
  const [tier, setTier] = useState(getViewportTier);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mqDesktop = window.matchMedia('(min-width: 640px)');
    const mqWide = window.matchMedia('(min-width: 1280px)');
    const update = () => {
      setTier(mqWide.matches ? 'wide' : mqDesktop.matches ? 'desktop' : 'mobile');
    };
    mqDesktop.addEventListener('change', update);
    mqWide.addEventListener('change', update);
    return () => {
      mqDesktop.removeEventListener('change', update);
      mqWide.removeEventListener('change', update);
    };
  }, []);

  const safeReels = useMemo(
    () => (Array.isArray(reels) ? reels.filter(Boolean).slice(0, 12) : []),
    [reels]
  );

  // Cap loop size per tier so hidden breakpoints never mount extra <video> elements or observers
  const mobileLoop = useMemo(() => {
    if (tier !== 'mobile' || safeReels.length === 0) return [];
    const base = safeReels.slice(0, 6);
    const padded = base.length >= 3 ? base : [...base, ...base];
    return [...padded, ...padded];
  }, [safeReels, tier]);

  const desktopColumns = useMemo(() => {
    if (tier === 'mobile' || safeReels.length === 0) return [[], [], []];
    const len = safeReels.length;
    const colCount = tier === 'wide' ? 3 : 2;
    const perCol = Math.min(4, Math.max(2, Math.ceil(len / colCount)));
    const sliceFrom = (startIdx) =>
      Array.from({ length: perCol }, (_, i) => safeReels[(startIdx + i) % len]);

    // Spread columns across distinct slices of the pool so adjacent columns don't repeat the same videos
    const step = len >= colCount * perCol ? perCol : Math.max(1, Math.floor(len / colCount));
    const c1 = sliceFrom(0);
    const c2 = sliceFrom(step);
    const c3 = tier === 'wide' ? sliceFrom(step * 2) : [];
    return [
      [...c1, ...c1],
      [...c2, ...c2],
      c3.length > 0 ? [...c3, ...c3] : [],
    ];
  }, [safeReels, tier]);

  if (safeReels.length === 0) return null;

  return (
    <div className="w-full">
      <style>{`
        @keyframes zl-scroll-x {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        @keyframes zl-scroll-y-up {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(0, -50%, 0); }
        }
        @keyframes zl-scroll-y-down {
          0% { transform: translate3d(0, -50%, 0); }
          100% { transform: translate3d(0, 0, 0); }
        }
        .zl-marquee-x {
          animation: zl-scroll-x 28s linear infinite;
        }
        .zl-marquee-y-up {
          animation: zl-scroll-y-up 34s linear infinite;
        }
        .zl-marquee-y-down {
          animation: zl-scroll-y-down 38s linear infinite;
        }
        .zl-marquee-y-up-slow {
          animation: zl-scroll-y-up 42s linear infinite;
        }
        .zl-marquee-host:hover .zl-marquee-track,
        .zl-marquee-host:active .zl-marquee-track,
        .zl-marquee-paused .zl-marquee-track {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .zl-marquee-track {
            animation: none !important;
          }
        }
      `}</style>

      {/* Mobile: Continuous Auto-Scrolling Horizontal Reel Strip (mounted only on mobile) */}
      {tier === 'mobile' && (
        <div
          className={cn(
            'zl-marquee-host relative -mx-4 overflow-hidden',
            previewPaused && 'zl-marquee-paused'
          )}
          style={{
            maskImage: 'linear-gradient(to right, transparent 0%, black 5%, black 95%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 5%, black 95%, transparent 100%)',
          }}
        >
          <div className="zl-marquee-track zl-marquee-x flex w-max gap-3 px-4 py-1">
            {mobileLoop.map((reel, idx) => (
              <div key={`m-${reel.id}-${idx}`} className="w-[48vw] max-w-[200px] shrink-0">
                <LandingShowcaseCard
                  item={reel}
                  onPlay={onPlay}
                  playbackGroup="landing-hero"
                  previewPaused={previewPaused}
                  priority={idx === 0}
                  aspectClass="aspect-[9/14]"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tablet & Desktop: Continuous Opposing-Direction Vertical Reel Wall (mounted only on sm+) */}
      {tier !== 'mobile' && (
        <div
          className={cn(
            'zl-marquee-host relative grid h-[440px] grid-cols-2 gap-3.5 overflow-hidden lg:h-[calc(100dvh-205px)] lg:min-h-[540px] lg:max-h-[760px] xl:grid-cols-3',
            previewPaused && 'zl-marquee-paused'
          )}
          style={{
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 9%, black 91%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 9%, black 91%, transparent 100%)',
          }}
        >
          {/* Column 1 — scrolls up */}
          <div className="overflow-hidden">
            <div className="zl-marquee-track zl-marquee-y-up flex flex-col gap-3">
              {desktopColumns[0].map((reel, idx) => (
                <LandingShowcaseCard
                  key={`c1-${reel.id}-${idx}`}
                  item={reel}
                  onPlay={onPlay}
                  playbackGroup="landing-hero"
                  previewPaused={previewPaused}
                  priority={idx === 0}
                  aspectClass="aspect-[9/14]"
                />
              ))}
            </div>
          </div>

          {/* Column 2 — scrolls down */}
          <div className="overflow-hidden">
            <div className="zl-marquee-track zl-marquee-y-down flex flex-col gap-3">
              {desktopColumns[1].map((reel, idx) => (
                <LandingShowcaseCard
                  key={`c2-${reel.id}-${idx}`}
                  item={reel}
                  onPlay={onPlay}
                  playbackGroup="landing-hero"
                  previewPaused={previewPaused}
                  aspectClass="aspect-[9/14]"
                />
              ))}
            </div>
          </div>

          {/* Column 3 (wide desktop xl+) — mounted only on xl+ */}
          {tier === 'wide' && (
            <div className="overflow-hidden">
              <div className="zl-marquee-track zl-marquee-y-up-slow flex flex-col gap-3">
                {desktopColumns[2].map((reel, idx) => (
                  <LandingShowcaseCard
                    key={`c3-${reel.id}-${idx}`}
                    item={reel}
                    onPlay={onPlay}
                    playbackGroup="landing-hero"
                    previewPaused={previewPaused}
                    aspectClass="aspect-[9/14]"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

