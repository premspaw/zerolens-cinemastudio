const fs = require('fs');

const src = fs.readFileSync('src/components/pages/CarouselStudio.jsx', 'utf8').split('\n');

function sliceLines(start, end) {
  return src.slice(start - 1, end).join('\n');
}

// 1. CarouselHeader.jsx (lines 1558 to 1592)
const headerBody = sliceLines(1558, 1592);
const headerContent = `import React from 'react';
import { Sparkles } from 'lucide-react';
import { CAROUSEL_CATEGORIES } from '../carouselConstants';

export function CarouselHeader({ studio }) {
  const {
    activeCategory,
    setActiveCategory,
  } = studio;

  return (
    <>
${headerBody}
    </>
  );
}
`;
fs.writeFileSync('src/components/carousel/components/CarouselHeader.jsx', headerContent);

// 2. CarouselChatSidebar.jsx (lines 1593 to 1930)
const chatBody = sliceLines(1593, 1930);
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

// 3. CarouselPreviewPanel.jsx (lines 1931 to 2220)
const previewBody = sliceLines(1931, 2220);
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
import { CarouselSlideEditorModal } from './CarouselSlideEditorModal';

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
  } = studio;

  return (
${previewBody}
  );
}
`;
fs.writeFileSync('src/components/carousel/components/CarouselPreviewPanel.jsx', previewContent);

// 4. CarouselSlideEditorModal.jsx (lines 2222 to 2368)
const modalBody = sliceLines(2222, 2368);
const modalContent = `import React from 'react';
import { X, Check, RefreshCw, Loader2, Sparkles } from 'lucide-react';

export function CarouselSlideEditorModal({ studio }) {
  const {
    editingSlide,
    setEditingSlide,
    slideForm,
    setSlideForm,
    handleSaveSlideEdit,
    handleRegenerateSlideImage,
    generating,
  } = studio;

  if (!editingSlide) return null;

  return (
${modalBody}
  );
}
`;
fs.writeFileSync('src/components/carousel/components/CarouselSlideEditorModal.jsx', modalContent);

// 5. CarouselEmptyTemplates.jsx (lines 2370 to 2560)
const emptyBody = sliceLines(2370, 2560);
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
  } = studio;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-8 max-w-6xl mx-auto w-full">
${emptyBody}
    </div>
  );
}
`;
fs.writeFileSync('src/components/carousel/components/CarouselEmptyTemplates.jsx', emptyContent);

console.log('Successfully written all 5 Carousel subcomponents!');

