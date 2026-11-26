import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { InpaintEditor } from '../common/InpaintEditor';
import { resolveUrl } from '../../config/apiConfig';
import { useTurntableState } from './turntable/hooks/useTurntableState';
import TurntableTopControls from './turntable/components/TurntableTopControls';
import TurntableLoadingState from './turntable/components/TurntableLoadingState';
import TurntableGeneratedView from './turntable/components/TurntableGeneratedView';
import TurntableStageViews from './turntable/components/TurntableStageViews';
import TurntablePromptFooter from './turntable/components/TurntablePromptFooter';

export default function HolographicTurntable({
  generating,
  generatedImage,
  activePrompt,
  error,
  downloadImage,
  saveToProjectBox,
  savingToProjectBox = false,
  savedToProjectBoxOk = false,
  activeProjectTitle = '',
  onOpenProjectBox,
  setGeneratedImage,
  setActivePrompt,
  userId = 'anon',
  activeMode = 'character',
  gallery = [],
  onOpenGallery,
}) {
  const {
    stageView,
    setStageView,
    activeCardIndex,
    setActiveCardIndex,
    isExpanded,
    setIsExpanded,
    inpaintOpen,
    setInpaintOpen,
    copied,
    promptOpen,
    setPromptOpen,
    statusIndex,
    tilt,
    activeStatuses,
    activeOrbitCards,
    cardCount,
    handlePrevCard,
    handleNextCard,
    copyPrompt,
    handleMouseMove,
    handleMouseLeave,
  } = useTurntableState({
    generating,
    generatedImage,
    activePrompt,
    activeMode,
    gallery,
  });

  const handleSelectCard = (char) => {
    if (char.image) {
      setGeneratedImage(char.image);
      if (char.prompt && setActivePrompt) setActivePrompt(char.prompt);
    }
  };

  return (
    <div className="flex-1 flex flex-col rounded-3xl overflow-hidden relative min-h-[500px] bg-gradient-to-b from-[#111520] via-[#0B0E15] to-[#06080D] border border-white/[0.1] shadow-[0_24px_70px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] select-none font-sans">
      {/* Main 3D Stage Viewport */}
      <div
        className="flex-1 flex flex-col items-center justify-center relative overflow-hidden p-3 sm:p-5"
        style={{ perspective: '1400px' }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* 3D Perspective Studio Floor Grid + Overhead Rim Spotlight */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          {/* Overhead Studio Key Light */}
          <div
            className="absolute -top-28 left-1/2 -translate-x-1/2 w-[680px] h-[300px] rounded-full opacity-75"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(213,255,64,0.14) 0%, rgba(0,255,135,0.04) 45%, transparent 72%)',
            }}
          />

          {/* 3D Horizon Plane */}
          <div
            className="absolute inset-x-[-25%] bottom-[-32%] h-[72%] opacity-[0.16]"
            style={{
              transform: 'perspective(760px) rotateX(68deg)',
              backgroundImage:
                'linear-gradient(to right, rgba(213,255,64,0.38) 1px, transparent 1px), linear-gradient(to bottom, rgba(213,255,64,0.28) 1px, transparent 1px)',
              backgroundSize: '56px 56px',
              maskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
              WebkitMaskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
            }}
          />

          {/* 3D Turntable Pedestal Ring on Floor */}
          <div
            className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[420px] sm:w-[560px] h-[96px] rounded-full border border-[#D5FF40]/20 shadow-[0_0_50px_rgba(213,255,64,0.08),inset_0_0_30px_rgba(213,255,64,0.08)]"
            style={{ transform: 'rotateX(72deg)' }}
          />
        </div>

        {/* Top Stage Controls */}
        <TurntableTopControls
          generatedImage={generatedImage}
          onBackToStage={() => setGeneratedImage('')}
          stageView={stageView}
          setStageView={setStageView}
          cardCount={activeOrbitCards.length}
        />

        {/* STATE 1: Active Generation in Progress */}
        {generating && (
          <TurntableLoadingState
            activeMode={activeMode}
            activeStatuses={activeStatuses}
            statusIndex={statusIndex}
          />
        )}

        {/* STATE 2: Finished Generated Asset on 3D Pedestal */}
        {!generating && generatedImage && (
          <TurntableGeneratedView
            generatedImage={generatedImage}
            activeMode={activeMode}
            tilt={tilt}
            setIsExpanded={setIsExpanded}
            setInpaintOpen={setInpaintOpen}
            saveToProjectBox={saveToProjectBox}
            savingToProjectBox={savingToProjectBox}
            savedToProjectBoxOk={savedToProjectBoxOk}
            activeProjectTitle={activeProjectTitle}
            onOpenProjectBox={onOpenProjectBox}
            downloadImage={downloadImage}
          />
        )}

        {/* STATE 3: 3D Stage & User Creations */}
        {!generating && !generatedImage && (
          <TurntableStageViews
            stageView={stageView}
            activeMode={activeMode}
            activeOrbitCards={activeOrbitCards}
            activeCardIndex={activeCardIndex}
            setActiveCardIndex={setActiveCardIndex}
            cardCount={cardCount}
            handlePrevCard={handlePrevCard}
            handleNextCard={handleNextCard}
            onSelectCard={handleSelectCard}
            onOpenProjectBox={onOpenProjectBox}
            onOpenGallery={onOpenGallery}
          />
        )}
      </div>

      {/* Error Banner & Collapsible Prompt */}
      <TurntablePromptFooter
        error={error}
        generating={generating}
        activePrompt={activePrompt}
        promptOpen={promptOpen}
        setPromptOpen={setPromptOpen}
        copied={copied}
        copyPrompt={copyPrompt}
      />

      {/* Full-Screen Master Canvas Inspection Modal */}
      <AnimatePresence>
        {isExpanded && generatedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsExpanded(false)}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl flex items-center justify-center p-6 lg:p-12 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              aria-label="Close fullscreen preview"
              className="absolute top-6 right-6 size-10 rounded-xl bg-white/10 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] flex items-center justify-center transition-colors z-50 border border-white/20 shadow-2xl cursor-pointer"
              title="Close Fullscreen"
            >
              <X className="size-5" />
            </button>

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-7xl max-h-full flex items-center justify-center"
            >
              <img
                src={resolveUrl(generatedImage)}
                alt="Full resolution generated asset"
                className="max-w-full max-h-[85dvh] w-auto h-auto object-contain rounded-2xl border border-white/20 shadow-[0_0_100px_rgba(213,255,64,0.15)]"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inpaint Brush Editor Modal */}
      {inpaintOpen && generatedImage && (
        <InpaintEditor
          isOpen={inpaintOpen}
          onClose={() => setInpaintOpen(false)}
          imageUrl={generatedImage}
          userId={userId}
          onSave={(newImgUrl) => {
            setGeneratedImage(newImgUrl);
            setInpaintOpen(false);
          }}
        />
      )}
    </div>
  );
}
