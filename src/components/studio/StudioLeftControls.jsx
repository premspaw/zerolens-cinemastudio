import React from 'react';
import { motion } from 'framer-motion';
import { Sliders, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { SidePanel } from '../cinemaStudio/SidePanel';

export function StudioLeftControls({ studio }) {
  const {
    isMobile, mobileTab, setMobileTab,
    isSidebarOpen, setIsSidebarOpen,
    activeEngine, setActiveEngine,
    activeTab, setActiveTab,
    panelTab, setPanelTab,
    promptText, setPromptText,
    omniPromptText, setOmniPromptText,
    duration, setDuration,
    aspectRatio, setAspectRatio,
    resolution, setResolution,
    generateAudio, setGenerateAudio,
    omniTask, setOmniTask,
    firstFrameImage, setFirstFrameImage,
    firstFramePreview, setFirstFramePreview,
    lastFrameImage, setLastFrameImage,
    lastFramePreview, setLastFramePreview,
    omniFirstFrameImage, setOmniFirstFrameImage,
    omniFirstFramePreview, setOmniFirstFramePreview,
    omniLastFrameImage, setOmniLastFrameImage,
    omniLastFramePreview, setOmniLastFramePreview,
    omniRefImages, setOmniRefImages,
    omniRefPreviews, setOmniRefPreviews,
    omniMultiImages, setOmniMultiImages,
    omniMultiVideos, setOmniMultiVideos,
    omniRefVideoPreview, setOmniRefVideoPreview,
    omniRefVideoDuration, setOmniRefVideoDuration,
    motionSubjectImage, setMotionSubjectImage,
    motionSubjectPreview, setMotionSubjectPreview,
    motionRefVideo, setMotionRefVideo,
    motionRefVideoPreview, setMotionRefVideoPreview,
    motionRefVideoDuration, setMotionRefVideoDuration,
    motionMode, setMotionMode,
    characterOrientation, setCharacterOrientation,
    backgroundSource, setBackgroundSource,
    handleClearRef,
    handleFileUpload,
    setUploadTarget,
    fileInputRef,
    showRefBoard,
    isBusy,
    activeJobsCount,
    maxConcurrent,
    userCredits,
    canGenerate,
    allRefItems,
    gallery,
    handleUseAsMultiRefImage,
    handleUseAsMultiRefVideo,
    handleGenerate,
    handleOmniEditGenerate,
    handleExtensionGenerate,
    isSubmitting,
    requiredCredits,
    extensionSourceVideo, setExtensionSourceVideo,
    extensionDuration, setExtensionDuration,
    extensionPrompt, setExtensionPrompt,
    seedanceRefs, setSeedanceRefs,
    setShowRefBoard,
    setShowLibPicker,
    setLibPickerTarget,
    setActiveRefUploadCategory,
    userId,
    userProfile,
    activeJobs
  } = studio;

  return (
    <>
      <div className={cn(
        "relative shrink-0 z-20",
        isMobile ? (mobileTab === 'controls' ? "flex flex-1 w-full h-full min-h-0" : "hidden") : "flex"
      )}>
        <motion.div
          animate={isMobile ? { opacity: 1 } : {
            width: isSidebarOpen ? (typeof window !== 'undefined' && window.innerWidth >= 1280 ? 360 : 330) : 0,
            opacity: isSidebarOpen ? 1 : 0
          }}
          transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
          className={cn(
            "h-full border-r border-white/[0.08] bg-[#07070b] flex flex-col overflow-hidden",
            isMobile ? "w-full" : "w-auto"
          )}
          style={{ minWidth: 0, willChange: isMobile ? 'opacity' : 'width, opacity', transform: 'translateZ(0)' }}
        >
          <SidePanel
            isOpen={true}
            inlineMode={true}
            onClose={() => {
              if (isMobile) {
                setMobileTab('gallery');
              } else {
                setIsSidebarOpen(false);
              }
            }}
            activeEngine={activeEngine}
            setActiveEngine={setActiveEngine}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            panelTab={panelTab}
            setPanelTab={setPanelTab}
            firstFrameImage={firstFrameImage}
            firstFramePreview={firstFramePreview}
            lastFrameImage={lastFrameImage}
            lastFramePreview={lastFramePreview}
            setFirstFrameImage={setFirstFrameImage}
            setFirstFramePreview={setFirstFramePreview}
            setLastFrameImage={setLastFrameImage}
            setLastFramePreview={setLastFramePreview}
            omniFirstFrameImage={omniFirstFrameImage}
            omniFirstFramePreview={omniFirstFramePreview}
            omniLastFrameImage={omniLastFrameImage}
            omniLastFramePreview={omniLastFramePreview}
            omniRefImages={omniRefImages}
            omniRefPreviews={omniRefPreviews}
            setOmniRefImages={setOmniRefImages}
            setOmniRefPreviews={setOmniRefPreviews}
            omniMultiImages={omniMultiImages}
            setOmniMultiImages={setOmniMultiImages}
            omniMultiVideos={omniMultiVideos}
            setOmniMultiVideos={setOmniMultiVideos}
            setOmniFirstFrameImage={setOmniFirstFrameImage}
            setOmniFirstFramePreview={setOmniFirstFramePreview}
            setOmniLastFrameImage={setOmniLastFrameImage}
            setOmniLastFramePreview={setOmniLastFramePreview}
            omniRefVideoPreview={omniRefVideoPreview}
            setOmniRefVideoPreview={setOmniRefVideoPreview}
            omniRefVideoDuration={omniRefVideoDuration}
            setOmniRefVideoDuration={setOmniRefVideoDuration}
            handleFileUpload={handleFileUpload}
            setUploadTarget={setUploadTarget}
            handleClearRef={handleClearRef}
            fileInputRef={fileInputRef}
            duration={duration}
            setDuration={setDuration}
            aspectRatio={aspectRatio}
            setAspectRatio={setAspectRatio}
            resolution={resolution}
            setResolution={setResolution}
            generateAudio={generateAudio}
            setGenerateAudio={setGenerateAudio}
            omniTask={omniTask}
            setOmniTask={setOmniTask}
            showRefBoard={showRefBoard}
            setShowRefBoard={setShowRefBoard}
            promptText={panelTab === 'omni' || panelTab === 'omni-multi' ? omniPromptText : promptText}
            setPromptText={panelTab === 'omni' || panelTab === 'omni-multi' ? setOmniPromptText : setPromptText}
            omniPromptText={omniPromptText}
            setOmniPromptText={setOmniPromptText}
            handleGenerate={handleGenerate}
            extensionSourceVideo={extensionSourceVideo}
            setExtensionSourceVideo={setExtensionSourceVideo}
            extensionDuration={extensionDuration}
            setExtensionDuration={setExtensionDuration}
            extensionPrompt={extensionPrompt}
            setExtensionPrompt={setExtensionPrompt}
            handleExtensionGenerate={handleExtensionGenerate}
            handleOmniEditGenerate={handleOmniEditGenerate}
            isBusy={isBusy}
            activeJobsCount={activeJobsCount}
            maxConcurrent={maxConcurrent}
            userCredits={userCredits}
            requiredCredits={requiredCredits}
            canGenerate={canGenerate}
            allRefItems={allRefItems}
            gallery={gallery}
            handleUseAsMultiRefImage={handleUseAsMultiRefImage}
            handleUseAsMultiRefVideo={handleUseAsMultiRefVideo}
            motionSubjectImage={motionSubjectImage}
            setMotionSubjectImage={setMotionSubjectImage}
            motionSubjectPreview={motionSubjectPreview}
            setMotionSubjectPreview={setMotionSubjectPreview}
            motionRefVideo={motionRefVideo}
            setMotionRefVideo={setMotionRefVideo}
            motionRefVideoPreview={motionRefVideoPreview}
            setMotionRefVideoPreview={setMotionRefVideoPreview}
            motionRefVideoDuration={motionRefVideoDuration}
            setMotionRefVideoDuration={setMotionRefVideoDuration}
            motionMode={motionMode}
            setMotionMode={setMotionMode}
            characterOrientation={characterOrientation}
            setCharacterOrientation={setCharacterOrientation}
            backgroundSource={backgroundSource}
            setBackgroundSource={setBackgroundSource}
          />
        </motion.div>

        {/* Drawer toggle button — Desktop */}
        {!isMobile && (
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className={cn(
              "absolute top-1/2 -translate-y-1/2 z-40 w-7 h-14 flex items-center justify-center rounded-r-2xl transition-all shadow-2xl cursor-pointer select-none",
              isSidebarOpen
                ? "right-[-28px] bg-[#111113] border border-[#c8f135]/40 text-[#c8f135] hover:border-[#c8f135]/80 hover:bg-[#c8f135]/10 shadow-[0_0_12px_rgba(200,241,53,0.25)]"
                : "right-[-28px] bg-[#c8f135] border-2 border-[#c8f135] text-black hover:bg-[#d8ff43] shadow-[0_0_25px_rgba(200,241,53,0.85)] scale-105 active:scale-95"
            )}
            title={isSidebarOpen ? 'Hide Studio Panel' : 'Show Studio Panel'}
          >
            {isSidebarOpen ? (
              <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
            ) : (
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            )}
          </button>
        )}
      </div>

      {/* Floating Drawer Button for Mobile when in Gallery mode */}
      {isMobile && mobileTab === 'gallery' && (
        <button
          type="button"
          onClick={() => setMobileTab('controls')}
          className="fixed left-0 top-1/2 -translate-y-1/2 z-[60] w-11 h-16 flex items-center justify-center rounded-r-2xl bg-[#c8f135] border-2 border-[#c8f135] text-black shadow-[0_0_25px_rgba(200,241,53,0.85)] cursor-pointer select-none active:scale-95 transition-all"
          title="Open Studio Controls"
        >
          <div className="flex flex-col items-center justify-center gap-0.5">
            <Sliders className="w-4 h-4" />
            <ChevronRight className="w-3.5 h-3.5 stroke-[3]" />
          </div>
        </button>
      )}
    </>
  );
}
