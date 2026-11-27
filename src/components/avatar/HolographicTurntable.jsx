import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FolderPlus, Check, CheckCircle2, Loader2 } from 'lucide-react';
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
  getNextDefaultSaveName,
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

  const [inspectedCategory, setInspectedCategory] = useState(null);
  const [modalShowSavePrompt, setModalShowSavePrompt] = useState(false);
  const [modalSaveName, setModalSaveName] = useState('');

  useEffect(() => {
    if (generating) {
      setInspectedCategory(null);
    }
  }, [generating]);

  useEffect(() => {
    setModalShowSavePrompt(false);
    setModalSaveName('');
  }, [generatedImage, isExpanded]);

  const effectiveCategory =
    inspectedCategory ||
    (activeMode === 'location'
      ? 'location'
      : activeMode === 'prop'
      ? 'prop'
      : 'character_sheet');

  const defaultSaveName =
    getNextDefaultSaveName?.(effectiveCategory) ||
    (effectiveCategory === 'location'
      ? 'Location 1'
      : effectiveCategory === 'prop'
      ? 'Prop 1'
      : 'Character 1');

  const handleSelectCard = (char) => {
    if (char.image) {
      const arch = String(char.archetype || '').toUpperCase();
      const cat =
        arch === 'LOCATION'
          ? 'location'
          : arch === 'OBJECT' || arch === 'PROP'
          ? 'prop'
          : 'character_sheet';
      setInspectedCategory(cat);
      setGeneratedImage(char.image);
      if (char.prompt && setActivePrompt) setActivePrompt(char.prompt);
    }
  };

  const modalFieldLabel =
    effectiveCategory === 'location'
      ? 'Location Name (Optional)'
      : effectiveCategory === 'prop'
      ? 'Prop Name (Optional)'
      : 'Character Name (Optional)';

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
          <div
            className="absolute -top-28 left-1/2 -translate-x-1/2 w-[680px] h-[300px] rounded-full opacity-75"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(213,255,64,0.14) 0%, rgba(0,255,135,0.04) 45%, transparent 72%)',
            }}
          />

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

          <div
            className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[420px] sm:w-[560px] h-[96px] rounded-full border border-[#D5FF40]/20 shadow-[0_0_50px_rgba(213,255,64,0.08),inset_0_0_30px_rgba(213,255,64,0.08)]"
            style={{ transform: 'rotateX(72deg)' }}
          />
        </div>

        {/* Top Stage Controls */}
        <TurntableTopControls
          generatedImage={generatedImage}
          onBackToStage={() => {
            setInspectedCategory(null);
            setGeneratedImage('');
          }}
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

        {/* STATE 2: Finished / Inspected Asset on 3D Pedestal */}
        {!generating && generatedImage && (
          <TurntableGeneratedView
            generatedImage={generatedImage}
            activeMode={activeMode}
            effectiveCategory={effectiveCategory}
            defaultSaveName={defaultSaveName}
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
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-4 sm:p-8 gap-4 overflow-hidden select-auto"
          >
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              aria-label="Close fullscreen preview"
              className="absolute top-5 right-5 size-10 rounded-xl bg-white/10 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] flex items-center justify-center transition-colors z-50 border border-white/20 shadow-2xl cursor-pointer"
              title="Close Fullscreen"
            >
              <X className="size-5" />
            </button>

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-7xl flex-1 min-h-0 flex items-center justify-center"
            >
              <img
                src={resolveUrl(generatedImage)}
                alt="Full resolution generated asset"
                className="max-w-full max-h-[78dvh] w-auto h-auto object-contain rounded-2xl border border-white/20 shadow-[0_0_100px_rgba(213,255,64,0.15)]"
              />
            </div>

            {/* Bottom Save-to-Project Bar inside Fullscreen Inspect */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl flex flex-col items-center gap-2 z-50"
            >
              {modalShowSavePrompt && !savedToProjectBoxOk ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const chosen = modalSaveName.trim() || defaultSaveName;
                    saveToProjectBox?.(generatedImage, chosen, effectiveCategory);
                    setModalShowSavePrompt(false);
                  }}
                  className="w-full rounded-2xl border border-[#D5FF40]/50 bg-[#0E121B]/95 p-2.5 flex flex-col sm:flex-row sm:items-center gap-2 shadow-2xl"
                >
                  <label className="text-[11px] font-bold text-[#D5FF40] shrink-0 px-1">
                    {modalFieldLabel}:
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={modalSaveName}
                    onChange={(e) => setModalSaveName(e.target.value)}
                    placeholder={`Default: ${defaultSaveName}`}
                    className="flex-1 min-w-0 bg-[#07090D] border border-white/[0.14] rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-[#7E8596] focus:outline-none focus:border-[#D5FF40]"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="submit"
                      disabled={savingToProjectBox}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-b from-[#E5FF73] to-[#C8F135] px-3.5 py-1.5 text-xs font-extrabold text-[#090B0F] cursor-pointer"
                    >
                      {savingToProjectBox ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Check className="size-3.5" />
                      )}
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalShowSavePrompt(false)}
                      className="size-8 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  disabled={savingToProjectBox || savedToProjectBoxOk}
                  onClick={() => setModalShowSavePrompt(true)}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    savedToProjectBoxOk
                      ? 'bg-emerald-500/20 border border-emerald-400/50 text-[#00FF87]'
                      : 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] hover:brightness-105 text-[#090B0F] shadow-[0_3px_0_#6E8B10]'
                  }`}
                >
                  {savedToProjectBoxOk ? (
                    <CheckCircle2 className="size-4" />
                  ) : (
                    <FolderPlus className="size-4" />
                  )}
                  <span>
                    {savedToProjectBoxOk
                      ? `Saved in ${activeProjectTitle || 'Project'}`
                      : activeProjectTitle
                      ? `Save to ${activeProjectTitle}`
                      : 'Save to Project'}
                  </span>
                </button>
              )}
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
