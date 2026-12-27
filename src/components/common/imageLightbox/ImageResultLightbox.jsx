import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Pencil,
  Brush,
  Zap,
  Loader2,
  Trash2,
  Copy,
  Check,
  Sparkles,
  Square,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl, resolveThumbnailUrl } from '../../../config/apiConfig';
import { ProgressiveImage } from '../ProgressiveImage';
import { preloadImage } from '../../../utils/imageCache';
import { useAppStore } from '../../../store';
import { isPaidPlanUser, isFreeImageModelAllowed } from '../../../utils/freeTierTracker';
import {
  LIGHTBOX_REEDIT_MODELS,
  DEFAULT_LIGHTBOX_REEDIT_MODEL,
  NANO_3,
  NANO3_EDIT_RESOLUTIONS,
  NANO3_EDIT_ASPECTS,
  LIGHTBOX_UPSCALE_MODEL,
  LIGHTBOX_UPSCALE_OPTIONS,
  isVideoLightboxItem,
} from './lightboxConfig';

const CHECKER_BG = {
  backgroundImage:
    'linear-gradient(45deg, #1b1e28 25%, transparent 25%), linear-gradient(-45deg, #1b1e28 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b1e28 75%), linear-gradient(-45deg, transparent 75%, #1b1e28 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
  backgroundColor: '#12141c',
};

const formatElapsed = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const isTypingTarget = (el) => {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

/**
 * Unified full-screen Image Result Lightbox shared by Marketing Studio and the Image chat.
 *
 * Layout: top bar (counter · model · close) → contained media stage with in-stage arrows →
 * desktop side panel (prompt, Re-edit, Upscale, Brush edit, Save) / mobile docked action bar.
 * Nothing is absolutely positioned outside the viewport, so controls never overflow on small screens.
 *
 * Items: [{ id?, url, type?, aspect?, size?, prompt?, modelLabel?, background?, readOnly? }]
 */
export function ImageResultLightbox({
  open,
  items = [],
  currentUrl,
  onNavigate,
  onClose,
  busy = {},
  onUpscale,
  onReEdit,
  onBrushEdit,
  onDownload,
  onDelete,
  onCancelBusy,
  isDownloading = false,
  downloadProgress = 0,
  accent = '#c8f135',
  title = 'Preview',
}) {
  const userProfile = useAppStore((s) => s.userProfile);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const isPaidPlan = isPaidPlanUser(userProfile, isAdmin);
  const [reEditText, setReEditText] = useState('');
  const models = useMemo(
    () => (isPaidPlan ? LIGHTBOX_REEDIT_MODELS : LIGHTBOX_REEDIT_MODELS.filter((m) => isFreeImageModelAllowed(m.id))),
    [isPaidPlan]
  );
  const [reEditModel, setReEditModel] = useState(DEFAULT_LIGHTBOX_REEDIT_MODEL);
  useEffect(() => {
    if (!isPaidPlan && !isFreeImageModelAllowed(reEditModel)) {
      setReEditModel(DEFAULT_LIGHTBOX_REEDIT_MODEL);
    }
  }, [isPaidPlan, reEditModel]);
  const [nb3Resolution, setNb3Resolution] = useState('1K');
  const [nb3Aspect, setNb3Aspect] = useState('auto');
  const [mobileSheet, setMobileSheet] = useState(null); // 'reedit' | 'upscale' | null
  const [promptExpanded, setPromptExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [viewportBox, setViewportBox] = useState(null);
  const touchStartRef = useRef(null);
  const filmstripRef = useRef(null);

  // Lock lightbox strictly inside the visible mobile viewport (prevents keyboard from pushing UI out of frame)
  useEffect(() => {
    if (!open || typeof window === 'undefined' || !window.visualViewport) return undefined;
    const vv = window.visualViewport;
    const syncViewport = () => {
      setViewportBox({
        top: Math.max(0, Math.round(vv.offsetTop || 0)),
        height: Math.max(240, Math.round(vv.height || window.innerHeight)),
      });
    };
    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
    return () => {
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
      setViewportBox(null);
    };
  }, [open]);

  const { list, index } = useMemo(() => {
    const idx = items.findIndex((it) => it?.url === currentUrl);
    if (idx >= 0) return { list: items, index: idx };
    // URL not part of the navigable set (e.g. template preview): show it standalone & read-only
    return currentUrl ? { list: [{ url: currentUrl, readOnly: true }], index: 0 } : { list: [], index: -1 };
  }, [items, currentUrl]);

  const current = index >= 0 ? list[index] : null;
  const total = list.length;
  const isVideo = isVideoLightboxItem(current);
  const canEdit = Boolean(current && !current.readOnly && !isVideo);
  const currentBusy = current ? busy[current.url] : null;
  const anyBusy = Object.keys(busy).length > 0;

  const goTo = (delta) => {
    if (total < 2) return;
    const next = list[(index + delta + total) % total];
    if (next?.url) onNavigate?.(next.url);
  };

  // Reset per-image UI state when switching images
  useEffect(() => {
    setPromptExpanded(false);
    setCopied(false);
  }, [currentUrl]);

  // Close the mobile sheet when the lightbox closes
  useEffect(() => {
    if (!open) {
      setMobileSheet(null);
    }
  }, [open]);

  // Tick elapsed time while anything is processing
  useEffect(() => {
    if (!open || !anyBusy) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [open, anyBusy]);

  // Body scroll lock
  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (isTypingTarget(e.target)) {
          e.target.blur();
          return;
        }
        onClose?.();
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (e.key === 'ArrowRight') goTo(1);
      if (e.key === 'ArrowLeft') goTo(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, index, total, list]);

  // Preload adjacent images so arrow/swipe navigation is instant with zero blank flash on mobile
  useEffect(() => {
    if (!open || total < 2 || typeof window === 'undefined') return;
    const neighbors = [
      list[(index + 1) % total],
      list[(index - 1 + total) % total],
    ];
    neighbors.forEach((item) => {
      if (item?.url && !isVideoLightboxItem(item)) {
        void preloadImage(resolveUrl(item.url));
      }
    });
  }, [open, index, total, list]);

  // Keep active filmstrip thumbnail in view
  useEffect(() => {
    if (!open || !filmstripRef.current) return;
    const el = filmstripRef.current.querySelector('[data-active="true"]');
    el?.scrollIntoView?.({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [open, index]);

  if (typeof document === 'undefined') return null;

  const submitReEdit = async () => {
    if (!current || !canEdit || !reEditText.trim() || currentBusy) return;
    const text = reEditText;
    setReEditText('');
    setMobileSheet(null);
    const editOptions = reEditModel === NANO_3.id
      ? { resolution: nb3Resolution, aspectRatio: nb3Aspect }
      : undefined;
    const result = await onReEdit?.(current, text, reEditModel, editOptions);
    if (!result) setReEditText((curr) => curr || text);
  };

  const handleCopyPrompt = async () => {
    if (!current?.prompt) return;
    try {
      await navigator.clipboard.writeText(current.prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (_) {
      /* ignore */
    }
  };

  const onTouchStart = (e) => {
    const t = e.touches?.[0];
    touchStartRef.current = t ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e) => {
    const start = touchStartRef.current;
    const t = e.changedTouches?.[0];
    touchStartRef.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) goTo(dx < 0 ? 1 : -1);
  };

  const activeModelMeta =
    models.find((m) => m.id === reEditModel) || LIGHTBOX_REEDIT_MODELS[0];
  const activeNb3ResMeta =
    NANO3_EDIT_RESOLUTIONS.find((r) => r.value === nb3Resolution) || NANO3_EDIT_RESOLUTIONS[1];
  const effectiveReEditCost =
    reEditModel === NANO_3.id ? activeNb3ResMeta.cost : activeModelMeta.reEditCost;

  const accentBtnStyle = { backgroundColor: accent, color: '#0a0a0a' };

  const chipBase =
    'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border border-white/[0.08] bg-white/[0.04] text-neutral-300 whitespace-nowrap';
  const ghostBtn =
    'inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] hover:bg-white/[0.1] text-neutral-100 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 touch-manipulation';

  const renderModelChips = () => null;

  const renderNano3MinorOptions = (compact = false) => {
    if (reEditModel !== NANO_3.id) return null;
    return (
      <div className={cn('space-y-1.5', compact && 'pt-0.5')}>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 mr-0.5">Res</span>
          {NANO3_EDIT_RESOLUTIONS.map((opt) => {
            const active = nb3Resolution === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setNb3Resolution(opt.value)}
                title={`${opt.hint} · ${opt.cost}⚡`}
                className={cn(
                  'px-2 py-0.5 rounded-md border text-[10px] font-semibold transition-colors cursor-pointer touch-manipulation',
                  active
                    ? 'text-neutral-950'
                    : 'border-white/[0.1] bg-white/[0.04] text-neutral-300 hover:bg-white/[0.08]'
                )}
                style={active ? { backgroundColor: accent, borderColor: accent } : undefined}
              >
                {opt.label} <span className={cn('font-mono text-[9px]', active ? 'text-neutral-900/75' : 'text-neutral-500')}>{opt.cost}⚡</span>
              </button>
            );
          })}
        </div>
        <div className={cn('flex items-center gap-1', compact ? 'overflow-x-auto no-scrollbar' : 'flex-wrap')}>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 mr-0.5 shrink-0">Ratio</span>
          {NANO3_EDIT_ASPECTS.map((ar) => {
            const active = nb3Aspect === ar.value;
            return (
              <button
                key={ar.value}
                type="button"
                onClick={() => setNb3Aspect(ar.value)}
                className={cn(
                  'shrink-0 px-2 py-0.5 rounded-md border text-[10px] font-semibold transition-colors cursor-pointer touch-manipulation',
                  active
                    ? 'border-white/40 bg-white/15 text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.07]'
                )}
              >
                {ar.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderUpscaleButtons = (compact = false) =>
    LIGHTBOX_UPSCALE_OPTIONS.map((opt) => (
      <button
        key={opt.value}
        type="button"
        disabled={!canEdit || Boolean(currentBusy)}
        onClick={() => onUpscale?.(current, opt.value)}
        className={cn(
          ghostBtn,
          compact ? 'shrink-0 px-3 py-2' : 'flex-1 flex-col items-start gap-0.5 px-3 py-2.5 text-left'
        )}
        title={`${opt.hint} · ${LIGHTBOX_UPSCALE_MODEL.label}`}
      >
        {compact ? (
          <>
            <Zap className="size-3.5 text-amber-400" />
            <span>{opt.label}</span>
            <span className="font-mono text-[10px] text-neutral-400">{opt.cost}⚡</span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5 text-[13px]">
              <Zap className="size-3.5 text-amber-400" /> Upscale {opt.label}
              <span className="font-mono text-[10px] text-neutral-400">{opt.cost}⚡</span>
            </span>
            <span className="text-[10px] font-normal text-neutral-500">{opt.hint}</span>
          </>
        )}
      </button>
    ));

  const content = (
    <AnimatePresence>
      {open && current && (
        <motion.div
          key="image-result-lightbox"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-x-0 top-0 bottom-0 z-[150] flex flex-col bg-black/95 md:backdrop-blur-md text-neutral-100 overflow-hidden"
          style={
            viewportBox
              ? { top: `${viewportBox.top}px`, height: `${viewportBox.height}px`, bottom: 'auto' }
              : { height: '100dvh' }
          }
        >
          {/* ── Top bar ── */}
          <div className="h-12 sm:h-14 shrink-0 flex items-center justify-between gap-2 px-3 sm:px-4 border-b border-white/[0.08] bg-neutral-950/80">
            <div className="flex items-center gap-2 min-w-0">
              {total > 1 && (
                <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[11px] font-mono tabular-nums text-neutral-300 shrink-0">
                  {index + 1} / {total}
                </span>
              )}
              <span className="text-xs font-semibold text-neutral-200 truncate">{title}</span>
              {current.aspect && <span className={cn(chipBase, 'hidden sm:inline-flex')}>{current.aspect}</span>}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onDelete && !current.readOnly && (
                <button
                  type="button"
                  onClick={() => onDelete(current)}
                  aria-label="Delete image"
                  className="md:hidden size-8 rounded-full bg-white/[0.06] hover:bg-red-500/80 border border-white/[0.1] flex items-center justify-center text-neutral-300 hover:text-white transition-colors cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
              <a
                href={resolveUrl(current.url)}
                target="_blank"
                rel="noreferrer"
                className={cn(ghostBtn, 'hidden sm:inline-flex px-2.5 py-1.5')}
                title="Open original in new tab"
              >
                <ExternalLink className="size-3.5" />
                <span>Open</span>
              </a>
              {onDownload && (
                <button
                  type="button"
                  onClick={() => onDownload(current)}
                  disabled={isDownloading}
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
                  style={accentBtnStyle}
                >
                  {isDownloading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  <span>Save</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="size-8 sm:size-9 rounded-full bg-white/[0.06] hover:bg-red-500/80 border border-white/[0.1] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <X className="size-4 sm:size-5 text-white" />
              </button>
            </div>
          </div>

          {/* ── Body ── */}
          <div className="flex-1 min-h-0 flex">
            {/* Stage column */}
            <div className="flex-1 min-w-0 flex flex-col">
              <div
                className="relative flex-1 min-h-0"
                onTouchStart={onTouchStart}
                onTouchEnd={onTouchEnd}
                onClick={(e) => {
                  if (e.target === e.currentTarget) onClose?.();
                }}
              >
                <div
                  className="absolute inset-2 sm:inset-6 flex items-center justify-center"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) onClose?.();
                  }}
                >
                  {isVideo ? (
                    <video
                      key={current.url}
                      src={resolveUrl(current.url)}
                      controls
                      autoPlay
                      playsInline
                      className="max-w-full max-h-full rounded-xl border border-white/10 bg-black shadow-2xl"
                    />
                  ) : (
                    <ProgressiveImage
                      previewSrc={resolveThumbnailUrl(current.url, { width: 480, quality: 76 })}
                      fullSrc={resolveUrl(current.url)}
                      alt={current.prompt || 'Generated image'}
                      draggable={false}
                      style={current.background === 'transparent' ? CHECKER_BG : undefined}
                      className="w-full h-full"
                      imgClassName={cn(
                        'max-w-full max-h-full object-contain rounded-xl border border-white/10 shadow-2xl select-none',
                        currentBusy && 'opacity-60 blur-[2px] transition-[filter,opacity] duration-200'
                      )}
                    />
                  )}
                </div>

                {/* Processing overlay */}
                {currentBusy && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="pointer-events-auto flex flex-col items-center gap-2.5 px-5 py-4 rounded-2xl bg-neutral-950/85 border border-white/[0.1] shadow-2xl backdrop-blur-md">
                      <Loader2 className="size-6 animate-spin" style={{ color: accent }} />
                      <p className="text-xs font-semibold text-neutral-100">{currentBusy.label}…</p>
                      <p className="text-[10px] font-mono text-neutral-400 tabular-nums">
                        {formatElapsed(now - currentBusy.startedAt)}
                      </p>
                      {onCancelBusy && (
                        <button
                          type="button"
                          onClick={() => onCancelBusy(current.url)}
                          className="mt-0.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/30 border border-red-500/35 text-[10px] font-semibold text-red-200 cursor-pointer"
                        >
                          <Square className="size-2.5 fill-current" /> Cancel
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* In-stage navigation arrows (never outside the viewport) */}
                {total > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => goTo(-1)}
                      aria-label="Previous image"
                      className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 size-9 sm:size-11 rounded-full bg-black/55 hover:bg-white/20 border border-white/15 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    >
                      <ChevronLeft className="size-5 text-white" />
                    </button>
                    <button
                      type="button"
                      onClick={() => goTo(1)}
                      aria-label="Next image"
                      className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 size-9 sm:size-11 rounded-full bg-black/55 hover:bg-white/20 border border-white/15 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    >
                      <ChevronRight className="size-5 text-white" />
                    </button>
                  </>
                )}
              </div>

              {/* Desktop filmstrip */}
              {total > 1 && (
                <div
                  ref={filmstripRef}
                  className="hidden md:flex shrink-0 h-[76px] items-center gap-2 px-4 pb-3 overflow-x-auto custom-scrollbar"
                >
                  {list.map((it, i) => {
                    const active = i === index;
                    const thumbBusy = Boolean(busy[it.url]);
                    return (
                      <button
                        key={it.id || it.url}
                        type="button"
                        data-active={active ? 'true' : 'false'}
                        onClick={() => onNavigate?.(it.url)}
                        className={cn(
                          'relative shrink-0 h-14 w-14 rounded-lg overflow-hidden border-2 transition-all cursor-pointer',
                          active ? 'opacity-100' : 'border-transparent opacity-50 hover:opacity-90'
                        )}
                        style={active ? { borderColor: accent } : undefined}
                        aria-label={`View image ${i + 1}`}
                      >
                        {isVideoLightboxItem(it) ? (
                          <video src={resolveUrl(it.url)} muted playsInline className="w-full h-full object-cover" />
                        ) : (
                          <img src={resolveUrl(it.url)} alt="" loading="lazy" className="w-full h-full object-cover" />
                        )}
                        {thumbBusy && (
                          <span className="absolute inset-0 bg-black/60 flex items-center justify-center">
                            <Loader2 className="size-4 animate-spin text-white" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Mobile docked actions — clean 4-button layout that never overflows horizontally */}
              <div className="md:hidden shrink-0 border-t border-white/[0.08] bg-neutral-950/95 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                <AnimatePresence initial={false}>
                  {mobileSheet === 'reedit' && canEdit && (
                    <motion.div
                      key="reedit-sheet"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="overflow-hidden border-b border-white/[0.08]"
                    >
                      <div className="px-3 py-2.5 space-y-2">
                        {renderNano3MinorOptions(true)}
                        <div className="flex items-end gap-2">
                          <textarea
                            autoFocus
                            rows={2}
                            value={reEditText}
                            onChange={(e) => setReEditText(e.target.value)}
                            placeholder="Describe what to change..."
                            className="flex-1 min-w-0 resize-none rounded-xl bg-white/[0.06] border border-white/[0.14] px-3 py-2 text-[16px] text-neutral-100 placeholder:text-neutral-500 outline-none focus:border-white/35"
                          />
                          <button
                            type="button"
                            onClick={submitReEdit}
                            disabled={!reEditText.trim() || Boolean(currentBusy)}
                            className="shrink-0 h-11 px-3.5 rounded-xl text-xs font-black disabled:opacity-40 cursor-pointer inline-flex items-center gap-1 touch-manipulation"
                            style={accentBtnStyle}
                          >
                            <Sparkles className="size-3.5" />
                            <span>{effectiveReEditCost}⚡</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {mobileSheet === 'upscale' && canEdit && onUpscale && (
                    <motion.div
                      key="upscale-sheet"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="overflow-hidden border-b border-white/[0.08]"
                    >
                      <div className="px-3 py-2.5 grid grid-cols-2 gap-2">
                        {LIGHTBOX_UPSCALE_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={Boolean(currentBusy)}
                            onClick={() => {
                              setMobileSheet(null);
                              onUpscale(current, opt.value);
                            }}
                            className="flex flex-col items-start gap-0.5 px-3 py-2.5 rounded-xl border border-white/[0.12] bg-white/[0.06] hover:bg-white/[0.12] active:scale-[0.98] text-left transition-all cursor-pointer touch-manipulation"
                          >
                            <span className="flex items-center gap-1.5 text-xs font-black text-white">
                              <Zap className="size-3.5 text-amber-400" />
                              <span>Upscale {opt.label}</span>
                              <span className="font-mono text-[10px] text-[#D5FF40]">{opt.cost}⚡</span>
                            </span>
                            <span className="text-[10px] text-neutral-400">{opt.hint}</span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="grid grid-cols-4 gap-1.5 px-2.5 pt-2 pb-1">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setMobileSheet((s) => (s === 'reedit' ? null : 'reedit'))}
                      disabled={Boolean(currentBusy)}
                      className={cn(ghostBtn, 'h-10 px-2 text-[11px] whitespace-nowrap')}
                      style={mobileSheet === 'reedit' ? { borderColor: accent, color: accent } : undefined}
                    >
                      <Pencil className="size-3.5 shrink-0" />
                      <span>Re-edit</span>
                    </button>
                  )}
                  {canEdit && onBrushEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSheet(null);
                        onBrushEdit(current);
                      }}
                      disabled={Boolean(currentBusy)}
                      className={cn(ghostBtn, 'h-10 px-2 text-[11px] whitespace-nowrap')}
                    >
                      <Brush className="size-3.5 shrink-0" />
                      <span>Brush</span>
                    </button>
                  )}
                  {canEdit && onUpscale && (
                    <button
                      type="button"
                      onClick={() => setMobileSheet((s) => (s === 'upscale' ? null : 'upscale'))}
                      disabled={Boolean(currentBusy)}
                      className={cn(ghostBtn, 'h-10 px-2 text-[11px] whitespace-nowrap')}
                      style={mobileSheet === 'upscale' ? { borderColor: accent, color: accent } : undefined}
                    >
                      <Zap className="size-3.5 text-amber-400 shrink-0" />
                      <span>Upscale</span>
                    </button>
                  )}
                  {onDownload && (
                    <button
                      type="button"
                      onClick={() => onDownload(current)}
                      disabled={isDownloading}
                      className="h-10 px-2 rounded-xl text-[11px] font-black disabled:opacity-70 cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap touch-manipulation"
                      style={accentBtnStyle}
                    >
                      {isDownloading ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin shrink-0" />
                          <span className="font-mono tabular-nums">{downloadProgress || 10}%</span>
                        </>
                      ) : (
                        <>
                          <Download className="size-3.5 shrink-0" />
                          <span>Save</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Desktop side panel */}
            <aside className="hidden md:flex w-[320px] lg:w-[350px] shrink-0 flex-col border-l border-white/[0.08] bg-neutral-950/90 overflow-y-auto custom-scrollbar">
              <div className="p-4 space-y-5">
                {current.prompt && (
                  <section className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">Prompt</h3>
                      <button
                        type="button"
                        onClick={handleCopyPrompt}
                        className="inline-flex items-center gap-1 text-[10px] text-neutral-400 hover:text-neutral-100 cursor-pointer"
                      >
                        {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <p className={cn('text-xs leading-relaxed text-neutral-300 whitespace-pre-wrap break-words', !promptExpanded && 'line-clamp-4')}>
                      {current.prompt}
                    </p>
                    {current.prompt.length > 180 && (
                      <button
                        type="button"
                        onClick={() => setPromptExpanded((v) => !v)}
                        className="text-[10px] font-medium text-neutral-400 hover:text-neutral-100 cursor-pointer"
                      >
                        {promptExpanded ? 'Show less' : 'Show more'}
                      </button>
                    )}
                  </section>
                )}

                {canEdit ? (
                  <>
                    {onReEdit && (
                      <section className="space-y-2">
                        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                          <Pencil className="size-3" /> Re-edit
                        </h3>
                        {renderModelChips(false)}
                        {renderNano3MinorOptions(false)}
                        <textarea
                          rows={3}
                          value={reEditText}
                          onChange={(e) => setReEditText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                              e.preventDefault();
                              submitReEdit();
                            }
                          }}
                          placeholder="Describe the change… e.g. swap the shirt to navy, keep everything else"
                          className="w-full resize-none rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 outline-none focus:border-white/30"
                        />
                        <button
                          type="button"
                          onClick={submitReEdit}
                          disabled={!reEditText.trim() || Boolean(currentBusy)}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          style={accentBtnStyle}
                        >
                          <Sparkles className="size-3.5" />
                          Apply edit · {effectiveReEditCost}⚡
                        </button>
                        <p className="text-[10px] text-neutral-500">Ctrl/⌘ + Enter to apply. Face, pose and composition are preserved.</p>
                      </section>
                    )}

                    {onUpscale && (
                      <section className="space-y-2">
                        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <Zap className="size-3" /> Upscale
                          </span>
                          <span className="normal-case tracking-normal font-medium text-neutral-500">{LIGHTBOX_UPSCALE_MODEL.label}</span>
                        </h3>
                        <div className="flex gap-2">{renderUpscaleButtons(false)}</div>
                      </section>
                    )}

                    {onBrushEdit && (
                      <section className="space-y-2">
                        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                          <Brush className="size-3" /> Brush edit
                        </h3>
                        <button
                          type="button"
                          onClick={() => onBrushEdit(current)}
                          disabled={Boolean(currentBusy)}
                          className={cn(ghostBtn, 'w-full px-3 py-2.5')}
                        >
                          <Brush className="size-3.5" /> Paint an area to change
                        </button>
                      </section>
                    )}
                  </>
                ) : (
                  isVideo && (
                    <p className="text-xs text-neutral-500">Editing and upscaling are available for images only.</p>
                  )
                )}

                {onDelete && !current.readOnly && (
                  <section className="pt-1 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => onDelete(current)}
                      className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-500 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="size-3.5" /> Delete image
                    </button>
                  </section>
                )}
              </div>
            </aside>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(content, document.body);
}

export default ImageResultLightbox;

