import React from 'react';
import { useYourVoiceStudio } from '../yourvoice/hooks/useYourVoiceStudio';
import YourVoiceHeader from '../yourvoice/components/YourVoiceHeader';
import YourVoiceFeed from '../yourvoice/components/YourVoiceFeed';
import YourVoiceComposer from '../yourvoice/components/YourVoiceComposer';
import YourVoiceSettingsModal from '../yourvoice/components/YourVoiceSettingsModal';

export default function YourVoice() {
  const studio = useYourVoiceStudio();

  return (
    <div className="h-full w-full flex flex-col bg-[#0C0C0E] text-white select-none overflow-hidden relative font-['Poppins',sans-serif]">
      {/* Top Header Bar */}
      <YourVoiceHeader
        setIsSettingsOpen={studio.setIsSettingsOpen}
        currentVoiceObj={studio.currentVoiceObj}
        voiceName={studio.voiceName}
        selectedStyle={studio.selectedStyle}
        selectedLanguage={studio.selectedLanguage}
        shorts={studio.shorts}
      />

      {/* Center Chat Feed & Messages */}
      <YourVoiceFeed
        history={studio.history}
        loadingHistory={studio.loadingHistory}
        playingId={studio.playingId}
        playbackProgress={studio.playbackProgress}
        playbackRate={studio.playbackRate}
        cyclePlaybackRate={studio.cyclePlaybackRate}
        handlePlayAudio={studio.handlePlayAudio}
        handleSeek={studio.handleSeek}
        handleReuseSettings={studio.handleReuseSettings}
        copyToClipboard={studio.copyToClipboard}
        handleDeleteHistoryItem={studio.handleDeleteHistoryItem}
        generating={studio.generating}
        voiceName={studio.voiceName}
        selectedStyle={studio.selectedStyle}
        getEstimatedShorts={studio.getEstimatedShorts}
        chatBottomRef={studio.chatBottomRef}
        setPrompt={studio.setPrompt}
        textareaRef={studio.textareaRef}
      />

      {/* Bottom Chat Composer with Inline Settings */}
      <YourVoiceComposer
        insertTag={studio.insertTag}
        textareaRef={studio.textareaRef}
        prompt={studio.prompt}
        setPrompt={studio.setPrompt}
        handleGenerate={studio.handleGenerate}
        voicePickerRef={studio.voicePickerRef}
        isVoicePickerOpen={studio.isVoicePickerOpen}
        setIsVoicePickerOpen={studio.setIsVoicePickerOpen}
        currentVoiceObj={studio.currentVoiceObj}
        voiceName={studio.voiceName}
        setVoiceName={studio.setVoiceName}
        genderFilter={studio.genderFilter}
        setGenderFilter={studio.setGenderFilter}
        femaleVoices={studio.femaleVoices}
        maleVoices={studio.maleVoices}
        voiceSearchQuery={studio.voiceSearchQuery}
        setVoiceSearchQuery={studio.setVoiceSearchQuery}
        filteredVoices={studio.filteredVoices}
        playingPreviewId={studio.playingPreviewId}
        playPreview={studio.playPreview}
        selectedLanguage={studio.selectedLanguage}
        setSelectedLanguage={studio.setSelectedLanguage}
        selectedStyle={studio.selectedStyle}
        setSelectedStyle={studio.setSelectedStyle}
        showMoreDirectives={studio.showMoreDirectives}
        setShowMoreDirectives={studio.setShowMoreDirectives}
        selectedPace={studio.selectedPace}
        setSelectedPace={studio.setSelectedPace}
        selectedAccent={studio.selectedAccent}
        setSelectedAccent={studio.setSelectedAccent}
        model={studio.model}
        setModel={studio.setModel}
        getEstimatedShorts={studio.getEstimatedShorts}
        generating={studio.generating}
      />

      {/* Full Settings Modal */}
      <YourVoiceSettingsModal
        isSettingsOpen={studio.isSettingsOpen}
        setIsSettingsOpen={studio.setIsSettingsOpen}
        activeSettingsTab={studio.activeSettingsTab}
        setActiveSettingsTab={studio.setActiveSettingsTab}
        genderFilter={studio.genderFilter}
        setGenderFilter={studio.setGenderFilter}
        femaleVoices={studio.femaleVoices}
        maleVoices={studio.maleVoices}
        voiceSearchQuery={studio.voiceSearchQuery}
        setVoiceSearchQuery={studio.setVoiceSearchQuery}
        filteredVoices={studio.filteredVoices}
        voiceName={studio.voiceName}
        setVoiceName={studio.setVoiceName}
        playingPreviewId={studio.playingPreviewId}
        playPreview={studio.playPreview}
        selectedStyle={studio.selectedStyle}
        setSelectedStyle={studio.setSelectedStyle}
        selectedPace={studio.selectedPace}
        setSelectedPace={studio.setSelectedPace}
        selectedAccent={studio.selectedAccent}
        setSelectedAccent={studio.setSelectedAccent}
        selectedLanguage={studio.selectedLanguage}
        setSelectedLanguage={studio.setSelectedLanguage}
        model={studio.model}
        setModel={studio.setModel}
        currentVoiceObj={studio.currentVoiceObj}
      />
    </div>
  );
}
