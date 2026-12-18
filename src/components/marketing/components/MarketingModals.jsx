import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, ChevronLeft, ChevronRight, Check, Trash2
} from 'lucide-react';
import { useAppStore } from '../../../store';
import { InpaintEditor } from '../../common/InpaintEditor';
import { ImageResultLightbox } from '../../common/imageLightbox/ImageResultLightbox';
import { useImageLightboxActions } from '../../common/imageLightbox/useImageLightboxActions';
import { AddTemplateModal } from '../../pages/AddTemplateModal';
import { CATEGORIES } from '../marketingConstants';

export function MarketingModals({ studio }) {
  const {
    zoomedImage, setZoomedImage,
    generationHistory, setGenerationHistory,
    downloadAsset,
    mktLSKey,
    previewTemplateIdx, setPreviewTemplateIdx,
    filteredTemplates,
    handleTemplateSelect,
    inpaintOpen, setInpaintOpen,
    currentUserId,
    showAddModal, setShowAddModal,
    activeCategory,
    templateTab,
    handleAddTemplate,
    handleDeleteCustom,
    isAdmin,
    closeZoom,
    generatedImage,
    setGeneratedImage,
    userProfile
  } = studio;

  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  useEffect(() => {
    setPreviewSlideIdx(0);
  }, [previewTemplateIdx]);

  const lightbox = useImageLightboxActions({
    folder: 'marketing',
    creditReasonPrefix: 'marketing',
    onResult: (res) => {
      const newItem = {
        url: res.url,
        ts: res.ts || Date.now(),
        size: res.size || '1024x1024',
        aspect: res.aspect,
        type: 'image',
        folder: 'marketing',
        prompt: res.prompt || '',
        engine: res.engine || res.modelLabel || 'Image',
      };
      useAppStore.getState().addUnifiedAsset(newItem);
      setGenerationHistory((prev) => {
        const next = [newItem, ...prev.filter((x) => x.url !== res.url)].slice(0, 50);
        try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
        return next;
      });
      setGeneratedImage(res.url);
      setZoomedImage((curr) => (curr ? res.url : curr));
    },
  });

  const lightboxItems = useMemo(
    () =>
      (generationHistory || []).map((it) => ({
        id: it.ts || it.url,
        url: it.url,
        type: it.type,
        aspect: it.aspect || it.aspect_ratio || it.ratio,
        size: it.size,
        prompt: it.prompt,
        modelLabel: it.engine || it.modelLabel,
      })),
    [generationHistory]
  );

  const handleDeleteFromLightbox = (item) => {
    if (!item?.url) return;
    const idx = lightboxItems.findIndex((it) => it.url === item.url);
    const remaining = lightboxItems.filter((it) => it.url !== item.url);
    setGenerationHistory((prev) => {
      const next = prev.filter((it) => it.url !== item.url);
      try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
      return next;
    });
    if (remaining.length === 0) {
      closeZoom();
    } else {
      const nextItem = remaining[Math.min(idx, remaining.length - 1)];
      setZoomedImage(nextItem.url);
    }
  };

  return (
    <>
        {/* Unified Image Result Lightbox */}
        <ImageResultLightbox
            preferNano3={studio.mobileCampaign}
            open={Boolean(zoomedImage)}
            items={lightboxItems}
            currentUrl={zoomedImage}
            onNavigate={setZoomedImage}
            onClose={closeZoom}
            busy={lightbox.busy}
            onUpscale={lightbox.upscale}
            onReEdit={lightbox.reEdit}
            onBrushEdit={(item) => {
                setGeneratedImage(item.url);
                setInpaintOpen(true);
                closeZoom();
            }}
            onDownload={(item) => downloadAsset(item.url, item.type === 'video' ? 'video' : 'image')}
            onDelete={handleDeleteFromLightbox}
            onCancelBusy={lightbox.cancel}
            accent="#c8f135"
            title="Asset Vault"
        />

        {/* Template Preview Lightbox */}
        <AnimatePresence>
            {previewTemplateIdx !== null && filteredTemplates[previewTemplateIdx] && (() => {
                const tpl = filteredTemplates[previewTemplateIdx];
                const total = filteredTemplates.length;
                const tplSlides = Array.isArray(tpl.slides) && tpl.slides.length > 0 ? tpl.slides : [tpl.imageUrl].filter(Boolean);
                const safeSlideIdx = Math.min(previewSlideIdx, Math.max(0, tplSlides.length - 1));
                const activeSlideUrl = tplSlides[safeSlideIdx] || tpl.imageUrl;
                const goPrev = () => setPreviewTemplateIdx((previewTemplateIdx - 1 + total) % total);
                const goNext = () => setPreviewTemplateIdx((previewTemplateIdx + 1) % total);
                return (
                    <motion.div key="tpl-preview" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/95 md:backdrop-blur-md"
                        onClick={() => setPreviewTemplateIdx(null)}
                        onKeyDown={e => { if (e.key === 'Escape') setPreviewTemplateIdx(null); if (e.key === 'ArrowRight') goNext(); if (e.key === 'ArrowLeft') goPrev(); }}
                        tabIndex={0} ref={el => el && el.focus()}>
                        {total > 1 && <button type="button" aria-label="Previous Template" onClick={e => { e.stopPropagation(); goPrev(); }}
                            className="fixed left-6 top-1/2 -translate-y-1/2 size-12 rounded-full bg-white/10 hover:bg-white/25 border border-white/20 flex items-center justify-center transition-colors z-[120] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]">
                            <ChevronLeft className="size-6 text-white" />
                        </button>}
                        {total > 1 && <button type="button" aria-label="Next Template" onClick={e => { e.stopPropagation(); goNext(); }}
                            className="fixed right-6 top-1/2 -translate-y-1/2 size-12 rounded-full bg-white/10 hover:bg-white/25 border border-white/20 flex items-center justify-center transition-colors z-[120] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]">
                            <ChevronRight className="size-6 text-white" />
                        </button>}
                        <button type="button" aria-label="Close Template Preview" onClick={() => setPreviewTemplateIdx(null)}
                            className="fixed top-5 right-5 size-10 rounded-full bg-black/70 hover:bg-red-500/80 flex items-center justify-center border border-white/10 transition-colors z-[120] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]">
                            <X className="size-5 text-white" />
                        </button>
                        <motion.div initial={{ scale: 0.94, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.94, y: 12 }} transition={{ duration: 0.18, ease: 'easeOut' }}
                            className="flex flex-col items-center gap-4"
                            onClick={e => e.stopPropagation()}>
                            <div className="relative">
                                <img src={activeSlideUrl} alt={tpl.name}
                                    className="max-h-[75vh] max-w-[75vw] rounded-2xl object-contain shadow-2xl border border-white/10" />
                                {tplSlides.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            aria-label="Previous Slide"
                                            onClick={() => setPreviewSlideIdx((i) => (i - 1 + tplSlides.length) % tplSlides.length)}
                                            className="absolute left-3 top-1/2 -translate-y-1/2 size-9 rounded-full bg-black/75 hover:bg-[#c8f135] text-white hover:text-black border border-white/20 flex items-center justify-center cursor-pointer"
                                        >
                                            <ChevronLeft className="size-4" />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label="Next Slide"
                                            onClick={() => setPreviewSlideIdx((i) => (i + 1) % tplSlides.length)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 size-9 rounded-full bg-black/75 hover:bg-[#c8f135] text-white hover:text-black border border-white/20 flex items-center justify-center cursor-pointer"
                                        >
                                            <ChevronRight className="size-4" />
                                        </button>
                                        <span className="absolute bottom-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/80 border border-white/15 text-[11px] font-mono font-bold text-[#c8f135] tabular-nums">
                                            Slide {safeSlideIdx + 1} / {tplSlides.length}
                                        </span>
                                    </>
                                )}
                            </div>
                            <div className="flex items-center gap-3 flex-wrap justify-center">
                                <span className="text-neutral-200 text-xs font-medium">{tpl.name}</span>
                                <span className="text-neutral-500 text-xs tabular-nums">{previewTemplateIdx + 1} / {total}</span>
                                <button type="button" onClick={() => { handleTemplateSelect(tpl); setPreviewTemplateIdx(null); }}
                                    className="flex items-center gap-1.5 px-4 py-1.5 bg-[#c8f135] hover:bg-[#d6f556] text-black font-semibold text-xs rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                                    <Check className="size-3.5" /> Use Template
                                </button>
                                {tpl.isCustom && isAdmin && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (window.confirm(`Delete "${tpl.name}"? This cannot be undone.`)) {
                                                handleDeleteCustom(tpl.id);
                                                setPreviewTemplateIdx(null);
                                            }
                                        }}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/15 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/35 font-semibold text-xs rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                                    >
                                        <Trash2 className="size-3.5" /> Delete
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                );
            })()}
        </AnimatePresence>

        {/* Brush Inpaint Editor */}
        {inpaintOpen && generatedImage && (
            <InpaintEditor
                preferNano3={studio.mobileCampaign}
                imageUrl={generatedImage}
                userId={currentUserId}
                onClose={() => setInpaintOpen(false)}
                onDone={(newUrl) => {
                    setGeneratedImage(newUrl);
                    setGenerationHistory(prev => {
                        const next = [{ url: newUrl, ts: Date.now() }, ...prev].slice(0, 50);
                                                    try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
                        return next;
                    });
                    setInpaintOpen(false);
                }}
            />
        )}

        {/* Add Template / 3:4 Carousel Modal */}
        {showAddModal && (
            <AddTemplateModal
                category={CATEGORIES.find(c => c.id === activeCategory)?.label || activeCategory}
                categories={CATEGORIES}
                activeCategoryId={activeCategory}
                defaultKind={templateTab === 'carousel' ? 'carousel' : 'image'}
                userId={currentUserId}
                userEmail={userProfile?.email}
                onClose={() => setShowAddModal(false)}
                onSave={handleAddTemplate}
            />
        )}
        </>
  );
}
