const fs = require('fs');

const src = fs.readFileSync('src/features/UGCStudio/components/HomeTourTab.tsx', 'utf8').split('\n');

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. HomeTourLeftSidebar (lines 1787 to 2062)
const leftBody = sliceLines(1787, 2062);
const leftContent = `"use client";

import React from 'react';
import { motion } from 'motion/react';
import {
  Upload,
  X,
  Plus,
  Camera,
  Scissors,
  Trash2,
  ChevronDown,
  Sparkles,
  Loader2,
  MapPin,
  Home,
  Building,
  Trees,
  Sofa,
  UtensilsCrossed,
  Bath,
  BedDouble,
  Car,
  Maximize,
  Play,
  RefreshCw,
} from 'lucide-react';
import { DEFAULT_ROOMS } from '../homeTourConstants';
import { resolveUrl } from '../../../../config/apiConfig';
import { type HomeTourState } from '../hooks/useHomeTourState';

export function HomeTourLeftSidebar({ state }: { state: HomeTourState }) {
  const {
    isSidebarOpen,
    sidebarWidth,
    realtorImg,
    setRealtorImg,
    handleRealtorUpload,
    startFrameImg,
    setStartFrameImg,
    handleStartFrameUpload,
    rooms,
    setRooms,
    activeRoomId,
    setActiveRoomId,
    activeRoom,
    handleRoomUpload,
    removeRoomImage,
    removeRoom,
    addCustomRoom,
    aspectRatio,
    setAspectRatio,
    imgEngine,
    setImgEngine,
    generatingRoomId,
    generateActiveRoomImage,
    filledRoomCount,
    totalDuration,
  } = state as any;

  return (
${leftBody}
  );
}
`;
fs.writeFileSync('src/features/UGCStudio/components/hometour/components/HomeTourLeftSidebar.tsx', leftContent);

// 2. HomeTourCenterContent (lines 2088 to 2760)
const centerBody = sliceLines(2088, 2760);
const centerContent = `"use client";

import React from 'react';
import { motion } from 'motion/react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  RefreshCw,
  Film,
  Loader2,
  Play,
  Scissors,
  Trash2,
  MapPin,
  X,
} from 'lucide-react';
import GalleryGrid from '../GalleryGrid';
import MentionTextarea, { roomToMentionToken } from '../MentionTextarea';
import { type HomeTourState } from '../hooks/useHomeTourState';

export function HomeTourCenterContent({ state }: { state: HomeTourState }) {
  const {
    startFrameImg,
    setStartFrameImg,
    realtorImg,
    setRealtorImg,
    activeRoom,
    activeRoomId,
    rooms,
    setRooms,
    tourMode,
    setTourMode,
    tourStyle,
    setTourStyle,
    manualDuration,
    setManualDuration,
    pathStyle,
    setPathStyle,
    language,
    setLanguage,
    isChatCollapsed,
    setIsChatCollapsed,
    generateSingleRoomScript,
    generateTourScripts,
    autoWriteMode,
    setAutoWriteMode,
    handleSplitManualPrompt,
    generatingRoomId,
    isGeneratingScripts,
    isGeneratingSingleScript,
    isGeneratingContinuousScript,
    isGeneratingContinuousVideo,
    isGeneratingVideo,
    aspectRatio,
    setAspectRatio,
    generateRoomVideo,
    generateFullTour,
    generateContinuousTourScript,
    generateContinuousVideo,
    continuousScript,
    setContinuousScript,
    continuousSegments,
    setContinuousSegments,
    selectedContinuousSegments,
    setSelectedContinuousSegments,
    mentionableRooms,
    sequenceShotCount,
    getCurrentCost,
    getActiveWalkthroughSequence,
    videoProgressMsg,
    showToast,
    filledRoomCount,
    totalDuration,
    propertyName,
  } = state as any;

  return (
${centerBody}
  );
}
`;
fs.writeFileSync('src/features/UGCStudio/components/hometour/components/HomeTourCenterContent.tsx', centerContent);

console.log('Successfully written both HomeTour subcomponents!');

