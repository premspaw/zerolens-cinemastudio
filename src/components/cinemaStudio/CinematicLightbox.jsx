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
      className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-xl flex items-center justify-center p-2 sm:p-4 font-sans"
      onClick={() => setLightboxItem(null)}
    >
      {/* Desktop Viewport Close Button */}
      <button
        onClick={() => setLightboxItem(null)}
        className="hidden sm:flex fixed top-4 right-5 z-[100005] items-center gap-1.5 px-3.5 py-1.5 bg-[#0C0C0E]/95 hover:bg-[#D5FF40] text-white hover:text-black border border-white/20 hover:border-[#D5FF40] rounded-full shadow-[0_4px_30px_rgba(0,0,0,0.9)] backdrop-blur-xl transition-all cursor-pointer font-sans select-none group"
        title="Close Lightbox (Esc)"
        aria-label="Close"
      >
        <span className="text-[11px] font-black uppercase tracking-wider">Close</span>
        <X size={14} className="transition-transform group-hover:rotate-90 duration-200" />
      </button>

      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="relative max-w-6xl w-full max-h-[96vh] md:max-h-[92vh] flex flex-col md:flex-row bg-[#0C0C0E] border border-white/10 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl animate-glass-glow"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header Close Button */}
        <button
          onClick={() => setLightboxItem(null)}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-50 w-8 h-8 sm:w-9 sm:h-9 bg-[#0C0C0E]/90 hover:bg-[#D5FF40] border border-white/20 hover:border-[#D5FF40] rounded-full flex items-center justify-center text-white hover:text-black transition-all shadow-xl cursor-pointer"
          title="Close (Esc)"
        >
          <X size={15} />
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
