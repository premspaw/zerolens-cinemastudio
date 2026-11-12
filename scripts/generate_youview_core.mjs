import fs from 'fs';

const raw = fs.readFileSync('.temp_zeroedits_ref/components/YouView.tsx', 'utf8')
    .replace(/@\/lib\/zee-brain/g, '@zeroedits/lib/zee-brain')
    .replace(/@\/lib\/exif-gallery-organizer/g, '@zeroedits/lib/exif-gallery-organizer')
    .replace(/from "\.\/Pip"/g, 'from "@zeroedits/components/Pip"')
    .replace(/from "\.\/BrandIdentityPanel"/g, 'from "@zeroedits/components/BrandIdentityPanel"')
    .replace(/from "\.\/AppleDockNav"/g, 'from "@zeroedits/components/AppleDockNav"');

const lines = raw.split('\n');
console.log('Total lines:', lines.length);

// 1. Constants (Lines 75 to 113)
const constantsLines = lines.slice(74, 113);
const constantsContent = `import React from "react";
import {
  Lightbulb, User, Briefcase, Compass, Users, Heart
} from "lucide-react";
import { type HeaderTab } from "@zeroedits/components/AppleDockNav";
import { type LifeCategory } from "@zeroedits/lib/zee-brain";

${constantsLines.join('\n')}

export {
  LIFE_CATEGORIES,
  GALLERY_CATEGORIES,
  CATEGORY_ICONS,
  STORY_STARTERS
};
export type { YouViewProps };
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/youViewConstants.ts', constantsContent);
console.log('Created youViewConstants.ts');

// 2. useYouViewStudio.ts (Lines 114 to 1361)
const hookLines = lines.slice(113, 1361);
const cleanedHookLines = hookLines.slice(1); // skip 'export default function YouView({'

const returnedProps = [
  'brain',
  'activeSubTab', 'setActiveSubTab',
  'selectedPromptCategory', 'setSelectedPromptCategory',
  'memoryFilter', 'setMemoryFilter',
  'streamSearchQuery', 'setStreamSearchQuery',
  'selectedStreamItemId', 'setSelectedStreamItemId',
  'isListeningMic', 'setIsListeningMic',
  'micSeconds',
  'activeCaptureTab', 'setActiveCaptureTab',
  'inputStoryText', 'setInputStoryText',
  'isAnalyzingBrain',
  'activeWhatsAppMode', 'setActiveWhatsAppMode',
  'rawWhatsAppInput', 'setRawWhatsAppInput',
  'whatsAppDecodedTurns',
  'whatsAppDecodedBeats',
  'isDecodingWhatsApp',
  'isSyncingWhatsAppCloud',
  'selectedTurnIndex', 'setSelectedTurnIndex',
  'lastVoiceDecodedBeats',
  'customTopicInput', 'setCustomTopicInput',
  'isGeneratingTopic',
  'reelScanInput', 'setReelScanInput',
  'isScanningReel',
  'scanReelStep',
  'selectedWalletId', 'setSelectedWalletId',
  'activeWalletFilter', 'setActiveWalletFilter',
  'gallerySearchQuery', 'setGallerySearchQuery',
  'clickedMediaItem', 'setClickedMediaItem',
  'isExtractingExif',
  'exifProgress',
  'googleDriveLinkInput', 'setGoogleDriveLinkInput',
  'isSyncingGoogleDrive',
  'googleDriveSyncStatus',
  'partnerEmailInput', 'setPartnerEmailInput',
  'isSyncingPartner',
  'partnerSyncStatus',
  'whatsAppNumberInput', 'setWhatsAppNumberInput',
  'whatsAppApiKeyInput', 'setWhatsAppApiKeyInput',
  'isConnectingWhatsAppApi',
  'whatsAppApiStatus',
  'adminModeEnabled', 'setAdminModeEnabled',
  'editingName', 'setEditingName',
  'nameInput', 'setNameInput',
  'fileInputRef',
  'folderInputRef',
  'activeMemoryItem',
  'filteredStreamMemories',
  'activeStoryBeats',
  'cameraWallets',
  'aiWallets',
  'visibleItems',
  'handleFilesSelected',
  'handleToggleMic',
  'handleSaveSpokenMemory',
  'handleSaveTypedMemory',
  'handleDecodeWhatsAppRaw',
  'handleSyncLiveWhatsAppCloud',
  'handleScanLikedReel',
  'handleSyncGoogleDrive',
  'handleSyncPartnerPhotos',
  'handleConnectWhatsAppCloudApi',
  'handleStartWritingFromStory',
  'handleMoveMediaToFolder',
  'handleSaveEditedName'
];

const hookContent = `"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import {
  useZeeBrain,
  CATEGORY_META,
  buildScriptBeatsForStory,
  inferSubSegment,
  getDynamicZeeMemoryPrompt,
  type LifeCategory,
  type GalleryMediaItem,
  type ZeeMatchedVariables,
  type WhatsAppChatTurn,
  type WhatsAppScriptBeat,
  type MemoryBankItem,
} from "@zeroedits/lib/zee-brain";
import {
  analyzeFileMetadataForGallery,
  type SmartFolderType,
} from "@zeroedits/lib/exif-gallery-organizer";
import {
  LIFE_CATEGORIES,
  GALLERY_CATEGORIES,
  CATEGORY_ICONS,
  STORY_STARTERS,
  type YouViewProps
} from "../youViewConstants";

export function useYouViewStudio({
  userName = "Traveler",
  userRole = "Visual Explorer",
  onSwitchToTab,
  onSelectTopicForScript,
}: YouViewProps = {}) {
${cleanedHookLines.join('\n')}

  return {
    ${returnedProps.join(',\n    ')}
  };
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/hooks/useYouViewStudio.ts', hookContent);
console.log('Created useYouViewStudio.ts');

