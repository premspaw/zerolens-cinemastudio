import React from 'react';
import { useYourVoiceStudio } from '../yourvoice/hooks/useYourVoiceStudio';
import YourVoiceHeader from '../yourvoice/components/YourVoiceHeader';
import YourVoiceFeed from '../yourvoice/components/YourVoiceFeed';
import YourVoiceComposer from '../yourvoice/components/YourVoiceComposer';
import YourVoiceSettingsModal from '../yourvoice/components/YourVoiceSettingsModal';
import YourVoiceClonePanel from '../yourvoice/components/YourVoiceClonePanel';
import YourVoiceAudioToolsBar from '../yourvoice/components/YourVoiceAudioToolsBar';

export default function YourVoice() {
  const studio = useYourVoiceStudio();
  const isCloneMode = studio.studioMode === 'clone';
  const isAudioToolMode = studio.studioMode === 'voice-changer' || studio.studioMode === 'audio-isolation';

  return (
    <div className="h-full w-full max-w-full flex flex-col bg-[#0C0C0E] text-white select-none overflow-hidden overscroll-none relative font-['Poppins',sans-serif]">
      {/* Top Header Bar + Studio Mode Switcher */}
      <YourVoiceHeader
        setIsSettingsOpen={studio.setIsSettingsOpen}
        currentVoiceObj={studio.currentVoiceObj}
        activeVoiceDisplayName={studio.activeVoiceDisplayName}
        selectedStyle={studio.selectedStyle}
        selectedLanguage={studio.selectedLanguage}
        shorts={studio.shorts}
        studioMode={studio.studioMode}
        setStudioMode={studio.setStudioMode}
        ttsEngine={studio.ttsEngine}
        clonedVoicesCount={studio.clonedVoices.length}
        elevenLabsConfigured={studio.elevenLabsConfigured}
      />

      {/* Center Content: Voice Clone Studio OR Unified Audio Feed */}
      {isCloneMode ? (
        <YourVoiceClonePanel
          clonedVoices={studio.clonedVoices}
          cloning={studio.cloning}
          elevenLabsConfigured={studio.elevenLabsConfigured}
          handleCloneVoice={studio.handleCloneVoice}
          handleDeleteClone={studio.handleDeleteClone}
          selectClonedVoiceForTts={studio.selectClonedVoiceForTts}
          refreshElevenLabsVoices={studio.refreshElevenLabsVoices}
          loadingElevenVoices={studio.loadingElevenVoices}
        />
      ) : (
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
          handleDownloadAudio={studio.handleDownloadAudio}
          downloadingId={studio.downloadingId}
          handleDeleteHistoryItem={studio.handleDeleteHistoryItem}
          generating={studio.generating}
          voiceName={studio.activeVoiceDisplayName}
          selectedStyle={studio.selectedStyle}
          getEstimatedShorts={studio.getEstimatedShorts}
          chatBottomRef={studio.chatBottomRef}
          setPrompt={studio.setPrompt}
          textareaRef={studio.textareaRef}
        />
      )}

      {/* Bottom Composer: Audio Tools Bar (Voice Changer / Isolator) OR Text Composer (TTS / SFX) */}
      {!isCloneMode && (
        isAudioToolMode ? (
          <YourVoiceAudioToolsBar
            studioMode={studio.studioMode}
            allElevenLabsVoices={studio.allElevenLabsVoices}
            selectedElevenVoiceId={studio.selectedElevenVoiceId}
            setSelectedElevenVoiceId={studio.setSelectedElevenVoiceId}
            stsModelId={studio.stsModelId}
            setStsModelId={studio.setStsModelId}
            stsRemoveNoise={studio.stsRemoveNoise}
            setStsRemoveNoise={studio.setStsRemoveNoise}
            generating={studio.generating}
            handleVoiceChanger={studio.handleVoiceChanger}
            handleAudioIsolation={studio.handleAudioIsolation}
          />
        ) : (
          <YourVoiceComposer
            studioMode={studio.studioMode}
            setStudioMode={studio.setStudioMode}
            ttsEngine={studio.ttsEngine}
            setTtsEngine={studio.setTtsEngine}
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
            allElevenLabsVoices={studio.allElevenLabsVoices}
            filteredElevenVoices={studio.filteredElevenVoices}
            clonedVoices={studio.clonedVoices}
            selectedElevenVoiceId={studio.selectedElevenVoiceId}
            setSelectedElevenVoiceId={studio.setSelectedElevenVoiceId}
            currentElevenVoiceObj={studio.currentElevenVoiceObj}
            elevenModelId={studio.elevenModelId}
            setElevenModelId={studio.setElevenModelId}
            elevenStability={studio.elevenStability}
            setElevenStability={studio.setElevenStability}
            elevenSimilarity={studio.elevenSimilarity}
            setElevenSimilarity={studio.setElevenSimilarity}
            elevenStyle={studio.elevenStyle}
            setElevenStyle={studio.setElevenStyle}
            elevenSpeakerBoost={studio.elevenSpeakerBoost}
            setElevenSpeakerBoost={studio.setElevenSpeakerBoost}
            elevenSpeed={studio.elevenSpeed}
            setElevenSpeed={studio.setElevenSpeed}
            sfxDuration={studio.sfxDuration}
            setSfxDuration={studio.setSfxDuration}
            sfxPromptInfluence={studio.sfxPromptInfluence}
            setSfxPromptInfluence={studio.setSfxPromptInfluence}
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
            getEstimatedShorts={studio.getEstimatedShorts}
            generating={studio.generating}
          />
        )
      )}

      {/* Full Settings Modal */}
      <YourVoiceSettingsModal
        isSettingsOpen={studio.isSettingsOpen}
        setIsSettingsOpen={studio.setIsSettingsOpen}
        activeSettingsTab={studio.activeSettingsTab}
        setActiveSettingsTab={studio.setActiveSettingsTab}
        ttsEngine={studio.ttsEngine}
        setTtsEngine={studio.setTtsEngine}
        genderFilter={studio.genderFilter}
        setGenderFilter={studio.setGenderFilter}
        femaleVoices={studio.femaleVoices}
        maleVoices={studio.maleVoices}
        voiceSearchQuery={studio.voiceSearchQuery}
        setVoiceSearchQuery={studio.setVoiceSearchQuery}
        filteredVoices={studio.filteredVoices}
        filteredElevenVoices={studio.filteredElevenVoices}
        allElevenLabsVoices={studio.allElevenLabsVoices}
        clonedVoices={studio.clonedVoices}
        selectedElevenVoiceId={studio.selectedElevenVoiceId}
        setSelectedElevenVoiceId={studio.setSelectedElevenVoiceId}
        elevenModelId={studio.elevenModelId}
        setElevenModelId={studio.setElevenModelId}
        elevenStability={studio.elevenStability}
        setElevenStability={studio.setElevenStability}
        elevenSimilarity={studio.elevenSimilarity}
        setElevenSimilarity={studio.setElevenSimilarity}
        elevenStyle={studio.elevenStyle}
        setElevenStyle={studio.setElevenStyle}
        elevenSpeakerBoost={studio.elevenSpeakerBoost}
        setElevenSpeakerBoost={studio.setElevenSpeakerBoost}
        elevenSpeed={studio.elevenSpeed}
        setElevenSpeed={studio.setElevenSpeed}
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
        currentVoiceObj={studio.currentVoiceObj}
        activeVoiceDisplayName={studio.activeVoiceDisplayName}
      />
    </div>
  );
}
