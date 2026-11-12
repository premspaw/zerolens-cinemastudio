const fs = require('fs');

const src = fs.readFileSync('src/features/ZeroEdits/views/StoryBankView.tsx', 'utf8').split('\n');

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. StoryBankHeader.tsx (lines 1588 to 1637)
const headerBody = sliceLines(1588, 1637);
const headerContent = `"use client";

import React from "react";
import {
  Menu,
  Sparkles,
  TrendingUp,
  QrCode,
  X,
} from "lucide-react";
import { type StoryBankStudio } from "../hooks/useStoryBankStudio";

export function StoryBankHeader({ studio }: { studio: StoryBankStudio }) {
  const {
    hideHeader,
    leftDrawerOpen,
    setLeftDrawerOpen,
    rightDrawerOpen,
    setRightDrawerOpen,
    userName,
    filteredMemories,
    activeLifeCategory,
    setActiveLifeCategory,
    searchQuery,
    setSearchQuery,
    isFilterDrawerOpen,
    setIsFilterDrawerOpen,
    handleOpenRecordStage,
    memoryBankList,
  } = studio as any;

  if (hideHeader) return null;

  return (
${headerBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/storybank/components/StoryBankHeader.tsx', headerContent);

// 2. StoryBankSidebar.tsx (lines 1649 to 1774)
const sidebarBody = sliceLines(1649, 1774);
const sidebarContent = `"use client";

import React from "react";
import {
  Search,
  Sparkles,
  ChevronRight,
  TrendingUp,
  Layers,
  Flame,
  Clock3,
  Mic,
  Play,
} from "lucide-react";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";
import { type StoryBankStudio } from "../hooks/useStoryBankStudio";

export function StoryBankSidebar({ studio }: { studio: StoryBankStudio }) {
  const {
    leftDrawerOpen,
    setLeftDrawerOpen,
    memoryBankList,
    selectedMemoryId,
    setSelectedMemoryId,
    activeLifeCategory,
    setActiveLifeCategory,
    searchQuery,
    setSearchQuery,
    filteredMemories,
    activeMemory,
    handleSelectMemory,
  } = studio as any;

  return (
${sidebarBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/storybank/components/StoryBankSidebar.tsx', sidebarContent);

// 3. StoryBankMain.tsx (lines 1779 to 2414)
const mainBody = sliceLines(1779, 2414);
const mainContent = `"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Wand2,
  Video,
  ExternalLink,
  Camera,
  Check,
  Edit3,
  Copy,
  Lock,
  Unlock,
  Send,
  MessageSquare,
  Bot,
  FileText,
  ListOrdered,
  ArrowUpRight,
  Clock3,
  Eye,
  Flame,
  Mic,
  MicOff,
  QrCode,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";
import {
  CreatorLaptopDoodle,
  PencilAscendingStepsDoodle,
  HighFiveCelebrationDoodle,
  DoodleFlourishCurl,
} from "@zeroedits/components/ScriptAngleCardDoodles";
import { type StoryBankStudio } from "../hooks/useStoryBankStudio";

export function StoryBankMain({ studio }: { studio: StoryBankStudio }) {
  const {
    activeMemory,
    scriptAngles,
    selectedOptionIndex,
    currentOption,
    activeFullScript,
    activeBeats,
    handleBeatTextChange,
    handleOpenPreview,
    handleExportScript,
    handleStartLaptopCamera,
    isPlayingTeleprompter,
    toggleTeleprompter,
    restartTeleprompter,
    currentTeleprompterBeatIndex,
    teleprompterSpeed,
    setTeleprompterSpeed,
    teleprompterProgress,
    handleRecordWithScript,
    handleCopyFullScript,
    copiedFullScript,
    handleSelectOption,
    onSwitchToStudio,
    userName,
    brain,
    activeBeatId,
    coWriteInput,
    copiedScript,
    editingBeatId,
    fullScriptCustomText,
    handleCopyScript,
    handleLockAndProceed,
    handleOpenRecordStage,
    handleRegenerateAngle,
    handleSaveFullScriptEdits,
    handleSelectMemory,
    handleSendMessageToZee,
    handleToggleCoWriteMic,
    handleUpdateBeatText,
    isEditingFullScript,
    isListeningCoWrite,
    isRefiningWithMeta,
    isScriptLocked,
    memoryBankList,
    scriptDisplayMode,
    setActiveBeatId,
    setCoWriteInput,
    setEditingBeatId,
    setFullScriptCustomText,
    setIsEditingFullScript,
    setIsRecordStageOpen,
    setScriptDisplayMode,
    zeeConversation,
  } = studio as any;

  return (
${mainBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/storybank/components/StoryBankMain.tsx', mainContent);

// 4. StoryBankRightPanel.tsx (lines 2419 to 2616)
const rightBody = sliceLines(2419, 2616);
const rightContent = `"use client";

import React from "react";
import {
  TrendingUp,
  Flame,
  ArrowUpRight,
  Sparkles,
  QrCode,
  Smartphone,
  Music2,
  Video,
  ChevronRight,
  Hash,
  Layers,
  Lightbulb,
} from "lucide-react";
import {
  HASHTAGS,
  NICHE_PILLS,
  POPPING_IG_FORMATS,
  TRENDING_AUDIOS,
} from "../storyBankConstants";
import { type StoryBankStudio } from "../hooks/useStoryBankStudio";

export function StoryBankRightPanel({ studio }: { studio: StoryBankStudio }) {
  const {
    rightDrawerOpen,
    setRightDrawerOpen,
    trendingTopics,
    handleApplyTrendingTopic,
    activeMemory,
    userName,
    activeAngle,
    handleOpenQrModal,
    isQrModalOpen,
    setIsQrModalOpen,
    handleApplyPoppingFormat,
    handleApplySuggestionEngine,
    selectedAudioName,
    selectedNichePill,
    setSelectedAudioName,
    setSelectedNichePill,
    setToastMessage,
    suggestionApplied,
  } = studio as any;

  return (
${rightBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/storybank/components/StoryBankRightPanel.tsx', rightContent);

// 5. StoryBankModals.tsx (lines 2636 to 2877)
const modalsBody = sliceLines(2636, 2877);
const modalsContent = `"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Camera,
  Square,
  Sparkles,
  QrCode,
  Check,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
} from "lucide-react";
import { type StoryBankStudio } from "../hooks/useStoryBankStudio";

export function StoryBankModals({ studio }: { studio: StoryBankStudio }) {
  const {
    toastMessage,
    isLaptopCameraOpen,
    handleCloseLaptopCamera,
    handleStartLaptopRecording,
    handleStopLaptopCamera,
    isLaptopRecording,
    laptopRecSec,
    laptopVideoRef,
    activeMemory,
    activeAngle,
    activeBeats,
    handleStartLaptopCamera,
    isLaptopCamActive,
    isRecordStageOpen,
    isTeleprompterPlaying,
    mobileRecordUrl,
    mobileStatus,
    pushSessionUpdate,
    setIsRecordStageOpen,
    setIsTeleprompterPlaying,
    setTeleprompterBeatIndex,
    targetLengthLabel,
    teleprompterBeatIndex,
    userName,
  } = studio as any;

  return (
    <>
${modalsBody}
    </>
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/storybank/components/StoryBankModals.tsx', modalsContent);

console.log('Successfully updated all 5 StoryBank components with complete imports & bindings!');

