import React, { useState } from 'react';
import { IdentificationCard, Broadcast, UsersThree } from '@phosphor-icons/react';
import { useLivingAvatarPageState } from '../livingAvatar/hooks/useLivingAvatarPageState';
import { LivingAvatarHeader } from '../livingAvatar/components/LivingAvatarHeader';
import { AvatarForgeForm } from '../livingAvatar/components/AvatarForgeForm';
import { ActivePersonaCard } from '../livingAvatar/components/ActivePersonaCard';
import { TalentVaultLibrary } from '../livingAvatar/components/TalentVaultLibrary';

export default function LivingAvatar() {
  const [mobileSection, setMobileSection] = useState('forge');

  const {
    userShorts,
    activeCharacter,
    activeSubTab,
    setActiveSubTab,
    chatInputText,
    setChatInputText,
    liveCanvasRef,
    liveAvatarImgRef,
    transcriptEndRef,
    isLiveActive,
    isLiveRecording,
    liveTranscript,
    liveError,
    sendLiveTextMessage,
    startLiveRecording,
    stopLiveRecording,
    handleSelectCharacter,
    handleToggleLiveStream,
    characterName,
    setCharacterName,
    niche,
    setNiche,
    visualStyle,
    setVisualStyle,
    language,
    setLanguage,
    voiceType,
    setVoiceType,
    googleVoiceId,
    setGoogleVoiceId,
    customVoiceBase64,
    customVoiceName,
    face1,
    setFace1,
    face2,
    setFace2,
    face3,
    setFace3,
    costume,
    setCostume,
    isForging,
    forgeStep,
    testingTts,
    handleTestTts,
    handleForgeCharacter,
    vaultCharacters,
    loadingVault,
    handleImageSelect,
    handleAudioSelect,
    handleDeleteCharacter,
    face1InputRef,
    face2InputRef,
    face3InputRef,
    costumeInputRef,
    audioInputRef,
  } = useLivingAvatarPageState();

  const onSelectCharacterResponsive = (char) => {
    handleSelectCharacter(char);
    setMobileSection('stage');
  };

  return (
    <div className="h-full w-full bg-[#0A0B0E] text-white flex flex-col font-['Poppins',sans-serif] relative overflow-y-auto select-text pb-24 lg:pb-12 custom-scrollbar">
      {/* Subtle ambient accent */}
      <div className="absolute top-0 right-0 w-[420px] h-[420px] bg-[#D5FF40]/[0.04] rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <LivingAvatarHeader userShorts={userShorts} />

      {/* Mobile Section Switcher (< lg) */}
      <div className="lg:hidden px-4 pt-4 sticky top-[73px] z-10 bg-[#0A0B0E]/90 backdrop-blur-md pb-2">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#12141C] border border-[#242836]">
          <button
            type="button"
            onClick={() => setMobileSection('forge')}
            className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mobileSection === 'forge'
                ? 'bg-[#D5FF40] text-[#0A0B0E]'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            <IdentificationCard weight="bold" className="size-4 shrink-0" />
            <span>Create</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileSection('stage')}
            className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mobileSection === 'stage'
                ? 'bg-[#D5FF40] text-[#0A0B0E]'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Broadcast weight="bold" className="size-4 shrink-0" />
            <span>Stage</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileSection('vault')}
            className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mobileSection === 'vault'
                ? 'bg-[#D5FF40] text-[#0A0B0E]'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            <UsersThree weight="bold" className="size-4 shrink-0" />
            <span>Vault ({vaultCharacters.length})</span>
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="p-4 sm:p-6 lg:p-8 flex flex-col lg:grid lg:grid-cols-12 gap-6 max-w-7xl mx-auto w-full relative z-10">
        {/* Left Column: Character Identity Form */}
        <div className={`${mobileSection === 'forge' ? 'block' : 'hidden'} lg:block lg:col-span-7`}>
          <AvatarForgeForm
            characterName={characterName}
            setCharacterName={setCharacterName}
            niche={niche}
            setNiche={setNiche}
            visualStyle={visualStyle}
            setVisualStyle={setVisualStyle}
            language={language}
            setLanguage={setLanguage}
            face1={face1}
            setFace1={setFace1}
            face2={face2}
            setFace2={setFace2}
            face3={face3}
            setFace3={setFace3}
            costume={costume}
            setCostume={setCostume}
            voiceType={voiceType}
            setVoiceType={setVoiceType}
            googleVoiceId={googleVoiceId}
            setGoogleVoiceId={setGoogleVoiceId}
            customVoiceBase64={customVoiceBase64}
            customVoiceName={customVoiceName}
            handleTestTts={handleTestTts}
            testingTts={testingTts}
            handleImageSelect={handleImageSelect}
            handleAudioSelect={handleAudioSelect}
            handleForgeCharacter={handleForgeCharacter}
            isForging={isForging}
            forgeStep={forgeStep}
            face1InputRef={face1InputRef}
            face2InputRef={face2InputRef}
            face3InputRef={face3InputRef}
            costumeInputRef={costumeInputRef}
            audioInputRef={audioInputRef}
          />
        </div>

        {/* Right Column: Active Persona & Saved Vault */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className={`${mobileSection === 'stage' ? 'block' : 'hidden'} lg:block`}>
            <ActivePersonaCard
              activeCharacter={activeCharacter}
              activeSubTab={activeSubTab}
              setActiveSubTab={setActiveSubTab}
              liveAvatarImgRef={liveAvatarImgRef}
              liveCanvasRef={liveCanvasRef}
              transcriptEndRef={transcriptEndRef}
              isLiveActive={isLiveActive}
              isLiveRecording={isLiveRecording}
              liveTranscript={liveTranscript}
              liveError={liveError}
              handleToggleLiveStream={handleToggleLiveStream}
              chatInputText={chatInputText}
              setChatInputText={setChatInputText}
              sendLiveTextMessage={sendLiveTextMessage}
              startLiveRecording={startLiveRecording}
              stopLiveRecording={stopLiveRecording}
            />
          </div>

          <div className={`${mobileSection === 'vault' ? 'block' : 'hidden'} lg:block`}>
            <TalentVaultLibrary
              vaultCharacters={vaultCharacters}
              loadingVault={loadingVault}
              activeCharacter={activeCharacter}
              handleSelectCharacter={onSelectCharacterResponsive}
              handleDeleteCharacter={handleDeleteCharacter}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
