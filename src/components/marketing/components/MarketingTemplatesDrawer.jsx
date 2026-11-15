import React from 'react';
import {
  Layers, Plus, X, Video, Image as ImageIcon, Sparkles, Utensils, Building,
  Briefcase, ZoomIn, Check, LayoutGrid, Loader2, Expand, Trash2
} from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '../../../lib/utils';
import {
  CATEGORIES,
  VIDEO_CATEGORIES,
  VIDEO_TEMPLATES
} from '../marketingConstants';

export function MarketingTemplatesDrawer({ studio }) {
  const {
    showTemplatePanel, setShowTemplatePanel,
    templateTab, setTemplateTab,
    activeVideoCategory, setActiveVideoCategory,
    activeCategory, setActiveCategory,
    gallerySearch, setGallerySearch,
    activeTag, setActiveTag,
    allTags = [],
    templatesLoading,
    setGenerateMode,
    setShowAddModal,
    isAdmin,
    availableTemplates,
    filteredTemplates,
    selectedTemplate,
    handleTemplateSelect,
    handleDeleteCustom,
    setPreviewTemplateIdx
  } = studio;

  return (
    <div className={cn(
                    "border-l border-white/[0.07] flex flex-col bg-neutral-950 transition-colors duration-200 shrink-0 relative h-full z-30 shadow-2xl",
                    showTemplatePanel 
                        ? "flex w-full md:w-[320px] lg:w-[350px] xl:w-[380px]" 
                        : "hidden"
                )}>
                    {/* Drawer Header */}
                    <div className="h-12 px-3.5 border-b border-white/[0.07] flex items-center justify-between shrink-0 bg-neutral-950/90 backdrop-blur-md">
                        <div className="flex items-center gap-2">
                            <LayoutGrid className="size-4 text-neutral-400" />
                            <h2 className="text-xs font-semibold tracking-tight text-neutral-100 text-balance">Templates</h2>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowTemplatePanel(false)}
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.06] transition-colors flex items-center gap-1 text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                            aria-label="Close Templates Drawer"
                        >
                            <span>Close</span>
                            <X className="size-3.5" />
                        </button>
                    </div>

                    {/* Image / Video tab switcher */}
                    <div className="flex gap-1 p-2 border-b border-white/[0.06] bg-neutral-900/50">
                        <button
                            type="button"
                            onClick={() => setTemplateTab('image')}
                            className={cn(
                                'flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]',
                                templateTab === 'image' ? 'bg-white/[0.1] text-neutral-100 border border-white/[0.12]' : 'text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]'
                            )}>
                            <ImageIcon className="size-3.5" /> Image
                        </button>
                        <button
                            type="button"
                            onClick={() => { setTemplateTab('video'); setGenerateMode('video'); }}
                            className={cn(
                                'flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]',
                                templateTab === 'video' ? 'bg-[#c8f135]/15 text-[#c8f135] border border-[#c8f135]/35' : 'text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.04]'
                            )}>
                            <Video className="size-3.5" /> Video
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-3 sm:p-4 custom-scrollbar">
                        {templateTab === 'video' ? (
                            <>
                                {/* Video category chips */}
                                <div className="flex gap-1.5 flex-wrap mb-3">
                                    {VIDEO_CATEGORIES.map(cat => (
                                        <button type="button" key={cat.id} onClick={() => setActiveVideoCategory(cat.id)}
                                            className={cn('flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]',
                                                activeVideoCategory === cat.id ? 'bg-neutral-100 text-neutral-950 font-semibold' : 'text-neutral-400 hover:text-neutral-100 border border-white/[0.08] hover:bg-white/[0.05]')}>
                                            <cat.icon className={cn('size-2.5', activeVideoCategory === cat.id ? 'text-neutral-950' : cat.color)} />
                                            {cat.label}
                                        </button>
                                    ))}
                                </div>
                                {/* Video template grid */}
                                <div className="columns-2 sm:columns-2 gap-2.5 space-y-2.5">
                                    {(VIDEO_TEMPLATES[activeVideoCategory] || []).map(template => (
                                        <motion.div
                                            key={template.id}
                                            whileTap={{ scale: 0.98 }}
                                            onClick={() => handleTemplateSelect(template)}
                                            className={cn(
                                                'break-inside-avoid cursor-pointer rounded-xl overflow-hidden border transition-colors duration-200 relative group bg-neutral-900/70',
                                                selectedTemplate?.id === template.id
                                                    ? 'border-[#c8f135] shadow-md'
                                                    : 'border-white/[0.06] hover:border-white/20'
                                            )}
                                        >
                                            <div className={cn('w-full relative overflow-hidden', template.aspect === '9/16' ? 'aspect-[9/16]' : template.aspect === '1/1' ? 'aspect-square' : 'aspect-[16/9]')}>
                                                <img src={template.imageUrl} alt={template.name}
                                                    className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105" />
                                                {selectedTemplate?.id === template.id && (
                                                    <div className="absolute top-2 right-2 bg-[#c8f135] text-black p-1 rounded-full shadow-md">
                                                        <Check className="size-2.5" />
                                                    </div>
                                                )}
                                                <div className="absolute bottom-2 left-2 flex items-center gap-1 bg-black/75 px-1.5 py-0.5 rounded-md">
                                                    <Video className="size-2.5 text-[#c8f135]" />
                                                    <span className="text-[10px] text-[#c8f135] font-medium">Video</span>
                                                </div>
                                            </div>
                                            <div className="px-2 py-1.5 bg-neutral-950/60">
                                                <p className="text-[11px] font-medium text-neutral-200 truncate">{template.name}</p>
                                            </div>
                                        </motion.div>
                                    ))}
                                    {(VIDEO_TEMPLATES[activeVideoCategory] || []).length === 0 && (
                                        <div className="col-span-2 py-10 text-center text-neutral-500 text-xs">No Video Templates Available</div>
                                    )}
                                </div>
                            </>
                        ) : (
                        <>
                        {/* Gallery header */}
                        <div className="flex items-center justify-between mb-2.5 px-0.5">
                            <h3 className="text-xs font-medium text-neutral-400">Category</h3>
                            {isAdmin && (
                            <button
                                type="button"
                                onClick={() => setShowAddModal(true)}
                                className="flex items-center gap-1 text-xs font-medium text-[#c8f135] hover:bg-[#c8f135]/15 bg-[#c8f135]/10 px-2.5 py-1 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                            >
                                <Plus className="size-3" /> Add
                            </button>
                            )}
                        </div>

                        {/* Image Category Filter Chips */}
                        <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3 pb-1">
                            {CATEGORIES.map(cat => (
                                <button
                                    type="button"
                                    key={cat.id}
                                    onClick={() => { setActiveCategory(cat.id); setActiveTag(null); }}
                                    className={cn(
                                        "flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap text-[11px] font-medium transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                                        activeCategory === cat.id
                                            ? "bg-neutral-100 text-neutral-950 font-semibold"
                                            : "text-neutral-400 hover:text-neutral-100 bg-white/[0.04] border border-white/[0.07] hover:bg-white/[0.08]"
                                    )}
                                >
                                    <cat.icon className={cn("size-3", activeCategory === cat.id ? "text-neutral-950" : cat.color)} />
                                    <span>{cat.label}</span>
                                </button>
                            ))}
                        </div>

                        {/* Search bar */}
                        <div className="relative mb-2.5">
                            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-neutral-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                            <input
                                value={gallerySearch}
                                onChange={(e) => setGallerySearch(e.target.value)}
                                placeholder="Search templates..."
                                className="w-full bg-neutral-900/90 border border-white/[0.08] focus:border-white/25 rounded-lg pl-8 pr-7 py-1.5 text-xs text-neutral-100 outline-none placeholder:text-neutral-500 transition-colors"
                            />
                            {gallerySearch && (
                                <button
                                    type="button"
                                    onClick={() => setGallerySearch('')}
                                    aria-label="Clear search"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135] rounded"
                                >
                                    <X className="size-3.5" />
                                </button>
                            )}
                        </div>

                        {/* Tag filter chips */}
                        {allTags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mb-3">
                                <button
                                    type="button"
                                    onClick={() => setActiveTag(null)}
                                    className={cn(
                                        "text-[11px] font-medium px-2.5 py-0.5 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                                        !activeTag ? "bg-white/[0.14] text-neutral-100" : "text-neutral-400 hover:text-neutral-100 border border-white/[0.08]"
                                    )}
                                >All</button>
                                {allTags.map(tag => (
                                    <button
                                        type="button"
                                        key={tag}
                                        onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                                        className={cn(
                                            "text-[11px] font-medium px-2.5 py-0.5 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                                            activeTag === tag ? "bg-[#c8f135]/20 text-[#c8f135] border border-[#c8f135]/40" : "text-neutral-400 hover:text-neutral-200 border border-white/[0.08]"
                                        )}
                                    >#{tag}</button>
                                ))}
                            </div>
                        )}

                        {templatesLoading && (
                            <div className="flex items-center justify-center py-8">
                                <Loader2 className="size-5 animate-spin text-neutral-500" />
                            </div>
                        )}
                        {/* Image template grid */}
                        <div className="columns-2 sm:columns-2 gap-2.5 space-y-2.5">
                            {filteredTemplates.map(template => (
                                <motion.div
                                    key={template.id}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => handleTemplateSelect(template)}
                                    className={cn(
                                        "break-inside-avoid cursor-pointer rounded-xl overflow-hidden border transition-colors duration-200 relative group bg-neutral-900/70",
                                        selectedTemplate?.id === template.id
                                            ? "border-[#c8f135] shadow-md"
                                            : "border-white/[0.06] hover:border-white/20"
                                    )}
                                >
                                    <div className={cn(
                                        "w-full relative overflow-hidden",
                                        template.aspect === '9/16' ? "aspect-[9/16]" : template.aspect === '1/1' ? "aspect-square" : "aspect-[4/5]"
                                    )}>
                                        <img
                                            src={template.imageUrl}
                                            alt={template.name}
                                            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                                            onError={(e) => { console.error('[IMG FAIL]', template.name, template.imageUrl?.slice(0, 80)); e.target.style.opacity = '0.3'; }}
                                        />
                                        {selectedTemplate?.id === template.id && (
                                            <div className="absolute top-2 right-2 bg-[#c8f135] text-black p-1 rounded-full shadow-md">
                                                <Check className="size-2.5" />
                                            </div>
                                        )}
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); setPreviewTemplateIdx(filteredTemplates.indexOf(template)); }}
                                            aria-label={`Expand ${template.name}`}
                                            className="absolute bottom-2 right-2 bg-black/75 hover:bg-black/90 px-2 py-1 rounded-lg opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-150 z-10 flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]">
                                            <Expand className="size-3 text-white" />
                                            <span className="text-[10px] text-white font-medium">Expand</span>
                                        </button>

                                        {template.isCustom && isAdmin && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (window.confirm(`Delete "${template.name}"? This cannot be undone.`)) {
                                                        handleDeleteCustom(template.id);
                                                    }
                                                }}
                                                aria-label={`Delete ${template.name}`}
                                                className="absolute top-2 left-2 flex items-center gap-1 px-2 py-1 rounded-lg bg-black/75 border border-red-500/40 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 hover:bg-red-600 transition-opacity duration-150 z-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                                            >
                                                <Trash2 className="size-3 text-red-400 group-hover:text-white" />
                                                <span className="text-[10px] font-semibold text-red-300">Delete</span>
                                            </button>
                                        )}
                                    </div>
                                    <div className="px-2 py-1.5 bg-neutral-950/60">
                                        <p className="text-[11px] font-medium text-neutral-200 truncate">{template.name}</p>
                                    </div>
                                </motion.div>
                            ))}
                        </div>

                        </>
                        )}
                        </div>
    </div>
  );
}
