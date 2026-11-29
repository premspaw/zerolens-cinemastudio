import React from 'react';
import {
  Film, Sparkles, FolderOpen, ChevronDown, Plus, Check, RefreshCw, Zap,
  Layers, Clapperboard, Video, Image as ImageIcon, Trash2
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { StudioGalleryCard } from './StudioGalleryCard';

export function StudioMediaGallery({ studio }) {
  const {
    isMobile, mobileTab, setMobileTab,
    setIsSidebarOpen,
    setPanelTab, setActiveEngine, setPromptText, setOmniPromptText,
    panelTab,
    setNewProjectName,
    userCredits,
    isBusy,
    handleClearGallery,
    projects, activeProjectId, setActiveProjectId,
    showProjectDropdown, setShowProjectDropdown,
    setShowNewProjectModal,
    activeJobs,
    isGalleryLoading, fetchAssets,
    gallery,
    folderFilter, setFolderFilter,
    galleryCounts,
    galleryFilter, setGalleryFilter,
    aspectFilter, setAspectFilter,
    galleryDensity, setGalleryDensity,
    galleryLayout, setGalleryLayout,
    filteredGallery,
    displayGalleryItems,
    masonryColumns,
    setLightboxItem,
    handleDownload,
    handleDeleteItem,
    handleUseAsOmniRef,
    handleExtendVideo,
    handleGenerate,
    getAspectClass,
    handleUpscale
  } = studio;

  return (
      <div className={cn(
        "min-w-0 flex flex-col h-full overflow-hidden bg-neutral-950 relative",
        isMobile ? (mobileTab === 'gallery' ? "flex flex-1 w-full h-full min-h-0" : "hidden") : "flex-1"
      )}>
        {/* Gallery Top Navigation / Header */}
        <div className="px-3 sm:px-5 py-2 sm:py-2.5 border-b border-white/[0.07] bg-neutral-900/90 md:backdrop-blur-xl flex flex-col gap-2 z-30 shrink-0 relative">
          <div className="flex items-center justify-between gap-2.5 relative z-40">
            {/* Left: Studio Gallery Title, Total Count & Refresh */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMobileTab('controls')}
                className="md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#c8f135] text-black active:scale-95 transition cursor-pointer shrink-0"
              >
                <span>← Cinema</span>
              </button>
              <div className="size-7 sm:size-8 rounded-xl bg-[#c8f135]/10 border border-[#c8f135]/30 flex items-center justify-center text-[#c8f135]">
                <Film className="size-3.5 sm:size-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <h2 className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-neutral-100">Universal Gallery</h2>
                  <span className="text-[8px] sm:text-[9px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[#c8f135]">
                    {gallery.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => fetchAssets()}
                    disabled={isGalleryLoading}
                    aria-label="Refresh Gallery"
                    className="p-1 hover:bg-white/10 rounded-md text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
                    title="Refresh Gallery from Cloud"
                  >
                    <RefreshCw className={cn("size-3", isGalleryLoading && "animate-spin text-[#c8f135]")} />
                  </button>
                </div>
                <p className="text-[9px] text-neutral-400 font-mono hidden sm:block">Studio, UGC, Marketing & Project Box Media</p>
              </div>
            </div>

            {/* Right: Folder / Project Dropdown, Project Box, Credits & Clear */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 relative z-50">
              {/* Folder / Project Selector Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowProjectDropdown(prev => !prev)}
                  className="flex items-center gap-1.5 bg-neutral-800/70 hover:bg-neutral-800 border border-white/[0.08] rounded-xl px-2.5 sm:px-3 py-1 sm:py-1.5 active:scale-95 transition-colors text-neutral-100 text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider cursor-pointer select-none focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
                  title="Filter Gallery by Folder"
                >
                  <FolderOpen size={11} className="text-[#c8f135]" />
                  <span className="max-w-[110px] sm:max-w-[160px] truncate">
                    {activeProjectId === 'all' ? 'All Folders' : (projects.find(p => p.id === activeProjectId)?.name || 'Default Project')}
                  </span>
                  <ChevronDown size={10} className={cn("text-neutral-400 transition-transform duration-200", showProjectDropdown && "rotate-180")} />
                </button>

                {showProjectDropdown && (
                  <>
                    <div className="fixed inset-0 z-[99]" onClick={() => setShowProjectDropdown(false)} />
                    <div className="absolute right-0 mt-1.5 w-56 bg-neutral-900 border border-white/[0.08] rounded-xl shadow-2xl py-1 z-[100] overflow-hidden backdrop-blur-2xl">
                      <div className="max-h-48 overflow-y-auto custom-scrollbar">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveProjectId('all');
                            setShowProjectDropdown(false);
                          }}
                          className={cn(
                            "w-full text-left px-3 py-2 text-[8.5px] font-bold uppercase tracking-wider transition-colors flex items-center justify-between cursor-pointer",
                            activeProjectId === 'all'
                              ? "text-[#c8f135] bg-[#c8f135]/5 font-black"
                              : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]"
                          )}
                        >
                          <span>All Folders</span>
                          {activeProjectId === 'all' && <Check className="size-3 text-[#c8f135]" />}
                        </button>
                        {projects.map(p => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setActiveProjectId(p.id);
                              setShowProjectDropdown(false);
                            }}
                            className={cn(
                              "w-full text-left px-3 py-2 text-[8.5px] font-bold uppercase tracking-wider transition-colors flex items-center justify-between cursor-pointer",
                              p.id === activeProjectId
                                ? "text-[#c8f135] bg-[#c8f135]/5 font-black"
                                : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]"
                            )}
                          >
                            <span className="truncate">{p.name}</span>
                            {p.id === activeProjectId && <Check className="size-3 text-[#c8f135]" />}
                          </button>
                        ))}
                      </div>
                      <div className="border-t border-white/[0.06] mt-1 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowProjectDropdown(false);
                            setNewProjectName('');
                            setShowNewProjectModal(true);
                          }}
                          className="w-full text-left px-3 py-2 text-[8.5px] font-bold uppercase tracking-wider text-[#c8f135] hover:bg-[#c8f135]/10 transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus size={11} />
                          <span>New Folder</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => useAppStore.getState().openProjectVault('character')}
                className="flex items-center gap-1.5 bg-neutral-800/70 hover:bg-neutral-800 border border-white/[0.08] text-neutral-200 rounded-xl px-2.5 sm:px-3 py-1 sm:py-1.5 active:scale-95 transition-colors text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider cursor-pointer select-none focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
                title="Open Universal Project Box (Characters, Props, Locations, Wardrobe)"
              >
                <FolderOpen className="size-3 sm:size-3.5 text-neutral-300" />
                <span>Project Box</span>
              </button>

              <div className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 bg-[#c8f135]/10 border border-[#c8f135]/30 rounded-xl">
                <Sparkles className="size-3 sm:size-3.5 text-[#c8f135]" />
                <span className="text-[11px] sm:text-xs font-black text-[#c8f135] tabular-nums">{userCredits}</span>
                <span className="text-[8px] sm:text-[9px] font-mono text-neutral-400 uppercase hidden sm:inline">Shorts</span>
              </div>

              {gallery.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearGallery}
                  aria-label="Clear Local Gallery Cache"
                  className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-neutral-400 hover:text-red-400 hover:bg-red-500/10 border border-white/[0.08] hover:border-red-500/30 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
                  title="Clear Local Gallery Cache"
                >
                  <Trash2 className="size-3 sm:size-3.5" />
                  <span className="hidden sm:inline">Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Bottom Row: Media Filter Pills & Aspect Controls */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.05] overflow-x-auto custom-scrollbar relative z-10">
            {/* Media Type (All / Video / Image) */}
            <div className="flex items-center bg-neutral-950/70 p-0.5 rounded-lg border border-white/[0.07]">
              <button
                type="button"
                onClick={() => setGalleryFilter('all')}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wider transition-colors cursor-pointer tabular-nums",
                  galleryFilter === 'all' ? "bg-white/20 text-white font-black" : "text-neutral-400 hover:text-neutral-200"
                )}
              >
                All ({galleryCounts.all})
              </button>
              <button
                type="button"
                onClick={() => setGalleryFilter('video')}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1 tabular-nums",
                  galleryFilter === 'video' ? "bg-white/20 text-white font-black" : "text-neutral-400 hover:text-neutral-200"
                )}
              >
                <Video size={10} /> Videos ({galleryCounts.video})
              </button>
              <button
                type="button"
                onClick={() => setGalleryFilter('image')}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1 tabular-nums",
                  galleryFilter === 'image' ? "bg-white/20 text-white font-black" : "text-neutral-400 hover:text-neutral-200"
                )}
              >
                <ImageIcon size={10} /> Images ({galleryCounts.image})
              </button>
            </div>

            {/* Right: Aspect Ratio Filter */}
            <div className="flex items-center gap-1.5 shrink-0">
              <select
                value={aspectFilter}
                onChange={(e) => setAspectFilter(e.target.value)}
                aria-label="Filter by Aspect Ratio"
                className="bg-neutral-950/70 text-neutral-300 border border-white/[0.07] rounded-lg text-[8.5px] font-mono font-bold px-2 py-1 outline-none cursor-pointer hover:border-white/20 focus-visible:ring-2 focus-visible:ring-[#c8f135]/60"
              >
                <option value="all">All Ratios</option>
                <option value="16:9">16:9 Wide</option>
                <option value="9:16">9:16 Reel</option>
                <option value="1:1">1:1 Square</option>
              </select>
            </div>
          </div>
        </div>

        {/* Gallery Grid Area — Dynamic Tight-Gap Masonry Flow */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-1 sm:p-2 bg-neutral-950" style={{ minHeight: 0 }}>
          {gallery.length === 0 && !isBusy ? (
            <div className="h-full min-h-[220px] sm:min-h-[280px] flex flex-col items-center justify-center text-center p-4 sm:p-6 border border-dashed border-white/[0.08] rounded-2xl sm:rounded-3xl bg-neutral-900/40">
              <div className="size-10 sm:size-12 rounded-2xl bg-[#c8f135]/10 border border-[#c8f135]/25 flex items-center justify-center mb-3 text-[#c8f135]">
                <Clapperboard className="size-5 sm:size-6" />
              </div>
              <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-neutral-100 mb-1 text-balance">Studio Gallery Is Empty</h3>
              <p className="text-[10.5px] sm:text-xs text-neutral-400 max-w-sm leading-relaxed mb-4 font-medium text-pretty">
                Enter a prompt and configure your settings in Studio Controls to generate videos.
              </p>
              {isMobile && (
                <button
                  type="button"
                  onClick={() => setMobileTab('controls')}
                  className="px-4 py-2 rounded-xl bg-[#c8f135] text-black font-black text-xs uppercase tracking-wider shadow-lg shadow-[#c8f135]/20 flex items-center gap-1.5 cursor-pointer active:scale-95 transition-colors"
                >
                  <Sparkles className="size-3.5 fill-current text-black" />
                  <span>Open Studio Controls</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex gap-1.5 sm:gap-2 items-start w-full">
              {masonryColumns.map((col, colIdx) => (
                <div key={colIdx} className="flex-1 flex flex-col gap-1.5 sm:gap-2 min-w-0">
                  {col.map((item) => (
                    <StudioGalleryCard
                      key={item.id}
                      item={item}
                      layout="masonry"
                      isMobile={isMobile}
                      onOpenLightbox={isMobile ? undefined : setLightboxItem}
                      onDownload={handleDownload}
                      onDeleteItem={handleDeleteItem}
                      onUseAsOmniRef={handleUseAsOmniRef}
                      onExtendVideo={handleExtendVideo}
                      onUpscale={handleUpscale}
                      onRetry={(failedItem, targetAction) => {
                        handleDeleteItem(failedItem.id);
                        if (targetAction === 'seedance') {
                          setPanelTab('seedance');
                          setActiveEngine('seedance-fast');
                          if (failedItem.prompt) setPromptText(failedItem.prompt);
                          if (isMobile) setMobileTab('controls');
                          else setIsSidebarOpen(true);
                        } else if (targetAction === 'edit') {
                          if (failedItem.prompt) {
                            if (panelTab === 'omni' || panelTab === 'omni-multi') setOmniPromptText(failedItem.prompt);
                            else setPromptText(failedItem.prompt);
                          }
                          if (isMobile) setMobileTab('controls');
                          else setIsSidebarOpen(true);
                        } else {
                          if (failedItem.prompt) {
                            if (panelTab === 'omni' || panelTab === 'omni-multi') setOmniPromptText(failedItem.prompt);
                            else setPromptText(failedItem.prompt);
                          }
                          if (failedItem.prompt || panelTab === 'magi-2') {
                            handleGenerate(failedItem.prompt || '', panelTab === 'magi-2' ? 'magi-2' : undefined);
                          }
                        }
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
  );
}
