import React from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useLightboxMedia } from './lightbox/hooks/useLightboxMedia';
import { LightboxMediaViewer } from './lightbox/components/LightboxMediaViewer';
import { LightboxControlsPanel } from './lightbox/components/LightboxControlsPanel';
import { LightboxStoryEditModal } from './lightbox/components/LightboxStoryEditModal';

export function CinematicLightbox(props) {
  const {
    lightboxItem,
    setLightboxItem,
    upscalingItems = {},
    handleUpscale,
    handleGenerateAnglesGrid,
    handleDownload,
    handleDeleteItem,
    setShowInpaint,
    setShowStoryboard,
    handleUseAsMultiRefImage,
    handleUseAsMultiRefVideo,
    handleUseAsMotionSubject,
    handleUseAsMotionVideo
  } = props;

  const mediaState = useLightboxMedia(props);

  if (!lightboxItem) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9999] bg-black/88 backdrop-blur-xl flex items-center justify-center p-2 sm:p-4 font-sans"
      onClick={() => setLightboxItem(null)}
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0, y: 12 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        className="relative max-w-[1380px] w-full max-h-[96vh] md:max-h-[92vh] flex flex-col md:flex-row bg-gradient-to-b from-[#141722] via-[#0C0E15] to-[#08090E] border border-white/[0.12] rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.14)]"
        onClick={e => e.stopPropagation()}
      >
        {/* Single Crisp 3D Close Button */}
        <button
          type="button"
          onClick={() => setLightboxItem(null)}
          className="absolute top-3 right-3 z-50 size-8 rounded-xl bg-gradient-to-b from-[#232736] to-[#131620] hover:from-[#c8f135] hover:to-[#9cc418] border border-white/15 hover:border-[#c8f135] flex items-center justify-center text-neutral-300 hover:text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_rgba(0,0,0,0.6)] transition-all cursor-pointer active:scale-95"
          title="Close (Esc)"
          aria-label="Close Lightbox"
        >
          <X size={15} strokeWidth={2.5} />
        </button>

        {/* Media Content Area (Left) */}
        <LightboxMediaViewer
          lightboxItem={lightboxItem}
          upscalingItems={upscalingItems}
          mediaState={mediaState}
        />

        {/* Meta & Right-side controls panel (Right) */}
        <LightboxControlsPanel
          lightboxItem={lightboxItem}
          setLightboxItem={setLightboxItem}
          upscalingItems={upscalingItems}
          videoElRef={mediaState.videoElRef}
          isGridActive={mediaState.isGridActive}
          handleUpscale={handleUpscale}
          handleGenerateAnglesGrid={handleGenerateAnglesGrid}
          handleDownload={handleDownload}
          handleDeleteItem={handleDeleteItem}
          setShowInpaint={setShowInpaint}
          setShowStoryboard={setShowStoryboard}
          handleUseAsMultiRefImage={handleUseAsMultiRefImage}
          handleUseAsMultiRefVideo={handleUseAsMultiRefVideo}
          handleUseAsMotionSubject={handleUseAsMotionSubject}
          handleUseAsMotionVideo={handleUseAsMotionVideo}
          handleSetAsStartFrame={mediaState.handleSetAsStartFrame}
          handleSetAsEndFrame={mediaState.handleSetAsEndFrame}
          handleUseAsOmniRefVideo={mediaState.handleUseAsOmniRefVideo}
          handleExtendScene={mediaState.handleExtendScene}
          handleRemixScene={mediaState.handleRemixScene}
          handleAddPromptToStudio={mediaState.handleAddPromptToStudio}
          handleUseAsStyleReference={mediaState.handleUseAsStyleReference}
          handleExtractScreenshotToGallery={mediaState.handleExtractScreenshotToGallery}
          captureFrameFromVideo={mediaState.captureFrameFromVideo}
          setStoryEditInstruction={mediaState.setStoryEditInstruction}
          setShowEditStoryModal={mediaState.setShowEditStoryModal}
        />
      </motion.div>

      {/* EDIT PANEL INSTRUCTION MODAL */}
      <LightboxStoryEditModal
        showEditStoryModal={mediaState.showEditStoryModal}
        setShowEditStoryModal={mediaState.setShowEditStoryModal}
        storyEditInstruction={mediaState.storyEditInstruction}
        setStoryEditInstruction={mediaState.setStoryEditInstruction}
        handleEditStory={mediaState.handleEditStory}
        isEditingStory={mediaState.isEditingStory}
      />
    </motion.div>
  );
}
