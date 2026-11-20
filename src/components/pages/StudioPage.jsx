import React from 'react';
import { Sliders, Film, Zap } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { useStudioPageState } from '../studio/hooks/useStudioPageState.jsx';
import { StudioLeftControls } from '../studio/StudioLeftControls';
import { StudioMediaGallery } from '../studio/StudioMediaGallery';
import { StudioModals } from '../studio/StudioModals';

export default function StudioPage() {
  const studio = useStudioPageState();
  const isMobileKeyboardOpen = useAppStore(state => state.isMobileKeyboardOpen);
  const {
    fileInputRef,
    handleFileUpload,
    isUploading,
    isMobile,
    mobileTab,
    setMobileTab,
    gallery,
    isBusy,
    userCredits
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

      {/* Mobile View Switcher + Credits Pill (hidden while mobile keyboard is active so prompt has full room) */}
      {isMobile && !isMobileKeyboardOpen && (
        <div className="flex md:hidden items-center gap-2 px-3 py-2 bg-neutral-950/95 border-b border-white/[0.08] shrink-0 z-30">
          <div className="flex items-center gap-1 bg-neutral-900/90 p-1 rounded-xl border border-white/[0.08] flex-1">
            <button
              type="button"
              onClick={() => setMobileTab('controls')}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
                mobileTab === 'controls'
                  ? "bg-[#c8f135] text-black shadow-sm"
                  : "text-neutral-400 hover:text-neutral-100"
              )}
            >
              <Sliders className="size-3.5" />
              <span>Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('gallery')}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer relative focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
                mobileTab === 'gallery'
                  ? "bg-[#c8f135] text-black shadow-sm"
                  : "text-neutral-400 hover:text-neutral-100"
              )}
            >
              <Film className="size-3.5" />
              <span>Gallery</span>
              {gallery.length > 0 && (
                <span className={cn(
                  "text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-full",
                  mobileTab === 'gallery' ? "bg-black/20 text-black font-bold" : "bg-white/[0.08] text-neutral-300"
                )}>
                  {gallery.length}
                </span>
              )}
              {isBusy && (
                <span className="size-1.5 rounded-full bg-[#c8f135] animate-ping" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-neutral-900 border border-white/[0.08] text-[#c8f135] text-[11px] font-mono font-semibold tabular-nums shrink-0">
            <Zap className="size-3 fill-[#c8f135] text-[#c8f135]" />
            <span>{userCredits}</span>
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
