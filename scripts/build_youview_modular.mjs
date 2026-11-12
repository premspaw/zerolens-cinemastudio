import fs from 'fs';

const raw = fs.readFileSync('src/features/ZeroEdits/views/YouView.tsx', 'utf8');
const lines = raw.split('\n');

// 1. YouViewHeader.tsx (Lines 1395 to 1411)
const headerLines = lines.slice(1394, 1411);
const headerContent = `import React from "react";
import Pip from "@zeroedits/components/Pip";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";
import { LIFE_CATEGORIES, CATEGORY_ICONS } from "../youViewConstants";

export function YouViewHeader({ studio }: { studio: any }) {
  const {
    isListeningMic,
    selectedPromptCategory,
    setSelectedPromptCategory
  } = studio;

  return (
${headerLines.join('\n')}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/YouViewHeader.tsx', headerContent);
console.log('Created YouViewHeader.tsx');

// 2. MemoryStreamColumn.tsx (Lines 1417 to 1599)
const col1Lines = lines.slice(1416, 1599);
const col1Content = `import React from "react";
import { Search, Sparkles, Wand2 } from "lucide-react";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";
import { LIFE_CATEGORIES, CATEGORY_ICONS, STORY_STARTERS } from "../youViewConstants";

export function MemoryStreamColumn({ studio }: { studio: any }) {
  const {
    brain,
    streamSearchQuery, setStreamSearchQuery,
    memoryFilter, setMemoryFilter,
    filteredStreamMemories,
    selectedStreamItemId, setSelectedStreamItemId,
    setSelectedPromptCategory,
    setInputStoryText
  } = studio;

  return (
${col1Lines.join('\n')}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/MemoryStreamColumn.tsx', col1Content);
console.log('Created MemoryStreamColumn.tsx');

// 3. VoiceChatColumn.tsx (Lines 1604 to 1817)
const col2Lines = lines.slice(1603, 1817);
const col2Content = `import React from "react";
import {
  Mic, MicOff, RefreshCw, Send, Smartphone, MessageSquare, AlertTriangle
} from "lucide-react";
import Pip from "@zeroedits/components/Pip";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";

export function VoiceChatColumn({ studio }: { studio: any }) {
  const {
    selectedPromptCategory,
    activeCaptureTab, setActiveCaptureTab,
    activeWhatsAppMode, setActiveWhatsAppMode,
    rawWhatsAppInput, setRawWhatsAppInput,
    isDecodingWhatsApp,
    isSyncingWhatsAppCloud,
    handleDecodeWhatsAppRaw,
    handleSyncLiveWhatsAppCloud,
    isListeningMic,
    handleToggleMic,
    handleSaveSpokenMemory,
    micSeconds,
    inputStoryText, setInputStoryText,
    handleSaveTypedMemory,
    isAnalyzingBrain,
    activeMemoryItem
  } = studio;

  return (
${col2Lines.join('\n')}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/VoiceChatColumn.tsx', col2Content);
console.log('Created VoiceChatColumn.tsx');

// 4. NarrativeSeedColumn.tsx (Lines 1822 to 1993)
const col3Lines = lines.slice(1821, 1993);
const col3Content = `import React from "react";
import { Sparkles, ArrowRight, Wand2 } from "lucide-react";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";

export function NarrativeSeedColumn({ studio }: { studio: any }) {
  const {
    activeMemoryItem,
    whatsAppDecodedTurns,
    selectedTurnIndex, setSelectedTurnIndex,
    lastVoiceDecodedBeats,
    whatsAppDecodedBeats,
    handleStartWritingFromStory,
    customTopicInput, setCustomTopicInput,
    isGeneratingTopic
  } = studio;

  return (
${col3Lines.join('\n')}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/NarrativeSeedColumn.tsx', col3Content);
console.log('Created NarrativeSeedColumn.tsx');

// 5. PersonalWorldModel.tsx (Lines 1995 to 2140)
const worldModelLines = lines.slice(1994, 2140);
const worldModelContent = `import React from "react";
import { Sparkles, ArrowRight, Shield, Lock, Unlock, Copy, Check } from "lucide-react";
import BrandIdentityPanel from "@zeroedits/components/BrandIdentityPanel";

export function PersonalWorldModel({ studio }: { studio: any }) {
  const {
    reelScanInput, setReelScanInput,
    isScanningReel,
    scanReelStep,
    handleScanLikedReel,
    brain,
    handleStartWritingFromStory,
    adminModeEnabled, setAdminModeEnabled,
    editingName, setEditingName,
    nameInput, setNameInput,
    handleSaveEditedName
  } = studio;

  return (
${worldModelLines.join('\n')}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/PersonalWorldModel.tsx', worldModelContent);
console.log('Created PersonalWorldModel.tsx');

// 6. CreativeGalleryWallet.tsx (Lines 2142 to 2845)
const walletLines = lines.slice(2141, 2845);
const walletContent = `import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderOpen, Upload, Cloud, RefreshCw, Search, Film, MapPin, Calendar,
  Camera, Cpu, X, Tag, Sliders, Check
} from "lucide-react";
import { SmartFolderType } from "@zeroedits/lib/exif-gallery-organizer";

export function CreativeGalleryWallet({ studio }: { studio: any }) {
  const {
    cameraWallets,
    aiWallets,
    isExtractingExif,
    exifProgress,
    fileInputRef,
    folderInputRef,
    activeWalletFilter, setActiveWalletFilter,
    gallerySearchQuery, setGallerySearchQuery,
    selectedWalletId, setSelectedWalletId,
    visibleItems,
    clickedMediaItem, setClickedMediaItem,
    handleMoveMediaToFolder,
    brain
  } = studio;

  return (
${walletLines.join('\n')}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/CreativeGalleryWallet.tsx', walletContent);
console.log('Created CreativeGalleryWallet.tsx');

// 7. CloudSyncDock.tsx (Lines 2846 to 3080)
const dockLines = lines.slice(2845, 3080);
const dockContent = `import React from "react";
import {
  FolderOpen, Cloud, ArrowRight, Check, AlertTriangle, RefreshCw, Smartphone
} from "lucide-react";

export function CloudSyncDock({ studio }: { studio: any }) {
  const {
    folderInputRef,
    googleDriveLinkInput, setGoogleDriveLinkInput,
    isSyncingGoogleDrive,
    googleDriveSyncStatus,
    handleSyncGoogleDrive,
    partnerEmailInput, setPartnerEmailInput,
    isSyncingPartner,
    partnerSyncStatus,
    handleSyncPartnerPhotos,
    whatsAppNumberInput, setWhatsAppNumberInput,
    whatsAppApiKeyInput, setWhatsAppApiKeyInput,
    isConnectingWhatsAppApi,
    whatsAppApiStatus,
    handleConnectWhatsAppCloudApi
  } = studio;

  return (
${dockLines.join('\n')}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/CloudSyncDock.tsx', dockContent);
console.log('Created CloudSyncDock.tsx');

// 8. YouView.tsx (Main orchestrator)
const pageContent = `"use client";

import React from "react";
import { useYouViewStudio } from "./youview/hooks/useYouViewStudio";
import { type YouViewProps } from "./youview/youViewConstants";
import { YouViewHeader } from "./youview/components/YouViewHeader";
import { MemoryStreamColumn } from "./youview/components/MemoryStreamColumn";
import { VoiceChatColumn } from "./youview/components/VoiceChatColumn";
import { NarrativeSeedColumn } from "./youview/components/NarrativeSeedColumn";
import { PersonalWorldModel } from "./youview/components/PersonalWorldModel";
import { CreativeGalleryWallet } from "./youview/components/CreativeGalleryWallet";
import { CloudSyncDock } from "./youview/components/CloudSyncDock";

export default function YouView(props: YouViewProps) {
  const studio = useYouViewStudio(props);
  const {
    fileInputRef,
    folderInputRef,
    handleFilesSelected,
    activeSubTab
  } = studio;

  return (
    <div className="mx-auto w-full max-w-[1760px] min-h-[calc(100vh-60px)] px-1 pb-16 pt-[5px] sm:px-2 sm:pb-20 sm:pt-[5px] animate-fade-in font-sans">
      {/* Hidden File Input & Complete Folder Input (webkitdirectory) */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => handleFilesSelected(e.target.files)}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: "", directory: "" } as any)}
        className="hidden"
        onChange={(e) => handleFilesSelected(e.target.files)}
      />

      {/* Sub-tab Switcher: personalize (Voice/Brain/Studio) vs gallery (Creative Wallet) */}
      {activeSubTab === "personalize" ? (
        <div className="space-y-7">
          <div className="overflow-hidden rounded-[28px] border border-[#e5ddd1] bg-[#fffdfa] shadow-[0_18px_55px_rgba(54,42,28,0.06)]">
            {/* Header Persona Bar */}
            <YouViewHeader studio={studio} />

            {/* 3-Column Interactive Studio Container */}
            <div className="grid min-h-[680px] grid-cols-1 divide-y divide-[#eee7dd] lg:grid-cols-[280px_minmax(300px,1fr)_310px] xl:grid-cols-[320px_minmax(380px,1fr)_360px] 2xl:grid-cols-[330px_minmax(480px,1fr)_380px] lg:divide-x lg:divide-y-0">
              {/* Column 1: Colorful Differentiated Memory Stream */}
              <MemoryStreamColumn studio={studio} />

              {/* Column 2: Voice & WhatsApp Note Capture Center */}
              <VoiceChatColumn studio={studio} />

              {/* Column 3: Zee's conversational reply & storytelling hook preview */}
              <NarrativeSeedColumn studio={studio} />
            </div>
          </div>

          {/* Personal World Model & Life Story Pillars */}
          <PersonalWorldModel studio={studio} />
        </div>
      ) : (
        <div className="space-y-7">
          {/* Creative Gallery Wallet Deck */}
          <CreativeGalleryWallet studio={studio} />

          {/* Bottom Connection Dock: Laptop / Apple Photos / Google Drive */}
          <CloudSyncDock studio={studio} />
        </div>
      )}
    </div>
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/YouView.tsx', pageContent);
console.log('Updated YouView.tsx');
