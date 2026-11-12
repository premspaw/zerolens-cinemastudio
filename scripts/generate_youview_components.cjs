const fs = require('fs');
const esbuild = require('esbuild');

const src = fs.readFileSync('.temp_zeroedits_ref/components/YouView.tsx', 'utf8').split('\n');

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 4. NarrativeSeedColumn (1822 - 1991)
const narrativeBody = sliceLines(1822, 1991);
const narrativeFile = `import React from "react";
import { Sparkles, ArrowRight, Wand2 } from "lucide-react";
import Pip from "../../components/Pip";
import { CATEGORY_META } from "@zeroedits/lib/zee-brain";

export function NarrativeSeedColumn({ studio }: { studio: any }) {
  const {
    brain,
    isAnalyzingBrain,
    activeStreamItem,
    activeItemPrompt,
    customTopicInput,
    setCustomTopicInput,
    isGeneratingTopic,
    starterTopics,
    handleSelectStarterPrompt,
    handleGenerateCustomTopic,
    onSelectTopicForScript,
    onSwitchToTab,
    selectedTurnIndex,
    setSelectedTurnIndex,
    lastVoiceDecodedBeats,
    whatsAppDecodedBeats,
    handleStartWritingFromStory,
  } = studio;

  return (
${narrativeBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/NarrativeSeedColumn.tsx', narrativeFile);

// 5. PersonalWorldModel (1995 - 2131)
const worldModelBody = sliceLines(1995, 2131);
const worldModelFile = `import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, ArrowRight, Check, X, Shield, RefreshCw } from "lucide-react";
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
    newPillarInput,
    setNewPillarInput,
    selectedCategoryForPillar,
    setSelectedCategoryForPillar,
    handleAddPillar,
    handleRemovePillar,
  } = studio;

  return (
    <div className="space-y-7">
${worldModelBody}
    </div>
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/PersonalWorldModel.tsx', worldModelFile);

// 6. CreativeGalleryWallet (2143 - 2844)
const galleryBody = sliceLines(2143, 2844);
const galleryFile = `import React from "react";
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
} from "lucide-react";

export function CreativeGalleryWallet({ studio }: { studio: any }) {
  const {
    brain,
    cameraWallets,
    aiWallets,
    selectedWalletId,
    setSelectedWalletId,
    activeWalletFilter,
    setActiveWalletFilter,
    gallerySearchQuery,
    setGallerySearchQuery,
    visibleItems,
    selectedSpotlightItem,
    setSelectedSpotlightItem,
    handleMoveItemToWallet,
    onSwitchToTab,
    isExtractingExif,
    exifProgress,
    activeWallet,
    formatDateShort,
  } = studio;

  return (
    <div className="space-y-7">
${galleryBody}
    </div>
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/CreativeGalleryWallet.tsx', galleryFile);

// 7. CloudSyncDock (2847 - 3075)
const dockBody = sliceLines(2847, 3075);
const dockFile = `import React from "react";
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
} from "lucide-react";

export function CloudSyncDock({ studio }: { studio: any }) {
  const {
    isDraggingOverGallery,
    setIsDraggingOverGallery,
    handleFilesSelected,
    fileInputRef,
    folderInputRef,
    gDriveInput,
    setGDriveInput,
    isSyncingGDrive,
    partnerEmailInput,
    setPartnerEmailInput,
    isSyncingPartner,
    waUserPhone,
    setWaUserPhone,
    setInputChannel,
    setActiveSubTab,
    setSyncSuccessMessage,
    syncSuccessMessage,
    waSetup,
    handleSyncGoogleDrive,
    handleSyncPartnerPhotos,
  } = studio;

  return (
${dockBody}
  );
}
`;
fs.writeFileSync('src/features/ZeroEdits/views/youview/components/CloudSyncDock.tsx', dockFile);

console.log('Successfully generated the 4 subcomponents!');

