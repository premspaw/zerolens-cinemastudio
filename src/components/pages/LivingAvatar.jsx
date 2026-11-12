import React from 'react';
import { useLivingAvatarPageState } from '../livingAvatar/hooks/useLivingAvatarPageState';
import { LivingAvatarHeader } from '../livingAvatar/components/LivingAvatarHeader';
import { AvatarForgeForm } from '../livingAvatar/components/AvatarForgeForm';
import { ActivePersonaCard } from '../livingAvatar/components/ActivePersonaCard';
import { TalentVaultLibrary } from '../livingAvatar/components/TalentVaultLibrary';

export default function LivingAvatar() {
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

  return (
    <div className="h-full w-full bg-[#0C0C0E] text-white flex flex-col font-['Poppins',sans-serif] relative overflow-y-auto select-text pb-12 custom-scrollbar">
      {/* Background cyber glows */}
      <div className="absolute top-[-10%] right-[-10%] w-[600px] h-[600px] bg-[#D5FF40]/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-15%] w-[600px] h-[600px] bg-[#D5FF40]/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Hero Header Section */}
      <LivingAvatarHeader userShorts={userShorts} />

      {/* Main Form Content Grid */}
      <div className="p-6 md:p-8 flex flex-col lg:grid lg:grid-cols-12 gap-8 max-w-7xl mx-auto w-full relative z-10">
        {/* Left Column: DESIGN WORKSPACE (Form Fields) */}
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

        {/* Right Column: VAULT LIST & CARD DETAIL */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Active DNA Detail Card */}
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

          {/* Saved Characters Talent Vault */}
          <TalentVaultLibrary
            vaultCharacters={vaultCharacters}
            loadingVault={loadingVault}
            activeCharacter={activeCharacter}
            handleSelectCharacter={handleSelectCharacter}
            handleDeleteCharacter={handleDeleteCharacter}
          />
        </div>
      </div>
    </div>
  );
}
