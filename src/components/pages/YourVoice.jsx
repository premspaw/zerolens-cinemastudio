import React from 'react';
import { useYourVoiceStudio } from '../yourvoice/hooks/useYourVoiceStudio';
import YourVoiceHeader from '../yourvoice/components/YourVoiceHeader';
import YourVoiceFeed from '../yourvoice/components/YourVoiceFeed';
import YourVoiceComposer from '../yourvoice/components/YourVoiceComposer';
import YourVoiceSettingsModal from '../yourvoice/components/YourVoiceSettingsModal';
import YourVoiceClonePanel from '../yourvoice/components/YourVoiceClonePanel';
import YourVoiceAudioToolsBar from '../yourvoice/components/YourVoiceAudioToolsBar';
import YourVoiceDesktopRail from '../yourvoice/components/YourVoiceDesktopRail';

export default function YourVoice() {
  const studio = useYourVoiceStudio();
  const isCloneMode = studio.studioMode === 'clone';
  const isAudioToolMode = studio.studioMode === 'voice-changer' || studio.studioMode === 'audio-isolation';
  const isAudioActive = Boolean(studio.playingId || studio.generating);

  return (
    <div className="h-full w-full max-w-full flex flex-col bg-[#07080B] text-white select-none overflow-hidden overscroll-none relative font-['Poppins',sans-serif]">
      {/* Lightweight Static Studio Ambient Backdrop (zero idle GPU repaints) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-28 left-1/2 -translate-x-1/2 w-[130%] sm:w-[920px] h-[380px] sm:h-[460px] rounded-full transition-opacity duration-500"
          style={{
            opacity: isAudioActive ? 1 : 0.72,
            background:
              'radial-gradient(50% 50% at 50% 45%, rgba(213, 255, 64, 0.12) 0%, rgba(0, 255, 135, 0.05) 42%, rgba(7, 8, 11, 0) 75%)',
          }}
        />
        <div
          className="absolute -bottom-36 left-1/2 -translate-x-1/2 w-[130%] sm:w-[960px] h-[340px] rounded-full opacity-80"
          style={{
            background:
              'radial-gradient(55% 55% at 50% 60%, rgba(99, 102, 241, 0.1) 0%, rgba(0, 255, 135, 0.03) 45%, rgba(7, 8, 11, 0) 75%)',
          }}
        />
        {/* Ambient animated acoustic voice wave (always gently alive, brighter while playing/generating) */}
        <div
          className="absolute inset-x-0 top-[28%] h-[160px] transition-opacity duration-500"
          style={{ opacity: isAudioActive ? 0.65 : 0.28 }}
        >
          <div className="zl-wave-drift absolute inset-0 w-[200%] h-full">
            <svg viewBox="0 0 1440 240" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="zlVoiceWaveActive" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#00FF87" stopOpacity="0.1" />
                  <stop offset="30%" stopColor="#D5FF40" stopOpacity="0.65" />
                  <stop offset="65%" stopColor="#00FF87" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#00FF87" stopOpacity="0.1" />
                </linearGradient>
              </defs>
              <path
                d="M0,120 C90,175 180,65 270,120 C360,175 450,65 540,120 C630,175 720,65 810,120 C900,175 990,65 1080,120 C1170,175 1260,65 1350,120 L1440,120"
                fill="none"
                stroke="url(#zlVoiceWaveActive)"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row flex-1 min-h-0 w-full overflow-hidden">
        {/* Desktop Left Studio Rail (clean 3D tool switcher, zero duplicate composer controls) */}
        <YourVoiceDesktopRail
          studioMode={studio.studioMode}
          setStudioMode={studio.setStudioMode}
          shorts={studio.shorts}
          clonedVoicesCount={studio.clonedVoices.length + (studio.mayaClonedVoices?.length || 0)}
          elevenLabsConfigured={studio.elevenLabsConfigured}
          setIsSettingsOpen={studio.setIsSettingsOpen}
        />

        <div className="flex flex-col flex-1 min-w-0 min-h-0">
        {/* Mobile & Tablet Top Mode Bar (hidden on lg+ desktop where Left Studio Rail takes over) */}
        <YourVoiceHeader
          setIsSettingsOpen={studio.setIsSettingsOpen}
          activeVoiceDisplayName={studio.activeVoiceDisplayName}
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
            mayaClonedVoices={studio.mayaClonedVoices}
            mayaConfigured={studio.mayaConfigured}
            cloning={studio.cloning}
            elevenLabsConfigured={studio.elevenLabsConfigured}
            handleCloneVoice={studio.handleCloneVoice}
            handleCloneMayaVoice={studio.handleCloneMayaVoice}
            handleDeleteClone={studio.handleDeleteClone}
            selectClonedVoiceForTts={studio.selectClonedVoiceForTts}
            refreshElevenLabsVoices={studio.refreshElevenLabsVoices}
            refreshMayaVoices={studio.refreshMayaVoices}
            loadingElevenVoices={studio.loadingElevenVoices}
            copyToClipboard={studio.copyToClipboard}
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
            generatingShortsQuote={studio.generatingShortsQuote}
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
              voiceName={studio.voiceName}
              setVoiceName={studio.setVoiceName}
              selectedVoiceLang={studio.selectedVoiceLang}
              setSelectedVoiceLang={studio.setSelectedVoiceLang}
              activeGoogleLangObj={studio.activeGoogleLangObj}
              currentGeminiVoiceObj={studio.currentGeminiVoiceObj}
              charactersForSelectedLang={studio.charactersForSelectedLang}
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
              estimatedShorts={studio.estimatedShorts}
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
          selectedVoiceLang={studio.selectedVoiceLang}
          setSelectedVoiceLang={studio.setSelectedVoiceLang}
          activeGoogleLangObj={studio.activeGoogleLangObj}
          charactersForSelectedLang={studio.charactersForSelectedLang}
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
          activeVoiceDisplayName={studio.activeVoiceDisplayName}
        />
        </div>
      </div>
    </div>
  );
}
