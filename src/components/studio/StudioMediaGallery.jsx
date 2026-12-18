import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Film, Sparkles, FolderOpen, ChevronDown, Plus, Check, RefreshCw, Zap,
  Layers, Clapperboard, Video, Image as ImageIcon, Trash2
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { StudioGalleryCard } from './StudioGalleryCard';

const STUDIO_GENERATOR_HERO_PHRASES = [
  'Seedance 2.5 cinema.',
  'Magi-2 films.',
  'Omni Flash local languages.',
  'voice-consistent scenes.',
  'instant video edits.',
];

export function StudioMediaGallery({ studio }) {
  const [heroPhraseIdx, setHeroPhraseIdx] = useState(0);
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

  const isEmpty = gallery.length === 0 && !isBusy;

  useEffect(() => {
    if (!isEmpty) return undefined;
    const timer = window.setInterval(() => {
      setHeroPhraseIdx((prev) => (prev + 1) % STUDIO_GENERATOR_HERO_PHRASES.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [isEmpty]);

  return (
      <div className={cn(
        "min-w-0 flex flex-col h-full overflow-hidden bg-neutral-950 relative",
        isMobile ? (mobileTab === 'gallery' ? "flex flex-1 w-full h-full min-h-0" : "hidden") : "flex-1"
      )}>
        {/* Gallery Top Navigation / Header (Single compact bar on mobile, 2-row full toolbar on md+) */}
        <div className="px-2.5 sm:px-5 py-2 sm:py-2.5 border-b border-white/[0.07] bg-neutral-900/95 md:backdrop-blur-xl flex flex-col gap-2 z-30 shrink-0 relative">
          {/* Mobile Single Compact Header */}
          <div className="flex md:hidden items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileTab('controls')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11.5px] font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06] active:translate-y-[2px] transition-all cursor-pointer shrink-0"
            >
              <span>← Studio</span>
            </button>

            <div className="flex items-center gap-1 flex-1 min-w-0 overflow-x-auto no-scrollbar">
              <div className="flex items-center bg-neutral-950/80 p-0.5 rounded-lg border border-white/[0.08] shrink-0">
                <button
                  type="button"
                  onClick={() => setGalleryFilter('all')}
                  className={cn(
                    "px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer tabular-nums whitespace-nowrap",
                    galleryFilter === 'all' ? "bg-white/20 text-white font-black" : "text-neutral-400"
                  )}
                >
                  All {galleryCounts.all}
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryFilter('video')}
                  className={cn(
                    "px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer tabular-nums whitespace-nowrap",
                    galleryFilter === 'video' ? "bg-white/20 text-white font-black" : "text-neutral-400"
                  )}
                >
                  Vid {galleryCounts.video}
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryFilter('image')}
                  className={cn(
                    "px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer tabular-nums whitespace-nowrap",
                    galleryFilter === 'image' ? "bg-white/20 text-white font-black" : "text-neutral-400"
                  )}
                >
                  Img {galleryCounts.image}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fetchAssets()}
              disabled={isGalleryLoading}
              aria-label="Refresh Gallery"
              className="p-1.5 hover:bg-white/10 rounded-lg text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer shrink-0"
            >
              <RefreshCw className={cn("size-3.5", isGalleryLoading && "animate-spin text-[#c8f135]")} />
            </button>

            <div className="flex items-center gap-1 px-2 py-1 bg-[#c8f135]/10 border border-[#c8f135]/30 rounded-xl shrink-0">
              <Sparkles className="size-3 text-[#c8f135]" />
              <span className="text-[11px] font-black text-[#c8f135] tabular-nums">{userCredits}</span>
            </div>
          </div>

          {/* Desktop Header Top Row */}
          <div className="hidden md:flex items-center justify-between gap-2.5 relative z-40">
            {/* Left: Clean Studio Gallery Title, Count & Refresh */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
              <div className="hidden sm:flex size-7 rounded-lg bg-[#c8f135]/10 border border-[#c8f135]/30 items-center justify-center text-[#c8f135] shrink-0">
                <Film className="size-3.5" />
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-neutral-100 truncate">Gallery</h2>
                <span className="text-[8.5px] sm:text-[9px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[#c8f135] shrink-0">
                  {gallery.length}
                </span>
                <button
                  type="button"
                  onClick={() => fetchAssets()}
                  disabled={isGalleryLoading}
                  aria-label="Refresh Gallery"
                  className="p-1 hover:bg-white/10 rounded-md text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
                  title="Refresh Gallery"
                >
                  <RefreshCw className={cn("size-3", isGalleryLoading && "animate-spin text-[#c8f135]")} />
                </button>
              </div>
            </div>

            {/* Right: Folders (without Default Project clutter), Project Box, Shorts & Clear */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative z-50">
              {/* Folder / Project Selector Dropdown (only shown when custom folders exist or user wants to create one) */}
              {(() => {
                const customFolders = (projects || []).filter(
                  (p) => p && p.id !== 'default' && !/^default\s*project$/i.test(String(p.name || '').trim())
                );
                const activeFolder = customFolders.find((p) => p.id === activeProjectId);
                return (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowProjectDropdown(prev => !prev)}
                      className="flex items-center gap-1 bg-neutral-800/70 hover:bg-neutral-800 border border-white/[0.08] rounded-xl px-2 sm:px-2.5 py-1 sm:py-1.5 active:scale-95 transition-colors text-neutral-100 text-[8.5px] sm:text-[9.5px] font-bold uppercase tracking-wider cursor-pointer select-none focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
                      title="Filter Gallery by Folder"
                    >
                      <FolderOpen size={11} className="text-[#c8f135] shrink-0" />
                      <span className="max-w-[74px] sm:max-w-[130px] truncate">
                        {activeFolder ? activeFolder.name : 'All'}
                      </span>
                      <ChevronDown size={10} className={cn("text-neutral-400 transition-transform duration-200 shrink-0", showProjectDropdown && "rotate-180")} />
                    </button>

                    {showProjectDropdown && (
                      <>
                        <div className="fixed inset-0 z-[99]" onClick={() => setShowProjectDropdown(false)} />
                        <div className="absolute right-0 mt-1.5 w-48 bg-neutral-900 border border-white/[0.08] rounded-xl shadow-2xl py-1 z-[100] overflow-hidden backdrop-blur-2xl">
                          <div className="max-h-48 overflow-y-auto custom-scrollbar">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveProjectId('all');
                                setShowProjectDropdown(false);
                              }}
                              className={cn(
                                "w-full text-left px-3 py-2 text-[8.5px] font-bold uppercase tracking-wider transition-colors flex items-center justify-between cursor-pointer",
                                !activeFolder
                                  ? "text-[#c8f135] bg-[#c8f135]/5 font-black"
                                  : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]"
                              )}
                            >
                              <span>All Media</span>
                              {!activeFolder && <Check className="size-3 text-[#c8f135]" />}
                            </button>
                            {customFolders.map(p => (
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
                );
              })()}

              <button
                type="button"
                onClick={() => useAppStore.getState().openProjectVault('character')}
                className="hidden sm:flex items-center gap-1.5 bg-neutral-800/70 hover:bg-neutral-800 border border-white/[0.08] text-neutral-200 rounded-xl px-2.5 py-1.5 active:scale-95 transition-colors text-[9.5px] font-bold uppercase tracking-wider cursor-pointer select-none focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
                title="Open Project Box (Characters, Props, Locations, Wardrobe)"
              >
                <FolderOpen className="size-3.5 text-neutral-300" />
                <span>Project Box</span>
              </button>

              <div className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 bg-[#c8f135]/10 border border-[#c8f135]/30 rounded-xl">
                <Sparkles className="size-3 sm:size-3.5 text-[#c8f135]" />
                <span className="text-[11px] sm:text-xs font-black text-[#c8f135] tabular-nums">{userCredits}</span>
                <span className="text-[8px] sm:text-[9px] font-mono text-neutral-400 uppercase hidden sm:inline">Coins</span>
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

          {/* Desktop Bottom Row: Media Filter Pills & Visible Aspect Ratio Pills */}
          <div className="hidden md:flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.05] relative z-10 overflow-x-auto no-scrollbar">
            {/* Media Type (All / Video / Image) */}
            <div className="flex items-center bg-neutral-950/70 p-0.5 rounded-lg border border-white/[0.07] shrink-0">
              <button
                type="button"
                onClick={() => setGalleryFilter('all')}
                className={cn(
                  "px-2 sm:px-2.5 py-1 rounded-md text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wider transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0",
                  galleryFilter === 'all' ? "bg-white/20 text-white font-black" : "text-neutral-400 hover:text-neutral-200"
                )}
              >
                All ({galleryCounts.all})
              </button>
              <button
                type="button"
                onClick={() => setGalleryFilter('video')}
                className={cn(
                  "px-2 sm:px-2.5 py-1 rounded-md text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0",
                  galleryFilter === 'video' ? "bg-white/20 text-white font-black" : "text-neutral-400 hover:text-neutral-200"
                )}
              >
                <Video size={10} /> Videos ({galleryCounts.video})
              </button>
              <button
                type="button"
                onClick={() => setGalleryFilter('image')}
                className={cn(
                  "px-2 sm:px-2.5 py-1 rounded-md text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0",
                  galleryFilter === 'image' ? "bg-white/20 text-white font-black" : "text-neutral-400 hover:text-neutral-200"
                )}
              >
                <ImageIcon size={10} /> Images ({galleryCounts.image})
              </button>
            </div>

            {/* Right: Visible Aspect Ratio Filter Pills (All / 16:9 / 9:16 / 1:1) */}
            <div
              role="group"
              aria-label="Filter by Aspect Ratio"
              className="flex items-center bg-neutral-950/70 p-0.5 rounded-lg border border-white/[0.07] shrink-0"
            >
              {[
                { id: 'all', label: 'All' },
                { id: '16:9', label: '16:9' },
                { id: '9:16', label: '9:16' },
                { id: '1:1', label: '1:1' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAspectFilter(opt.id)}
                  className={cn(
                    "px-2 sm:px-2.5 py-1 rounded-md text-[9px] sm:text-[9.5px] font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0",
                    aspectFilter === opt.id
                      ? "bg-[#c8f135] text-black font-black shadow-sm"
                      : "text-neutral-400 hover:text-neutral-100"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Gallery Grid Area — 2-col natural-aspect grid on mobile, tight-gap bento on sm+ */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-2.5 pb-24 sm:p-2 sm:pb-4 bg-[#0B0C0E]" style={{ minHeight: 0 }}>
          {isEmpty ? (
            <div className="h-full min-h-[300px] sm:min-h-[420px] flex flex-col items-center justify-center text-center px-4 sm:px-6 py-10 bg-[#0B0C0E]">
              <div className="flex w-full max-w-2xl flex-col items-center">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="mb-4 sm:mb-5 inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-3.5 py-1"
                >
                  <span className="size-1.5 rounded-full bg-[#D5FF40]" />
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-300">
                    ZeroLens Cinema Studio
                  </span>
                </motion.div>

                <motion.h1
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                  className="text-[2rem] leading-[1.08] sm:text-5xl md:text-[3.35rem] font-black tracking-[-0.035em] text-balance"
                >
                  <span className="block bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text text-transparent">
                    Direct every frame.
                  </span>
                  <span className="mt-1 sm:mt-1.5 flex min-h-[1.25em] flex-wrap items-center justify-center gap-x-2 sm:gap-x-3">
                    <span className="text-neutral-300">Generate</span>
                    <span className="relative inline-flex overflow-hidden align-bottom pb-0.5">
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={STUDIO_GENERATOR_HERO_PHRASES[heroPhraseIdx]}
                          initial={{ opacity: 0, y: 22 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -22 }}
                          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                          className="inline-block text-[#D5FF40]"
                        >
                          {STUDIO_GENERATOR_HERO_PHRASES[heroPhraseIdx]}
                        </motion.span>
                      </AnimatePresence>
                    </span>
                  </span>
                </motion.h1>

                <p className="mt-4 text-xs sm:text-sm text-neutral-400 max-w-md leading-relaxed font-medium text-pretty">
                  Enter a prompt and configure your shot settings in Studio Controls to generate cinema-grade video and stills.
                </p>

                {isMobile && (
                  <button
                    type="button"
                    onClick={() => setMobileTab('controls')}
                    className="mt-6 px-4 py-2 rounded-xl bg-[#D5FF40] text-black font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer active:scale-95 transition-colors"
                  >
                    <Sparkles className="size-3.5 fill-current text-black" />
                    <span>Open Studio Controls</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 auto-rows-auto sm:auto-rows-[26px] lg:auto-rows-[28px] grid-flow-row-dense gap-2.5 sm:gap-2 w-full">
              {displayGalleryItems.map((item) => {
                const rawRatio = String(item.aspectRatio || item.aspect || '16:9').trim();
                const spanClass =
                  rawRatio === '9:16'
                    ? 'col-span-1 sm:row-span-9'
                    : rawRatio === '1:1'
                    ? 'col-span-1 sm:row-span-5'
                    : rawRatio === '4:3'
                    ? 'col-span-2 sm:row-span-8'
                    : 'col-span-2 sm:row-span-6';
                return (
                  <div key={item.id} className={cn("min-w-0 sm:h-full", spanClass)}>
                    <StudioGalleryCard
                      item={item}
                      layout="bento"
                      isMobile={isMobile}
                      onOpenLightbox={setLightboxItem}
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
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
  );
}
