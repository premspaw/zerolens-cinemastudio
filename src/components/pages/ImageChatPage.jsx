import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Image as ImageIcon, Layers, Loader2, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import { useImageTemplateRemix } from '../templates/hooks/useImageTemplateRemix';
import { ImageTemplateTurnCard } from '../templates/components/ImageTemplateTurnCard';
import { ImageTemplateComposer } from '../templates/components/ImageTemplateComposer';
import { ImageResultLightbox } from '../common/imageLightbox/ImageResultLightbox';
import { useImageLightboxActions } from '../common/imageLightbox/useImageLightboxActions';
import { InpaintEditor } from '../common/InpaintEditor';

const HERO_PHRASES = [
  'what you imagine.',
  'studio product shots.',
  'cinematic portraits.',
  '3D visual concepts.',
  'instant photo remixes.',
];

const QUICK_STARTERS = [
  {
    label: 'Product Shot',
    icon: Camera,
    prompt:
      'Luxury matte-black perfume bottle resting on wet dark volcanic stone, soft rim lighting, dramatic mist, ultra-clean commercial studio photography',
  },
  {
    label: 'Editorial Portrait',
    icon: Sparkles,
    prompt:
      'Editorial close-up portrait in warm golden-hour window light, shallow depth of field, crisp film texture, natural skin detail, 85mm lens',
  },
  {
    label: '3D Concept',
    icon: Layers,
    prompt:
      'Sleek translucent glass and brushed titanium wireless headphones floating in mid-air, soft lime accent rim glow, minimal dark studio backdrop, octane 3D render',
  },
  {
    label: 'Poster Art',
    icon: Wand2,
    prompt:
      'Bold minimalist geometric art poster of a futuristic desert monolith under twin moons, high-contrast studio lighting, crisp gallery print aesthetic',
  },
];

/**
 * Standalone Image Chat page — uses the same chat composer and turn cards as
 * Image Template Remix without any pre-attached template reference.
 */
export default function ImageChatPage() {
  const {
    currentUserId,
    shorts,
    activeModelMeta,
    activeQualityMeta,
    activeCost,
    setSelectedModel,
    aspectRatio,
    setAspectRatio,
    quality,
    setQuality,
    outputFormat,
    setOutputFormat,
    background,
    setBackground,
    userPhotos,
    userPrompt,
    setUserPrompt,
    turns,
    isLoadingHistory,
    reEditTarget,
    setReEditTarget,
    isGenerating,
    activeTurnId,
    elapsedSec,
    isPreparingPhotos,
    openDropdown,
    setOpenDropdown,
    zoomImageUrl,
    setZoomImageUrl,
    downloadingId,
    fileInputRef,
    chatInputRef,
    threadEndRef,
    composerToolbarRef,
    handleUploadUserPhotos,
    handleRemoveUserPhoto,
    handleCancelTurn,
    handleDeleteTurn,
    handleRetryTurn,
    handleGenerate,
    handleDownload,
    handleStartReEdit,
    handleUseAsRef,
    handleLightboxResult,
    handleLightboxDelete,
    handleTopUpShorts,
    handleClearChat,
  } = useImageTemplateRemix({ template: null });

  const [brushEditUrl, setBrushEditUrl] = useState(null);
  const [heroPhraseIdx, setHeroPhraseIdx] = useState(0);

  useEffect(() => {
    if (turns.length > 0) return undefined;
    const timer = window.setInterval(() => {
      setHeroPhraseIdx((prev) => (prev + 1) % HERO_PHRASES.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [turns.length]);

  const handleApplyStarter = (prompt) => {
    setUserPrompt(prompt);
    window.requestAnimationFrame(() => {
      chatInputRef?.current?.focus();
    });
  };
  const lightbox = useImageLightboxActions({
    folder: 'image-chat',
    creditReasonPrefix: 'image_chat',
    onResult: handleLightboxResult,
  });

  const lightboxItems = useMemo(
    () =>
      turns
        .filter((t) => !t.isLoading && !t.error && t.resultUrl)
        .map((t) => ({
          id: t.id,
          url: t.resultUrl,
          aspect: t.snapshot?.ratioObj?.value,
          size: t.snapshot?.ratioObj?.size,
          prompt: t.prompt,
          modelLabel: t.modelLabel,
          background: t.background,
        })),
    [turns]
  );

  const hasGeneratedTurns = turns.length > 0;

  return (
    <div className="h-full w-full bg-[#07080B] text-white flex flex-col relative overflow-hidden">
      {/* Studio Backdrop: Hero 3D dotted stage on first visit -> clean darkroom gallery canvas once images appear */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* 1. First-Time Empty-State 3D Dotted Floor & Lime Stage Glow (fades smoothly once images arrive) */}
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${
            hasGeneratedTurns ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div
            className="zl-orb-breathe absolute -top-24 left-1/2 -translate-x-1/2 w-[140%] sm:w-[920px] h-[420px] sm:h-[520px] rounded-full"
            style={{
              background:
                'radial-gradient(50% 50% at 50% 45%, rgba(213, 255, 64, 0.14) 0%, rgba(0, 255, 135, 0.06) 38%, rgba(7, 8, 11, 0) 74%)',
            }}
          />
          <div
            className="absolute -bottom-32 left-1/2 -translate-x-1/2 w-[130%] sm:w-[980px] h-[380px] rounded-full opacity-90"
            style={{
              background:
                'radial-gradient(55% 55% at 50% 60%, rgba(99, 102, 241, 0.12) 0%, rgba(213, 255, 64, 0.05) 42%, rgba(7, 8, 11, 0) 75%)',
            }}
          />

          {/* Subtle overhead dot-matrix veil */}
          <div
            className="absolute inset-0 opacity-[0.18]"
            style={{
              backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.34) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
              maskImage: 'radial-gradient(ellipse 80% 55% at 50% 28%, #000 10%, transparent 78%)',
              WebkitMaskImage: 'radial-gradient(ellipse 80% 55% at 50% 28%, #000 10%, transparent 78%)',
            }}
          />

          {/* 3D Perspective Studio Floor Grid */}
          <div
            className="absolute inset-x-[-20%] bottom-[-8%] h-[58%] sm:h-[62%]"
            style={{
              maskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.9) 42%, rgba(0,0,0,0.45) 85%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.9) 42%, rgba(0,0,0,0.45) 85%, transparent 100%)',
            }}
          >
            <div
              className="zl-perspective-grid w-full h-[140%]"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(213, 255, 64, 0.34) 1.25px, transparent 1.25px), linear-gradient(to right, rgba(255, 255, 255, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.045) 1px, transparent 1px)',
                backgroundSize: '32px 32px, 64px 64px, 64px 64px',
                transformOrigin: '50% 20%',
              }}
            />
          </div>

          {/* Soft horizon light seam */}
          <div
            className="absolute inset-x-0 top-[46%] h-px opacity-30"
            style={{
              background:
                'linear-gradient(90deg, transparent 5%, rgba(213, 255, 64, 0.35) 50%, transparent 95%)',
            }}
          />
        </div>

        {/* 2. Active Gallery Darkroom Backdrop (fades in after images appear — clean architectural framing without distracting dots) */}
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${
            hasGeneratedTurns ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {/* Soft neutral gallery spotlight behind generated artwork */}
          <div
            className="absolute inset-x-0 top-0 h-full"
            style={{
              background:
                'radial-gradient(65% 50% at 50% 36%, rgba(255, 255, 255, 0.035) 0%, rgba(99, 102, 241, 0.035) 42%, rgba(7, 8, 11, 0) 78%)',
            }}
          />
          {/* Subtle architectural darkroom framing lines around outer edges only */}
          <div
            className="absolute inset-0 opacity-[0.45]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
              maskImage:
                'radial-gradient(ellipse 68% 68% at 50% 48%, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.85) 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 68% at 50% 48%, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.85) 100%)',
            }}
          />
          {/* Warm subtle ambient bounce from bottom chat bar */}
          <div
            className="absolute inset-x-0 bottom-0 h-44"
            style={{
              background:
                'radial-gradient(50% 100% at 50% 100%, rgba(213, 255, 64, 0.055) 0%, transparent 72%)',
            }}
          />
        </div>
      </div>

      <div className="relative z-10 w-full h-full flex flex-col min-h-0">
        {/* Top Header Bar */}
        <div className="shrink-0 border-b border-white/[0.07] bg-[#07080B]/75 backdrop-blur-xl">
          <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#D5FF40]/12 border border-[#D5FF40]/30 flex items-center justify-center shrink-0">
              <ImageIcon size={16} className="text-[#D5FF40]" />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-sm sm:text-base font-black uppercase tracking-wide text-white truncate">
                Image
              </h1>
              <span className="text-[9px] font-mono font-black uppercase px-1.5 py-0.5 rounded bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30 shrink-0">
                Chat
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {turns.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                className="px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-[11px] font-bold text-neutral-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation active:scale-95"
                title="Start a new image chat"
              >
                <RotateCcw size={11} />
                <span>New Chat</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleTopUpShorts}
              className="px-2.5 py-1 rounded-full bg-neutral-900/90 hover:border-[#D5FF40]/50 border border-white/[0.1] text-[11px] font-mono font-bold text-[#D5FF40] transition-colors cursor-pointer touch-manipulation"
              title="Shorts balance"
            >
              {shorts}⚡
            </button>
          </div>
          </div>
        </div>

        {/* Scrollable Chat Thread / Empty State */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar">
          <div className="w-full max-w-4xl mx-auto min-h-full flex flex-col px-3 sm:px-6 py-2.5 sm:py-4 space-y-3 sm:space-y-4">
          {turns.length === 0 ? (
            <div className="flex-1 min-h-[280px] sm:min-h-[380px] flex flex-col items-center justify-center text-center px-2 sm:px-6 py-6 sm:py-10 relative">
              {isLoadingHistory ? (
                <div className="inline-flex items-center gap-2 text-xs font-medium text-neutral-400 px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                  <Loader2 size={14} className="animate-spin text-[#D5FF40]" />
                  <span>Loading your saved images</span>
                </div>
              ) : (
                <div className="relative w-full max-w-2xl flex flex-col items-center">
                  {/* Subtle 3D floating studio depth cards (desktop flanking accents) */}
                  <div
                    aria-hidden="true"
                    className="zl-card-float hidden md:flex flex-col justify-between pointer-events-none absolute -left-24 -top-6 w-28 h-32 rounded-2xl border border-white/[0.09] bg-gradient-to-br from-white/[0.07] via-[#131722]/80 to-transparent p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="size-2 rounded-full bg-[#D5FF40]/80" />
                      <span className="font-mono text-[8px] font-bold uppercase text-neutral-400">4K HDR</span>
                    </div>
                    <div className="h-14 rounded-lg bg-gradient-to-tr from-[#D5FF40]/15 via-emerald-400/10 to-indigo-400/20 border border-white/[0.08]" />
                    <div className="h-1.5 w-14 rounded-full bg-white/15" />
                  </div>

                  <div
                    aria-hidden="true"
                    className="zl-card-float-alt hidden md:flex flex-col justify-between pointer-events-none absolute -right-24 top-2 w-28 h-32 rounded-2xl border border-white/[0.09] bg-gradient-to-bl from-[#D5FF40]/[0.08] via-[#131722]/80 to-transparent p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[8px] font-bold uppercase text-[#D5FF40]">REMIX</span>
                      <span className="size-2 rounded-full bg-[#00FF87]/80" />
                    </div>
                    <div className="h-14 rounded-lg bg-gradient-to-br from-indigo-500/20 via-white/[0.04] to-[#D5FF40]/15 border border-white/[0.08]" />
                    <div className="h-1.5 w-16 rounded-full bg-white/15" />
                  </div>

                  {/* Studio Eyebrow Badge */}
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.1] mb-4 sm:mb-5"
                  >
                    <span className="size-1.5 rounded-full bg-[#D5FF40] animate-pulse" />
                    <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-300">
                      ZeroLens Image Studio
                    </span>
                  </motion.div>

                  {/* Big Animated Hero Display Headline */}
                  <motion.h2
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                    className="text-[2rem] leading-[1.08] sm:text-5xl md:text-[3.5rem] font-black tracking-[-0.035em] text-balance"
                  >
                    <span className="block bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text text-transparent">
                      Describe anything.
                    </span>
                    <span className="mt-1 sm:mt-1.5 flex flex-wrap items-center justify-center gap-x-2 sm:gap-x-3 min-h-[1.25em]">
                      <span className="text-neutral-300">Get</span>
                      <span className="relative inline-flex overflow-hidden align-bottom pb-0.5">
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={HERO_PHRASES[heroPhraseIdx]}
                            initial={{ opacity: 0, y: 22 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -22 }}
                            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                            className="inline-block text-[#D5FF40] drop-shadow-[0_0_24px_rgba(213,255,64,0.28)]"
                          >
                            {HERO_PHRASES[heroPhraseIdx]}
                          </motion.span>
                        </AnimatePresence>
                      </span>
                    </span>
                  </motion.h2>

                  {/* Concise How-To Subtitle */}
                  <motion.p
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.42, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    className="mt-3 sm:mt-4 text-xs sm:text-[15px] font-medium text-neutral-400 max-w-md sm:max-w-lg leading-relaxed text-pretty px-2"
                  >
                    Type any idea below or attach reference photos to generate, restyle, and refine studio visuals in seconds.
                  </motion.p>

                  {/* Interactive 1-Tap Starter Chips (Mobile & Desktop responsive) */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.42, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="mt-5 sm:mt-7 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 max-w-xl"
                  >
                    {QUICK_STARTERS.map((starter) => {
                      const StarterIcon = starter.icon;
                      return (
                        <button
                          key={starter.label}
                          type="button"
                          onClick={() => handleApplyStarter(starter.prompt)}
                          className="group inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-[#D5FF40]/10 border border-white/[0.09] hover:border-[#D5FF40]/45 text-[11px] sm:text-xs font-semibold text-neutral-200 hover:text-white transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                        >
                          <StarterIcon className="size-3.5 text-[#D5FF40] transition-transform duration-200 group-hover:scale-110" />
                          <span>{starter.label}</span>
                        </button>
                      );
                    })}
                  </motion.div>
                </div>
              )}
            </div>
          ) : (
            turns.map((turn) => (
              <ImageTemplateTurnCard
                key={turn.id}
                turn={turn}
                activeTurnId={activeTurnId}
                elapsedSec={elapsedSec}
                isGenerating={isGenerating}
                downloadingId={downloadingId}
                onZoomImage={setZoomImageUrl}
                onCancelTurn={handleCancelTurn}
                onRetryTurn={handleRetryTurn}
                onDeleteTurn={handleDeleteTurn}
                onDownloadTurn={handleDownload}
                onStartReEdit={handleStartReEdit}
                onUseAsRef={handleUseAsRef}
                onTopUpShorts={handleTopUpShorts}
              />
            ))
          )}
          <div ref={threadEndRef} />
          </div>
        </div>

        {/* Sticky Chat Bar (same composer as Image Template Remix, no reference attached) */}
        <div className="shrink-0 border-t border-white/[0.08] bg-[#0B0C0E]/95 backdrop-blur-xl">
          <div className="w-full max-w-4xl mx-auto">
        <ImageTemplateComposer
          reEditTarget={reEditTarget}
          setReEditTarget={setReEditTarget}
          fileInputRef={fileInputRef}
          userPhotos={userPhotos}
          isPreparingPhotos={isPreparingPhotos}
          handleUploadUserPhotos={handleUploadUserPhotos}
          handleRemoveUserPhoto={handleRemoveUserPhoto}
          chatInputRef={chatInputRef}
          userPrompt={userPrompt}
          setUserPrompt={setUserPrompt}
          setOpenDropdown={setOpenDropdown}
          openDropdown={openDropdown}
          composerToolbarRef={composerToolbarRef}
          activeModelMeta={activeModelMeta}
          activeQualityMeta={activeQualityMeta}
          activeCost={activeCost}
          setSelectedModel={setSelectedModel}
          aspectRatio={aspectRatio}
          setAspectRatio={setAspectRatio}
          quality={quality}
          setQuality={setQuality}
          outputFormat={outputFormat}
          setOutputFormat={setOutputFormat}
          background={background}
          setBackground={setBackground}
          isGenerating={isGenerating}
          activeTurnId={activeTurnId}
          elapsedSec={elapsedSec}
          handleCancelTurn={handleCancelTurn}
          handleGenerate={handleGenerate}
          placeholder="Type / for prompts, or describe any image..."
          slashScope="personal"
        />
          </div>
        </div>
      </div>

      {/* Unified Image Result Lightbox */}
      <ImageResultLightbox
        open={Boolean(zoomImageUrl)}
        items={lightboxItems}
        currentUrl={zoomImageUrl}
        onNavigate={setZoomImageUrl}
        onClose={() => setZoomImageUrl(null)}
        busy={lightbox.busy}
        onUpscale={lightbox.upscale}
        onReEdit={lightbox.reEdit}
        onBrushEdit={(item) => {
          setBrushEditUrl(item.url);
          setZoomImageUrl(null);
        }}
        onDownload={(item) => handleDownload(item.url, item.id, 'png')}
        onDelete={handleLightboxDelete}
        onCancelBusy={lightbox.cancel}
        isDownloading={Boolean(downloadingId)}
        accent="#D5FF40"
        title="Image Chat"
      />

      {/* Brush Inpaint Editor */}
      {brushEditUrl && (
        <InpaintEditor
          imageUrl={brushEditUrl}
          userId={currentUserId}
          onClose={() => setBrushEditUrl(null)}
          onDone={(newUrl) => {
            handleLightboxResult({
              url: newUrl,
              kind: 'reedit',
              sourceUrl: brushEditUrl,
              prompt: 'Brush edit',
              modelLabel: 'Brush Edit',
            });
            setBrushEditUrl(null);
          }}
        />
      )}
    </div>
  );
}
