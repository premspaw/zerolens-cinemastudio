import React, { useMemo, useState } from 'react';
import { Image as ImageIcon, Loader2, RotateCcw } from 'lucide-react';
import { useImageTemplateRemix } from '../templates/hooks/useImageTemplateRemix';
import { ImageTemplateTurnCard } from '../templates/components/ImageTemplateTurnCard';
import { ImageTemplateComposer } from '../templates/components/ImageTemplateComposer';
import { ImageResultLightbox } from '../common/imageLightbox/ImageResultLightbox';
import { useImageLightboxActions } from '../common/imageLightbox/useImageLightboxActions';
import { InpaintEditor } from '../common/InpaintEditor';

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

  return (
    <div className="h-full w-full bg-[#07080B] text-white flex flex-col relative overflow-hidden">
      {/* Layered ambient studio lighting + subtle dot grid (mobile & desktop) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0 opacity-90"
          style={{
            background:
              'radial-gradient(62% 46% at 50% 18%, rgba(213, 255, 64, 0.09) 0%, rgba(16, 185, 129, 0.04) 42%, rgba(7, 8, 11, 0) 76%), radial-gradient(70% 50% at 50% 92%, rgba(99, 102, 241, 0.08) 0%, rgba(7, 8, 11, 0) 72%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.28) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
            maskImage: 'radial-gradient(ellipse 75% 65% at 50% 45%, #000 10%, transparent 80%)',
            WebkitMaskImage: 'radial-gradient(ellipse 75% 65% at 50% 45%, #000 10%, transparent 80%)',
          }}
        />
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
            <div className="flex-1 min-h-[220px] flex items-center justify-center text-center px-5">
              {isLoadingHistory ? (
                <div className="inline-flex items-center gap-2 text-xs font-medium text-neutral-400 px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                  <Loader2 size={14} className="animate-spin text-[#D5FF40]" />
                  <span>Loading your saved images...</span>
                </div>
              ) : (
                <p className="text-sm sm:text-[15px] font-medium text-neutral-200/90 max-w-md leading-relaxed tracking-[-0.01em] px-5 py-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] backdrop-blur-md shadow-[0_12px_40px_rgba(0,0,0,0.35)]">
                  Describe any image to generate, or attach reference photos below to remix and edit.
                </p>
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
