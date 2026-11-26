import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronDown, Globe, Sparkles, X } from 'lucide-react';
import { cn } from '../../lib/utils';

const LANGUAGE_OPTIONS = [
  { id: 'auto', label: 'Auto', flag: '✨', hint: 'Auto-detect language' },
  { id: 'en-US', label: 'English', flag: '🇺🇸', hint: 'English (US/Global)' },
  { id: 'hi-IN', label: 'Hindi', flag: '🇮🇳', hint: 'Hinglish / Hindi' },
  { id: 'es-ES', label: 'Spanish', flag: '🇪🇸', hint: 'Español' },
  { id: 'ta-IN', label: 'Tamil', flag: '🇮🇳', hint: 'தமிழ்' },
  { id: 'te-IN', label: 'Telugu', flag: '🇮🇳', hint: 'తెలుగు' },
  { id: 'kn-IN', label: 'Kannada', flag: '🇮🇳', hint: 'ಕನ್ನಡ' },
  { id: 'ar-AE', label: 'Arabic', flag: '🇦🇪', hint: 'العربية' },
  { id: 'fr-FR', label: 'French', flag: '🇫🇷', hint: 'Français' },
];

function detectBrowserLanguageLabel() {
  if (typeof navigator === 'undefined') return 'English';
  const lang = String(navigator.language || 'en-US').toLowerCase();
  if (lang.startsWith('hi')) return 'Hindi';
  if (lang.startsWith('es')) return 'Spanish';
  if (lang.startsWith('ta')) return 'Tamil';
  if (lang.startsWith('te')) return 'Telugu';
  if (lang.startsWith('kn')) return 'Kannada';
  if (lang.startsWith('ar')) return 'Arabic';
  if (lang.startsWith('fr')) return 'French';
  return 'English';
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

/* Bespoke lightweight 3D selfie portrait icon */
function Mini3DSelfieIcon({ className }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={`${uid}-head`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#0284C7" />
        </radialGradient>
      </defs>
      <rect x="4" y="4" width="24" height="24" rx="7" fill="#131926" stroke="rgba(165,243,252,0.35)" strokeWidth="1.2" />
      <circle cx="16" cy="13" r="4.2" fill={`url(#${uid}-head)`} />
      <path d="M9.5 24.5C10.3 20.2 12.8 18.6 16 18.6C19.2 18.6 21.7 20.2 22.5 24.5H9.5Z" fill={`url(#${uid}-head)`} />
      <circle cx="23.5" cy="8.5" r="2" fill="#D5FF40" />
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
  const [language, setLanguage] = useState('auto');
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [productImg, setProductImg] = useState(null);
  const [productName, setProductName] = useState('');
  const [selfieImg, setSelfieImg] = useState(null);
  const [selfieName, setSelfieName] = useState('');

  const productInputRef = useRef(null);
  const selfieInputRef = useRef(null);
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
      } else {
        setSelfieImg(dataUrl);
        setSelfieName(file.name || 'Selfie');
      }
    } catch {
      // Ignore file read errors gracefully
    }
  };

  const activeLangObj = LANGUAGE_OPTIONS.find((l) => l.id === language) || LANGUAGE_OPTIONS[0];
  const resolvedLangLabel =
    language === 'auto' ? `Auto (${detectBrowserLanguageLabel()})` : activeLangObj.label;

  const handleGenerateClick = () => {
    onSubmit?.({
      productDataUrl: productImg,
      productName,
      selfieDataUrl: selfieImg,
      selfieName,
      language: language === 'auto' ? detectBrowserLanguageLabel() : activeLangObj.label,
      languageCode: language,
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
            <div className="pointer-events-auto relative mx-auto w-full max-w-[820px]">
              {/* "Create Now" Floating 3D Tab sitting right above the chat bar */}
              <div className="mb-1.5 flex items-center justify-between px-1.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/30 bg-[#10131C]/95 px-2.5 py-1 shadow-[0_6px_18px_rgba(0,0,0,0.65)] backdrop-blur-md">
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
                  className="inline-flex size-6 items-center justify-center rounded-full border border-white/10 bg-[#10131C]/90 text-white/55 transition hover:text-white cursor-pointer"
                >
                  <ChevronDown className="size-3.5" />
                </button>
              </div>

              {/* Heavy-Weighted 3D Beveled Obsidian Chat Box */}
              <div className="relative rounded-2xl border border-white/[0.15] border-b-white/[0.06] bg-gradient-to-b from-[#1B202C] via-[#12151E] to-[#0A0C12] p-2 sm:p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),inset_0_-2px_0_rgba(0,0,0,0.65),0_24px_64px_rgba(0,0,0,0.9),0_0_28px_rgba(213,255,64,0.12)] backdrop-blur-2xl">
                {/* Top specular glass rim */}
                <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
                  {/* Left: 3D Product Upload + 3D Selfie Upload + Auto Language */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* 1. Product Upload Slot */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => productInputRef.current?.click()}
                        title={productImg ? `Product: ${productName}` : 'Add your product photo'}
                        className={cn(
                          'flex h-10 items-center gap-1.5 rounded-xl border px-2 text-left transition active:scale-95 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_12px_rgba(0,0,0,0.45)]',
                          productImg
                            ? 'border-[#D5FF40]/60 bg-[#1A2210] text-[#D5FF40]'
                            : 'border-white/[0.12] bg-[#161A25] text-white/85 hover:border-[#D5FF40]/45'
                        )}
                      >
                        {productImg ? (
                          <img
                            src={productImg}
                            alt="Uploaded product"
                            className="size-6 rounded-md object-cover border border-white/20"
                          />
                        ) : (
                          <Mini3DProductIcon className="size-6 shrink-0" />
                        )}
                        <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                          {productImg ? 'Product ✓' : 'Product'}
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
                          className="absolute -top-1.5 -right-1.5 grid size-4 place-items-center rounded-full bg-[#08090C] border border-white/25 text-white/80 hover:bg-rose-500 hover:text-white cursor-pointer"
                        >
                          <X className="size-2.5" />
                        </button>
                      )}
                    </div>

                    {/* 2. Selfie Upload Slot */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => selfieInputRef.current?.click()}
                        title={selfieImg ? `Selfie: ${selfieName}` : 'Take or upload a selfie'}
                        className={cn(
                          'flex h-10 items-center gap-1.5 rounded-xl border px-2 text-left transition active:scale-95 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_12px_rgba(0,0,0,0.45)]',
                          selfieImg
                            ? 'border-sky-400/60 bg-[#10202C] text-sky-200'
                            : 'border-white/[0.12] bg-[#161A25] text-white/85 hover:border-sky-400/45'
                        )}
                      >
                        {selfieImg ? (
                          <img
                            src={selfieImg}
                            alt="Uploaded selfie"
                            className="size-6 rounded-md object-cover border border-white/20"
                          />
                        ) : (
                          <Mini3DSelfieIcon className="size-6 shrink-0" />
                        )}
                        <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                          {selfieImg ? 'Selfie ✓' : 'Selfie'}
                        </span>
                      </button>
                      {selfieImg && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelfieImg(null);
                            setSelfieName('');
                          }}
                          aria-label="Remove selfie"
                          className="absolute -top-1.5 -right-1.5 grid size-4 place-items-center rounded-full bg-[#08090C] border border-white/25 text-white/80 hover:bg-rose-500 hover:text-white cursor-pointer"
                        >
                          <X className="size-2.5" />
                        </button>
                      )}
                    </div>

                    {/* 3. Auto Language Selector */}
                    <div ref={langRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setLangMenuOpen((prev) => !prev)}
                        title={`Language: ${resolvedLangLabel}`}
                        className="flex h-10 items-center gap-1 rounded-xl border border-white/[0.12] bg-[#161A25] px-2 text-[11px] font-semibold text-white/85 transition hover:border-white/25 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                      >
                        <Globe className="size-3.5 text-[#D5FF40] shrink-0" />
                        <span className="max-w-[54px] truncate">
                          {language === 'auto' ? 'Auto' : activeLangObj.label}
                        </span>
                      </button>

                      {langMenuOpen && (
                        <div className="absolute bottom-full left-0 mb-2 z-50 w-48 rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.92)] backdrop-blur-2xl">
                          <div className="px-2.5 pt-0.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-white/45">
                            Script Language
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
                                  {opt.id === 'auto' && !active && (
                                    <span className="text-[9px] text-white/45">Smart</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Center + Right: Prompt Input + Big 3D Generate UGC Button */}
                  <div className="flex min-w-0 flex-1 items-center gap-2">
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
                      placeholder="Describe product or leave blank for 8s talking UGC"
                      className="h-10 min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-black/35 px-3 text-[13px] text-white placeholder:text-white/40 outline-none transition focus:border-[#D5FF40]/50"
                    />

                    {/* Big Weighted 3D Rectangular Generate UGC Button on the Right */}
                    <button
                      type="button"
                      onClick={handleGenerateClick}
                      className="group relative inline-flex h-12 sm:h-[52px] shrink-0 items-center justify-center gap-2 overflow-hidden rounded-xl border border-[#F0FF9E]/75 bg-gradient-to-b from-[#EBFF80] via-[#D5FF40] to-[#98C90E] px-5 sm:px-7 text-[13px] sm:text-[14.5px] font-extrabold tracking-[-0.015em] text-[#07090B] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.78),0_5px_0_#5D7D05,0_14px_36px_rgba(213,255,64,0.42)] transition-all duration-150 hover:brightness-105 hover:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.85),0_5px_0_#5D7D05,0_18px_42px_rgba(213,255,64,0.55)] active:translate-y-[3px] active:shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_2px_0_#5D7D05,0_8px_18px_rgba(213,255,64,0.3)] cursor-pointer"
                      style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                    >
                      {/* Subtle metallic sheen sweep */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%]"
                      />
                      <Sparkles className="relative z-10 size-4 shrink-0 text-[#07090B]" strokeWidth={2.4} />
                      <span className="relative z-10 whitespace-nowrap">Generate UGC</span>
                      <ArrowRight className="relative z-10 size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1" strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

