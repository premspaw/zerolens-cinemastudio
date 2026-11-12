const fs = require('fs');

const ref = fs.readFileSync('.temp_zeroedits_ref/components/YouView.tsx', 'utf8').split('\n');

function sliceLines(start, end) {
  return ref.slice(start - 1, end).join('\n');
}

// 1. YouViewHeader (1395 - 1411)
const headerBody = sliceLines(1395, 1411);
const headerContent = `"use client";

import React from "react";
import { FolderOpen } from "lucide-react";
import Pip from "../../components/Pip";
import { CATEGORY_ICONS, LIFE_CATEGORIES } from "../youViewConstants";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";

export function YouViewHeader({ studio }: { studio: any }) {
  const {
    brain,
    isAnalyzingBrain,
    isListeningMic,
    selectedPromptCategory,
    setSelectedPromptCategory,
    activeSubTab,
    setActiveSubTab,
    editingName,
    setEditingName,
    tempNameInput,
    setTempNameInput,
    handleSaveUserName,
    cameraWallets,
    aiWallets,
  } = studio;

  return (
${headerBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/YouViewHeader.tsx', headerContent);

// 2. MemoryStreamColumn (1417 - 1598)
const memoryBody = sliceLines(1417, 1598);
const memoryContent = `"use client";

import React from "react";
import {
  Sparkles,
  Search,
  Sliders,
  Check,
  Smartphone,
  FolderOpen,
} from "lucide-react";
import { CATEGORY_ICONS, LIFE_CATEGORIES } from "../youViewConstants";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";

export function MemoryStreamColumn({ studio }: { studio: any }) {
  const {
    brain,
    memoryFilter,
    setMemoryFilter,
    selectedPromptCategory,
    setSelectedPromptCategory,
    streamSearchQuery,
    setStreamSearchQuery,
    selectedStreamItemId,
    setSelectedStreamItemId,
    activeStreamItem,
    filteredMemories,
    editingName,
    setEditingName,
    tempNameInput,
    setTempNameInput,
    handleSaveUserName,
  } = studio;

  return (
${memoryBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/MemoryStreamColumn.tsx', memoryContent);

// 3. VoiceChatColumn (1604 - 1816)
const voiceBody = sliceLines(1604, 1816);
const voiceContent = `"use client";

import React from "react";
import {
  Mic,
  MicOff,
  Radio,
  Send,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  Phone,
  MessageSquare,
  Bot,
  User,
  Smartphone,
} from "lucide-react";
import Pip from "../../components/Pip";
import { CATEGORY_ICONS, LIFE_CATEGORIES, STORY_STARTERS } from "../youViewConstants";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";

export function VoiceChatColumn({ studio }: { studio: any }) {
  const {
    brain,
    inputChannel,
    setInputChannel,
    isListeningMic,
    handleToggleMic,
    spokenOrTypedInput,
    setSpokenOrTypedInput,
    hasRecordedAudio,
    recordingSec,
    radialTicks,
    isAnalyzingBrain,
    analysisStepText,
    handleAnalyzeAndSaveToMemory,
    selectedPromptCategory,
    setSelectedPromptCategory,
    dynamicZeePrompt,
    chatScrollRef,
    activeStreamItem,
    activeConversationItems,
    activeItemPrompt,
    waUserPhone,
    setWaUserPhone,
    waSimDurationSec,
    setWaSimDurationSec,
    waGuardAlert,
    setWaGuardAlert,
    waIsProcessing,
    handleSendWhatsAppChannel,
  } = studio;

  return (
${voiceBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/VoiceChatColumn.tsx', voiceContent);

// 4. NarrativeSeedColumn (1822 - 1991)
const narrativeBody = sliceLines(1822, 1991);
const narrativeContent = `"use client";

import React from "react";
import { Sparkles, ArrowRight, Wand2, Mic, Clapperboard } from "lucide-react";
import Pip from "../../components/Pip";
import { CATEGORY_META, buildScriptBeatsForStory } from "@zeroedits/lib/zee-brain";

export function NarrativeSeedColumn({ studio }: { studio: any }) {
  const {
    brain,
    isAnalyzingBrain,
    activeStreamItem,
    activeItemPrompt,
    activeConversationItems,
    handleToggleMic,
    setSpokenOrTypedInput,
    setInputChannel,
    setReplyingToMemoryId,
    setSelectedPromptCategory,
    onSelectTopicForScript,
    onSwitchToTab,
  } = studio;

  return (
${narrativeBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/NarrativeSeedColumn.tsx', narrativeContent);

// 5. PersonalWorldModel (1995 - 2131)
const worldModelBody = sliceLines(1995, 2131);
const worldModelContent = `"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  ArrowRight,
  Check,
  X,
  Shield,
  RefreshCw,
  Copy,
  Smartphone,
  Clapperboard,
  Film,
  Layers,
} from "lucide-react";
import BrandIdentityPanel from "../../components/BrandIdentityPanel";
import { CATEGORY_ICONS, LIFE_CATEGORIES } from "../youViewConstants";

export function PersonalWorldModel({ studio }: { studio: any }) {
  const {
    brain,
    updateBrain,
    reelScanInput,
    setReelScanInput,
    isScanningReel,
    scanReelStep,
    handleScanLikedReel,
    activeStreamItem,
    waSetup,
    waSyncMessage,
    syncWhatsAppStories,
    setActiveSubTab,
    setInputChannel,
    isAdminMode,
    copiedVarKey,
    handleCopyVariable,
    onSelectTopicForScript,
    onSwitchToTab,
  } = studio;

  return (
    <div className="space-y-7">
${worldModelBody}
    </div>
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/PersonalWorldModel.tsx', worldModelContent);

// 6. CreativeGalleryWallet (2143 - 2844)
const galleryBody = sliceLines(2143, 2844);
const galleryContent = `"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderOpen,
  Camera,
  Cpu,
  Search,
  Sliders,
  Sparkles,
  ArrowRight,
  Eye,
  Calendar,
  MapPin,
  X,
  Play,
  Film,
  User,
  Heart,
  Users,
  Briefcase,
  Compass,
  LayoutGrid,
  RefreshCw,
  Upload,
} from "lucide-react";

export function CreativeGalleryWallet({ studio }: { studio: any }) {
  const {
    brain,
    cameraWallets,
    aiWallets,
    selectedWalletId,
    setSelectedWalletId,
    galleryViewStyle,
    setGalleryViewStyle,
    activeWalletFolder,
    walletFolders,
    enrichedGallery,
    galleryByDateGroups,
    isOrganizingGallery,
    organizeProgress,
    organizeStatusText,
    handleOneClickOrganizeGallery,
    handlePickWebDirectory,
    isAdminMode,
    selectedSpotlightItem,
    setSelectedSpotlightItem,
    handleMoveItemToWallet,
    onSwitchToTab,
  } = studio;

  return (
    <div className="space-y-7">
${galleryBody}
    </div>
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/CreativeGalleryWallet.tsx', galleryContent);

// 7. CloudSyncDock (2847 - 3075)
const dockBody = sliceLines(2847, 3075);
const dockContent = `"use client";

import React from "react";
import {
  Cloud,
  FolderOpen,
  Upload,
  Calendar,
  Sparkles,
  Check,
  Smartphone,
  Phone,
  MessageSquare,
  Link2,
  Image as ImageIcon,
  RefreshCw,
} from "lucide-react";

export function CloudSyncDock({ studio }: { studio: any }) {
  const {
    brain,
    isDraggingOverGallery,
    setIsDraggingOverGallery,
    handleFilesSelected,
    fileInputRef,
    folderInputRef,
    handlePickWebDirectory,
    connectingSourceId,
    handleConnectGallerySource,
    googleDriveUrlInput,
    setGoogleDriveUrlInput,
    handleSyncGoogleDriveLink,
    partnerEmailInput,
    setPartnerEmailInput,
    localFolderPathInput,
    setLocalFolderPathInput,
    waUserPhone,
    setWaUserPhone,
    setInputChannel,
    setActiveSubTab,
    setSyncSuccessMessage,
    syncSuccessMessage,
    syncErrorMessage,
    waSetup,
  } = studio;

  return (
${dockBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/CloudSyncDock.tsx', dockContent);

console.log('Successfully wrote all 7 subcomponents!');
