import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, ChevronDown, ChevronUp, Globe, Lock, Sparkles, Wand2, X } from 'lucide-react';
import { cn } from '../../lib/utils';

const LANGUAGE_OPTIONS = [
  { id: 'en-US', label: 'English', flag: '🇺🇸' },
  { id: 'hi-IN', label: 'Hindi', flag: '🇮🇳' },
  { id: 'es-ES', label: 'Spanish', flag: '🇪🇸' },
  { id: 'ta-IN', label: 'Tamil', flag: '🇮🇳' },
  { id: 'te-IN', label: 'Telugu', flag: '🇮🇳' },
  { id: 'kn-IN', label: 'Kannada', flag: '🇮🇳' },
  { id: 'ar-AE', label: 'Arabic', flag: '🇦🇪' },
  { id: 'fr-FR', label: 'French', flag: '🇫🇷' },
];

const SAMPLE_PRESET = {
  productUrl: '/media/landing/features/photo-studio.jpg',
  productName: 'Sample Skincare Serum',
  selfieUrl: '/media/landing/features/ugc-ads.jpg',
  selfieName: 'Sample Creator',
  prompt: 'Show this glowing skincare serum in natural sunlight and explain how fast it hydrates skin in 10 seconds',
};

const RATIO_CYCLE = [
  { id: '9:16', title: 'Vertical Reel (9:16)' },
  { id: '16:9', title: 'Widescreen (16:9)' },
  { id: '1:1', title: 'Square Post (1:1)' },
];

/* Crisp aspect-ratio frame symbol (symbols only, no ratio text) */
function RatioFrameSymbol({ ratio }) {
  if (ratio === '16:9') {
    return (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-4">
        <rect
          x="2.2"
          y="5.2"
          width="15.6"
          height="9.6"
          rx="2.2"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <circle cx="14.8" cy="8" r="0.9" fill="#D5FF40" />
      </svg>
    );
  }
  if (ratio === '1:1') {
    return (
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-4">
        <rect
          x="3.8"
          y="3.8"
          width="12.4"
          height="12.4"
          rx="2.4"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <circle cx="13.4" cy="6.6" r="0.9" fill="#D5FF40" />
      </svg>
    );
  }
  // Default: 9:16 vertical frame symbol
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-4">
      <rect
        x="5.2"
        y="2.2"
        width="9.6"
        height="15.6"
        rx="2.2"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <circle cx="10" cy="4.8" r="0.85" fill="#D5FF40" />
    </svg>
  );
}

/* Bespoke lightweight 3D product box icon */
function Mini3DProductIcon({ className }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-top`} x1="6" y1="4" x2="26" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5FF9E" />
          <stop offset="100%" stopColor="#D5FF40" />
        </linearGradient>
        <linearGradient id={`${uid}-left`} x1="6" y1="11" x2="16" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#94C11A" />
          <stop offset="100%" stopColor="#4D6B09" />
        </linearGradient>
        <linearGradient id={`${uid}-right`} x1="16" y1="11" x2="26" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#58637D" />
          <stop offset="100%" stopColor="#23293B" />
        </linearGradient>
      </defs>
      <path d="M16 4L26 9.5L16 15L6 9.5L16 4Z" fill={`url(#${uid}-top)`} />
      <path d="M6 9.5L16 15V27.5L6 22V9.5Z" fill={`url(#${uid}-left)`} />
      <path d="M26 9.5L16 15V27.5L26 22V9.5Z" fill={`url(#${uid}-right)`} />
      <path d="M11 6.75L21 12.25" stroke="#08090C" strokeOpacity="0.4" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/* Selfie viewfinder + creator portrait icon */
function MiniSelfieIcon({ className }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={`${uid}-head`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#38BDF8" />
        </radialGradient>
      </defs>
      {/* Selfie camera corner viewfinder brackets */}
      <path
        d="M5 10V7C5 5.9 5.9 5 7 5H10M22 5H25C26.1 5 27 5.9 27 7V10M27 22V25C27 26.1 26.1 27 25 27H22M10 27H7C5.9 27 5 26.1 5 25V22"
        stroke="#7DD3FC"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="16" cy="12.5" r="4" fill={`url(#${uid}-head)`} />
      <path d="M9.8 23.5C10.6 19.6 13 18.1 16 18.1C19 18.1 21.4 19.6 22.2 23.5H9.8Z" fill={`url(#${uid}-head)`} />
      <circle cx="23.2" cy="8.8" r="1.8" fill="#D5FF40" />
    </svg>
  );
}

/* Optional 3D location pin icon */
function MiniLocationIcon({ className }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-pin`} x1="8" y1="4" x2="24" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <path
        d="M16 4.5C10.75 4.5 6.5 8.65 6.5 13.8C6.5 20.15 14.3 26.55 15.35 27.38C15.73 27.68 16.27 27.68 16.65 27.38C17.7 26.55 25.5 20.15 25.5 13.8C25.5 8.65 21.25 4.5 16 4.5Z"
        fill={`url(#${uid}-pin)`}
      />
      <circle cx="16" cy="13.5" r="3.6" fill="#0B0E15" />
    </svg>
  );
}

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function LandingUgcQuickBar({
  visible = true,
  scrollUpOpenTick = 0,
  scrollDownCloseTick = 0,
  isSignedIn = false,
  hasFreeTrial = true,
  initialDraft = null,
  onSubmit,
}) {
  // Starts as the small Free tag toast pill on Landing Page; opens on click OR scroll-up, hides back to pill on scroll-down
  // Automatically expands when signed in with free trial or when returning with a saved draft
  const [minimized, setMinimized] = useState(() => !(isSignedIn && hasFreeTrial) && !initialDraft);
  const [inputFocused, setInputFocused] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [language, setLanguage] = useState('en-US');
  const [ratioIdx, setRatioIdx] = useState(0); // Default 0 => '9:16'
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [stepHint, setStepHint] = useState('');

  const [productImg, setProductImg] = useState(null);
  const [productName, setProductName] = useState('');
  const [selfieImg, setSelfieImg] = useState(null);
  const [selfieName, setSelfieName] = useState('');
  const [locationImg, setLocationImg] = useState(null);
  const [locationName, setLocationName] = useState('');

  const productInputRef = useRef(null);
  const selfieInputRef = useRef(null);
  const locationInputRef = useRef(null);
  const promptInputRef = useRef(null);
  const langRef = useRef(null);
  const manualOpenAtRef = useRef(0);

  // Scroll UP -> automatically open the full chat box
  useEffect(() => {
    if (!scrollUpOpenTick) return;
    setMinimized(false);
  }, [scrollUpOpenTick]);

  // Scroll DOWN -> hide the full chat box back into the small Free tag toast pill
  useEffect(() => {
    if (!scrollDownCloseTick) return;
    if (Date.now() - manualOpenAtRef.current < 450) return;
    if (inputFocused || langMenuOpen) return;
    setMinimized(true);
  }, [scrollDownCloseTick, inputFocused, langMenuOpen]);

  useEffect(() => {
    if (!visible) {
      setLangMenuOpen(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!langMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [langMenuOpen]);

  const handleFileChange = async (file, type) => {
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setStepHint('');
      if (type === 'product') {
        setProductImg(dataUrl);
        setProductName(file.name || 'Product');
      } else if (type === 'selfie') {
        setSelfieImg(dataUrl);
        setSelfieName(file.name || 'Selfie');
      } else if (type === 'location') {
        setLocationImg(dataUrl);
        setLocationName(file.name || 'Location');
      }
    } catch {
      // Ignore file read errors gracefully
    }
  };

  const handleLoadSamplePreset = () => {
    setProductImg(SAMPLE_PRESET.productUrl);
    setProductName(SAMPLE_PRESET.productName);
    setSelfieImg(SAMPLE_PRESET.selfieUrl);
    setSelfieName(SAMPLE_PRESET.selfieName);
    setPrompt(SAMPLE_PRESET.prompt);
    setStepHint('');
  };

  const activeLangObj = LANGUAGE_OPTIONS.find((l) => l.id === language) || LANGUAGE_OPTIONS[0];
  const activeRatio = RATIO_CYCLE[ratioIdx] || RATIO_CYCLE[0];

  // Determine current guided step (1 -> Product/Image, 2 -> Selfie/Creator, 3 -> Location, 4 -> Direction & Sign In / Generate)
  const currentStep = !productImg
    ? 1
    : !locationImg && !selfieImg
      ? 2
      : !locationImg
        ? 3
        : 4;

  const hasAnyInput = Boolean(productImg || selfieImg || locationImg || prompt.trim());

  // Restore saved draft into chat box if returning after sign-in
  useEffect(() => {
    if (!initialDraft) return;
    if (initialDraft.productDataUrl) setProductImg(initialDraft.productDataUrl);
    if (initialDraft.productName) setProductName(initialDraft.productName);
    if (initialDraft.selfieDataUrl) setSelfieImg(initialDraft.selfieDataUrl);
    if (initialDraft.selfieName) setSelfieName(initialDraft.selfieName);
    if (initialDraft.locationDataUrl) setLocationImg(initialDraft.locationDataUrl);
    if (initialDraft.locationName) setLocationName(initialDraft.locationName);
    if (initialDraft.prompt) setPrompt(initialDraft.prompt);
    if (initialDraft.languageCode) setLanguage(initialDraft.languageCode);
    if (initialDraft.aspectRatio) {
      const idx = RATIO_CYCLE.findIndex((r) => r.id === initialDraft.aspectRatio);
      if (idx >= 0) setRatioIdx(idx);
    }
    setMinimized(false);
  }, [initialDraft]);

  // Expand chat box smoothly when user signs in with free trial available
  useEffect(() => {
    if (isSignedIn && hasFreeTrial) {
      setMinimized(false);
    }
  }, [isSignedIn, hasFreeTrial]);

  const handleCycleRatio = () => {
    setRatioIdx((prev) => (prev + 1) % RATIO_CYCLE.length);
  };

  const buildDraftPayload = () => ({
    productDataUrl: productImg,
    productName,
    selfieDataUrl: selfieImg,
    selfieName,
    locationDataUrl: locationImg,
    locationName,
    language: activeLangObj.label,
    languageCode: language,
    aspectRatio: activeRatio.id,
    prompt: prompt.trim(),
    durationSec: 10,
    mode: 'talking_ugc_sample',
    autoGenerateSample: true,
    inlineDashboard: true,
    savedAt: Date.now(),
  });

  const handleGenerateClick = () => {
    setStepHint('');
    onSubmit?.(buildDraftPayload());
  };

  const guideMessage = !productImg
    ? 'Pick a language & hit Generate (or upload your product) — auto-creates a 10s UGC video right here'
    : !locationImg
      ? 'Optional: Add a location/selfie, or hit Generate now for your 10s UGC video'
      : !prompt.trim()
        ? 'Ready! Leave blank for an auto 10s AI script or add a quick direction'
        : 'Ready! Click Generate to create your 10-second UGC video right here';

  const attachedThumbs = [productImg, locationImg, selfieImg].filter(Boolean);
  const shouldShow = visible || inputFocused || langMenuOpen;

  return (
    <AnimatePresence>
      {shouldShow && (
        <>
          {/* Non-blocking soft bottom dark gradient mask so background cards don't create visual clutter */}
          {!minimized && (
            <motion.div
              key="quickbar-bottom-fade"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              aria-hidden="true"
              className="pointer-events-none fixed inset-x-0 bottom-0 z-[78] h-52 sm:h-56 bg-gradient-to-t from-[#050609] via-[#07080B]/92 to-transparent"
            />
          )}

          <motion.div
            initial={{ opacity: 0, y: 38, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 38, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30, mass: 0.78 }}
            className="pointer-events-none fixed inset-x-0 bottom-[66px] z-[80] px-2.5 sm:px-4 md:bottom-5"
          >
            <input
              ref={productInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleFileChange(e.target.files?.[0], 'product');
                e.target.value = '';
              }}
            />
            <input
              ref={selfieInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleFileChange(e.target.files?.[0], 'selfie');
                e.target.value = '';
              }}
            />
            <input
              ref={locationInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleFileChange(e.target.files?.[0], 'location');
                e.target.value = '';
              }}
            />

            <AnimatePresence mode="wait" initial={false}>
              {minimized ? (
                <motion.div
                  key="free-tag-pill"
                  initial={{ opacity: 0, y: 16, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 12, scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  className="mx-auto flex w-fit justify-center"
                >
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      manualOpenAtRef.current = Date.now();
                      setMinimized(false);
                    }}
                    className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/50 bg-[#0D1017]/95 px-3.5 py-2 sm:px-4 sm:py-2 text-xs font-bold text-white shadow-[0_14px_38px_rgba(0,0,0,0.9),0_0_22px_rgba(213,255,64,0.22)] backdrop-blur-xl transition hover:border-[#D5FF40] cursor-pointer"
                    style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                  >
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-[#D5FF40]/15 text-[#D5FF40]">
                      <Sparkles className="size-3.5" />
                    </span>
                    {attachedThumbs.length > 0 && (
                      <span className="flex -space-x-1.5">
                        {attachedThumbs.map((src, idx) => (
                          <img
                            key={idx}
                            src={src}
                            alt=""
                            className="size-4 rounded-full border border-[#0D1017] object-cover"
                          />
                        ))}
                      </span>
                    )}
                    <span className="whitespace-nowrap">
                      {attachedThumbs.length > 0
                        ? 'Continue Sample Video'
                        : !isSignedIn
                          ? 'Try 1 Sample Video'
                          : hasFreeTrial
                            ? 'Generate Sample Video'
                            : 'Quick Create UGC'}
                    </span>
                    <span className="rounded-full bg-[#D5FF40] px-2 py-0.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[#08090C] shadow-[0_0_10px_rgba(213,255,64,0.35)]">
                      {!isSignedIn || hasFreeTrial ? 'FREE' : 'OPEN'}
                    </span>
                    <ChevronUp className="size-3.5 text-white/70" />
                  </motion.button>
                </motion.div>
              ) : (
                <motion.div
                  key="expanded-chat-bar"
                  initial={{ opacity: 0, y: 26, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 22, scale: 0.97 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className="pointer-events-auto relative mx-auto w-full max-w-[900px]"
                >
                  {/* Floating Top Status + Step-by-Step Guide Strip */}
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 px-1.5">
                    <div className="inline-flex max-w-[calc(100%-34px)] items-center gap-2 rounded-full border border-[#D5FF40]/35 bg-[#0E1119]/95 px-3 py-1 shadow-[0_6px_18px_rgba(0,0,0,0.72)] backdrop-blur-md">
                      <span className="size-1.5 shrink-0 rounded-full bg-[#D5FF40] animate-pulse" aria-hidden="true" />
                      <span className="shrink-0 font-mono text-[9.5px] font-bold uppercase tracking-[0.13em] text-[#D5FF40]">
                        {!isSignedIn ? '1 Free Trial Video' : hasFreeTrial ? 'Free Trial Active' : 'Quick Create'}
                      </span>
                      <span className="truncate text-[10.5px] font-medium text-white/80">
                        · {guideMessage}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setLangMenuOpen(false);
                        setMinimized(true);
                      }}
                      aria-label="Minimize Create Now bar"
                      className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#10131C]/90 text-white/60 transition hover:text-white cursor-pointer"
                    >
                      <ChevronDown className="size-3.5" />
                    </button>
                  </div>

              {/* Validation / Step Nudge Banner */}
              <AnimatePresence>
                {stepHint && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="mb-1.5 flex items-center justify-between gap-2 rounded-xl border border-[#D5FF40]/45 bg-[#19200E]/95 px-3 py-1.5 text-[11.5px] font-medium text-[#EAFF8A] shadow-lg backdrop-blur-md"
                  >
                    <span>{stepHint}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleLoadSamplePreset}
                        className="rounded-lg bg-[#D5FF40] px-2 py-0.5 text-[10.5px] font-bold text-[#08090C] hover:brightness-105 cursor-pointer"
                      >
                        Try Sample
                      </button>
                      <button
                        type="button"
                        onClick={() => setStepHint('')}
                        aria-label="Dismiss hint"
                        className="text-white/60 hover:text-white cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Compact 3D Beveled Obsidian Chat Box: Left 2-Row Guided Composer + Right Full-Height Generate Button */}
              <div className="relative rounded-2xl border border-white/[0.15] border-b-white/[0.06] bg-gradient-to-b from-[#1B202C] via-[#12151E] to-[#0A0C12] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),inset_0_-2px_0_rgba(0,0,0,0.65),0_24px_64px_rgba(0,0,0,0.9),0_0_28px_rgba(213,255,64,0.12)] backdrop-blur-2xl">
                {/* Top specular glass rim */}
                <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />

                <div className="flex flex-col sm:flex-row sm:items-stretch gap-2">
                  {/* LEFT COLUMN: Top row numbered guided pills + Bottom row prompt input */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
                    {/* Top Row: Numbered Step-by-Step Pills (1. Image · 2. Location · 3. Selfie · Language · Ratio · Try Sample) */}
                    <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                      {/* STEP 1: Product / Subject Image Pill */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => productInputRef.current?.click()}
                          title={productImg ? `Image: ${productName}` : 'Step 1: Upload product or subject image'}
                          className={cn(
                            'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold leading-none transition active:scale-95 cursor-pointer',
                            productImg
                              ? 'border-[#D5FF40]/60 bg-[#1A2210] text-[#D5FF40]'
                              : currentStep === 1
                                ? 'border-[#D5FF40]/65 bg-[#182012] text-white shadow-[0_0_14px_rgba(213,255,64,0.22)] hover:border-[#D5FF40]'
                                : 'border-white/[0.11] bg-[#161A25] text-white/85 hover:border-[#D5FF40]/45'
                          )}
                        >
                          {productImg ? (
                            <img
                              src={productImg}
                              alt="Uploaded subject"
                              className="size-4 rounded object-cover border border-white/20"
                            />
                          ) : (
                            <Mini3DProductIcon className="size-4 shrink-0" />
                          )}
                          <span className="whitespace-nowrap">
                            {productImg ? '1. Image ✓' : '1. Add Image'}
                          </span>
                        </button>
                        {productImg && (
                          <button
                            type="button"
                            onClick={() => {
                              setProductImg(null);
                              setProductName('');
                            }}
                            aria-label="Remove product photo"
                            className="absolute -top-1 -right-1 grid size-3.5 place-items-center rounded-full bg-[#08090C] border border-white/25 text-white/80 hover:bg-rose-500 hover:text-white cursor-pointer"
                          >
                            <X className="size-2" />
                          </button>
                        )}
                      </div>

                      {/* STEP 2: Location / Background Pill */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => locationInputRef.current?.click()}
                          title={
                            locationImg
                              ? `Location: ${locationName}`
                              : 'Step 2: Upload a location or background photo'
                          }
                          className={cn(
                            'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold leading-none transition active:scale-95 cursor-pointer',
                            locationImg
                              ? 'border-amber-400/60 bg-[#241B0E] text-amber-200'
                              : productImg && !locationImg
                                ? 'border-amber-400/55 bg-[#1F1910] text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.18)] hover:border-amber-300'
                                : 'border-dashed border-white/[0.15] bg-[#141822] text-white/80 hover:border-amber-400/45 hover:text-white'
                          )}
                        >
                          {locationImg ? (
                            <img
                              src={locationImg}
                              alt="Uploaded location"
                              className="size-4 rounded object-cover border border-white/20"
                            />
                          ) : (
                            <MiniLocationIcon className="size-3.5 shrink-0" />
                          )}
                          <span className="whitespace-nowrap">
                            {locationImg ? '2. Location ✓' : '2. Location'}
                          </span>
                        </button>
                        {locationImg && (
                          <button
                            type="button"
                            onClick={() => {
                              setLocationImg(null);
                              setLocationName('');
                            }}
                            aria-label="Remove location photo"
                            className="absolute -top-1 -right-1 grid size-3.5 place-items-center rounded-full bg-[#08090C] border border-white/25 text-white/80 hover:bg-rose-500 hover:text-white cursor-pointer"
                          >
                            <X className="size-2" />
                          </button>
                        )}
                      </div>

                      {/* STEP 3: Creator Selfie (Optional — uses AI Creator if skipped) */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => selfieInputRef.current?.click()}
                          title={selfieImg ? `Selfie: ${selfieName}` : 'Step 3 (Optional): Upload creator selfie or let AI cast a creator'}
                          className={cn(
                            'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold leading-none transition active:scale-95 cursor-pointer',
                            selfieImg
                              ? 'border-sky-400/55 bg-[#10202C] text-sky-200'
                              : 'border-white/[0.11] bg-[#161A25] text-white/80 hover:border-sky-400/45 hover:text-white'
                          )}
                        >
                          {selfieImg ? (
                            <img
                              src={selfieImg}
                              alt="Uploaded selfie"
                              className="size-4 rounded object-cover border border-white/20"
                            />
                          ) : (
                            <MiniSelfieIcon className="size-4 shrink-0" />
                          )}
                          <span className="whitespace-nowrap">
                            {selfieImg ? '3. Selfie ✓' : '3. Selfie'}
                          </span>
                          {!selfieImg && (
                            <span className="hidden md:inline text-[9px] font-normal text-sky-300/70">or AI</span>
                          )}
                        </button>
                        {selfieImg && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelfieImg(null);
                              setSelfieName('');
                            }}
                            aria-label="Remove selfie"
                            className="absolute -top-1 -right-1 grid size-3.5 place-items-center rounded-full bg-[#08090C] border border-white/25 text-white/80 hover:bg-rose-500 hover:text-white cursor-pointer"
                          >
                            <X className="size-2" />
                          </button>
                        )}
                      </div>

                      {/* 4. Language Selector (Default: English) */}
                      <div ref={langRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setLangMenuOpen((prev) => !prev)}
                          title={`Language: ${activeLangObj.label}`}
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.11] bg-[#161A25] px-2 text-[11px] font-semibold leading-none text-white/85 transition hover:border-white/25 cursor-pointer"
                        >
                          <Globe className="size-3.5 text-[#D5FF40] shrink-0" />
                          <span className="max-w-[62px] truncate">{activeLangObj.label}</span>
                          <ChevronDown className="size-2.5 text-white/50 shrink-0" />
                        </button>

                        {langMenuOpen && (
                          <div className="absolute bottom-full left-0 mb-2 z-50 w-44 rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.92)] backdrop-blur-2xl">
                            <div className="px-2.5 pt-0.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-white/45">
                              Spoken Language
                            </div>
                            <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-0.5">
                              {LANGUAGE_OPTIONS.map((opt) => {
                                const active = language === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => {
                                      setLanguage(opt.id);
                                      setLangMenuOpen(false);
                                    }}
                                    className={cn(
                                      'w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-[11px] font-semibold transition cursor-pointer',
                                      active
                                        ? 'bg-[#D5FF40] text-[#08090C]'
                                        : 'text-white/80 hover:bg-white/[0.06] hover:text-white'
                                    )}
                                  >
                                    <span>
                                      {opt.flag} {opt.label}
                                    </span>
                                    {active && <Check className="size-3" />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 5. Aspect Ratio Symbol-Only Click-to-Cycle Button (Default 9:16) */}
                      <motion.button
                        type="button"
                        onClick={handleCycleRatio}
                        whileTap={{ scale: 0.86 }}
                        aria-label={`Aspect ratio: ${activeRatio.title}. Click to switch ratio`}
                        title={`${activeRatio.title} — click to switch`}
                        className="relative grid size-7 place-items-center overflow-hidden rounded-lg border border-white/[0.12] bg-[#161A25] text-white/90 transition hover:border-[#D5FF40]/55 hover:text-[#D5FF40] cursor-pointer"
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.span
                            key={activeRatio.id}
                            initial={{ opacity: 0, scale: 0.55, rotate: -35 }}
                            animate={{ opacity: 1, scale: 1, rotate: 0 }}
                            exit={{ opacity: 0, scale: 0.55, rotate: 35 }}
                            transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                            className="grid place-items-center"
                          >
                            <RatioFrameSymbol ratio={activeRatio.id} />
                          </motion.span>
                        </AnimatePresence>
                      </motion.button>

                      {/* Quick 1-Click Sample Preset for instant testing */}
                      {!productImg && (
                        <button
                          type="button"
                          onClick={handleLoadSamplePreset}
                          title="Load a sample product & creator to test the free video flow in 1 click"
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2 text-[10.5px] font-medium text-[#D5FF40]/90 transition hover:border-[#D5FF40]/40 hover:bg-[#D5FF40]/10 cursor-pointer"
                        >
                          <Wand2 className="size-3 shrink-0" />
                          <span className="whitespace-nowrap">Try Sample</span>
                        </button>
                      )}
                    </div>

                    {/* Bottom Row: Step-Guided Prompt Input */}
                    <input
                      ref={promptInputRef}
                      type="text"
                      value={prompt}
                      onFocus={() => setInputFocused(true)}
                      onBlur={() => setInputFocused(false)}
                      onChange={(e) => {
                        setPrompt(e.target.value);
                        if (stepHint) setStepHint('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleGenerateClick();
                        }
                      }}
                      placeholder={
                        !productImg
                          ? 'Upload creator & product above, or describe your UGC video...'
                          : 'Add style/script direction (optional) → Press Enter to generate video...'
                      }
                      className="h-9 w-full min-w-0 rounded-xl border border-white/[0.09] bg-black/40 px-3 text-[12.5px] sm:text-[13px] text-white placeholder:text-white/40 outline-none transition focus:border-[#D5FF40]/50"
                    />
                  </div>

                  {/* RIGHT COLUMN: Full-Inner-Height Rectangular 3D Free Trial CTA Button */}
                  <button
                    type="button"
                    onClick={handleGenerateClick}
                    title={
                      hasFreeTrial || !isSignedIn
                        ? 'Create your Free Sample Video in ZeroLens Studio'
                        : 'Open in UGC Studio to generate video'
                    }
                    className="group relative inline-flex min-h-[42px] sm:self-stretch sm:min-w-[192px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border border-[#F0FF9E]/80 bg-gradient-to-b from-[#EBFF80] via-[#D5FF40] to-[#98C90E] px-4 py-1.5 sm:px-5 text-[#07090B] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.78),0_4px_0_#5D7D05,0_12px_30px_rgba(213,255,64,0.38)] transition-all duration-150 hover:brightness-105 hover:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.85),0_4px_0_#5D7D05,0_16px_38px_rgba(213,255,64,0.52)] active:translate-y-[2px] active:shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_2px_0_#5D7D05,0_6px_16px_rgba(213,255,64,0.28)] cursor-pointer"
                    style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                  >
                    {/* Subtle metallic sheen sweep */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%]"
                    />
                    <span className="relative z-10 inline-flex items-center gap-1.5 text-[12.5px] sm:text-[13.5px] font-extrabold tracking-[-0.015em] leading-tight">
                      <Sparkles className="size-3.5 shrink-0 text-[#07090B]" strokeWidth={2.4} />
                      <span className="whitespace-nowrap">
                        {!isSignedIn || hasFreeTrial
                          ? 'Create Free Video'
                          : 'Generate Video'}
                      </span>
                      <ArrowRight
                        className="size-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                        strokeWidth={2.5}
                      />
                    </span>
                    <span className="relative z-10 mt-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#07090B]/75">
                      {!isSignedIn || hasFreeTrial
                        ? '1 Free Trial Video · 0₹'
                        : 'Studio · Uses Shorts'}
                    </span>
                  </button>
                </div>
              </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
