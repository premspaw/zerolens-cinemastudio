const fs = require('fs');
const path = require('path');

const src = fs.readFileSync('src/components/pages/CarouselStudio.jsx', 'utf8').split('\n');

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. CarouselHeader.jsx (lines 1559 to 1589)
const headerBody = sliceLines(1559, 1589);
const headerContent = `import React from 'react';
import { CAROUSEL_CATEGORIES } from '../carouselConstants';

export function CarouselHeader({ studio }) {
  const {
    activeCategory,
    setActiveCategory,
  } = studio;

  return (
${headerBody}
  );
}
`;
fs.writeFileSync('src/components/carousel/components/CarouselHeader.jsx', headerContent);

// 2. CarouselChatSidebar.jsx (lines 1594 to 1929)
const chatBody = sliceLines(1594, 1929);
const chatContent = `import React from 'react';
import {
  Send,
  Loader2,
  RefreshCw,
  Sparkles,
  Bot,
  Settings2,
  Palette,
  Type,
  Image,
  Film,
  Diamond,
  Apple,
  Flame,
  Layers,
  Zap,
  Box,
  CircleDot,
  Monitor,
  Smartphone,
  Globe,
  Feather,
  Hexagon,
  Square,
  Triangle,
  Star,
  Crown,
  Gem,
  Focus,
  Aperture,
  Sun,
  Moon,
  ChevronDown,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  IMAGE_MODELS,
  DESIGN_SYSTEMS,
  ART_DIRECTIONS,
  DESIGN_INTENSITY,
  ICON_STYLES,
  TYPOGRAPHY_SYSTEMS,
} from '../carouselConstants';

export function CarouselChatSidebar({ studio }) {
  const {
    imageEngine,
    setImageEngine,
    showSettings,
    setShowSettings,
    artDirection,
    setArtDirection,
    designIntensity,
    setDesignIntensity,
    iconStyle,
    setIconStyle,
    typographyStyle,
    setTypographyStyle,
    useBrandVoice,
    setUseBrandVoice,
    brandVoice,
    messages,
    generating,
    progressText,
    progressStep,
    progressTotal,
    input,
    setInput,
    handleSubmit,
    handleKeyDown,
    chatEndRef,
  } = studio;

  return (
${chatBody}
  );
}
`;
fs.writeFileSync('src/components/carousel/components/CarouselChatSidebar.jsx', chatContent);

// 3. CarouselPreviewPanel.jsx (lines 1936 to 2362)
const previewBody = sliceLines(1936, 2362);
const previewContent = `import React from 'react';
import {
  Download,
  Edit3,
  Maximize2,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  RefreshCw,
  Loader2,
  CheckCircle2,
  EyeOff,
  Flame,
  Target,
} from 'lucide-react';
import { cn } from '../../../lib/utils';

export function CarouselPreviewPanel({ studio }) {
  const {
    carouselData,
    slideImages,
    activeSlide,
    setActiveSlide,
    activeImg,
    hasImages,
    generating,
    progressText,
    progressStep,
    progressTotal,
    cancelGeneration,
    handleRetry,
    pendingApproval,
    handleApproveAllGpt,
    handleRegenerateAllGpt,
    currentQuality,
    editingSlide,
    setEditingSlide,
    slideForm,
    setSlideForm,
    handleSaveSlideEdit,
    handleRegenerateSlideImage,
    downloadAll,
    downloadCurrent,
    userProfile,
    showSlideEditor,
    setShowSlideEditor,
    editSlideHeadline,
    setEditSlideHeadline,
    editSlideSubheadline,
    setEditSlideSubheadline,
    editSlideBody,
    setEditSlideBody,
    editSlideDesign,
    setEditSlideDesign,
    saveSlideEdit,
    gptQueue,
    isGenerating,
    regenerateWithEditedPrompt,
    editingPrompt,
    setEditingPrompt,
    regenerateSlide,
    approveGptImages,
    rejectGptImages,
    setLightboxSlide,
  } = studio;

  return (
    <div className=\"flex-1 flex flex-col overflow-hidden\">
${previewBody}
    </div>
  );
}
`;
fs.writeFileSync('src/components/carousel/components/CarouselPreviewPanel.jsx', previewContent);

// 4. CarouselEmptyTemplates.jsx (lines 2366 to 2555)
const emptyBody = sliceLines(2366, 2555);
const emptyContent = `import React from 'react';
import { Sparkles, ArrowRight, Layers } from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  CAROUSEL_TYPES,
  CATEGORY_PRESETS,
} from '../carouselConstants';

export function CarouselEmptyTemplates({ studio }) {
  const {
    activeCategory,
    handleSelectType,
    handleSelectPreset,
    selectType,
    applyPreset,
  } = studio;

  return (
${emptyBody}
  );
}
`;
fs.writeFileSync('src/components/carousel/components/CarouselEmptyTemplates.jsx', emptyContent);

console.log('Successfully written clean Carousel subcomponents!');

