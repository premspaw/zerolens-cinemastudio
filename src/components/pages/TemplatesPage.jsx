import React from 'react';
import { Film, Plus, Loader2 } from 'lucide-react';
import { useTemplatesPageState } from '../templates/hooks/useTemplatesPageState';
import { TemplatesHeader } from '../templates/components/TemplatesHeader';
import { CategoryChipsBar } from '../templates/components/CategoryChipsBar';
import { TemplateCard } from '../templates/components/TemplateCard';
import { TemplatePreviewModal } from '../templates/components/TemplatePreviewModal';
import { TemplateAdminUploadModal } from '../templates/components/TemplateAdminUploadModal';

export default function TemplatesPage() {
  const {
    isAdmin,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    templates,
    isLoading,
    filteredTemplates,
    visibleTemplates,
    displayLimit,
    loadMoreRef,
    handleRemix,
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
    showAdminUpload,
    setShowAdminUpload,
    uploadTitle,
    setUploadTitle,
    uploadCategory,
    setUploadCategory,
    uploadPrompt,
    setUploadPrompt,
    uploadVideoUrl,
    setUploadVideoUrl,
    uploadPreview,
    isUploading,
    fileInputRef,
    handleFileChange,
    handleAdminUploadSubmit,
  } = useTemplatesPageState();

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden custom-scrollbar bg-[#0C0C0E] text-white relative select-none font-['Poppins',sans-serif]">
      {/* Ambient Neon Background Glows */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-0 left-1/3 w-[600px] max-w-full h-[350px] bg-gradient-to-b from-[#D5FF40]/10 via-emerald-500/5 to-transparent blur-[140px]" />
        <div className="absolute top-1/2 right-0 w-[450px] max-w-full h-[450px] bg-[#D5FF40]/5 blur-[150px]" />
      </div>

      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-28 relative z-10 space-y-3.5 sm:space-y-6">
        {/* 1. Header with search and admin upload */}
        <TemplatesHeader
          isAdmin={isAdmin}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onOpenAdminUpload={() => setShowAdminUpload(true)}
        />

        {/* 2. Category Chips Bar */}
        <CategoryChipsBar
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          templates={templates}
        />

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
          <div className="p-12 text-center rounded-3xl bg-[#14161F]/40 border border-dashed border-[#2A2E3D] space-y-3">
            <Film className="w-12 h-12 text-[#C0C2B8]/40 mx-auto" />
            <h3 className="text-base font-bold text-white uppercase">No Templates Found</h3>
            <p className="text-xs text-[#C0C2B8] max-w-sm mx-auto">
              {templates.length === 0
                ? 'No remix templates uploaded yet. Upload a template to get started.'
                : 'No templates match your selected category or search filter.'}
            </p>
            {templates.length === 0 && isAdmin ? (
              <button
                type="button"
                onClick={() => setShowAdminUpload(true)}
                className="px-4 py-2 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] text-xs font-black uppercase transition-all shadow-[0_0_15px_rgba(213,255,64,0.3)] cursor-pointer"
              >
                Upload First Template
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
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
            <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-3.5">
              {visibleTemplates.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  onRemix={(customTemplate, e) => handleRemix(customTemplate || template, e)}
                  onPreview={() => setActivePreview(template)}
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

      {/* 4. Full-screen 9:16 Video Preview Modal */}
      <TemplatePreviewModal
        activePreview={activePreview}
        setActivePreview={setActivePreview}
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
      />

      {/* 5. Admin Upload Modal */}
      <TemplateAdminUploadModal
        showAdminUpload={showAdminUpload}
        setShowAdminUpload={setShowAdminUpload}
        handleAdminUploadSubmit={handleAdminUploadSubmit}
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
        isUploading={isUploading}
      />

      {/* Floating Action Button for Mobile Admin */}
      {isAdmin && (
        <div className="sm:hidden fixed bottom-16 right-4 z-40">
          <button
            type="button"
            onClick={() => setShowAdminUpload(true)}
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
