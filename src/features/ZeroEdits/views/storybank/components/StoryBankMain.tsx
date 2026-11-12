"use client";

import React from "react";
import { type StoryBankStudio } from "../hooks/useStoryBankStudio";
import StoryBankGreetingCard from "./StoryBankGreetingCard";
import StoryBankAngleChoices from "./StoryBankAngleChoices";
import StoryBankCompleteScript from "./StoryBankCompleteScript";
import StoryBankZeeCoWriter from "./StoryBankZeeCoWriter";
import StoryBankLockFooter from "./StoryBankLockFooter";

export function StoryBankMain({ studio }: { studio: StoryBankStudio }) {
  const {
    activeMemory = { title: "Personal Story" },
    scriptAngles = [],
    selectedOptionIndex = 0,
    currentOption = { title: "Authentic Angle", targetLength: "30s", tone: "Inspiring" },
    activeFullScript = "",
    activeBeats = [],
    isPlayingTeleprompter,
    toggleTeleprompter,
    restartTeleprompter,
    currentTeleprompterBeatIndex,
    teleprompterSpeed,
    setTeleprompterSpeed,
    teleprompterProgress,
    handleRecordWithScript,
    handleCopyFullScript,
    copiedFullScript,
    handleSelectOption,
    onSwitchToStudio,
    userName = "Creator",
    brain,
    activeBeatId = 1,
    coWriteInput = "",
    copiedScript = false,
    editingBeatId = null,
    fullScriptCustomText = "",
    handleCopyScript,
    handleLockAndProceed,
    handleOpenRecordStage,
    handleRegenerateAngle,
    handleSaveFullScriptEdits,
    handleSelectMemory,
    handleSendMessageToZee,
    handleToggleCoWriteMic,
    handleUpdateBeatText,
    isEditingFullScript = false,
    isListeningCoWrite = false,
    isRefiningWithMeta = false,
    isScriptLocked = false,
    memoryBankList = [],
    scriptDisplayMode = "fullScript",
    setActiveBeatId,
    setCoWriteInput,
    setEditingBeatId,
    setFullScriptCustomText,
    setIsEditingFullScript,
    setIsRecordStageOpen,
    setScriptDisplayMode,
    zeeConversation = [],
  } = studio as any;

  return (
    <main className="min-w-0 space-y-3 font-['Poppins',sans-serif]">
      {/* 1. Top Greeting Card */}
      <StoryBankGreetingCard
        activeMemory={activeMemory}
        handleRegenerateAngle={handleRegenerateAngle}
        setIsEditingFullScript={setIsEditingFullScript}
        setIsRecordStageOpen={setIsRecordStageOpen}
        handleLockAndProceed={handleLockAndProceed}
        memoryBankList={memoryBankList}
        handleSelectMemory={handleSelectMemory}
      />

      {/* 2. 3 Script Choices / Angles with Animated Doodles */}
      <StoryBankAngleChoices
        scriptAngles={scriptAngles}
        selectedOptionIndex={selectedOptionIndex}
        handleSelectOption={handleSelectOption}
        handleRegenerateAngle={handleRegenerateAngle}
      />

      {/* 3. The Complete Script (Full Script vs Beat Breakdown) */}
      <StoryBankCompleteScript
        currentOption={currentOption}
        activeFullScript={activeFullScript}
        scriptDisplayMode={scriptDisplayMode}
        setScriptDisplayMode={setScriptDisplayMode}
        isEditingFullScript={isEditingFullScript}
        setIsEditingFullScript={setIsEditingFullScript}
        fullScriptCustomText={fullScriptCustomText}
        setFullScriptCustomText={setFullScriptCustomText}
        handleSaveFullScriptEdits={handleSaveFullScriptEdits}
        handleCopyScript={handleCopyScript}
        copiedScript={copiedScript}
        handleOpenRecordStage={handleOpenRecordStage}
        activeBeats={activeBeats}
        activeBeatId={activeBeatId}
        setActiveBeatId={setActiveBeatId}
        editingBeatId={editingBeatId}
        setEditingBeatId={setEditingBeatId}
        handleUpdateBeatText={handleUpdateBeatText}
        userName={userName}
      />

      {/* 4. Brainstorm with Zee (Two-Way Interactive Creative Co-Director) */}
      <StoryBankZeeCoWriter
        zeeConversation={zeeConversation}
        isRefiningWithMeta={isRefiningWithMeta}
        handleSendMessageToZee={handleSendMessageToZee}
        handleToggleCoWriteMic={handleToggleCoWriteMic}
        isListeningCoWrite={isListeningCoWrite}
        coWriteInput={coWriteInput}
        setCoWriteInput={setCoWriteInput}
      />

      {/* 5. Lock Script & Continue to Studio Bottom Action Bar */}
      <StoryBankLockFooter
        isScriptLocked={isScriptLocked}
        currentOptionTitle={currentOption?.title || "Custom Angle"}
        handleRegenerateAngle={handleRegenerateAngle}
        handleLockAndProceed={handleLockAndProceed}
      />

      <div className="h-6 lg:hidden" />
    </main>
  );
}
