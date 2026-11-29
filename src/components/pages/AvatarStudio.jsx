import React, { useState, useEffect } from 'react';
import { SlidersHorizontal, ImageSquare } from '@phosphor-icons/react';
import HolographicTurntable from '../avatar/HolographicTurntable';
import AvatarGallery from '../avatar/AvatarGallery';
import { useAvatarStudioState } from '../avatarStudio/hooks/useAvatarStudioState';
import { AvatarStudioHeader } from '../avatarStudio/components/AvatarStudioHeader';
import { CharacterModePanel } from '../avatarStudio/components/CharacterModePanel';
import { LocationModePanel } from '../avatarStudio/components/LocationModePanel';
import { PropModePanel } from '../avatarStudio/components/PropModePanel';
import { AvatarEngineBar } from '../avatarStudio/components/AvatarEngineBar';
import { cn } from '../../lib/utils';

export default function AvatarStudio() {
  const state = useAvatarStudioState();
  const [mobilePane, setMobilePane] = useState('controls');

  useEffect(() => {
    if (state.studio.generating || state.studio.generatedImage) {
      setMobilePane('preview');
    }
  }, [state.studio.generating, state.studio.generatedImage]);

  return (
    <div className="flex flex-col h-full bg-[#080A0F] text-white overflow-hidden font-sans pb-14 lg:pb-0">
      {/* Mobile Switcher (< lg) */}
      <div className="lg:hidden px-3 py-2 border-b border-white/[0.08] bg-[#0E1016] shrink-0">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#08090D] border border-white/[0.07]">
          <button
            type="button"
            onClick={() => setMobilePane('controls')}
            className={cn(
              'py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
              mobilePane === 'controls'
                ? 'bg-[#D5FF40] text-[#0A0B0E]'
                : 'text-[#9CA3AF] hover:text-white'
            )}
          >
            <SlidersHorizontal weight="bold" className="size-4" />
            <span>Setup</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={cn(
              'py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
              mobilePane === 'preview'
                ? 'bg-[#D5FF40] text-[#0A0B0E]'
                : 'text-[#9CA3AF] hover:text-white'
            )}
          >
            <ImageSquare weight="bold" className="size-4" />
            <span>Stage</span>
          </button>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* Left Inspector */}
        <aside
          className={cn(
            mobilePane === 'controls' ? 'flex' : 'hidden',
            'lg:flex w-full lg:w-[392px] border-r border-white/[0.08] bg-[#0F1117] flex-col flex-1 lg:flex-none min-h-0 shrink-0 z-10'
          )}
        >
          <AvatarStudioHeader
            part="tabs"
            activeMode={state.activeMode}
            setActiveMode={state.setActiveMode}
          />

          <div className="flex-1 overflow-y-auto px-4 pt-3 pb-4 space-y-4 custom-scrollbar">
            {state.activeMode === 'character' && (
              <CharacterModePanel
                studio={state.studio}
                characterSubjectType={state.characterSubjectType}
                setCharacterSubjectType={state.setCharacterSubjectType}
                wardrobeNotes={state.wardrobeNotes}
                setWardrobeNotes={state.setWardrobeNotes}
                exactPromptMode={state.exactPromptMode}
                setExactPromptMode={state.setExactPromptMode}
                onPickFromProjectBox={state.handlePickFromProjectBox}
              />
            )}

            {state.activeMode === 'location' && (
              <LocationModePanel
                locationRefPreview={state.locationRefPreview}
                setLocationRefPreview={state.setLocationRefPreview}
                setLocationRefUrl={state.setLocationRefUrl}
                studio={state.studio}
                handleLocationRefUpload={state.handleLocationRefUpload}
                locationLighting={state.locationLighting}
                setLocationLighting={state.setLocationLighting}
                locationDesc={state.locationDesc}
                setLocationDesc={state.setLocationDesc}
                exactPromptMode={state.exactPromptMode}
                setExactPromptMode={state.setExactPromptMode}
                onPickFromProjectBox={state.handlePickFromProjectBox}
              />
            )}

            {state.activeMode === 'prop' && (
              <PropModePanel
                propRefPreview={state.propRefPreview}
                setPropRefPreview={state.setPropRefPreview}
                setPropRefUrl={state.setPropRefUrl}
                studio={state.studio}
                handlePropRefUpload={state.handlePropRefUpload}
                propDesc={state.propDesc}
                setPropDesc={state.setPropDesc}
                exactPromptMode={state.exactPromptMode}
                setExactPromptMode={state.setExactPromptMode}
                onPickFromProjectBox={state.handlePickFromProjectBox}
              />
            )}
          </div>

          <AvatarEngineBar
            isAdmin={state.isAdmin}
            freeImagesRemaining={state.freeImagesRemaining}
            isEngineMenuOpen={state.isEngineMenuOpen}
            setIsEngineMenuOpen={state.setIsEngineMenuOpen}
            engineMenuRef={state.engineMenuRef}
            userCredits={state.userCredits}
            ENGINES={state.ENGINES}
            selectedEngine={state.selectedEngine}
            handleSelectEngine={state.handleSelectEngine}
            activeEngineObj={state.activeEngineObj}
            aspectRatio={state.aspectRatio}
            setAspectRatio={state.setAspectRatio}
            activeMode={state.activeMode}
            handleGenerateCharacter={state.handleGenerateCharacter}
            handleGenerateLocation={state.handleGenerateLocation}
            handleGenerateProp={state.handleGenerateProp}
            studio={state.studio}
            isUploading={state.isUploading}
            requiredCredits={state.requiredCredits}
          />
        </aside>

        {/* Right Side: Single Unified Big Stage Box (with Overlay Controls Inside) */}
        <main
          className={cn(
            mobilePane === 'preview' ? 'flex' : 'hidden',
            'lg:flex flex-1 flex-col min-h-0 bg-[#06080C] p-2.5 sm:p-3.5 overflow-hidden'
          )}
        >
          <HolographicTurntable
            generating={state.studio.generating}
            generatedImage={state.studio.generatedImage}
            activePrompt={state.studio.activePrompt}
            error={state.studio.error}
            downloadImage={state.studio.downloadImage}
            saveToProjectBox={state.saveGeneratedToProjectBox}
            getNextDefaultSaveName={state.getNextDefaultSaveName}
            savingToProjectBox={state.savingToProjectBox}
            savedToProjectBoxOk={state.savedToProjectBoxOk}
            activeProjectTitle={state.activeCloudProject?.title || ''}
            onOpenProjectBox={state.handleOpenProjectBox}
            cloudProjects={state.cloudProjects}
            activeCloudProject={state.activeCloudProject}
            onSelectCloudProject={state.handleSelectCloudProject}
            projectAssetCount={state.projectAssetCount}
            setIsGalleryOpen={state.setIsGalleryOpen}
            galleryCount={state.studio.gallery.length}
            userCredits={state.userCredits}
            setGeneratedImage={state.studio.setGeneratedImage}
            setActivePrompt={state.studio.setActivePrompt}
            userId={state.userId}
            activeMode={state.activeMode}
            gallery={state.studio.gallery}
            onOpenGallery={() => state.setIsGalleryOpen(true)}
          />
        </main>
      </div>

      {/* History Drawer */}
      <AvatarGallery
        isOpen={state.isGalleryOpen}
        onClose={() => state.setIsGalleryOpen(false)}
        gallery={state.studio.gallery}
        getNextDefaultSaveName={state.getNextDefaultSaveName}
        onSaveToProjectBox={(item, customName, explicitCat) => {
          const cat =
            explicitCat ||
            (item.type === 'LOCATION'
              ? 'location'
              : item.type === 'OBJECT'
              ? 'prop'
              : 'character_sheet');
          const fallbackName = state.getNextDefaultSaveName(cat);
          state.saveGeneratedToProjectBox(
            item.output_url,
            (customName && customName.trim()) || fallbackName,
            cat
          );
        }}
        onSelect={(item) => {
          if (item.type === 'LOCATION') state.setActiveMode('location');
          else if (item.type === 'OBJECT') state.setActiveMode('prop');
          else state.setActiveMode('character');
          state.studio.setGeneratedImage(item.output_url);
          state.studio.setActivePrompt(item.prompt);
          state.setIsGalleryOpen(false);
          setMobilePane('preview');
        }}
      />
    </div>
  );
}
