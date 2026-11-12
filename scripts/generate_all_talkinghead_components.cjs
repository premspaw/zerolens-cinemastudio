const fs = require('fs');

const src = fs.readFileSync('src/features/ZeroEdits/stages/TalkingHeadExplainerStage.tsx', 'utf8').split('\n');

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. TalkingHeadPlayerCanvas.tsx (lines 1125 to 1800)
const playerBody = sliceLines(1125, 1800);
const playerContent = `"use client";

import React from "react";
import {
  AlertCircle,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Volume1,
  MessageSquare,
  Sparkles,
  Download,
  Loader2,
  CheckCircle2,
  MoveVertical,
  Scissors,
  Zap,
} from "lucide-react";
import CaptionLayerOverlay from "@zeroedits/components/CaptionLayerOverlay";
import SparkLiveRunner from "@zeroedits/stages/SparkLiveRunner";
import { renderContextualIcon } from "../talkingHeadConstants";
import { type TalkingHeadStudio } from "../hooks/useTalkingHeadStudio";

export function TalkingHeadPlayerCanvas({ studio }: { studio: TalkingHeadStudio }) {
  const {
    exportError,
    setExportError,
    cutoutPlacement,
    setCutoutPlacement,
    cutoutSizeScale,
    setCutoutSizeScale,
    activeTemplate,
    activeVideoRef,
    canvasRef,
    isSparkScriptActive,
    sparkLiveKey,
    sparkError,
    isPlaying,
    currentTimeSec,
    durationSec,
    isMuted,
    togglePlay,
    restartPlayback,
    toggleMute,
    volume,
    handleVolumeChange,
    showCCStudio,
    setShowCCStudio,
    isExportingMP4,
    exportProgress,
    exportStage,
    exportedDownloadUrl,
    handleTriggerExport,
    setExportedDownloadUrl,
    handleDownloadAgain,
    videoDuration,
    formatTime,
    isCutoutDragging,
    handleCutoutMouseDown,
    handleCutoutTouchStart,
    handleCanvasClick,
    handleOverlayPointerDown,
    isDraggingCallout,
    editingCallout,
    currentScene,
    plan,
    renderedWordBeats,
    subtitleYPercent,
    currentWordIndex,
    captionStyle,
    isEditModeActive,
    setHoveredHotspot,
    hoveredHotspot,
    isDraggingSubtitle,
    handleSubtitlePointerDown,
    handleTouchSubtitleStart,
    handleTouchSubtitleMove,
    handleTouchSubtitleEnd,
    previewCropRatio,
    videoSrc,
    activeRunId,
    activeWords,
    sparkCode,
    isDirectMouseEditingActive,
    currentSubtitleText,
  } = studio as any;

  return (
    <>
${playerBody}
    </>
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/stages/talkinghead/components/TalkingHeadPlayerCanvas.tsx', playerContent);

// 2. TalkingHeadSubtitleDrawer.tsx (lines 1803 to 2130)
const subtitleBody = sliceLines(1803, 2130);
const subtitleContent = `"use client";

import React from "react";
import {
  MessageSquare,
  X,
  Check,
  Eye,
  EyeOff,
  MoveVertical,
  Minus,
  Plus,
  Palette,
} from "lucide-react";
import { CAPTION_STYLE_LIST } from "@zeroedits/lib/captions/styles";
import { type TalkingHeadStudio } from "../hooks/useTalkingHeadStudio";

export function TalkingHeadSubtitleDrawer({ studio }: { studio: TalkingHeadStudio }) {
  const {
    showCCStudio,
    setShowCCStudio,
    captionColor,
    setCaptionColor,
    subtitleVisible,
    setSubtitleVisible,
    subtitlePositionPreset,
    setSubtitlePositionPreset,
    subtitleYPercent,
    setSubtitleYPercent,
    subtitleSizeMultiplier,
    setSubtitleSizeMultiplier,
    captionStyle,
    setCaptionStyle,
    customTranscriptInput,
    setCustomTranscriptInput,
    handleApplyCustomTranscript,
    isCustomTranscriptOpen,
    setIsCustomTranscriptOpen,
  } = studio as any;

  if (!showCCStudio) return null;

  return (
${subtitleBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/stages/talkinghead/components/TalkingHeadSubtitleDrawer.tsx', subtitleContent);

// 3. TalkingHeadTimelineScrubber.tsx (lines 2133 to 2247)
const timelineBody = sliceLines(2133, 2247);
const timelineContent = `"use client";

import React from "react";
import {
  Film,
  Sparkles,
  ChevronRight,
  Clock,
  RotateCcw,
  Scissors,
  Zap,
} from "lucide-react";
import { type TalkingHeadStudio } from "../hooks/useTalkingHeadStudio";

export function TalkingHeadTimelineScrubber({ studio }: { studio: TalkingHeadStudio }) {
  const {
    plan,
    currentSceneIndex,
    handleSelectScene,
    currentScene,
    handleRecreateScene,
    isRecreatingScene,
    formatTime,
    durationSec,
  } = studio as any;

  return (
${timelineBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/stages/talkinghead/components/TalkingHeadTimelineScrubber.tsx', timelineContent);

// 4. TalkingHeadCalloutModal.tsx (lines 2250 to 2315)
const calloutBody = sliceLines(2250, 2315);
const calloutContent = `"use client";

import React from "react";
import { X, Check } from "lucide-react";
import { type TalkingHeadStudio } from "../hooks/useTalkingHeadStudio";

export function TalkingHeadCalloutModal({ studio }: { studio: TalkingHeadStudio }) {
  const {
    editingCallout,
    setEditingCallout,
    handleSaveCalloutEdit,
    calloutEditText,
    setCalloutEditText,
  } = studio as any;

  if (!editingCallout) return null;

  return (
${calloutBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/stages/talkinghead/components/TalkingHeadCalloutModal.tsx', calloutContent);

console.log('Successfully written all 4 TalkingHead subcomponents!');

