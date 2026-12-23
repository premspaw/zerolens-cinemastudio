import React, { useState, useEffect } from 'react';
import {
  Film, Play, Loader2, Image as ImageIcon, Download, Zap, Maximize2, Trash2, Video
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import BrandPlayButton from '../../common/BrandPlayButton';
import { GallerySaveButton } from '../../common/GallerySaveButton';
import { useAppStore } from '../../../store';
import { resolveUrl, resolveThumbnailUrl } from '../../../config/apiConfig';
import { markImageCached } from '../../../utils/imageCache';
import { LazyVideo } from '../LazyVideo';
import { LOADING_MESSAGES } from '../cinemaConstants';
import { CinemaSetGeneratingCard } from './CinemaSetGeneratingCard';

export function CyclingLoadingText() {
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIdx(i => (i + 1) % LOADING_MESSAGES.length);
        setVisible(true);
      }, 400);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <p
      style={{ transition: 'opacity 0.4s', opacity: visible ? 1 : 0 }}
      className="text-white/60 text-xs font-black uppercase tracking-widest text-center max-w-xs"
    >
      {LOADING_MESSAGES[idx]}
    </p>
  );
}

export const GalleryItemCard = React.memo(function GalleryItemCard({
  item,
  fillCell = false,
  activeTab,
  pollMsg,
  isUpscaling,
  onOpenLightbox,
  onDeleteItem,
  onUpscale,
  onSetFirstFrame,
  onSetLastFrame,
  onExtendVideo,
  onDownload
}) {
  const rawAspect = (item.aspect || item.aspectRatio || '16:9').trim();
  const isWideAspect = rawAspect !== '9:16' && rawAspect !== '1:1';
  const cardAspectClass = fillCell
    ? 'h-full w-full'
    : rawAspect === '9:16'
    ? 'aspect-[9/16]'
    : rawAspect === '1:1'
    ? 'aspect-square'
    : rawAspect === '4:3'
    ? 'aspect-[4/3]'
    : rawAspect === '21:9'
    ? 'aspect-[21/9]'
    : 'aspect-video';

  if (item.isLoader || item.loading || item.status === 'generating') {
    const isUpscaleLoader = item.engine === '1080p HD Upscaler' || item.prompt?.includes('1080p HD Upscal');
    const isImageLoader = !isUpscaleLoader && (item.type === 'image' || (item.isLoader && activeTab === 'image'));
    return (
      <div
        className={cn(
          'rounded-2xl border border-[#D5FF40]/40 bg-[#07090F] overflow-hidden shadow-[0_14px_38px_rgba(213,255,64,0.15)] relative',
          cardAspectClass
        )}
      >
        <CinemaSetGeneratingCard
          type={isImageLoader ? 'image' : 'video'}
          engineLabel={isUpscaleLoader ? '1080p HD Upscaler' : item.engine || 'Cinema Studio'}
          aspectLabel={rawAspect}
          durationSec={item.duration || 5}
          startedAt={Number(item.startedAt || item.ts) || undefined}
          promptText={item.prompt || ''}
          progressMsg={isUpscaleLoader ? 'Refining to 1080p HD…' : pollMsg || ''}
          isWide={isWideAspect}
          onCancel={
            onDeleteItem && item.id
              ? (e) => {
                  e.stopPropagation();
                  onDeleteItem(item.id, e);
                }
              : undefined
          }
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden group cursor-pointer hover:border-[#D5FF40]/30 transition-all",
        fillCell && "h-full w-full",
        item.isNew && "gallery-item-appear"
      )}
      onClick={() => onOpenLightbox(item)}
    >
      {/* Media Content */}
      <div className={cn("relative overflow-hidden bg-black", cardAspectClass)}>
        {item.type === 'image' ? (
          <>
            <img
              src={resolveThumbnailUrl(item.url, { width: 480, quality: 76 })}
              alt={item.prompt}
              loading="lazy"
              decoding="async"
              onLoad={(e) => markImageCached(e.currentTarget.currentSrc || e.currentTarget.src)}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            {isUpscaling && (
              <div className="absolute inset-0 bg-black/75 backdrop-blur-sm z-30 flex flex-col items-center justify-center space-y-2">
                <Loader2 size={16} className="text-fuchsia-400 animate-spin" />
                <span className="text-[7px] font-black uppercase tracking-[0.2em] text-fuchsia-400">Refining 2K...</span>
              </div>
            )}
          </>
        ) : (
          <LazyVideo src={item.url} aspect={item.aspect} />
        )}
        {/* Play or view overlay */}
        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          {item.type === 'image' ? (
            <div className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/20">
              <Maximize2 size={16} className="text-white" />
            </div>
          ) : (
            <BrandPlayButton size="sm" as="span" />
          )}
        </div>
        {/* Top Left Badges Group */}
        <div className="absolute top-2 left-2 flex items-center gap-1.5 z-20 pointer-events-none">
          {(item.resolution === '1080p' || item.quality?.includes('1080p') || item.prompt?.includes('1080p') || item.engine?.includes('1080p')) && (
            <div className="px-1.5 py-0.5 rounded-md text-[7.5px] font-black tracking-wider uppercase bg-fuchsia-500/90 text-white border border-fuchsia-400 shadow-[0_0_10px_rgba(217,70,239,0.5)] flex items-center gap-1 backdrop-blur-md">
              <Zap size={8} className="fill-white text-white" /> 1080p HD
            </div>
          )}
        </div>
        {/* Top Right Controls Group */}
        <div className="absolute top-2 right-2 flex items-center gap-1.5 z-20">
          <div className="px-1.5 py-0.5 rounded-md text-[7px] font-mono bg-black/70 backdrop-blur-md border border-white/10 text-white/50">
            {item.aspect}
          </div>
          <button
            onClick={(e) => onDeleteItem(item.id, e)}
            className="w-5 h-5 rounded-md bg-red-500/80 hover:bg-red-600 border border-red-500/20 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-all duration-200 hover:scale-105 active:scale-95 shadow-md"
            title="Delete generation"
          >
            <Trash2 size={8} className="text-white" />
          </button>
        </div>
      </div>

      {/* Meta */}
      <div className="p-3 space-y-2">
        <p className="text-[11px] text-white/60 leading-snug line-clamp-1 font-medium" title={item.prompt}>
          {item.prompt}
        </p>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            {(() => {
              const d = item.ts ? new Date(item.ts) : null;
              const label = d && !Number.isNaN(d.getTime())
                ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : '';
              return label ? (
                <span className="text-[10px] font-mono text-gray-500">{label}</span>
              ) : null;
            })()}
            {item.type === 'image' && onSetFirstFrame && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onSetFirstFrame(item.url);
                }}
                className="flex items-center gap-1 px-2 py-1 rounded-md bg-fuchsia-500/15 border border-fuchsia-500/25 text-[10px] font-bold uppercase tracking-wider text-fuchsia-400 hover:bg-fuchsia-500/25 transition-all active:scale-95 shrink-0 touch-manipulation"
                title="Set as Style Reference guided image"
              >
                <ImageIcon size={11} className="text-fuchsia-400" /> Ref
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {item.type === 'image' && (() => {
              const isAlreadyUpscaled = Boolean(
                item.resolution === '2K' ||
                item.resolution === '4K' ||
                item.quality === '2K QHD' ||
                item.quality === '4K UHD' ||
                item.engine === 'HD Upscaler' ||
                item.isUpscaled === true ||
                item.prompt?.includes('(2K Upscaled)') ||
                item.prompt?.includes('(Upscaled)')
              );

              return (
                <>
                  {!isAlreadyUpscaled ? (
                    <button
                      onClick={(e) => onUpscale(item, e)}
                      disabled={isUpscaling}
                      className={cn(
                        "flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-colors touch-manipulation",
                        isUpscaling
                          ? "text-fuchsia-400 animate-pulse"
                          : "text-gray-400 hover:text-fuchsia-400 bg-white/[0.04]"
                      )}
                      title="Upscale image to 2K (2 Credits)"
                    >
                      {isUpscaling ? (
                        <>
                          <Loader2 size={10} className="animate-spin text-fuchsia-400" />
                          <span>2K...</span>
                        </>
                      ) : (
                        <>
                          <Zap size={10} className="text-current" />
                          <span>2K</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400/90" title="2K QHD Master">
                      ✨ 2K
                    </span>
                  )}
                  {onSetFirstFrame && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetFirstFrame(item.url);
                      }}
                      className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.04] text-[10px] font-bold uppercase tracking-wider text-gray-400 hover:text-[#c8f135] transition-colors touch-manipulation"
                      title="Set as First Frame (FF) of video"
                    >
                      <Video size={10} className="text-current" /> FF
                    </button>
                  )}
                  {onSetLastFrame && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetLastFrame(item.url);
                      }}
                      className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.04] text-[10px] font-bold uppercase tracking-wider text-gray-400 hover:text-fuchsia-400 transition-colors touch-manipulation"
                      title="Set as Last Frame (LF) of video"
                    >
                      <Video size={10} className="text-current" /> LF
                    </button>
                  )}
                </>
              );
            })()}
            {item.type === 'video' && (() => {
              const isAlreadyUpscaled = Boolean(
                item.resolution === '1080p' ||
                item.resolution === '2K' ||
                item.resolution === '4K' ||
                item.quality === '1080p Full HD' ||
                item.quality === '2K QHD' ||
                item.quality === '4K UHD' ||
                item.engine === '1080p HD Upscaler' ||
                item.engine === 'HD Upscaler' ||
                item.isUpscaled === true ||
                item.prompt?.includes('[1080p HD') ||
                item.prompt?.includes('(1080p HD')
              );

              return (
                <>
                  {!isAlreadyUpscaled ? (
                    <button
                      onClick={(e) => onUpscale(item, e)}
                      disabled={isUpscaling}
                      className={cn(
                        "flex items-center gap-1 px-2 py-1 rounded-md bg-fuchsia-500/10 border border-fuchsia-500/30 text-[10px] font-bold uppercase tracking-wider transition-all active:scale-95 shrink-0 cursor-pointer touch-manipulation",
                        isUpscaling
                          ? "text-fuchsia-400 animate-pulse bg-fuchsia-500/20"
                          : "text-fuchsia-400 hover:bg-fuchsia-500/25 hover:border-fuchsia-500/50"
                      )}
                      title={`Upscale video to 1080p HD (${Math.max(1, Math.round(Number(item.duration) || 5)) * 5} Coins)`}
                    >
                      {isUpscaling ? (
                        <>
                          <Loader2 size={10} className="animate-spin text-fuchsia-400" />
                          <span>1080p...</span>
                        </>
                      ) : (
                        <>
                          <Zap size={10} className="text-fuchsia-400" />
                          <span>1080p</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="flex items-center gap-0.5 px-2 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider text-emerald-400 shrink-0 select-none" title="1080p Full HD Master">
                      ✨ 1080p
                    </span>
                  )}
                  {onExtendVideo && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onExtendVideo(item);
                      }}
                      className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#c8f135]/10 border border-[#c8f135]/30 text-[10px] font-bold uppercase tracking-wider text-[#c8f135] hover:bg-[#c8f135]/25 hover:border-[#c8f135]/50 transition-all active:scale-95 shrink-0 touch-manipulation"
                      title="Extend video length with Omni 1.2 Flash (+4s / +8s)"
                    >
                      <Zap size={10} className="fill-current text-[#c8f135]" /> Extend
                    </button>
                  )}
                </>
              );
            })()}
          </div>
        </div>
        {onDownload && item.url && (
          <GallerySaveButton
            url={resolveUrl(item.url)}
            filename={`cinema_${item.id || Date.now()}.${item.type === 'image' ? 'png' : 'mp4'}`}
            kind={item.type === 'image' ? 'image' : 'video'}
            title={item.type === 'image' ? 'ZeroLens Image' : 'ZeroLens Video'}
            idleLabel="Save to Gallery"
            ariaLabel={item.type === 'image' ? 'Save image to gallery' : 'Save video to gallery'}
            onNotify={(msg, tone) => useAppStore.getState().showToast?.(msg, tone || 'info')}
            className="w-full min-h-[38px] sm:min-h-[34px] px-3 py-2 sm:py-1.5 rounded-xl bg-[#D5FF40] hover:brightness-105 text-[#0A0B0E] text-[12px] font-bold tracking-tight"
          />
        )}
      </div>
    </div>
  );
});

