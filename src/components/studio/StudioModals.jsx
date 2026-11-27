import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { FolderOpen, X } from 'lucide-react';
import { CinematicLightbox } from '../cinemaStudio/CinematicLightbox';
import { ReferencePanel } from '../cinemaStudio/ReferencePanel';
import { InpaintEditor } from '../common/InpaintEditor';
import { StoryboardEditor } from '../cinemaStudio/StoryboardEditor';

export function StudioModals({ studio }) {
  const {
    lightboxItem, setLightboxItem,
    setGallery,
    handleUpscale,
    handleGenerateAnglesGrid,
    handleDownload,
    handleDeleteItem,
    setShowInpaint,
    setShowStoryboard,
    upscalingItems, setUpscalingItems,
    setFirstFrameImage, setFirstFramePreview,
    setLastFrameImage, setLastFramePreview,
    setOmniFirstFrameImage,
    setOmniFirstFramePreview,
    setOmniLastFrameImage,
    setOmniLastFramePreview,
    setOmniRefVideoPreview,
    setOmniMultiVideos, omniMultiVideos,
    omniMultiImages, setOmniMultiImages,
    handleUseAsMultiRefImage, handleUseAsMultiRefVideo,
    handleUseAsMotionSubject, handleUseAsMotionVideo,
    setMotionRefVideo, setMotionRefVideoPreview,
    omniRefImages, setOmniRefImages,
    omniRefPreviews, setOmniRefPreviews,
    setPromptText, setOmniPromptText,
    setPanelTab,
    handleExtendVideo,
    userId,
    showRefBoard, setShowRefBoard,
    handleSaveRefBoard, handleCancelRefBoard,
    stagedRefBoard, setStagedRefBoard,
    refUploadInputRef, handleRefBoardUpload,
    showLibPicker, setShowLibPicker,
    libPickerTarget, setLibPickerTarget,
    setActiveRefUploadCategory,
    seedanceRefs,
    handleSeedanceRefUpload,
    handleRemoveSeedanceRef,
    panelTab,
    showInpaint,
    showStoryboard,
    showNewProjectModal, setShowNewProjectModal,
    newProjectName, setNewProjectName,
    setProjects, setActiveProjectId,
    isMobile
  } = studio;

  return (
    <>
      {/* Lightbox Modal (Desktop / Tablet only — mobile uses direct inline download) */}
      <AnimatePresence>
        {!isMobile && lightboxItem && (
          <CinematicLightbox
            lightboxItem={lightboxItem}
            setLightboxItem={setLightboxItem}
            setGallery={setGallery}
            handleUpscale={handleUpscale}
            handleGenerateAnglesGrid={handleGenerateAnglesGrid}
            handleDownload={handleDownload}
            handleDeleteItem={handleDeleteItem}
            setShowInpaint={setShowInpaint}
            setShowStoryboard={setShowStoryboard}
            upscalingItems={upscalingItems}
            setUpscalingItems={setUpscalingItems}
            setFirstFrameImage={setFirstFrameImage}
            setFirstFramePreview={setFirstFramePreview}
            setLastFrameImage={setLastFrameImage}
            setLastFramePreview={setLastFramePreview}
            setOmniFirstFrameImage={setOmniFirstFrameImage}
            setOmniFirstFramePreview={setOmniFirstFramePreview}
            setOmniLastFrameImage={setOmniLastFrameImage}
            setOmniLastFramePreview={setOmniLastFramePreview}
            setOmniRefVideoPreview={setOmniRefVideoPreview}
            setOmniMultiVideos={setOmniMultiVideos}
            omniMultiVideos={omniMultiVideos}
            omniMultiImages={omniMultiImages}
            setOmniMultiImages={setOmniMultiImages}
            handleUseAsMultiRefImage={handleUseAsMultiRefImage}
            handleUseAsMultiRefVideo={handleUseAsMultiRefVideo}
            handleUseAsMotionSubject={handleUseAsMotionSubject}
            handleUseAsMotionVideo={handleUseAsMotionVideo}
            setMotionRefVideo={setMotionRefVideo}
            setMotionRefVideoPreview={setMotionRefVideoPreview}
            omniRefImages={omniRefImages}
            setOmniRefImages={setOmniRefImages}
            omniRefPreviews={omniRefPreviews}
            setOmniRefPreviews={setOmniRefPreviews}
            setPromptText={setPromptText}
            setOmniPromptText={setOmniPromptText}
            setPanelTab={setPanelTab}
            handleExtendVideo={handleExtendVideo}
            userId={userId}
          />
        )}
      </AnimatePresence>

      {/* Reference Panel Modal */}
      <ReferencePanel
        showRefBoard={showRefBoard}
        setShowRefBoard={setShowRefBoard}
        stagedRefBoard={stagedRefBoard}
        setStagedRefBoard={setStagedRefBoard}
        removeRefItem={(id) => setStagedRefBoard(prev => Object.fromEntries(
          Object.entries(prev || {}).map(([key, items]) => [key, (items || []).filter(item => item.id !== id)])
        ))}
        handleSaveRefBoard={handleSaveRefBoard}
        handleCancelRefBoard={handleCancelRefBoard}
        refUploadInputRef={refUploadInputRef}
        handleRefUpload={handleRefBoardUpload}
        refUploadAccept="image/*"
        showLibPicker={showLibPicker}
        setShowLibPicker={setShowLibPicker}
        libPickerTarget={libPickerTarget}
        setLibPickerTarget={setLibPickerTarget}
        addRefItem={(categoryOrItem, url, name) => {
          const item = typeof categoryOrItem === 'object'
            ? categoryOrItem
            : { id: globalThis.crypto?.randomUUID?.() || `ref_${Date.now()}`, name: name || 'Reference', category: categoryOrItem, imageUrl: url };
          const rawCategory = item.category || categoryOrItem;
          const category = ({ character: 'characters', location: 'locations', wardrobe: 'wardrobes', prop: 'props', mood: 'moods' })[rawCategory] || rawCategory;
          const normalizedItem = { ...item, category: String(category).replace(/s$/, '') };
          setStagedRefBoard(prev => ({
            ...prev,
            [category]: [...(prev?.[category] || []), normalizedItem]
          }));
        }}
        setActiveRefUploadCategory={setActiveRefUploadCategory}
        isSeedance={false}
        isOmni={panelTab === 'omni'}
        seedanceRefs={seedanceRefs}
        onSeedanceRefUpload={handleSeedanceRefUpload}
        onRemoveSeedanceRef={handleRemoveSeedanceRef}
      />

      {/* Inpaint Canvas Editor */}
      {showInpaint && lightboxItem && (
        <InpaintEditor
          imageUrl={lightboxItem.url}
          userId={userId}
          onClose={() => setShowInpaint(false)}
          onDone={() => setShowInpaint(false)}
        />
      )}

      {/* Storyboard Editor */}
      {showStoryboard && lightboxItem && (
        <StoryboardEditor
          lightboxItem={lightboxItem}
          userId={userId}
          onClose={() => setShowStoryboard(false)}
          setGallery={setGallery}
          setLightboxItem={setLightboxItem}
        />
      )}

      {/* New Project Modal */}
      {showNewProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-neutral-900 border border-white/[0.08] rounded-2xl w-full max-w-sm p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
              <h3 className="text-xs font-black uppercase tracking-widest text-neutral-100 flex items-center gap-2">
                <FolderOpen size={14} className="text-[#c8f135]" />
                New Folder
              </h3>
              <button
                type="button"
                onClick={() => setShowNewProjectModal(false)}
                aria-label="Close New Folder Modal"
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.06] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
              >
                <X size={14} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[8.5px] font-bold text-neutral-400 uppercase tracking-widest">Folder Name</label>
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="e.g. Summer Campaign, Neon Tokyo"
                  className="w-full bg-neutral-950/60 border border-white/[0.08] rounded-xl px-4 py-3 text-neutral-100 text-[11px] font-bold outline-none focus:border-[#c8f135] focus:bg-neutral-950 transition-colors mt-1"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newProjectName.trim()) {
                      const name = newProjectName.trim();
                      const newProj = { id: 'proj_' + Date.now(), name };
                      setProjects(prev => Array.isArray(prev) ? [...prev, newProj] : [newProj]);
                      setActiveProjectId(newProj.id);
                      setShowNewProjectModal(false);
                    }
                  }}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewProjectModal(false)}
                  className="px-4 py-2 rounded-xl border border-white/[0.08] text-neutral-400 hover:text-neutral-100 hover:bg-white/5 text-[9px] font-bold uppercase tracking-widest transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!newProjectName.trim()}
                  onClick={() => {
                    if (newProjectName.trim()) {
                      const name = newProjectName.trim();
                      const newProj = { id: 'proj_' + Date.now(), name };
                      setProjects(prev => Array.isArray(prev) ? [...prev, newProj] : [newProj]);
                      setActiveProjectId(newProj.id);
                      setShowNewProjectModal(false);
                    }
                  }}
                  className="px-5 py-2 rounded-xl bg-[#c8f135] disabled:bg-neutral-800 disabled:text-neutral-500 text-black font-black text-[9px] uppercase tracking-widest hover:bg-[#d8ff43] active:scale-95 transition-colors shadow-lg flex items-center gap-1 cursor-pointer"
                >
                  Create Folder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
