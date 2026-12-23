import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Film } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { useSidePanelState } from './sidepanel/hooks/useSidePanelState';
import { SidePanelTabs } from './sidepanel/SidePanelTabs';
import { PromptStudio } from './sidepanel/PromptStudio';
import { SeedanceTab } from './sidepanel/SeedanceTab';
import { Magi2Tab } from './sidepanel/Magi2Tab';
import { CinemaBanner } from './sidepanel/CinemaBanner';
import { CinemaEngineRow } from './sidepanel/CinemaEngineRow';
import { AnimeEngineRow } from './sidepanel/AnimeEngineRow';
import { AnimeTab } from './sidepanel/AnimeTab';
import { OmniMultiTab } from './sidepanel/OmniMultiTab';
import { RemixTab } from './sidepanel/RemixTab';
import { MotionControlTab } from './sidepanel/MotionControlTab';
import { KeyframeTab } from './sidepanel/KeyframeTab';
import { ParametersSection } from './sidepanel/ParametersSection';
import { SidePanelFooter } from './sidepanel/SidePanelFooter';
import { GalleryPickerModal } from './sidepanel/GalleryPickerModal';
import { SegmentedControl, GlassSelect } from './sidepanel/SidePanelControls';
import { VIVIX_MAX_SEED } from '../../config/vivixVideo';

export { SegmentedControl, GlassSelect };

export const SidePanel = React.memo((props) => {
  const {
    isOpen,
    onClose,
    inlineMode = false,
    panelTab = 'omni',
    setPanelTab,
    activeEngine,
    setActiveEngine,
    activeTab,
    setActiveTab,
    gallery = [],
    duration = 6,
    setDuration,
    aspectRatio = '16:9',
    setAspectRatio,
    resolution = '720p',
    setResolution,
    generateAudio = false,
    setGenerateAudio,
    generateMusic = false,
    setGenerateMusic,
    canGenerate = true,
    isBusy = false,
    activeJobsCount = 0,
    maxConcurrent = 4,
    showRefBoard,
    setShowRefBoard,
    setExtensionSourceVideo,
    extensionSourceVideo,
    extensionDuration,
    setExtensionDuration,
    omniPromptText,
    promptText
  } = props;

  const state = useSidePanelState(props);
  const isCinema = panelTab === 'magi-2';
  const isAnime = panelTab === 'anime';
  const vivixSelected = isCinema && state.usesVivix;
  const isMobileKeyboardOpen = useAppStore(s => s.isMobileKeyboardOpen);
  const handleSharedAspectRatio = React.useCallback((nextRatio) => {
    setAspectRatio?.(nextRatio);
    state.setVivixAspectRatio?.(nextRatio);
  }, [setAspectRatio, state.setVivixAspectRatio]);

  const renderPromptStudioWrapper = (placeholder) => (
    <PromptStudio
      placeholderText={placeholder}
      handleAiWritePrompt={state.handleAiWritePrompt}
      isAiWriting={state.isAiWriting}
      mentionSearch={state.mentionSearch}
      availableMentionItems={state.availableMentionItems}
      selectMention={state.selectMention}
      textareaRef={state.textareaRef}
      localPrompt={state.localPrompt}
      handlePromptChange={state.handlePromptChange}
      handlePromptBlur={state.handlePromptBlur}
      updateCursorState={state.updateCursorState}
      lastPreview={state.lastPreview}
      firstPreview={state.firstPreview}
      panelTab={panelTab}
      omniMultiImages={state.omniMultiImages}
      omniMultiVideos={state.omniMultiVideos}
      insertTagAtCursor={state.insertTagAtCursor}
    />
  );

  const renderModeTabs = (overlay = false) => (
    <SidePanelTabs
      overlay={overlay}
      hideOverlayGalleryButton={overlay && typeof onClose === 'function'}
      showDocs={state.showDocs}
      setShowDocs={state.setShowDocs}
      onClose={onClose}
      panelTab={panelTab}
      setPanelTab={setPanelTab}
      setActiveTab={setActiveTab}
      setActiveEngine={setActiveEngine}
      cinemaEngine={state.cinemaEngine}
      multiRefEngine={state.multiRefEngine}
      seedanceSubModel={state.seedanceSubModel}
      resolution={resolution}
      setResolution={setResolution}
      duration={duration}
      setDuration={setDuration}
      transitionSubTab={state.transitionSubTab}
      remixEngine={state.remixEngine}
      setRemixEngine={state.setRemixEngine}
      motionEngine={state.motionEngine}
      userCredits={state.userCredits}
      galleryCount={gallery?.length || 0}
      isBusy={isBusy}
    />
  );

  const panelContent = (
    <div
      style={{ fontFamily: "'Geist', 'Inter', system-ui, sans-serif" }}
      className={cn(
        "h-full bg-[#07070b] flex flex-col z-10 overflow-hidden relative antialiased tracking-[-0.01em]",
        inlineMode
          ? "w-full border-r border-white/[0.08]"
          : "w-full md:w-[350px] lg:w-[370px] border-r border-white/[0.08] shadow-[20px_0_60px_rgba(0,0,0,0.8)]"
      )}
    >
      {isMobileKeyboardOpen && renderModeTabs()}

      {/* Mobile Gallery shortcut pinned outside the scroll container so it never scrolls up and hides */}
      {!isMobileKeyboardOpen && typeof onClose === 'function' && (
        <div className="absolute top-3.5 right-3.5 z-50 md:hidden">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Open Studio Gallery"
            className="shrink-0 inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11px] font-extrabold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer"
          >
            <Film className="size-3.5 stroke-[2.4]" />
            <span>Gallery</span>
            {isBusy && <span className="size-2 rounded-full bg-emerald-600 animate-ping" />}
            {(gallery?.length || 0) > 0 && (
              <span className="rounded-md bg-[#08090C] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-[#D5FF40] tabular-nums leading-none">
                {gallery.length}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Hidden File Inputs */}
      <input type="file" ref={state.startFrameInputRef} accept="image/*" className="hidden" onChange={state.handleStartFrameSelect} />
      <input type="file" ref={state.endFrameInputRef} accept="image/*" className="hidden" onChange={state.handleEndFrameSelect} />
      <input type="file" ref={state.videoInputRef} accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={state.handleVideoSelect} />
      <input type="file" ref={state.motionImageInputRef} accept="image/*" className="hidden" onChange={state.handleMotionSubjectSelect} />
      <input type="file" ref={state.remixImageInputRef} accept="image/*" className="hidden" onChange={state.handleRemixImageUpload} />
      <input type="file" ref={state.motionVideoInputRef} accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={state.handleMotionVideoSelect} />
      <input type="file" ref={state.seedanceFirstFrameInputRef} accept="image/*" className="hidden" onChange={state.handleSeedanceFirstFrameSelect} />
      <input type="file" ref={state.seedanceLastFrameInputRef} accept="image/*" className="hidden" onChange={state.handleSeedanceLastFrameSelect} />

      {/* Hidden Inputs for Seedance Images, Videos, Audios */}
      {state.seedanceImageRefs?.map((ref, idx) => (
        <input key={`seedance_img_in_${idx}`} type="file" ref={ref} accept="image/*" className="hidden" onChange={(e) => state.handleSeedanceImageSelect(e, idx)} />
      ))}
      {state.seedanceVideoRefs?.map((ref, idx) => (
        <input key={`seedance_vid_in_${idx}`} type="file" ref={ref} accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => state.handleSeedanceVideoSelect(e, idx)} />
      ))}
      {state.seedanceAudioRefs?.map((ref, idx) => (
        <input key={`seedance_aud_in_${idx}`} type="file" ref={ref} accept="audio/*" className="hidden" onChange={(e) => state.handleSeedanceAudioSelect(e, idx)} />
      ))}

      {/* Hidden Inputs for MAGI-2 Reference Images, Videos, Audio */}
      <input type="file" ref={state.magi2ImageInputRef} accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={state.handleMagi2ImageSelect} />
      <input type="file" ref={state.magi2VideoInputRef} accept={vivixSelected ? 'video/mp4,video/quicktime,video/webm' : 'video/mp4,video/quicktime'} className="hidden" onChange={state.handleMagi2VideoSelect} />
      <input type="file" ref={state.magi2AudioInputRef} accept={vivixSelected ? 'audio/mpeg,audio/mp3,audio/wav,audio/mp4,audio/ogg,audio/webm' : 'audio/mpeg,audio/mp3,audio/wav'} className="hidden" onChange={state.handleMagi2AudioSelect} />

      {/* 2. Scrollable Body Controls (Banner scrolls up; Cinema Engine row sticks in header) */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col custom-scrollbar">
        {!isMobileKeyboardOpen && (
          <CinemaBanner modeKey={panelTab}>
            {renderModeTabs(true)}
          </CinemaBanner>
        )}
        {isCinema && (
          <CinemaEngineRow
            cinemaEngine={state.cinemaEngine}
            setCinemaEngine={state.setCinemaEngine}
            duration={vivixSelected ? state.vivixDuration : duration}
            setDuration={vivixSelected ? state.setVivixDuration : setDuration}
            resolution={vivixSelected ? state.vivixResolution : resolution}
            setResolution={vivixSelected ? state.setVivixResolution : setResolution}
            aspectRatio={aspectRatio}
            setAspectRatio={handleSharedAspectRatio}
            reserveMobileGallerySpace={typeof onClose === 'function'}
          />
        )}
        {isAnime && (
          <AnimeEngineRow
            animeEngine={activeEngine}
            setAnimeEngine={setActiveEngine}
            reserveMobileGallerySpace={typeof onClose === 'function'}
          />
        )}
        <div className={cn('flex-1 flex flex-col gap-2.5 px-2 pb-2', (isCinema || isAnime) ? 'pt-0' : 'pt-2')}>
        {isCinema ? (
          <Magi2Tab
            filmSelected={vivixSelected}
            referenceLimits={state.cinemaReferenceLimits}
            videoRange={state.cinemaReferenceVideoRange}
            maxSeed={vivixSelected ? VIVIX_MAX_SEED : undefined}
            magi2Images={state.magi2Images}
            magi2Videos={state.magi2Videos}
            magi2Audios={state.magi2Audios}
            magi2Seed={state.magi2Seed}
            setMagi2Seed={state.setMagi2Seed}
            magi2ImageInputRef={state.magi2ImageInputRef}
            magi2VideoInputRef={state.magi2VideoInputRef}
            magi2AudioInputRef={state.magi2AudioInputRef}
            handleRemoveMagi2Image={state.handleRemoveMagi2Image}
            handleRemoveMagi2Video={state.handleRemoveMagi2Video}
            handleRemoveMagi2Audio={state.handleRemoveMagi2Audio}
            setGalleryPickerSlot={state.setGalleryPickerSlot}
            insertTagAtCursor={state.insertTagAtCursor}
            refMetaByUrl={state.refMetaByUrl}
            renderPromptStudio={renderPromptStudioWrapper}
          />
        ) : isAnime ? (
          <AnimeTab
            magi2Images={state.magi2Images}
            magi2ImageInputRef={state.magi2ImageInputRef}
            handleRemoveMagi2Image={state.handleRemoveMagi2Image}
            insertTagAtCursor={state.insertTagAtCursor}
            refMetaByUrl={state.refMetaByUrl}
            renderPromptStudio={renderPromptStudioWrapper}
          />
        ) : (panelTab === 'seedance' || panelTab === 'seedance-2.5') ? (
          <SeedanceTab
            panelTab={panelTab}
            activeSeedanceItems={state.activeSeedanceItems}
            seedanceAddMenuOpen={state.seedanceAddMenuOpen}
            setSeedanceAddMenuOpen={state.setSeedanceAddMenuOpen}
            insertTagAtCursor={state.insertTagAtCursor}
            seedanceImages={state.seedanceImages}
            seedanceImageRefs={state.seedanceImageRefs}
            seedanceVideos={state.seedanceVideos}
            seedanceVideoRefs={state.seedanceVideoRefs}
            seedanceAudios={state.seedanceAudios}
            seedanceAudioRefs={state.seedanceAudioRefs}
            seedanceFirstFrameInputRef={state.seedanceFirstFrameInputRef}
            seedanceLastFrameInputRef={state.seedanceLastFrameInputRef}
            setGalleryPickerSlot={state.setGalleryPickerSlot}
            handleClearSeedanceAudio={state.handleClearSeedanceAudio}
            handleAiWritePrompt={state.handleAiWritePrompt}
            isAiWriting={state.isAiWriting}
            localPrompt={state.localPrompt}
            handlePromptChange={state.handlePromptChange}
            handlePromptBlur={state.handlePromptBlur}
            updateCursorState={state.updateCursorState}
            textareaRef={state.textareaRef}
            generateAudio={generateAudio}
            setGenerateAudio={setGenerateAudio}
            generateMusic={generateMusic}
            setGenerateMusic={setGenerateMusic}
            showRefBoard={showRefBoard}
            setShowRefBoard={setShowRefBoard}
            renderPromptStudio={renderPromptStudioWrapper}
          />
        ) : panelTab === 'omni-multi' ? (
          <OmniMultiTab
            omniMultiImages={state.omniMultiImages}
            gallery={gallery}
            setGalleryPickerSlot={state.setGalleryPickerSlot}
            handleClearMultiImage={state.handleClearMultiImage}
            insertTagAtCursor={state.insertTagAtCursor}
            multiImageRefs={state.multiImageRefs}
            handleMultiImageSelect={state.handleMultiImageSelect}
            extensionSourceVideo={extensionSourceVideo}
            setExtensionSourceVideo={setExtensionSourceVideo}
            extensionDuration={extensionDuration}
            setExtensionDuration={setExtensionDuration}
            resolution={resolution}
            handleClearMultiVideo={state.handleClearMultiVideo}
            multiVideoRefs={state.multiVideoRefs}
            handleMultiVideoSelect={state.handleMultiVideoSelect}
            refMetaByUrl={state.refMetaByUrl}
            renderPromptStudio={renderPromptStudioWrapper}
            omniMultiVideos={state.omniMultiVideos}
          />
        ) : panelTab === 'remix' ? (
          <RemixTab
            gallery={gallery}
            setGalleryPickerSlot={state.setGalleryPickerSlot}
            motionRefVideoPreview={state.motionRefVideoPreview}
            motionRefVideo={state.motionRefVideo}
            handleClearMotionVideo={state.handleClearMotionVideo}
            motionVideoInputRef={state.motionVideoInputRef}
            motionSubjectPreview={state.motionSubjectPreview}
            motionSubjectImage={state.motionSubjectImage}
            seedanceImages={state.seedanceImages}
            remixImageInputRef={state.remixImageInputRef}
            handleClearMotionSubject={state.handleClearMotionSubject}
            handleClearRemixImage={state.handleClearRemixImage}
            insertTagAtCursor={state.insertTagAtCursor}
            refMetaByUrl={state.refMetaByUrl}
            renderPromptStudio={renderPromptStudioWrapper}
            setLocalPrompt={state.setLocalPrompt}
          />
        ) : panelTab === 'motion' ? (
          <MotionControlTab
            motionEngine={state.motionEngine}
            setMotionEngine={state.setMotionEngine}
            setActiveEngine={setActiveEngine}
            setDuration={setDuration}
            gallery={gallery}
            setGalleryPickerSlot={state.setGalleryPickerSlot}
            motionSubjectPreview={state.motionSubjectPreview}
            motionSubjectImage={state.motionSubjectImage}
            handleClearMotionSubject={state.handleClearMotionSubject}
            motionImageInputRef={state.motionImageInputRef}
            isUploadingMotionImage={state.isUploadingMotionImage}
            motionRefVideoPreview={state.motionRefVideoPreview}
            motionRefVideo={state.motionRefVideo}
            motionRefVideoDuration={state.motionRefVideoDuration}
            handleClearMotionVideo={state.handleClearMotionVideo}
            motionVideoInputRef={state.motionVideoInputRef}
            isUploadingMotionVideo={state.isUploadingMotionVideo}
            setLocalPrompt={state.setLocalPrompt}
            renderPromptStudio={renderPromptStudioWrapper}
            resolution={resolution}
            setResolution={setResolution}
            motionMode={state.motionMode}
            setMotionMode={state.setMotionMode}
            aspectRatio={aspectRatio}
            setAspectRatio={setAspectRatio}
            generateAudio={generateAudio}
            setGenerateAudio={setGenerateAudio}
            generateMusic={generateMusic}
            setGenerateMusic={setGenerateMusic}
            characterOrientation={state.characterOrientation}
            setCharacterOrientation={state.setCharacterOrientation}
            backgroundSource={state.backgroundSource}
            setBackgroundSource={state.setBackgroundSource}
          />
        ) : (
          <KeyframeTab
            panelTab={panelTab}
            transitionSubTab={state.transitionSubTab}
            setTransitionSubTab={state.setTransitionSubTab}
            setActiveEngine={setActiveEngine}
            resolution={resolution}
            setResolution={setResolution}
            duration={duration}
            gallery={gallery}
            setGalleryPickerSlot={state.setGalleryPickerSlot}
            omniFirstFramePreview={state.omniFirstFramePreview}
            firstFramePreview={state.firstFramePreview}
            seedanceFirstFrame={state.seedanceFirstFrame}
            handleClearStartFrame={state.handleClearStartFrame}
            startFrameInputRef={state.startFrameInputRef}
            insertTagAtCursor={state.insertTagAtCursor}
            omniLastFramePreview={state.omniLastFramePreview}
            lastFramePreview={state.lastFramePreview}
            seedanceLastFrame={state.seedanceLastFrame}
            handleClearEndFrame={state.handleClearEndFrame}
            endFrameInputRef={state.endFrameInputRef}
            renderPromptStudio={renderPromptStudioWrapper}
            omniRefVideoPreview={state.omniRefVideoPreview}
            omniRefVideoDuration={state.omniRefVideoDuration}
            handleClearRefVideo={state.handleClearRefVideo}
            videoInputRef={state.videoInputRef}
            isVideoUploading={state.isVideoUploading}
          />
        )}
        </div>
      </div>

      {/* 3. Pinned Bottom Action Dock (hidden on mobile while soft keyboard is open so prompt & paste stay unobstructed) */}
      <div className={cn(
        "px-2.5 pt-2.5 border-t border-white/[0.09] bg-neutral-950/95 backdrop-blur-xl shrink-0 z-20 space-y-2.5 mt-auto shadow-[0_-12px_32px_rgba(0,0,0,0.65)]",
        inlineMode ? "pb-2.5" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
        isMobileKeyboardOpen && "hidden md:block"
      )}>
        <ParametersSection
          panelTab={panelTab}
          cinemaEngine={state.cinemaEngine}
          setCinemaEngine={state.setCinemaEngine}
          vivixSelected={vivixSelected}
          transitionSubTab={state.transitionSubTab}
          aspectRatio={vivixSelected ? state.vivixAspectRatio : aspectRatio}
          setAspectRatio={vivixSelected ? state.setVivixAspectRatio : setAspectRatio}
          aspectOptions={state.aspectOptions}
          duration={vivixSelected ? state.vivixDuration : duration}
          setDuration={vivixSelected ? state.setVivixDuration : setDuration}
          resolution={vivixSelected ? state.vivixResolution : resolution}
          setResolution={vivixSelected ? state.setVivixResolution : setResolution}
          resolutionOptions={state.resolutionOptions}
          generateAudio={generateAudio}
          setGenerateAudio={setGenerateAudio}
          generateMusic={generateMusic}
          setGenerateMusic={setGenerateMusic}
          activeEngine={activeEngine}
          setActiveEngine={setActiveEngine}
          transitionModelOptions={state.transitionModelOptions}
          transitionMiniDurationOptions={state.transitionMiniDurationOptions}
          transition25DurationOptions={state.transition25DurationOptions}
          isAdmin={state.isAdmin}
          seedanceProvider={state.seedanceProvider}
          setSeedanceProvider={state.setSeedanceProvider}
          seedanceProviderOptions={state.seedanceProviderOptions}
          seedance25ModelOptions={state.seedance25ModelOptions}
          seedance25DurationOptions={state.seedance25DurationOptions}
          seedanceSubModel={state.seedanceSubModel}
          setSeedanceSubModel={state.setSeedanceSubModel}
          seedanceModelOptions={state.seedanceModelOptions}
          seedanceDurationOptions={state.seedanceDurationOptions}
          motionRefVideoDuration={state.motionRefVideoDuration}
          motionMode={state.motionMode}
          setMotionMode={state.setMotionMode}
          motionEngine={state.motionEngine}
          characterOrientation={state.characterOrientation}
          setCharacterOrientation={state.setCharacterOrientation}
          backgroundSource={state.backgroundSource}
          setBackgroundSource={state.setBackgroundSource}
          multiRefEngine={state.multiRefEngine}
          setMultiRefEngine={state.setMultiRefEngine}
          multiRefEngineOptions={state.multiRefEngineOptions}
          remixEngine={state.remixEngine}
          setRemixEngine={state.setRemixEngine}
          vortexDurationOptions={state.vortexDurationOptions}
          durationOptions={state.durationOptions}
        />

        <SidePanelFooter
          panelTab={panelTab}
          transitionSubTab={state.transitionSubTab}
          activeEngine={activeEngine}
          calculatedCredits={state.calculatedCredits}
          userCredits={state.userCredits}
          isCooldown={state.isCooldown}
          isBusy={isBusy}
          extensionSourceVideo={extensionSourceVideo}
          triggerGenerateOmni={state.triggerGenerateOmni}
          triggerGenerateRemix={state.triggerGenerateRemix}
          triggerGenerateSeedance={state.triggerGenerateSeedance}
          triggerGenerateMagi2={state.triggerGenerateMagi2}
          triggerGenerateAnime={state.triggerGenerateAnime}
          triggerGenerateTransitionFilm={state.triggerGenerateTransitionFilm}
          magi2RefCount={(state.magi2Images?.length || 0) + (state.magi2Videos?.length || 0) + (state.magi2Audios?.length || 0)}
          animeImageCount={state.magi2Images?.length || 0}
          triggerGenerateMotion={state.triggerGenerateMotion}
          triggerGenerateVeo={state.triggerGenerateVeo}
          motionRefVideoPreview={state.motionRefVideoPreview}
          motionRefVideo={state.motionRefVideo}
          videoPreview={state.videoPreview}
          promptText={promptText}
          omniPromptText={omniPromptText}
          localPrompt={state.localPrompt}
          motionSubjectPreview={state.motionSubjectPreview}
          motionSubjectImage={state.motionSubjectImage}
          omniMultiImages={state.omniMultiImages}
          omniMultiVideos={state.omniMultiVideos}
          omniRefVideoPreview={state.omniRefVideoPreview}
          canGenerate={canGenerate}
          activeJobsCount={activeJobsCount}
          maxConcurrent={maxConcurrent}
          extensionDuration={extensionDuration}
        />
      </div>

      {/* 4. Gallery Picker Modal */}
      <GalleryPickerModal
        galleryPickerSlot={state.galleryPickerSlot}
        setGalleryPickerSlot={state.setGalleryPickerSlot}
        gallery={gallery}
        setExtensionSourceVideo={setExtensionSourceVideo}
        handlePickFirstFrame={state.handlePickFirstFrame}
        handlePickLastFrame={state.handlePickLastFrame}
        handlePickSeedanceFirstFrame={state.handlePickSeedanceFirstFrame}
        handlePickSeedanceLastFrame={state.handlePickSeedanceLastFrame}
        handlePickSeedanceImage={state.handlePickSeedanceImage}
        handlePickRemixImage={state.handlePickRemixImage}
        handlePickSeedanceVideo={state.handlePickSeedanceVideo}
        handlePickMagi2Image={state.handlePickMagi2Image}
        handlePickMagi2Video={state.handlePickMagi2Video}
        handlePickMotionSubject={state.handlePickMotionSubject}
        handlePickMotionVideo={state.handlePickMotionVideo}
        handlePickGalleryImage={state.handlePickGalleryImage}
        handlePickGalleryVideo={state.handlePickGalleryVideo}
      />
    </div>
  );

  if (inlineMode) {
    return panelContent;
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className={cn(
          "fixed inset-0 pointer-events-none flex justify-start",
          panelTab === 'magi-2' ? "z-[110] md:z-50" : "z-50"
        )}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 md:backdrop-blur-sm pointer-events-auto"
          />

          <motion.aside
            initial={{ x: '-100%', opacity: 0.5 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            style={{ willChange: 'transform', transform: 'translateZ(0)' }}
            className="pointer-events-auto w-full md:w-[350px] lg:w-[370px] h-full z-10"
          >
            {panelContent}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
});

SidePanel.displayName = 'SidePanel';

export default SidePanel;
