import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Maximize2 } from 'lucide-react';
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
  saveToGallery,
  saving,
  savedOk,
  setGeneratedImage,
  setActivePrompt,
  onApplyPreset,
  userId = 'anon',
  activeMode = 'character',
  gallery = [],
  onOpenGallery
}) {
  const {
    stageView,
    setStageView,
    orbitSource,
    setOrbitSource,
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
    userGalleryItems,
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
    <div className="flex-1 flex flex-col bg-[#0C0C0E] border border-white/10 rounded-2xl overflow-hidden relative min-h-[520px] shadow-[0_20px_80px_rgba(0,0,0,0.8)] select-none font-['Poppins',sans-serif]">
      {/* ── Main Viewport Area ──────────────────────────────────────────────── */}
      <div 
        className="flex-1 flex flex-col items-center justify-center relative overflow-hidden p-2 perspective-[1400px]"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Animated Cybernetic Ambient Background */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div 
            className="absolute inset-0 opacity-[0.03]" 
            style={{
              backgroundImage: 'linear-gradient(to right, #D5FF40 1px, transparent 1px), linear-gradient(to bottom, #D5FF40 1px, transparent 1px)',
              backgroundSize: '48px 48px'
            }}
          />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-gradient-to-tr from-[#D5FF40]/5 via-cyan-500/5 to-purple-500/5 rounded-full blur-[140px]" />
          
          <div className="absolute top-4 left-4 w-4 h-4 border-t border-l border-white/10 pointer-events-none" />
          <div className="absolute top-4 right-4 w-4 h-4 border-t border-r border-white/10 pointer-events-none" />
          <div className="absolute bottom-4 left-4 w-4 h-4 border-b border-l border-white/10 pointer-events-none" />
          <div className="absolute bottom-4 right-4 w-4 h-4 border-b border-r border-white/10 pointer-events-none" />
        </div>

        {/* Floating Controls at Top Right */}
        <TurntableTopControls
          generatedImage={generatedImage}
          onBackToStage={() => setGeneratedImage('')}
          stageView={stageView}
          setStageView={setStageView}
          orbitSource={orbitSource}
          setOrbitSource={setOrbitSource}
          userGalleryCount={userGalleryItems.length}
          galleryLength={gallery?.length || 0}
          onOpenGallery={onOpenGallery}
        />

        {/* STATE 1: Active Generation in Progress */}
        {generating && (
          <TurntableLoadingState
            activeMode={activeMode}
            activeStatuses={activeStatuses}
            statusIndex={statusIndex}
          />
        )}

        {/* STATE 2: Finished Generated Character Board */}
        {!generating && generatedImage && (
          <TurntableGeneratedView
            generatedImage={generatedImage}
            activeMode={activeMode}
            tilt={tilt}
            setIsExpanded={setIsExpanded}
            setInpaintOpen={setInpaintOpen}
            saveToGallery={saveToGallery}
            saving={saving}
            savedOk={savedOk}
            onOpenGallery={onOpenGallery}
            galleryLength={gallery?.length || 0}
            downloadImage={downloadImage}
          />
        )}

        {/* STATE 3: Cinematic Stage & Gallery (3D Deck | Cinema Wall | Spotlight) */}
        {!generating && !generatedImage && (
          <TurntableStageViews
            stageView={stageView}
            activeOrbitCards={activeOrbitCards}
            activeCardIndex={activeCardIndex}
            setActiveCardIndex={setActiveCardIndex}
            cardCount={cardCount}
            handlePrevCard={handlePrevCard}
            handleNextCard={handleNextCard}
            onSelectCard={handleSelectCard}
            onOpenGallery={onOpenGallery}
            galleryLength={gallery?.length || 0}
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
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl flex items-center justify-center p-6 lg:p-12 overflow-hidden"
          >
            <button
              onClick={() => setIsExpanded(false)}
              className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/10 hover:bg-[#D5FF40] text-white hover:text-black flex items-center justify-center transition-all z-50 border border-white/20 shadow-2xl cursor-pointer"
              title="Close Fullscreen"
            >
              <Maximize2 className="w-4 h-4 rotate-180" />
            </button>

            <div className="relative max-w-7xl max-h-full flex items-center justify-center">
              <img
                src={resolveUrl(generatedImage)}
                alt="Full resolution generated character sheet"
                className="max-w-full max-h-[85vh] w-auto h-auto object-contain rounded-2xl border border-white/20 shadow-[0_0_100px_rgba(213,255,64,0.15)]"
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

      {/* CSS Keyframes for Scan Sweep */}
      <style>{`
        @keyframes scanSweep {
          0% { top: 0%; opacity: 0; }
          20% { opacity: 0.6; }
          80% { opacity: 0.6; }
          100% { top: 100%; opacity: 0; }
        }
      `}</style>
    </div>
  );
}
