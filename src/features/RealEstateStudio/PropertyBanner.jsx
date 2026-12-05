import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

const BANNER_PATH = '/media/real-estate/walkthrough-banner';

export default function PropertyBanner() {
  const videoRef = useRef(null);
  const playPreference = useRef(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;

    const syncPlayback = () => {
      const shouldPlay = playPreference.current ?? !reducedMotion.matches;
      if (inView && !document.hidden && shouldPlay) {
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      syncPlayback();
    }, { threshold: 0.25 });

    observer.observe(video);
    reducedMotion.addEventListener('change', syncPlayback);
    document.addEventListener('visibilitychange', syncPlayback);

    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener('change', syncPlayback);
      document.removeEventListener('visibilitychange', syncPlayback);
      video.pause();
    };
  }, []);

  const togglePlayback = () => {
    const video = videoRef.current;
    playPreference.current = video.paused;
    if (video.paused) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  return (
    <figure className="relative isolate aspect-[12/5] overflow-hidden rounded-xl border border-white/[0.12] bg-[#18120e]">
      <video
        ref={videoRef}
        src={`${BANNER_PATH}.mp4`}
        poster={`${BANNER_PATH}.webp`}
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="absolute inset-0 size-full object-cover"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
      <figcaption className="absolute bottom-3 left-3 text-xs font-semibold text-white">Sample Walkthrough</figcaption>
      <button
        type="button"
        onClick={togglePlayback}
        aria-label={playing ? 'Pause sample walkthrough' : 'Play sample walkthrough'}
        className="absolute bottom-2 right-2 grid size-9 place-items-center rounded-full border border-white/25 bg-black/65 text-white hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
      >
        {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="ml-0.5 size-4 fill-current" aria-hidden="true" />}
      </button>
    </figure>
  );
}
