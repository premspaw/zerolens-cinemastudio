import React, { useState, useEffect } from 'react';
import { SlidersHorizontal, MonitorPlay } from '@phosphor-icons/react';
import HolographicTurntable from '../avatar/HolographicTurntable';
import AvatarGallery from '../avatar/AvatarGallery';
import { useAvatarStudioState } from '../avatarStudio/hooks/useAvatarStudioState';
import { AvatarStudioHeader } from '../avatarStudio/components/AvatarStudioHeader';
import { CharacterModePanel } from '../avatarStudio/components/CharacterModePanel';
import { LocationModePanel } from '../avatarStudio/components/LocationModePanel';
import { PropModePanel } from '../avatarStudio/components/PropModePanel';
import { AvatarEngineBar } from '../avatarStudio/components/AvatarEngineBar';

export default function AvatarStudio() {
  const state = useAvatarStudioState();
  const [mobilePane, setMobilePane] = useState('controls');

  useEffect(() => {
    if (state.studio.generating || state.studio.generatedImage) {
      setMobilePane('preview');
    }
  }, [state.studio.generating, state.studio.generatedImage]);

  return (
    <div className="flex flex-col h-full bg-[#080A0F] text-white overflow-hidden font-sans pb-16 lg:pb-0">

      {/* Mobile Pane Switcher (< lg) */}
      <div className="lg:hidden px-3 py-2 border-b border-white/[0.08] bg-[#0B0D14] shrink-0">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#07090D] border border-white/[0.08] shadow-[inset_0_2px_5px_rgba(0,0,0,0.8)]">
          <button
            type="button"
            onClick={() => setMobilePane('controls')}
            className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mobilePane === 'controls'
                ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] shadow-[0_2px_0_#769412]'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            <SlidersHorizontal weight="bold" className="size-4" />
            <span>Configure</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mobilePane === 'preview'
                ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] shadow-[0_2px_0_#769412]'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            <MonitorPlay weight="bold" className="size-4" />
            <span>3D Stage</span>
          </button>
        </div>
      </div>

      {/* Main Studio Split Layout */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* Left Side: Sculpted 3D Inspector Console */}
        <aside
          className={`${
            mobilePane === 'controls' ? 'flex' : 'hidden'
          } lg:flex w-full lg:w-[420px] border-r border-white/[0.08] bg-gradient-to-b from-[#10131D] to-[#0A0C12] shadow-[12px_0_36px_rgba(0,0,0,0.45)] flex-col flex-1 lg:flex-none min-h-0 shrink-0 z-10`}
        >
          <AvatarStudioHeader
            part="tabs"
            activeMode={state.activeMode}
            setActiveMode={state.setActiveMode}
          />
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 custom-scrollbar">
            {state.activeMode === 'character' && (
              <CharacterModePanel
                studio={state.studio}
                characterSubjectType={state.characterSubjectType}
                setCharacterSubjectType={state.setCharacterSubjectType}
                characterName={state.characterName}
                setCharacterName={state.setCharacterName}
                characterAge={state.characterAge}
                setCharacterAge={state.setCharacterAge}
                characterHeight={state.characterHeight}
                setCharacterHeight={state.setCharacterHeight}
                wardrobeNotes={state.wardrobeNotes}
                setWardrobeNotes={state.setWardrobeNotes}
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
                locationStyle={state.locationStyle}
                setLocationStyle={state.setLocationStyle}
                locationLighting={state.locationLighting}
                setLocationLighting={state.setLocationLighting}
                selectedLocationPreset={state.selectedLocationPreset}
                setSelectedLocationPreset={state.setSelectedLocationPreset}
                locationDesc={state.locationDesc}
                setLocationDesc={state.setLocationDesc}
                locationName={state.locationName}
                setLocationName={state.setLocationName}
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
                propStyle={state.propStyle}
                setPropStyle={state.setPropStyle}
                selectedPropPreset={state.selectedPropPreset}
                setSelectedPropPreset={state.setSelectedPropPreset}
                propDesc={state.propDesc}
                setPropDesc={state.setPropDesc}
                propName={state.propName}
                setPropName={state.setPropName}
                propMaterial={state.propMaterial}
                setPropMaterial={state.setPropMaterial}
                onPickFromProjectBox={state.handlePickFromProjectBox}
              />
            )}
          </div>

          {/* Sticky Bottom Model Selector & Generate CTA */}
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
            activeMode={state.activeMode}
            handleGenerateCharacter={state.handleGenerateCharacter}
            handleGenerateLocation={state.handleGenerateLocation}
            handleGenerateProp={state.handleGenerateProp}
            studio={state.studio}
            isUploading={state.isUploading}
            hasUploadedPhoto={state.hasUploadedPhoto}
            requiredCredits={state.requiredCredits}
          />
        </aside>

        {/* Right Side: 3D Stage & Turntable */}
        <main
          className={`${
            mobilePane === 'preview' ? 'flex' : 'hidden'
          } lg:flex flex-1 flex-col min-h-0 bg-[#06080C] p-3 sm:p-4 pt-[68px] sm:pt-[68px] overflow-hidden relative`}
        >
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-40">
            <AvatarStudioHeader
              part="actions"
              activeMode={state.activeMode}
              setActiveMode={state.setActiveMode}
              onOpenProjectBox={state.handleOpenProjectBox}
              cloudProjects={state.cloudProjects}
              activeCloudProject={state.activeCloudProject}
              onSelectCloudProject={state.handleSelectCloudProject}
              projectAssetCount={state.projectAssetCount}
              setIsGalleryOpen={state.setIsGalleryOpen}
              galleryCount={state.studio.gallery.length}
              userCredits={state.userCredits}
            />
          </div>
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
            setGeneratedImage={state.studio.setGeneratedImage}
            setActivePrompt={state.studio.setActivePrompt}
            userId={state.userId}
            activeMode={state.activeMode}
            gallery={state.studio.gallery}
            onOpenGallery={() => state.setIsGalleryOpen(true)}
          />
        </main>
      </div>

      {/* Slide-Out History Drawer */}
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
