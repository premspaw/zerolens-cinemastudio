import React from 'react';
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

  return (
    <div className="flex flex-col h-full bg-[#0C0C0E] text-white overflow-hidden font-sans">
      {/* Studio Header Bar */}
      <AvatarStudioHeader
        activeMode={state.activeMode}
        setActiveMode={state.setActiveMode}
        openProjectVault={state.openProjectVault}
        projectAssetCount={state.projectAssetCount}
        setIsGalleryOpen={state.setIsGalleryOpen}
        galleryCount={state.studio.gallery.length}
        userCredits={state.userCredits}
      />

      {/* Main Studio Layout */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Left Side: Streamlined Side Panel */}
        <aside className="w-[430px] border-r border-white/10 bg-black/50 backdrop-blur-xl flex flex-col min-h-0 shrink-0 select-none">
          <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
            {state.activeMode === 'character' && (
              <CharacterModePanel
                studio={state.studio}
                characterName={state.characterName}
                setCharacterName={state.setCharacterName}
                characterAge={state.characterAge}
                setCharacterAge={state.setCharacterAge}
                characterHeight={state.characterHeight}
                setCharacterHeight={state.setCharacterHeight}
                wardrobeNotes={state.wardrobeNotes}
                setWardrobeNotes={state.setWardrobeNotes}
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
              />
            )}
          </div>

          {/* Sticky Bottom Action Trigger & Engine Selector */}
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

        {/* Right Side: Clean 3D Holographic Turntable Stage */}
        <main className="flex-1 flex flex-col min-h-0 bg-[#07090D] p-3 overflow-hidden">
          <HolographicTurntable
            generating={state.studio.generating}
            generatedImage={state.studio.generatedImage}
            activePrompt={state.studio.activePrompt}
            error={state.studio.error}
            downloadImage={state.studio.downloadImage}
            saveToGallery={state.studio.saveToGallery}
            saving={state.studio.saving}
            savedOk={state.studio.savedOk}
            setGeneratedImage={state.studio.setGeneratedImage}
            setActivePrompt={state.studio.setActivePrompt}
            userId={state.userId}
            activeMode={state.activeMode}
            gallery={state.studio.gallery}
            onOpenGallery={() => state.setIsGalleryOpen(true)}
          />
        </main>
      </div>

      {/* Slide-Out Gallery / Archive Drawer */}
      <AvatarGallery
        isOpen={state.isGalleryOpen}
        onClose={() => state.setIsGalleryOpen(false)}
        gallery={state.studio.gallery}
        onSelect={(item) => {
          state.studio.setGeneratedImage(item.output_url);
          state.studio.setActivePrompt(item.prompt);
          state.setIsGalleryOpen(false);
        }}
      />
    </div>
  );
}
