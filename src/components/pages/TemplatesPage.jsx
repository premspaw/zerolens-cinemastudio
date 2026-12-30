import React from 'react';
import { Film, Image as ImageIcon, Plus, Loader2 } from 'lucide-react';
import { useTemplatesPageState } from '../templates/hooks/useTemplatesPageState';
import { TemplatesHeader } from '../templates/components/TemplatesHeader';
import { CategoryChipsBar } from '../templates/components/CategoryChipsBar';
import { TemplateCard } from '../templates/components/TemplateCard';
import { TemplatePreviewModal } from '../templates/components/TemplatePreviewModal';
import { TemplateAdminUploadModal } from '../templates/components/TemplateAdminUploadModal';
import { HybridTemplateStudioModal } from '../templates/components/HybridTemplateStudioModal';
import { R2VTemplateRecreateModal } from '../templates/components/R2VTemplateRecreateModal';

export default function TemplatesPage() {
  const {
    isAdmin,
    activeMediaTab,
    setActiveMediaTab,
    videoCount,
    imageCount,
    scopedTemplates,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    isLoading,
    filteredTemplates,
    visibleTemplates,
    displayLimit,
    scrollContainerRef,
    loadMoreRef,
    handleRemix,
    handleDeleteTemplate,
    activePreview,
    setActivePreview,
    previewMuted,
    setPreviewMuted,
    previewIsPlaying,
    setPreviewIsPlaying,
    previewProgress,
    setPreviewProgress,
    previewCurrentTime,
    setPreviewCurrentTime,
    previewTotalDuration,
    setPreviewTotalDuration,
    copiedPrompt,
    previewVideoRef,
    copyPromptText,
    activeHybridTemplate,
    setActiveHybridTemplate,
    activeR2VTemplate,
    setActiveR2VTemplate,
    showAdminUpload,
    setShowAdminUpload,
    openAdminUpload,
    uploadMediaType,
    setUploadMediaType,
    uploadEngineMode,
    setUploadEngineMode,
    uploadR2VSlotLabel,
    setUploadR2VSlotLabel,
    uploadR2VSlotType,
    setUploadR2VSlotType,
    uploadR2VEngine,
    setUploadR2VEngine,
    uploadR2VFaceLock,
    setUploadR2VFaceLock,
    uploadEditPreset,
    setUploadEditPreset,
    uploadAudioUrl,
    setUploadAudioUrl,
    uploadCreditCost,
    setUploadCreditCost,
    uploadTitle,
    setUploadTitle,
    uploadCategory,
    setUploadCategory,
    uploadPrompt,
    setUploadPrompt,
    uploadViews,
    setUploadViews,
    uploadLikes,
    setUploadLikes,
    uploadVideoUrl,
    setUploadVideoUrl,
    uploadPreview,
    uploadDefaultModel,
    setUploadDefaultModel,
    uploadUseTemplateAsRef,
    setUploadUseTemplateAsRef,
    uploadExtraRefs,
    handleAddExtraRefFiles,
    handleRemoveExtraRef,
    isUploading,
    uploadStatus,
    uploadError,
    cancelAdminUpload,
    fileInputRef,
    handleFileChange,
    handleAdminUploadSubmit,
  } = useTemplatesPageState();

  const isImageTab = activeMediaTab === 'image';

  return (
    <div
      ref={scrollContainerRef}
      className="w-full h-full overflow-y-auto overflow-x-hidden custom-scrollbar bg-[#0C0C0E] text-white relative select-none font-['Poppins',sans-serif]"
    >
      {/* Ambient Neon Background Glows (desktop only to keep mobile scrolling & taps smooth) */}
      <div className="pointer-events-none hidden sm:block absolute inset-0 overflow-hidden">
        <div className="absolute top-0 left-1/3 w-[600px] max-w-full h-[350px] bg-gradient-to-b from-[#D5FF40]/10 via-emerald-500/5 to-transparent blur-[140px]" />
        <div className="absolute top-1/2 right-0 w-[450px] max-w-full h-[450px] bg-[#D5FF40]/5 blur-[150px]" />
      </div>

      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-28 relative z-10 space-y-2.5 sm:space-y-4">
        {/* 1. Header with Video/Image tabs, search and admin upload */}
        <TemplatesHeader
          isAdmin={isAdmin}
          isLoading={isLoading}
          activeMediaTab={activeMediaTab}
          setActiveMediaTab={setActiveMediaTab}
          videoCount={videoCount}
          imageCount={imageCount}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onOpenAdminUpload={openAdminUpload}
        />

        {/* 2. Category Chips Bar (scrolls naturally under the sticky Video/Image tab header) */}
        <div className="-mx-2.5 sm:-mx-6 lg:-mx-8 px-2.5 sm:px-6 lg:px-8 py-1 border-b border-[#1E2230]/60">
          <CategoryChipsBar
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            templates={scopedTemplates}
            isLoading={isLoading}
          />
        </div>

        {/* 3. Dense 9:16 Templates Grid */}
        {isLoading ? (
          <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-3.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl sm:rounded-2xl aspect-[9/16] bg-[#14161F] border border-[#2A2E3D] animate-pulse flex flex-col justify-between p-3"
              >
                <div className="h-4 w-12 bg-white/10 rounded-md" />
                <div className="space-y-2">
                  <div className="h-3 w-3/4 bg-white/10 rounded" />
                  <div className="h-6 w-full bg-[#D5FF40]/20 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="p-10 sm:p-12 text-center rounded-3xl bg-[#14161F]/40 border border-dashed border-[#2A2E3D] space-y-3">
            {isImageTab ? (
              <ImageIcon className="w-12 h-12 text-[#C0C2B8]/40 mx-auto" />
            ) : (
              <Film className="w-12 h-12 text-[#C0C2B8]/40 mx-auto" />
            )}
            <h3 className="text-base font-bold text-white uppercase">
              {isImageTab ? 'No Image Templates Found' : 'No Video Templates Found'}
            </h3>
            <p className="text-xs text-[#C0C2B8] max-w-sm mx-auto">
              {scopedTemplates.length === 0
                ? isImageTab
                  ? 'No trending image templates uploaded yet. Add an image template to get started.'
                  : 'No remix video templates uploaded yet. Upload a template to get started.'
                : 'No templates match your selected category or search filter.'}
            </p>
            {scopedTemplates.length === 0 && isAdmin ? (
              <button
                type="button"
                onClick={openAdminUpload}
                className="px-4 py-2 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] text-xs font-black uppercase transition-all shadow-[0_0_15px_rgba(213,255,64,0.3)] cursor-pointer"
              >
                {isImageTab ? 'Upload First Image Template' : 'Upload First Video Template'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('trending');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase transition-all cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              className={
                isImageTab
                  ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4'
                  : 'grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-3.5'
              }
            >
              {visibleTemplates.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  isAdmin={isAdmin}
                  onRemix={(customTemplate, e) => handleRemix(customTemplate || template, e)}
                  onPreview={() => setActivePreview(template)}
                  onImageSelect={handleRemix}
                  onDelete={handleDeleteTemplate}
                />
              ))}
            </div>
            {displayLimit < filteredTemplates.length && (
              <div ref={loadMoreRef} className="py-6 flex justify-center">
                <Loader2 className="w-6 h-6 text-[#D5FF40] animate-spin" />
              </div>
            )}
          </>
        )}
      </div>

      {/* 4. Full-screen 9:16 Video & Image Preview Modal (with swipe left/right) */}
      <TemplatePreviewModal
        activePreview={activePreview}
        setActivePreview={setActivePreview}
        templates={filteredTemplates}
        previewVideoRef={previewVideoRef}
        previewMuted={previewMuted}
        setPreviewMuted={setPreviewMuted}
        previewIsPlaying={previewIsPlaying}
        setPreviewIsPlaying={setPreviewIsPlaying}
        previewProgress={previewProgress}
        setPreviewProgress={setPreviewProgress}
        previewCurrentTime={previewCurrentTime}
        setPreviewCurrentTime={setPreviewCurrentTime}
        previewTotalDuration={previewTotalDuration}
        setPreviewTotalDuration={setPreviewTotalDuration}
        copiedPrompt={copiedPrompt}
        copyPromptText={copyPromptText}
        handleRemix={handleRemix}
        onUseImageTemplate={handleRemix}
      />

      {/* 5. Hybrid / Non-AI Photo & Video Editing Template Studio Modal */}
      {activeHybridTemplate && (
        <HybridTemplateStudioModal
          template={activeHybridTemplate}
          onClose={() => setActiveHybridTemplate(null)}
        />
      )}

      {/* 5b. R2V Variable-Only Single-Placeholder Recreate Modal (No Input Video — MAYA / HappyWan) */}
      {activeR2VTemplate && (
        <R2VTemplateRecreateModal
          template={activeR2VTemplate}
          onClose={() => setActiveR2VTemplate(null)}
        />
      )}

      {/* 6. Admin Upload Modal (Video & Image) */}
      <TemplateAdminUploadModal
        showAdminUpload={showAdminUpload}
        setShowAdminUpload={setShowAdminUpload}
        handleAdminUploadSubmit={handleAdminUploadSubmit}
        uploadMediaType={uploadMediaType}
        setUploadMediaType={setUploadMediaType}
        uploadEngineMode={uploadEngineMode}
        setUploadEngineMode={setUploadEngineMode}
        uploadR2VSlotLabel={uploadR2VSlotLabel}
        setUploadR2VSlotLabel={setUploadR2VSlotLabel}
        uploadR2VSlotType={uploadR2VSlotType}
        setUploadR2VSlotType={setUploadR2VSlotType}
        uploadR2VEngine={uploadR2VEngine}
        setUploadR2VEngine={setUploadR2VEngine}
        uploadR2VFaceLock={uploadR2VFaceLock}
        setUploadR2VFaceLock={setUploadR2VFaceLock}
        uploadEditPreset={uploadEditPreset}
        setUploadEditPreset={setUploadEditPreset}
        uploadAudioUrl={uploadAudioUrl}
        setUploadAudioUrl={setUploadAudioUrl}
        uploadCreditCost={uploadCreditCost}
        setUploadCreditCost={setUploadCreditCost}
        fileInputRef={fileInputRef}
        handleFileChange={handleFileChange}
        uploadPreview={uploadPreview}
        uploadVideoUrl={uploadVideoUrl}
        setUploadVideoUrl={setUploadVideoUrl}
        uploadTitle={uploadTitle}
        setUploadTitle={setUploadTitle}
        uploadCategory={uploadCategory}
        setUploadCategory={setUploadCategory}
        uploadPrompt={uploadPrompt}
        setUploadPrompt={setUploadPrompt}
        uploadViews={uploadViews}
        setUploadViews={setUploadViews}
        uploadLikes={uploadLikes}
        setUploadLikes={setUploadLikes}
        uploadDefaultModel={uploadDefaultModel}
        setUploadDefaultModel={setUploadDefaultModel}
        uploadUseTemplateAsRef={uploadUseTemplateAsRef}
        setUploadUseTemplateAsRef={setUploadUseTemplateAsRef}
        uploadExtraRefs={uploadExtraRefs}
        handleAddExtraRefFiles={handleAddExtraRefFiles}
        handleRemoveExtraRef={handleRemoveExtraRef}
        isUploading={isUploading}
        uploadStatus={uploadStatus}
        uploadError={uploadError}
        cancelAdminUpload={cancelAdminUpload}
      />

      {/* Floating Action Button for Mobile Admin */}
      {isAdmin && (
        <div className="sm:hidden fixed bottom-20 right-4 z-40">
          <button
            type="button"
            onClick={openAdminUpload}
            className="w-12 h-12 rounded-full bg-[#D5FF40] text-[#0C0C0E] font-black flex items-center justify-center shadow-[0_0_25px_rgba(213,255,64,0.6)] active:scale-95 cursor-pointer"
            title="Upload Template"
          >
            <Plus size={22} className="stroke-[3]" />
          </button>
        </div>
      )}
    </div>
  );
}
