const fs = require('fs');

const src = fs.readFileSync('src/components/pages/RemixStudio.jsx', 'utf8').split('\n');

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. RemixHeader.jsx (lines 1164 to 1250)
const headerBody = sliceLines(1164, 1250);
const headerContent = `import React from 'react';
import {
  ArrowsClockwise,
  Sparkle,
  VideoCamera,
  Coins,
  SlidersHorizontal,
  FilmStrip,
  Lightning,
} from '@phosphor-icons/react';
import { cn } from '../../../lib/utils';

export function RemixHeader({ studio }) {
  const {
    activeMode,
    credits,
    calculatedCost,
    handleGenerate,
    isGenerating,
    isMobile,
    mobileTab,
    setMobileTab,
  } = studio;

  return (
    <>
${headerBody}
    </>
  );
}
`;
fs.writeFileSync('src/components/remix/components/RemixHeader.jsx', headerContent);

// 2. RemixControlsSidebar.jsx (lines 1255 to 1948)
const controlsBody = sliceLines(1255, 1948);
const controlsContent = `import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  VideoCamera,
  Package,
  UserFocus,
  UploadSimple,
  FolderOpen,
  Trash,
  Plus,
  Play,
  MagicWand,
  Lightning,
  Sparkle,
  SlidersHorizontal,
  WarningCircle,
  Coins,
  Check,
  CaretDown,
} from '@phosphor-icons/react';
import { cn } from '../../../lib/utils';

export function RemixControlsSidebar({ studio }) {
  const {
    activeMode,
    setActiveMode,
    isMobile,
    mobileTab,
    videoFileRef,
    itemFileRef,
    aiPhotoRef,
    aiClothingRef,
    handleVideoUpload,
    handleItemUpload,
    handleAiPhotoUpload,
    handleAiClothingUpload,
    refVideo,
    setRefVideo,
    refVideoDuration,
    refVideoPreview,
    refItems,
    setRefItems,
    prompt,
    setPrompt,
    videoResolution,
    setVideoResolution,
    aiTier,
    setAiTier,
    aiPhoto,
    setAiPhoto,
    aiPhotoPreview,
    aiClothing,
    setAiClothing,
    aiSelection,
    setAiSelection,
    aiBrief,
    setAiBrief,
    aiAnimalVar,
    setAiAnimalVar,
    aiSeed,
    setAiSeed,
    optionsCatalog,
    isLoadingOptions,
    activeCatalogCategory,
    setActiveCatalogCategory,
    visibleCategories,
    error,
    setError,
    statusMessage,
    handleGenerate,
    isGenerating,
    calculatedCost,
    openGalleryModalFor,
    isUploading,
    uploadProgress,
  } = studio;

  return (
${controlsBody}
  );
}
`;
fs.writeFileSync('src/components/remix/components/RemixControlsSidebar.jsx', controlsContent);

// 3. RemixViewportGallery.jsx (lines 1950 to 2235)
const viewportBody = sliceLines(1950, 2235);
const viewportContent = `import React from 'react';
import {
  VideoCamera,
  Play,
  Pause,
  DownloadSimple,
  Trash,
  ArrowsClockwise,
  Lightning,
  Sparkle,
  SlidersHorizontal,
  FilmSlate,
  ImageIcon,
  User,
  CaretLeft,
  CaretRight,
  Package,
} from '@phosphor-icons/react';
import { cn } from '../../../lib/utils';
import { getMediaPreviewUrl } from '../remixConstants';

export function RemixViewportGallery({ studio }) {
  const {
    isMobile,
    mobileTab,
    setMobileTab,
    isGenerating,
    progress,
    statusMessage,
    outputMedia,
    activeMode,
    isPlayingPreview,
    handleTogglePlay,
    handleDownload,
    handleDeleteGalleryItem,
    studioGallery,
    galleryFilter,
    setGalleryFilter,
    scrollGallery,
    carouselRef,
    handleSelectGalleryItem,
    setLightboxItem,
  } = studio;

  return (
${viewportBody}
  );
}
`;
fs.writeFileSync('src/components/remix/components/RemixViewportGallery.jsx', viewportContent);

// 4. RemixModals.jsx (lines 2240 to 2320)
const modalsBody = sliceLines(2240, 2320);
const modalsContent = `import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, DownloadSimple, Sparkle } from '@phosphor-icons/react';
import { AssetsLibrary } from '../../panels/AssetsLibrary';
import { getMediaPreviewUrl } from '../remixConstants';

export function RemixModals({ studio }) {
  const {
    showGalleryModal,
    setShowGalleryModal,
    galleryModalTarget,
    handleAssetSelected,
    lightboxItem,
    setLightboxItem,
    handleDownload,
  } = studio;

  return (
    <>
${modalsBody}
    </>
  );
}
`;
fs.writeFileSync('src/components/remix/components/RemixModals.jsx', modalsContent);

console.log('Successfully written all Remix subcomponents!');

