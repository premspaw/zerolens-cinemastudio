import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Play, Pause, Wand2, Zap, Sparkles, Trash2, Maximize2, Eye, Heart } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import { getImageModelMeta, getTemplateSocialStats, formatCompactCount } from '../templatesConstants';

export function TemplateCard({
  template,
  isAdmin = false,
  onRemix,
  onPreview,
  onImageSelect,
  onDelete,
}) {
  const isImageTemplate =
    template.media_type === 'image' ||
    (!template.video_url && Boolean(template.image_url || template.thumbnail_url));

  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [hasEnteredView, setHasEnteredView] = useState(false);
  const [isVisibleInViewport, setIsVisibleInViewport] = useState(false);
  const isInViewRef = useRef(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasMediaError, setHasMediaError] = useState(false);
  const [useProxyFallback, setUseProxyFallback] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [liveDuration, setLiveDuration] = useState(template.duration || '');
  const [isLiked, setIsLiked] = useState(false);

  const socialStats = useMemo(() => getTemplateSocialStats(template), [template]);
  const displayLikesLabel = isLiked
    ? formatCompactCount(socialStats.likesCount + 1)
    : socialStats.likesLabel;

  const triggerCardAction = (actionFn) => {
    if (isOpening) return;
    setIsOpening(true);
    requestAnimationFrame(() => {
      actionFn?.();
      setTimeout(() => setIsOpening(false), 320);
    });
  };

  // Stage 1: Lazy-load lightweight image/poster just before entering viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const nearObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setHasEnteredView(true);
          nearObserver.disconnect();
        }
      },
      { rootMargin: '180px', threshold: 0.01 }
    );

    nearObserver.observe(el);
    return () => nearObserver.disconnect();
  }, []);

  // Stage 2: Viewport-only playback for video templates (prevents off-screen streams from saturating mobile bandwidth)
  useEffect(() => {
    if (isImageTemplate) return undefined;
    const el = containerRef.current;
    if (!el) return undefined;

    const videoObserver = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting;
        isInViewRef.current = visible;
        setIsVisibleInViewport(visible);
        if (visible) {
          setHasEnteredView(true);
          if (videoRef.current) {
            videoRef.current
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => {});
          }
        } else {
          if (videoRef.current && !videoRef.current.paused) {
            videoRef.current.pause();
          }
          setIsPlaying(false);
        }
      },
      { rootMargin: '80px', threshold: 0.05 }
    );

    videoObserver.observe(el);
    return () => {
      videoObserver.disconnect();
    };
  }, [isImageTemplate]);

  // Safety timeout: never leave any card stuck on spinner if network or video decode stalls
  useEffect(() => {
    if (!hasEnteredView || isLoaded) return;
    const timer = setTimeout(() => setIsLoaded(true), 6000);
    return () => clearTimeout(timer);
  }, [hasEnteredView, isLoaded]);

  const handleCanPlay = () => {
    setIsLoaded(true);
    setHasMediaError(false);
    if (isInViewRef.current && videoRef.current) {
      videoRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    }
  };

  const togglePlay = (e) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const rawVideoUrl = !isImageTemplate
    ? resolveUrl(template.video_url, useProxyFallback ? { proxy: true } : undefined)
    : '';
  const cleanVideoUrl = rawVideoUrl
    ? (!rawVideoUrl.includes('#') && !rawVideoUrl.includes('/api/proxy-image') && !template.thumbnail_url ? `${rawVideoUrl}#t=0.01` : rawVideoUrl)
    : '';
  const cleanImageUrl = isImageTemplate
    ? resolveUrl(template.image_url || template.thumbnail_url, useProxyFallback ? { proxy: true } : undefined)
    : resolveUrl(template.thumbnail_url);
  const modelMeta = isImageTemplate ? getImageModelMeta(template.default_model) : null;

  return (
    <div
      ref={containerRef}
      onClick={() =>
        triggerCardAction(() => {
          if (isImageTemplate) onImageSelect?.(template);
          else onRemix?.(template);
        })
      }
      onMouseEnter={() => {
        if (!isImageTemplate && videoRef.current && videoRef.current.paused) {
          videoRef.current
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => {});
        }
      }}
      className="group relative rounded-xl sm:rounded-2xl overflow-hidden border border-[#2A2E3D] hover:border-[#D5FF40]/60 bg-[#0C0C0E] cursor-pointer touch-manipulation active:scale-[0.98] transition-transform duration-150 flex flex-col justify-between shadow-md sm:shadow-lg sm:hover:shadow-[0_0_25px_rgba(213,255,64,0.2)]"
    >
      {/* 9:16 Clean Media Preview (full uncropped fit for images, no dark overlay covering media) */}
      <div className="relative w-full aspect-[9/16] overflow-hidden bg-[#0A0B0E] flex items-center justify-center">
        {/* Placeholder / Skeleton before load */}
        {!isLoaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#14161F] animate-pulse z-0">
            <div className="w-7 h-7 rounded-full border-2 border-[#D5FF40]/30 border-t-[#D5FF40] animate-spin" />
            <span className="text-[8px] font-mono text-[#C0C2B8] mt-2 uppercase tracking-widest">
              Loading
            </span>
          </div>
        )}

        {/* Image Template OR Video Thumbnail */}
        {isImageTemplate ? (
          hasEnteredView && cleanImageUrl && !hasMediaError && (
            <>
              {/* Subtle ambient backdrop so non-9:16 images sit cleanly inside the 9:16 frame */}
              <img
                src={cleanImageUrl}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className={cn(
                  'absolute inset-0 w-full h-full object-cover scale-110 blur-md opacity-25 pointer-events-none select-none transition-opacity duration-300',
                  isLoaded ? 'opacity-25' : 'opacity-0'
                )}
              />
              {/* Full uncropped template image */}
              <img
                src={cleanImageUrl}
                alt={template.title}
                loading="lazy"
                decoding="async"
                onLoad={() => setIsLoaded(true)}
                onError={() => {
                  if (!useProxyFallback && (template.image_url || template.thumbnail_url)?.startsWith('http')) {
                    setUseProxyFallback(true);
                    return;
                  }
                  setIsLoaded(true);
                  setHasMediaError(true);
                }}
                className={cn(
                  'relative z-[1] w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02]',
                  isLoaded ? 'opacity-100' : 'opacity-0'
                )}
              />
            </>
          )
        ) : (
          <>
            {hasEnteredView && cleanImageUrl && (
              <img
                src={cleanImageUrl}
                alt={template.title}
                loading="lazy"
                decoding="async"
                onLoad={() => setIsLoaded(true)}
                onError={() => setIsLoaded(true)}
                className={cn(
                  'absolute inset-0 w-full h-full object-cover transition-opacity duration-300',
                  isPlaying ? 'opacity-0 pointer-events-none' : 'opacity-100'
                )}
              />
            )}

            {hasEnteredView && cleanVideoUrl && !hasMediaError && (
              <video
                ref={videoRef}
                src={cleanVideoUrl}
                poster={cleanImageUrl || undefined}
                loop
                muted
                playsInline
                preload={isVisibleInViewport ? 'auto' : 'metadata'}
                onLoadedData={handleCanPlay}
                onCanPlay={handleCanPlay}
                onError={() => {
                  if (!useProxyFallback && template.video_url?.startsWith('http')) {
                    setUseProxyFallback(true);
                    return;
                  }
                  setIsLoaded(true);
                  setHasMediaError(true);
                }}
                onPlaying={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onLoadedMetadata={(e) => {
                  setIsLoaded(true);
                  if (e.currentTarget?.duration && !isNaN(e.currentTarget.duration)) {
                    setLiveDuration(`${Math.max(1, Math.round(e.currentTarget.duration))}s`);
                  }
                }}
                className={cn(
                  'w-full h-full object-cover transition-all duration-300 group-hover:scale-[1.02]',
                  isLoaded ? 'opacity-100' : 'opacity-0'
                )}
              />
            )}
          </>
        )}

        {/* Instant Mobile Tap Opening Overlay */}
        {isOpening && (
          <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px] flex flex-col items-center justify-center z-20 pointer-events-none">
            <div className="w-8 h-8 rounded-full border-2 border-[#D5FF40]/35 border-t-[#D5FF40] animate-spin" />
            <span className="text-[9px] font-mono font-bold text-[#D5FF40] mt-2 uppercase tracking-wider">
              Opening…
            </span>
          </div>
        )}

        {/* Top-Left Expand Preview Button (view full uncropped image/video & swipe) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPreview?.(template);
          }}
          className="absolute top-1.5 left-1.5 z-10 w-6 h-6 rounded-md bg-black/65 hover:bg-[#D5FF40] text-white/90 hover:text-[#0C0C0E] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
          title="Expand Preview"
          aria-label="Expand Preview"
        >
          <Maximize2 size={10} />
        </button>

        {/* Top-Right Admin Delete Only (keeps image completely unobstructed) */}
        {isAdmin && onDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(template, e);
            }}
            className="absolute top-1.5 right-1.5 z-10 w-6 h-6 rounded-md bg-black/75 hover:bg-red-500 text-white/80 hover:text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            title="Delete Template"
          >
            <Trash2 size={10} />
          </button>
        )}

        {/* Center Play Button Overlay (Video only, when paused) */}
        {!isImageTemplate && !isPlaying && isLoaded && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <button
              type="button"
              onClick={togglePlay}
              className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/70 backdrop-blur-md border border-[#2A2E3D] flex items-center justify-center text-white shadow-xl hover:scale-110 active:scale-95 transition-all cursor-pointer"
              title="Play Video"
            >
              <Play size={14} className="fill-white translate-x-0.5 text-white" />
            </button>
          </div>
        )}
      </div>

      {/* Clean Footer Below Media (never overlaps the image) */}
      <div className="p-2 sm:p-2.5 bg-[#11131B] border-t border-white/[0.06] space-y-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <h4 className="text-[11px] sm:text-xs font-black text-white uppercase tracking-tight line-clamp-1 group-hover:text-[#D5FF40] transition-colors min-w-0 flex-1">
            {template.title}
          </h4>

          <div className="flex items-center gap-1 shrink-0">
            {isImageTemplate ? (
              <span className="text-[8px] sm:text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-white/[0.06] text-[#D5FF40] border border-[#D5FF40]/25 flex items-center gap-0.5">
                <Sparkles size={8} />
                <span>{modelMeta?.shortLabel || 'Sunburst'}</span>
              </span>
            ) : (
              <>
                <span className="text-[8px] sm:text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-white/[0.06] text-[#C0C2B8] border border-white/10 flex items-center gap-0.5">
                  <Zap size={8} className="text-[#D5FF40]" />
                  <span>{liveDuration || template.duration || '5s'}</span>
                </span>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="w-5 h-5 rounded bg-white/10 hover:bg-[#D5FF40] text-[#C0C2B8] hover:text-[#0C0C0E] flex items-center justify-center transition-all shrink-0 cursor-pointer"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? (
                    <Pause size={9} className="fill-current" />
                  ) : (
                    <Play size={9} className="fill-current translate-x-0.2" />
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Views & Likes Row */}
        <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono text-[#C0C2B8]">
          <span className="inline-flex items-center gap-1 font-bold text-white/90">
            <Eye size={10} className="text-[#D5FF40]" />
            <span>{socialStats.viewsLabel}</span>
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsLiked((prev) => !prev);
            }}
            className={cn(
              'inline-flex items-center gap-1 font-bold transition-colors cursor-pointer',
              isLiked ? 'text-rose-400' : 'text-[#C0C2B8] hover:text-rose-400'
            )}
            title="Like template"
          >
            <Heart size={10} className={isLiked ? 'fill-rose-400 text-rose-400' : ''} />
            <span>{displayLikesLabel}</span>
          </button>
        </div>

        {/* Action Button: Recreate / Use Template */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerCardAction(() => {
              if (isImageTemplate) {
                onImageSelect?.(template);
              } else {
                onRemix?.({ ...template, duration: liveDuration || template.duration || '5s' }, e);
              }
            });
          }}
          className="w-full py-1.5 px-2 rounded-lg bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-[10px] sm:text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 shadow-[0_0_12px_rgba(213,255,64,0.25)] active:scale-95 transition-all cursor-pointer"
          title={isImageTemplate ? 'Use this template as the source image' : 'Use this template as the source video'}
        >
          {isImageTemplate ? (
            <>
              <Sparkles size={11} className="text-[#0C0C0E]" />
              <span>Recreate</span>
            </>
          ) : (
            <>
              <Wand2 size={11} className="fill-[#0C0C0E] text-[#0C0C0E]" />
              <span>Recreate</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

