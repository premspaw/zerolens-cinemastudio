import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, ChevronLeft, ChevronRight, Check, ExternalLink, Trash2,
  Pencil, Loader2, Zap, Share2, Download
} from 'lucide-react';
import { resolveUrl } from '../../../config/apiConfig';
import { useGalleryShareFile } from '../../../features/ZeroEdits/utils/mobileGallerySave';
import { InpaintEditor } from '../../common/InpaintEditor';
import { AddTemplateModal } from '../../pages/AddTemplateModal';
import { CATEGORIES } from '../marketingConstants';

export function MarketingModals({ studio }) {
  const {
    zoomedImage, setZoomedImage,
    zoomedIndex, setZoomedIndex,
    generationHistory, setGenerationHistory,
    upscalingItems = {},
    handleUpscale,
    downloadAsset,
    mktLSKey,
    previewTemplateIdx, setPreviewTemplateIdx,
    filteredTemplates,
    handleTemplateSelect,
    selectedTemplate,
    inpaintOpen, setInpaintOpen,
    currentUserId,
    showAddModal, setShowAddModal,
    activeCategory,
    handleAddTemplate,
    handleDeleteCustom,
    isAdmin,
    closeZoom,
    openZoom,
    allTemplates = [],
    generatedImage,
    setGeneratedImage,
    userProfile
  } = studio;

  const zoomedIsVideo = Boolean(
    zoomedImage && (
      zoomedImage.startsWith('blob:') ||
      generationHistory.find(i => i.url === zoomedImage)?.type === 'video' ||
      zoomedImage.includes('.mp4')
    )
  );
  const resolvedZoomedUrl = zoomedImage ? resolveUrl(zoomedImage) : '';
  const marketingGalleryShare = useGalleryShareFile(
    resolvedZoomedUrl,
    `marketing-asset.${zoomedIsVideo ? 'mp4' : 'png'}`,
    Boolean(resolvedZoomedUrl),
    zoomedIsVideo ? 'ZeroLens Marketing Video' : 'ZeroLens Marketing Image',
    zoomedIsVideo ? 'video' : 'image'
  );

  return (
    <>

        {/* Zoom Lightbox */}
        <AnimatePresence>
            {zoomedImage && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 md:backdrop-blur-md p-4"
                    onClick={closeZoom}
                    onKeyDown={(e) => {
                        if (e.key === 'Escape') closeZoom();
                        if (e.key === 'ArrowRight' && zoomedIndex !== null) {
                            const next = (zoomedIndex + 1) % allTemplates.length;
                            openZoom(allTemplates[next].imageUrl, next);
                        }
                        if (e.key === 'ArrowLeft' && zoomedIndex !== null) {
                            const prev = (zoomedIndex - 1 + allTemplates.length) % allTemplates.length;
                            openZoom(allTemplates[prev].imageUrl, prev);
                        }
                    }}
                    tabIndex={0}
                    ref={el => el && el.focus()}
                >
                    <motion.div
                        initial={{ scale: 0.85, y: 20 }}
                        animate={{ scale: 1, y: 0 }}
                        exit={{ scale: 0.85, y: 20 }}
                        className="relative max-w-5xl max-h-[90vh] w-full flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Left Arrow */}
                        {zoomedIndex !== null && allTemplates.length > 1 && (
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); const prev = (zoomedIndex - 1 + allTemplates.length) % allTemplates.length; openZoom(allTemplates[prev].imageUrl, prev); }}
                                aria-label="Previous Asset"
                                className="absolute left-[-56px] top-1/2 -translate-y-1/2 size-10 rounded-full bg-white/10 hover:bg-white/25 border border-white/20 flex items-center justify-center transition-colors z-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                            >
                                <ChevronRight className="size-5 text-white rotate-180" />
                            </button>
                        )}

                        {generationHistory.find(i => i.url === zoomedImage)?.type === 'video'
                            ? <video
                                key={zoomedImage}
                                src={zoomedImage}
                                controls
                                autoPlay
                                playsInline
                                className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl border border-white/10 bg-black"
                              />
                            : <img
                                key={zoomedImage}
                                src={zoomedImage}
                                alt="Zoomed Asset"
                                className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl border border-white/10"
                              />
                        }

                        {/* Right Arrow */}
                        {zoomedIndex !== null && allTemplates.length > 1 && (
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); const next = (zoomedIndex + 1) % allTemplates.length; openZoom(allTemplates[next].imageUrl, next); }}
                                aria-label="Next Asset"
                                className="absolute right-[-56px] top-1/2 -translate-y-1/2 size-10 rounded-full bg-white/10 hover:bg-white/25 border border-white/20 flex items-center justify-center transition-colors z-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                            >
                                <ChevronRight className="size-5 text-white" />
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={closeZoom}
                            aria-label="Close Preview"
                            className="absolute top-3 right-3 size-9 rounded-full bg-black/70 hover:bg-red-500/80 flex items-center justify-center transition-colors border border-white/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                        >
                            <X className="size-5 text-white" />
                        </button>

                        {zoomedIndex !== null && (
                            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 text-[11px] text-neutral-400 font-medium tabular-nums">
                                {zoomedIndex + 1} / {allTemplates.length}
                            </div>
                        )}

                        {/* Action bar at bottom of lightbox */}
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
                            {generationHistory.find(i => i.url === zoomedImage)?.type !== 'video' && (
                            <>
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setGeneratedImage(zoomedImage); setInpaintOpen(true); closeZoom(); }}
                                    className="flex items-center gap-1.5 px-3.5 py-2 bg-neutral-900/90 hover:bg-neutral-800 rounded-xl text-xs font-semibold text-neutral-100 border border-white/15 transition-colors shadow-xl whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                                >
                                    <Pencil className="size-3.5" /> Edit
                                </button>
                                <button
                                    type="button"
                                    disabled={!!upscalingItems[zoomedImage]}
                                    onClick={(e) => {
                                        const item = generationHistory.find(i => i.url === zoomedImage) || { url: zoomedImage, size: '1024x1024' };
                                        handleUpscale(item, '2K', e);
                                    }}
                                    className="flex items-center gap-1.5 px-3.5 py-2 bg-neutral-900/90 hover:bg-neutral-800 disabled:opacity-50 rounded-xl text-xs font-semibold text-neutral-100 border border-white/15 transition-colors shadow-xl whitespace-nowrap cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                                >
                                    {upscalingItems[zoomedImage] === '2K' ? (
                                        <>
                                            <Loader2 className="size-3.5 animate-spin" /> Upscaling 2K
                                        </>
                                    ) : (
                                        <>
                                            <Zap className="size-3.5 text-amber-400" /> 2K (2)
                                        </>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    disabled={!!upscalingItems[zoomedImage]}
                                    onClick={(e) => {
                                        const item = generationHistory.find(i => i.url === zoomedImage) || { url: zoomedImage, size: '1024x1024' };
                                        handleUpscale(item, '4K', e);
                                    }}
                                    className="flex items-center gap-1.5 px-3.5 py-2 bg-neutral-900/90 hover:bg-neutral-800 disabled:opacity-50 rounded-xl text-xs font-semibold text-neutral-100 border border-white/15 transition-colors shadow-xl whitespace-nowrap cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                                >
                                    {upscalingItems[zoomedImage] === '4K' ? (
                                        <>
                                            <Loader2 className="size-3.5 animate-spin" /> Upscaling 4K
                                        </>
                                    ) : (
                                        <>
                                            <Zap className="size-3.5 text-amber-400" /> 4K (5)
                                        </>
                                    )}
                                </button>
                            </>
                            )}
                            {marketingGalleryShare.isMobile && marketingGalleryShare.canShareFiles ? (
                                <button
                                    type="button"
                                    disabled={marketingGalleryShare.isSharing}
                                    onClick={(e) => { e.stopPropagation(); marketingGalleryShare.saveToGallery(); }}
                                    className="flex items-center gap-1.5 px-3.5 py-2 bg-[#c8f135] hover:bg-[#d6f556] disabled:opacity-70 rounded-xl text-xs font-semibold text-black transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                >
                                    {marketingGalleryShare.isSharing || marketingGalleryShare.isPreparing ? (
                                        <Loader2 className="size-3.5 animate-spin" />
                                    ) : (
                                        <Share2 className="size-3.5" />
                                    )}
                                    <span>{marketingGalleryShare.isSharing ? 'Opening...' : 'Save to Gallery'}</span>
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); downloadAsset(zoomedImage, zoomedIsVideo ? 'video' : 'image'); }}
                                    className="flex items-center gap-1.5 px-3.5 py-2 bg-[#c8f135] hover:bg-[#d6f556] rounded-xl text-xs font-semibold text-black transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                >
                                    <Download className="size-3.5" />
                                    <span>Save</span>
                                </button>
                            )}
                            <a
                                href={zoomedImage}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1.5 px-3.5 py-2 bg-neutral-900/90 hover:bg-neutral-800 rounded-xl text-xs font-semibold text-neutral-200 border border-white/15 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]"
                            >
                                <ExternalLink className="size-3.5" /> Open
                            </a>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>

        {/* Template Preview Lightbox */}
        <AnimatePresence>
            {previewTemplateIdx !== null && filteredTemplates[previewTemplateIdx] && (() => {
                const tpl = filteredTemplates[previewTemplateIdx];
                const total = filteredTemplates.length;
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
                            <img src={tpl.imageUrl} alt={tpl.name}
                                className="max-h-[75vh] max-w-[75vw] rounded-2xl object-contain shadow-2xl border border-white/10" />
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

        {/* Add Template Modal */}
        {showAddModal && (
            <AddTemplateModal
                category={CATEGORIES.find(c => c.id === activeCategory)?.label || activeCategory}
                userId={currentUserId}
                userEmail={userProfile?.email}
                onClose={() => setShowAddModal(false)}
                onSave={handleAddTemplate}
            />
        )}
        </>
  );
}
