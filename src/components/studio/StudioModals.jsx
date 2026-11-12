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
    setProjects, setActiveProjectId
  } = studio;

  return (
    <>
      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxItem && (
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
          <div className="bg-[#0b0b0e] border border-white/10 rounded-2xl w-full max-w-sm p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-black uppercase tracking-widest text-white flex items-center gap-2">
                <FolderOpen size={14} className="text-[#c8f135]" />
                Create New Folder / Project
              </h3>
              <button
                type="button"
                onClick={() => setShowNewProjectModal(false)}
                className="text-white/40 hover:text-white transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Folder / Project Name</label>
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="e.g. Summer Campaign, Neon Tokyo..."
                  className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white text-[11px] font-bold outline-none focus:border-[#c8f135] focus:bg-white/[0.05] transition-all mt-1"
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
                  className="px-4 py-2 rounded-xl border border-white/10 text-white/60 hover:text-white hover:bg-white/5 text-[9px] font-black uppercase tracking-widest transition-all"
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
                  className="px-5 py-2 rounded-xl bg-[#c8f135] disabled:bg-zinc-800 disabled:text-white/20 text-black font-black text-[9px] uppercase tracking-widest hover:bg-[#bce628] hover:scale-105 active:scale-95 transition-all shadow-lg shadow-[#c8f135]/20 flex items-center gap-1 cursor-pointer"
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
