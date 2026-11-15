import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, DownloadSimple, Sparkle, FolderOpen, ArrowsClockwise } from '@phosphor-icons/react';
import { AssetsLibrary } from '../../panels/AssetsLibrary';
import { getMediaPreviewUrl } from '../remixConstants';

export function RemixModals({ studio }) {
  const {
    showGalleryModal,
    setShowGalleryModal,
    galleryTarget,
    handleGallerySelect,
    showLightbox,
    setShowLightbox,
    generatedResult,
    handleDownloadMedia,
    isDownloading,
  } = studio;

  return (
    <>

      {/* Gallery Modal Picker */}
      <AnimatePresence>
        {showGalleryModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-4xl max-h-[85vh] bg-zinc-900 border border-white/15 rounded-3xl overflow-hidden shadow-2xl flex flex-col relative"
            >
              <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-black/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#D4FF00]/20 text-[#D4FF00] flex items-center justify-center">
                    <FolderOpen size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Select Asset from Studio Library ({galleryTarget === 'video' ? 'Reference Video' : 'Reference Image'})
                    </h3>
                    <p className="text-[11px] text-zinc-400">Click any media item to select and attach to your studio synthesis</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGalleryModal(false)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-all"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                <AssetsLibrary
                  compact={true}
                  defaultTab={galleryTarget === 'video' ? 'videos' : 'images'}
                  onSelectReference={handleGallerySelect}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Lightbox Modal for Character Sheet Image View */}
      <AnimatePresence>
        {showLightbox && generatedResult && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xl p-4 sm:p-8">
            <div className="relative max-w-5xl max-h-[90vh] flex flex-col items-center justify-center">
              <div className="absolute -top-10 right-0 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadMedia(generatedResult.url, generatedResult.type, generatedResult.mode)}
                  disabled={isDownloading}
                  className="px-3 py-1.5 text-xs font-bold rounded-full bg-[#D4FF00] text-black hover:bg-[#bce400] flex items-center gap-1.5 shadow-lg cursor-pointer transition-all active:scale-95"
                >
                  <DownloadSimple size={14} weight="bold" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLightbox(false)}
                  className="p-2 text-zinc-400 hover:text-white rounded-full bg-white/10 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <img
                src={getMediaPreviewUrl(generatedResult.url, true)}
                alt="Character Sheet Lightbox"
                onError={(e) => {
                  if (!e.currentTarget.src.includes('/api/proxy-image')) {
                    e.currentTarget.src = `/api/proxy-image?url=${encodeURIComponent(generatedResult.url)}&as=image`;
                  }
                }}
                className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl border border-white/20"
              />
            </div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
