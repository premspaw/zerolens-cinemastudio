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
  const {
    fileInputRef,
    handleFileUpload,
    isUploading,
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

      {/* ── LEFT COLUMN: DEDICATED STUDIO CONTROL PANEL ── */}
      <StudioLeftControls studio={studio} />

      {/* ── RIGHT COLUMN: STUDIO MEDIA GALLERY ── */}
      <StudioMediaGallery studio={studio} />

      {/* ── MODALS, LIGHTBOX, POPUPS ── */}
      <StudioModals studio={studio} />
    </div>
  );
}
