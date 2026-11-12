import React from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import DeckScriptSection from './components/DeckScriptSection';
import DeckContinuityAnchors from './components/DeckContinuityAnchors';
import DeckOrchestrateFooter from './components/DeckOrchestrateFooter';

export function ProductionDeckPanel({ studio }) {
    const {
        deckOpen, setDeckOpen,
        scriptText, setScriptText,
        dialogueText, setDialogueText,
        scriptTab, setScriptTab,
        selectedDirector, setSelectedDirector,
        visualStyle, setVisualStyle,
        characters, activeCharacterIndex, setActiveCharacterIndex,
        handleAddCharacter, handleRemoveCharacter, handleUpdateCharacter,
        locationRef, setLocationRef,
        wardrobeRef, setWardrobeRef,
        propRef, setPropRef,
        firstFrameRef, setFirstFrameRef,
        resolution, setResolution,
        aspectRatio, setAspectRatio,
        videoDuration, setVideoDuration,
        selectedEngine, setSelectedEngine,
        isOrchestrating, orchestratorStep,
        handleOrchestrate,
        handleClearAnchors,
        isAnalyzingVision,
        analyzeAnchorImageWithVision,
        syncConceptSheetsFromStory,
        setShowScriptModal,
        scriptFileInputRef,
        handleScriptFileUpload,
        handleAutoExtractFromScript,
        isAutoExtracting,
        handleImageUpload,
    } = studio;

    return (
        <aside
            className={cn(
                "fixed top-14 bottom-0 left-0 z-30 transition-all duration-300 ease-in-out border-r border-[#2A2E3D] bg-[#0A0B0E] flex flex-col font-['Poppins',sans-serif]",
                deckOpen ? "w-[360px] translate-x-0 shadow-2xl" : "w-0 -translate-x-full border-r-0 pointer-events-none"
            )}
        >
            {/* Collapse toggle tab on the edge */}
            <button
                type="button"
                onClick={() => setDeckOpen(!deckOpen)}
                className="absolute -right-7 top-6 z-40 w-7 h-12 bg-[#14161D] border-y border-r border-[#2A2E3D] rounded-r-xl flex items-center justify-center text-[#D5FF40] hover:text-white pointer-events-auto shadow-md cursor-pointer transition-colors"
                title={deckOpen ? "Hide Production Deck" : "Open Production Deck"}
            >
                <ChevronRight className={cn("w-3.5 h-3.5 transition-transform duration-300", deckOpen && "rotate-180")} />
            </button>

            {/* Top Script & Dialogues Section */}
            <DeckScriptSection
                selectedDirector={selectedDirector}
                setSelectedDirector={setSelectedDirector}
                scriptTab={scriptTab}
                setScriptTab={setScriptTab}
                scriptText={scriptText}
                setScriptText={setScriptText}
                dialogueText={dialogueText}
                setDialogueText={setDialogueText}
                setShowScriptModal={setShowScriptModal}
                scriptFileInputRef={scriptFileInputRef}
                handleScriptFileUpload={handleScriptFileUpload}
                handleAutoExtractFromScript={handleAutoExtractFromScript}
                isAutoExtracting={isAutoExtracting}
            />

            {/* Middle Scrollable Continuity Anchors & Cast Locks */}
            <DeckContinuityAnchors
                visualStyle={visualStyle}
                setVisualStyle={setVisualStyle}
                syncConceptSheetsFromStory={syncConceptSheetsFromStory}
                scriptText={scriptText}
                dialogueText={dialogueText}
                handleClearAnchors={handleClearAnchors}
                characters={characters}
                activeCharacterIndex={activeCharacterIndex}
                setActiveCharacterIndex={setActiveCharacterIndex}
                handleAddCharacter={handleAddCharacter}
                handleRemoveCharacter={handleRemoveCharacter}
                handleUpdateCharacter={handleUpdateCharacter}
                isAnalyzingVision={isAnalyzingVision}
                analyzeAnchorImageWithVision={analyzeAnchorImageWithVision}
                handleImageUpload={handleImageUpload}
                locationRef={locationRef}
                setLocationRef={setLocationRef}
                wardrobeRef={wardrobeRef}
                setWardrobeRef={setWardrobeRef}
                propRef={propRef}
                setPropRef={setPropRef}
                firstFrameRef={firstFrameRef}
                setFirstFrameRef={setFirstFrameRef}
            />

            {/* Bottom Fixed Orchestration Footer */}
            <DeckOrchestrateFooter
                visualStyle={visualStyle}
                setVisualStyle={setVisualStyle}
                syncConceptSheetsFromStory={syncConceptSheetsFromStory}
                scriptText={scriptText}
                dialogueText={dialogueText}
                selectedEngine={selectedEngine}
                setSelectedEngine={setSelectedEngine}
                resolution={resolution}
                setResolution={setResolution}
                aspectRatio={aspectRatio}
                setAspectRatio={setAspectRatio}
                videoDuration={videoDuration}
                setVideoDuration={setVideoDuration}
                handleOrchestrate={handleOrchestrate}
                isOrchestrating={isOrchestrating}
                orchestratorStep={orchestratorStep}
            />
        </aside>
    );
}

export default ProductionDeckPanel;
