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
  const isAudioActive = Boolean(studio.playingId || studio.generating);

  return (
    <div className="h-full w-full max-w-full flex flex-col bg-[#07080B] text-white select-none overflow-hidden overscroll-none relative font-['Poppins',sans-serif]">
      {/* 3D Acoustic Soundwave & Studio Depth Backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        {/* Volumetric studio ambient light fields */}
        <div
          className="zl-orb-breathe absolute -top-28 left-1/2 -translate-x-1/2 w-[140%] sm:w-[960px] h-[420px] sm:h-[500px] rounded-full"
          style={{
            background:
              'radial-gradient(50% 50% at 50% 45%, rgba(213, 255, 64, 0.13) 0%, rgba(0, 255, 135, 0.06) 40%, rgba(7, 8, 11, 0) 75%)',
          }}
        />
        <div
          className="absolute -bottom-36 left-1/2 -translate-x-1/2 w-[135%] sm:w-[1000px] h-[380px] rounded-full opacity-90"
          style={{
            background:
              'radial-gradient(55% 55% at 50% 60%, rgba(99, 102, 241, 0.12) 0%, rgba(0, 255, 135, 0.04) 45%, rgba(7, 8, 11, 0) 75%)',
          }}
        />

        {/* Concentric 3D Acoustic Ripple Rings */}
        <div
          className="zl-ripple-pulse absolute left-1/2 top-[44%] size-[300px] sm:size-[480px] rounded-full border border-[#D5FF40]/20"
          style={{ animationDuration: isAudioActive ? '3.2s' : '5.5s' }}
        />
        <div
          className="zl-ripple-pulse absolute left-1/2 top-[44%] size-[300px] sm:size-[480px] rounded-full border border-[#00FF87]/15"
          style={{ animationDelay: '2.2s', animationDuration: isAudioActive ? '3.2s' : '5.5s' }}
        />

        {/* Layered 3D Perspective Soundwave Ribbons */}
        <div
          className="absolute inset-x-0 top-[26%] sm:top-[24%] h-[220px] sm:h-[280px] opacity-90"
          style={{
            transform: 'perspective(900px) rotateX(22deg)',
            maskImage: 'linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%)',
          }}
        >
          {/* Back wave ribbon (indigo-emerald harmonic) */}
          <div className="zl-wave-drift-slow absolute inset-0 w-[200%] h-full opacity-45">
            <svg viewBox="0 0 1440 240" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="zlVoiceWaveBack" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#6366F1" stopOpacity="0.15" />
                  <stop offset="35%" stopColor="#00FF87" stopOpacity="0.5" />
                  <stop offset="70%" stopColor="#6366F1" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#6366F1" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              <path
                d="M0,120 C120,40 240,200 360,120 C480,40 600,200 720,120 C840,40 960,200 1080,120 C1200,40 1320,200 1440,120"
                fill="none"
                stroke="url(#zlVoiceWaveBack)"
                strokeWidth="2.5"
              />
              <path
                d="M0,128 C120,58 240,192 360,128 C480,58 600,192 720,128 C840,58 960,192 1080,128 C1200,58 1320,192 1440,128"
                fill="none"
                stroke="url(#zlVoiceWaveBack)"
                strokeWidth="1"
                opacity="0.55"
              />
            </svg>
          </div>

          {/* Primary hero wave ribbon (#D5FF40 lime-emerald acoustic crest) */}
          <div
            className={isAudioActive ? 'zl-wave-drift-fast absolute inset-0 w-[200%] h-full opacity-85' : 'zl-wave-drift absolute inset-0 w-[200%] h-full opacity-70'}
          >
            <svg viewBox="0 0 1440 240" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="zlVoiceWaveHero" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#00FF87" stopOpacity="0.15" />
                  <stop offset="28%" stopColor="#D5FF40" stopOpacity="0.85" />
                  <stop offset="52%" stopColor="#00FF87" stopOpacity="0.7" />
                  <stop offset="78%" stopColor="#D5FF40" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#00FF87" stopOpacity="0.15" />
                </linearGradient>
                <linearGradient id="zlVoiceWaveFill" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#D5FF40" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#D5FF40" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0,120 C90,185 180,55 270,120 C360,185 450,55 540,120 C630,185 720,55 810,120 C900,185 990,55 1080,120 C1170,185 1260,55 1350,120 L1440,120 L1440,240 L0,240 Z"
                fill="url(#zlVoiceWaveFill)"
              />
              <path
                d="M0,120 C90,185 180,55 270,120 C360,185 450,55 540,120 C630,185 720,55 810,120 C900,185 990,55 1080,120 C1170,185 1260,55 1350,120 L1440,120"
                fill="none"
                stroke="url(#zlVoiceWaveHero)"
                strokeWidth="2.2"
              />
            </svg>
          </div>
        </div>

        {/* 3D Perspective Acoustic Floor Dot-Matrix */}
        <div
          className="absolute inset-x-[-20%] bottom-[-10%] h-[52%] opacity-75"
          style={{
            maskImage: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.85) 45%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.85) 45%, transparent 100%)',
          }}
        >
          <div
            className="zl-perspective-grid w-full h-[140%]"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(213, 255, 64, 0.28) 1.2px, transparent 1.2px), linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px)',
              backgroundSize: '32px 32px, 64px 64px',
              transformOrigin: '50% 20%',
            }}
          />
        </div>
      </div>

      <div className="relative z-10 flex flex-col flex-1 min-h-0 w-full">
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
    </div>
  );
}
