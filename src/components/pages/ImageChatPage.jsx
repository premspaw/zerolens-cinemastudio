import React from 'react';
import { Image as ImageIcon, RotateCcw, X } from 'lucide-react';
import { resolveUrl } from '../../config/apiConfig';
import { useImageTemplateRemix } from '../templates/hooks/useImageTemplateRemix';
import { ImageTemplateTurnCard } from '../templates/components/ImageTemplateTurnCard';
import { ImageTemplateComposer } from '../templates/components/ImageTemplateComposer';

/**
 * Standalone Image Chat page — uses the same chat composer and turn cards as
 * Image Template Remix without any pre-attached template reference.
 */
export default function ImageChatPage() {
  const {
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
    handleTopUpShorts,
    handleClearChat,
  } = useImageTemplateRemix({ template: null });

  return (
    <div className="h-full w-full bg-[#0C0C0E] text-white flex flex-col relative overflow-hidden">
      {/* Subtle ambient glow (desktop) */}
      <div className="pointer-events-none hidden sm:block absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[280px] bg-[#D5FF40]/[0.06] rounded-full blur-[130px]" />
      </div>

      <div className="relative z-10 w-full max-w-3xl mx-auto h-full flex flex-col min-h-0">
        {/* Top Header Bar */}
        <div className="shrink-0 px-3 sm:px-5 py-2.5 sm:py-3 border-b border-[#2A2E3D]/80 bg-[#0C0C0E]/90 backdrop-blur-md flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#D5FF40]/12 border border-[#D5FF40]/35 flex items-center justify-center shrink-0">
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
                className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] font-bold text-[#C0C2B8] hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation active:scale-95"
                title="Start a new image chat"
              >
                <RotateCcw size={11} />
                <span>New Chat</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleTopUpShorts}
              className="px-2.5 py-1 rounded-full bg-[#1C1F2B] hover:border-[#D5FF40]/50 border border-[#2A2E3D] text-[11px] font-mono font-bold text-[#D5FF40] transition-colors cursor-pointer touch-manipulation"
              title="Shorts balance"
            >
              {shorts}⚡
            </button>
          </div>
        </div>

        {/* Scrollable Chat Thread / Empty State */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-3 sm:px-5 py-4 space-y-4">
          {turns.length === 0 ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-4">
              <div className="w-12 h-12 rounded-2xl bg-[#D5FF40]/10 border border-[#D5FF40]/30 flex items-center justify-center mb-3 shadow-[0_0_24px_rgba(213,255,64,0.12)]">
                <ImageIcon size={22} className="text-[#D5FF40]" />
              </div>
              <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-white">
                Image Studio Chat
              </h2>
              <p className="text-xs sm:text-sm text-[#C0C2B8]/80 max-w-sm mt-1 leading-relaxed">
                Describe any image to generate, or attach reference photos below to remix and edit.
              </p>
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
                onTopUpShorts={handleTopUpShorts}
              />
            ))
          )}
          <div ref={threadEndRef} />
        </div>

        {/* Sticky Chat Bar (same composer as Image Template Remix, no reference attached) */}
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
          placeholder="Describe the image you want to create..."
        />
      </div>

      {/* Fullscreen Image Zoom Lightbox */}
      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-[140] bg-black/95 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setZoomImageUrl(null)}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer touch-manipulation"
            aria-label="Close zoom"
          >
            <X size={18} />
          </button>
          <img
            src={resolveUrl(zoomImageUrl)}
            alt="Preview zoom"
            className="max-w-full max-h-[90vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
