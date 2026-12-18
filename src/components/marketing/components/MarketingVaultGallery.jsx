import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Layers, Image as ImageIcon, Wand2, Sparkles, ArrowRight, Zap
} from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '../../../lib/utils';
import CoinIcon from '../../common/CoinIcon';
import {
  LOADING_MESSAGES_DEFAULT,
  LOADING_MESSAGES_REALESTATE
} from '../marketingConstants';
import { CyclingLoadingText } from './CyclingLoadingText';

function parseRatioWeight(ratioStr) {
  if (!ratioStr || typeof ratioStr !== 'string') return 1;
  const parts = ratioStr.split('/').map(Number);
  if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
    // Height relative to unit column width (clamped to avoid extreme distortion)
    return Math.min(2.2, Math.max(0.35, parts[1] / parts[0]));
  }
  return 1;
}

export function MarketingVaultGallery({ studio }) {
  const {
    showTemplatePanel,
    showGeneratorPanel,
    setShowGeneratorPanel,
    setShowTemplatePanel,
    workspaceMode,
    userCredits,
    adsAspectRatio,
    upscalingItems = {},
    getAspectRatio,
    openZoom,
    selectedTemplate,
    isGenerating,
    generationHistory,
    imageSize,
    activeCategory
  } = studio;

  const gridContainerRef = useRef(null);
  const [columnCount, setColumnCount] = useState(3);
  const hasHistory = generationHistory.length > 0;

  useEffect(() => {
    const el = gridContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateCols = (width) => {
      if (width >= 1120) setColumnCount(5);
      else if (width >= 820) setColumnCount(4);
      else if (width >= 540) setColumnCount(3);
      else setColumnCount(2);
    };
    updateCols(el.clientWidth);
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w) updateCols(w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasHistory]);

  const generatingAspect = workspaceMode === 'ads-studio'
    ? getAspectRatio(adsAspectRatio)
    : ((Object.keys(upscalingItems).length > 0 && generationHistory.find(i => upscalingItems[i.url]))
        ? getAspectRatio(generationHistory.find(i => upscalingItems[i.url]))
        : getAspectRatio(imageSize));

  const masonryColumns = useMemo(() => {
    const cols = Array.from({ length: columnCount }, () => []);
    const heights = new Array(columnCount).fill(0);

    if (isGenerating) {
      cols[0].push({ kind: 'loading', aspect: generatingAspect });
      heights[0] += parseRatioWeight(generatingAspect);
    }

    generationHistory.forEach((item, idx) => {
      const aspect = getAspectRatio(item);
      let targetCol = 0;
      for (let c = 1; c < columnCount; c++) {
        if (heights[c] < heights[targetCol]) targetCol = c;
      }
      cols[targetCol].push({ kind: 'asset', item, idx, aspect });
      heights[targetCol] += parseRatioWeight(aspect);
    });

    return cols;
  }, [columnCount, isGenerating, generatingAspect, generationHistory, getAspectRatio]);

  return (
    <div className={cn(
                    "flex-1 flex flex-col bg-neutral-950 min-w-0 h-full relative overflow-hidden transition-colors duration-200",
                    (showTemplatePanel || showGeneratorPanel) ? "hidden md:flex" : "flex"
                )}>
                    {/* Vault Header Bar */}
                    <div className={cn(
                        "h-12 border-b border-white/[0.08] px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0 bg-neutral-950/90 backdrop-blur-md",
                        workspaceMode === 'marketing' && "md:h-[61px] marketing-vault-header"
                    )}>
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => { setShowGeneratorPanel(true); setShowTemplatePanel(false); }}
                              className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11.5px] font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06] active:translate-y-[2px] transition-all cursor-pointer shrink-0"
                            >
                              <span>← Studio</span>
                            </button>
                            <Layers className="hidden md:block size-4 text-neutral-400" />
                            <h2 className="hidden md:block text-xs font-semibold tracking-tight text-neutral-100 text-balance">Gallery</h2>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.07] text-neutral-400 tabular-nums">
                                {generationHistory.length}
                            </span>
                        </div>
                        {selectedTemplate && (
                            <span className="ml-auto text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#c8f135]/10 border border-[#c8f135]/25 text-[#c8f135] truncate max-w-[180px]">
                                {selectedTemplate.name}
                            </span>
                        )}
                        {workspaceMode === 'marketing' && (
                            <span title="Available Coins balance" className="hidden md:inline-flex items-center gap-1.5 shrink-0 rounded-xl border border-amber-400/25 bg-neutral-900 px-3 py-2 text-xs font-semibold tabular-nums text-amber-300">
                                <CoinIcon size={15} />
                                {userCredits} Coins
                            </span>
                        )}
                    </div>

                    {/* Vault Grid */}
                    <div className="marketing-vault-grid flex-1 overflow-y-auto bg-neutral-950 custom-scrollbar p-3 sm:p-4" style={{ minHeight: 0 }}>
                                {isGenerating && generationHistory.length === 0 ? (
                                    <div className="w-full h-full flex flex-col items-center justify-center gap-4 min-h-[300px]">
                                        <div className="relative size-14">
                                            <div className="absolute inset-0 rounded-full border-2 border-white/10" />
                                            <div className="absolute inset-0 rounded-full border-2 border-t-[#c8f135] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                                            <Wand2 className="absolute inset-0 m-auto size-5 text-[#c8f135]" />
                                        </div>
                                        <CyclingLoadingText messages={activeCategory === 'realestate' ? LOADING_MESSAGES_REALESTATE : LOADING_MESSAGES_DEFAULT} />
                                    </div>
                                ) : generationHistory.length > 0 ? (
                                    <div ref={gridContainerRef} className="flex items-start gap-3 w-full">
                                        {masonryColumns.map((col, colIdx) => (
                                            <div key={colIdx} className="flex-1 min-w-0 flex flex-col gap-3">
                                                {col.map((entry) => {
                                                    if (entry.kind === 'loading') {
                                                        return (
                                                            <div
                                                                key="generating-placeholder"
                                                                className="w-full rounded-xl border border-[#c8f135]/25 bg-neutral-900/90 flex flex-col items-center justify-center gap-2 relative overflow-hidden"
                                                                style={{
                                                                    aspectRatio: entry.aspect,
                                                                    maxHeight: 'min(72vh, 520px)'
                                                                }}
                                                            >
                                                                <div className="relative size-8">
                                                                    <div className="absolute inset-0 rounded-full border-2 border-white/10" />
                                                                    <div className="absolute inset-0 rounded-full border-2 border-t-[#c8f135] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                                                                    <Wand2 className="absolute inset-0 m-auto size-3.5 text-[#c8f135]" />
                                                                </div>
                                                                <span className="text-[11px] text-[#c8f135] font-medium">Generating</span>
                                                            </div>
                                                        );
                                                    }
                                                    const { item, idx, aspect } = entry;
                                                    return (
                                                        <motion.button
                                                            type="button"
                                                            key={item.ts || idx}
                                                            initial={{ opacity: 0, scale: 0.96 }}
                                                            animate={{ opacity: 1, scale: 1 }}
                                                            transition={{ duration: 0.18, ease: 'easeOut' }}
                                                            className="relative rounded-xl overflow-hidden w-full bg-neutral-900 flex items-center justify-center border border-white/[0.08] hover:border-white/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                                                            style={{ aspectRatio: aspect, maxHeight: 'min(72vh, 520px)' }}
                                                            onClick={() => openZoom(item.url)}
                                                            aria-label={`Open generated asset ${idx + 1}`}
                                                        >
                                                            {item.type === 'video'
                                                                ? <video src={item.url} className="w-full h-full object-cover" autoPlay loop playsInline muted />
                                                                : <img src={item.url} alt={`Generated asset ${idx + 1}`} className="w-full h-full object-cover" />
                                                            }
                                                        </motion.button>
                                                    );
                                                })}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="relative w-full h-full min-h-[420px] flex flex-col items-center justify-center px-5 py-10 text-center select-none overflow-hidden rounded-3xl bg-gradient-to-b from-[#111520] via-[#0A0D14] to-[#06080C] border border-white/[0.08] shadow-[0_24px_70px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.1)]">
                                        {/* 3D Studio Ambient Spotlight & Perspective Floor Grid */}
                                        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
                                            <div
                                                className="absolute -top-24 left-1/2 -translate-x-1/2 w-[620px] h-[260px] rounded-full opacity-75"
                                                style={{
                                                    background:
                                                        'radial-gradient(ellipse at center, rgba(213,255,64,0.14) 0%, rgba(244,63,94,0.05) 45%, transparent 72%)',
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

                                        <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center">
                                            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#121622] border border-[#D5FF40]/35 shadow-[0_6px_20px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)]">
                                                <Sparkles className="size-3.5 text-[#D5FF40]" />
                                                <span className="text-[11px] font-bold tracking-wide text-[#D5FF40]">
                                                    {workspaceMode === 'ads-studio' ? 'Performance Ads Engine' : 'Campaign & Carousel Engine'}
                                                </span>
                                            </div>

                                            <h1 className="mt-4 text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.1] text-white text-balance">
                                                {workspaceMode === 'ads-studio' ? (
                                                    <>
                                                        Launch High-Converting
                                                        <span className="block text-[#D5FF40] mt-1">Ad Creatives in Seconds.</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        Design Campaigns That
                                                        <span className="block text-[#D5FF40] mt-1">Stop The Scroll.</span>
                                                    </>
                                                )}
                                            </h1>

                                            <p className="mt-3.5 text-sm sm:text-base font-medium text-[#D1D5DB] max-w-xl leading-relaxed text-pretty">
                                                {selectedTemplate
                                                    ? `Template ready: ${selectedTemplate.name}. Customize your brand references and generate agency-grade visuals.`
                                                    : 'Turn product photos, brand logos, and hooks into multi-slide carousels, flash promos, and studio-grade ad sets.'}
                                            </p>

                                            <div className="mt-6 w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
                                                {[
                                                    { num: '01', title: 'Add Brand & Product', sub: 'Upload photos, logo & palette' },
                                                    { num: '02', title: 'Choose Format & Hook', sub: 'Carousel, promo, or ad batch' },
                                                    { num: '03', title: 'Publish Ready Assets', sub: 'Crisp high-res campaign visuals' },
                                                ].map((step, idx) => (
                                                    <div
                                                        key={step.num}
                                                        className="p-3.5 rounded-2xl bg-gradient-to-b from-[#161B28] to-[#0D1018] border border-white/[0.09] shadow-[0_5px_0_#06080D,0_14px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.09)]"
                                                    >
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[11px] font-mono font-bold text-[#D5FF40] tabular-nums">
                                                                {step.num}
                                                            </span>
                                                            {idx < 2 && <ArrowRight className="size-3.5 text-white/25 hidden sm:block" />}
                                                        </div>
                                                        <p className="mt-1.5 text-xs font-bold text-white">{step.title}</p>
                                                        <p className="mt-0.5 text-[11px] text-[#8E95A8]">{step.sub}</p>
                                                    </div>
                                                ))}
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => setShowTemplatePanel(true)}
                                                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-b from-[#E5FF73] via-[#D5FF40] to-[#BCE826] hover:brightness-105 text-[#090B0F] border-t border-white/65 shadow-[0_4px_0_#6E8B10,0_14px_30px_rgba(213,255,64,0.25)] active:translate-y-[2px] text-xs font-extrabold transition-all cursor-pointer"
                                            >
                                                <Layers className="size-4" />
                                                <span>Browse Templates</span>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                </div>

  );
}
