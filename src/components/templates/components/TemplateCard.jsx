import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Wand2, Zap, Sparkles, Trash2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import { getImageModelMeta } from '../templatesConstants';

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
  const [isNearView, setIsNearView] = useState(false);
  const isInViewRef = useRef(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasMediaError, setHasMediaError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [liveDuration, setLiveDuration] = useState(template.duration || '');

  const triggerCardAction = (actionFn) => {
    if (isOpening) return;
    setIsOpening(true);
    requestAnimationFrame(() => {
      actionFn?.();
      setTimeout(() => setIsOpening(false), 320);
    });
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        isInViewRef.current = entry.isIntersecting;
        setIsNearView(entry.isIntersecting);
        if (entry.isIntersecting) {
          setHasEnteredView(true);
          if (!isImageTemplate && videoRef.current) {
            videoRef.current
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => {});
          }
        } else if (!isImageTemplate) {
          if (videoRef.current && !videoRef.current.paused) {
            videoRef.current.pause();
            setIsPlaying(false);
          }
        }
      },
      { rootMargin: '250px', threshold: 0.05 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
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

  const cleanVideoUrl = !isImageTemplate ? resolveUrl(template.video_url) : '';
  const cleanImageUrl = isImageTemplate
    ? resolveUrl(template.image_url || template.thumbnail_url)
    : resolveUrl(template.thumbnail_url);
  const modelMeta = isImageTemplate ? getImageModelMeta(template.default_model) : null;

  return (
    <div
      ref={containerRef}
      onClick={() =>
        triggerCardAction(() =>
          isImageTemplate ? onImageSelect?.(template) : onPreview?.(template)
        )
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
      {/* 9:16 Aspect Ratio Container */}
      <div className="relative w-full aspect-[9/16] overflow-hidden bg-[#07080A] flex flex-col justify-between">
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
            <img
              src={cleanImageUrl}
              alt={template.title}
              loading="lazy"
              decoding="async"
              onLoad={() => setIsLoaded(true)}
              onError={() => {
                setIsLoaded(true);
                setHasMediaError(true);
              }}
              className={cn(
                'absolute inset-0 w-full h-full object-contain transition-all duration-300 group-hover:scale-[1.02]',
                isLoaded ? 'opacity-100' : 'opacity-0'
              )}
            />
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

            {(isNearView || (hasEnteredView && !cleanImageUrl)) && cleanVideoUrl && !hasMediaError && (
              <video
                ref={videoRef}
                src={cleanVideoUrl}
                poster={cleanImageUrl || undefined}
                loop
                muted
                playsInline
                preload="metadata"
                onLoadedData={handleCanPlay}
                onCanPlay={handleCanPlay}
                onError={() => {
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
                  'absolute inset-0 w-full h-full object-cover transition-opacity duration-500 group-hover:scale-105',
                  isLoaded ? 'opacity-100' : 'opacity-0'
                )}
              />
            )}
          </>
        )}

        {/* Ambient Overlay Vignette */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/40 pointer-events-none z-10" />

        {/* Instant Mobile Tap Opening Overlay */}
        {isOpening && (
          <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px] flex flex-col items-center justify-center z-20 pointer-events-none">
            <div className="w-8 h-8 rounded-full border-2 border-[#D5FF40]/35 border-t-[#D5FF40] animate-spin" />
            <span className="text-[9px] font-mono font-bold text-[#D5FF40] mt-2 uppercase tracking-wider">
              Opening…
            </span>
          </div>
        )}

        {/* Top Badges Row */}
        <div className="relative z-10 p-2 sm:p-2.5 flex items-center justify-between gap-1">
          {template.badge ? (
            <span className="text-[8px] sm:text-[9px] font-mono font-black uppercase px-1.5 py-0.5 rounded-md bg-[#D5FF40] text-[#0C0C0E] shadow-md truncate max-w-[58%]">
              {template.badge}
            </span>
          ) : (
            <span className="text-[8px] sm:text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded-md bg-[#0C0C0E]/75 text-[#C0C2B8] border border-[#2A2E3D] truncate max-w-[58%]">
              {template.category}
            </span>
          )}

          <div className="flex items-center gap-1 shrink-0">
            {isImageTemplate ? (
              <span className="text-[8px] sm:text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-[#0C0C0E]/75 text-[#D5FF40] border border-[#D5FF40]/30 flex items-center gap-1">
                <Sparkles size={9} />
                <span>{modelMeta?.shortLabel || 'GPT 2.5'}</span>
              </span>
            ) : (
              <span className="text-[8px] sm:text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-[#0C0C0E]/75 text-[#C0C2B8] border border-[#2A2E3D] flex items-center gap-1">
                <Zap size={9} className="text-[#D5FF40]" />
                <span>{liveDuration || template.duration || '5s'}</span>
              </span>
            )}

            {isAdmin && onDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(template, e);
                }}
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-black/75 hover:bg-red-500 text-white/70 hover:text-white border border-white/10 flex items-center justify-center transition-colors cursor-pointer"
                title="Delete Template"
              >
                <Trash2 size={10} />
              </button>
            )}
          </div>
        </div>

        {/* Center Play Button Overlay (Video only) */}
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

        {/* Bottom Details & Direct REMIX Action */}
        <div className="relative z-10 p-2 sm:p-3 space-y-1.5 bg-gradient-to-t from-black via-black/90 to-transparent">
          <div className="flex items-center justify-between gap-1">
            <div className="min-w-0 flex-1">
              <h4 className="text-[11px] sm:text-xs font-black text-white uppercase tracking-tight line-clamp-1 group-hover:text-[#D5FF40] transition-colors">
                {template.title}
              </h4>
              <p className="text-[9px] sm:text-[10px] text-[#C0C2B8] font-mono line-clamp-1">
                {isImageTemplate
                  ? 'Tap to upload photo & create'
                  : template.remix_count
                  ? `${template.remix_count.toLocaleString()} remixes`
                  : 'New template'}
              </p>
            </div>

            {/* Quick Play/Pause button on card corner (Video only) */}
            {!isImageTemplate && (
              <button
                type="button"
                onClick={togglePlay}
                className="w-6 h-6 rounded-lg bg-white/10 hover:bg-[#D5FF40] text-[#C0C2B8] hover:text-[#0C0C0E] flex items-center justify-center transition-all shrink-0 cursor-pointer"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause size={10} className="fill-current" />
                ) : (
                  <Play size={10} className="fill-current translate-x-0.2" />
                )}
              </button>
            )}
          </div>

          {/* Action Button: REMIX */}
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
            className="w-full py-1.5 sm:py-2 px-2 rounded-lg sm:rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-[10px] sm:text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 shadow-[0_0_15px_rgba(213,255,64,0.3)] active:scale-95 transition-all cursor-pointer"
            title={isImageTemplate ? 'Remix this image template' : 'Use this template in Remix Studio'}
          >
            {isImageTemplate ? (
              <>
                <Sparkles size={12} className="text-[#0C0C0E]" />
                <span>Use Template</span>
              </>
            ) : (
              <>
                <Wand2 size={12} className="fill-[#0C0C0E] text-[#0C0C0E]" />
                <span>Remix</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

