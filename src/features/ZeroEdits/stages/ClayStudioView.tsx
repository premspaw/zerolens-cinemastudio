"use client";

import React from "react";
import { ClayStudioViewProps } from "./clayStudio/clayStudioConstants";
import { useClayStudioState } from "./clayStudio/hooks/useClayStudioState";
import { ClayStudioHeader } from "./clayStudio/components/ClayStudioHeader";
import { ClayPresetSelector } from "./clayStudio/components/ClayPresetSelector";
import { ClayCanvasStage } from "./clayStudio/components/ClayCanvasStage";
import { ClayDirectorDeck } from "./clayStudio/components/ClayDirectorDeck";

export default function ClayStudioView({
  onSwitchToTab,
  onSendScriptToStudio,
  onSendToScriptBank,
}: ClayStudioViewProps) {
  const {
    selectedPresetId,
    setSelectedPresetId,
    activeTab,
    setActiveTab,
    isPlaying,
    setIsPlaying,
    currentTime,
    setCurrentTime,
    playbackSpeed,
    setPlaybackSpeed,
    is12Fps,
    setIs12Fps,
    isAudioEnabled,
    setIsAudioEnabled,
    copiedKey,
    handleCopy,
    customTopic,
    setCustomTopic,
    isDirectingCustom,
    setIsDirectingCustom,
    currentPreset,
    renderTime,
    jarY,
    scaleX,
    scaleY,
    rotation,
    isBlinking,
    titleWords,
    metricProgress,
    isSubtitleVisible,
    cameraZoom,
    storyboardJson,
    lastSoundTriggerRef,
  } = useClayStudioState();

  const handleResetTimer = () => {
    setCurrentTime(0);
    lastSoundTriggerRef.current = {};
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto px-2 sm:px-4 pt-1 pb-16 min-h-[calc(100vh-60px)] flex flex-col gap-6 text-white font-['Poppins']">
      {/* Top Studio Bar */}
      <ClayStudioHeader
        currentPreset={currentPreset}
        onSendScriptToStudio={onSendScriptToStudio}
        onSendToScriptBank={onSendToScriptBank}
        onSwitchToTab={onSwitchToTab}
      />

      {/* Preset Pill Bar */}
      <ClayPresetSelector
        selectedPresetId={selectedPresetId}
        onSelectPreset={(id) => {
          setSelectedPresetId(id);
          handleResetTimer();
        }}
      />

      {/* Main Studio Grid: Left Reel Stage, Right Director Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: 5-Second Clay Reel Stage (9:16 Mockup) */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <ClayCanvasStage
            currentPreset={currentPreset}
            selectedPresetId={selectedPresetId}
            is12Fps={is12Fps}
            setIs12Fps={setIs12Fps}
            isAudioEnabled={isAudioEnabled}
            setIsAudioEnabled={setIsAudioEnabled}
            renderTime={renderTime}
            cameraZoom={cameraZoom}
            scaleX={scaleX}
            scaleY={scaleY}
            jarY={jarY}
            rotation={rotation}
            isBlinking={isBlinking}
            titleWords={titleWords}
            metricProgress={metricProgress}
            isSubtitleVisible={isSubtitleVisible}
            currentTime={currentTime}
            setCurrentTime={setCurrentTime}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            playbackSpeed={playbackSpeed}
            setPlaybackSpeed={setPlaybackSpeed}
            onResetTimer={handleResetTimer}
          />
        </div>

        {/* RIGHT COLUMN: Director Deck (Storyboards, Prompts & Style Bible) */}
        <ClayDirectorDeck
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          currentPreset={currentPreset}
          renderTime={renderTime}
          customTopic={customTopic}
          setCustomTopic={setCustomTopic}
          isDirectingCustom={isDirectingCustom}
          setIsDirectingCustom={setIsDirectingCustom}
          storyboardJson={storyboardJson}
          copiedKey={copiedKey}
          handleCopy={handleCopy}
          onSendScriptToStudio={onSendScriptToStudio}
          onSendToScriptBank={onSendToScriptBank}
          onSwitchToTab={onSwitchToTab}
        />
      </div>
    </div>
  );
}
