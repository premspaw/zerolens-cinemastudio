const fs = require('fs');

const src = fs.readFileSync('src/features/UGCStudio/components/HomeTourTab.tsx', 'utf8').split('\n');

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. HomeTourLeftSidebar (1787 to 2062)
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
} from 'lucide-react';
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
    activeRoomId,
    setActiveRoomId,
    expandedRoomId,
    setExpandedRoomId,
    handleRoomImageUpload,
    handleDeleteRoom,
    handleAddRoom,
    imageAspectRatio,
    setImageAspectRatio,
    imageModel,
    setImageModel,
    isGeneratingImages,
    handleBatchGenerateImages,
    filledRoomCount,
    totalDuration,
  } = state as any;

  return (
${leftBody}
  );
}
`;
fs.writeFileSync('src/features/UGCStudio/components/hometour/components/HomeTourLeftSidebar.tsx', leftContent);

// 2. HomeTourCenterContent (2088 to 2760)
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
    walkthroughMode,
    setWalkthroughMode,
    tourStyle,
    setTourStyle,
    duration,
    setDuration,
    walkthroughPathStyle,
    setWalkthroughPathStyle,
    walkthroughLanguage,
    setWalkthroughLanguage,
    isPanelCollapsed,
    setIsPanelCollapsed,
    activeRoomScript,
    handleScriptChange,
    isGeneratingScript,
    generateAIScript,
    activeRoomPrompt,
    handlePromptChange,
    generateVeoPrompt,
    isGeneratingVideo,
    videoAspectRatio,
    setVideoAspectRatio,
    handleGenerateVideo,
    handleGenerateAllVideos,
    continuousScript,
    setContinuousScript,
    isGeneratingFullScript,
    generateContinuousScript,
    continuousPrompts,
    setContinuousPrompts,
    isGeneratingTransitionPrompts,
    generateAllTransitionPrompts,
    isGeneratingContinuousWalkthrough,
    handleGenerateContinuousWalkthrough,
    filledRoomCount,
    totalDuration,
    imageAspectRatio,
    propertyName,
  } = state as any;

  return (
${centerBody}
  );
}
`;
fs.writeFileSync('src/features/UGCStudio/components/hometour/components/HomeTourCenterContent.tsx', centerContent);

console.log('Successfully written HomeTourLeftSidebar.tsx and HomeTourCenterContent.tsx!');

