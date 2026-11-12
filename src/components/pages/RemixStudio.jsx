import React from 'react';
import { useRemixStudio } from '../remix/hooks/useRemixStudio';
import { RemixHeader } from '../remix/components/RemixHeader';
import { RemixControlsSidebar } from '../remix/components/RemixControlsSidebar';
import { RemixViewportGallery } from '../remix/components/RemixViewportGallery';
import { RemixModals } from '../remix/components/RemixModals';

export default function RemixStudio({ initialMode = 'motion-transfer' }) {
  const studio = useRemixStudio({ initialMode });

  return (
    <div className="flex-1 h-full w-full bg-[#0C0C0E] text-white flex flex-col overflow-hidden relative font-sans">
      {/* Top Header Bar & Mobile View Tab Switcher */}
      <RemixHeader studio={studio} />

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
