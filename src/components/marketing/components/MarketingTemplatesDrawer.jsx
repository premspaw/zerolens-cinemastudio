import React, { useState } from 'react';
import {
  Plus, X, Image as ImageIcon, Check, Loader2, Expand, ArrowLeft, Search, Layers, ChevronLeft, ChevronRight
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  CATEGORIES,
} from '../marketingConstants';

function CarouselTemplateCard({ template, idx, isSelected, onSelect, onPreview }) {
  const slides = Array.isArray(template.slides) && template.slides.length > 0
    ? template.slides
    : [template.imageUrl].filter(Boolean);
  const [slideIdx, setSlideIdx] = useState(0);
  const safeIdx = Math.min(slideIdx, Math.max(0, slides.length - 1));
  const currentUrl = slides[safeIdx] || template.imageUrl;

  return (
    <div
      onClick={() => onSelect(template)}
      className="cursor-pointer group flex flex-col min-w-0"
    >
      <div
        className={cn(
          "w-full aspect-[3/4] relative rounded-lg overflow-hidden bg-neutral-900 transition-all",
          isSelected ? "ring-2 ring-[#c8f135]" : "hover:opacity-95"
        )}
      >
        <img
          src={currentUrl}
          alt={`${template.name} slide ${safeIdx + 1}`}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
          onError={(e) => { e.target.style.opacity = '0.3'; }}
        />

        {/* Slide counter badge */}
        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 border border-white/15 text-[9px] font-mono font-bold text-[#c8f135] tabular-nums">
          {safeIdx + 1}/{slides.length}
        </span>

        {isSelected && (
          <div className="absolute top-1.5 right-1.5 size-4 rounded-full bg-[#c8f135] text-black flex items-center justify-center shadow">
            <Check className="size-2.5 stroke-[3]" />
          </div>
        )}

        {/* Slide Left / Right controls */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous slide"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length);
              }}
              className="absolute left-1 top-1/2 -translate-y-1/2 z-10 size-6 rounded-full bg-black/75 hover:bg-[#c8f135] text-white hover:text-black border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSlideIdx((prev) => (prev + 1) % slides.length);
              }}
              className="absolute right-1 top-1/2 -translate-y-1/2 z-10 size-6 rounded-full bg-black/75 hover:bg-[#c8f135] text-white hover:text-black border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </>
        )}

        {/* Slide Dots + Expand Preview */}
        {slides.length > 1 && (
          <div className="absolute bottom-2 left-1.5 right-9 flex items-center gap-1">
            {slides.slice(0, 6).map((_, dIdx) => (
              <span
                key={dIdx}
                className={cn(
                  "h-1 rounded-full transition-all",
                  dIdx === safeIdx ? "w-3 bg-[#c8f135]" : "w-1 bg-white/45"
                )}
              />
            ))}
          </div>
        )}

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onPreview(idx);
          }}
          aria-label={`Preview ${template.name}`}
          title="Expand preview"
          className="absolute bottom-1.5 right-1.5 z-10 size-7 rounded-lg bg-black/75 hover:bg-[#c8f135] text-white hover:text-black border border-white/20 backdrop-blur-sm shadow-md flex items-center justify-center transition-colors cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
        >
          <Expand className="size-3.5 stroke-[2.25]" />
        </button>
      </div>

      <p className="text-[10px] font-medium text-neutral-300 truncate mt-1 px-0.5">
        {template.name}
      </p>
    </div>
  );
}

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
    filteredTemplates,
    selectedTemplate,
    handleTemplateSelect,
    setPreviewTemplateIdx
  } = studio;

  const [showSearch, setShowSearch] = useState(false);

  const handleClose = () => {
    setShowTemplatePanel(false);
  };

  return (
    <div
      className={cn(
        "border-l border-white/[0.08] flex-col bg-neutral-950 transition-colors duration-200 shrink-0 relative h-full z-30 shadow-2xl",
        showTemplatePanel
          ? "flex w-full md:w-[340px] lg:w-[370px] xl:w-[400px]"
          : "hidden"
      )}
    >
      {/* Single Compact Header Bar: Back/Close + Inline Image/Video Toggle + Search + Add */}
      <div className="h-11 px-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0 bg-neutral-950/95 backdrop-blur-md">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close Templates"
          className="h-8 px-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/[0.07] transition-colors flex items-center gap-1 text-xs font-semibold cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
        >
          <ArrowLeft className="size-3.5 md:hidden" />
          <X className="size-3.5 hidden md:block" />
          <span className="md:hidden">Back</span>
        </button>

        {/* Inline Compact Templates / Carousels Switcher */}
        <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-neutral-900 border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setTemplateTab('image')}
            className={cn(
              'flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]',
              templateTab !== 'carousel'
                ? 'bg-white/[0.14] text-white'
                : 'text-neutral-400 hover:text-neutral-100'
            )}
          >
            <ImageIcon className="size-3" />
            <span>Templates</span>
          </button>
          <button
            type="button"
            onClick={() => setTemplateTab('carousel')}
            className={cn(
              'flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]',
              templateTab === 'carousel'
                ? 'bg-[#c8f135] text-black font-bold'
                : 'text-neutral-400 hover:text-neutral-100'
            )}
          >
            <Layers className="size-3" />
            <span>Carousels</span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowSearch(prev => {
                if (prev) setGallerySearch('');
                return !prev;
              });
            }}
            aria-label={showSearch ? 'Hide template search' : 'Search templates'}
            className={cn(
              "size-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
              showSearch || gallerySearch
                ? "bg-[#c8f135]/15 text-[#c8f135]"
                : "text-neutral-400 hover:text-white hover:bg-white/[0.07]"
            )}
          >
            <Search className="size-3.5" />
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              aria-label={templateTab === 'carousel' ? 'Add 3:4 Carousel Template' : 'Add Template'}
              title={templateTab === 'carousel' ? 'Add 3:4 Carousel Template' : 'Add Template'}
              className="size-8 rounded-lg bg-[#c8f135]/15 hover:bg-[#c8f135]/25 text-[#c8f135] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
            >
              <Plus className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Expandable Slim Search Input (only shown when user clicks Search) */}
      {templateTab === 'image' && showSearch && (
        <div className="px-2.5 py-1.5 border-b border-white/[0.07] bg-neutral-950 shrink-0">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-neutral-500" />
            <input
              autoFocus
              value={gallerySearch}
              onChange={(e) => setGallerySearch(e.target.value)}
              placeholder="Search templates..."
              className="w-full bg-neutral-900 border border-white/[0.09] focus:border-[#c8f135]/60 rounded-lg pl-8 pr-7 py-1.5 text-xs text-neutral-100 outline-none placeholder:text-neutral-500 transition-colors"
            />
            {gallerySearch && (
              <button
                type="button"
                onClick={() => setGallerySearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Single-Line Compact Niche Filter Strip (All Categories for both Templates & Carousels) */}
      <div className="px-2.5 py-1.5 border-b border-white/[0.06] bg-neutral-950 shrink-0">
        <div className="flex items-center flex-nowrap gap-1.5 overflow-x-auto no-scrollbar">
          {CATEGORIES.map(cat => (
            <button
              type="button"
              key={cat.id}
              onClick={() => { setActiveCategory(cat.id); setActiveTag(null); }}
              className={cn(
                "flex items-center gap-1 px-2.5 py-1 rounded-full whitespace-nowrap text-[11px] font-semibold transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                activeCategory === cat.id
                  ? "bg-neutral-100 text-neutral-950"
                  : "text-neutral-400 hover:text-neutral-100 bg-white/[0.04] border border-white/[0.07]"
              )}
            >
              <cat.icon className={cn("size-2.5", activeCategory === cat.id ? "text-neutral-950" : cat.color)} />
              <span>{cat.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Dense Unobstructed Thumbnail Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 custom-scrollbar">
        <>
          {showSearch && (
            <div className="mb-2">
              <input
                type="search"
                value={gallerySearch}
                onChange={(e) => setGallerySearch(e.target.value)}
                placeholder={templateTab === 'carousel' ? 'Search 3:4 carousels' : 'Search templates'}
                className="w-full bg-neutral-900 border border-white/10 focus:border-[#c8f135]/50 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 outline-none"
              />
            </div>
          )}

          {/* Optional Single-Line Tag Filter Chips */}
          {allTags.length > 0 && (
            <div className="flex items-center flex-nowrap gap-1 overflow-x-auto no-scrollbar mb-2">
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className={cn(
                  "text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap transition-colors cursor-pointer",
                  !activeTag ? "bg-white/[0.14] text-neutral-100" : "text-neutral-400 hover:text-neutral-100 border border-white/[0.08]"
                )}
              >
                All
              </button>
              {allTags.map(tag => (
                <button
                  type="button"
                  key={tag}
                  onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                  className={cn(
                    "text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap transition-colors cursor-pointer",
                    activeTag === tag
                      ? "bg-[#c8f135]/20 text-[#c8f135] border border-[#c8f135]/40"
                      : "text-neutral-400 hover:text-neutral-200 border border-white/[0.08]"
                  )}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          {templatesLoading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-5 animate-spin text-neutral-500" />
            </div>
          )}

          {/* Dense 3-Column Unobstructed Grid (3:4 Carousels vs Single Templates) */}
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-3 gap-1.5">
            {filteredTemplates.map((template, idx) => {
              const isSelected = selectedTemplate?.id === template.id;
              if (templateTab === 'carousel') {
                return (
                  <CarouselTemplateCard
                    key={template.id}
                    template={template}
                    idx={idx}
                    isSelected={isSelected}
                    onSelect={handleTemplateSelect}
                    onPreview={setPreviewTemplateIdx}
                  />
                );
              }
              return (
                <div
                  key={template.id}
                  onClick={() => handleTemplateSelect(template)}
                  className="cursor-pointer group flex flex-col min-w-0"
                >
                  <div
                    className={cn(
                      "w-full aspect-[4/5] relative rounded-lg overflow-hidden bg-neutral-900 transition-all",
                      isSelected
                        ? "ring-2 ring-[#c8f135]"
                        : "hover:opacity-95"
                    )}
                  >
                    <img
                      src={template.imageUrl}
                      alt={template.name}
                      loading="lazy"
                      className="w-full h-full object-contain transition-transform duration-200 ease-out group-hover:scale-[1.02]"
                      onError={(e) => { e.target.style.opacity = '0.3'; }}
                    />
                    {isSelected && (
                      <div className="absolute top-1.5 right-1.5 size-4 rounded-full bg-[#c8f135] text-black flex items-center justify-center shadow">
                        <Check className="size-2.5 stroke-[3]" />
                      </div>
                    )}
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setPreviewTemplateIdx(idx);
                      }}
                      aria-label={`Preview ${template.name}`}
                      title="Expand preview"
                      className="absolute bottom-1.5 right-1.5 z-10 size-7 rounded-lg bg-black/75 hover:bg-[#c8f135] text-white hover:text-black border border-white/20 backdrop-blur-sm shadow-md flex items-center justify-center transition-colors cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                    >
                      <Expand className="size-3.5 stroke-[2.25]" />
                    </button>
                  </div>

                  <p className="text-[10px] font-medium text-neutral-300 truncate mt-1 px-0.5">
                    {template.name}
                  </p>
                </div>
              );
            })}

            {!templatesLoading && filteredTemplates.length === 0 && (
              <div className="col-span-full py-10 text-center text-neutral-500 text-xs space-y-2">
                <p>
                  {templateTab === 'carousel'
                    ? 'No 3:4 carousels in this niche yet'
                    : 'No templates found'}
                </p>
                {templateTab === 'carousel' && isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowAddModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#c8f135] text-black text-xs font-bold cursor-pointer hover:bg-[#d6f556]"
                  >
                    <Plus className="size-3.5" />
                    <span>Add 3:4 Carousel</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      </div>
    </div>
  );
}
