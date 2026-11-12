import fs from 'fs';

const raw = fs.readFileSync('src/components/pages/StudioPage.jsx', 'utf8');
const lines = raw.split('\n');

// 1. studioHelpers.js (Lines 22 to 127)
const helperLines = lines.slice(21, 127);
const helperContent = `/* ─── URL NORMALIZATION & DEDUPLICATION HELPERS ─────────────────── */
${helperLines.join('\n')}

export { getNormalizedPath, deduplicateGallery, extractItemTimestamp, formatRelativeTime };
`;
fs.writeFileSync('src/components/studio/studioHelpers.js', helperContent);
console.log('Created src/components/studio/studioHelpers.js');

// 2. StudioGalleryCard.jsx (Lines 128 to 530)
const cardLines = lines.slice(127, 530);
const cardContent = `import React, { useState, useRef } from 'react';
import {
  Film, Sparkles, Image as ImageIcon, Video, Play, Download, Trash2, Eye,
  Maximize2, Wand2, Shield, AlertCircle, Camera, Check, RefreshCw, Loader2, Zap, Copy, CheckCheck
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl } from '../../config/apiConfig';
import { LazyVideo } from '../cinemaStudio/LazyVideo';

${cardLines.join('\n')}

export { StudioGalleryCard };
export default StudioGalleryCard;
`;
fs.writeFileSync('src/components/studio/StudioGalleryCard.jsx', cardContent);
console.log('Created src/components/studio/StudioGalleryCard.jsx');

// 3. useStudioPageState.js (Lines 531 to 3104)
const hookLines = lines.slice(530, 3104);

const returnedProperties = [
  'fileInputRef', 'refUploadInputRef', 'handleFileUpload',
  'localExtensionSourceVideo', 'setLocalExtensionSourceVideo',
  'extensionSourceVideo', 'setExtensionSourceVideo',
  'extensionDuration', 'setExtensionDuration',
  'extensionPrompt', 'setExtensionPrompt',
  'checkAuthAndRun',
  'activeEngine', 'setActiveEngine',
  'activeTab', 'setActiveTab',
  'panelTab', 'setPanelTab',
  'promptText', 'setPromptText',
  'omniPromptText', 'setOmniPromptText',
  'duration', 'setDuration',
  'aspectRatio', 'setAspectRatio',
  'resolution', 'setResolution',
  'generateAudio', 'setGenerateAudio',
  'omniTask', 'setOmniTask',
  'firstFrameImage', 'setFirstFrameImage',
  'firstFramePreview', 'setFirstFramePreview',
  'lastFrameImage', 'setLastFrameImage',
  'lastFramePreview', 'setLastFramePreview',
  'omniFirstFrameImage', 'setOmniFirstFrameImage',
  'omniFirstFramePreview', 'setOmniFirstFramePreview',
  'omniLastFrameImage', 'setOmniLastFrameImage',
  'omniLastFramePreview', 'setOmniLastFramePreview',
  'omniRefImages', 'setOmniRefImages',
  'omniRefPreviews', 'setOmniRefPreviews',
  'omniMultiImages', 'setOmniMultiImages',
  'omniMultiVideos', 'setOmniMultiVideos',
  'omniRefVideoPreview', 'setOmniRefVideoPreview',
  'omniRefVideoDuration', 'setOmniRefVideoDuration',
  'motionSubjectImage', 'setMotionSubjectImage',
  'motionSubjectPreview', 'setMotionSubjectPreview',
  'motionRefVideo', 'setMotionRefVideo',
  'motionRefVideoPreview', 'setMotionRefVideoPreview',
  'motionRefVideoDuration', 'setMotionRefVideoDuration',
  'motionMode', 'setMotionMode',
  'characterOrientation', 'setCharacterOrientation',
  'backgroundSource', 'setBackgroundSource',
  'uploadTarget', 'setUploadTarget',
  'isUploading', 'setIsUploading',
  'showRefBoard', 'setShowRefBoard',
  'stagedRefBoard', 'setStagedRefBoard',
  'showLibPicker', 'setShowLibPicker',
  'libPickerTarget', 'setLibPickerTarget',
  'activeRefUploadCategory', 'setActiveRefUploadCategory',
  'seedanceRefs', 'setSeedanceRefs',
  'showProjectDropdown', 'setShowProjectDropdown',
  'showNewProjectModal', 'setShowNewProjectModal',
  'newProjectName', 'setNewProjectName',
  'gallery', 'setGallery',
  'isGalleryLoading', 'setIsGalleryLoading',
  'fetchAssets',
  'activeJobs', 'maxConcurrent', 'isBusy',
  'isSubmitting', 'setIsSubmitting',
  'lightboxItem', 'setLightboxItem',
  'showInpaint', 'setShowInpaint',
  'showStoryboard', 'setShowStoryboard',
  'showAnglesModal', 'setShowAnglesModal',
  'angle', 'setAngle',
  'upscalingItems', 'setUpscalingItems',
  'isSidebarOpen', 'setIsSidebarOpen',
  'isMobile', 'setIsMobile',
  'windowWidth', 'setWindowWidth',
  'mobileTab', 'setMobileTab',
  'galleryFilter', 'setGalleryFilter',
  'folderFilter', 'setFolderFilter',
  'aspectFilter', 'setAspectFilter',
  'galleryLayout', 'setGalleryLayout',
  'galleryDensity', 'setGalleryDensity',
  'getAspectClass',
  'currentProjectItems',
  'galleryCounts',
  'filteredGallery',
  'displayGalleryItems',
  'masonryColumns',
  'handleClearRef',
  'requiredCredits',
  'handleExtensionGenerate',
  'handleOmniEditGenerate',
  'handleGenerate',
  'handleClearGallery',
  'handleDeleteItem',
  'handleDownload',
  'handleUseAsKeyframe',
  'handleUseAsOmniRef',
  'handleExtractScreenshotToGallery',
  'handleUseAsMultiRefImage',
  'handleUseAsMultiRefVideo',
  'handleExtendVideo',
  'handleUseAsMotionSubject',
  'handleUseAsMotionVideo',
  'handleUpscale',
  'handleGenerateAnglesGrid',
  'triggerFileInput',
  'userId', 'userProfile', 'projects', 'setProjects', 'activeProjectId', 'setActiveProjectId'
];

const hookContent = `import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useAppStore, inferStudioFolder } from '../../../store';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { SHORTS_COST } from '../../../config/shortsConfig';
import { extractVideoFrame, downloadDirect, getVideoDuration } from '../../../lib/videoUtils';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
import {
  getNormalizedPath,
  deduplicateGallery,
  extractItemTimestamp,
  formatRelativeTime
} from '../studioHelpers';

export function useStudioPageState() {
${hookLines.join('\n')}

  return {
    ${returnedProperties.join(',\n    ')}
  };
}
`;

fs.writeFileSync('src/components/studio/hooks/useStudioPageState.js', hookContent);
console.log('Created src/components/studio/hooks/useStudioPageState.js');

// 4. StudioLeftControls.jsx (Lines 3160 to 3314)
const leftLines = lines.slice(3159, 3314);
const leftContent = `import React from 'react';
import { motion } from 'framer-motion';
import { Sliders, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { SidePanel } from '../cinemaStudio/SidePanel';

export function StudioLeftControls({ studio }) {
  const {
    isMobile, mobileTab,
    isSidebarOpen, setIsSidebarOpen,
    activeEngine, setActiveEngine,
    activeTab, setActiveTab,
    panelTab, setPanelTab,
    promptText, setPromptText,
    omniPromptText, setOmniPromptText,
    duration, setDuration,
    aspectRatio, setAspectRatio,
    resolution, setResolution,
    generateAudio, setGenerateAudio,
    omniTask, setOmniTask,
    firstFrameImage, setFirstFrameImage,
    firstFramePreview, setFirstFramePreview,
    lastFrameImage, setLastFrameImage,
    lastFramePreview, setLastFramePreview,
    omniFirstFrameImage, setOmniFirstFrameImage,
    omniFirstFramePreview, setOmniFirstFramePreview,
    omniLastFrameImage, setOmniLastFrameImage,
    omniLastFramePreview, setOmniLastFramePreview,
    omniRefImages, setOmniRefImages,
    omniRefPreviews, setOmniRefPreviews,
    omniMultiImages, setOmniMultiImages,
    omniMultiVideos, setOmniMultiVideos,
    omniRefVideoPreview, setOmniRefVideoPreview,
    omniRefVideoDuration, setOmniRefVideoDuration,
    motionSubjectImage, setMotionSubjectImage,
    motionSubjectPreview, setMotionSubjectPreview,
    motionRefVideo, setMotionRefVideo,
    motionRefVideoPreview, setMotionRefVideoPreview,
    motionRefVideoDuration, setMotionRefVideoDuration,
    motionMode, setMotionMode,
    characterOrientation, setCharacterOrientation,
    backgroundSource, setBackgroundSource,
    handleClearRef,
    triggerFileInput,
    handleGenerate,
    handleOmniEditGenerate,
    handleExtensionGenerate,
    isSubmitting,
    requiredCredits,
    extensionSourceVideo, setExtensionSourceVideo,
    extensionDuration, setExtensionDuration,
    extensionPrompt, setExtensionPrompt,
    seedanceRefs, setSeedanceRefs,
    setShowRefBoard,
    setShowLibPicker,
    setLibPickerTarget,
    setActiveRefUploadCategory,
    userId,
    userProfile,
    activeJobs
  } = studio;

  return (
${leftLines.join('\n')}
  );
}
`;
fs.writeFileSync('src/components/studio/StudioLeftControls.jsx', leftContent);
console.log('Created src/components/studio/StudioLeftControls.jsx');

// 5. StudioMediaGallery.jsx (Lines 3315 to 3584)
const galleryLines = lines.slice(3314, 3584);
const galleryContent = `import React from 'react';
import {
  Film, Sparkles, FolderOpen, ChevronDown, Plus, Check, RefreshCw, Zap,
  Layers, Clapperboard, Video, Image as ImageIcon
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { StudioGalleryCard } from './StudioGalleryCard';

export function StudioMediaGallery({ studio }) {
  const {
    isMobile, mobileTab,
    projects, activeProjectId, setActiveProjectId,
    showProjectDropdown, setShowProjectDropdown,
    setShowNewProjectModal,
    activeJobs,
    isGalleryLoading, fetchAssets,
    gallery,
    folderFilter, setFolderFilter,
    galleryCounts,
    galleryFilter, setGalleryFilter,
    aspectFilter, setAspectFilter,
    galleryDensity, setGalleryDensity,
    galleryLayout, setGalleryLayout,
    filteredGallery,
    displayGalleryItems,
    masonryColumns,
    setLightboxItem,
    handleDownload,
    handleDeleteItem,
    handleUseAsOmniRef,
    handleExtendVideo,
    handleGenerate,
    getAspectClass,
    handleUpscale
  } = studio;

  return (
${galleryLines.join('\n')}
  );
}
`;
fs.writeFileSync('src/components/studio/StudioMediaGallery.jsx', galleryContent);
console.log('Created src/components/studio/StudioMediaGallery.jsx');

// 6. StudioModals.jsx (Lines 3586 to 3746)
const modalLines = lines.slice(3585, 3746);
const modalsContent = `import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { FolderOpen, X } from 'lucide-react';
import { CinematicLightbox } from '../cinemaStudio/CinematicLightbox';
import { ReferencePanel } from '../cinemaStudio/ReferencePanel';
import { InpaintEditor } from '../common/InpaintEditor';
import { StoryboardEditor } from '../cinemaStudio/StoryboardEditor';

export function StudioModals({ studio }) {
  const {
    lightboxItem, setLightboxItem,
    setGallery,
    handleUpscale,
    handleGenerateAnglesGrid,
    handleDownload,
    handleDeleteItem,
    setShowInpaint,
    setShowStoryboard,
    upscalingItems, setUpscalingItems,
    setFirstFrameImage, setFirstFramePreview,
    setLastFrameImage, setLastFramePreview,
    setOmniFirstFrameImage,
    setOmniMultiVideos, omniMultiVideos,
    omniMultiImages, setOmniMultiImages,
    handleUseAsMultiRefImage, handleUseAsMultiRefVideo,
    handleUseAsMotionSubject, handleUseAsMotionVideo,
    setMotionRefVideo, setMotionRefVideoPreview,
    omniRefImages, setOmniRefImages,
    omniRefPreviews, setOmniRefPreviews,
    setPromptText, setOmniPromptText,
    setPanelTab,
    handleExtendVideo,
    userId,
    showRefBoard, setShowRefBoard,
    stagedRefBoard, setStagedRefBoard,
    refUploadInputRef, handleFileUpload,
    showLibPicker, setShowLibPicker,
    libPickerTarget, setLibPickerTarget,
    setActiveRefUploadCategory,
    seedanceRefs,
    panelTab,
    showInpaint,
    showStoryboard,
    showNewProjectModal, setShowNewProjectModal,
    newProjectName, setNewProjectName,
    setProjects, setActiveProjectId
  } = studio;

  return (
    <>
${modalLines.join('\n')}
    </>
  );
}
`;
fs.writeFileSync('src/components/studio/StudioModals.jsx', modalsContent);
console.log('Created src/components/studio/StudioModals.jsx');

// 7. StudioPage.jsx
const pageContent = `import React from 'react';
import { Sliders, Film } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useStudioPageState } from '../studio/hooks/useStudioPageState';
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
    <div className="h-full w-full flex flex-col md:flex-row bg-[#020202] text-white overflow-hidden relative font-sans select-none">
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
        <div className="flex md:hidden items-center justify-between px-3 py-2 bg-[#08080c] border-b border-white/[0.08] shrink-0 z-30">
          <div className="flex items-center gap-1 bg-black/60 p-1 rounded-xl border border-white/10 w-full">
            <button
              type="button"
              onClick={() => setMobileTab('controls')}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                mobileTab === 'controls'
                  ? "bg-[#c8f135] text-black shadow-md shadow-[#c8f135]/25"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Studio Controls</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('gallery')}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer relative",
                mobileTab === 'gallery'
                  ? "bg-[#c8f135] text-black shadow-md shadow-[#c8f135]/25"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              <Film className="w-3.5 h-3.5" />
              <span>Gallery</span>
              <span className={cn(
                "text-[9px] font-mono px-1.5 py-0.2 rounded-full ml-1",
                mobileTab === 'gallery' ? "bg-black/25 text-black font-extrabold" : "bg-white/10 text-white/70"
              )}>
                {gallery.length}
              </span>
              {isBusy && (
                <span className="w-2 h-2 rounded-full bg-[#c8f135] animate-ping ml-1" />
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
`;
fs.writeFileSync('src/components/pages/StudioPage.jsx', pageContent);
console.log('Updated src/components/pages/StudioPage.jsx');

