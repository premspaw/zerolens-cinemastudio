import fs from 'fs';

const raw = fs.readFileSync('src/components/pages/MarketingStudio.jsx', 'utf8');
const lines = raw.split('\n');

// 1. Constants (Lines 14 to 167 + 417 to 446 + 466 to 520)
const constantsLinesPart1 = lines.slice(13, 167);
const constantsLinesPart2 = lines.slice(416, 446);
const constantsLinesPart3 = lines.slice(465, 520);

const constantsContent = `import React from 'react';
import { Utensils, Building, Stethoscope, Briefcase, Video, Sparkles } from 'lucide-react';

${constantsLinesPart1.join('\n')}

${constantsLinesPart2.join('\n')}

${constantsLinesPart3.join('\n')}

export {
  ENGINES,
  IMAGE_ENGINES,
  MARKETING_CAMPAIGN_TYPES,
  ADS_STUDIO_ENGINES,
  ADS_NICHES,
  ADS_TARGET_AUDIENCES,
  ADS_ASPECT_RATIOS,
  ADS_PROMPT_PRESETS,
  DURATION_OPTIONS,
  SEEDANCE_DURATION_OPTIONS,
  VEO_DURATION_OPTIONS,
  OMNI_DURATION_OPTIONS,
  SIZE_OPTIONS,
  QUALITY_OPTIONS,
  LOADING_MESSAGES_DEFAULT,
  LOADING_MESSAGES_REALESTATE,
  LOADING_MESSAGES,
  CATEGORIES,
  USD_TO_INR,
  getGenerateCostINR,
  TEMPLATES,
  VIDEO_CATEGORIES,
  VIDEO_TEMPLATES,
  LS_KEY
};
`;
fs.writeFileSync('src/components/marketing/marketingConstants.js', constantsContent);
console.log('Created marketingConstants.js');

// 2. DropUpSelect.jsx (Lines 168 to 415)
const dropUpLines = lines.slice(167, 415);
const dropUpContent = `import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronUp, ChevronDown, Check } from 'lucide-react';
import { cn } from '../../../lib/utils';

${dropUpLines.join('\n')}

export { DropUpSelect };
export default DropUpSelect;
`;
fs.writeFileSync('src/components/marketing/components/DropUpSelect.jsx', dropUpContent);
console.log('Created DropUpSelect.jsx');

// 3. CyclingLoadingText.jsx (Lines 447 to 464)
const cyclingLines = lines.slice(446, 464);
const cyclingContent = `import React from 'react';
import { LOADING_MESSAGES_DEFAULT } from '../marketingConstants';

${cyclingLines.join('\n')}

export { CyclingLoadingText };
export default CyclingLoadingText;
`;
fs.writeFileSync('src/components/marketing/components/CyclingLoadingText.jsx', cyclingContent);
console.log('Created CyclingLoadingText.jsx');

// 4. useMarketingStudio.js (Lines 521 to 2095)
const hookLines = lines.slice(520, 2095);

// Strip `export default function MarketingStudio({ initialWorkspace = 'marketing' }) {` from first line
const cleanedHookLines = hookLines.slice(1);

const returnedProperties = [
  'fileInputRef', 'adsFileInputRef', 'logoInputRef', 'firstFrameRef', 'lastFrameRef',
  'userProfile', 'currentUserId', 'userShorts', 'userCredits', 'isAdmin',
  'workspaceMode', 'setWorkspaceMode',
  'adsPrompt', 'setAdsPrompt',
  'adsNiche', 'setAdsNiche',
  'adsCustomNiche', 'setAdsCustomNiche',
  'adsAudience', 'setAdsAudience',
  'adsCustomAudience', 'setAdsCustomAudience',
  'adsAspectRatio', 'setAdsAspectRatio',
  'adsBatchSize', 'setAdsBatchSize',
  'adsEngine', 'setAdsEngine',
  'adsImages', 'setAdsImages',
  'adsIsUploading', 'setAdsIsUploading',
  'handleAdsFileUpload', 'handleAdsGenerate',
  'activeCategory', 'setActiveCategory',
  'templateTab', 'setTemplateTab',
  'activeVideoCategory', 'setActiveVideoCategory',
  'selectedTemplate', 'setSelectedTemplate',
  'referenceImages', 'setReferenceImages',
  'logoImage', 'setLogoImage',
  'isPostProcessing', 'setIsPostProcessing',
  'editInstruction', 'setEditInstruction',
  'showEditBar', 'setShowEditBar',
  'showSidePanel', 'setShowSidePanel',
  'panelTab', 'setPanelTab',
  'generateMode', 'setGenerateMode',
  'imageEngine', 'setImageEngine',
  'videoEngine', 'setVideoEngine',
  'videoDuration', 'setVideoDuration',
  'generateAudio', 'setGenerateAudio',
  'omniTask', 'setOmniTask',
  'imageFormat', 'setImageFormat',
  'imageCompression', 'setImageCompression',
  'imageBackground', 'setImageBackground',
  'pollMsg', 'setPollMsg',
  'firstFrame', 'setFirstFrame',
  'lastFrame', 'setLastFrame',
  'previewTemplateIdx', 'setPreviewTemplateIdx',
  'showPropertyDetails', 'setShowPropertyDetails',
  'isGenerating', 'setIsGenerating',
  'generatedImage', 'setGeneratedImage',
  'promptText', 'setPromptText',
  'selectedStyle', 'setSelectedStyle',
  'brandColors', 'setBrandColors',
  'isAnalyzing', 'setIsAnalyzing',
  'brandLogoPreview', 'setBrandLogoPreview',
  'zoomedImage', 'setZoomedImage',
  'zoomedIndex', 'setZoomedIndex',
  'inpaintOpen', 'setInpaintOpen',
  'upscalingItems', 'setUpscalingItems',
  'marketingCampaignType', 'setMarketingCampaignType',
  'showGeneratorPanel', 'setShowGeneratorPanel',
  'showTemplatePanel', 'setShowTemplatePanel',
  'customTemplates', 'setCustomTemplates',
  'showAddModal', 'setShowAddModal',
  'templatesLoading', 'setTemplatesLoading',
  'recipeData', 'setRecipeData',
  'quality', 'setQuality',
  'imageSize', 'setImageSize',
  'specialIngredients', 'setSpecialIngredients',
  'ingredientInput', 'setIngredientInput',
  'realEstateData', 'setRealEstateData',
  'medicalData', 'setMedicalData',
  'generationHistory', 'setGenerationHistory',
  'gallerySearch', 'setGallerySearch',
  'activeTag', 'setActiveTag',
  'isGeneratingPrompt', 'setIsGeneratingPrompt',
  'handleAddTemplate',
  'handleDeleteCustom',
  'handleUpscale',
  'handleTemplateSelect',
  'handleGeneratePrompt',
  'handleFileUpload',
  'handleBrandImage',
  'handleEditImage',
  'handleGenerate',
  'normalizeImageForOpenAI',
  'availableTemplates',
  'filteredTemplates'
];

const hookContent = `import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { GoogleGenAI } from "@google/genai";
import { useShorts } from '../../../hooks/useShorts';
import { useAppStore, inferStudioFolder } from '../../../store';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { buildSeedanceContentArray } from '../../cinemaStudio/SeedanceEngine';
import {
  ENGINES,
  IMAGE_ENGINES,
  MARKETING_CAMPAIGN_TYPES,
  ADS_STUDIO_ENGINES,
  ADS_NICHES,
  ADS_TARGET_AUDIENCES,
  ADS_ASPECT_RATIOS,
  ADS_PROMPT_PRESETS,
  DURATION_OPTIONS,
  SEEDANCE_DURATION_OPTIONS,
  VEO_DURATION_OPTIONS,
  OMNI_DURATION_OPTIONS,
  SIZE_OPTIONS,
  QUALITY_OPTIONS,
  LOADING_MESSAGES_DEFAULT,
  CATEGORIES,
  USD_TO_INR,
  getGenerateCostINR,
  TEMPLATES,
  VIDEO_CATEGORIES,
  VIDEO_TEMPLATES,
  LS_KEY
} from '../marketingConstants';

export function useMarketingStudio({ initialWorkspace = 'marketing' } = {}) {
${cleanedHookLines.join('\n')}

  return {
    ${returnedProperties.join(',\n    ')}
  };
}
`;
fs.writeFileSync('src/components/marketing/hooks/useMarketingStudio.js', hookContent);
console.log('Created useMarketingStudio.js');

// 5. MarketingGeneratorSidebar.jsx (Lines 2152 to 2862)
const sidebarLines = lines.slice(2151, 2862);
const sidebarContent = `import React from 'react';
import {
  Sparkles, Zap, Image as ImageIcon, Video, Layers, Upload, X, Loader2,
  Trash2, Wand2, Plus, Sliders
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../../lib/utils';
import {
  ENGINES,
  IMAGE_ENGINES,
  MARKETING_CAMPAIGN_TYPES,
  ADS_STUDIO_ENGINES,
  ADS_NICHES,
  ADS_TARGET_AUDIENCES,
  ADS_ASPECT_RATIOS,
  ADS_PROMPT_PRESETS,
  DURATION_OPTIONS,
  SEEDANCE_DURATION_OPTIONS,
  VEO_DURATION_OPTIONS,
  OMNI_DURATION_OPTIONS,
  SIZE_OPTIONS,
  QUALITY_OPTIONS
} from '../marketingConstants';
import { DropUpSelect } from './DropUpSelect';
import { CyclingLoadingText } from './CyclingLoadingText';

export function MarketingGeneratorSidebar({ studio }) {
  const {
    showGeneratorPanel, setShowGeneratorPanel,
    workspaceMode, setWorkspaceMode,
    generateMode, setGenerateMode,
    adsPrompt, setAdsPrompt,
    adsNiche, setAdsNiche,
    adsCustomNiche, setAdsCustomNiche,
    adsAudience, setAdsAudience,
    adsCustomAudience, setAdsCustomAudience,
    adsAspectRatio, setAdsAspectRatio,
    adsBatchSize, setAdsBatchSize,
    adsEngine, setAdsEngine,
    adsImages, setAdsImages,
    adsIsUploading,
    handleAdsGenerate,
    adsFileInputRef,
    referenceImages, setReferenceImages,
    fileInputRef,
    logoImage, setLogoImage,
    logoInputRef,
    marketingCampaignType, setMarketingCampaignType,
    promptText, setPromptText,
    recipeData, setRecipeData,
    realEstateData, setRealEstateData,
    medicalData, setMedicalData,
    specialIngredients, setSpecialIngredients,
    ingredientInput, setIngredientInput,
    imageEngine, setImageEngine,
    imageSize, setImageSize,
    quality, setQuality,
    firstFrame, setFirstFrame,
    lastFrame, setLastFrame,
    firstFrameRef, lastFrameRef,
    videoEngine, setVideoEngine,
    videoDuration, setVideoDuration,
    generateAudio, setGenerateAudio,
    omniTask, setOmniTask,
    isGenerating,
    isGeneratingPrompt,
    handleGeneratePrompt,
    handleGenerate,
    pollMsg,
    userCredits
  } = studio;

  return (
${sidebarLines.join('\n')}
  );
}
`;
fs.writeFileSync('src/components/marketing/components/MarketingGeneratorSidebar.jsx', sidebarContent);
console.log('Created MarketingGeneratorSidebar.jsx');

// 6. MarketingVaultGallery.jsx (Lines 2863 to 2969)
const galleryLines = lines.slice(2862, 2969);
const galleryContent = `import React from 'react';
import {
  Layers, HardDrive, Expand, Trash2, Pencil, ExternalLink, Play, Video,
  Image as ImageIcon, Loader2, Sparkles
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import { CyclingLoadingText } from './CyclingLoadingText';

export function MarketingVaultGallery({ studio }) {
  const {
    showTemplatePanel, setShowTemplatePanel,
    showGeneratorPanel, setShowGeneratorPanel,
    isGenerating,
    pollMsg,
    generationHistory, setGenerationHistory,
    setZoomedImage, setZoomedIndex,
    setInpaintOpen,
    imageSize,
    activeCategory
  } = studio;

  return (
${galleryLines.join('\n')}
  );
}
`;
fs.writeFileSync('src/components/marketing/components/MarketingVaultGallery.jsx', galleryContent);
console.log('Created MarketingVaultGallery.jsx');

// 7. MarketingTemplatesDrawer.jsx (Lines 2970 to 3200)
const templatesLines = lines.slice(2969, 3200);
const templatesContent = `import React from 'react';
import {
  Layers, Plus, X, Video, Image as ImageIcon, Sparkles, Utensils, Building,
  Briefcase, ZoomIn, Check
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  CATEGORIES,
  VIDEO_CATEGORIES,
  VIDEO_TEMPLATES
} from '../marketingConstants';

export function MarketingTemplatesDrawer({ studio }) {
  const {
    showTemplatePanel, setShowTemplatePanel,
    templateTab, setTemplateTab,
    activeVideoCategory, setActiveVideoCategory,
    activeCategory, setActiveCategory,
    gallerySearch, setGallerySearch,
    activeTag, setActiveTag,
    setShowAddModal,
    isAdmin,
    availableTemplates,
    filteredTemplates,
    selectedTemplate,
    handleTemplateSelect,
    setPreviewTemplateIdx
  } = studio;

  return (
${templatesLines.join('\n')}
  );
}
`;
fs.writeFileSync('src/components/marketing/components/MarketingTemplatesDrawer.jsx', templatesContent);
console.log('Created MarketingTemplatesDrawer.jsx');

// 8. MarketingModals.jsx (Lines 3201 to 3430)
const modalsLines = lines.slice(3200, 3430);
const modalsContent = `import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, ChevronLeft, ChevronRight, Check, HardDrive, ExternalLink, Trash2,
  Building, Utensils, Stethoscope, Briefcase, Sparkles, Video
} from 'lucide-react';
import { resolveUrl } from '../../../config/apiConfig';
import { InpaintEditor } from '../../common/InpaintEditor';
import { AddTemplateModal } from '../../pages/AddTemplateModal';
import { CATEGORIES } from '../marketingConstants';

export function MarketingModals({ studio }) {
  const {
    zoomedImage, setZoomedImage,
    zoomedIndex, setZoomedIndex,
    generationHistory, setGenerationHistory,
    upscalingItems,
    handleUpscale,
    previewTemplateIdx, setPreviewTemplateIdx,
    filteredTemplates,
    handleTemplateSelect,
    selectedTemplate,
    inpaintOpen, setInpaintOpen,
    currentUserId,
    showAddModal, setShowAddModal,
    activeCategory,
    handleAddTemplate
  } = studio;

  return (
    <>
${modalsLines.join('\n')}
    </>
  );
}
`;
fs.writeFileSync('src/components/marketing/components/MarketingModals.jsx', modalsContent);
console.log('Created MarketingModals.jsx');

// 9. MarketingStudio.jsx (Main Orchestrator)
const pageContent = `import React from 'react';
import { Layers, Wand2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useMarketingStudio } from '../marketing/hooks/useMarketingStudio';
import { MarketingGeneratorSidebar } from '../marketing/components/MarketingGeneratorSidebar';
import { MarketingVaultGallery } from '../marketing/components/MarketingVaultGallery';
import { MarketingTemplatesDrawer } from '../marketing/components/MarketingTemplatesDrawer';
import { MarketingModals } from '../marketing/components/MarketingModals';

export default function MarketingStudio({ initialWorkspace = 'marketing' }) {
  const studio = useMarketingStudio({ initialWorkspace });
  const {
    fileInputRef,
    adsFileInputRef,
    logoInputRef,
    firstFrameRef,
    lastFrameRef,
    handleFileUpload,
    handleAdsFileUpload,
    normalizeImageForOpenAI,
    setLogoImage,
    setFirstFrame,
    setLastFrame,
    showGeneratorPanel,
    setShowGeneratorPanel,
    showTemplatePanel,
    setShowTemplatePanel
  } = studio;

  return (
    <>
      {/* Hidden file inputs — at root so pointer-events/stacking context never blocks them */}
      <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*" multiple />
      <input type="file" ref={adsFileInputRef} onChange={handleAdsFileUpload} className="hidden" accept="image/*" multiple />
      <input
        type="file"
        ref={logoInputRef}
        className="hidden"
        accept="image/*"
        onChange={e => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = async ev => {
            const norm = await normalizeImageForOpenAI(ev.target.result);
            setLogoImage(norm);
          };
          r.readAsDataURL(f);
        }}
      />
      <input
        type="file"
        ref={firstFrameRef}
        className="hidden"
        accept="image/*"
        onChange={e => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = async ev => {
            const norm = await normalizeImageForOpenAI(ev.target.result);
            setFirstFrame(norm);
          };
          r.readAsDataURL(f);
        }}
      />
      <input
        type="file"
        ref={lastFrameRef}
        className="hidden"
        accept="image/*"
        onChange={e => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = async ev => {
            const norm = await normalizeImageForOpenAI(ev.target.result);
            setLastFrame(norm);
          };
          r.readAsDataURL(f);
        }}
      />

      <div className="h-full flex flex-col bg-[#0a0a0a] text-white overflow-hidden relative">
        {/* Mobile 3-Section Segmented View Switcher */}
        <div className="md:hidden flex items-center bg-black/95 border-b border-white/10 px-2 py-1.5 shrink-0 z-30">
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl w-full border border-white/10">
            {/* 1. Marketing (First) */}
            <button
              onClick={() => { setShowGeneratorPanel(true); setShowTemplatePanel(false); }}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                showGeneratorPanel && !showTemplatePanel ? "bg-[#c8f135] text-black shadow-lg" : "text-white/60 hover:text-white"
              )}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Studio</span>
            </button>

            {/* 2. Gallery (Middle) */}
            <button
              onClick={() => { setShowGeneratorPanel(false); setShowTemplatePanel(false); }}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                !showGeneratorPanel && !showTemplatePanel ? "bg-[#c8f135] text-black shadow-lg" : "text-white/60 hover:text-white"
              )}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Vault</span>
            </button>

            {/* 3. Templates (Last) */}
            <button
              onClick={() => { setShowGeneratorPanel(false); setShowTemplatePanel(true); }}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                showTemplatePanel ? "bg-[#c8f135] text-black shadow-lg" : "text-white/60 hover:text-white"
              )}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Templates</span>
            </button>
          </div>
        </div>

        {/* Desktop Split & Workspaces */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Section 1: Generator Sidebar (Left) */}
          <MarketingGeneratorSidebar studio={studio} />

          {/* Section 2: Center Gallery / Assets Vault */}
          <MarketingVaultGallery studio={studio} />

          {/* Section 3: Templates Drawer (Right Side Drawer) */}
          <MarketingTemplatesDrawer studio={studio} />
        </div>
      </div>

      {/* Modals & Lightboxes */}
      <MarketingModals studio={studio} />
    </>
  );
}
`;
fs.writeFileSync('src/components/pages/MarketingStudio.jsx', pageContent);
console.log('Updated src/components/pages/MarketingStudio.jsx');

