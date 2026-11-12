import React, { useState, useEffect } from 'react';
import {
  Film, Play, Loader2, Image as ImageIcon, Download, Zap, Maximize2, Trash2, Video
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import { LazyVideo } from '../LazyVideo';
import { LOADING_MESSAGES } from '../cinemaConstants';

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
  if (item.isLoader || item.loading || item.status === 'generating') {
    const isUpscaleLoader = item.engine === '1080p HD Upscaler' || item.prompt?.includes('1080p HD Upscal');
    const isImageLoader = !isUpscaleLoader && (item.type === 'image' || (item.isLoader && activeTab === 'image'));
    return (
      <div className="rounded-2xl border border-fuchsia-500/25 bg-black/70 backdrop-blur-lg overflow-hidden shadow-[0_0_25px_rgba(217,70,239,0.15)] relative">
        <div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-fuchsia-500/10 to-transparent pointer-events-none"
          style={{ animation: 'shimmer 1.8s infinite', transform: 'translateX(-100%)' }}
        />
        <div className={cn(
          "flex flex-col items-center justify-center p-6 space-y-4 relative z-10",
          item.aspect === '9:16' ? 'aspect-[9/16]' : item.aspect === '1:1' ? 'aspect-square' : 'aspect-video'
        )}>
          <div className="relative w-14 h-14">
            <div className="absolute inset-0 rounded-full border-2 border-fuchsia-500/20 animate-ping" />
            <div className="absolute inset-0 rounded-full border-2 border-t-fuchsia-400 border-r-transparent border-b-transparent border-l-transparent animate-spin" />
            {isUpscaleLoader ? (
              <Zap className="absolute inset-0 m-auto w-5 h-5 text-fuchsia-400 fill-fuchsia-400" />
            ) : isImageLoader ? (
              <ImageIcon className="absolute inset-0 m-auto w-5 h-5 text-fuchsia-400" />
            ) : (
              <Film className="absolute inset-0 m-auto w-5 h-5 text-fuchsia-400" />
            )}
          </div>
          <div className="text-center space-y-1.5 max-w-[200px]">
            <span className="text-[8px] font-black uppercase text-fuchsia-400 tracking-[0.2em] block">
              {isUpscaleLoader ? '✨ 1080p HD Upscaler' : item.loading ? (item.type === 'image' ? 'Developing canvas' : 'Compiling frames') : (pollMsg || (activeTab === 'image' ? 'Developing canvas' : 'Compiling frames'))}
            </span>
            {isUpscaleLoader ? (
              <p className="text-white/80 text-[10px] font-black uppercase tracking-wider text-center animate-pulse">
                Refining to 1080p HD...
              </p>
            ) : isImageLoader ? (
              <p className="text-white/60 text-xs font-black uppercase tracking-widest text-center max-w-xs animate-pulse">
                🎨 Sketching fine details...
              </p>
            ) : (
              <CyclingLoadingText />
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden group cursor-pointer hover:border-fuchsia-500/20 transition-all",
        item.isNew && "gallery-item-appear"
      )}
      onClick={() => onOpenLightbox(item)}
    >
      {/* Media Content */}
      <div className={cn(
        "relative overflow-hidden bg-black",
        item.aspect === '9:16' ? 'aspect-[9/16]' : item.aspect === '1:1' ? 'aspect-square' : 'aspect-video'
      )}>
        {item.type === 'image' ? (
          <>
            <img
              src={resolveUrl(item.url)}
              alt={item.prompt}
              loading="lazy"
              decoding="async"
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
          <div className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/20">
            {item.type === 'image' ? (
              <Maximize2 size={16} className="text-white" />
            ) : (
              <Play size={16} className="text-white ml-0.5" fill="white" />
            )}
          </div>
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
      <div className="p-3 space-y-1.5">
        <p className="text-[9px] text-white/50 leading-relaxed line-clamp-1 font-medium" title={item.prompt}>
          {item.prompt}
        </p>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[7px] font-mono text-gray-600">
              {new Date(item.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            {item.type === 'image' && onSetFirstFrame && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onSetFirstFrame(item.url);
                }}
                className="flex items-center gap-0.5 px-1 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/25 text-[8px] font-black uppercase tracking-wider text-fuchsia-400 hover:bg-fuchsia-500/25 transition-all active:scale-95 shrink-0"
                title="Set as Style Reference guided image"
              >
                <ImageIcon size={8} className="text-fuchsia-400" /> Ref
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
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
                        "flex items-center gap-0.5 text-[7px] font-black uppercase tracking-wider transition-colors",
                        isUpscaling
                          ? "text-fuchsia-400 animate-pulse"
                          : "text-gray-500 hover:text-fuchsia-400"
                      )}
                      title="Upscale image to 2K (2 Credits)"
                    >
                      {isUpscaling ? (
                        <>
                          <Loader2 size={7} className="animate-spin text-fuchsia-400" />
                          <span>2K...</span>
                        </>
                      ) : (
                        <>
                          <Zap size={7} className="text-current" />
                          <span>2K</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="flex items-center gap-0.5 text-[7px] font-black uppercase tracking-wider text-emerald-400/90" title="2K QHD Master">
                      ✨ 2K
                    </span>
                  )}
                  {onSetFirstFrame && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetFirstFrame(item.url);
                      }}
                      className="flex items-center gap-0.5 text-[7px] font-black uppercase tracking-wider text-gray-500 hover:text-[#c8f135] transition-colors"
                      title="Set as First Frame (FF) of video"
                    >
                      <Video size={7} className="text-current" /> FF
                    </button>
                  )}
                  {onSetLastFrame && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetLastFrame(item.url);
                      }}
                      className="flex items-center gap-0.5 text-[7px] font-black uppercase tracking-wider text-gray-500 hover:text-fuchsia-400 transition-colors"
                      title="Set as Last Frame (LF) of video"
                    >
                      <Video size={7} className="text-current" /> LF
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
                        "flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-fuchsia-500/10 border border-fuchsia-500/30 text-[7px] font-black uppercase tracking-wider transition-all active:scale-95 shrink-0 cursor-pointer",
                        isUpscaling
                          ? "text-fuchsia-400 animate-pulse bg-fuchsia-500/20"
                          : "text-fuchsia-400 hover:bg-fuchsia-500/25 hover:border-fuchsia-500/50"
                      )}
                      title={`Upscale video to 1080p HD (${Math.max(1, Math.round(Number(item.duration) || 5)) * 5} Shorts)`}
                    >
                      {isUpscaling ? (
                        <>
                          <Loader2 size={7} className="animate-spin text-fuchsia-400" />
                          <span>1080p...</span>
                        </>
                      ) : (
                        <>
                          <Zap size={7} className="text-fuchsia-400" />
                          <span>1080p</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-[7px] font-black uppercase tracking-wider text-emerald-400 shrink-0 select-none" title="1080p Full HD Master">
                      ✨ 1080p
                    </span>
                  )}
                  {onExtendVideo && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onExtendVideo(item);
                      }}
                      className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#c8f135]/10 border border-[#c8f135]/30 text-[7px] font-black uppercase tracking-wider text-[#c8f135] hover:bg-[#c8f135]/25 hover:border-[#c8f135]/50 transition-all active:scale-95 shrink-0"
                      title="Extend video length with Omni 1.1 Flash (+4s / +8s)"
                    >
                      <Zap size={7} className="fill-current text-[#c8f135]" /> Extend
                    </button>
                  )}
                </>
              );
            })()}
            {onDownload && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDownload(item.url, item.type, item.id);
                }}
                className="flex items-center gap-1 text-[7px] font-black uppercase tracking-widest text-gray-600 hover:text-[#c8f135] transition-colors"
              >
                <Download size={8} /> Save
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

