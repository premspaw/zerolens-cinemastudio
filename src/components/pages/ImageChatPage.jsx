import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Sparkles, X } from 'lucide-react';
import { useAppStore } from '../../store';
import { resolveUrl } from '../../config/apiConfig';
import { useImageTemplateRemix, getValidAspectRatio } from '../templates/hooks/useImageTemplateRemix';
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
    prompt:
      'Luxury matte-black perfume bottle resting on wet dark volcanic stone, soft rim lighting, dramatic mist, ultra-clean commercial studio photography',
  },
  {
    label: 'Editorial Portrait',
    prompt:
      'Editorial close-up portrait in warm golden-hour window light, shallow depth of field, crisp film texture, natural skin detail, 85mm lens',
  },
  {
    label: '3D Concept',
    prompt:
      'Sleek translucent glass and brushed titanium wireless headphones floating in mid-air, soft lime accent rim glow, minimal dark studio backdrop, octane 3D render',
  },
  {
    label: 'Poster Art',
    prompt:
      'Bold minimalist geometric art poster of a futuristic desert monolith under twin moons, high-contrast studio lighting, crisp gallery print aesthetic',
  },
];

/**
 * Standalone Image Chat page — uses the same chat composer and turn cards as
 * Image Template Remix without any pre-attached template reference.
 */
export default function ImageChatPage() {
  const [activeTemplate, setActiveTemplate] = useState(null);
  const imageChatPreload = useAppStore((s) => s.imageChatPreload);
  const clearImageChatPreload = useAppStore((s) => s.clearImageChatPreload);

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
    downloadProgress,
    savedTurnId,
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
  } = useImageTemplateRemix({ template: null, hiddenTemplate: activeTemplate });

  const [brushEditUrl, setBrushEditUrl] = useState(null);
  const [heroPhraseIdx, setHeroPhraseIdx] = useState(0);

  useEffect(() => {
    if (!imageChatPreload) return;
    // Keep template prompt completely hidden from the UI — never dump it into the chat box
    setUserPrompt('');
    if (imageChatPreload.aspectRatio) {
      setAspectRatio(getValidAspectRatio(imageChatPreload.aspectRatio));
    }
    setActiveTemplate({
      id: imageChatPreload.templateId || '',
      title: imageChatPreload.templateTitle || 'Image Template',
      imageUrl: imageChatPreload.templateImageUrl || '',
      prompt: imageChatPreload.prompt || '',
      aspectRatio: imageChatPreload.aspectRatio || '9:16',
    });
    clearImageChatPreload();
  }, [imageChatPreload, clearImageChatPreload, setUserPrompt, setAspectRatio]);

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
          prompt: t.hidePromptInLightbox ? '' : t.prompt,
          modelLabel: '',
          background: t.background,
        })),
    [turns]
  );

  const hasGeneratedTurns = turns.length > 0;

  return (
    <div className="h-full w-full bg-[#07080B] text-white flex flex-col relative overflow-hidden">
      {/* Studio Backdrop: Persistent 3D perspective dotted floor & breathing gradient stage lighting */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${
            hasGeneratedTurns ? 'opacity-80' : 'opacity-100'
          }`}
        >
          {/* Top slowly drifting lime-emerald stage gradient */}
          <div
            className="zl-gradient-drift-a absolute -top-28 inset-x-0 mx-auto w-[140%] sm:w-[980px] h-[440px] sm:h-[560px] rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(50% 50% at 50% 45%, rgba(213, 255, 64, 0.24) 0%, rgba(0, 255, 135, 0.12) 42%, rgba(7, 8, 11, 0) 75%)',
            }}
          />

          {/* Mid-stage counter-drifting teal-emerald aurora veil */}
          <div
            className="zl-gradient-drift-a absolute top-[20%] inset-x-0 mx-auto w-[125%] sm:w-[820px] h-[340px] sm:h-[420px] rounded-full blur-3xl"
            style={{
              animationDelay: '-8s',
              background:
                'radial-gradient(50% 50% at 50% 50%, rgba(16, 185, 129, 0.14) 0%, rgba(56, 189, 248, 0.08) 44%, rgba(7, 8, 11, 0) 75%)',
            }}
          />

          {/* Bottom slowly drifting indigo-lime ambient gradient */}
          <div
            className="zl-gradient-drift-b absolute -bottom-36 inset-x-0 mx-auto w-[135%] sm:w-[1040px] h-[420px] sm:h-[460px] rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(55% 55% at 50% 60%, rgba(99, 102, 241, 0.22) 0%, rgba(213, 255, 64, 0.11) 46%, rgba(7, 8, 11, 0) 76%)',
            }}
          />

          {/* Subtle overhead dot-matrix veil */}
          <div
            className="absolute inset-0 opacity-[0.26]"
            style={{
              backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.42) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
              maskImage: 'radial-gradient(ellipse 85% 65% at 50% 30%, #000 15%, transparent 82%)',
              WebkitMaskImage: 'radial-gradient(ellipse 85% 65% at 50% 30%, #000 15%, transparent 82%)',
            }}
          />

          {/* 3D Perspective Studio Dotted Floor Grid (continuously drifting) */}
          <div
            className="absolute inset-x-[-20%] bottom-[-8%] h-[60%] sm:h-[64%]"
            style={{
              maskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.95) 38%, rgba(0,0,0,0.6) 85%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.95) 38%, rgba(0,0,0,0.6) 85%, transparent 100%)',
            }}
          >
            <div
              className="zl-perspective-grid w-full h-[140%]"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(213, 255, 64, 0.48) 1.4px, transparent 1.4px), linear-gradient(to right, rgba(255, 255, 255, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.06) 1px, transparent 1px)',
                backgroundSize: '32px 32px, 64px 64px, 64px 64px',
                transformOrigin: '50% 20%',
              }}
            />
          </div>

          {/* Soft glowing lime horizon seam */}
          <div
            className="absolute inset-x-0 top-[46%] h-px opacity-45"
            style={{
              background:
                'linear-gradient(90deg, transparent 5%, rgba(213, 255, 64, 0.48) 50%, transparent 95%)',
            }}
          />
        </div>
      </div>

      <div className="relative z-10 w-full h-full flex flex-col min-h-0">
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
                  <motion.h1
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
                  </motion.h1>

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
                    {QUICK_STARTERS.map((starter) => (
                      <button
                        key={starter.label}
                        type="button"
                        onClick={() => handleApplyStarter(starter.prompt)}
                        className="group inline-flex items-center px-3 sm:px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-[#D5FF40]/10 border border-white/[0.09] hover:border-[#D5FF40]/45 text-[11px] sm:text-xs font-semibold text-neutral-200 hover:text-white transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                      >
                        <span>{starter.label}</span>
                      </button>
                    ))}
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
                downloadProgress={downloadProgress}
                savedTurnId={savedTurnId}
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
        {activeTemplate && (
          <div className="px-2 sm:px-4 pt-2 flex items-center justify-between gap-2">
            <div className="w-full flex items-center gap-2 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#D5FF40]/10 border border-[#D5FF40]/30">
              {activeTemplate.imageUrl && (
                <img
                  src={resolveUrl(activeTemplate.imageUrl)}
                  alt={activeTemplate.title}
                  className="w-6 h-10 rounded-md object-cover border border-white/15 shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#D5FF40]">
                  <Sparkles size={10} className="shrink-0" />
                  <span className="truncate">{activeTemplate.title}</span>
                </div>
                <p className="text-[11px] text-neutral-300 truncate">
                  Tap <strong className="text-white">+ Image</strong> to upload your photo and hit Generate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTemplate(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                aria-label="Clear active template"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}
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
          placeholder={
            activeTemplate
              ? 'Optional tweak, or just add your photo & Generate...'
              : 'Describe any image, or type / for prompts...'
          }
          slashScope="personal"
          shorts={shorts}
          onTopUpShorts={handleTopUpShorts}
          onClearChat={turns.length > 0 ? () => { setActiveTemplate(null); handleClearChat(); } : null}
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
        downloadProgress={downloadProgress}
        accent="#D5FF40"
        title="Image Studio"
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
