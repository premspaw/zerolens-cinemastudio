import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, Maximize2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import { MAX_USER_REFERENCE_IMAGES } from '../templatesConstants';
import { useImageTemplateRemix } from '../hooks/useImageTemplateRemix';
import { ImageTemplateTurnCard } from './ImageTemplateTurnCard';
import { ImageTemplateComposer } from './ImageTemplateComposer';
import { ImageResultLightbox } from '../../common/imageLightbox/ImageResultLightbox';
import { useImageLightboxActions } from '../../common/imageLightbox/useImageLightboxActions';
import { InpaintEditor } from '../../common/InpaintEditor';

/**
 * Mobile-responsive Image Template Chat Remix modal shell.
 */
export function ImageTemplateRemixModal({ template, onClose }) {
  const {
    currentUserId,
    shorts,
    templateImageUrl,
    adminExtraRefs,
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
    includeTemplateRef,
    setIncludeTemplateRef,
    userPhotos,
    userPrompt,
    setUserPrompt,
    turns,
    reEditTarget,
    setReEditTarget,
    isGenerating,
    activeTurnId,
    elapsedSec,
    isPreparingPhotos,
    templateImgLoaded,
    setTemplateImgLoaded,
    openDropdown,
    setOpenDropdown,
    showBasePrompt,
    setShowBasePrompt,
    zoomImageUrl,
    setZoomImageUrl,
    downloadingId,
    viewportBox,
    fileInputRef,
    chatInputRef,
    threadEndRef,
    backdropPointerDownRef,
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
    handleClose,
    handleTopUpShorts,
  } = useImageTemplateRemix({ template, onClose });

  const [brushEditUrl, setBrushEditUrl] = useState(null);
  const lightbox = useImageLightboxActions({
    folder: 'remix',
    creditReasonPrefix: 'image_template',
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

  if (!template) return null;

  const modalContent = (
    <div
      style={
        viewportBox
          ? { top: `${viewportBox.top}px`, height: `${viewportBox.height}px`, bottom: 'auto' }
          : undefined
      }
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdropPointerDownRef.current && e.target === e.currentTarget) {
          handleClose();
        }
        backdropPointerDownRef.current = false;
      }}
      className="fixed inset-x-0 top-0 bottom-0 sm:inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/95 sm:bg-black/90 sm:backdrop-blur-md select-text touch-manipulation animate-[fadeIn_140ms_ease-out]"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-full sm:h-[90vh] sm:max-w-2xl bg-[#0C0C0E] sm:border sm:border-[#2A2E3D] sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col will-change-transform animate-[slideUp_180ms_ease-out]"
      >
        {/* 1. Clean Top Header Bar */}
        <div className="shrink-0 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-[#2A2E3D] bg-[#11131A] sm:bg-[#11131A]/95 sm:backdrop-blur-md flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {templateImageUrl && (
              <div className="relative w-9 h-11 rounded-lg overflow-hidden border border-[#2A2E3D] shrink-0 bg-[#14161F]">
                {!templateImgLoaded && (
                  <div className="absolute inset-0 animate-pulse bg-white/10" />
                )}
                <img
                  src={resolveUrl(templateImageUrl)}
                  alt={template.title}
                  onLoad={() => setTemplateImgLoaded(true)}
                  onError={() => setTemplateImgLoaded(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="min-w-0">
              <span className="inline-block text-[9px] font-mono font-black uppercase px-1.5 py-0.5 rounded bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30">
                Image Remix
              </span>
              <h3 className="text-xs sm:text-sm font-black uppercase text-white truncate mt-0.5">
                {template.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 rounded-full bg-[#1C1F2B] border border-[#2A2E3D] text-[11px] font-mono font-bold text-[#D5FF40]">
              {shorts}⚡
            </span>
            <button
              type="button"
              onClick={handleClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer touch-manipulation active:scale-95 shrink-0"
              aria-label="Close"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* 2. Scrollable Workspace (Template Preview + Chat Result Turns) */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-3 sm:p-5 space-y-4">
          {/* Template Reference Card */}
          <div className="rounded-2xl bg-[#14161F]/90 border border-[#2A2E3D] p-3 flex gap-3 items-start">
            {templateImageUrl && (
              <button
                type="button"
                onClick={() => setZoomImageUrl(templateImageUrl)}
                className="relative w-20 sm:w-24 aspect-[9/16] rounded-xl overflow-hidden border border-[#2A2E3D] shrink-0 bg-[#0A0B0F] group cursor-pointer touch-manipulation"
              >
                {!templateImgLoaded && (
                  <div className="absolute inset-0 animate-pulse bg-white/[0.06] flex items-center justify-center">
                    <Loader2 size={14} className="text-[#D5FF40]/70 animate-spin" />
                  </div>
                )}
                <img
                  src={resolveUrl(templateImageUrl)}
                  alt={template.title}
                  onLoad={() => setTemplateImgLoaded(true)}
                  onError={() => setTemplateImgLoaded(true)}
                  className={cn(
                    'w-full h-full object-contain transition-opacity duration-200',
                    templateImgLoaded ? 'opacity-100' : 'opacity-0'
                  )}
                />
                <span className="absolute bottom-1 right-1 p-1 rounded-md bg-black/70 text-white/80 opacity-90 group-hover:text-[#D5FF40]">
                  <Maximize2 size={10} />
                </span>
              </button>
            )}

            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#D5FF40] font-bold">
                  Template Style
                </span>
                <button
                  type="button"
                  onClick={() => setIncludeTemplateRef((v) => !v)}
                  className={cn(
                    'text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border transition-all cursor-pointer touch-manipulation',
                    includeTemplateRef
                      ? 'bg-[#D5FF40]/15 border-[#D5FF40]/40 text-[#D5FF40]'
                      : 'bg-white/5 border-white/15 text-[#C0C2B8]'
                  )}
                >
                  Ref Image: {includeTemplateRef ? 'ON' : 'OFF'}
                </button>
              </div>

              <p className="text-xs text-[#C0C2B8] leading-relaxed">
                Upload your photo(s) below (up to {MAX_USER_REFERENCE_IMAGES}), type any minor
                changes if you want, and tap <strong className="text-white">Generate</strong>.
              </p>

              {adminExtraRefs.length > 0 && (
                <div className="flex items-center gap-1.5 pt-0.5 overflow-x-auto">
                  <span className="text-[9px] font-mono text-[#C0C2B8]/70 shrink-0">
                    Extra refs:
                  </span>
                  {adminExtraRefs.map((refUrl, idx) => (
                    <img
                      key={idx}
                      src={resolveUrl(refUrl)}
                      alt={`Template ref ${idx + 1}`}
                      className="w-7 h-7 rounded-md object-cover border border-[#2A2E3D] shrink-0"
                    />
                  ))}
                </div>
              )}

              {template.prompt && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowBasePrompt((v) => !v)}
                    className="text-[10px] font-mono text-[#C0C2B8]/80 hover:text-white underline cursor-pointer touch-manipulation"
                  >
                    {showBasePrompt ? 'Hide template prompt' : 'View template prompt'}
                  </button>
                  {showBasePrompt && (
                    <p className="mt-1.5 p-2 rounded-xl bg-black/50 border border-[#2A2E3D] text-[11px] text-[#C0C2B8] leading-relaxed">
                      {template.prompt}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Generated Conversation Turns */}
          {turns.map((turn) => (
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
          ))}

          <div ref={threadEndRef} />
        </div>

        {/* 3. Sticky AI Image Chat Composer */}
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
        />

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
          title={template?.title || 'Template Remix'}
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
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
