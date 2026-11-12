import React from 'react';
import {
  Layers, Plus, X, Video, Image as ImageIcon, Sparkles, Utensils, Building,
  Briefcase, ZoomIn, Check
} from 'lucide-react';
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
    setPreviewTemplateIdx
  } = studio;

  return (
    <div className={cn(
                    "border-l border-white/10 flex flex-col bg-[#0a0a0a] transition-all duration-300 flex-shrink-0 relative h-full z-30 shadow-2xl",
                    showTemplatePanel 
                        ? "flex w-full md:w-[320px] lg:w-[350px] xl:w-[380px]" 
                        : "hidden"
                )}>
                    {/* Drawer Header with Title and Cancel/Close Button */}
                    <div className="h-11 px-3 border-b border-white/10 flex items-center justify-between shrink-0 bg-black/70 backdrop-blur-md">
                        <div className="flex items-center gap-2">
                            <LayoutGrid className="w-4 h-4 text-orange-400" />
                            <span className="text-[11px] font-black uppercase tracking-wider text-white">Templates Drawer</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowTemplatePanel(false)}
                            className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1 text-[10px] font-bold cursor-pointer"
                            title="Close Templates Drawer"
                        >
                            <span className="text-[9px] uppercase tracking-wider text-white/50">Close</span>
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Image / Video tab switcher */}
                    <div className="flex gap-1 p-2 border-b border-white/8 bg-black/20">
                        <button
                            onClick={() => setTemplateTab('image')}
                            className={cn('flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer',
                                templateTab === 'image' ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30' : 'text-white/30 hover:text-white/60 hover:bg-white/5')}>
                            <ImageIcon className="w-3 h-3" /> Image
                        </button>
                        <button
                            onClick={() => { setTemplateTab('video'); setGenerateMode('video'); }}
                            className={cn('flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer',
                                templateTab === 'video' ? 'bg-lime-500/20 text-lime-300 border border-lime-500/30' : 'text-white/30 hover:text-white/60 hover:bg-white/5')}>
                            <Video className="w-3 h-3" /> Video
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 custom-scrollbar">
                        {templateTab === 'video' ? (
                            <>
                                {/* Video category chips */}
                                <div className="flex gap-1 flex-wrap mb-3">
                                    {VIDEO_CATEGORIES.map(cat => (
                                        <button key={cat.id} onClick={() => setActiveVideoCategory(cat.id)}
                                            className={cn('flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-black uppercase tracking-wider transition-all flex-shrink-0',
                                                activeVideoCategory === cat.id ? 'bg-white text-black' : 'text-white/40 hover:text-white/70 border border-white/10 hover:bg-white/5')}>
                                            <cat.icon className={cn('w-2 h-2', activeVideoCategory === cat.id ? 'text-black' : cat.color)} />
                                            {cat.label}
                                        </button>
                                    ))}
                                </div>
                                {/* Video template grid - 2 columns on mobile for compact previews */}
                                <div className="columns-2 sm:columns-2 gap-2 sm:gap-3 space-y-2 sm:space-y-3">
                                    {(VIDEO_TEMPLATES[activeVideoCategory] || []).map(template => (
                                        <motion.div
                                            key={template.id}
                                            whileHover={{ scale: 1.02, y: -4 }}
                                            whileTap={{ scale: 0.98 }}
                                            onClick={() => handleTemplateSelect(template)}
                                            className={cn(
                                                'break-inside-avoid cursor-pointer rounded-lg sm:rounded-xl overflow-hidden border transition-all duration-500 relative group',
                                                selectedTemplate?.id === template.id
                                                    ? 'border-lime-500 shadow-[0_0_20px_rgba(132,204,22,0.2)]'
                                                    : 'border-white/5 hover:border-white/20'
                                            )}
                                        >
                                            <div className={cn('w-full relative', template.aspect === '9/16' ? 'aspect-[9/16]' : template.aspect === '1/1' ? 'aspect-square' : 'aspect-[16/9]')}>
                                                <img src={template.imageUrl} alt={template.name}
                                                    className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110" />
                                                {selectedTemplate?.id === template.id && (
                                                    <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 bg-lime-500 text-black p-0.5 sm:p-1 rounded-full shadow-xl">
                                                        <Check className="w-2.5 h-2.5" />
                                                    </div>
                                                )}
                                                {/* Video badge */}
                                                <div className="absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 flex items-center gap-1 bg-black/70 px-1.5 py-0.5 rounded-md">
                                                    <Video className="w-2.5 h-2.5 text-lime-400" />
                                                    <span className="text-[7.5px] sm:text-[8px] text-lime-300 font-black uppercase">Video</span>
                                                </div>
                                            </div>
                                            <div className="px-1.5 py-1 sm:px-2 sm:py-1.5 bg-black/40">
                                                <p className="text-[9px] sm:text-[10px] font-black text-white/80 truncate">{template.name}</p>
                                            </div>
                                        </motion.div>
                                    ))}
                                    {(VIDEO_TEMPLATES[activeVideoCategory] || []).length === 0 && (
                                        <div className="col-span-2 py-10 text-center text-white/20 text-xs">No video templates yet</div>
                                    )}
                                </div>
                            </>
                        ) : (
                        <>
                        {/* Gallery header & Category Chips */}
                        <div className="flex items-center justify-between mb-2 px-1">
                            <h3 className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">Templates Category</h3>
                            {isAdmin && (
                            <button
                                onClick={() => setShowAddModal(true)}
                                className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-orange-400 hover:text-orange-300 bg-orange-400/10 hover:bg-orange-400/20 px-2 py-1 rounded-lg transition-all"
                            >
                                <Plus className="w-3 h-3" /> Add
                            </button>
                            )}
                        </div>

                        {/* Image Category Filter Chips */}
                        <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3 pb-1">
                            {CATEGORIES.map(cat => (
                                <button
                                    key={cat.id}
                                    onClick={() => { setActiveCategory(cat.id); setActiveTag(null); }}
                                    className={cn(
                                        "flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap text-[9px] font-black uppercase tracking-wider transition-all shrink-0",
                                        activeCategory === cat.id
                                            ? "bg-white text-black shadow-md font-black"
                                            : "text-white/40 hover:text-white/80 bg-white/5 border border-white/10 hover:bg-white/10"
                                    )}
                                >
                                    <cat.icon className={cn("w-2.5 h-2.5", activeCategory === cat.id ? "text-black" : cat.color)} />
                                    <span>{cat.label}</span>
                                </button>
                            ))}
                        </div>

                        {/* Search bar */}
                        <div className="relative mb-2">
                            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-white/25" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                            <input
                                value={gallerySearch}
                                onChange={(e) => setGallerySearch(e.target.value)}
                                placeholder="Search templates..."
                                className="w-full bg-white/5 border border-white/8 rounded-lg pl-7 pr-3 py-1.5 text-[11px] text-white/70 focus:border-white/20 outline-none placeholder:text-white/20 transition-all"
                            />
                            {gallerySearch && (
                                <button onClick={() => setGallerySearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60">
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>

                        {/* Tag filter chips */}
                        {allTags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mb-3">
                                <button
                                    onClick={() => setActiveTag(null)}
                                    className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full transition-all ${ !activeTag ? 'bg-white/15 text-white' : 'text-white/30 hover:text-white/60 border border-white/10' }`}
                                >All</button>
                                {allTags.map(tag => (
                                    <button
                                        key={tag}
                                        onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                                        className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full transition-all ${ activeTag === tag ? 'bg-orange-500/30 text-orange-300 border border-orange-500/40' : 'text-white/30 hover:text-orange-300/60 border border-white/10' }`}
                                    >#{tag}</button>
                                ))}
                            </div>
                        )}

                        {templatesLoading && (
                            <div className="flex items-center justify-center py-8">
                                <Loader2 className="w-5 h-5 animate-spin text-white/30" />
                            </div>
                        )}
                        {/* Image template grid - 2 columns on mobile for compact previews */}
                        <div className="columns-2 sm:columns-2 gap-2 sm:gap-3 space-y-2 sm:space-y-3">
                            {filteredTemplates.map(template => (
                                <motion.div
                                    key={template.id}
                                    whileHover={{ scale: 1.02, y: -4 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => handleTemplateSelect(template)}
                                    className={cn(
                                        "break-inside-avoid cursor-pointer rounded-lg sm:rounded-xl overflow-hidden border transition-all duration-500 relative group",
                                        selectedTemplate?.id === template.id
                                            ? "border-lime-500 shadow-[0_0_20px_rgba(132,204,22,0.2)]"
                                            : "border-white/5 hover:border-white/20"
                                    )}
                                >
                                    <div className={cn(
                                        "w-full relative",
                                        template.aspect === '9/16' ? "aspect-[9/16]" : template.aspect === '1/1' ? "aspect-square" : "aspect-[4/5]"
                                    )}>
                                        <img
                                            src={template.imageUrl}
                                            alt={template.name}
                                            className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
                                            onError={(e) => { console.error('[IMG FAIL]', template.name, template.imageUrl?.slice(0, 80)); e.target.style.opacity = '0.3'; }}
                                        />
                                        {selectedTemplate?.id === template.id && (
                                            <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 bg-lime-500 text-black p-0.5 sm:p-1 rounded-full shadow-xl">
                                                <Check className="w-2.5 h-2.5" />
                                            </div>
                                        )}
                                        {/* Expand preview button */}
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setPreviewTemplateIdx(filteredTemplates.indexOf(template)); }}
                                            className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 bg-black/70 hover:bg-black/90 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md sm:rounded-lg opacity-0 group-hover:opacity-100 transition-all z-10 flex items-center gap-1">
                                            <Expand className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white" />
                                            <span className="text-[8px] sm:text-[9px] text-white font-bold">Expand</span>
                                        </button>

                                        {template.isCustom && isAdmin && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (window.confirm(`Delete "${template.name}"? This cannot be undone.`)) {
                                                        handleDeleteCustom(template.id);
                                                    }
                                                }}
                                                title="Delete template"
                                                className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md sm:rounded-lg bg-black/70 border border-red-500/40 opacity-0 group-hover:opacity-100 hover:bg-red-500 transition-all duration-200 z-10"
                                            >
                                                <Trash2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-red-400 group-hover:text-white" />
                                                <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-red-400 hover:text-white">Delete</span>
                                            </button>
                                        )}
                                    </div>
                                    <div className="px-1.5 py-1 sm:px-2 sm:py-1.5 bg-black/40">
                                        <p className="text-[9px] sm:text-[10px] font-black text-white/80 truncate">{template.name}</p>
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
