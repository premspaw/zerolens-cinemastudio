import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ArrowRight, ExternalLink } from 'lucide-react';
import { resolveLandingAsset } from './landingData';

export default function LandingVideoModal({ video, onClose, onEnter, onOpenFeature }) {
  useEffect(() => {
    if (!video) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [video, onClose]);

  const resolvedSrc = resolveLandingAsset(video?.src);
  const isImage = video?.mediaType === 'image';
  const ctaUrl = String(video?.ctaUrl || '').trim();
  const isExternalCta = /^https?:\/\//i.test(ctaUrl);

  const handlePrimaryAction = () => {
    onClose?.();
    if (ctaUrl) {
      if (isExternalCta) {
        window.open(ctaUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      const tab = ctaUrl.replace(/^\/+/, '');
      if (tab && typeof onOpenFeature === 'function') {
        onOpenFeature(tab);
        return;
      }
    }
    onEnter?.();
  };

  return (
    <AnimatePresence>
      {video && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={video.name || 'Creative preview'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0D0F15] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold uppercase text-[#D5FF40]">
                  {video.tag || 'ZeroLens Output'}
                </p>
                <h3 className="truncate text-sm font-semibold text-white">
                  {video.name || 'Studio Preview'}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close creative preview"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white transition-colors duration-150 hover:bg-white/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex min-h-0 flex-1 items-center justify-center bg-black">
              {isImage ? (
                <img
                  src={resolvedSrc}
                  alt={video.alt || video.name || '4K Studio Creative'}
                  className="max-h-[65dvh] w-full object-contain"
                />
              ) : (
                <video
                  src={resolvedSrc}
                  poster={video.poster || undefined}
                  autoPlay
                  controls
                  playsInline
                  className="max-h-[65dvh] w-full object-contain"
                />
              )}
            </div>

            <div className="flex flex-col gap-2 border-t border-white/10 bg-[#0D0F15] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#A1A6B4] text-pretty">
                {video.description || 'Produced inside ZeroLens Studio.'}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                {video.sourceLink && /^https?:\/\//i.test(video.sourceLink) && (
                  <a
                    href={video.sourceLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-white/85 transition-colors hover:border-white/30 hover:text-white"
                  >
                    <span>View Post</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#D5FF40] px-4 py-2 text-xs font-bold text-[#08090C] transition-colors duration-150 hover:bg-[#C4F02E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                >
                  <span>{isExternalCta ? 'Open Link' : 'Create Similar'}</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

