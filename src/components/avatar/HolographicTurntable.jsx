import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FolderPlus, Check, CheckCircle2, Loader2 } from 'lucide-react';
import { InpaintEditor } from '../common/InpaintEditor';
import { resolveUrl, getApiUrl } from '../../config/apiConfig';
import { AvatarStudioHeader } from '../avatarStudio/components/AvatarStudioHeader';
import { useTurntableState } from './turntable/hooks/useTurntableState';
import TurntableTopControls from './turntable/components/TurntableTopControls';
import TurntableLoadingState from './turntable/components/TurntableLoadingState';
import TurntableGeneratedView from './turntable/components/TurntableGeneratedView';
import TurntableStageViews from './turntable/components/TurntableStageViews';
import TurntablePromptFooter from './turntable/components/TurntablePromptFooter';

function triggerDirectImageDownload(rawUrl, rawName = 'character-sheet') {
  if (!rawUrl) return;
  const cleanSlug =
    String(rawName || 'character-sheet')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'character-sheet';
  const filename = `zerolens-${cleanSlug}-${Date.now()}.png`;

  if (rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) {
    const a = document.createElement('a');
    a.href = rawUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  const downloadUrl = getApiUrl(
    `/api/proxy-image?url=${encodeURIComponent(rawUrl)}&download=${encodeURIComponent(filename)}`
  );
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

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
  cloudProjects = [],
  activeCloudProject = null,
  onSelectCloudProject,
  projectAssetCount = 0,
  setIsGalleryOpen,
  galleryCount = 0,
  userCredits = 0,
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
    activeStatuses,
    activeOrbitCards,
    cardCount,
    handlePrevCard,
    handleNextCard,
    copyPrompt,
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

  const handleDownloadCard = (char) => {
    if (!char?.image) return;
    triggerDirectImageDownload(char.rawUrl || char.image, char.name);
  };

  const modalFieldLabel =
    effectiveCategory === 'location'
      ? 'Location Name'
      : effectiveCategory === 'prop'
      ? 'Prop Name'
      : 'Character Name';

  return (
    <div className="flex-1 flex flex-col rounded-3xl overflow-hidden relative min-h-0 bg-gradient-to-b from-[#111520] via-[#0B0E15] to-[#06080D] border border-white/[0.1] shadow-[0_24px_70px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] select-none font-sans">
      {/* Unified Overlay Bar Inside the Big Stage Box (Left: Project Box / History / Shorts · Right: 3D Deck / Grid Wall / Spotlight) */}
      <div className="absolute top-3.5 inset-x-3.5 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto">
          <AvatarStudioHeader
            part="actions"
            activeMode={activeMode}
            onOpenProjectBox={onOpenProjectBox}
            cloudProjects={cloudProjects}
            activeCloudProject={activeCloudProject}
            onSelectCloudProject={onSelectCloudProject}
            projectAssetCount={projectAssetCount}
            setIsGalleryOpen={setIsGalleryOpen}
            galleryCount={galleryCount}
            userCredits={userCredits}
          />
        </div>

        <div className="pointer-events-auto ml-auto">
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
        </div>
      </div>

      {/* Main Stage Viewport */}
      <div className="flex-1 flex flex-col items-center justify-center relative overflow-hidden p-3 sm:p-5 pt-16 sm:pt-16 min-h-0">
        {generating && (
          <TurntableLoadingState
            activeMode={activeMode}
            activeStatuses={activeStatuses}
            statusIndex={statusIndex}
          />
        )}

        {!generating && generatedImage && (
          <TurntableGeneratedView
            generatedImage={generatedImage}
            activeMode={activeMode}
            effectiveCategory={effectiveCategory}
            defaultSaveName={defaultSaveName}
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
            onDownloadCard={handleDownloadCard}
            onOpenProjectBox={onOpenProjectBox}
            onOpenGallery={onOpenGallery}
          />
        )}
      </div>

      <TurntablePromptFooter
        error={error}
        generating={generating}
        activePrompt={activePrompt}
        promptOpen={promptOpen}
        setPromptOpen={setPromptOpen}
        copied={copied}
        copyPrompt={copyPrompt}
      />

      {/* Fullscreen Preview */}
      <AnimatePresence>
        {isExpanded && generatedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsExpanded(false)}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-4 sm:p-8 gap-4 overflow-hidden select-auto"
          >
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              aria-label="Close fullscreen preview"
              className="absolute top-5 right-5 size-10 rounded-xl bg-white/10 hover:bg-[#D5FF40] text-white hover:text-[#0A0B0E] flex items-center justify-center transition-colors z-50 border border-white/15 cursor-pointer"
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
                className="max-w-full max-h-[80dvh] w-auto h-auto object-contain rounded-xl border border-white/15"
              />
            </div>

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
                  className="w-full rounded-xl border border-[#D5FF40]/45 bg-[#12151E] p-2.5 flex flex-col sm:flex-row sm:items-center gap-2"
                >
                  <label className="text-xs font-semibold text-[#D5FF40] shrink-0 px-1">
                    {modalFieldLabel}
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={modalSaveName}
                    onChange={(e) => setModalSaveName(e.target.value)}
                    placeholder={defaultSaveName}
                    className="flex-1 min-w-0 bg-[#08090D] border border-white/[0.12] rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-[#7E828E] focus:outline-none focus:border-[#D5FF40]"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="submit"
                      disabled={savingToProjectBox}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#D5FF40] px-3.5 py-1.5 text-xs font-bold text-[#0A0B0E] cursor-pointer"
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
                      aria-label="Cancel"
                      className="size-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center cursor-pointer"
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
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    savedToProjectBoxOk
                      ? 'bg-emerald-500/20 border border-emerald-400/50 text-[#00FF87]'
                      : 'bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E]'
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

      {/* Brush Retouch Modal — passes both onDone and onSave */}
      {inpaintOpen && generatedImage && (
        <InpaintEditor
          onClose={() => setInpaintOpen(false)}
          imageUrl={generatedImage}
          userId={userId}
          onDone={(newImgUrl) => {
            setGeneratedImage(newImgUrl);
            setInpaintOpen(false);
          }}
        />
      )}
    </div>
  );
}
