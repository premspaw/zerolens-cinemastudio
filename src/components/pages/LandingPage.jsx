import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clapperboard,
  Film,
  Maximize2,
  RectangleHorizontal,
  RectangleVertical,
  SlidersHorizontal,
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
import ZeroLensFocusDial from '../landing/ZeroLensFocusDial';
import LandingUgcQuickBar from '../landing/LandingUgcQuickBar';
import LandingInlineUgcModal from '../landing/LandingInlineUgcModal';
import { hasFreeVideoAvailable } from '../../utils/freeTierTracker';
import {
  DIFFERENTIATORS,
  HERO_HIGHLIGHTS,
  LENS_CATEGORIES,
  STUDIO_STATS,
  UGC_STEPS,
  normalizeMediaList,
  resolveLandingAsset,
} from '../landing/landingData';

export default function LandingPage({
  onEnter,
  onPricing,
  onQuickUgc,
  onOpenUgcStudio,
  isSignedIn,
  isAdmin = false,
}) {
  const [assets, setAssets] = useState(INITIAL_ASSETS);
  const [playingVideo, setPlayingVideo] = useState(null);
  const [cinemaMuted, setCinemaMuted] = useState(true);
  const [showAllUgc, setShowAllUgc] = useState(false);
  const [activeLensIdx, setActiveLensIdx] = useState(0);
  const [lensUserInteracted, setLensUserInteracted] = useState(false);
  const [scrollUpOpenTick, setScrollUpOpenTick] = useState(0);
  const [scrollDownCloseTick, setScrollDownCloseTick] = useState(0);
  const [inlineUgcDraft, setInlineUgcDraft] = useState(null);
  const [restoredDraft, setRestoredDraft] = useState(null);
  const [freeTierTick, setFreeTierTick] = useState(0);
  const scrollContainerRef = React.useRef(null);
  const lastScrollTopRef = React.useRef(0);
  const scrollAccumRef = React.useRef(0);

  const userProfile = useAppStore((state) => state.userProfile);
  const setActiveTab = useAppStore((state) => state.setActiveTab);
  const pendingLandingUgcDraft = useAppStore((state) => state.pendingLandingUgcDraft);
  const clearPendingLandingUgcDraft = useAppStore((state) => state.clearPendingLandingUgcDraft);

  const effectiveIsAdmin = Boolean(
    isAdmin ||
      userProfile?.role === 'admin' ||
      userProfile?.email === 'premspaw@gmail.com'
  );

  const effectiveIsSignedIn =
    typeof isSignedIn === 'boolean'
      ? isSignedIn
      : Boolean(userProfile?.id && userProfile.id !== 'local_admin');

  // Re-evaluate free trial badge whenever free tier state changes
  useEffect(() => {
    const onFreeTierUpdated = () => setFreeTierTick((t) => t + 1);
    window.addEventListener('zerolens_freetier_updated', onFreeTierUpdated);
    return () => window.removeEventListener('zerolens_freetier_updated', onFreeTierUpdated);
  }, []);

  // Automatically pick up a saved draft after sign-in and run the 10s UGC flow right on the dashboard
  useEffect(() => {
    if (!effectiveIsSignedIn || !pendingLandingUgcDraft) return;
    const draftToRun = pendingLandingUgcDraft;
    clearPendingLandingUgcDraft?.();
    setRestoredDraft(draftToRun);
    setInlineUgcDraft({ ...draftToRun, durationSec: 10, inlineDashboard: true });
  }, [effectiveIsSignedIn, pendingLandingUgcDraft, clearPendingLandingUgcDraft]);

  const freeTrialAvailable = useMemo(
    () => hasFreeVideoAvailable(userProfile?.id, userProfile),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userProfile, freeTierTick]
  );

  // Keep 12mm "All Mix" locked as the default landing lens until the visitor turns the dial manually.
  // (No auto-rotation away into single-category lenses that may have fewer videos.)

  // Preserve dynamic asset sync with Admin Asset Manager (instant updates on mobile & desktop)
  useEffect(() => {
    let active = true;
    const fetchAssets = async () => {
      try {
        const response = await fetch(getApiUrl(`/api/get-landing-assets?t=${Date.now()}`), {
          cache: 'no-store',
        });
        if (!response.ok) return;
        const data = await response.json();
        if (!active || !data || Object.keys(data).length === 0) return;

        setAssets((prev) => ({ ...prev, ...data }));
      } catch {
        // Fallback silently to static INITIAL_ASSETS config
      }
    };
    fetchAssets();
    const onAssetsUpdated = () => fetchAssets();
    window.addEventListener('zerolens_landing_assets_updated', onAssetsUpdated);
    return () => {
      active = false;
      window.removeEventListener('zerolens_landing_assets_updated', onAssetsUpdated);
    };
  }, []);

  const galleryVideos = useMemo(
    () => normalizeMediaList(assets?.gallery, 'Studio', 'gallery'),
    [assets?.gallery]
  );

  const ugcVideos = useMemo(
    () => normalizeMediaList(assets?.ugcAssets, 'My Ad', 'ugc'),
    [assets?.ugcAssets]
  );

  const productVideos = useMemo(() => {
    const merged = [...(assets?.creativeAssets || []), ...(assets?.productAssets || [])];
    const seen = new Set();
    return normalizeMediaList(
      merged.filter((it) => {
        if (!it?.src || seen.has(it.src)) return false;
        seen.add(it.src);
        return true;
      }),
      'Creative',
      'product'
    );
  }, [assets?.creativeAssets, assets?.productAssets]);

  const cinemaVideo = useMemo(() => {
    const list = normalizeMediaList(
      assets?.cinemaAssets?.length ? assets.cinemaAssets : assets?.microDramaAssets,
      'Cinema',
      'cinema'
    );
    return list.find((item) => item.mediaType !== 'image') || list[0] || null;
  }, [assets?.cinemaAssets, assets?.microDramaAssets]);

  const activeLens = LENS_CATEGORIES[activeLensIdx] || LENS_CATEGORIES[0];

  // Strictly distinct per-category showcase pools, plus default 12mm "All Mix"
  // which round-robin interleaves every uploaded video across all lens categories.
  const heroLensReels = useMemo(() => {
    const dedupe = (list) => {
      const seen = new Set();
      return list.filter((item) => {
        if (!item?.src || seen.has(item.src)) return false;
        seen.add(item.src);
        return true;
      });
    };

    if (activeLens.isAllMix) {
      const pinnedMix = normalizeMediaList(
        assets?.[activeLens.assetKey],
        activeLens.defaultTag || 'All Mix',
        'all-mix'
      );

      // Build one normalized pool per category, then interleave round-robin (1 from each category per pass)
      const categoryPools = LENS_CATEGORIES.filter((cat) => !cat.isAllMix)
        .map((cat) =>
          normalizeMediaList(
            assets?.[cat.assetKey],
            cat.defaultTag || cat.label,
            `mix-${cat.id}`
          )
        )
        .filter((pool) => pool.length > 0);

      const interleaved = [];
      const maxLen = categoryPools.reduce((m, p) => Math.max(m, p.length), 0);
      for (let round = 0; round < maxLen; round += 1) {
        for (const pool of categoryPools) {
          if (pool[round]) interleaved.push(pool[round]);
        }
      }

      return dedupe([...pinnedMix, ...interleaved, ...galleryVideos]);
    }

    const rawCategoryItems = Array.isArray(assets?.[activeLens.assetKey])
      ? assets[activeLens.assetKey]
      : [];
    const dedicated = normalizeMediaList(
      rawCategoryItems,
      activeLens.defaultTag || activeLens.label,
      activeLens.id
    );

    if (dedicated.length > 0) {
      return dedupe(dedicated);
    }

    // Only if a category has zero items configured yet, use its legacy fallback pool
    const fallbackKey = activeLens.legacyFallbackKey;
    const fallbackItems = fallbackKey && Array.isArray(assets?.[fallbackKey]) ? assets[fallbackKey] : [];
    const fallbackNormalized = normalizeMediaList(
      fallbackItems,
      activeLens.defaultTag || activeLens.label,
      `${activeLens.id}-fallback`
    );
    return dedupe(fallbackNormalized.length > 0 ? fallbackNormalized : galleryVideos);
  }, [activeLens, assets, galleryVideos]);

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
      ref={scrollContainerRef}
      onScroll={(e) => {
        const top = e.currentTarget.scrollTop;
        const stepDelta = top - lastScrollTopRef.current;
        lastScrollTopRef.current = top;

        // At the very top of Hero, collapse back to the small Free tag toast pill
        if (top < 60 && stepDelta < 0) {
          scrollAccumRef.current = 0;
          setScrollDownCloseTick((prev) => prev + 1);
          return;
        }

        // Reset accumulator immediately when scroll direction reverses
        if (
          (stepDelta > 0 && scrollAccumRef.current < 0) ||
          (stepDelta < 0 && scrollAccumRef.current > 0)
        ) {
          scrollAccumRef.current = 0;
        }
        scrollAccumRef.current += stepDelta;

        if (scrollAccumRef.current > 14) {
          // Scrolling down -> collapse chat box back to small Free tag toast pill
          setScrollDownCloseTick((prev) => prev + 1);
          scrollAccumRef.current = 0;
        } else if (scrollAccumRef.current < -14 && top >= 120) {
          // Scrolling up -> open full chat box automatically
          setScrollUpOpenTick((prev) => prev + 1);
          scrollAccumRef.current = 0;
        }
      }}
      data-testid="LandingPage"
      className="h-full w-full overflow-y-auto overflow-x-hidden bg-[#07080B] text-[#F5F6F8] selection:bg-[#D5FF40] selection:text-[#08090C] custom-scrollbar"
      style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
    >
      <div className="mx-auto w-full max-w-[1680px] px-4 pb-28 sm:px-6 md:px-8 md:pb-24 xl:px-12">
        <style>{`
          @keyframes zl-highlights-scroll {
            0% { transform: translate3d(0, 0, 0); }
            100% { transform: translate3d(-50%, 0, 0); }
          }
          .zl-highlights-track {
            animation: zl-highlights-scroll 24s linear infinite;
          }
          .zl-stats-track {
            animation: zl-highlights-scroll 30s linear infinite;
          }
          .zl-highlights-host:hover .zl-highlights-track,
          .zl-highlights-host:active .zl-highlights-track,
          .zl-stats-host:hover .zl-stats-track,
          .zl-stats-host:active .zl-stats-track {
            animation-play-state: paused;
          }
          @media (prefers-reduced-motion: reduce) {
            .zl-highlights-track,
            .zl-stats-track {
              animation: none !important;
            }
          }
        `}</style>
        {/* Minimal Mobile Brand Bar — Sidebar already shows brand on desktop (md+) */}
        <header className="flex items-center justify-between py-2.5 md:hidden">
          <div className="flex items-center gap-2">
            <BrandLogo size={28} className="size-7 shrink-0" />
            <div className="flex flex-col">
              <span className="text-[15px] font-extrabold uppercase leading-none text-white sm:text-lg">
                ZeroLens
              </span>
              <span className="mt-0.5 text-[10px] font-medium text-[#8E94A6]">
                Direct without a camera
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#11131A] px-2.5 py-1 font-mono text-[9.5px] font-medium uppercase text-[#C4C9D6]">
            <span className="size-1.5 rounded-full bg-[#00FF87]" aria-hidden="true" />
            AI Studio
          </span>
        </header>

        {/* 1. HERO SECTION */}
        <section aria-labelledby="hero-heading" className="relative pt-1 pb-6 sm:pt-3 sm:pb-14 md:pt-4 lg:flex lg:min-h-[calc(100dvh-116px)] lg:items-center lg:py-5">
          {/* Restrained luxury optical studio backdrop vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/4 h-[380px] w-[520px] rounded-full opacity-40 blur-[120px]"
            style={{
              background:
                'radial-gradient(circle, rgba(213,255,64,0.12) 0%, rgba(56,189,248,0.05) 45%, transparent 72%)',
            }}
          />

          <div className="relative z-10 grid w-full grid-cols-1 items-center gap-5 sm:gap-8 lg:grid-cols-[minmax(0,4.55fr)_minmax(0,7.45fr)] lg:gap-4 xl:gap-5">
            {/* Hero Left Copy — Pulled higher with steady, architectural luxury typography */}
            <div className="min-w-0 lg:-mt-4">
              {/* Sleek Architectural Studio Eyebrow */}
              <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.11] bg-gradient-to-r from-[#141720] via-[#11151C] to-[#121611] px-3 py-1 sm:gap-2.5 sm:px-3.5 sm:py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                <span className="relative flex size-1.5 sm:size-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#D5FF40] opacity-55" />
                  <span className="relative inline-flex size-1.5 sm:size-2 rounded-full bg-[#D5FF40]" />
                </span>
                <span
                  className="font-mono text-[9.5px] sm:text-[10.5px] font-medium uppercase tracking-[0.16em] sm:tracking-[0.18em] text-[#E6EAF2]"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  AI Film, Reel &amp; Photo Studio
                </span>
              </div>

              {/* Commanding Luxury Display Headline (Outfit geometric + refined Playfair italic accent) */}
              <h1
                id="hero-heading"
                className="mt-3 text-[1.95rem] font-bold leading-[1.06] tracking-[-0.035em] text-white text-balance sm:mt-4 sm:text-[3.15rem] sm:leading-[1.03] lg:text-[3.35rem] xl:text-[3.95rem]"
                style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
              >
                <span className="bg-gradient-to-b from-white via-white to-[#C6CBD8] bg-clip-text text-transparent">
                  Direct Reels, Ads &amp; Cinema in
                </span>{' '}
                <span
                  className="inline-block italic font-semibold text-[#D5FF40] tracking-[-0.015em]"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  One Click.
                </span>
              </h1>

              <p className="mt-2.5 max-w-[33rem] text-[13.5px] leading-[1.55] text-[#9EA5B7] text-pretty sm:mt-4 sm:text-[16.5px] sm:leading-[1.65]">
                Just talk and AI edits your reels, builds viral UGC ads, trending carousels, AI avatars, and cinematic movies in one click. Realistic visuals with zero tech skills needed.
              </p>

              {/* Primary & Secondary Action Buttons */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-7 sm:flex sm:items-center sm:gap-3.5">
                <button
                  type="button"
                  onClick={onEnter}
                  className="group inline-flex min-h-[44px] sm:min-h-[50px] items-center justify-center gap-1.5 sm:gap-2 rounded-xl bg-gradient-to-b from-[#E2FF6A] to-[#C8F135] px-4 py-2.5 text-[13px] font-bold tracking-[-0.01em] text-[#08090C] shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_10px_28px_rgba(213,255,64,0.24)] transition-all duration-200 ease-out hover:brightness-105 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_14px_34px_rgba(213,255,64,0.34)] active:scale-[0.98] sm:px-7 sm:py-3 sm:text-[15px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07080B]"
                  style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                >
                  <span className="truncate">Start Creating</span>
                  <ArrowRight className="size-3.5 sm:size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>

                <button
                  type="button"
                  onClick={onPricing}
                  className="inline-flex min-h-[44px] sm:min-h-[50px] items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.03] px-4 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-white/90 backdrop-blur-md transition-all duration-200 hover:border-white/30 hover:bg-white/[0.07] hover:text-white active:scale-[0.98] sm:px-7 sm:py-3 sm:text-[15px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                  style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                >
                  <span className="truncate">View Pricing</span>
                </button>
              </div>

              {/* MOBILE (< sm): Sleek Continuous Running Ticker Banner (borderless, no button pills) */}
              <div
                className="zl-highlights-host relative -mx-4 mt-4 overflow-hidden border-y border-white/[0.08] bg-[#0C0E14]/90 py-2 sm:hidden"
                style={{
                  maskImage: 'linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)',
                }}
              >
                <div className="zl-highlights-track flex w-max items-center">
                  {[...HERO_HIGHLIGHTS, ...HERO_HIGHLIGHTS].map((item, idx) => (
                    <div
                      key={`${item}-${idx}`}
                      className="inline-flex shrink-0 items-center text-[11.5px] font-medium tracking-[0.01em] text-[#D8DDE9]"
                    >
                      <Check className="mr-1.5 size-3.5 shrink-0 text-[#D5FF40]" strokeWidth={2.75} />
                      <span className="whitespace-nowrap">{item}</span>
                      <span
                        aria-hidden="true"
                        className="mx-4 size-1 shrink-0 rounded-full bg-[#D5FF40]/45"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* TABLET & DESKTOP (sm+): Architectural 6-Item Capability Grid */}
              <div className="mt-7 hidden border-t border-white/[0.08] pt-5 sm:block">
                <ul className="grid grid-cols-2 gap-x-5 gap-y-3 text-[13.5px] font-medium text-[#D6DBE8]">
                  {HERO_HIGHLIGHTS.map((item) => (
                    <li key={item} className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-[#D5FF40]/35 bg-[#D5FF40]/[0.11] text-[#D5FF40] shadow-[0_0_12px_rgba(213,255,64,0.16)]"
                      >
                        <Check className="size-3" strokeWidth={2.75} />
                      </span>
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Hero Right Stage: ZeroLens Optical Focus Dial + Live Opposing-Scroll Reel Wall */}
            <div className="min-w-0 lg:-ml-2 xl:-ml-4">
              {/* Viewfinder Live Optical HUD Bar */}
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="size-1.5 shrink-0 rounded-full bg-[#D5FF40] shadow-[0_0_8px_#D5FF40]" aria-hidden="true" />
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={activeLens.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      transition={{ duration: 0.2 }}
                      className="truncate font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8CEDE] tabular-nums"
                    >
                      <span className="text-[#D5FF40]">{activeLens.focal}</span>
                      <span className="mx-1.5 text-white/30">·</span>
                      <span>{activeLens.label}</span>
                    </motion.span>
                  </AnimatePresence>
                </div>

                <div className="flex items-center gap-1.5">
                  {effectiveIsAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          sessionStorage.setItem('zl_admin_lens_category', activeLens.id);
                        } catch {
                          // ignore
                        }
                        setActiveTab('admin');
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D5FF40]/45 bg-[#D5FF40]/12 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D5FF40] transition hover:bg-[#D5FF40]/22 cursor-pointer"
                    >
                      <SlidersHorizontal className="size-3" />
                      <span>Manage Lens</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleFeatureClick(activeLens.featureId)}
                    className="hidden sm:inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-white/70 transition hover:border-[#D5FF40]/45 hover:text-[#D5FF40] cursor-pointer"
                  >
                    <span>{activeLens.isAllMix ? 'Open Studio' : `Open ${activeLens.label.split(' ')[0]}`}</span>
                    <ArrowUpRight className="size-3" />
                  </button>
                </div>
              </div>

              {/* Frameless Optical Lens Rail Merged Directly Into the Live Vertical Showcase Wall */}
              <div className="relative flex flex-col lg:flex-row lg:items-stretch">
                <ZeroLensFocusDial
                  categories={LENS_CATEGORIES}
                  activeIndex={activeLensIdx}
                  onChangeIndex={setActiveLensIdx}
                  onOpenFeature={handleFeatureClick}
                  onInteract={() => setLensUserInteracted(true)}
                />

                <div className="min-w-0 flex-1 lg:-ml-4">
                  <LiveShowcaseMarquee
                    key={activeLens.id}
                    reels={heroLensReels}
                    onPlay={setPlayingVideo}
                    previewPaused={Boolean(playingVideo)}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. STUDIO IMPACT STATS BAR — Compact Continuous Running Ticker */}
        <section aria-label="Studio performance highlights" className="py-1 sm:py-2">
          <div
            className="zl-stats-host relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0D13]/90 py-2 sm:rounded-2xl sm:py-2.5"
            style={{
              maskImage: 'linear-gradient(to right, transparent 0%, black 4%, black 96%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 4%, black 96%, transparent 100%)',
            }}
          >
            <div className="zl-stats-track flex w-max items-center">
              {[...STUDIO_STATS, ...STUDIO_STATS].map((stat, idx) => (
                <div
                  key={`${stat.label}-${idx}`}
                  className="flex shrink-0 items-center gap-3 border-r border-white/[0.08] px-4 py-0.5 sm:gap-3.5 sm:px-7"
                >
                  {stat.icon === 'platforms' ? (
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center gap-1.5 text-[#D5FF40]"
                    >
                      <RectangleVertical className="size-4 sm:size-5" strokeWidth={2.2} />
                      <RectangleHorizontal className="size-4 sm:size-5" strokeWidth={2.2} />
                    </span>
                  ) : (
                    <span
                      className="text-base font-extrabold leading-none tracking-tight text-[#D5FF40] tabular-nums sm:text-xl"
                      style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                    >
                      {stat.value}
                    </span>
                  )}
                  <div className="flex flex-col leading-tight">
                    <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/90 sm:text-[10.5px]">
                      {stat.label}
                    </span>
                    <span className="mt-0.5 text-[9.5px] font-medium text-[#8C93A6] sm:text-[10px]">
                      {stat.detail}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. WHY ZEROLENS — CORE DIFFERENTIATORS (Compact 2-Col Mobile Studio Grid -> 3-Col Desktop) */}
        <section aria-labelledby="features-heading" className="py-7 sm:py-14">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
              Built Different
            </p>
            <h2
              id="features-heading"
              className="mt-1.5 text-[1.35rem] font-bold leading-tight tracking-[-0.025em] text-white text-balance sm:mt-2 sm:text-4xl"
              style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
            >
              Everything You Need in One Creative Flow
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#A7ADBC] text-pretty sm:mt-2.5 sm:text-base">
              Skip juggling five separate editing, photo, and video tools. Go from raw concept to finished assets with one-click studio workflows.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-7 sm:gap-3.5 lg:grid-cols-3 lg:gap-4">
            {DIFFERENTIATORS.map((feature) => (
              <button
                key={feature.id}
                type="button"
                onClick={() => handleFeatureClick(feature.id)}
                className="group flex flex-col overflow-hidden rounded-xl sm:rounded-2xl border border-white/[0.08] bg-[#11131A] text-left transition-colors duration-150 hover:border-[#D5FF40]/40 hover:bg-[#151822] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
              >
                {/* Real Studio Visual Preview */}
                <div className="relative aspect-[16/11] sm:aspect-[16/10] w-full overflow-hidden bg-[#0D0F15]">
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
                  <span className="absolute top-2 left-2 sm:top-3 sm:left-3 rounded-md border border-[#D5FF40]/35 bg-black/75 px-1.5 py-0.5 sm:px-2.5 font-mono text-[8.5px] sm:text-[10px] font-semibold uppercase text-[#D5FF40]">
                    {feature.tag}
                  </span>
                </div>

                {/* Compact Mobile Studio Card Copy */}
                <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-5">
                  <div>
                    <h3
                      className="text-[12.5px] font-bold leading-snug text-white sm:text-base"
                      style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                    >
                      {feature.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#9FA5B5] text-pretty sm:mt-1.5 sm:line-clamp-none sm:text-sm sm:leading-relaxed">
                      {feature.description}
                    </p>
                  </div>

                  <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5FF40] sm:mt-4 sm:gap-1.5 sm:text-xs">
                    <span>{feature.id === 'pricing' ? 'See Options' : 'Try Now'}</span>
                    <ArrowRight className="size-3 sm:size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 4. UGC FACTORY (PRESERVED ORIGINAL SHOWCASE, MOBILE-STUDIO PROPORTIONS) */}
        <section aria-labelledby="ugc-heading" className="border-t border-white/[0.08] py-7 sm:py-14">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[10px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
                UGC Factory
              </p>
              <h2
                id="ugc-heading"
                className="mt-1.5 text-[1.35rem] font-bold leading-tight tracking-[-0.025em] text-white text-balance sm:mt-2 sm:text-4xl"
                style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
              >
                5 Clicks. <span className="text-[#D5FF40]">60 Seconds.</span> Full Ad.
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A7ADBC] text-pretty sm:mt-2 sm:text-base">
                Upload a character, drop your product, pick a format, and render ready-to-post creator videos automatically.
              </p>
            </div>
          </div>

          {/* 5-step horizontal scrollable pill stepper */}
          <div className="mt-3.5 sm:mt-5 flex gap-1.5 sm:gap-2 overflow-x-auto pb-1 no-scrollbar">
            {UGC_STEPS.map((step) => (
              <div
                key={step.n}
                className="inline-flex shrink-0 items-center gap-1.5 sm:gap-2 rounded-lg sm:rounded-xl border border-white/[0.08] bg-[#11131A] px-2.5 py-1.5 sm:px-3 sm:py-2"
              >
                <span className="font-mono text-[9.5px] sm:text-[10px] font-bold text-[#D5FF40] tabular-nums">
                  {step.n}
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-[#DCE0EA]">
                  {step.label}
                </span>
              </div>
            ))}
          </div>

          {/* UGC Video Grid */}
          <div className="mt-4 sm:mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6">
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
            <div className="mt-4 sm:mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllUgc((prev) => !prev)}
                className="inline-flex min-h-[38px] sm:min-h-[42px] items-center justify-center rounded-xl border border-white/15 bg-[#11131A] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:border-[#D5FF40]/45 sm:px-5 sm:text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
              >
                {showAllUgc ? 'Show Fewer UGC Ads' : `View All ${ugcVideos.length} UGC Examples`}
              </button>
            </div>
          )}
        </section>

        {/* 5. PRODUCT & PHOTO STUDIO (MOBILE-STUDIO PROPORTIONS) */}
        <section aria-labelledby="product-heading" className="border-t border-white/[0.08] py-7 sm:py-14">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[10px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
                Product &amp; Photo Studio
              </p>
              <h2
                id="product-heading"
                className="mt-1.5 text-[1.35rem] font-bold leading-tight tracking-[-0.025em] text-white text-balance sm:mt-2 sm:text-4xl"
                style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
              >
                Drop a Product or Wardrobe. <span className="text-[#D5FF40]">Get a Full Shoot.</span>
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A7ADBC] text-pretty sm:mt-2 sm:text-base">
                One product photo generates studio photography, macro details, lifestyle angles, and full video commercials in seconds.
              </p>
            </div>
          </div>

          <div className="mt-4 sm:mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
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

        {/* 6. CINEMA DIRECTOR (MOBILE-STUDIO PROPORTIONS) */}
        <section aria-labelledby="cinema-heading" className="border-t border-white/[0.08] py-7 sm:py-14">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[10px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
                Cinema Director
              </p>
              <h2
                id="cinema-heading"
                className="mt-1.5 text-[1.35rem] font-bold leading-tight tracking-[-0.025em] text-white text-balance sm:mt-2 sm:text-4xl"
                style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
              >
                Set the Scene. <span className="text-[#D5FF40]">Roll Camera.</span>
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A7ADBC] text-pretty sm:mt-2 sm:text-base">
                Full cinematic previs in widescreen. Choose lens, angle, and lighting while AI frames every shot.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start rounded-lg sm:rounded-xl border border-white/10 bg-[#11131A] px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[10px] sm:text-[11px] font-semibold text-[#C4C9D6] sm:self-auto">
              <Clapperboard className="size-3 sm:size-3.5 text-[#D5FF40]" />
              <span>16:9 Widescreen</span>
            </span>
          </div>

          <div className="relative mt-4 sm:mt-6 overflow-hidden rounded-xl sm:rounded-2xl border border-white/10 bg-[#0D0F15] aspect-video">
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
        <section aria-labelledby="gallery-heading" className="border-t border-white/[0.08] py-7 sm:py-14">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between sm:gap-2">
            <div className="max-w-xl">
              <p className="font-mono text-[10px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
                Output Gallery
              </p>
              <h2
                id="gallery-heading"
                className="mt-1.5 text-[1.35rem] font-bold leading-tight tracking-[-0.025em] text-white text-balance sm:mt-2 sm:text-4xl"
                style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
              >
                Generated in Studio
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[#A7ADBC] text-pretty sm:text-sm">
              Every frame below was produced inside the ZeroLens pipeline. No crew, no physical set.
            </p>
          </div>

          <div className="mt-4 sm:mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 lg:gap-4">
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
        <section aria-labelledby="closing-heading" className="border-t border-white/[0.08] py-9 text-center sm:py-16">
          <p className="font-mono text-[10px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
            ZeroLens Studio
          </p>
          <h2
            id="closing-heading"
            className="mx-auto mt-2.5 max-w-3xl text-[1.6rem] font-extrabold leading-tight tracking-[-0.025em] text-white text-balance sm:mt-3 sm:text-5xl"
            style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
          >
            Zero Crew. Zero Studio.{' '}
            <span className="text-[#D5FF40]">Infinite Creativity.</span>
          </h2>
          <p className="mx-auto mt-2.5 max-w-lg text-xs leading-relaxed text-[#A7ADBC] text-pretty sm:mt-3 sm:text-base">
            Start creating videos, product shoots, auto-edited reels, and visuals in minutes.
          </p>
          <div className="mt-5 sm:mt-7 flex justify-center">
            <button
              type="button"
              onClick={onEnter}
              className="inline-flex min-h-[46px] sm:min-h-[50px] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#E2FF6A] to-[#C8F135] px-7 py-3 text-[13.5px] font-bold text-[#08090C] shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_10px_28px_rgba(213,255,64,0.22)] transition-transform duration-150 ease-out hover:brightness-105 active:scale-[0.98] sm:px-8 sm:py-3.5 sm:text-[15px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07080B]"
              style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
            >
              <span>Open the Studio</span>
              <ArrowRight className="size-4" />
            </button>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="relative border-t border-white/[0.08] pt-9 pb-6 sm:pt-12 sm:pb-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[#D5FF40]/35 to-transparent"
          />

          <div className="grid grid-cols-1 gap-8 sm:grid-cols-12 sm:gap-8">
            {/* Brand Column */}
            <div className="sm:col-span-5 lg:col-span-6">
              <div className="flex items-center gap-2.5">
                <BrandLogo size={30} className="size-[30px] shrink-0" />
                <div>
                  <p
                    className="text-base font-extrabold uppercase tracking-tight text-white leading-none"
                    style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                  >
                    ZeroLens
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8D93A5]">
                    Direct without a camera
                  </p>
                </div>
              </div>

              <p className="mt-3.5 max-w-sm text-xs leading-relaxed text-[#989EB0] text-pretty sm:text-[13px]">
                All-in-one AI creative studio for viral reels, UGC video ads, trending carousels, AI avatars, and cinematic films.
              </p>

              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-[#0E1117] px-3 py-1">
                <span className="size-1.5 rounded-full bg-[#00FF87]" aria-hidden="true" />
                <span className="font-mono text-[10px] font-medium text-[#C8CEDE]">
                  Pay As You Go · No Lock-In
                </span>
              </div>
            </div>

            {/* Navigation Columns */}
            <div className="grid grid-cols-2 gap-6 sm:col-span-7 lg:col-span-6">
              <nav aria-label="Studio workflows">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
                  Studios
                </p>
                <ul className="mt-3 space-y-2 text-xs font-medium text-[#A7ADBC] sm:text-[13px]">
                  {[
                    { id: 'edits', label: 'AI Reel Editor' },
                    { id: 'ugc', label: 'UGC Video Ads' },
                    { id: 'cinematic-studio', label: 'Cinema Studio' },
                    { id: 'marketing', label: 'Marketing & Carousels' },
                    { id: 'image', label: '4K Image Studio' },
                  ].map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleFeatureClick(item.id)}
                        className="transition-colors duration-150 hover:text-white cursor-pointer"
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>

              <nav aria-label="Company and legal">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
                  Company
                </p>
                <ul className="mt-3 space-y-2 text-xs font-medium text-[#A7ADBC] sm:text-[13px]">
                  <li>
                    <button
                      type="button"
                      onClick={onPricing}
                      className="transition-colors duration-150 hover:text-white cursor-pointer"
                    >
                      Pricing
                    </button>
                  </li>
                  <li>
                    <a href="/blog" className="transition-colors duration-150 hover:text-white">
                      Blog
                    </a>
                  </li>
                  <li>
                    <a
                      href="/blog/zerolens-vs-higgsfield-ai-pricing-comparison"
                      className="transition-colors duration-150 hover:text-white"
                    >
                      ZeroLens vs Higgsfield
                    </a>
                  </li>
                  <li>
                    <a href="/privacy.html" className="transition-colors duration-150 hover:text-white">
                      Privacy Policy
                    </a>
                  </li>
                  <li>
                    <a href="/terms.html" className="transition-colors duration-150 hover:text-white">
                      Terms of Service
                    </a>
                  </li>
                  <li>
                    <a href="/support.html" className="transition-colors duration-150 hover:text-white">
                      Support
                    </a>
                  </li>
                </ul>
              </nav>
            </div>
          </div>

          {/* Bottom Legal Strip */}
          <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-white/[0.06] pt-5 sm:flex-row sm:items-center">
            <p className="text-[11px] text-[#767C8F]">
              © 2026 ZeroLens · A Synthcore Product. All rights reserved.
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#767C8F]">
              9:16 Reels · 16:9 Cinema · 4K Studio
            </p>
          </div>
        </footer>
      </div>

      {/* Landing-Only Bottom Free Tag Toast Pill -> Opens on Click OR Scroll Up, Hides to Pill on Scroll Down */}
      <LandingUgcQuickBar
        visible={!playingVideo && !inlineUgcDraft}
        scrollUpOpenTick={scrollUpOpenTick}
        scrollDownCloseTick={scrollDownCloseTick}
        isSignedIn={effectiveIsSignedIn}
        hasFreeTrial={freeTrialAvailable}
        initialDraft={restoredDraft}
        onSubmit={(draft) => {
          if (effectiveIsSignedIn) {
            // Stay right on the dashboard and run the complete 10-second free UGC flow inline
            setInlineUgcDraft({ ...draft, durationSec: 10, inlineDashboard: true });
            return;
          }
          if (typeof onQuickUgc === 'function') {
            onQuickUgc(draft);
          } else {
            onEnter?.();
          }
        }}
      />

      {/* Inline 10-Second Free UGC Generation Modal (Product Scan -> 10s Script -> 10s Video -> Express Yourself) */}
      <LandingInlineUgcModal
        open={Boolean(inlineUgcDraft)}
        draft={inlineUgcDraft}
        userProfile={userProfile}
        isAdmin={isAdmin}
        onClose={() => setInlineUgcDraft(null)}
        onOpenStudio={() => {
          if (typeof onOpenUgcStudio === 'function') {
            onOpenUgcStudio();
          } else {
            setActiveTab('ugc');
          }
        }}
        onOpenPricing={() => {
          if (typeof onPricing === 'function') {
            onPricing();
          } else {
            setActiveTab('pricing');
          }
        }}
      />

      {/* Video / Creative Lightbox Modal */}
      <LandingVideoModal
        video={playingVideo}
        onClose={() => setPlayingVideo(null)}
        onEnter={onEnter}
        onOpenFeature={handleFeatureClick}
      />
    </div>
  );
}
