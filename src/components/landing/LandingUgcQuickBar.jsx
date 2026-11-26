import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronDown, Globe, Sparkles, X } from 'lucide-react';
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

export default function LandingUgcQuickBar({ visible = false, onSubmit }) {
  const [minimized, setMinimized] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [language, setLanguage] = useState('en-US');
  const [ratioIdx, setRatioIdx] = useState(0); // Default 0 => '9:16'
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const [productImg, setProductImg] = useState(null);
  const [productName, setProductName] = useState('');
  const [selfieImg, setSelfieImg] = useState(null);
  const [selfieName, setSelfieName] = useState('');
  const [locationImg, setLocationImg] = useState(null);
  const [locationName, setLocationName] = useState('');

  const productInputRef = useRef(null);
  const selfieInputRef = useRef(null);
  const locationInputRef = useRef(null);
  const langRef = useRef(null);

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

  const activeLangObj = LANGUAGE_OPTIONS.find((l) => l.id === language) || LANGUAGE_OPTIONS[0];
  const activeRatio = RATIO_CYCLE[ratioIdx] || RATIO_CYCLE[0];

  const handleCycleRatio = () => {
    setRatioIdx((prev) => (prev + 1) % RATIO_CYCLE.length);
  };

  const handleGenerateClick = () => {
    onSubmit?.({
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
      durationSec: 8,
      mode: 'talking_ugc_8s',
    });
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 34, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 28, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28, mass: 0.78 }}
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

          {minimized ? (
            <div className="mx-auto flex w-fit justify-center">
              <button
                type="button"
                onClick={() => setMinimized(false)}
                className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/45 bg-gradient-to-b from-[#1B202C] to-[#0C0E14] px-4 py-2 text-xs font-bold text-white shadow-[0_14px_40px_rgba(0,0,0,0.85),0_0_20px_rgba(213,255,64,0.2)] transition hover:border-[#D5FF40] cursor-pointer"
                style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
              >
                <Sparkles className="size-3.5 text-[#D5FF40]" />
                <span>Create Now · Free 8s UGC</span>
              </button>
            </div>
          ) : (
            <div className="pointer-events-auto relative mx-auto w-full max-w-[880px]">
              {/* "Create Now" Floating 3D Tab sitting right above the chat bar */}
              <div className="mb-1 flex items-center justify-between px-1.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/30 bg-[#10131C]/95 px-2.5 py-0.5 shadow-[0_6px_18px_rgba(0,0,0,0.65)] backdrop-blur-md">
                  <span className="size-1.5 rounded-full bg-[#D5FF40] animate-pulse" aria-hidden="true" />
                  <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#D5FF40]">
                    Create Now
                  </span>
                  <span className="hidden sm:inline text-[10px] font-medium text-white/65">
                    · Sign in for 1 free 8s realistic talking UGC
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setMinimized(true)}
                  aria-label="Minimize Create Now bar"
                  className="inline-flex size-5 items-center justify-center rounded-full border border-white/10 bg-[#10131C]/90 text-white/55 transition hover:text-white cursor-pointer"
                >
                  <ChevronDown className="size-3" />
                </button>
              </div>

              {/* Compact 3D Beveled Obsidian Chat Box: Left 2-Row Composer + Right Full-Height Generate Button */}
              <div className="relative rounded-2xl border border-white/[0.15] border-b-white/[0.06] bg-gradient-to-b from-[#1B202C] via-[#12151E] to-[#0A0C12] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),inset_0_-2px_0_rgba(0,0,0,0.65),0_24px_64px_rgba(0,0,0,0.9),0_0_28px_rgba(213,255,64,0.12)] backdrop-blur-2xl">
                {/* Top specular glass rim */}
                <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />

                <div className="flex items-stretch gap-2">
                  {/* LEFT COLUMN: Top row compact low-height pills + Bottom row prompt input */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
                    {/* Top Row: Compact low-height pills (Product · Selfie · Location (opt) · Language · Ratio Symbol) */}
                    <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                      {/* 1. Product Pill */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => productInputRef.current?.click()}
                          title={productImg ? `Product: ${productName}` : 'Add product photo'}
                          className={cn(
                            'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold leading-none transition active:scale-95 cursor-pointer',
                            productImg
                              ? 'border-[#D5FF40]/55 bg-[#1A2210] text-[#D5FF40]'
                              : 'border-white/[0.11] bg-[#161A25] text-white/85 hover:border-[#D5FF40]/45'
                          )}
                        >
                          {productImg ? (
                            <img
                              src={productImg}
                              alt="Uploaded product"
                              className="size-4 rounded object-cover border border-white/20"
                            />
                          ) : (
                            <Mini3DProductIcon className="size-4 shrink-0" />
                          )}
                          <span className="whitespace-nowrap">{productImg ? 'Product ✓' : 'Product'}</span>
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

                      {/* 2. Selfie Pill */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => selfieInputRef.current?.click()}
                          title={selfieImg ? `Selfie: ${selfieName}` : 'Upload or take a selfie'}
                          className={cn(
                            'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold leading-none transition active:scale-95 cursor-pointer',
                            selfieImg
                              ? 'border-sky-400/55 bg-[#10202C] text-sky-200'
                              : 'border-white/[0.11] bg-[#161A25] text-white/85 hover:border-sky-400/45'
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
                          <span className="whitespace-nowrap">{selfieImg ? 'Selfie ✓' : 'Selfie'}</span>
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

                      {/* 3. Optional Location Pill */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => locationInputRef.current?.click()}
                          title={
                            locationImg
                              ? `Location: ${locationName}`
                              : 'Optional: upload a background/location photo'
                          }
                          className={cn(
                            'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold leading-none transition active:scale-95 cursor-pointer',
                            locationImg
                              ? 'border-amber-400/55 bg-[#241B0E] text-amber-200'
                              : 'border-dashed border-white/[0.13] bg-[#141822] text-white/70 hover:border-amber-400/45 hover:text-white/90'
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
                          <span className="whitespace-nowrap">{locationImg ? 'Location ✓' : 'Location'}</span>
                          {!locationImg && (
                            <span className="hidden sm:inline text-[9px] font-normal text-white/40">opt</span>
                          )}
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
                              Language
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
                    </div>

                    {/* Bottom Row: Sleek Compact Prompt Input */}
                    <input
                      type="text"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleGenerateClick();
                        }
                      }}
                      placeholder="Describe product or leave blank for 8s talking UGC..."
                      className="h-9 w-full min-w-0 rounded-xl border border-white/[0.09] bg-black/40 px-3 text-[12.5px] sm:text-[13px] text-white placeholder:text-white/40 outline-none transition focus:border-[#D5FF40]/50"
                    />
                  </div>

                  {/* RIGHT COLUMN: Full-Inner-Height Rectangular 3D Generate UGC Button */}
                  <button
                    type="button"
                    onClick={handleGenerateClick}
                    className="group relative inline-flex self-stretch min-w-[108px] sm:min-w-[158px] shrink-0 items-center justify-center gap-1.5 sm:gap-2 overflow-hidden rounded-xl border border-[#F0FF9E]/80 bg-gradient-to-b from-[#EBFF80] via-[#D5FF40] to-[#98C90E] px-3.5 sm:px-5 text-[12.5px] sm:text-[14.5px] font-extrabold tracking-[-0.015em] text-[#07090B] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.78),0_4px_0_#5D7D05,0_12px_30px_rgba(213,255,64,0.38)] transition-all duration-150 hover:brightness-105 hover:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.85),0_4px_0_#5D7D05,0_16px_38px_rgba(213,255,64,0.52)] active:translate-y-[2px] active:shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_2px_0_#5D7D05,0_6px_16px_rgba(213,255,64,0.28)] cursor-pointer"
                    style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                  >
                    {/* Subtle metallic sheen sweep */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%]"
                    />
                    <Sparkles className="relative z-10 size-4 shrink-0 text-[#07090B]" strokeWidth={2.4} />
                    <span className="relative z-10 whitespace-nowrap">Generate UGC</span>
                    <ArrowRight
                      className="relative z-10 hidden sm:block size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                      strokeWidth={2.5}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
