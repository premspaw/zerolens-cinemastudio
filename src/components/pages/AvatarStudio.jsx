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
    <div className="relative flex flex-col h-full bg-[#080A0F] text-white overflow-hidden font-sans">
      {/* Main Split Layout */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* Left Inspector */}
        <aside
          className={cn(
            mobilePane === 'controls' ? 'flex' : 'hidden',
            'relative lg:flex w-full lg:w-[392px] border-r border-white/[0.08] bg-[#0F1117] flex-col flex-1 lg:flex-none min-h-0 shrink-0 z-10'
          )}
        >
          {/* Compact Floating 3D Mobile Stage Button (matches other studio pages, zero top row waste) */}
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            aria-label="Open Stage Preview"
            className="lg:hidden absolute bottom-[104px] right-3 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11px] font-extrabold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer"
          >
            <ImageSquare weight="bold" className="size-3.5" />
            <span>Stage</span>
            {(state.studio.generating || state.studio.generatedImage) && (
              <span className="size-1.5 rounded-full bg-emerald-600 animate-pulse" />
            )}
          </button>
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
            imageSize={state.imageSize}
            setImageSize={state.setImageSize}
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
            'relative lg:flex flex-1 flex-col min-h-0 bg-[#06080C] p-2.5 sm:p-3.5 overflow-hidden'
          )}
        >
          {/* Compact Floating 3D Mobile Setup Button (zero top bar waste) */}
          <button
            type="button"
            onClick={() => setMobilePane('controls')}
            aria-label="Back to Setup"
            className="lg:hidden absolute bottom-4 right-4 z-40 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11px] font-extrabold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer"
          >
            <SlidersHorizontal weight="bold" className="size-3.5" />
            <span>← Setup</span>
          </button>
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
