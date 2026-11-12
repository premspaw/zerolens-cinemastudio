import fs from 'fs';

const content = fs.readFileSync('./src/components/cinemaStudio/SidePanel.jsx', 'utf8');
const lines = content.split('\n');

// Internal logic starts at line 227 (index 226) and ends at line 2509 (index 2508)
const logicLines = lines.slice(226, 2509);

const topLevelVars = new Set();
for (let i = 0; i < logicLines.length; i++) {
  const line = logicLines[i];
  let m = line.match(/^  (?:const|let)\s+\[([^\]]+)\]\s*=/);
  if (m) {
    m[1].split(',').forEach(x => {
      const v = x.trim().split('=')[0].trim();
      if (v && /^[a-zA-Z0-9_$]+$/.test(v)) topLevelVars.add(v);
    });
    continue;
  }
  m = line.match(/^  (?:const|let)\s+\{([^}]+)\}\s*=/);
  if (m) {
    m[1].split(',').forEach(x => {
      const parts = x.trim().split(':');
      const v = (parts[1] || parts[0]).trim().split('=')[0].trim();
      if (v && /^[a-zA-Z0-9_$]+$/.test(v)) topLevelVars.add(v);
    });
    continue;
  }
  m = line.match(/^  (?:const|let)\s+([a-zA-Z0-9_$]+)\s*=/);
  if (m) {
    if (/^[a-zA-Z0-9_$]+$/.test(m[1])) topLevelVars.add(m[1]);
    continue;
  }
  m = line.match(/^  function\s+([a-zA-Z0-9_$]+)\s*\(/);
  if (m) {
    if (/^[a-zA-Z0-9_$]+$/.test(m[1])) topLevelVars.add(m[1]);
    continue;
  }
}

// Add computed previews
topLevelVars.add('firstPreview');
topLevelVars.add('lastPreview');
topLevelVars.add('currentRefVideo');

console.log('Top level vars detected:', topLevelVars.size);

const header = `import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { getApiUrl, resolveUrl } from '../../../../config/apiConfig';
import { useAppStore } from '../../../../store';
import { resolveBlobToBase64 } from '../../SeedanceEngine';
import { calculateEngineCredits } from '../../../../config/shortsConfig';

export function useSidePanelState(props) {
  const {
    isOpen,
    onClose,
    inlineMode = false,
    activeEngine,
    setActiveEngine,
    activeTab,
    setActiveTab,
    panelTab = 'omni',
    setPanelTab,
    firstFrameImage,
    firstFramePreview,
    lastFrameImage,
    lastFramePreview,
    setFirstFrameImage,
    setFirstFramePreview,
    setLastFrameImage,
    setLastFramePreview,
    omniFirstFrameImage,
    omniFirstFramePreview,
    omniLastFrameImage,
    omniLastFramePreview,
    omniRefImages = ['', '', '', '', ''],
    omniRefPreviews = ['', '', '', '', ''],
    setOmniRefImages,
    setOmniRefPreviews,
    setOmniFirstFrameImage,
    setOmniFirstFramePreview,
    setOmniLastFrameImage,
    setOmniLastFramePreview,
    omniMultiImages: propOmniMultiImages,
    setOmniMultiImages: propSetOmniMultiImages,
    omniMultiVideos: propOmniMultiVideos,
    setOmniMultiVideos: propSetOmniMultiVideos,
    omniRefVideoPreview: propOmniRefVideoPreview,
    setOmniRefVideoPreview: propSetOmniRefVideoPreview,
    omniRefVideoDuration = 0,
    setOmniRefVideoDuration,
    handleFileUpload,
    setUploadTarget,
    handleClearRef,
    fileInputRef,
    duration = 6,
    setDuration,
    aspectRatio = '16:9',
    setAspectRatio,
    resolution = '720p',
    setResolution,
    generateAudio = false,
    setGenerateAudio,
    omniTask = 'auto',
    setOmniTask,
    showRefBoard,
    setShowRefBoard,
    promptText = '',
    setPromptText,
    omniPromptText = '',
    setOmniPromptText,
    handleGenerate,
    isBusy = false,
    activeJobsCount = 0,
    maxConcurrent = 4,
    userCredits: propUserCredits,
    requiredCredits = 10,
    canGenerate = true,
    allRefItems = [],
    gallery = [],
    motionSubjectImage: propMotionSubjectImage,
    setMotionSubjectImage: propSetMotionSubjectImage,
    motionSubjectPreview: propMotionSubjectPreview,
    setMotionSubjectPreview: propSetMotionSubjectPreview,
    motionRefVideo: propMotionRefVideo,
    setMotionRefVideo: propSetMotionRefVideo,
    motionRefVideoPreview: propMotionRefVideoPreview,
    setMotionRefVideoPreview: propSetMotionRefVideoPreview,
    motionRefVideoDuration: propMotionRefVideoDuration = 5,
    setMotionRefVideoDuration: propSetMotionRefVideoDuration,
    motionMode: propMotionMode = 'std',
    setMotionMode: propSetMotionMode,
    characterOrientation: propCharacterOrientation = 'video',
    setCharacterOrientation: propSetCharacterOrientation,
    backgroundSource: propBackgroundSource = 'input_video',
    setBackgroundSource: propSetBackgroundSource,
    extensionSourceVideo: propExtensionSourceVideo,
    setExtensionSourceVideo: propSetExtensionSourceVideo,
    extensionDuration: propExtensionDuration = 4,
    setExtensionDuration: propSetExtensionDuration,
    extensionPrompt: propExtensionPrompt = '',
    setExtensionPrompt: propSetExtensionPrompt,
    handleExtensionGenerate: propHandleExtensionGenerate,
    handleOmniEditGenerate: propHandleOmniEditGenerate
  } = props;
`;

const body = logicLines.join('\n');

const previewsCalculation = `
  const firstPreview = (panelTab === 'omni' ? omniFirstFramePreview : (panelTab === 'seedance' || panelTab === 'seedance-2.5') ? (seedanceFirstFrame || firstFramePreview) : firstFramePreview) || firstFrameImage || omniFirstFrameImage;
  const lastPreview = (panelTab === 'omni' ? (omniLastFramePreview || omniRefPreviews[1]) : (panelTab === 'seedance' || panelTab === 'seedance-2.5') ? (seedanceLastFrame || lastFramePreview) : lastFramePreview) || lastFrameImage || omniLastFrameImage;
  const currentRefVideo = videoPreview || propOmniRefVideoPreview;
`;

const returnStatement = `
  return {
${Array.from(topLevelVars).sort().map(v => `    ${v},`).join('\n')}
    userCredits,
    startFrameInputRef,
    endFrameInputRef,
    videoInputRef,
    motionImageInputRef,
    remixImageInputRef,
    motionVideoInputRef
  };
}
`;

fs.writeFileSync('./src/components/cinemaStudio/sidepanel/hooks/useSidePanelState.js', header + body + previewsCalculation + returnStatement, 'utf8');
console.log('Successfully wrote src/components/cinemaStudio/sidepanel/hooks/useSidePanelState.js');
