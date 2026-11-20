import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  VideoCamera,
  Package,
  UserFocus,
  UploadSimple,
  FolderOpen,
  Trash,
  Plus,
  Play,
  MagicWand,
  Lightning,
  Sparkle,
  SlidersHorizontal,
  WarningCircle,
  Coins,
  Check,
  CaretDown,
  ArrowsClockwise,
  Cube,
  Image as ImageIcon,
  Tag as TagIcon,
  X,
  User,
} from '@phosphor-icons/react';
import { cn } from '../../../lib/utils';

const RESOLUTION_OPTIONS = [
  { value: '480p', badge: '480p', title: 'SD · Fast Preview', rate: '36 Shorts/s' },
  { value: '720p', badge: '720p', title: 'HD · Standard', rate: '63 Shorts/s' },
  { value: '1080p', badge: '1080p', title: 'Full HD · Pro Master', rate: '90 Shorts/s' },
];

function ResolutionPicker({ resolution, setResolution }) {
  const [open, setOpen] = React.useState(false);
  const [openUpward, setOpenUpward] = React.useState(true);
  const containerRef = React.useRef(null);
  const triggerRef = React.useRef(null);

  const selected =
    RESOLUTION_OPTIONS.find((opt) => opt.value === resolution) || RESOLUTION_OPTIONS[1];

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const scrollParent = triggerRef.current.closest('.overflow-y-auto');
      const bounds = scrollParent ? scrollParent.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
      const spaceBelow = Math.min(window.innerHeight, bounds.bottom) - rect.bottom;
      const spaceAbove = rect.top - Math.max(0, bounds.top);
      setOpenUpward(spaceBelow < 180 && spaceAbove >= spaceBelow);
    }
    setOpen((prev) => !prev);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          'w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-all cursor-pointer border bg-[#0d0f15]/95 backdrop-blur-xl',
          open
            ? 'border-[#D4FF00]/75 ring-1 ring-[#D4FF00]/30 shadow-[0_0_20px_rgba(212,255,0,0.14)]'
            : 'border-white/10 hover:border-white/25'
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-1.5 py-0.5 rounded-md bg-[#D4FF00]/15 border border-[#D4FF00]/40 text-[#D4FF00] font-mono text-[10px] font-black shrink-0">
            {selected.badge}
          </span>
          <span className="text-white font-semibold truncate">{selected.title}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10.5px] font-mono text-zinc-400">{selected.rate}</span>
          <CaretDown
            size={14}
            weight="bold"
            className={cn(
              'text-zinc-400 transition-transform duration-150',
              open && 'rotate-180 text-[#D4FF00]'
            )}
          />
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-label="Quality and resolution"
            initial={{ opacity: 0, y: openUpward ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: openUpward ? 6 : -6, scale: 0.98 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className={cn(
              'absolute inset-x-0 w-full z-50 rounded-2xl border border-[#D4FF00]/55 bg-[#0d0f15]/98 backdrop-blur-2xl p-1.5 space-y-1 shadow-[0_14px_40px_rgba(0,0,0,0.8),0_0_24px_rgba(212,255,0,0.16)]',
              openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            )}
          >
            {RESOLUTION_OPTIONS.map((opt) => {
              const isSelected = opt.value === resolution;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setResolution(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-all cursor-pointer text-left',
                    isSelected
                      ? 'bg-[#D4FF00] text-black font-bold shadow-sm'
                      : 'hover:bg-white/[0.06] text-white'
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded-md font-mono text-[10px] font-black shrink-0 border',
                        isSelected
                          ? 'bg-black/15 border-black/20 text-black'
                          : 'bg-white/[0.05] border-white/10 text-[#D4FF00]'
                      )}
                    >
                      {opt.badge}
                    </span>
                    <span className="truncate">{opt.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={cn(
                        'text-[10.5px] font-mono',
                        isSelected ? 'text-black/80 font-bold' : 'text-zinc-400'
                      )}
                    >
                      {opt.rate}
                    </span>
                    {isSelected && <Check size={13} weight="bold" className="text-black shrink-0" />}
                  </div>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function RemixControlsSidebar({ studio }) {
  const {
    activeMode,
    setActiveMode,
    handleModeChange,
    isMobile,
    mobileTab,
    isInfluencerMode,
    isSwapMode,
    fileInputVideoRef,
    fileInputImageRef,
    fileInputIdentityRef,
    fileInputItemRef,
    handleVideoUpload,
    handleImageUpload,
    handleIdentityPhotoUpload,
    handleItemImageUpload,
    handleRemoveImage,
    videoPreview,
    setVideoPreview,
    setVideoFile,
    setVideoDuration,
    effectiveDuration,
    referenceImages,
    insertTagIntoPrompt,
    mentionSearch,
    setMentionSearch,
    filteredMentionSlots,
    selectMentionSlot,
    mentionIndex,
    prompt,
    setPrompt,
    promptTextareaRef,
    handlePromptInput,
    handlePromptKeyDown,
    ratePerSec,
    costAmount,
    resolution,
    setResolution,
    aiTier,
    setAiTier,
    aiIdentityPhoto,
    setAiIdentityPhoto,
    aiItemImages,
    setAiItemImages,
    aiSelection,
    setAiSelection,
    toggleAiOption,
    aiBrief,
    setAiBrief,
    aiVariationIndex,
    setAiVariationIndex,
    aiBodyColor,
    setAiBodyColor,
    aiSeed,
    setAiSeed,
    optionsCatalog,
    isLoadingOptions,
    activeCatalogCategory,
    setActiveCatalogCategory,
    visibleCategories,
    errorMessage,
    statusMessage,
    handleStartGeneration,
    isGenerating,
    generationProgress,
    setGalleryTarget,
    setShowGalleryModal,
  } = studio;

  return (
        <div className={cn(
          "w-full lg:w-[400px] xl:w-[440px] border-r border-white/10 bg-[#0d0f14] flex-col h-full min-h-0 shrink-0 overflow-hidden",
          isMobile ? (mobileTab === 'controls' ? "flex flex-1 w-full h-full min-h-0" : "hidden") : "flex"
        )}>
          
          {/* Scrollable Form Area */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-3 min-h-0 pb-4">
            
            {/* Mode Pill Toggle (Motion Transfer vs Objects Swap vs AI Influencer) */}
            <div className="grid grid-cols-3 gap-1 bg-black/50 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => handleModeChange('motion-transfer')}
                className={`flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold transition-all ${
                  activeMode === 'motion-transfer'
                    ? 'bg-zinc-800 text-white border border-white/20 shadow-md'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <ArrowsClockwise size={14} weight={activeMode === 'motion-transfer' ? "bold" : "regular"} className={activeMode === 'motion-transfer' ? "text-[#D4FF00]" : ""} />
                <span>Motion</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('object-swap')}
                className={`flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold transition-all ${
                  activeMode === 'object-swap'
                    ? 'bg-zinc-800 text-white border border-white/20 shadow-md'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Cube size={14} weight={activeMode === 'object-swap' ? "bold" : "regular"} className={activeMode === 'object-swap' ? "text-[#D4FF00]" : ""} />
                <span>Object Swap</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('ai-influencer')}
                className={`flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold transition-all relative ${
                  activeMode === 'ai-influencer'
                    ? 'bg-gradient-to-r from-amber-500/20 to-[#D4FF00]/20 text-[#D4FF00] border border-[#D4FF00]/40 shadow-md'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <UserFocus size={14} weight={activeMode === 'ai-influencer' ? "bold" : "regular"} className={activeMode === 'ai-influencer' ? "text-[#D4FF00]" : ""} />
                <span>AI Influencer</span>
              </button>
            </div>

            {/* Hidden File Inputs */}
            <input type="file" accept="video/*" ref={fileInputVideoRef} onChange={handleVideoUpload} className="hidden" />
            <input type="file" accept="image/*" multiple ref={fileInputImageRef} onChange={handleImageUpload} className="hidden" />
            <input type="file" accept="image/*" ref={fileInputIdentityRef} onChange={handleIdentityPhotoUpload} className="hidden" />
            <input type="file" accept="image/*" multiple ref={fileInputItemRef} onChange={handleItemImageUpload} className="hidden" />

            {/* ── MODE 1 & 2 CONTROLS: Motion Transfer & Object Swap ── */}
            {!isInfluencerMode && (
              <>
                {/* Card 1: Reference Video Input */}
                <div 
                  onClick={() => !videoPreview && fileInputVideoRef.current?.click()}
                  className="relative rounded-2xl border border-white/10 hover:border-white/25 bg-black/30 hover:bg-white/[0.02] p-3.5 flex flex-col items-center justify-center text-center transition-all cursor-pointer min-h-[120px] group overflow-hidden"
                >
                  {videoPreview ? (
                    <div className="relative w-full h-28 rounded-xl overflow-hidden bg-black">
                      <video 
                        src={videoPreview} 
                        className="w-full h-full object-cover" 
                        muted 
                        loop 
                        autoPlay 
                        playsInline 
                        onLoadedMetadata={(e) => {
                          if (e.currentTarget?.duration && !isNaN(e.currentTarget.duration)) {
                            const dur = Math.max(1, Math.round(e.currentTarget.duration));
                            setVideoDuration(dur);
                          }
                        }}
                      />
                      <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/70 border border-white/20 text-[9px] font-mono font-bold text-[#D4FF00]">
                        {effectiveDuration}s
                      </div>
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); fileInputVideoRef.current?.click(); }}
                          className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur-md text-xs font-bold text-white transition-all"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setGalleryTarget('video'); setShowGalleryModal(true); }}
                          className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur-md text-xs font-bold text-white transition-all"
                        >
                          Gallery
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setVideoPreview(''); setVideoFile(null); }}
                          className="p-1.5 rounded-lg bg-red-500/80 hover:bg-red-500 text-white transition-all"
                        >
                          <Trash size={13} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="w-9 h-9 rounded-full bg-zinc-800/80 border border-white/10 flex items-center justify-center text-zinc-300 group-hover:text-white group-hover:bg-zinc-700 transition-all">
                        <VideoCamera size={18} weight="fill" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-white">
                          {isSwapMode ? 'Add a video to swap objects' : 'Add a reference video to extract motion'}
                        </h3>
                        <p className="text-[10.5px] text-zinc-400 mt-0.5">Video duration: 3–30 seconds</p>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); fileInputVideoRef.current?.click(); }}
                          className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-zinc-300 font-medium transition-all"
                        >
                          From Computer
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setGalleryTarget('video'); setShowGalleryModal(true); }}
                          className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-zinc-300 font-medium transition-all"
                        >
                          From Gallery
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card 2: Reference Characters, Products, or Clothes */}
                <div className="relative rounded-2xl border border-white/10 bg-black/30 p-4 space-y-3">
                  <div 
                    onClick={() => fileInputImageRef.current?.click()}
                    className="flex flex-col items-center justify-center text-center p-3 rounded-xl border border-dashed border-white/10 hover:border-white/20 hover:bg-white/[0.02] cursor-pointer transition-all group"
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <div className="w-8 h-8 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center text-zinc-300">
                        <ImageIcon size={15} />
                      </div>
                      <div className="w-8 h-8 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center text-zinc-300">
                        <Package size={15} />
                      </div>
                      <div className="w-8 h-8 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center text-zinc-300">
                        <Cube size={15} />
                      </div>
                    </div>

                    <h3 className="text-xs font-bold text-white">
                      Add your characters, products, or clothes
                    </h3>
                    <p className="text-[11px] text-zinc-400 mt-0.5">Up to 8 images ({referenceImages.length}/8 added)</p>

                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); fileInputImageRef.current?.click(); }}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-zinc-300 font-medium transition-all"
                      >
                        Upload File
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setGalleryTarget('image'); setShowGalleryModal(true); }}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-zinc-300 font-medium transition-all"
                      >
                        Pick from Gallery
                      </button>
                    </div>
                  </div>

                  {referenceImages.length > 0 && (
                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {referenceImages.map((img, idx) => (
                        <div key={img.id || idx} className="relative group rounded-xl overflow-hidden border border-white/15 bg-black aspect-square shadow-md">
                          <img src={img.url} alt={img.tag} className="w-full h-full object-cover" />
                          <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-black/80 text-[#D4FF00] font-black text-[8px] uppercase tracking-wider border border-[#D4FF00]/40">
                            {img.tag}
                          </div>
                          <button
                            type="button"
                            onClick={() => insertTagIntoPrompt(img.tag)}
                            className="absolute bottom-1 left-1 right-1 py-1 rounded bg-black/80 hover:bg-[#D4FF00] hover:text-black text-[8px] font-bold text-white opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-1"
                            title="Insert tag into prompt"
                          >
                            <TagIcon size={10} />
                            <span>Tag</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(idx)}
                            className="absolute top-1 right-1 p-1 bg-red-500/80 hover:bg-red-500 text-white rounded-md opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Prompt Section */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                      Prompt Instructions
                    </label>
                    <span className="text-[10px] text-zinc-400">Type @ to tag references</span>
                  </div>

                  {referenceImages.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-white/[0.02] border border-white/10">
                      <span className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider pl-1">Tags:</span>
                      {referenceImages.map((img, idx) => (
                        <button
                          key={img.id ? `tag-${img.id}` : `tag-idx-${idx}`}
                          type="button"
                          onClick={() => insertTagIntoPrompt(img.tag)}
                          className="px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-bold text-[#D4FF00] transition-all flex items-center gap-1"
                        >
                          <span>+</span>
                          <span>{img.tag}</span>
                        </button>
                      ))}
                      {videoPreview && (
                        <button
                          type="button"
                          onClick={() => insertTagIntoPrompt(isSwapMode ? 'scene video' : 'driving video')}
                          className="px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-bold text-white transition-all flex items-center gap-1"
                        >
                          <span>+</span>
                          <span>{isSwapMode ? 'scene video' : 'driving video'}</span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="relative">
                    <AnimatePresence>
                      {mentionSearch !== null && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.98 }}
                          transition={{ duration: 0.12 }}
                          className="absolute bottom-full mb-2 left-0 right-0 z-50 bg-[#0d0f15]/95 backdrop-blur-2xl border border-[#D4FF00]/80 rounded-2xl shadow-[0_-15px_45px_rgba(212,255,0,0.25)] overflow-hidden flex flex-col max-h-[260px]"
                        >
                          <div className="p-2.5 border-b border-white/10 bg-[#D4FF00]/10 flex items-center justify-between">
                            <span className="text-[10px] font-black text-[#D4FF00] uppercase tracking-widest flex items-center gap-1.5">
                              <TagIcon size={12} weight="bold" />
                              <span>Tag Active Studio Media</span>
                            </span>
                            <button 
                              type="button" 
                              onClick={() => setMentionSearch(null)} 
                              className="text-zinc-400 hover:text-white p-0.5 rounded-lg hover:bg-white/10 transition-colors"
                            >
                              <X size={12} />
                            </button>
                          </div>

                          <div className="overflow-y-auto custom-scrollbar p-1.5 space-y-1">
                            {filteredMentionSlots.length === 0 ? (
                              <div className="p-4 text-center">
                                <p className="text-[11px] text-zinc-400 font-medium">No uploaded slot matches &quot;@{mentionSearch}&quot;</p>
                              </div>
                            ) : (
                              filteredMentionSlots.map((slot, idx) => (
                                <button
                                  key={slot.id || idx}
                                  type="button"
                                  onClick={() => selectMentionSlot(slot)}
                                  className={`w-full p-2 rounded-xl flex items-center gap-2.5 text-left transition-all group ${
                                    idx === mentionIndex 
                                      ? 'bg-[#D4FF00] text-black font-bold shadow-md' 
                                      : 'hover:bg-white/10 text-white'
                                  }`}
                                >
                                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-black/60 border border-white/15 shrink-0 flex items-center justify-center">
                                    {slot.type === 'video' ? (
                                      <video src={slot.url} className="w-full h-full object-cover" muted />
                                    ) : (
                                      <img src={slot.url} alt={slot.label} className="w-full h-full object-cover" />
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-black truncate">{slot.tag}</span>
                                      <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded ${idx === mentionIndex ? 'bg-black/20 text-black' : 'bg-[#D4FF00]/20 text-[#D4FF00]'}`}>
                                        {slot.token}
                                      </span>
                                    </div>
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <textarea
                      ref={promptTextareaRef}
                      value={prompt}
                      onInput={handlePromptInput}
                      onKeyDown={handlePromptKeyDown}
                      rows={3}
                      placeholder={isSwapMode 
                        ? "Describe which object to replace and how Image 1 should be integrated... Type @ to tag media" 
                        : "e.g. Extract the character from Image 1 and clothing styling from Image 2 while preserving exact motion... Type @ to tag media"}
                      className="w-full bg-black/40 border border-white/10 rounded-2xl p-3 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#D4FF00]/80 focus:ring-1 focus:ring-[#D4FF00]/30 transition-all resize-none font-sans custom-scrollbar min-h-[72px] max-h-[240px]"
                    />
                  </div>
                </div>

                {/* Resolution Dropdown Quality Selector */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                      Quality & Resolution ({ratePerSec} Shorts/s)
                    </label>
                    <span className="text-[11px] font-bold text-[#D4FF00]">{costAmount} Shorts ({effectiveDuration}s)</span>
                  </div>

                  <ResolutionPicker resolution={resolution} setResolution={setResolution} />
                </div>
              </>
            )}

            {/* ── MODE 3 CONTROLS: AI Influencer / Character Creator ── */}
            {isInfluencerMode && (
              <div className="space-y-3">
                {/* 1. Character Type (Tier) Picker */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                      <UserFocus size={14} className="text-[#D4FF00]" />
                      <span>Character Type (`tier`)</span>
                    </label>
                    <span className="text-[10px] text-[#D4FF00] font-mono font-bold">6 Shorts / Sheet</span>
                  </div>

                  {/* Humans vs Animals Toggle */}
                  <div className="grid grid-cols-3 gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                    {[
                      { key: 'normal', label: 'Average', desc: 'Human (Natural)' },
                      { key: 'freak', label: 'Bold', desc: 'Human (Unusual)' },
                      { key: 'total', label: 'Extreme', desc: 'Human (Transformed)' },
                    ].map(t => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setAiTier(t.key)}
                        className={`py-1.5 px-2 rounded-lg text-center transition-all ${
                          aiTier === t.key
                            ? 'bg-[#D4FF00] text-black font-black shadow-md'
                            : 'bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-semibold'
                        }`}
                      >
                        <div className="text-[11px] font-bold truncate">{t.label}</div>
                      </button>
                    ))}
                  </div>

                  {/* Animal Tiers Grid */}
                  <div className="grid grid-cols-3 gap-1 pt-1">
                    {[
                      { key: 'cats', label: '🐱 Cat' },
                      { key: 'dogs', label: '🐶 Dog' },
                      { key: 'capybaras', label: '🦫 Rodent' },
                      { key: 'birds', label: '🦅 Bird' },
                      { key: 'insects', label: '🦗 Insect' },
                      { key: 'frogs', label: '🐸 Frog' },
                    ].map(t => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setAiTier(t.key)}
                        className={`py-1.5 px-2 rounded-lg text-center text-xs font-bold transition-all border ${
                          aiTier === t.key
                            ? 'bg-[#D4FF00]/20 border-[#D4FF00] text-[#D4FF00]'
                            : 'bg-white/[0.02] border-white/10 hover:border-white/20 text-zinc-400'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Photo Reference (`image_url` - Upload identity photo) */}
                <div className="rounded-2xl border border-white/10 bg-black/30 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <User size={14} className="text-[#D4FF00]" />
                      <span>Identity Photo (`image_url`)</span>
                    </span>
                    <span className="text-[9px] text-zinc-500 font-mono">Optional Likeness</span>
                  </div>

                  {aiIdentityPhoto ? (
                    <div className="relative w-full h-24 rounded-xl overflow-hidden border border-white/20 bg-black group">
                      <img src={aiIdentityPhoto} alt="Identity" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                        <button
                          type="button"
                          onClick={() => fileInputIdentityRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-white/20 text-xs font-bold text-white"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() => setAiIdentityPhoto('')}
                          className="p-1.5 rounded-lg bg-red-500/80 text-white"
                        >
                          <Trash size={13} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div 
                      onClick={() => fileInputIdentityRef.current?.click()}
                      className="p-3 rounded-xl border border-dashed border-white/15 hover:border-[#D4FF00]/50 hover:bg-white/[0.02] cursor-pointer text-center transition-all flex flex-col items-center justify-center gap-1"
                    >
                      <UploadSimple size={18} className="text-zinc-400" />
                      <p className="text-xs font-bold text-zinc-200">Upload Character Identity Photo</p>
                      <p className="text-[9.5px] text-zinc-500">Guides facial structure & likeness</p>
                      <div className="flex items-center gap-2 mt-1">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); fileInputIdentityRef.current?.click(); }}
                          className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] text-zinc-300"
                        >
                          Upload File
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setGalleryTarget('ai-identity'); setShowGalleryModal(true); }}
                          className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] text-zinc-300"
                        >
                          From Gallery
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Clothing / Elements References (`item_image_urls` - max 3) */}
                <div className="rounded-2xl border border-white/10 bg-black/30 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Package size={14} className="text-[#D4FF00]" />
                      <span>Item & Outfit References (`item_image_urls`)</span>
                    </span>
                    <span className="text-[9px] text-zinc-500 font-mono">{aiItemImages.length}/3 max</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {aiItemImages.map((img, idx) => (
                      <div key={idx} className="relative rounded-xl overflow-hidden border border-white/20 aspect-square bg-black group">
                        <img src={img} alt={`Item ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setAiItemImages(prev => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 p-1 rounded bg-red-500/80 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash size={10} />
                        </button>
                      </div>
                    ))}

                    {aiItemImages.length < 3 && (
                      <div
                        onClick={() => fileInputItemRef.current?.click()}
                        className="rounded-xl border border-dashed border-white/15 hover:border-white/30 bg-white/[0.02] cursor-pointer flex flex-col items-center justify-center p-2 text-center aspect-square transition-all"
                      >
                        <Plus size={16} className="text-zinc-400" />
                        <span className="text-[9px] font-bold text-zinc-400 mt-1">Add Outfit/Item</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. Appearance Catalog Selections (`selection`) */}
                <div className="rounded-2xl border border-white/10 bg-black/40 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <SlidersHorizontal size={14} className="text-[#D4FF00]" />
                      <span>Appearance Traits Catalog</span>
                    </span>
                    <span className="text-[9px] text-zinc-500 font-mono">
                      {Object.keys(aiSelection).length} active selection(s)
                    </span>
                  </div>

                  {isLoadingOptions ? (
                    <div className="p-4 text-center text-xs text-zinc-400 animate-pulse">
                      Loading trait options catalog...
                    </div>
                  ) : visibleCategories.length === 0 ? (
                    <div className="p-3 text-center text-xs text-zinc-500">
                      No custom traits catalog available for tier &quot;{aiTier}&quot;
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {/* Category Tabs Scroll Header */}
                      <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1">
                        {visibleCategories.map(cat => {
                          const hasSelected = Boolean(aiSelection[cat.key]?.length);
                          const isActive = activeCatalogCategory === cat.key;
                          return (
                            <button
                              key={cat.key}
                              type="button"
                              onClick={() => setActiveCatalogCategory(cat.key)}
                              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold shrink-0 transition-all ${
                                isActive
                                  ? 'bg-[#D4FF00] text-black shadow-md'
                                  : hasSelected
                                  ? 'bg-white/15 text-white border border-[#D4FF00]/40'
                                  : 'bg-white/5 hover:bg-white/10 text-zinc-400'
                              }`}
                            >
                              <span>{cat.label || cat.key}</span>
                              {hasSelected && <span className="ml-1 text-[9px] opacity-80">✓</span>}
                            </button>
                          );
                        })}
                      </div>

                      {/* Active Category Option Grid */}
                      {(() => {
                        const activeCat = visibleCategories.find(c => c.key === activeCatalogCategory) || visibleCategories[0];
                        if (!activeCat) return null;
                        const selectedKeys = aiSelection[activeCat.key] || [];

                        return (
                          <div className="space-y-1.5 bg-black/30 p-2.5 rounded-xl border border-white/5">
                            <div className="flex items-center justify-between text-[10px] text-zinc-400">
                              <span>Select up to {activeCat.max || 1} {activeCat.label}</span>
                              <span className="font-mono text-[#D4FF00]">{selectedKeys.length} selected</span>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 max-h-[220px] overflow-y-auto custom-scrollbar pr-1">
                              {activeCat.options?.map(opt => {
                                const isSel = selectedKeys.includes(opt.key);
                                return (
                                  <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => toggleAiOption(activeCat.key, opt.key, activeCat.max || 1)}
                                    className={`relative p-1.5 rounded-xl border flex flex-col items-center justify-center text-center transition-all ${
                                      isSel
                                        ? 'bg-[#D4FF00]/20 border-[#D4FF00] text-[#D4FF00] font-bold shadow-sm'
                                        : 'bg-white/[0.02] border-white/10 hover:border-white/20 text-zinc-300'
                                    }`}
                                  >
                                    {opt.img && (
                                      <div className="w-full h-14 rounded-lg overflow-hidden bg-black mb-1">
                                        <img src={opt.img} alt={opt.label} className="w-full h-full object-cover" />
                                      </div>
                                    )}
                                    {opt.color && (
                                      <div 
                                        className="w-full h-6 rounded-lg mb-1 border border-white/20" 
                                        style={{ backgroundColor: opt.color }}
                                      />
                                    )}
                                    <span className="text-[10px] truncate max-w-full">{opt.label || opt.key}</span>

                                    {isSel && (
                                      <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#D4FF00] text-black flex items-center justify-center">
                                        <Check size={10} weight="bold" />
                                      </div>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {/* 5. Direction Brief Input (`brief`) */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                    Character Brief / Styling Direction (`brief`)
                  </label>
                  <textarea
                    value={aiBrief}
                    onChange={(e) => setAiBrief(e.target.value)}
                    rows={2}
                    placeholder="Describe character mood, aesthetic, background setting, accessories..."
                    className="w-full bg-black/40 border border-white/10 rounded-2xl p-3 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#D4FF00]/80 focus:ring-1 focus:ring-[#D4FF00]/30 transition-all resize-none font-sans custom-scrollbar"
                  />
                </div>

                {/* 6. Animal Variations & Seed options */}
                {!['normal', 'freak', 'total'].includes(aiTier) && (
                  <div className="grid grid-cols-2 gap-2 bg-black/30 p-2.5 rounded-xl border border-white/10 text-xs">
                    <div>
                      <label className="text-[10px] text-zinc-400 font-bold block mb-1">Variation Index</label>
                      <input
                        type="number"
                        min="0"
                        value={aiVariationIndex}
                        onChange={(e) => setAiVariationIndex(e.target.value)}
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-2 py-1 text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 font-bold block mb-1">Body Color (#HEX)</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={aiBodyColor || '#D9A066'}
                          onChange={(e) => setAiBodyColor(e.target.value)}
                          className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={aiBodyColor}
                          onChange={(e) => setAiBodyColor(e.target.value)}
                          className="w-full bg-black/50 border border-white/10 rounded-lg px-2 py-1 text-white text-xs font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Error Banner */}
            {errorMessage && (
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-xs text-red-300">
                <WarningCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}


          </div>

          {/* Fixed Bottom Generate Action (Pinned, always visible) */}
          <div className="p-3 border-t border-white/10 bg-[#0d0f14] shrink-0 sticky bottom-0 z-20 shadow-2xl">
            <button
              onClick={handleStartGeneration}
              disabled={isGenerating}
              className={`w-full py-3.5 rounded-2xl font-black uppercase tracking-wider text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
                isGenerating
                  ? 'bg-zinc-800 text-zinc-400 cursor-not-allowed border border-white/10'
                  : 'bg-[#D4FF00] hover:bg-[#bce400] text-black shadow-[0_0_30px_rgba(212,255,0,0.35)] active:scale-[0.98]'
              }`}
            >
              {isGenerating ? (
                <>
                  <ArrowsClockwise size={18} className="animate-spin text-black" />
                  <span>Processing ({generationProgress}%)</span>
                </>
              ) : (
                <>
                  <Lightning size={16} weight="fill" />
                  <span>
                    Generate • {isInfluencerMode ? '6 Shorts (2K Sheet)' : `${costAmount} Shorts (${resolution})`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
  );
}
