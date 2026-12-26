import React, { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Wand2,
  Sparkles,
  Check,
  Copy,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
} from 'lucide-react';
import { resolveUrl } from '../../../config/apiConfig';
import { getTemplateSocialStats } from '../templatesConstants';

export function TemplatePreviewModal({
  activePreview,
  setActivePreview,
  templates = [],
  previewVideoRef,
  previewMuted,
  setPreviewMuted,
  previewIsPlaying,
  setPreviewIsPlaying,
  previewProgress,
  setPreviewProgress,
  previewCurrentTime,
  setPreviewCurrentTime,
  previewTotalDuration,
  setPreviewTotalDuration,
  copiedPrompt,
  copyPromptText,
  handleRemix,
  onUseImageTemplate,
}) {
  const touchStartRef = useRef(null);
  const [useProxyFallback, setUseProxyFallback] = useState(false);

  useEffect(() => {
    setUseProxyFallback(false);
  }, [activePreview?.id]);

  const socialStats = useMemo(
    () => (activePreview ? getTemplateSocialStats(activePreview) : null),
    [activePreview]
  );

  const isImageTemplate = Boolean(
    activePreview &&
      (activePreview.media_type === 'image' ||
        (!activePreview.video_url && (activePreview.image_url || activePreview.thumbnail_url)))
  );

  const currentIndex = activePreview
    ? templates.findIndex((item) => item.id === activePreview.id)
    : -1;
  const canSwipe = templates.length > 1 && currentIndex >= 0;

  const navigateBy = useCallback(
    (delta) => {
      if (!canSwipe) return;
      const nextIndex = (currentIndex + delta + templates.length) % templates.length;
      const nextItem = templates[nextIndex];
      if (!nextItem) return;
      setPreviewProgress(0);
      setPreviewCurrentTime('0:00');
      setPreviewTotalDuration('0:00');
      setActivePreview(nextItem);
    },
    [canSwipe, currentIndex, templates, setActivePreview, setPreviewProgress, setPreviewCurrentTime, setPreviewTotalDuration]
  );

  useEffect(() => {
    if (!activePreview) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateBy(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateBy(1);
      } else if (e.key === 'Escape') {
        setActivePreview(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePreview, navigateBy, setActivePreview]);

  const imagePreviewUrl = activePreview
    ? resolveUrl(activePreview.image_url || activePreview.thumbnail_url, useProxyFallback ? { proxy: true } : undefined)
    : '';
  const videoPreviewUrl = activePreview?.video_url
    ? resolveUrl(activePreview.video_url, useProxyFallback ? { proxy: true } : undefined)
    : '';

  const modalEl = (
    <AnimatePresence>
      {activePreview && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setActivePreview(null)}
          className="fixed inset-0 z-[99990] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm sm:max-w-md bg-[#0C0C0E] border border-[#2A2E3D] rounded-3xl overflow-hidden shadow-[0_25px_60px_rgba(0,0,0,0.9)] flex flex-col max-h-[92vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-3 border-b border-[#2A2E3D] bg-black/40 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-mono font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30 shrink-0">
                  {isImageTemplate ? 'Image Preview' : '9:16 Preview'}
                </span>
                <h4 className="text-xs font-black uppercase text-white truncate">
                  {activePreview.title}
                </h4>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {canSwipe && (
                  <span className="text-[10px] font-mono font-bold text-[#C0C2B8] px-1.5 py-0.5 rounded bg-white/5 border border-white/10">
                    {currentIndex + 1}/{templates.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePreview(null);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    setActivePreview(null);
                  }}
                  className="relative z-40 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center transition-all cursor-pointer touch-manipulation"
                  aria-label="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Full Uncropped Media Container with Swipe Left/Right */}
            <div
              onTouchStart={(e) => {
                if (e.touches?.length === 1) {
                  touchStartRef.current = {
                    x: e.touches[0].clientX,
                    y: e.touches[0].clientY,
                  };
                }
              }}
              onTouchEnd={(e) => {
                if (!touchStartRef.current || !e.changedTouches?.length) return;
                const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
                const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
                touchStartRef.current = null;
                if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
                  navigateBy(dx < 0 ? 1 : -1);
                }
              }}
              onClick={() => {
                if (isImageTemplate || !previewVideoRef.current) return;
                if (previewVideoRef.current.paused) {
                  previewVideoRef.current
                    .play()
                    .then(() => setPreviewIsPlaying(true))
                    .catch(() => {});
                } else {
                  previewVideoRef.current.pause();
                  setPreviewIsPlaying(false);
                }
              }}
              className="relative w-full h-[54vh] max-h-[520px] bg-black overflow-hidden flex items-center justify-center cursor-pointer select-none group"
            >
              {isImageTemplate ? (
                <img
                  key={activePreview.id}
                  src={imagePreviewUrl}
                  alt={activePreview.title}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <>
                  <video
                    key={`${activePreview.id}-${useProxyFallback ? 'proxy' : 'direct'}`}
                    ref={previewVideoRef}
                    src={videoPreviewUrl}
                    poster={resolveUrl(activePreview.thumbnail_url) || undefined}
                    autoPlay
                    loop
                    playsInline
                    muted={previewMuted}
                    onError={() => {
                      if (!useProxyFallback && activePreview.video_url?.startsWith('http')) {
                        setUseProxyFallback(true);
                      }
                    }}
                    onPlaying={() => setPreviewIsPlaying(true)}
                    onPause={() => setPreviewIsPlaying(false)}
                    onTimeUpdate={(e) => {
                      const ct = e.currentTarget.currentTime;
                      const dur = e.currentTarget.duration;
                      if (dur && !isNaN(dur) && dur > 0) {
                        setPreviewProgress((ct / dur) * 100);
                        const curMin = Math.floor(ct / 60);
                        const curSec = Math.floor(ct % 60);
                        setPreviewCurrentTime(`${curMin}:${curSec < 10 ? '0' : ''}${curSec}`);
                        const totMin = Math.floor(dur / 60);
                        const totSec = Math.floor(dur % 60);
                        setPreviewTotalDuration(`${totMin}:${totSec < 10 ? '0' : ''}${totSec}`);
                      }
                    }}
                    onLoadedMetadata={(e) => {
                      if (e.currentTarget?.duration && !isNaN(e.currentTarget.duration)) {
                        const durSec = Math.max(1, Math.round(e.currentTarget.duration));
                        const totMin = Math.floor(durSec / 60);
                        const totSec = Math.floor(durSec % 60);
                        setPreviewTotalDuration(`${totMin}:${totSec < 10 ? '0' : ''}${totSec}`);
                        if (!activePreview.duration || activePreview.duration === '5s') {
                          setActivePreview((prev) =>
                            prev ? { ...prev, duration: `${durSec}s` } : null
                          );
                        }
                      }
                      if (previewVideoRef.current) {
                        previewVideoRef.current
                          .play()
                          .then(() => setPreviewIsPlaying(true))
                          .catch(() => {
                            if (previewVideoRef.current) {
                              previewVideoRef.current.muted = true;
                              setPreviewMuted(true);
                              previewVideoRef.current.play().catch(() => {});
                            }
                          });
                      }
                    }}
                    className="w-full h-full object-contain"
                  />

                  {/* Big Centered Play Overlay when paused */}
                  {!previewIsPlaying && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center transition-all pointer-events-none">
                      <div className="w-14 h-14 rounded-full bg-black/80 backdrop-blur-md border border-[#D5FF40]/60 flex items-center justify-center text-[#D5FF40] shadow-[0_0_30px_rgba(213,255,64,0.35)] animate-pulse">
                        <Play size={24} className="fill-[#D5FF40] translate-x-0.5" />
                      </div>
                    </div>
                  )}

                  {/* Bottom Scrub Timeline Bar */}
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const clickX = e.clientX - rect.left;
                      const pct = Math.max(0, Math.min(1, clickX / rect.width));
                      if (previewVideoRef.current && previewVideoRef.current.duration) {
                        previewVideoRef.current.currentTime =
                          pct * previewVideoRef.current.duration;
                      }
                    }}
                    className="absolute bottom-0 left-0 right-0 h-1.5 hover:h-2.5 transition-all bg-white/20 cursor-pointer z-20"
                  >
                    <div
                      className="h-full bg-[#D5FF40] transition-all"
                      style={{ width: `${previewProgress}%` }}
                    />
                  </div>

                  {/* Video Controls Bar */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between z-20 pointer-events-auto"
                  >
                    <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-2 py-1 rounded-lg border border-white/10 text-[9px] font-mono text-[#C0C2B8]">
                      <button data-zl-action="play"
                        type="button"
                        onClick={() => {
                          if (!previewVideoRef.current) return;
                          if (previewVideoRef.current.paused) {
                            previewVideoRef.current
                              .play()
                              .then(() => setPreviewIsPlaying(true))
                              .catch(() => {});
                          } else {
                            previewVideoRef.current.pause();
                            setPreviewIsPlaying(false);
                          }
                        }}
                        className="grid size-7 place-items-center rounded-full transition-colors"
                        title={previewIsPlaying ? 'Pause' : 'Play'}
                      >
                        {previewIsPlaying ? (
                          <Pause size={12} className="fill-current" />
                        ) : (
                          <Play size={12} className="fill-current" />
                        )}
                      </button>
                      <span>
                        {previewCurrentTime} /{' '}
                        {previewTotalDuration || activePreview.duration || '0:05'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const nextMuted = !previewMuted;
                        setPreviewMuted(nextMuted);
                        if (previewVideoRef.current) previewVideoRef.current.muted = nextMuted;
                      }}
                      className="w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 text-white flex items-center justify-center backdrop-blur-md border border-white/15 transition-all cursor-pointer shadow-lg"
                      title={previewMuted ? 'Unmute' : 'Mute'}
                    >
                      {previewMuted ? (
                        <VolumeX size={14} />
                      ) : (
                        <Volume2 size={14} className="text-[#D5FF40]" />
                      )}
                    </button>
                  </div>
                </>
              )}

              {/* Left / Right Swipe Arrows */}
              {canSwipe && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigateBy(-1);
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full bg-black/70 hover:bg-[#D5FF40] text-white hover:text-[#0C0C0E] border border-white/15 flex items-center justify-center backdrop-blur-md transition-all cursor-pointer active:scale-95"
                    title="Previous template"
                    aria-label="Previous template"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigateBy(1);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full bg-black/70 hover:bg-[#D5FF40] text-white hover:text-[#0C0C0E] border border-white/15 flex items-center justify-center backdrop-blur-md transition-all cursor-pointer active:scale-95"
                    title="Next template"
                    aria-label="Next template"
                  >
                    <ChevronRight size={16} />
                  </button>
                </>
              )}

              {/* Badge */}
              {activePreview.badge && (
                <span className="absolute top-3 left-3 text-[9px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#D5FF40] text-[#0C0C0E] shadow-md z-10 pointer-events-none">
                  {activePreview.badge}
                </span>
              )}
            </div>

            {/* Prompt & Use / Remix Action Drawer */}
            <div className="p-3.5 sm:p-4 bg-gradient-to-t from-black via-[#0C0C0E] to-transparent space-y-2.5">
              {socialStats && (
                <div className="flex items-center justify-between text-[11px] font-mono px-1">
                  <span className="inline-flex items-center gap-1.5 font-bold text-white">
                    <Eye size={12} className="text-[#D5FF40]" />
                    <span>{socialStats.viewsLabel} views</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-rose-400">
                    <Heart size={12} className="fill-rose-400 text-rose-400" />
                    <span>{socialStats.likesLabel} likes</span>
                  </span>
                </div>
              )}
              {activePreview.prompt && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#C0C2B8]">
                    <span className="flex items-center gap-1 text-[#D5FF40]">
                      <Wand2 size={11} /> {isImageTemplate ? 'Template Prompt' : 'Universal Remix Prompt'}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyPromptText(activePreview.prompt)}
                      className="text-[#C0C2B8] hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      {copiedPrompt ? (
                        <Check size={11} className="text-[#D5FF40]" />
                      ) : (
                        <Copy size={11} />
                      )}
                      <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="p-2 rounded-xl bg-black/50 border border-[#2A2E3D] text-[11px] text-[#C0C2B8] font-medium leading-relaxed max-h-16 overflow-y-auto custom-scrollbar">
                    {activePreview.prompt}
                  </p>
                </div>
              )}

              {/* Big CTA Button */}
              <button
                type="button"
                onClick={(e) => {
                  const chosen = activePreview;
                  setActivePreview(null);
                  if (isImageTemplate) {
                    onUseImageTemplate?.(chosen);
                  } else {
                    handleRemix?.(chosen, e);
                  }
                }}
                className="w-full py-2.5 sm:py-3 px-4 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(213,255,64,0.4)] active:scale-95 transition-all cursor-pointer"
              >
                {isImageTemplate ? (
                  <>
                    <Sparkles size={15} className="text-[#0C0C0E]" />
                    <span>Use This Template</span>
                    <ArrowRight size={15} />
                  </>
                ) : (
                  <>
                    <Wand2 size={15} className="fill-[#0C0C0E] text-[#0C0C0E]" />
                    <span>Use This Template (Remix)</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(modalEl, document.body) : modalEl;
}
