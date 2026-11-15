import React from 'react';
import { Sliders, Film } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useStudioPageState } from '../studio/hooks/useStudioPageState.jsx';
import { StudioLeftControls } from '../studio/StudioLeftControls';
import { StudioMediaGallery } from '../studio/StudioMediaGallery';
import { StudioModals } from '../studio/StudioModals';

export default function StudioPage() {
  const studio = useStudioPageState();
  const {
    fileInputRef,
    handleFileUpload,
    isUploading,
    isMobile,
    mobileTab,
    setMobileTab,
    gallery,
    isBusy
  } = studio;

  return (
    <div className="h-full w-full flex flex-col md:flex-row bg-neutral-950 text-neutral-100 overflow-hidden relative font-sans select-none">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileUpload}
        disabled={isUploading}
      />

      {/* ── MOBILE VIEW TAB SWITCHER (VISIBLE ON MOBILE ONLY) ── */}
      {isMobile && (
        <div className="flex md:hidden items-center justify-between px-3 py-2 bg-neutral-900/90 border-b border-white/[0.07] shrink-0 z-30">
          <div className="flex items-center gap-1 bg-neutral-950/80 p-1 rounded-xl border border-white/[0.07] w-full">
            <button
              type="button"
              onClick={() => setMobileTab('controls')}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
                mobileTab === 'controls'
                  ? "bg-[#c8f135] text-black shadow-sm"
                  : "text-neutral-400 hover:text-neutral-100"
              )}
            >
              <Sliders className="size-3.5" />
              <span>Studio Controls</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('gallery')}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer relative focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
                mobileTab === 'gallery'
                  ? "bg-[#c8f135] text-black shadow-sm"
                  : "text-neutral-400 hover:text-neutral-100"
              )}
            >
              <Film className="size-3.5" />
              <span>Gallery</span>
              <span className={cn(
                "text-[9px] font-mono tabular-nums px-1.5 py-0.2 rounded-full ml-1",
                mobileTab === 'gallery' ? "bg-black/25 text-black font-extrabold" : "bg-white/10 text-neutral-300"
              )}>
                {gallery.length}
              </span>
              {isBusy && (
                <span className="size-2 rounded-full bg-[#c8f135] animate-ping ml-1" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* ── LEFT COLUMN: DEDICATED STUDIO CONTROL PANEL ── */}
      <StudioLeftControls studio={studio} />

      {/* ── RIGHT COLUMN: STUDIO MEDIA GALLERY ── */}
      <StudioMediaGallery studio={studio} />

      {/* ── MODALS, LIGHTBOX, POPUPS ── */}
      <StudioModals studio={studio} />
    </div>
  );
}
