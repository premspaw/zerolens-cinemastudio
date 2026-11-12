import fs from 'fs';

const raw = fs.readFileSync('src/components/pages/DirectorAgentPage.jsx', 'utf8');
const lines = raw.split('\n');

// 1. Hook useDirectorStudio.js
// Lines 294 to 1957 (0-indexed 293 to 1957)
const hookCodeLines = lines.slice(293, 1958);

const hookReturnProps = [
    'userProfile', 'userId', 'refreshShorts', 'getApiKey',
    'projectName', 'setProjectName',
    'videoDuration', 'setVideoDuration',
    'aspectRatio', 'setAspectRatio',
    'resolution', 'setResolution',
    'visualStyle', 'setVisualStyle',
    'videoGoal', 'setVideoGoal',
    'selectedDirector', 'setSelectedDirector',
    'scriptText', 'setScriptText',
    'dialogueText', 'setDialogueText',
    'scriptTab', 'setScriptTab',
    'isAutoExtracting',
    'selectedEngine', 'setSelectedEngine',
    'selectedAiModel', 'setSelectedAiModel',
    'mainViewMode', 'setMainViewMode',
    'conceptCategoryFilter', 'setConceptCategoryFilter',
    'selectedImageEngine', 'setSelectedImageEngine',
    'isBatchGeneratingSheets',
    'activeLightboxImage', 'setActiveLightboxImage',
    'conceptSheets', 'setConceptSheets',
    'showVibeDirector', 'setShowVibeDirector',
    'vibeMessages', 'setVibeMessages',
    'vibeInput', 'setVibeInput',
    'isVibeDirecting',
    'polishingShotIndex',
    'showScriptModal', 'setShowScriptModal',
    'scriptIdeaInput', 'setScriptIdeaInput',
    'isGeneratingScript',
    'scriptFileInputRef',
    'vibeChatEndRef',
    'characters', 'setCharacters',
    'activeCharacterIndex', 'setActiveCharacterIndex',
    'handleAddCharacter', 'handleRemoveCharacter', 'handleUpdateCharacter',
    'wardrobeRef', 'setWardrobeRef',
    'propRef', 'setPropRef',
    'locationRef', 'setLocationRef',
    'firstFrameRef', 'setFirstFrameRef',
    'galleryPickerType', 'setGalleryPickerType',
    'handleClearAnchors',
    'handleAutoExtractFromScript',
    'scenes', 'setScenes',
    'activeSceneTab', 'setActiveSceneTab',
    'isOrchestrating',
    'orchestratorStep',
    'shots', 'setShots',
    'activeShotIndex', 'setActiveShotIndex',
    'isPlayingSequence', 'setIsPlayingSequence',
    'sequenceIndex', 'setSequenceIndex',
    'sequenceVideoRef',
    'memory', 'setMemory',
    'showMemoryPanel', 'setShowMemoryPanel',
    'newMemoryNote', 'setNewMemoryNote',
    'sessionReady',
    'handleAddMemory', 'handleDeleteMemory',
    'handleApplyPreset',
    'isAnalyzingVision',
    'handleImageUpload',
    'handleGenerateConceptSheet', 'handleBatchGenerateSheets',
    'handleSheetImageUpload', 'handleUpdateSheet', 'handleRemoveSheet', 'handleAddCustomSheet', 'handleApplySheetAsAnchor',
    'handleScriptFileUpload', 'handleGenerateScriptWithAstra',
    'handleSendVibeMessage', 'handlePolishShotWithAstra', 'handleShotMotionChange',
    'handleOrchestrate', 'handleAddScene', 'handleAddShotToActiveScene', 'handleAddShotToScene', 'handleUpdateScene',
    'handleGenerateShot', 'handleExtendShot', 'handlePlaySequence', 'handleSequenceEnded',
    'generatedClips'
];

const hookContent = `import { useState, useRef, useEffect, useCallback } from 'react';
import { useAppStore } from '../../store';
import { supabase } from '../../lib/supabase';
import { useShorts } from '../../hooks/useShorts';
import { getApiUrl, resolveUrl } from '../../config/apiConfig';
import {
    HERMES_API,
    DIRECTORS,
    VISUAL_STYLES,
    AI_DIRECTOR_MODELS,
    COMMERCIAL_PRESETS,
    captureVideoLastFrame
} from '../directorConstants';

export function useDirectorStudio() {
${hookCodeLines.join('\n')}

    return {
        ${hookReturnProps.join(',\n        ')}
    };
}
`;

fs.writeFileSync('src/components/director/hooks/useDirectorStudio.js', hookContent);
console.log('Created useDirectorStudio.js');

// 2. DirectorHeader.jsx (Lines 1963 to 2154)
const headerLines = lines.slice(1962, 2154);
const headerContent = `import React from 'react';
import { Film, Clapperboard, Image as ImageIcon, Plus, Bot, Play, Sparkles, Layers } from 'lucide-react';
import { cn } from '../../lib/utils';
import { AI_DIRECTOR_MODELS } from './directorConstants';

export function DirectorHeader({ studio }) {
    const {
        projectName, setProjectName,
        mainViewMode, setMainViewMode,
        shots,
        conceptSheets,
        scenes,
        activeSceneTab, setActiveSceneTab,
        handleAddScene,
        conceptCategoryFilter, setConceptCategoryFilter,
        selectedAiModel, setSelectedAiModel,
        generatedClips,
        handlePlaySequence,
        showVibeDirector, setShowVibeDirector,
        showMemoryPanel, setShowMemoryPanel,
        memory
    } = studio;

    return (
${headerLines.join('\n')}
    );
}
`;
fs.writeFileSync('src/components/director/DirectorHeader.jsx', headerContent);
console.log('Created DirectorHeader.jsx');

// 3. ProductionDeckPanel.jsx (Lines 2160 to 2950)
const deckLines = lines.slice(2159, 2950);
const deckContent = `import React from 'react';
import {
    Wand2, FileText, Settings2, Sparkles, Loader2, User, Plus, Trash2,
    UploadCloud, Shirt, Package, MapPin, Clapperboard, X, Check, Image as ImageIcon
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl } from '../../config/apiConfig';
import { DIRECTORS, VISUAL_STYLES, COMMERCIAL_PRESETS } from './directorConstants';

export function ProductionDeckPanel({ studio }) {
    const {
        selectedDirector, setSelectedDirector,
        scriptTab, setScriptTab,
        scriptText, setScriptText,
        dialogueText, setDialogueText,
        setShowScriptModal,
        scriptFileInputRef,
        handleScriptFileUpload,
        videoDuration, setVideoDuration,
        aspectRatio, setAspectRatio,
        resolution, setResolution,
        visualStyle, setVisualStyle,
        videoGoal, setVideoGoal,
        characters, setCharacters,
        activeCharacterIndex, setActiveCharacterIndex,
        handleAddCharacter, handleRemoveCharacter, handleUpdateCharacter,
        wardrobeRef, setWardrobeRef,
        propRef, setPropRef,
        locationRef, setLocationRef,
        firstFrameRef, setFirstFrameRef,
        setGalleryPickerType,
        handleClearAnchors,
        handleAutoExtractFromScript,
        isAutoExtracting,
        isAnalyzingVision,
        handleImageUpload,
        isOrchestrating,
        orchestratorStep,
        handleOrchestrate
    } = studio;

    return (
${deckLines.join('\n')}
    );
}
`;
fs.writeFileSync('src/components/director/ProductionDeckPanel.jsx', deckContent);
console.log('Created ProductionDeckPanel.jsx');

// 4. ConceptSheetsStudio.jsx (Lines 2958 to 3399)
const conceptLines = lines.slice(2957, 3399);
const conceptContent = `import React from 'react';
import {
    Image as ImageIcon, Sparkles, Plus, Loader2, LayoutGrid, User, MapPin, Box, Layers,
    Maximize2, RefreshCw, Trash2, Check, Video, Clapperboard
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl } from '../../config/apiConfig';

export function ConceptSheetsStudio({ studio }) {
    const {
        conceptSheets,
        conceptCategoryFilter, setConceptCategoryFilter,
        selectedImageEngine, setSelectedImageEngine,
        isBatchGeneratingSheets,
        handleBatchGenerateSheets,
        handleAddCustomSheet,
        handleRemoveSheet,
        handleUpdateSheet,
        handleGenerateConceptSheet,
        handleSheetImageUpload,
        handleApplySheetAsAnchor,
        setActiveLightboxImage
    } = studio;

    return (
${conceptLines.join('\n')}
    );
}
`;
fs.writeFileSync('src/components/director/ConceptSheetsStudio.jsx', conceptContent);
console.log('Created ConceptSheetsStudio.jsx');

// 5. StoryboardGrid.jsx (Lines 3402 to 3784)
const storyboardLines = lines.slice(3401, 3784);
const storyboardContent = `import React from 'react';
import {
    Play, X, Clapperboard, Plus, Loader2, Sparkles, Trash2, Sparkle, RefreshCw,
    Maximize2, CornerDownRight, Volume2, ShieldCheck, Video, Split, Film, Check, ArrowRight
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl } from '../../config/apiConfig';
import { COMMERCIAL_PRESETS } from './directorConstants';

export function StoryboardGrid({ studio }) {
    const {
        isPlayingSequence, setIsPlayingSequence,
        generatedClips,
        sequenceIndex, setSequenceIndex,
        sequenceVideoRef,
        handleSequenceEnded,
        shots,
        activeSceneTab,
        scenes,
        handleUpdateScene,
        handleApplyPreset,
        handleGenerateShot,
        handleExtendShot,
        handlePolishShotWithAstra,
        polishingShotIndex,
        handleShotMotionChange,
        handleAddShotToActiveScene,
        setActiveLightboxImage,
        setShots
    } = studio;

    return (
${storyboardLines.join('\n')}
    );
}
`;
fs.writeFileSync('src/components/director/StoryboardGrid.jsx', storyboardContent);
console.log('Created StoryboardGrid.jsx');

// 6. DirectorSidePanels.jsx (Astra Co-pilot lines 3788-3928, Memory lines 3931-3982)
const vibeLines = lines.slice(3787, 3928);
const memoryLines = lines.slice(3930, 3982);
const sidePanelsContent = `import React from 'react';
import { Sparkles, X, Loader2, Send, Layers } from 'lucide-react';
import { cn } from '../../lib/utils';

export function DirectorSidePanels({ studio }) {
    const {
        showVibeDirector, setShowVibeDirector,
        vibeMessages,
        isVibeDirecting,
        vibeInput, setVibeInput,
        handleSendVibeMessage,
        vibeChatEndRef,
        activeSceneTab,
        shots,
        activeShotIndex,
        showMemoryPanel, setShowMemoryPanel,
        memory,
        newMemoryNote, setNewMemoryNote,
        handleAddMemory,
        handleDeleteMemory
    } = studio;

    return (
        <>
            {showVibeDirector && (
${vibeLines.join('\n')}
            )}

            {showMemoryPanel && (
${memoryLines.join('\n')}
            )}
        </>
    );
}
`;
fs.writeFileSync('src/components/director/DirectorSidePanels.jsx', sidePanelsContent);
console.log('Created DirectorSidePanels.jsx');

// 7. DirectorModals.jsx (Lines 3985 to 4235)
const modalLines = lines.slice(3985, 4235);
const modalsContent = `import React from 'react';
import { Sparkles, X, Loader2, ImageIcon, Download, User, MapPin, Box, Clapperboard } from 'lucide-react';
import { cn } from '../../lib/utils';
import { resolveUrl } from '../../config/apiConfig';
import { AI_DIRECTOR_MODELS, DIRECTORS } from './directorConstants';
import { AssetsLibrary } from '../panels/AssetsLibrary';

export function DirectorModals({ studio }) {
    const {
        showScriptModal, setShowScriptModal,
        selectedAiModel, setSelectedAiModel,
        selectedDirector, setSelectedDirector,
        scriptIdeaInput, setScriptIdeaInput,
        videoDuration,
        aspectRatio,
        isGeneratingScript,
        handleGenerateScriptWithAstra,
        galleryPickerType, setGalleryPickerType,
        setCharacters,
        activeCharacterIndex,
        setWardrobeRef,
        setPropRef,
        setLocationRef,
        setFirstFrameRef,
        activeLightboxImage, setActiveLightboxImage
    } = studio;

    return (
        <>
${modalLines.join('\n')}
        </>
    );
}
`;
fs.writeFileSync('src/components/director/DirectorModals.jsx', modalsContent);
console.log('Created DirectorModals.jsx');

// 8. Modularized DirectorAgentPage.jsx
const newPageContent = `import React from 'react';
import { useDirectorStudio } from '../director/hooks/useDirectorStudio';
import { DirectorHeader } from '../director/DirectorHeader';
import { ProductionDeckPanel } from '../director/ProductionDeckPanel';
import { ConceptSheetsStudio } from '../director/ConceptSheetsStudio';
import { StoryboardGrid } from '../director/StoryboardGrid';
import { DirectorSidePanels } from '../director/DirectorSidePanels';
import { DirectorModals } from '../director/DirectorModals';

export default function DirectorAgentPage() {
    const studio = useDirectorStudio();

    return (
        <div className="h-full flex flex-col bg-[#06060c] text-white overflow-hidden select-none font-sans">
            {/* Top Bar Navigation */}
            <DirectorHeader studio={studio} />

            {/* Main Split Workspace */}
            <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden relative">
                {/* Left Panel: Production Deck & Continuity Locks */}
                <ProductionDeckPanel studio={studio} />

                {/* Center / Right: Storyboard Deck or Visual Concept Sheets */}
                <main className="flex-1 flex flex-col min-w-0 bg-[#06060e] relative overflow-hidden">
                    {studio.mainViewMode === 'concept_sheets' ? (
                        <ConceptSheetsStudio studio={studio} />
                    ) : (
                        <StoryboardGrid studio={studio} />
                    )}
                </main>

                {/* Drawers: Astra AI Co-Director & Visual Memory Panel */}
                <DirectorSidePanels studio={studio} />
            </div>

            {/* All Popups & Modals */}
            <DirectorModals studio={studio} />
        </div>
    );
}
`;

fs.writeFileSync('src/components/pages/DirectorAgentPage.jsx', newPageContent);
console.log('Updated DirectorAgentPage.jsx');

