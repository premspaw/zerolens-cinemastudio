import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clapperboard,
  Film,
  Maximize2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LANDING_ASSETS as INITIAL_ASSETS } from '../../config/landingAssets';
import { getApiUrl } from '../../config/apiConfig';
import BrandLogo from '../common/BrandLogo';
import ViewportVideo from '../common/ViewportVideo';
import { useAppStore } from '../../store';
import { cn } from '../../lib/utils';
import LandingShowcaseCard from '../landing/LandingShowcaseCard';
import LandingVideoModal from '../landing/LandingVideoModal';
import LiveShowcaseMarquee from '../landing/LiveShowcaseMarquee';
import {
  DIFFERENTIATORS,
  HERO_HIGHLIGHTS,
  STUDIO_STATS,
  UGC_STEPS,
  normalizeMediaList,
  resolveLandingAsset,
} from '../landing/landingData';

export default function LandingPage({ onEnter, onPricing }) {
  const [assets, setAssets] = useState(INITIAL_ASSETS);
  const [playingVideo, setPlayingVideo] = useState(null);
  const [cinemaMuted, setCinemaMuted] = useState(true);
  const [showAllUgc, setShowAllUgc] = useState(false);

  const userProfile = useAppStore((state) => state.userProfile);
  const setActiveTab = useAppStore((state) => state.setActiveTab);

  // Preserve dynamic asset sync with Admin Asset Manager
  useEffect(() => {
    let active = true;
    const fetchAssets = async () => {
      try {
        const response = await fetch(getApiUrl('/api/get-landing-assets'));
        if (!response.ok) return;
        const data = await response.json();
        if (!active || !data || Object.keys(data).length === 0) return;

        setAssets((prev) => {
          const hasChanges = Object.keys(data).some((key) => {
            if (Array.isArray(data[key])) {
              if (!Array.isArray(prev[key]) || data[key].length !== prev[key].length) return true;
              return data[key].some((item, i) => item?.src !== prev[key]?.[i]?.src);
            }
            return data[key] !== prev[key];
          });
          return hasChanges ? { ...prev, ...data } : prev;
        });
      } catch {
        // Fallback silently to static INITIAL_ASSETS config
      }
    };
    fetchAssets();
    return () => {
      active = false;
    };
  }, []);

  const galleryVideos = useMemo(
    () => normalizeMediaList(assets?.gallery, 'Studio', 'gallery'),
    [assets?.gallery]
  );

  const ugcVideos = useMemo(
    () => normalizeMediaList(assets?.ugcAssets, 'UGC', 'ugc'),
    [assets?.ugcAssets]
  );

  const productVideos = useMemo(
    () => normalizeMediaList(assets?.productAssets, 'Product', 'product'),
    [assets?.productAssets]
  );

  const cinemaVideo = useMemo(() => {
    const list = normalizeMediaList(assets?.cinemaAssets, 'Cinema', 'cinema');
    return list[0] || null;
  }, [assets?.cinemaAssets]);

  const visibleUgcVideos = showAllUgc ? ugcVideos : ugcVideos.slice(0, 6);

  const handleFeatureClick = (featureId) => {
    if (featureId === 'pricing') {
      onPricing?.();
      return;
    }
    if (userProfile?.id && typeof setActiveTab === 'function') {
      setActiveTab(featureId);
      return;
    }
    onEnter?.();
  };

  return (
    <div
      data-testid="LandingPage"
      className="h-full w-full overflow-y-auto overflow-x-hidden bg-[#07080B] text-[#F5F6F8] selection:bg-[#D5FF40] selection:text-[#08090C] custom-scrollbar"
      style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
    >
      <div className="mx-auto w-full max-w-[1680px] px-4 pb-24 sm:px-6 md:px-8 md:pb-16 xl:px-12">
        {/* Minimal Mobile Brand Bar — Sidebar already shows brand on desktop (md+) */}
        <header className="flex items-center justify-between py-4 md:hidden">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={32} className="size-8 shrink-0" />
            <div className="flex flex-col">
              <span className="text-base font-extrabold uppercase leading-none text-white sm:text-lg">
                ZeroLens
              </span>
              <span className="mt-0.5 text-[11px] font-medium text-[#8E94A6]">
                Direct without a camera
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#11131A] px-3 py-1 font-mono text-[10px] font-medium uppercase text-[#C4C9D6]">
            <span className="size-1.5 rounded-full bg-[#00FF87]" aria-hidden="true" />
            AI Studio
          </span>
        </header>

        {/* 1. HERO SECTION */}
        <section className="pt-2 pb-10 sm:pt-6 sm:pb-14 md:pt-8 lg:flex lg:min-h-[calc(100dvh-132px)] lg:items-center lg:py-8">
          <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10 xl:gap-12">
            {/* Hero Left Copy */}
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/25 bg-[#121611] px-3 py-1.5">
                <Sparkles className="size-3.5 text-[#D5FF40]" />
                <span className="font-mono text-[11px] font-semibold text-[#D5FF40]">
                  One-Click AI Video &amp; Photo Studio
                </span>
              </div>

              <h1 className="mt-4 text-[2.15rem] font-extrabold leading-[1.04] text-white text-balance sm:text-5xl lg:text-[3.5rem] xl:text-[4.15rem]">
                Create Reels, Ads &amp; Shoots in{' '}
                <span className="text-[#D5FF40]">One Click</span>
              </h1>

              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#A7ADBC] text-pretty sm:mt-5 sm:text-lg">
                Auto-edit talking-head videos, generate studio product photos, produce UGC video ads, and direct cinema scenes from one browser workspace.
              </p>

              {/* Two Side-by-Side Primary Action Buttons on Mobile & Desktop */}
              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:mt-7 sm:flex sm:items-center sm:gap-3">
                <button
                  type="button"
                  onClick={onEnter}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#D5FF40] px-4 py-3 text-[13px] font-extrabold text-[#08090C] transition-transform duration-150 ease-out hover:bg-[#C4F02E] active:scale-[0.98] sm:px-7 sm:text-[15px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07080B]"
                >
                  <span className="truncate">Start Creating</span>
                  <ArrowRight className="size-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={onPricing}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/15 bg-[#11131A] px-4 py-3 text-[13px] font-semibold text-white transition-colors duration-150 hover:border-[#D5FF40]/45 hover:bg-[#171B24] active:scale-[0.98] sm:px-7 sm:text-[15px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                >
                  <span className="truncate">View Pricing</span>
                </button>
              </div>

              {/* Balanced Differentiator Highlights (Pay As You Go is one clean point among others) */}
              <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-2 text-xs font-medium text-[#C0C5D3] sm:flex sm:flex-wrap sm:gap-x-5 sm:text-[13px]">
                {HERO_HIGHLIGHTS.map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check className="size-3.5 shrink-0 text-[#00FF87]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Hero Right Live Reel Showcase (Continuous Auto-Scroll) */}
            <div className="lg:col-span-7">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase text-[#8D93A5]">
                  <span className="size-1.5 rounded-full bg-[#D5FF40]" aria-hidden="true" />
                  Live Studio Showcase
                </span>
                <span className="text-xs text-[#8D93A5]">Tap any reel</span>
              </div>

              <LiveShowcaseMarquee
                reels={galleryVideos}
                onPlay={setPlayingVideo}
                previewPaused={Boolean(playingVideo)}
              />
            </div>
          </div>
        </section>

        {/* 2. STUDIO IMPACT STATS BAR */}
        <section aria-label="Studio performance highlights" className="py-2 sm:py-4">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.08] sm:grid-cols-4">
            {STUDIO_STATS.map((stat) => (
              <div
                key={stat.label}
                className="flex flex-col items-start justify-center bg-[#0E1016] px-4 py-4 sm:px-6 sm:py-5"
              >
                <span className="text-xl font-extrabold text-[#D5FF40] tabular-nums sm:text-3xl">
                  {stat.value}
                </span>
                <span className="mt-1 font-mono text-[10px] font-medium uppercase text-[#989EB0] sm:text-[11px]">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 3. WHY ZEROLENS — CORE DIFFERENTIATORS */}
        <section className="py-10 sm:py-14">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-semibold uppercase text-[#D5FF40]">
              Built Different
            </p>
            <h2 className="mt-2 text-2xl font-bold text-white text-balance sm:text-4xl">
              Everything You Need in One Creative Flow
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#A7ADBC] text-pretty sm:text-base">
              Skip juggling five separate editing, photo, and video tools. Go from raw concept to finished assets with one-click studio workflows.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
            {DIFFERENTIATORS.map((feature) => (
              <button
                key={feature.id}
                type="button"
                onClick={() => handleFeatureClick(feature.id)}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11131A] text-left transition-colors duration-150 hover:border-[#D5FF40]/40 hover:bg-[#151822] active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
              >
                {/* Real Studio Visual Preview */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D0F15]">
                  <img
                    src={feature.imageSrc}
                    alt={feature.imageAlt}
                    loading="lazy"
                    className={cn(
                      'h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105',
                      feature.imagePosition
                    )}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#11131A] via-transparent to-black/25"
                  />
                  <span className="absolute top-3 left-3 rounded-md border border-[#D5FF40]/35 bg-black/75 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#D5FF40]">
                    {feature.tag}
                  </span>
                </div>

                {/* Card Copy */}
                <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#9FA5B5] text-pretty">
                      {feature.description}
                    </p>
                  </div>

                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#D5FF40]">
                    <span>{feature.id === 'pricing' ? 'See Options' : 'Try Now'}</span>
                    <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 4. UGC FACTORY (PRESERVED ORIGINAL SHOWCASE, MOBILE-FIRST UPGRADE) */}
        <section className="border-t border-white/[0.08] py-10 sm:py-14">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase text-[#D5FF40]">
                UGC Factory
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white text-balance sm:text-4xl">
                5 Clicks. <span className="text-[#D5FF40]">60 Seconds.</span> Full Ad.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#A7ADBC] text-pretty sm:text-base">
                Upload a character, drop your product, pick a format, and render ready-to-post creator videos automatically.
              </p>
            </div>
          </div>

          {/* 5-step horizontal scrollable pill stepper */}
          <div className="mt-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {UGC_STEPS.map((step) => (
              <div
                key={step.n}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#11131A] px-3 py-2"
              >
                <span className="font-mono text-[10px] font-bold text-[#D5FF40] tabular-nums">
                  {step.n}
                </span>
                <span className="text-xs font-semibold text-[#DCE0EA]">
                  {step.label}
                </span>
              </div>
            ))}
          </div>

          {/* UGC Video Grid */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {visibleUgcVideos.map((reel) => (
              <LandingShowcaseCard
                key={reel.id}
                item={reel}
                onPlay={setPlayingVideo}
                playbackGroup="landing-ugc"
                previewPaused={Boolean(playingVideo)}
                aspectClass="aspect-[9/16]"
              />
            ))}
          </div>

          {ugcVideos.length > 6 && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllUgc((prev) => !prev)}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-white/15 bg-[#11131A] px-5 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:border-[#D5FF40]/45 sm:text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
              >
                {showAllUgc ? 'Show Fewer UGC Ads' : `View All ${ugcVideos.length} UGC Examples`}
              </button>
            </div>
          )}
        </section>

        {/* 5. PRODUCT & PHOTO STUDIO (PRESERVED ORIGINAL SHOWCASE, MOBILE-FIRST UPGRADE) */}
        <section className="border-t border-white/[0.08] py-10 sm:py-14">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase text-[#D5FF40]">
                Product &amp; Photo Studio
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white text-balance sm:text-4xl">
                Drop a Product or Wardrobe. <span className="text-[#D5FF40]">Get a Full Shoot.</span>
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#A7ADBC] text-pretty sm:text-base">
                One product photo generates studio photography, macro details, lifestyle angles, and full video commercials in seconds.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {productVideos.map((reel) => (
              <LandingShowcaseCard
                key={reel.id}
                item={reel}
                onPlay={setPlayingVideo}
                playbackGroup="landing-product"
                previewPaused={Boolean(playingVideo)}
                aspectClass="aspect-[3/4]"
              />
            ))}
          </div>
        </section>

        {/* 6. CINEMA DIRECTOR (PRESERVED ORIGINAL WIDESCREEN SHOWCASE) */}
        <section className="border-t border-white/[0.08] py-10 sm:py-14">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase text-[#D5FF40]">
                Cinema Director
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white text-balance sm:text-4xl">
                Set the Scene. <span className="text-[#D5FF40]">Roll Camera.</span>
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#A7ADBC] text-pretty sm:text-base">
                Full cinematic previs in widescreen. Choose lens, angle, and lighting while AI frames every shot.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start rounded-xl border border-white/10 bg-[#11131A] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#C4C9D6] sm:self-auto">
              <Clapperboard className="size-3.5 text-[#D5FF40]" />
              <span>16:9 Widescreen</span>
            </span>
          </div>

          <div className="relative mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#0D0F15] aspect-video">
            {cinemaVideo?.src ? (
              <ViewportVideo
                key={cinemaVideo.src}
                src={resolveLandingAsset(cinemaVideo.src)}
                muted={cinemaMuted}
                playbackGroup="landing-cinema"
                autoPlay={!playingVideo}
                className="h-full w-full object-cover"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#11131A]">
                <Film className="size-10 text-[#D5FF40]/40" />
              </div>
            )}

            {/* Cinema controls */}
            {cinemaVideo?.src && (
              <div className="absolute right-3 bottom-3 flex items-center gap-2 sm:right-4 sm:bottom-4">
                <button
                  type="button"
                  onClick={() => setCinemaMuted((prev) => !prev)}
                  aria-label={cinemaMuted ? 'Unmute cinema preview' : 'Mute cinema preview'}
                  className={cn(
                    'inline-flex size-9 items-center justify-center rounded-xl border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                    cinemaMuted
                      ? 'border-white/20 bg-black/75 text-white hover:bg-black/90'
                      : 'border-transparent bg-[#D5FF40] text-[#08090C]'
                  )}
                >
                  {cinemaMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setPlayingVideo(cinemaVideo)}
                  aria-label="Open cinema preview fullscreen"
                  className="inline-flex size-9 items-center justify-center rounded-xl border border-white/20 bg-black/75 text-white transition-colors duration-150 hover:border-[#D5FF40]/50 hover:text-[#D5FF40] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                >
                  <Maximize2 className="size-4" />
                </button>
              </div>
            )}
          </div>
        </section>

        {/* 7. GENERATED IN STUDIO (OUTPUT GALLERY) */}
        <section className="border-t border-white/[0.08] py-10 sm:py-14">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-semibold uppercase text-[#D5FF40]">
                Output Gallery
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white text-balance sm:text-4xl">
                Generated in Studio
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#A7ADBC] text-pretty">
              Every frame below was produced inside the ZeroLens pipeline. No crew, no physical set.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
            {galleryVideos.map((reel) => (
              <LandingShowcaseCard
                key={reel.id}
                item={reel}
                onPlay={setPlayingVideo}
                playbackGroup="landing-gallery"
                previewPaused={Boolean(playingVideo)}
                aspectClass="aspect-[3/4]"
              />
            ))}
          </div>
        </section>

        {/* 8. CLOSING BRAND STATEMENT */}
        <section className="border-t border-white/[0.08] py-12 text-center sm:py-16">
          <p className="font-mono text-xs font-semibold uppercase text-[#D5FF40]">
            ZeroLens Studio
          </p>
          <h2 className="mx-auto mt-3 max-w-3xl text-3xl font-extrabold leading-tight text-white text-balance sm:text-5xl">
            Zero Crew. Zero Studio.{' '}
            <span className="text-[#D5FF40]">Infinite Creativity.</span>
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#A7ADBC] text-pretty sm:text-base">
            Start creating videos, product shoots, auto-edited reels, and visuals in minutes.
          </p>
          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={onEnter}
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#D5FF40] px-8 py-3.5 text-sm font-extrabold text-[#08090C] transition-transform duration-150 ease-out hover:bg-[#C4F02E] active:scale-[0.98] sm:text-[15px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07080B]"
            >
              <span>Open the Studio</span>
              <ArrowRight className="size-4" />
            </button>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="border-t border-white/[0.08] pt-8 pb-4">
          <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <BrandLogo size={26} className="size-[26px] shrink-0" />
              <div>
                <p className="text-sm font-extrabold uppercase text-white">ZeroLens</p>
                <p className="text-xs text-[#8D93A5]">A Synthcore Product</p>
              </div>
            </div>

            <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#A7ADBC]">
              <button
                type="button"
                onClick={onPricing}
                className="transition-colors duration-150 hover:text-[#D5FF40] cursor-pointer"
              >
                Pricing
              </button>
              <a href="/privacy.html" className="transition-colors duration-150 hover:text-[#D5FF40]">
                Privacy
              </a>
              <a href="/terms.html" className="transition-colors duration-150 hover:text-[#D5FF40]">
                Terms
              </a>
              <a href="/support.html" className="transition-colors duration-150 hover:text-[#D5FF40]">
                Support
              </a>
            </nav>
          </div>

          <p className="mt-6 text-[11px] text-[#6D7385]">
            © 2026 ZeroLens. All rights reserved.
          </p>
        </footer>
      </div>

      {/* Video Lightbox Modal */}
      <LandingVideoModal
        video={playingVideo}
        onClose={() => setPlayingVideo(null)}
        onEnter={onEnter}
      />
    </div>
  );
}
