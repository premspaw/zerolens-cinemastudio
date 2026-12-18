import React from 'react';
import { ImagePlus } from 'lucide-react';
import { isCinemaVideoEngine } from '../../../config/cinemaVideoEngines';
import { cn } from '../../../lib/utils';
import { FastPromptInput } from './FastPromptInput';
import PromptModeSwitcher from './floating/PromptModeSwitcher';
import PromptTopBarControls from './floating/PromptTopBarControls';
import PromptMentionPopover from './floating/PromptMentionPopover';
import PromptTaggedPills from './floating/PromptTaggedPills';
import PromptUploadSlots from './floating/PromptUploadSlots';
import PromptBottomBarControls from './floating/PromptBottomBarControls';

export function CinematicFloatingPrompt({
  showSidePanel,
  activeTab,
  setActiveTab,
  activeEngine,
  setActiveEngine,
  camera,
  handleCameraChange,
  lens,
  angle,
  lensModel,
  setLensModel,
  cameraMovement,
  setCameraMovement,
  imageStyle,
  setImageStyle,
  aspectRatio,
  setAspectRatio,
  resolution,
  setResolution,
  variationCount,
  setVariationCount,
  duration,
  setDuration,
  generateAudio,
  setGenerateAudio,
  generateMusic,
  setGenerateMusic,
  useCameraSettings,
  setUseCameraSettings,
  omniTask,
  setOmniTask,
  textareaRef,
  promptText,
  setPromptText,
  handleTextChange,
  canGenerate,
  handleGenerate,
  isBusy,
  firstFramePreview,
  lastFramePreview,
  handleClearRef,
  setUploadTarget,
  fileInputRef,
  isUploading,
  uploadTarget,
  refBoardItems = [],
  hasRefBoardMedia = false,
  taggedItems = [],
  handleRemoveTag,
  allRefItems = [],
  selectMention,
  mentionSearch,
  setMentionSearch,
  mentionField,
  onOpenRefBoard,
  onOpenProjectVault,
  onOpenAnglesModal,
  onOpenPayloadModal,
  onOpenCinemaStudio,
  requiredCredits = 10,
  userCredits = 0,
  userProfile,
  getRequiredCredits,
  isConsumerCam = false,
  isOmni = false,
  activePromptText = '',
  activeFirstFramePreview = ''
}) {
  const cinemaPrompt = activeTab === 'video' && isCinemaVideoEngine(activeEngine);
  return (
    <div
      className={cn(
        "absolute bottom-0 left-0 right-0 z-30 p-2 sm:p-3 pb-2 pointer-events-none transition-all duration-300 ease-in-out font-['Poppins',sans-serif]",
        showSidePanel ? "pl-0 lg:pl-[32rem]" : "pl-0"
      )}
    >
      <div className="max-w-4xl mx-auto pointer-events-auto">
        <div className="flex flex-col sm:flex-row items-stretch gap-1.5 sm:gap-2.5 w-full">
          {/* Mode Switcher Tab (Image vs Video) */}
          <PromptModeSwitcher
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            setActiveEngine={setActiveEngine}
          />

          {/* Main Floating Input Bar */}
          <div className="relative rounded-xl sm:rounded-2xl border border-white/10 bg-black shadow-[0_25px_70px_rgba(0,0,0,0.95)] flex flex-col p-2 sm:p-3 gap-1.5 sm:gap-2 flex-1 min-w-0 hover:border-white/20 transition-all duration-300">
            {/* Top Attached Control Bar */}
            {!cinemaPrompt && <PromptTopBarControls
              activeTab={activeTab}
              activeEngine={activeEngine}
              camera={camera}
              handleCameraChange={handleCameraChange}
              lens={lens}
              angle={angle}
              lensModel={lensModel}
              setLensModel={setLensModel}
              cameraMovement={cameraMovement}
              setCameraMovement={setCameraMovement}
              imageStyle={imageStyle}
              setImageStyle={setImageStyle}
              omniTask={omniTask}
              setOmniTask={setOmniTask}
              refBoardItems={refBoardItems}
              onOpenRefBoard={onOpenRefBoard}
              onOpenProjectVault={onOpenProjectVault}
              onOpenAnglesModal={onOpenAnglesModal}
              isConsumerCam={isConsumerCam}
              isOmni={isOmni}
              firstFramePreview={firstFramePreview}
            />}

            {/* Mention popover */}
            {!cinemaPrompt && <PromptMentionPopover
              mentionSearch={mentionSearch}
              mentionField={mentionField}
              setMentionSearch={setMentionSearch}
              allRefItems={allRefItems}
              selectMention={selectMention}
              onOpenRefBoard={onOpenRefBoard}
            />}

            {/* Tagged Reference & Keyframe Pills */}
            {!cinemaPrompt && <PromptTaggedPills
              firstFramePreview={firstFramePreview}
              lastFramePreview={lastFramePreview}
              taggedItems={taggedItems}
              handleClearRef={handleClearRef}
              handleRemoveTag={handleRemoveTag}
            />}

            {/* Input Row: Textarea + Upload Slots */}
            <div className="flex items-start gap-3 w-full">
              <div className="flex-1 min-w-0">
                <FastPromptInput
                  textareaRef={textareaRef}
                  promptText={promptText}
                  handleTextChange={handleTextChange}
                  canGenerate={canGenerate}
                  handleGenerate={handleGenerate}
                  activeTab={activeTab}
                />
              </div>

              <div className="w-px self-stretch bg-white/10 shrink-0" />

              {/* Upload Slots */}
              {cinemaPrompt ? (
                <button type="button" onClick={onOpenCinemaStudio} className="flex shrink-0 items-center gap-1.5 self-center rounded-lg border border-white/10 px-2 py-2 text-xs text-neutral-300 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-lime-400">
                  <ImagePlus className="size-3.5" /> References
                </button>
              ) : <PromptUploadSlots
                activeTab={activeTab}
                isOmni={isOmni}
                omniTask={omniTask}
                firstFramePreview={firstFramePreview}
                lastFramePreview={lastFramePreview}
                handleClearRef={handleClearRef}
                setUploadTarget={setUploadTarget}
                fileInputRef={fileInputRef}
                isUploading={isUploading}
                uploadTarget={uploadTarget}
              />}
            </div>

            {/* Bottom Row: Engine, Format, and Generate Button */}
            <PromptBottomBarControls
              activeTab={activeTab}
              activeEngine={activeEngine}
              setActiveEngine={setActiveEngine}
              aspectRatio={aspectRatio}
              setAspectRatio={setAspectRatio}
              resolution={resolution}
              setResolution={setResolution}
              duration={duration}
              setDuration={setDuration}
              generateAudio={generateAudio}
              setGenerateAudio={setGenerateAudio}
              generateMusic={generateMusic}
              setGenerateMusic={setGenerateMusic}
              onOpenPayloadModal={onOpenPayloadModal}
              activePromptText={activePromptText}
              firstFramePreview={firstFramePreview}
              hasRefBoardMedia={!cinemaPrompt && hasRefBoardMedia}
              handleGenerate={handleGenerate}
              textareaRef={textareaRef}
              isBusy={isBusy}
              canGenerate={canGenerate}
              requiredCredits={requiredCredits}
              getRequiredCredits={getRequiredCredits}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
