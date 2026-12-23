import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useUGC } from '../context/UGCContext';
import { motion } from 'motion/react';
import { Play, Video, Download, Wand2, Plus, Film, Clock, AlertCircle, X, RotateCcw, CheckCircle2, Layers, ArrowRight, Sparkles, Zap, Loader2, Check } from 'lucide-react';
import { resolveUrl, resolveThumbnailUrl } from '../../../config/apiConfig';
import { markImageCached } from '../../../utils/imageCache';
import { UGCStickerGeneratingCard } from './UGCStickerGeneratingCard';
import UGCCreatorStage, { UGCArt, type UgcArtKind } from './UGCCreatorStage';
import { Ugc3DPersonIcon } from './UGC3DIcons';
import { useShorts } from '../../../hooks/useShorts';
import { useAppStore } from '../../../store';
import { hasFreeVideoAvailable } from '../../../utils/freeTierTracker';
import { saveMediaToGallery } from '../../ZeroEdits/utils/mobileGallerySave';
import MotionVideoSaveButton from '../../../components/common/MotionVideoSaveButton';
import { GallerySaveButton } from '../../../components/common/GallerySaveButton';
import BrandPlayButton from '../../../components/common/BrandPlayButton';
import type { GalleryItem } from '../context/UGCContext';

// Resolve a numeric timestamp from a gallery item
const getItemTimestamp = (item: GalleryItem): number => {
  if (item.createdAt) return item.createdAt;
  if (item.id) {
    // Handles ids like '1781691096213' (Date.now()) or 'local_1781..._xyz'
    const parts = item.id.replace(/^[a-z\-]+_?/i, '').split('_');
    const t = parseInt(parts[0]);
    if (!isNaN(t) && t > 1_000_000_000_000) return t; // valid ms timestamp
  }
  return 0;
};

// Human-readable relative time label
const relativeTime = (ts: number): string => {
  if (!ts) return '';
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 5)   return 'just now';
  if (diff < 60)  return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

// Helper to resolve video URLs without proxying external URLs, enabling browser range requests for thumbnails
const resolveVideoUrl = (url: string): string => {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  return resolveUrl(url);
};

// ── VideoThumbnail ─────────────────────────────────────────────────────────────
// Lazy-loads video preview natively with IntersectionObserver to keep mobile gallery at 60 FPS
function VideoThumbnail({ url, className, isMobile = false }: { url: string; className?: string; isMobile?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isInlinePlaying, setIsInlinePlaying] = useState(false);
  const resolved = resolveVideoUrl(url);
  const videoSrc = resolved.startsWith('blob:') || resolved.startsWith('data:') ? resolved : `${resolved}#t=0.5`;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
        if (!entry.isIntersecting && videoRef.current && !videoRef.current.paused) {
          videoRef.current.pause();
          setIsInlinePlaying(false);
        }
      },
      { rootMargin: '200px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleMobileTogglePlay = (e: React.MouseEvent) => {
    if (!isMobile) return;
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.muted = false;
      vid.play().then(() => setIsInlinePlaying(true)).catch(() => {
        vid.muted = true;
        vid.play().then(() => setIsInlinePlaying(true)).catch(() => {});
      });
    } else {
      vid.pause();
      setIsInlinePlaying(false);
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={isMobile ? handleMobileTogglePlay : undefined}
      className={`relative w-full h-full bg-[#111113] overflow-hidden ${className || ''}`}
    >
      {isVisible ? (
        <video
          ref={videoRef}
          key={videoSrc}
          src={videoSrc}
          className="w-full h-full object-cover"
          preload="metadata"
          playsInline
          muted={!isInlinePlaying}
          loop
          onPlay={() => setIsInlinePlaying(true)}
          onPause={() => setIsInlinePlaying(false)}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-white/[0.02]">
          <div className="w-4 h-4 rounded-full bg-white/5 animate-pulse" />
        </div>
      )}
      {isMobile && !isInlinePlaying && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <BrandPlayButton size="sm" as="span" />
        </div>
      )}
    </div>
  );
}

interface GalleryGridProps {
  onSetStartFrame?: (img: { url: string; file?: File } | null) => void;
  startFrameUrl?: string;
  onSetRealtor?: (img: { url: string; file?: File } | null) => void;
  realtorUrl?: string;
  motionVideoActions?: boolean;
}

export default function GalleryGrid({ onSetStartFrame, startFrameUrl, onSetRealtor, realtorUrl, motionVideoActions = false }: GalleryGridProps) {
  const ugc = useUGC();
  const {
    gallery,
    setGallery,
    galleryTab,
    setGalleryTab,
    setGalleryExpandItem,
    isGeneratingVideo,
    videoProgressMsg,
    generateVideo,
    isGeneratingImage,
    imageProgressMsg,
    generateImage,
    thIsGeneratingImg,
    isGeneratingMontageImg,
    montageImgProgressMsg,
    isRegeneratingImage,
    setInpaintImg,
    splitScenes,
    setSplitScenes,
    activeSplitTab,
    attachedRefImage,
    setAttachedRefImage,
    attachedRefImages,
    setAttachedRefImages,
    setChatTab,
    setIsChatCollapsed,
    videoGenMode,
    characterImg,
    productImg,
    locationImg,
    setShowTemplates,
    showToast,
    activeTab,
    setActiveTab,
    setIsSidebarOpen,
    setMobileTab,
    isMobile,
    isAnalyzing,
    isGeneratingScript,
    currentUserId,
    isAdmin,
  } = ugc;
  const {
    isGlobalAdmin,
    userProfile,
    landingTrialStatus,
    setLandingTrialStatus,
  } = ugc as any;
  const { shorts } = useShorts();
  const storeShorts = useAppStore((s: any) => s.userShorts);
  const userCredits = shorts ?? storeShorts ?? 0;
  const isFreeVideo = !isAdmin && !isGlobalAdmin && hasFreeVideoAvailable(currentUserId, userProfile);

  const isGeneratingImg = isGeneratingImage || thIsGeneratingImg || isGeneratingMontageImg || isRegeneratingImage;
  const imageMsg = isRegeneratingImage
    ? 'Regenerating Image'
    : isGeneratingMontageImg
    ? (montageImgProgressMsg || 'Generating Montage')
    : thIsGeneratingImg
    ? 'Generating Creator Image'
    : (imageProgressMsg || 'Generating Image');

  // Track images that failed to load so we can hide them
  const [brokenIds, setBrokenIds] = useState<Set<string>>(new Set());
  const markBroken = useCallback((id: string) => {
    setBrokenIds(prev => { const next = new Set(prev); next.add(id); return next; });
  }, []);

  // Separate loading placeholders, failed items, and real items
  const loadingItems = gallery.filter(item => item.loading && (galleryTab === 'all' || item.type === galleryTab));
  const failedItems = gallery.filter(item => !item.loading && item.error && (galleryTab === 'all' || item.type === galleryTab));
  const realItems = gallery
    .filter(item => !item.loading && !item.error && item.url && !brokenIds.has(item.id))
    .sort((a, b) => getItemTimestamp(b) - getItemTimestamp(a));

  return (
    <div id="tour-script" className="flex-1 min-w-0 flex flex-col overflow-hidden min-h-0 bg-[#06080C] relative">
      {/* Single Compact Header on Mobile & Full Toolbar on Desktop */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-2.5 sm:px-3.5 py-2 sm:py-2.5 border-b border-white/[0.08] bg-gradient-to-b from-[#111520]/95 to-[#0A0D14]/95 backdrop-blur-xl shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab('controls')}
          className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11.5px] font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06] active:translate-y-[2px] transition-all cursor-pointer shrink-0"
        >
          <span>← Studio</span>
        </button>

        {/* Scrollable Filter Row */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0 overflow-x-auto no-scrollbar">
          {realItems.length > 0 ? (
            <div className="flex items-center gap-0.5 sm:gap-1 p-0.5 rounded-xl bg-[#07090D] border border-white/[0.08] shrink-0">
              {(['all', 'image', 'video'] as const).map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setGalleryTab(t)}
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold capitalize transition-all cursor-pointer ${
                    galleryTab === t
                      ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] shadow-[0_2px_0_#6E8B10]'
                      : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  {t}
                  {t === 'all' && <span className="ml-1.5 font-mono tabular-nums opacity-70">{realItems.length}</span>}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8E95A8] shrink-0">Preview Stage</span>
          )}

          {/* Custom Avatar toggle button — compact height matching Step Guide & Scene Templates */}
          <button
            type="button"
            onClick={() => {
              const nextTab = activeTab === 'ai-avatar' ? 'ugc' : 'ai-avatar';
              setActiveTab(nextTab);
              if (nextTab === 'ai-avatar') {
                setIsSidebarOpen(true);
                if (isMobile) setMobileTab('controls');
              }
            }}
            aria-pressed={activeTab === 'ai-avatar'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer shrink-0 border ${
              activeTab === 'ai-avatar'
                ? 'bg-[#D5FF40]/15 border-[#D5FF40]/45 text-[#D5FF40]'
                : 'bg-white/[0.04] hover:border-[#D5FF40]/45 hover:text-[#D5FF40] border-white/[0.1] text-neutral-200'
            }`}
          >
            <Ugc3DPersonIcon className="size-4" active={activeTab === 'ai-avatar'} />
            <span>{activeTab === 'ai-avatar' ? 'Back to UGC' : 'Custom Avatar'}</span>
          </button>
        </div>

        {/* Single-header inline status pills (Desktop) */}
        {!isMobile && (
          <div className="flex items-center gap-2 min-w-0">
            {isAnalyzing && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-900 border border-white/[0.08] shrink-0">
                <Loader2 className="size-3 animate-spin text-neutral-400" />
                <span className="text-[11px] font-medium text-neutral-300">Scanning</span>
              </span>
            )}
            {isGeneratingScript && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-900 border border-white/[0.08] shrink-0">
                <Loader2 className="size-3 animate-spin text-neutral-400" />
                <span className="text-[11px] font-medium text-neutral-300">Writing Script</span>
              </span>
            )}
          </div>
        )}

        <div className="flex ml-auto items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowTemplates(true)}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border border-white/[0.12] bg-gradient-to-b from-[#1B2030] to-[#111520] hover:from-[#232A3E] hover:to-[#161B29] text-white shadow-[0_3px_0_#06080C,inset_0_1px_0_rgba(255,255,255,0.12)] active:translate-y-[1px] transition-all cursor-pointer shrink-0"
          >
            <Layers className="size-3.5 text-[#D5FF40]" />
            <span className="hidden sm:inline">Scene Templates</span>
            <span className="sm:hidden">Templates</span>
          </button>

          <div
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#07090D] border border-white/[0.08] shadow-[inset_0_2px_5px_rgba(0,0,0,0.8),0_1px_0_rgba(255,255,255,0.05)] shrink-0"
            title="Available Coins"
          >
            <Zap className="size-3.5 text-[#D5FF40] fill-[#D5FF40] shrink-0" />
            <span className="text-xs font-bold text-white tabular-nums">{userCredits}</span>
            <span className="text-[11px] text-[#8E95A8] hidden sm:inline">Coins</span>
          </div>
        </div>
      </div>

      {/* Desktop Guided Sample Trial Banner (only when actively running a landing trial) */}
      {!isMobile && landingTrialStatus && (
        <div className="px-3.5 py-2 border-b border-white/[0.07] bg-[#0A0D14]/90 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c8f135]/35 bg-gradient-to-r from-[#18200D] via-[#121610] to-[#0E1117] px-3 py-1.5 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {landingTrialStatus.active ? (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-[#c8f135]" />
              ) : (
                <Sparkles className="size-3.5 shrink-0 text-[#c8f135]" />
              )}
              <span className="font-semibold text-[#e6ff8a] truncate">
                {landingTrialStatus.message}
              </span>
            </div>
            <div className="flex items-center gap-1.5 ml-auto">
              {[
                { n: 1, label: '1. Scan' },
                { n: 2, label: '2. Auto Script' },
                { n: 3, label: '3. 15s Video (720p)' },
              ].map((item) => {
                const done = landingTrialStatus.step > item.n;
                const current = landingTrialStatus.step === item.n;
                return (
                  <span
                    key={item.n}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      done
                        ? 'bg-[#c8f135]/20 text-[#c8f135] border border-[#c8f135]/35'
                        : current
                          ? 'bg-[#c8f135] text-black'
                          : 'bg-white/[0.05] text-neutral-400 border border-white/[0.08]'
                    }`}
                  >
                    {done && <Check className="size-2.5" />}
                    <span>{item.label}</span>
                  </span>
                );
              })}
              {!landingTrialStatus.active && (
                <button
                  type="button"
                  onClick={() => setLandingTrialStatus?.(null)}
                  aria-label="Dismiss sample status"
                  className="ml-1 rounded-full p-0.5 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Grid / 3D Preview Stage */}
      <div
        className="flex-1 overflow-y-auto custom-scrollbar bg-[#06080C] relative"
        style={{ paddingBottom: '210px', minHeight: 0 }}
      >
        {(isGeneratingVideo || isGeneratingImg || landingTrialStatus?.active) && realItems.length === 0 && loadingItems.length === 0 && failedItems.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-4 p-4 min-h-[360px]">
            {landingTrialStatus?.active && (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/40 bg-[#12180C] px-3.5 py-1.5 text-xs font-bold text-[#E6FF8A] shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
                <Loader2 className="size-3.5 animate-spin text-[#D5FF40]" />
                <span>Your first 15s video is generating (720p)</span>
              </div>
            )}
            <div className="relative w-full max-w-[260px] aspect-[9/16] rounded-3xl border border-[#D5FF40]/45 overflow-hidden shadow-[0_16px_48px_rgba(213,255,64,0.16)]">
              <UGCStickerGeneratingCard
                type={isGeneratingVideo || landingTrialStatus?.active ? 'video' : 'image'}
                progressMsg={
                  landingTrialStatus?.active
                    ? landingTrialStatus.message
                    : isGeneratingVideo
                      ? videoProgressMsg
                      : imageMsg
                }
              />
            </div>
          </div>
        ) : realItems.length === 0 && loadingItems.length === 0 && failedItems.length === 0 ? (
          <div className="relative w-full min-h-[420px] flex flex-col items-center justify-center px-5 py-10 text-center select-none overflow-hidden">
            {/* Subtle 3D Studio Ambient Spotlight & Perspective Floor Grid */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
              <div
                className="absolute -top-24 left-1/2 -translate-x-1/2 w-[620px] h-[260px] rounded-full opacity-75"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(213,255,64,0.14) 0%, rgba(0,255,135,0.04) 45%, transparent 72%)',
                }}
              />
              <div
                className="absolute inset-x-[-20%] bottom-[-35%] h-[70%] opacity-[0.14]"
                style={{
                  transform: 'perspective(740px) rotateX(68deg)',
                  backgroundImage:
                    'linear-gradient(to right, rgba(213,255,64,0.38) 1px, transparent 1px), linear-gradient(to bottom, rgba(213,255,64,0.28) 1px, transparent 1px)',
                  backgroundSize: '56px 56px',
                  maskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
                  WebkitMaskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
                }}
              />
            </div>

            <div className="relative z-10 w-full max-w-2xl mx-auto flex flex-col items-center">
              <div className="flex flex-col items-center mb-3.5">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white text-balance">
                  UGC Creator <span className="text-[#D5FF40]">Stage</span>
                </h1>
              </div>

              {/* Interactive Illustrated Creator + Product + Stage */}
              <UGCCreatorStage
                characterImg={characterImg}
                productImg={productImg}
                locationImg={locationImg}
              />

              {/* 3 Visual Illustrated Step Cards (minimal text, instant clarity) */}
              <div className="mt-4 w-full max-w-[660px] grid grid-cols-3 gap-2 sm:gap-2.5 text-left">
                {(
                  [
                    {
                      num: '01',
                      art: 'product' as UgcArtKind,
                      tone: '#D5FF40',
                      title: 'Add Assets',
                      sub: 'Person · Product',
                    },
                    {
                      num: '02',
                      art: 'script' as UgcArtKind,
                      tone: '#5CE1E6',
                      title: 'Write Script',
                      sub: 'Auto-hook · Voice',
                    },
                    {
                      num: '03',
                      art: 'video' as UgcArtKind,
                      tone: '#FFD074',
                      title: 'Make Video',
                      sub: '9:16 UGC Ad',
                    },
                  ] as const
                ).map((step) => (
                  <div
                    key={step.num}
                    className="flex flex-col sm:flex-row items-center sm:justify-between gap-1.5 sm:gap-2 p-2.5 sm:p-3 rounded-2xl bg-gradient-to-b from-[#161B28] to-[#0D1018] border border-white/[0.09] shadow-[0_4px_0_#06080D,0_12px_24px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.08)]"
                  >
                    <div className="min-w-0 text-center sm:text-left">
                      <span
                        className="text-[9.5px] font-mono font-bold tabular-nums"
                        style={{ color: step.tone }}
                      >
                        {step.num}
                      </span>
                      <p className="text-[11px] sm:text-xs font-bold text-white leading-tight truncate">
                        {step.title}
                      </p>
                      <p className="text-[10px] text-[#8E95A8] truncate">{step.sub}</p>
                    </div>
                    <div style={{ color: step.tone }} className="shrink-0">
                      <UGCArt kind={step.art} className="w-12 h-8 sm:w-14 sm:h-10" />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowTemplates(true)}
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-b from-[#1E2538] to-[#121724] hover:from-[#262F47] hover:to-[#171D2E] border border-[#D5FF40]/45 text-xs font-extrabold text-white shadow-[0_4px_0_#06080C,0_12px_26px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.14)] active:translate-y-[1px] transition-all cursor-pointer"
              >
                <Layers className="size-4 text-[#D5FF40]" />
                <span>Browse Scene Templates</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-2.5 sm:p-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {/* Failed generation tiles */}
            {failedItems.map(item => {
              const isVideo = item.type === 'video';
              const isPolicy = Boolean(
                item.error?.includes('Responsible AI') ||
                item.error?.includes('policy') ||
                item.error?.includes('Policy') ||
                item.error?.includes('prohibited') ||
                item.error?.includes('recognizable') ||
                item.error?.includes('content_blocked') ||
                item.error?.includes('prominent individuals')
              );

              return (
                <div
                  key={item.id}
                  className={`w-full rounded-2xl flex flex-col items-center justify-between p-3 aspect-[9/16] relative overflow-hidden group transition-colors ${
                    isPolicy
                      ? 'border border-amber-500/40 bg-amber-950/20'
                      : 'border border-red-500/35 bg-red-950/20'
                  }`}
                >
                  {/* Top-Right Direct Dismiss / X Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setGallery(prev => prev.filter(i => i.id !== item.id));
                    }}
                    aria-label="Dismiss failed card"
                    className="absolute top-2 right-2 size-6 rounded-full bg-black/75 hover:bg-red-500 text-neutral-300 hover:text-white transition-colors cursor-pointer z-20 flex items-center justify-center border border-white/10"
                    title="Dismiss Card"
                  >
                    <X className="size-3" />
                  </button>

                  <div className="w-full flex flex-col items-center justify-center flex-1 gap-1.5 text-center my-auto px-1">
                    <div className={`size-8 rounded-full flex items-center justify-center shrink-0 ${
                      isPolicy ? 'bg-amber-500/20 text-amber-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                      <AlertCircle className="size-4" />
                    </div>

                    <span className={`text-[11px] font-semibold ${
                      isPolicy ? 'text-amber-400' : 'text-red-400'
                    }`}>
                      {isPolicy ? 'Policy Restriction' : (isVideo ? 'Video Failed' : 'Image Failed')}
                    </span>

                    <div className="w-full bg-black/45 rounded-lg p-2 border border-white/[0.06] my-0.5">
                      <p className="text-[11px] text-neutral-300 leading-relaxed max-h-20 overflow-y-auto px-1 custom-scrollbar text-center">
                        {item.error || 'Server error or generation interrupted.'}
                      </p>
                    </div>

                    {isPolicy && (
                      <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <CheckCircle2 className="size-2.5" />
                        Credits refunded
                      </span>
                    )}
                  </div>

                  <div className="w-full flex gap-1.5 pt-2 border-t border-white/[0.08] shrink-0 z-10">
                    <button
                      type="button"
                      onClick={() => {
                        setGallery(prev => prev.filter(i => i.id !== item.id));
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGallery(prev => prev.filter(i => i.id !== item.id));
                        if (isVideo) {
                          generateVideo(item.prompt);
                        } else {
                          generateImage(item.prompt);
                        }
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-[#c8f135] hover:bg-[#d8f85d] text-neutral-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="size-2.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Loading placeholder tiles — injected into gallery at generation start */}
            {loadingItems.map(item => {
              const isVideo = item.type === 'video';
              const progressMsg = isVideo ? (videoProgressMsg || '') : (imageMsg || '');
              return (
                <div
                  key={item.id}
                  className="w-full rounded-2xl border border-[#D5FF40]/45 bg-[#07080C] aspect-[9/16] relative overflow-hidden shadow-[0_12px_32px_rgba(213,255,64,0.14)]"
                >
                  <UGCStickerGeneratingCard
                    type={isVideo ? 'video' : 'image'}
                    progressMsg={progressMsg}
                    compact
                  />
                </div>
              );
            })}
            {realItems
              .filter(item => galleryTab === 'all' || item.type === galleryTab)
              .map((item, idx) => {
                const ts = getItemTimestamp(item);
                const timeLabel = relativeTime(ts);
                const activeSceneRefs: string[] = splitScenes.length > 0
                  ? (splitScenes[activeSplitTab]?.refImages || (splitScenes[activeSplitTab]?.refImage ? [splitScenes[activeSplitTab].refImage as string] : []))
                  : [];
                const isStartFrame = attachedRefImage === item.url || (splitScenes.length > 0 && splitScenes[0]?.refImage === item.url);
                const isAttachedToActiveScene = splitScenes.length > 0 && activeSceneRefs.includes(item.url);
                const isAttachedToGlobal = (attachedRefImages || []).includes(item.url);
                const isAdded = isStartFrame || isAttachedToActiveScene || isAttachedToGlobal;
                const baseSlotsUsed = [characterImg, productImg, locationImg].filter(Boolean).length;
                const maxAllowedRefs = Math.max(3, ((videoGenMode === 'muse-video-2' ? 20 : videoGenMode === 'magi-2' ? 10 : 4)) - baseSlotsUsed);
                const isFull = !isAdded && (attachedRefImages || []).length >= maxAllowedRefs;

                const handleDownloadItem = async (e: React.MouseEvent) => {
                  e.stopPropagation();
                  const isVid = item.type === 'video';
                  const ext = isVid ? 'mp4' : 'png';
                  const filename = `ugc-${item.id}.${ext}`;
                  const resolvedMediaUrl = isVid ? resolveVideoUrl(item.url) : resolveUrl(item.url);

                  try {
                    showToast?.(isVid ? 'Preparing video download...' : 'Preparing image download...', 'info');
                    const result = await saveMediaToGallery({
                      url: resolvedMediaUrl,
                      filename,
                      kind: isVid ? 'video' : 'image',
                      title: isVid ? 'ZeroLens UGC Video' : 'ZeroLens UGC Image',
                    });
                    if (result.status === 'cancelled') return;
                    if (result.status === 'shared' || result.status === 'downloaded') {
                      showToast?.(result.message || 'Saved to your device!', 'success');
                      return;
                    }
                    if (result.status === 'needs_tap') {
                      showToast?.(result.message || 'Ready! Tap Download again to save.', 'info');
                      return;
                    }
                  } catch {
                    // Fall through to direct download fallback
                  }

                  try {
                    const res = await fetch(resolvedMediaUrl);
                    const blob = await res.blob();
                    const blobUrl = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = blobUrl;
                    a.download = filename;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(blobUrl);
                    showToast?.('Download started!', 'success');
                  } catch {
                    const a = document.createElement('a');
                    a.href = resolvedMediaUrl;
                    a.download = filename;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                  }
                };

                const handleAttachRef = (e: React.MouseEvent) => {
                  e.stopPropagation();
                  if (isAdded) {
                    const nextGlobal = (attachedRefImages || []).filter((r: string) => r !== item.url);
                    setAttachedRefImages(nextGlobal);
                    if (attachedRefImage === item.url) {
                      setAttachedRefImage(nextGlobal[0] || null);
                    }
                    if (splitScenes.length > 0) {
                      setSplitScenes((prev: any[]) =>
                        prev.map((s) => {
                          const currentRefs: string[] = s.refImages || (s.refImage ? [s.refImage] : []);
                          const filtered = currentRefs.filter((r: string) => r !== item.url);
                          return { ...s, refImage: filtered[0] || null, refImages: filtered };
                        })
                      );
                    }
                    showToast('Start frame / scene reference removed', 'info');
                    return;
                  }

                  if (isFull) {
                    showToast(`Max ${maxAllowedRefs} extra reference images for current model`, 'error');
                    return;
                  }

                  // Set as the primary Start Frame (attachedRefImage) AND sync into global + active split scene refs
                  const nextGlobal = [item.url, ...(attachedRefImages || []).filter((r: string) => r !== item.url)].slice(0, maxAllowedRefs);
                  setAttachedRefImage(item.url);
                  setAttachedRefImages(nextGlobal);

                  if (splitScenes.length > 0) {
                    const targetIdx = activeSplitTab || 0;
                    setSplitScenes((prev: any[]) =>
                      prev.map((s, sceneIdx) => {
                        if (sceneIdx !== targetIdx) return s;
                        const currentRefs: string[] = s.refImages || (s.refImage ? [s.refImage] : []);
                        const nextSceneRefs = [item.url, ...currentRefs.filter((r: string) => r !== item.url)].slice(0, maxAllowedRefs);
                        return { ...s, refImage: item.url, refImages: nextSceneRefs };
                      })
                    );
                  }

                  // Open the Video dock immediately so the user sees the locked Start Frame thumbnail
                  setChatTab?.('video');
                  setIsChatCollapsed?.(false);
                  showToast('Locked as video start frame!', 'success');
                };

                const isMotionVideo = motionVideoActions && item.type === 'video';
                const canOpenPreview = !isMobile || isMotionVideo;

                return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  className={`relative group rounded-xl border border-white/[0.07] bg-neutral-900 overflow-hidden w-full aspect-[9/16] ${canOpenPreview ? 'cursor-pointer' : ''}`}
                  onClick={() => {
                    if (canOpenPreview) setGalleryExpandItem(item);
                  }}
                >
                  {item.type === 'video' ? (
                    <div className="w-full h-full relative bg-black/60 flex items-center justify-center">
                      <VideoThumbnail url={item.url} className="w-full h-full" isMobile={isMobile && !isMotionVideo} />
                      {canOpenPreview && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none md:group-hover:opacity-0 transition-opacity duration-200">
                          <BrandPlayButton size="sm" as="span" />
                        </div>
                      )}
                      <div className="hidden md:flex absolute bottom-1.5 right-1.5 items-center gap-1 bg-black/75 px-1.5 py-0.5 rounded-md pointer-events-none">
                        <Video className="size-2.5 text-[#c8f135]" />
                        <span className="text-[10px] text-[#c8f135] font-medium">Video</span>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full h-full relative bg-black/60 flex items-center justify-center overflow-hidden">
                      <img
                        src={resolveThumbnailUrl(item.url, { width: 480, quality: 76 })}
                        alt={`Generated asset ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        onLoad={(e) => markImageCached(e.currentTarget.currentSrc || e.currentTarget.src)}
                        className="w-full h-full object-cover"
                        onError={() => markBroken(item.id)}
                      />
                    </div>
                  )}
                  {/* NEW badge — always on the freshest item */}
                  {idx === 0 && (
                    <span className="absolute top-1.5 left-1.5 text-[10px] bg-[#c8f135] text-neutral-950 font-semibold px-1.5 py-0.5 rounded-md z-10">
                      New
                    </span>
                  )}
                  {/* Relative timestamp */}
                  {timeLabel && idx !== 0 && (
                    <span className="absolute top-1.5 left-1.5 flex items-center gap-1 text-[10px] tabular-nums bg-black/75 text-neutral-300 font-mono px-1.5 py-0.5 rounded-md z-10">
                      <Clock className="size-2.5 shrink-0" />
                      {timeLabel}
                    </span>
                  )}

                  {/* Mobile Touch Quick Action Bar (always visible on mobile, direct download — no lightbox) */}
                  <div
                    className="flex md:hidden absolute inset-x-0 bottom-0 z-20 items-center justify-between gap-1.5 p-2 bg-gradient-to-t from-black/95 via-black/75 to-transparent"
                    onClick={e => e.stopPropagation()}
                  >
                    {item.type === 'image' ? (
                      <>
                        <button
                          type="button"
                          onClick={handleAttachRef}
                          className={`flex-1 min-w-0 py-1.5 px-2 rounded-lg text-[10px] font-semibold truncate border cursor-pointer ${
                            isAdded
                              ? 'bg-[#c8f135] text-neutral-950 border-[#c8f135]'
                              : isFull
                              ? 'bg-black/60 text-neutral-500 border-white/10'
                              : 'bg-neutral-900/90 text-white border-white/20'
                          }`}
                        >
                          {isAdded ? 'Added Ref' : isFull ? 'Refs Full' : 'Use Ref'}
                        </button>
                        <GallerySaveButton
                          url={resolveUrl(item.url)}
                          filename={`ugc-${item.id}.png`}
                          kind="image"
                          title="ZeroLens UGC Image"
                          idleLabel="Save"
                          iconSize={12}
                          ariaLabel="Save image to gallery"
                          onNotify={(msg, tone) => showToast?.(msg, tone || 'info')}
                          className="py-1.5 px-2.5 shrink-0 rounded-lg bg-[#c8f135] text-neutral-950 font-extrabold text-[10px] uppercase tracking-wide"
                        />
                      </>
                    ) : isMotionVideo ? (
                      <MotionVideoSaveButton
                        url={resolveVideoUrl(item.url)}
                        filename={`zerolens-motion-${item.id}.mp4`}
                        preload={false}
                        className="w-full"
                      />
                    ) : (
                      <GallerySaveButton
                        url={resolveVideoUrl(item.url)}
                        filename={`ugc-${item.id}.mp4`}
                        kind="video"
                        title="ZeroLens UGC Video"
                        idleLabel="Save to Gallery"
                        iconSize={13}
                        ariaLabel="Save video to gallery"
                        onNotify={(msg, tone) => showToast?.(msg, tone || 'info')}
                        className="w-full min-h-[36px] py-1.5 px-3 rounded-lg bg-[#c8f135] text-neutral-950 font-extrabold text-[10.5px] uppercase tracking-wider shadow-lg"
                      />
                    )}
                  </div>

                  {/* Desktop Hover Overlay */}
                  <div className="hidden md:flex absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex-col items-center justify-center gap-2 z-10">
                    <div className="flex gap-1.5">
                      {item.type === 'video' && (
                        <BrandPlayButton
                          size="sm"
                          title="Play"
                          ariaLabel="Play video"
                          onClick={e => {
                            e.stopPropagation();
                            setGalleryExpandItem(item);
                          }}
                        />
                      )}
                      {!isMotionVideo && <button
                        type="button"
                        title="Save"
                        aria-label="Save item"
                        onClick={handleDownloadItem}
                        className="size-9 flex items-center justify-center bg-neutral-900 hover:bg-neutral-800 rounded-xl text-white border border-white/20 transition-colors cursor-pointer"
                      >
                        <Download className="size-3.5" />
                      </button>}
                    </div>
                    {item.type === 'image' && (
                      <div className="flex flex-col gap-1.5 w-[90%] px-1 relative z-20">
                        {onSetStartFrame && (
                          <button
                            type="button"
                            title={startFrameUrl === item.url ? 'Start Frame Locked' : 'Set as Start Frame'}
                            onClick={e => {
                              e.stopPropagation();
                              if (startFrameUrl === item.url) {
                                onSetStartFrame(null);
                                showToast('Removed from Start Frame', 'info');
                              } else {
                                onSetStartFrame({ url: item.url });
                                showToast('Set as Start Frame', 'success');
                              }
                            }}
                            className={`w-full flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border transition-colors text-[10px] font-medium cursor-pointer ${
                              startFrameUrl === item.url
                                ? 'bg-[#c8f135] text-neutral-950 border-[#c8f135] font-semibold'
                                : 'bg-neutral-900/90 hover:bg-neutral-800 text-white border-white/20'
                            }`}
                          >
                            <Film className="size-3" /> {startFrameUrl === item.url ? 'Start Frame Set' : 'Use as Start Frame'}
                          </button>
                        )}

                        {onSetRealtor && (
                          <button
                            type="button"
                            title={realtorUrl === item.url ? 'Agent Face Locked' : 'Set as Agent Reference'}
                            onClick={e => {
                              e.stopPropagation();
                              if (realtorUrl === item.url) {
                                onSetRealtor(null);
                                showToast('Removed from Agent Reference', 'info');
                              } else {
                                onSetRealtor({ url: item.url });
                                showToast('Set as Agent Reference', 'success');
                              }
                            }}
                            className={`w-full flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border transition-colors text-[10px] font-medium cursor-pointer ${
                              realtorUrl === item.url
                                ? 'bg-[#c8f135] text-neutral-950 border-[#c8f135] font-semibold'
                                : 'bg-neutral-900/90 hover:bg-neutral-800 text-white border-white/20'
                            }`}
                          >
                            <Plus className="size-3" /> {realtorUrl === item.url ? 'Agent Set' : 'Use as Agent'}
                          </button>
                        )}

                        <button
                          type="button"
                          title={isAdded ? 'Remove start frame / reference' : isFull ? `Max ${maxAllowedRefs} refs` : 'Start video from this exact frame'}
                          onClick={handleAttachRef}
                          className={`w-full flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border transition-colors text-[10px] font-medium cursor-pointer ${
                            isAdded
                              ? 'bg-[#c8f135] text-neutral-950 border-[#c8f135] font-semibold'
                              : isFull
                              ? 'bg-neutral-900/60 text-neutral-500 border-white/10 cursor-not-allowed'
                              : 'bg-neutral-900/90 hover:bg-neutral-800 text-white border-white/20'
                          }`}
                        >
                          {isAdded ? <Check className="size-3" /> : <Film className="size-3 text-[#c8f135]" />}
                          <span>{isStartFrame ? 'Start Frame ✓' : isAdded ? 'Added to Refs' : isFull ? 'Refs Full' : 'Use as Scene Ref'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
              })}
          </div>
        )}
      </div>
    </div>
  );
}
