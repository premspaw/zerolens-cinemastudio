import React from 'react';
import { Coins } from '@phosphor-icons/react';
import { useRemixStudio } from '../remix/hooks/useRemixStudio';
import { RemixControlsSidebar } from '../remix/components/RemixControlsSidebar';
import { RemixViewportGallery } from '../remix/components/RemixViewportGallery';
import { RemixModals } from '../remix/components/RemixModals';

export default function RemixStudio({ initialMode = 'motion-transfer' }) {
  const studio = useRemixStudio({ initialMode });

  return (
    <div className="flex-1 h-full w-full bg-[#0C0C0E] text-white flex flex-col overflow-hidden relative font-sans">
      {/* Floating Top-Right Credits Pill (Desktop) */}
      <div
        className="hidden lg:flex absolute top-3 right-4 z-30 items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#090B10]/85 backdrop-blur-xl border border-white/[0.1] shadow-[0_8px_24px_rgba(0,0,0,0.55)] text-xs text-zinc-300 tabular-nums"
        title="Total Shorts Credits"
      >
        <Coins size={14} className="text-[#D4FF00] shrink-0" />
        <span className="font-bold text-white">{studio.shorts ?? 0}</span>
        <span className="text-[11px] text-zinc-400">Shorts</span>
      </div>

      {/* Main Studio Body: Left Controls Sidebar & Right Viewport Gallery */}
      <div className="flex-1 flex min-h-0 overflow-hidden z-10">
        <RemixControlsSidebar studio={studio} />
        <RemixViewportGallery studio={studio} />
      </div>

      {/* Asset Library Picker & Character Sheet Lightbox Modals */}
      <RemixModals studio={studio} />
    </div>
  );
}
