import React from 'react';
import { Loader2, Play, Pause } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import BrandPlayButton from '../../../common/BrandPlayButton';
import { ProgressiveImage } from '../../../common/ProgressiveImage';
import { resolveUrl, resolveThumbnailUrl } from '../../../../config/apiConfig';

export function LightboxMediaViewer({
  lightboxItem,
  upscalingItems,
  mediaState
}) {
  const {
    gridContainerRef,
    gridImgRef,
    videoElRef,
    isImageLoading,
    setIsImageLoading,
    updateOverlay,
    isGridActive,
    overlayStyle,
    handleCellClick,
    togglePlayPause,
    isPlaying,
    showPlayPauseIndicator,
    isVideoBuffering,
    isExtractingFrame
  } = mediaState;

  return (
    <div className="flex-1 bg-[#07080C] bg-[radial-gradient(circle_at_center,rgba(200,241,53,0.055),transparent_65%)] flex items-center justify-center overflow-hidden relative min-h-[220px] sm:min-h-[340px] md:min-h-[540px]">
      {lightboxItem.type === 'image' ? (
        <div ref={gridContainerRef} className="relative w-full h-full flex items-center justify-center p-4">
          <ProgressiveImage
            previewSrc={resolveThumbnailUrl(lightboxItem.url, { width: 480, quality: 76 })}
            fullSrc={resolveUrl(lightboxItem.url)}
            alt={lightboxItem.prompt}
            imgRef={gridImgRef}
            onPreviewLoad={() => {
              setIsImageLoading(false);
              updateOverlay();
            }}
            onFullLoad={() => {
              setIsImageLoading(false);
              updateOverlay();
            }}
            onError={() => setIsImageLoading(false)}
            className="w-full h-full"
            imgClassName={cn(
              "max-h-[82vh] object-contain shadow-2xl rounded-2xl bg-black/40",
              lightboxItem.aspect === '9:16' ? 'aspect-[9/16]' : lightboxItem.aspect === '1:1' ? 'aspect-square' : 'aspect-video w-full'
            )}
          />
          {isImageLoading && !upscalingItems[lightboxItem.id] && (
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm z-20 flex flex-col items-center justify-center space-y-2 pointer-events-none">
              <Loader2 size={32} className="text-[#D5FF40] animate-spin" />
              <span className="text-[10px] font-black uppercase tracking-widest text-[#C0C2B8] animate-pulse">Loading High-Res Master...</span>
            </div>
          )}
          {isGridActive && overlayStyle.width && (
            <div style={overlayStyle} className="z-10 rounded-2xl overflow-hidden shadow-[0_0_50px_rgba(213,255,64,0.15)]">
              <div className="w-full h-full grid grid-cols-3 grid-rows-3" style={{ pointerEvents: 'auto' }}>
                {[...Array(9)].map((_, i) => (
                  <div
                    key={i}
                    onClick={() => handleCellClick(Math.floor(i / 3), i % 3)}
                    className="cursor-pointer border border-white/5 transition-all flex items-center justify-center group/cell hover:bg-[#D5FF40]/15 active:bg-[#D5FF40]/30"
                  >
                    <span className="text-[8px] font-black text-[#D5FF40]/60 md:text-white/0 md:group-hover/cell:text-[#D5FF40]/90 uppercase tracking-widest px-1.5 py-0.5 rounded bg-black/60 md:bg-transparent group-hover/cell:scale-110 transition-transform">
                      {i + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {upscalingItems[lightboxItem.id] && (
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md z-30 flex flex-col items-center justify-center space-y-4 animate-fade-in">
              <Loader2 size={32} className="text-[#D5FF40] animate-spin" />
              <span className="text-sm font-black uppercase tracking-[0.3em] text-[#D5FF40] animate-pulse">Upscaling to 2K...</span>
              <span className="text-[10px] text-[#C0C2B8] font-medium">Re-sketching fine photographic details & micro-textures</span>
            </div>
          )}
        </div>
      ) : (
        <div 
          className="relative w-full h-full flex items-center justify-center p-4 cursor-pointer select-none"
          onClick={(e) => {
            if (e.target.closest('button') || e.target.closest('a')) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const clickYFromBottom = rect.bottom - e.clientY;
            if (clickYFromBottom > 50) {
              togglePlayPause();
            }
          }}
        >
          {/* Prominent Play / Pause quick toggle button */}
          <button data-zl-action="play"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePlayPause();
            }}
            className="absolute top-4 left-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/70 hover:bg-black/90 backdrop-blur-md border border-white/10 hover:border-[#D5FF40]/50 text-white hover:text-[#D5FF40] text-xs font-semibold shadow-xl transition-all duration-200 group"
            title={isPlaying ? "Pause video (Space)" : "Play video (Space)"}
          >
            {isPlaying ? (
              <Pause size={14} className="fill-current text-[#D5FF40]" />
            ) : (
              <Play size={14} className="fill-current text-[#D5FF40]" />
            )}
            <span className="font-bold tracking-wide">{isPlaying ? 'Pause' : 'Play'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/70 font-mono tracking-wider group-hover:text-white border border-white/5">
              Space
            </span>
          </button>

          <video
            key={lightboxItem.id || lightboxItem.url}
            ref={videoElRef}
            src={resolveUrl(lightboxItem.url)}
            controls
            autoPlay
            loop
            playsInline
            preload="auto"
            className={cn(
              "max-h-[82vh] object-contain shadow-2xl rounded-2xl",
              lightboxItem.aspect === '9:16' ? 'aspect-[9/16] h-full' : lightboxItem.aspect === '1:1' ? 'aspect-square h-full' : 'aspect-video w-full'
            )}
          />

          {/* Center Play/Pause Animated Indicator */}
          {showPlayPauseIndicator && (
            <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center animate-in fade-in zoom-in-75 duration-200">
              <BrandPlayButton
                size="lg"
                as="span"
                isPlaying={showPlayPauseIndicator === 'pause'}
              />
            </div>
          )}

          {isVideoBuffering && !isExtractingFrame && (
            <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px] z-20 flex flex-col items-center justify-center space-y-2 pointer-events-none transition-opacity duration-200">
              <div className="w-12 h-12 rounded-full bg-black/70 backdrop-blur-md border border-[#D5FF40]/30 flex items-center justify-center shadow-lg">
                <Loader2 size={24} className="text-[#D5FF40] animate-spin" />
              </div>
              <span className="text-[9px] font-black uppercase tracking-widest text-[#D5FF40] animate-pulse bg-black/70 px-2 py-0.5 rounded-full border border-[#D5FF40]/20">Buffering...</span>
            </div>
          )}
          {isExtractingFrame && (
            <div className="absolute inset-0 bg-black/75 backdrop-blur-sm z-30 flex flex-col items-center justify-center space-y-2">
              <Loader2 size={28} className="text-[#D5FF40] animate-spin" />
              <span className="text-xs font-black uppercase tracking-wider text-[#D5FF40]">Capturing Frame Screenshot...</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
