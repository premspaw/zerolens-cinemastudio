import React from 'react';
import { Film, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { GalleryItemCard } from './GalleryItemCard';
import { SUGGESTIONS } from '../cinemaConstants';

export function CinematicGallery({
  galleryContainerRef,
  showSidePanel,
  filteredGallery = [],
  displayGalleryItems = [],
  isBusy,
  activeTab,
  pollMsg,
  upscalingItems = {},
  errorMsg,
  onClearError,
  onSelectSuggestion,
  onOpenLightbox,
  onDeleteItem,
  onUpscale,
  onSetFirstFrame,
  onSetLastFrame,
  onExtendVideo,
  onDownload
}) {
  return (
    <>
      {/* ERROR BANNER */}
      {errorMsg && (
        <div className="absolute top-0 left-0 right-0 z-40 px-6 py-2 bg-red-950/80 backdrop-blur-xl border-b border-red-500/20 text-red-400 text-[10px] font-black uppercase tracking-wider text-center flex items-center justify-center gap-2">
          <span>⚠ {errorMsg}</span>
          <button onClick={onClearError} className="p-0.5 rounded-full hover:bg-red-500/25">
            <X size={10} />
          </button>
        </div>
      )}

      {/* GALLERY BACKGROUND */}
      <div
        ref={galleryContainerRef}
        className={cn(
          "absolute inset-0 overflow-y-auto custom-scrollbar pb-52 transition-all duration-300 ease-in-out",
          showSidePanel ? "p-4 lg:pl-[390px]" : "p-4"
        )}
      >
        {filteredGallery.length === 0 && !isBusy ? (
          /* EMPTY STATE */
          <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-4 space-y-6 w-full col-span-full py-12">
            <div className="relative">
              <div className="absolute inset-0 bg-fuchsia-500/20 rounded-full blur-2xl animate-pulse" />
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-violet-600 flex items-center justify-center shadow-xl border border-white/10 relative z-10">
                <Film className="w-8 h-8 text-white" />
              </div>
            </div>
            <div className="space-y-2 max-w-sm relative z-10">
              <h3 className="text-sm font-black uppercase tracking-[0.2em] text-white">Your Studio Canvas is Ready</h3>
              <p className="text-white/40 text-xs leading-relaxed">
                Type a prompt below to start compiling premium AI-generated cinematic clips, or upload reference images to guide the character style.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 relative z-10 max-w-lg">
              {SUGGESTIONS.slice(0, 3).map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => onSelectSuggestion(s.prompt)}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.02] border border-white/5 hover:border-fuchsia-500/30 hover:bg-fuchsia-500/5 text-[9px] font-medium text-white/50 hover:text-white transition-all text-left max-w-[200px] truncate"
                  title={s.prompt}
                >
                  💡 {s.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-1.5 sm:gap-2 items-start">
            {displayGalleryItems.map((item) => (
              <GalleryItemCard
                key={item.id}
                item={item}
                activeTab={activeTab}
                pollMsg={pollMsg}
                isUpscaling={!!upscalingItems[item.id]}
                onOpenLightbox={onOpenLightbox}
                onDeleteItem={onDeleteItem}
                onUpscale={onUpscale}
                onSetFirstFrame={onSetFirstFrame}
                onSetLastFrame={onSetLastFrame}
                onExtendVideo={onExtendVideo}
                onDownload={onDownload}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

