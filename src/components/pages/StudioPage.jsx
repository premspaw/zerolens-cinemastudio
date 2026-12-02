import React from 'react';
import { Sliders, Film, Zap } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { useStudioPageState } from '../studio/hooks/useStudioPageState.jsx';
import { StudioLeftControls } from '../studio/StudioLeftControls';
import { StudioMediaGallery } from '../studio/StudioMediaGallery';
import { StudioModals } from '../studio/StudioModals';

export default function StudioPage({ isPageVisible = true }) {
  const studio = useStudioPageState();
  const {
    fileInputRef,
    handleFileUpload,
    isUploading,
    isMobile,
    mobileTab,
    isBusy,
    activeJobsCount,
  } = studio;

  React.useEffect(() => {
    const busy = Boolean(isBusy || (Number(activeJobsCount) || 0) > 0);
    useAppStore.setState({ isStudioBusyGenerating: busy });
    return () => {
      useAppStore.setState({ isStudioBusyGenerating: false });
    };
  }, [isBusy, activeJobsCount]);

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

      {/* ── LEFT COLUMN: DEDICATED STUDIO CONTROL PANEL ── */}
      <StudioLeftControls studio={studio} />

      {/* ── RIGHT COLUMN: STUDIO MEDIA GALLERY (unmounted when hidden on mobile or tab inactive to keep mobile RAM lean) ── */}
      {isPageVisible && (!isMobile || mobileTab === 'gallery') && (
        <StudioMediaGallery studio={studio} />
      )}

      {/* ── MODALS, LIGHTBOX, POPUPS ── */}
      <StudioModals studio={studio} />
    </div>
  );
}
