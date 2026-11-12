import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, ChevronLeft, ChevronRight, Check, HardDrive, ExternalLink, Trash2,
  Building, Utensils, Stethoscope, Briefcase, Sparkles, Video
} from 'lucide-react';
import { resolveUrl } from '../../../config/apiConfig';
import { InpaintEditor } from '../../common/InpaintEditor';
import { AddTemplateModal } from '../../pages/AddTemplateModal';
import { CATEGORIES } from '../marketingConstants';

export function MarketingModals({ studio }) {
  const {
    zoomedImage, setZoomedImage,
    zoomedIndex, setZoomedIndex,
    generationHistory, setGenerationHistory,
    upscalingItems,
    handleUpscale,
    previewTemplateIdx, setPreviewTemplateIdx,
    filteredTemplates,
    handleTemplateSelect,
    selectedTemplate,
    inpaintOpen, setInpaintOpen,
    currentUserId,
    showAddModal, setShowAddModal,
    activeCategory,
    handleAddTemplate,
    closeZoom,
    openZoom,
    allTemplates = [],
    setGeneratedImage,
    userProfile
  } = studio;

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
                                onClick={(e) => { e.stopPropagation(); const prev = (zoomedIndex - 1 + allTemplates.length) % allTemplates.length; openZoom(allTemplates[prev].imageUrl, prev); }}
                                className="absolute left-[-56px] top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/25 border border-white/20 flex items-center justify-center transition-all hover:scale-110 z-10"
                            >
                                <ChevronRight className="w-5 h-5 text-white rotate-180" />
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
                                onClick={(e) => { e.stopPropagation(); const next = (zoomedIndex + 1) % allTemplates.length; openZoom(allTemplates[next].imageUrl, next); }}
                                className="absolute right-[-56px] top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/25 border border-white/20 flex items-center justify-center transition-all hover:scale-110 z-10"
                            >
                                <ChevronRight className="w-5 h-5 text-white" />
                            </button>
                        )}

                        <button
                            onClick={closeZoom}
                            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/70 hover:bg-red-500/80 flex items-center justify-center transition-colors border border-white/10"
                        >
                            <X className="w-5 h-5 text-white" />
                        </button>

                        {zoomedIndex !== null && (
                            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 text-[10px] text-white/40 font-bold uppercase tracking-widest">
                                {zoomedIndex + 1} / {allTemplates.length}
                            </div>
                        )}

                        {/* Action bar at bottom of lightbox */}
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
                            {generationHistory.find(i => i.url === zoomedImage)?.type !== 'video' && (
                            <>
                                <button
                                    onClick={(e) => { e.stopPropagation(); setGeneratedImage(zoomedImage); setInpaintOpen(true); closeZoom(); }}
                                    className="flex items-center gap-1.5 px-3.5 py-2 bg-purple-600/90 hover:bg-purple-500 rounded-xl text-[11px] font-black text-white border border-purple-400/40 transition-all shadow-xl shadow-purple-900/30 whitespace-nowrap"
                                >
                                    <Pencil className="w-3 h-3" /> Edit
                                </button>
                                <button
                                    disabled={!!upscalingItems[zoomedImage]}
                                    onClick={(e) => {
                                        const item = generationHistory.find(i => i.url === zoomedImage) || { url: zoomedImage, size: '1024x1024' };
                                        handleUpscale(item, '2K', e);
                                    }}
                                    className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600/90 hover:bg-blue-500 disabled:opacity-50 rounded-xl text-[11px] font-black text-white border border-blue-400/40 transition-all shadow-xl shadow-blue-900/30 whitespace-nowrap"
                                >
                                    {upscalingItems[zoomedImage] === '2K' ? (
                                        <>
                                            <Loader2 className="w-3 h-3 animate-spin" /> 2K…
                                        </>
                                    ) : (
                                        <>
                                            <Zap className="w-3 h-3 fill-amber-400/20 text-amber-400" /> 2K (2⚡)
                                        </>
                                    )}
                                </button>
                                <button
                                    disabled={!!upscalingItems[zoomedImage]}
                                    onClick={(e) => {
                                        const item = generationHistory.find(i => i.url === zoomedImage) || { url: zoomedImage, size: '1024x1024' };
                                        handleUpscale(item, '4K', e);
                                    }}
                                    className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600/90 hover:bg-indigo-500 disabled:opacity-50 rounded-xl text-[11px] font-black text-white border border-indigo-400/40 transition-all shadow-xl shadow-indigo-900/30 whitespace-nowrap"
                                >
                                    {upscalingItems[zoomedImage] === '4K' ? (
                                        <>
                                            <Loader2 className="w-3 h-3 animate-spin" /> 4K…
                                        </>
                                    ) : (
                                        <>
                                            <Zap className="w-3 h-3 fill-amber-400/20 text-amber-400" /> 4K (5⚡)
                                        </>
                                    )}
                                </button>
                            </>
                            )}
                            <button
                                onClick={(e) => { e.stopPropagation(); const isVid = zoomedImage?.startsWith('blob:') || generationHistory.find(i => i.url === zoomedImage)?.type === 'video'; downloadAsset(zoomedImage, isVid ? 'video' : 'image'); }}
                                className="flex items-center gap-1.5 px-3.5 py-2 bg-black/70 hover:bg-white/10 rounded-xl text-[11px] font-black text-white/80 border border-white/15 transition-all whitespace-nowrap"
                            >
                                ↓ Save
                            </button>
                            <a
                                href={zoomedImage}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1.5 px-3.5 py-2 bg-black/70 hover:bg-white/10 rounded-xl text-[11px] font-black text-white/80 border border-white/15 transition-all whitespace-nowrap"
                            >
                                <ExternalLink className="w-3 h-3" /> Open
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
                            {/* Fixed Left arrow */}
                        {total > 1 && <button onClick={e => { e.stopPropagation(); goPrev(); }}
                            className="fixed left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 border border-white/20 flex items-center justify-center transition-all hover:scale-110 z-[120]">
                            <ChevronLeft className="w-6 h-6 text-white" />
                        </button>}
                        {/* Fixed Right arrow */}
                        {total > 1 && <button onClick={e => { e.stopPropagation(); goNext(); }}
                            className="fixed right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 border border-white/20 flex items-center justify-center transition-all hover:scale-110 z-[120]">
                            <ChevronRight className="w-6 h-6 text-white" />
                        </button>}
                        {/* Fixed Close */}
                        <button onClick={() => setPreviewTemplateIdx(null)}
                            className="fixed top-5 right-5 w-10 h-10 rounded-full bg-black/70 hover:bg-red-500/80 flex items-center justify-center border border-white/10 transition-colors z-[120]">
                            <X className="w-5 h-5 text-white" />
                        </button>
                        <motion.div initial={{ scale: 0.88, y: 24 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.88, y: 24 }}
                            className="flex flex-col items-center gap-4"
                            onClick={e => e.stopPropagation()}>
                            {/* Image */}
                            <img src={tpl.imageUrl} alt={tpl.name}
                                className="max-h-[75vh] max-w-[75vw] rounded-2xl object-contain shadow-2xl border border-white/10" />
                            {/* Name + counter + select */}
                            <div className="flex items-center gap-4">
                                <span className="text-white/60 text-xs font-bold uppercase tracking-widest">{tpl.name}</span>
                                <span className="text-white/25 text-[10px]">{previewTemplateIdx + 1} / {total}</span>
                                <button onClick={() => { handleTemplateSelect(tpl); setPreviewTemplateIdx(null); }}
                                    className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-lime-400 to-emerald-500 text-black font-black text-xs uppercase tracking-widest rounded-xl hover:scale-105 transition-all">
                                    <Check className="w-3 h-3" /> Use Template
                                </button>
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
