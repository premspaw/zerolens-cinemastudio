/**
 * ZeroLens — Cinema Studio
 * Gallery-background layout with floating chat input.
 * Engines: Veo 3.1 + Seedance 2.0 Generating Engine
 * Modularized Architecture
 */

import React, { useState } from 'react';
import { isVivixVideoModel } from '../../config/vivixVideo';
import { AnimatePresence } from 'framer-motion';
import { useAppStore } from '../../store';
import { useCinematicStudio } from './hooks/useCinematicStudio';
import { CinematicHeader } from './components/CinematicHeader';
import { CinemaJobsDialog } from './components/CinemaJobsDialog';
import { CinematicGallery } from './components/CinematicGallery';
import { CinematicFloatingPrompt } from './components/CinematicFloatingPrompt';
import {
  AnglesModal,
  PayloadModal,
  PendingRefUploadModal,
  NewProjectModal
} from './components/CinematicModals';
import { SidePanel } from './SidePanel';
import { ReferencePanel } from './ReferencePanel';
import { StoryboardEditor } from './StoryboardEditor';
import { InpaintEditor } from '../common/InpaintEditor';
import { CinematicLightbox } from './CinematicLightbox';

export default function CinematicStudio() {
  const studio = useCinematicStudio();
  const [showJobs, setShowJobs] = useState(false);
  const filmActive = studio.activeTab === 'video' && isVivixVideoModel(studio.activeEngine);

  return (
    <div className="h-full flex flex-col bg-[#020202] text-white overflow-hidden relative font-sans">
      {/* Hidden file input */}
      <input
        ref={studio.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={studio.handleFileUpload}
        disabled={studio.isUploading}
      />

      {/* ── HEADER ─────────────────────────────────────────── */}
      <CinematicHeader
        userCredits={studio.userCredits}
        projects={studio.projects}
        activeProjectId={studio.activeProjectId}
        setActiveProjectId={studio.setActiveProjectId}
        filteredGalleryCount={studio.filteredGallery.length}
        onClearGallery={studio.handleClearGallery}
        onOpenProjectVault={() => useAppStore.getState().openProjectVault('character')}
        onOpenNewProjectModal={() => studio.setShowNewProjectModal(true)}
        onToggleSidePanel={() => studio.setShowSidePanel(prev => !prev)}
        onOpenJobs={() => setShowJobs(true)}
        activeCinemaJobs={studio.cinemaJobs.filter(job => job.loading).length}
      />
      {showJobs && <CinemaJobsDialog jobs={studio.cinemaJobs} onClose={() => setShowJobs(false)} onDownload={studio.handleDownload} />}

      {/* ── MAIN BODY ──────────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* VIDEO GALLERY GRID */}
        <CinematicGallery
          galleryContainerRef={studio.galleryContainerRef}
          showSidePanel={studio.showSidePanel}
          filteredGallery={studio.filteredGallery}
          displayGalleryItems={studio.displayGalleryItems}
          isBusy={studio.isBusy}
          activeTab={studio.activeTab}
          pollMsg={studio.pollMsg}
          upscalingItems={studio.upscalingItems}
          errorMsg={studio.errorMsg}
          onClearError={() => studio.setErrorMsg('')}
          onSelectSuggestion={(sug) => {
            studio.setPromptText(sug);
            if (studio.textareaRef?.current) {
              studio.textareaRef.current.value = sug;
              studio.textareaRef.current.focus();
            }
          }}
          onOpenLightbox={(item) => studio.setLightboxItem(item)}
          onDeleteItem={studio.handleDeleteItem}
          onUpscale={studio.handleUpscale}
          onSetFirstFrame={studio.handleSetFirstFrame}
          onSetLastFrame={studio.handleSetLastFrame}
          onExtendVideo={studio.handleExtendVideo}
          onDownload={studio.handleDownload}
        />

        {/* FLOATING INPUT DOCK */}
        <CinematicFloatingPrompt
          showSidePanel={studio.showSidePanel}
          activeTab={studio.activeTab}
          setActiveTab={studio.setActiveTab}
          activeEngine={studio.activeEngine}
          setActiveEngine={studio.setStudioVideoEngine}
          camera={studio.camera}
          handleCameraChange={studio.handleCameraChange}
          lens={studio.lens}
          angle={studio.angle}
          lensModel={studio.lensModel}
          setLensModel={studio.setLensModel}
          cameraMovement={studio.cameraMovement}
          setCameraMovement={studio.setCameraMovement}
          imageStyle={studio.imageStyle}
          setImageStyle={studio.setImageStyle}
          aspectRatio={filmActive ? studio.filmSettings.aspectRatio : studio.aspectRatio}
          setAspectRatio={filmActive ? (aspectRatio) => studio.setFilmSettings(prev => ({ ...prev, aspectRatio })) : studio.setAspectRatio}
          resolution={filmActive ? studio.filmSettings.resolution : studio.resolution}
          setResolution={filmActive ? (resolution) => studio.setFilmSettings(prev => ({ ...prev, resolution })) : studio.setResolution}
          variationCount={studio.variationCount}
          setVariationCount={studio.setVariationCount}
          duration={filmActive ? studio.filmSettings.duration : studio.duration}
          setDuration={filmActive ? (duration) => studio.setFilmSettings(prev => ({ ...prev, duration })) : studio.setDuration}
          generateAudio={studio.generateAudio}
          setGenerateAudio={studio.setGenerateAudio}
          generateMusic={studio.generateMusic}
          setGenerateMusic={studio.setGenerateMusic}
          useCameraSettings={studio.useCameraSettings}
          setUseCameraSettings={studio.setUseCameraSettings}
          omniTask={studio.omniTask}
          setOmniTask={studio.setOmniTask}
          textareaRef={studio.textareaRef}
          promptText={studio.promptText}
          setPromptText={studio.setPromptText}
          handleTextChange={studio.handleTextChange}
          canGenerate={studio.canGenerate}
          handleGenerate={studio.handleGenerate}
          isBusy={studio.isBusy}
          firstFramePreview={studio.firstFramePreview}
          lastFramePreview={studio.lastFramePreview}
          handleClearRef={studio.handleClearRef}
          setUploadTarget={studio.setUploadTarget}
          fileInputRef={studio.fileInputRef}
          isUploading={studio.isUploading}
          uploadTarget={studio.uploadTarget}
          refBoardItems={studio.refBoardItems}
          hasRefBoardMedia={studio.hasRefBoardMedia}
          taggedItems={studio.taggedItems}
          handleRemoveTag={studio.handleRemoveTag}
          allRefItems={studio.allRefItems}
          selectMention={studio.selectMention}
          mentionSearch={studio.mentionSearch}
          setMentionSearch={studio.setMentionSearch}
          mentionField={studio.mentionField}
          onOpenRefBoard={() => studio.setShowRefBoard(true)}
          onOpenProjectVault={() => useAppStore.getState().openProjectVault('character')}
          onOpenAnglesModal={() => studio.setShowAnglesModal(true)}
          onOpenPayloadModal={() => studio.setShowPayloadModal(true)}
          onOpenCinemaStudio={() => studio.setShowSidePanel(true)}
          requiredCredits={studio.requiredCredits}
          userCredits={studio.userCredits}
          userProfile={studio.userProfile}
          getRequiredCredits={studio.getRequiredCredits}
          isConsumerCam={studio.isConsumerCam}
          isOmni={studio.isOmni}
          activePromptText={studio.activePromptText}
          activeFirstFramePreview={studio.activeFirstFramePreview}
        />
      </div>

      {/* ── IMMERSIVE STUDIO LIGHTBOX MODAL ── */}
      <AnimatePresence>
        {studio.lightboxItem && (
          <CinematicLightbox
            lightboxItem={studio.lightboxItem}
            setLightboxItem={studio.setLightboxItem}
            setGallery={studio.setGallery}
            handleUpscale={studio.handleUpscale}
            handleGenerateAnglesGrid={studio.handleGenerateAnglesGrid}
            handleDownload={studio.handleDownload}
            handleDeleteItem={studio.handleDeleteItem}
            setShowInpaint={studio.setShowInpaint}
            setShowStoryboard={studio.setShowStoryboard}
            upscalingItems={studio.upscalingItems}
            setUpscalingItems={studio.setUpscalingItems}
            setFirstFrameImage={studio.setFirstFrameImage}
            setFirstFramePreview={studio.setFirstFramePreview}
            setLastFrameImage={studio.setLastFrameImage}
            setLastFramePreview={studio.setLastFramePreview}
            setOmniFirstFrameImage={studio.setOmniFirstFrameImage}
            setOmniFirstFramePreview={studio.setOmniFirstFramePreview}
            setOmniLastFrameImage={studio.setOmniLastFrameImage}
            setOmniLastFramePreview={studio.setOmniLastFramePreview}
            setOmniRefVideoPreview={studio.setOmniRefVideoPreview}
            setPanelTab={studio.setPanelTab}
            handleExtendVideo={studio.handleExtendVideo}
            setShowSidePanel={studio.setShowSidePanel}
            userId={studio.userId}
          />
        )}
      </AnimatePresence>

      {/* REFERENCE PANEL MODAL */}
      <ReferencePanel
        showRefBoard={studio.showRefBoard}
        setShowRefBoard={studio.setShowRefBoard}
        stagedRefBoard={studio.stagedRefBoard}
        setStagedRefBoard={studio.setStagedRefBoard}
        removeRefItem={studio.removeRefItem}
        handleSaveRefBoard={studio.handleSaveRefBoard}
        handleCancelRefBoard={studio.handleCancelRefBoard}
        refUploadInputRef={studio.refUploadInputRef}
        handleRefUpload={studio.handleRefUpload}
        showLibPicker={studio.showLibPicker}
        setShowLibPicker={studio.setShowLibPicker}
        libPickerTarget={studio.libPickerTarget}
        setLibPickerTarget={studio.setLibPickerTarget}
        addRefItem={studio.addRefItem}
        setActiveRefUploadCategory={studio.setActiveRefUploadCategory}
        isSeedance={studio.isExtendedRefBoard}
        isOmni={studio.isOmni}
        seedanceRefs={studio.seedanceRefs}
        onSeedanceRefUpload={studio.handleSeedanceRefUpload}
        onRemoveSeedanceRef={studio.handleRemoveSeedanceRef}
      />

      {/* VERTEX & OMNI STUDIO SIDE PANEL */}
      <SidePanel
        isOpen={studio.showSidePanel}
        onClose={() => studio.setShowSidePanel(false)}
        activeEngine={studio.activeEngine}
        setActiveEngine={studio.setActiveEngine}
        cinemaEngine={studio.cinemaEngine}
        onSelectCinemaEngine={studio.selectCinemaEngine}
        filmSettings={studio.filmSettings}
        setFilmSettings={studio.setFilmSettings}
        activeTab={studio.activeTab}
        setActiveTab={studio.setActiveTab}
        panelTab={studio.panelTab}
        setPanelTab={studio.setPanelTab}
        firstFrameImage={studio.firstFrameImage}
        firstFramePreview={studio.firstFramePreview}
        lastFrameImage={studio.lastFrameImage}
        lastFramePreview={studio.lastFramePreview}
        setFirstFrameImage={studio.setFirstFrameImage}
        setFirstFramePreview={studio.setFirstFramePreview}
        setLastFrameImage={studio.setLastFrameImage}
        setLastFramePreview={studio.setLastFramePreview}
        omniFirstFrameImage={studio.omniFirstFrameImage}
        omniFirstFramePreview={studio.omniFirstFramePreview}
        omniLastFrameImage={studio.omniLastFrameImage}
        omniLastFramePreview={studio.omniLastFramePreview}
        omniRefImages={studio.omniRefImages}
        omniRefPreviews={studio.omniRefPreviews}
        setOmniRefImages={studio.setOmniRefImages}
        setOmniRefPreviews={studio.setOmniRefPreviews}
        omniMultiImages={studio.omniMultiImages}
        setOmniMultiImages={studio.setOmniMultiImages}
        omniMultiVideos={studio.omniMultiVideos}
        setOmniMultiVideos={studio.setOmniMultiVideos}
        setOmniFirstFrameImage={studio.setOmniFirstFrameImage}
        setOmniFirstFramePreview={studio.setOmniFirstFramePreview}
        setOmniLastFrameImage={studio.setOmniLastFrameImage}
        setOmniLastFramePreview={studio.setOmniLastFramePreview}
        omniRefVideoPreview={studio.omniRefVideoPreview}
        setOmniRefVideoPreview={studio.setOmniRefVideoPreview}
        omniRefVideoDuration={studio.omniRefVideoDuration}
        setOmniRefVideoDuration={studio.setOmniRefVideoDuration}
        handleFileUpload={studio.handleFileUpload}
        setUploadTarget={studio.setUploadTarget}
        handleClearRef={studio.handleClearRef}
        fileInputRef={studio.fileInputRef}
        duration={studio.duration}
        setDuration={studio.setDuration}
        aspectRatio={studio.aspectRatio}
        setAspectRatio={studio.setAspectRatio}
        resolution={studio.resolution}
        setResolution={studio.setResolution}
        generateAudio={studio.generateAudio}
        setGenerateAudio={studio.setGenerateAudio}
        generateMusic={studio.generateMusic}
        setGenerateMusic={studio.setGenerateMusic}
        omniTask={studio.omniTask}
        setOmniTask={studio.setOmniTask}
        showRefBoard={studio.showRefBoard}
        setShowRefBoard={studio.setShowRefBoard}
        promptText={studio.panelTab === 'omni' || studio.panelTab === 'omni-multi' ? studio.omniPromptText : studio.promptText}
        setPromptText={studio.panelTab === 'omni' || studio.panelTab === 'omni-multi' ? studio.setOmniPromptText : studio.setPromptText}
        omniPromptText={studio.omniPromptText}
        setOmniPromptText={studio.setOmniPromptText}
        handleGenerate={studio.handleGenerate}
        isBusy={studio.isBusy}
        canGenerate={studio.canGenerate}
        userCredits={studio.userCredits}
        requiredCredits={studio.requiredCredits}
        activeJobsCount={studio.activeJobsCount}
        maxConcurrent={studio.maxConcurrent}
        allRefItems={studio.allRefItems}
        gallery={studio.gallery}
        extensionSourceVideo={studio.extensionSourceVideo}
        setExtensionSourceVideo={studio.setExtensionSourceVideo}
        extensionDuration={studio.extensionDuration}
        setExtensionDuration={studio.setExtensionDuration}
        extensionPrompt={studio.extensionPrompt}
        setExtensionPrompt={studio.setExtensionPrompt}
        handleExtensionGenerate={studio.handleExtensionGenerate}
        handleOmniEditGenerate={studio.handleOmniEditGenerate}
      />

      {/* PERSPECTIVE & FRAMING MODAL */}
      <AnglesModal
        isOpen={studio.showAnglesModal}
        onClose={() => studio.setShowAnglesModal(false)}
        angle={studio.angle}
        setAngle={studio.setAngle}
      />

      {/* INPAINT CANVAS EDITOR */}
      {studio.showInpaint && studio.lightboxItem && (
        <InpaintEditor
          imageUrl={studio.lightboxItem.url}
          userId={studio.userId}
          onClose={() => studio.setShowInpaint(false)}
          onDone={studio.handleInpaintDone}
        />
      )}

      {/* STORYBOARD EDITOR */}
      {studio.showStoryboard && studio.lightboxItem && (
        <StoryboardEditor
          lightboxItem={studio.lightboxItem}
          userId={studio.userId}
          onClose={() => studio.setShowStoryboard(false)}
          setGallery={studio.setGallery}
          setLightboxItem={studio.setLightboxItem}
        />
      )}

      {/* PAYLOAD PREVIEW MODAL */}
      <PayloadModal
        isOpen={studio.showPayloadModal}
        onClose={() => studio.setShowPayloadModal(false)}
        copiedPrompt={studio.copiedPrompt}
        copiedPayload={studio.copiedPayload}
        onCopyText={studio.handleCopyText}
        compiledPrompt={studio.showPayloadModal ? studio.getCompiledPrompt() : ''}
        compiledPayload={studio.showPayloadModal ? studio.getCompiledPayload() : null}
      />

      {/* PENDING REFERENCE UPLOAD MODAL */}
      <PendingRefUploadModal
        pendingRefUpload={studio.pendingRefUpload}
        onClose={() => studio.setPendingRefUpload(null)}
        onConfirm={studio.processPendingRefUpload}
      />

      {/* NEW PROJECT CREATION MODAL */}
      <NewProjectModal
        isOpen={studio.showNewProjectModal}
        onClose={() => studio.setShowNewProjectModal(false)}
        newProjectName={studio.newProjectName}
        setNewProjectName={studio.setNewProjectName}
        onCreateProject={(name) => {
          const newProj = { id: 'proj_' + Date.now(), name };
          studio.setProjects(prev => [...prev, newProj]);
          studio.setActiveProjectId(newProj.id);
          studio.setShowNewProjectModal(false);
        }}
      />
    </div>
  );
}
