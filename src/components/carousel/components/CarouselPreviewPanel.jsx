import React from 'react';
import {
  Download,
  Edit3,
  Maximize2,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  RefreshCw,
  Loader2,
  CheckCircle2,
  EyeOff,
  Flame,
  Target,
} from 'lucide-react';
import { cn } from '../../../lib/utils';

export function CarouselPreviewPanel({ studio }) {
  const {
    carouselData,
    slideImages,
    activeSlide,
    setActiveSlide,
    activeImg,
    hasImages,
    generating,
    progressText,
    progressStep,
    progressTotal,
    cancelGeneration,
    handleRetry,
    pendingApproval,
    handleApproveAllGpt,
    handleRegenerateAllGpt,
    currentQuality,
    editingSlide,
    setEditingSlide,
    slideForm,
    setSlideForm,
    handleSaveSlideEdit,
    handleRegenerateSlideImage,
    downloadAll,
    downloadCurrent,
    userProfile,
    showSlideEditor,
    setShowSlideEditor,
    editSlideHeadline,
    setEditSlideHeadline,
    editSlideSubheadline,
    setEditSlideSubheadline,
    editSlideBody,
    setEditSlideBody,
    editSlideDesign,
    setEditSlideDesign,
    saveSlideEdit,
    gptQueue,
    isGenerating,
    regenerateWithEditedPrompt,
    editingPrompt,
    setEditingPrompt,
    regenerateSlide,
    approveGptImages,
    rejectGptImages,
    setLightboxSlide,
  } = studio;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
                    <>
                        {/* Toolbar */}
                        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10 bg-black/30 shrink-0 flex-wrap gap-y-2">
                            <div className="flex items-center gap-2">
                                <span className="w-3 h-3 rounded-full shrink-0" style={{ background: carouselData.brand?.color || '#fff' }} />
                                <span className="text-[11px] font-black uppercase tracking-widest text-white/60">{carouselData.brand?.name}</span>
                                <span className="text-[10px] text-white/25">{slideImages.length} slides · 1080×1350</span>
                            </div>
                            <div className="ml-auto flex gap-2">
                                {/* Cancel button while generating */}
                                {isGenerating && !gptPending && (imageEngine === 'gpt-image' || imageEngine === 'nano-banana-2') && (
                                    <>
                                        <span className="flex items-center text-[10px] text-amber-400/70 font-black uppercase tracking-wider gap-1.5">
                                            <Loader2 className="w-3 h-3 animate-spin" />
                                            {genStatus || 'Generating…'}
                                        </span>
                                        <button
                                            onClick={cancelGeneration}
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-[10px] font-black uppercase tracking-wider hover:bg-red-500/25 transition-all">
                                            ✕ Cancel
                                        </button>
                                    </>
                                )}
                                {/* Retry button after failure */}
                                {!isGenerating && genFailedAt && (
                                    <>
                                        <span className="flex items-center text-[10px] text-red-400/70 font-black uppercase tracking-wider">
                                            Slide {genFailedAt.index + 1} failed
                                        </span>
                                        <button
                                            onClick={retryGeneration}
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] font-black uppercase tracking-wider hover:bg-amber-500/25 transition-all">
                                            <RefreshCw className="w-3 h-3" /> Retry
                                        </button>
                                        <button
                                            onClick={() => setGenFailedAt(null)}
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/15 text-white/60 text-[10px] font-black uppercase tracking-wider hover:text-white hover:bg-white/10 transition-all">
                                            ✕ Dismiss
                                        </button>
                                    </>
                                )}
                                {/* GPT Image approval buttons */}
                                {gptPending && (imageEngine === 'gpt-image' || imageEngine === 'nano-banana-2') && (
                                    <>
                                        <span className="flex items-center text-[10px] text-white/40 font-black uppercase tracking-wider">
                                            Slide {gptPending.index + 1}/{gptQueue.length} — approve?
                                        </span>
                                        {/* Quality Grade Badge */}
                                        {gptQueue[gptPending.index]?.quality && (
                                            <span className={cn(
                                                "flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider",
                                                gptQueue[gptPending.index].quality.grade === 'A' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                                                gptQueue[gptPending.index].quality.grade === 'B' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                                                gptQueue[gptPending.index].quality.grade === 'C' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                                                'bg-red-500/20 text-red-400 border border-red-500/30'
                                            )} title={gptQueue[gptPending.index].quality.issues.join('\n') || 'Quality check passed'}>
                                                {gptQueue[gptPending.index].quality.grade} · {gptQueue[gptPending.index].quality.score}%
                                            </span>
                                        )}
                                        <button
                                            onClick={regenSlide}
                                            disabled={isGenerating}
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/15 text-white/60 text-[10px] font-black uppercase tracking-wider hover:text-white hover:bg-white/10 transition-all disabled:opacity-40">
                                            <RefreshCw className="w-3 h-3" /> Redo
                                        </button>
                                        <button
                                            onClick={approveSlide}
                                            disabled={isGenerating}
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-[10px] font-black uppercase tracking-wider hover:scale-105 active:scale-95 transition-all disabled:opacity-50 shadow-lg shadow-emerald-900/30">
                                            ✓ Approve &amp; Next
                                        </button>
                                    </>
                                )}
                                {!gptPending && (
                                <button
                                    onClick={() => generateCarousel()}
                                    disabled={isGenerating}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 text-white text-[10px] font-black uppercase tracking-wider hover:scale-105 active:scale-95 transition-all disabled:opacity-50 shadow-lg shadow-pink-900/30">
                                    {isGenerating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                                    {isGenerating ? 'Generating…' : 'Regenerate'}
                                </button>
                                )}
                                <button
                                    onClick={downloadAll}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/15 text-white/60 text-[10px] font-black uppercase tracking-wider hover:text-white hover:bg-white/10 transition-all">
                                    <Download className="w-3 h-3" /> Download All
                                </button>
                                <button
                                    onClick={reset}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white/40 text-[10px] font-black uppercase tracking-wider hover:text-white hover:bg-white/10 transition-all">
                                    <RefreshCw className="w-3 h-3" /> New
                                </button>
                            </div>
                        </div>

                        {/* Thumbnail strip */}
                        <div className="flex gap-2 px-4 py-3 border-b border-white/8 overflow-x-auto no-scrollbar shrink-0">
                            {slideImages.map((slide) => (
                                <button
                                    key={slide.index}
                                    onClick={() => setActiveSlide(slide.index)}
                                    className={cn(
                                        'shrink-0 rounded-xl overflow-hidden border-2 transition-all hover:scale-105',
                                        activeSlide === slide.index
                                            ? 'border-pink-500 shadow-lg shadow-pink-900/40'
                                            : 'border-white/10 opacity-60 hover:opacity-100'
                                    )}>
                                    <div style={{ width: 64, aspectRatio: '4/5' }}>
                                        <img src={slide.url} className="w-full h-full object-contain bg-black" alt={`Slide ${slide.index + 1}`} />
                                    </div>
                                </button>
                            ))}
                            
                            {/* Generating placeholders */}
                            {isGenerating && gptQueue.length > 0 && (
                                <>
                                    {/* Show placeholder for current generating slide */}
                                    {gptPending === null && (
                                        <div className="shrink-0 rounded-xl overflow-hidden border-2 border-amber-500/50 bg-amber-500/10 flex items-center justify-center" style={{ width: 64, aspectRatio: '4/5' }}>
                                            <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />
                                        </div>
                                    )}
                                    {/* Show pending placeholders for remaining slides */}
                                    {Array.from({ length: Math.max(0, gptQueue.length - slideImages.length - (gptPending ? 1 : 0)) }).map((_, i) => (
                                        <div key={`pending-${i}`} className="shrink-0 rounded-xl overflow-hidden border-2 border-white/5 bg-white/5 flex items-center justify-center" style={{ width: 64, aspectRatio: '4/5' }}>
                                            <span className="text-white/20 text-[10px]">...</span>
                                        </div>
                                    ))}
                                </>
                            )}
                        </div>

                        {/* Active slide */}
                        <div className="flex-1 overflow-y-auto flex items-start justify-center p-6 custom-scrollbar">
                            <div className="flex gap-8 items-start max-w-3xl w-full">

                                {/* Phone frame */}
                                <div className="shrink-0" style={{ width: 320 }}>
                                    <div
                                        className="rounded-[28px] overflow-hidden border-2 border-white/15 shadow-2xl shadow-black/80 bg-black"
                                        style={{ aspectRatio: '4/5' }}>
                                        {activeImg
                                            ? <img src={activeImg} className="w-full h-full object-contain" alt={`Slide ${activeSlide + 1}`} />
                                            : isGenerating && gptQueue.length > 0
                                                ? <div className="w-full h-full bg-gradient-to-br from-[#1a0a2e] to-[#0a0a1e] flex flex-col items-center justify-center gap-4">
                                                    <div className="relative">
                                                        <Loader2 className="w-12 h-12 text-pink-500 animate-spin" />
                                                        <div className="absolute inset-0 flex items-center justify-center">
                                                            <span className="text-[10px] font-black text-white/60">{slideImages.length + 1}</span>
                                                        </div>
                                                    </div>
                                                    <div className="text-center">
                                                        <p className="text-sm font-black text-white/80">Generating…</p>
                                                        <p className="text-xs text-white/40 mt-1">
                                                            Slide {slideImages.length + 1} of {gptQueue.length}
                                                        </p>
                                                        <p className="text-[10px] text-white/30 mt-2 uppercase tracking-wider">
                                                            {imageEngine === 'gpt-image' ? 'GPT Image 2' : imageEngine === 'nano-banana-2' ? 'Nano Banana 2' : 'HTML Render'}
                                                        </p>
                                                    </div>
                                                    {/* Progress bar */}
                                                    <div className="w-32 h-1 bg-white/10 rounded-full overflow-hidden">
                                                        <div 
                                                            className="h-full bg-gradient-to-r from-pink-500 to-orange-500 transition-all duration-300"
                                                            style={{ width: `${((slideImages.length) / gptQueue.length) * 100}%` }}
                                                        />
                                                    </div>
                                                  </div>
                                                : <div className="w-full h-full bg-gradient-to-br from-[#1a0a2e] to-[#0a0a1e] flex items-center justify-center">
                                                    <Loader2 className="w-8 h-8 text-white/20 animate-spin" />
                                                  </div>
                                        }
                                    </div>
                                    {/* Prev / dot nav / Next */}
                                    <div className="flex justify-between items-center mt-3">
                                        <button
                                            onClick={() => setActiveSlide(p => Math.max(0, p - 1))}
                                            disabled={activeSlide === 0}
                                            className="p-2 rounded-full bg-white/5 border border-white/10 text-white/40 hover:text-white disabled:opacity-20 transition-all">
                                            <ChevronLeft className="w-4 h-4" />
                                        </button>
                                        <div className="flex gap-1 items-center">
                                            {slideImages.map((_, pi) => (
                                                <button
                                                    key={pi}
                                                    onClick={() => setActiveSlide(pi)}
                                                    className={cn('rounded-full transition-all',
                                                        pi === activeSlide ? 'w-5 h-1.5 bg-pink-400' : 'w-1.5 h-1.5 bg-white/20 hover:bg-white/40'
                                                    )} />
                                            ))}
                                        </div>
                                        <button
                                            onClick={() => setActiveSlide(p => Math.min(slideImages.length - 1, p + 1))}
                                            disabled={activeSlide === slideImages.length - 1}
                                            className="p-2 rounded-full bg-white/5 border border-white/10 text-white/40 hover:text-white disabled:opacity-20 transition-all">
                                            <ChevronRight className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Slide info panel */}
                                <div className="flex-1 space-y-4 pt-2 min-w-0">
                                    {(() => {
                                        // Find the slide data by index
                                        const slideData = carouselData.slides[activeSlide] || carouselData.slides[0];
                                        const isCTA     = activeSlide === slideImages.length - 1;
                                        return (
                                            <>
                                                <div>
                                                    <p className="text-[9px] text-pink-400/60 font-black uppercase tracking-[0.3em] mb-1">
                                                        Slide {activeSlide + 1} of {slideImages.length}
                                                        {isCTA ? ' · CTA' : ` · ${slideData?.id || ''}`}
                                                    </p>
                                                    <p className="text-white font-black text-lg leading-tight">
                                                        {isCTA
                                                            ? carouselData.brand?.ctaHeadline
                                                            : (slideData?.headline || carouselData.brand?.hook)}
                                                    </p>
                                                    <p className="text-white/40 text-xs mt-1">
                                                        {isCTA
                                                            ? carouselData.brand?.ctaBody
                                                            : slideData?.body}
                                                    </p>
                                                </div>

                                                {/* GPT Prompt */}
{(imageEngine === 'gpt-image' || imageEngine === 'nano-banana-2') && (
<div className="bg-[#0a0a1a] border border-pink-500/20 rounded-xl p-3 space-y-2">
    <div className="flex items-center justify-between">
        <p className="text-[9px] text-pink-400/70 font-black uppercase tracking-[0.2em]">GPT Prompt</p>
        <button onClick={() => { const p = gptQueue?.[activeSlide]?.prompt || ''; setEditingPrompt(p); setShowPromptEditor(!showPromptEditor); }}
            className="p-1 rounded text-white/25 hover:text-pink-400 hover:bg-white/5 transition-all"><Edit3 className="w-3 h-3" /></button>
    </div>
    {showPromptEditor && (
        <div className="space-y-2">
            <textarea value={editingPrompt} onChange={e => setEditingPrompt(e.target.value)} rows={5}
                className="w-full bg-black/50 border border-pink-500/30 rounded-lg px-3 py-2 text-[11px] text-white/80 font-mono resize-y outline-none focus:border-pink-500/60"
                placeholder="Edit prompt…" />
            <button onClick={regenerateWithEditedPrompt} disabled={isGenerating || !editingPrompt.trim()}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gradient-to-r from-pink-500 to-orange-500 text-white text-[10px] font-black uppercase tracking-wider hover:scale-105 transition-all disabled:opacity-40">
                <Sparkles className="w-3 h-3" /> Regenerate
            </button>
        </div>
    )}
    {!showPromptEditor && (
        <p className="text-white/40 text-[10px] leading-relaxed font-mono line-clamp-3">
            {gptQueue?.[activeSlide]?.prompt || 'No prompt'}
        </p>
    )}
</div>
)}

{/* Brand system info */}
                                                <div className="bg-white/[0.03] border border-white/8 rounded-xl p-3 space-y-2">
                                                    <p className="text-[9px] text-white/25 font-black uppercase tracking-[0.2em]">Brand System</p>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="w-4 h-4 rounded-full border border-white/10 shrink-0" style={{ background: carouselData.brand?.color }} />
                                                        <span className="text-white/40 text-[11px]">{carouselData.brand?.color}</span>
                                                        <span className="text-white/20 text-[11px]">·</span>
                                                        <span className="text-white/40 text-[11px] capitalize">{carouselData.brand?.fontStyle || 'modern'}</span>
                                                        <span className="text-white/20 text-[11px]">·</span>
                                                        <span className="text-white/40 text-[11px]">@{carouselData.brand?.handle}</span>
                                                    </div>
                                                </div>

                                                <div className="flex gap-2 flex-wrap">
                                                    <button
                                                        onClick={() => activeImg && downloadSlide(activeImg, activeSlide)}
                                                        disabled={!activeImg}
                                                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 text-white text-[10px] font-black uppercase tracking-wider hover:scale-105 active:scale-95 transition-all disabled:opacity-30 shadow-md shadow-pink-900/30">
                                                        <Download className="w-3 h-3" /> Save PNG
                                                    </button>
                                                    <button
                                                        onClick={openSlideEditor}
                                                        disabled={!activeImg}
                                                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-[10px] font-black uppercase tracking-wider hover:bg-white/15 active:scale-95 transition-all disabled:opacity-30">
                                                        <Edit3 className="w-3 h-3" /> Edit Post
                                                    </button>
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>
                            </div>
                        </div>

                        {/* Slide Content Editor Modal */}
                        {showSlideEditor && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                                <div className="bg-[#0f0f1a] border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
                                    <div className="flex items-center justify-between mb-4">
                                        <p className="text-white font-black text-sm uppercase tracking-wider">Edit Slide Content</p>
                                        <button onClick={() => setShowSlideEditor(false)} className="p-1 rounded text-white/40 hover:text-white hover:bg-white/5">
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="text-[10px] text-white/40 font-bold uppercase tracking-wider mb-1.5 block">Headline</label>
                                            <textarea
                                                value={editingSlideHeadline}
                                                onChange={e => setEditingSlideHeadline(e.target.value)}
                                                rows={2}
                                                className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white resize-none outline-none focus:border-pink-500/50"
                                                placeholder="Enter headline..."
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] text-white/40 font-bold uppercase tracking-wider mb-1.5 block">Body Text</label>
                                            <textarea
                                                value={editingSlideBody}
                                                onChange={e => setEditingSlideBody(e.target.value)}
                                                rows={3}
                                                className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white resize-none outline-none focus:border-pink-500/50"
                                                placeholder="Enter body text..."
                                            />
                                        </div>
                                        <div className="flex gap-2 pt-2">
                                            <button
                                                onClick={saveSlideEdits}
                                                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 text-white text-[10px] font-black uppercase tracking-wider hover:scale-105 transition-all">
                                                <Check className="w-3 h-3" /> Save Changes
                                            </button>
                                            <button
                                                onClick={() => setShowSlideEditor(false)}
                                                className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/60 text-[10px] font-bold uppercase tracking-wider hover:bg-white/10 transition-all">
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>

                ) : isThinking ? (
                    /* ── Thinking / Brief drafting state ── */
                    <div className="flex-1 flex flex-col items-center justify-center gap-6">
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-xl shadow-indigo-950/55 animate-pulse">
                            <Bot className="w-8 h-8 text-white" />
                        </div>
                        <div className="text-center">
                            <p className="text-white font-black text-sm uppercase tracking-wider mb-2">AI Creative Director Thinking</p>
                            <p className="text-white/30 text-xs max-w-[280px] leading-relaxed">Analyzing your brand, brainstorming visual hooks, and scripting high-converting headlines…</p>
                        </div>
                        <div className="flex gap-2">
                            {[...Array(5)].map((_, i) => (
                                <div key={i} className="rounded-lg bg-white/5 border border-white/8 animate-pulse" style={{ width: 45, height: 45, animationDelay: `${i * 0.15}s` }} />
                            ))}
                        </div>
                    </div>

                ) : isGenerating ? (
                    /* ── Generating state ── */
                    <div className="flex-1 flex flex-col items-center justify-center gap-6">
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pink-500 to-orange-500 flex items-center justify-center shadow-xl shadow-pink-900/40">
                            <Loader2 className="w-8 h-8 text-white animate-spin" />
                        </div>
                        <div className="text-center">
                            <p className="text-white font-black text-sm uppercase tracking-wider mb-2">Building Your Carousel</p>
                            <p className="text-white/30 text-xs max-w-[240px] leading-relaxed">{genStatus || 'Rendering 1080×1350px slides…'}</p>
                        </div>
                        <div className="flex gap-2">
                            {[...Array(7)].map((_, i) => (
                                <div key={i} className="rounded-lg bg-white/5 border border-white/8 animate-pulse" style={{ width: 40, height: 50, animationDelay: `${i * 0.1}s` }} />
                            ))}
                        </div>
                    </div>

                ) : selectedType ? (
                    /* ── Type selected, waiting for chat ── */
                    <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                        <div className="max-w-lg mx-auto">
                            {(() => {
                                const t = CAROUSEL_TYPES.find(x => x.id === selectedType);
                                return (
                                    <>
                                        <div className={cn('rounded-2xl bg-gradient-to-br p-px mb-6', t.color)}>
                                            <div className="rounded-2xl bg-[#080810] p-5 flex items-center gap-3">
                                                {(() => { const Icon = t.icon; return <Icon className="w-8 h-8 text-pink-400" />; })()}
                                                <div>
                                                    <p className="text-white font-black text-lg tracking-tight">{t.label}</p>
                                                    <p className="text-white/40 text-xs">{t.desc}</p>
                                                </div>
                                            </div>
                                        </div>
                                        <p className="text-[9px] font-black uppercase tracking-[0.3em] text-white/25 mb-3">Pipeline Status</p>
                                        <div className="space-y-2.5">
                                            {[
                                                { n: '01', title: 'Chat with AI',          desc: 'Awaiting your brand topic in the chat…', active: true },
                                                { n: '02', title: 'Color System Built',    desc: '6-token palette derived from your brand color', upcoming: true },
                                                { n: '03', title: 'Typography Set',        desc: 'Google Fonts pairing matched to your style', upcoming: true },
                                                { n: '04', title: 'Playwright Renders',    desc: 'Each slide captured at 1080×1350px', upcoming: true },
                                                { n: '05', title: 'Download & Post',       desc: 'Instagram-ready PNGs in seconds', upcoming: true },
                                            ].map(item => (
                                                <div 
                                                    key={item.n} 
                                                    className={cn(
                                                        "flex items-start gap-3 rounded-2xl px-4 py-3.5 border transition-all duration-300",
                                                        item.active 
                                                            ? "bg-pink-500/[0.04] border-pink-500/35 shadow-[0_0_15px_rgba(244,114,182,0.05)] animate-pulse" 
                                                            : "bg-white/[0.02] border-white/5 opacity-45"
                                                    )}
                                                >
                                                    <span className={cn(
                                                        "text-[10px] font-black min-w-[24px] flex items-center gap-1",
                                                        item.active ? "text-pink-400" : "text-white/30"
                                                    )}>
                                                        {item.active && <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-ping shrink-0" />}
                                                        {item.n}
                                                    </span>
                                                    <div>
                                                        <p className={cn(
                                                            "text-[11px] font-black tracking-wide uppercase",
                                                            item.active ? "text-pink-300" : "text-white/60"
                                                        )}>{item.title}</p>
                                                        <p className="text-white/30 text-[10px] mt-1 font-medium">{item.desc}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        <p className="text-[10px] text-white/15 text-center mt-6">← Answer the questions in the chat</p>
                                    </>
                                );
                            })()}
                        </div>
                    </div>
    </div>
  );
}
