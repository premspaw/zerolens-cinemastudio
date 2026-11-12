"use client";

import React from "react";
import type { StudioProject } from "@zeroedits/lib/studio-projects";
import { useReelModalState } from "./reelModal/hooks/useReelModalState";
import ReelModalHeader from "./reelModal/components/ReelModalHeader";
import ReelFormatSelector from "./reelModal/components/ReelFormatSelector";
import ReelStyleLocks from "./reelModal/components/ReelStyleLocks";
import ReelProjectForm from "./reelModal/components/ReelProjectForm";
import ReelSavedProjectsTab from "./reelModal/components/ReelSavedProjectsTab";
import ReelModalFooter from "./reelModal/components/ReelModalFooter";

interface NewStudioReelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProjectCreated: (project: StudioProject, launchPrompt?: string) => void;
  activeProject?: StudioProject | null;
}

export default function NewStudioReelModal({
  isOpen,
  onClose,
  onProjectCreated,
  activeProject,
}: NewStudioReelModalProps) {
  const {
    activeTab,
    setActiveTab,
    selectedFormat,
    setSelectedFormat,
    selectedRatio,
    setSelectedRatio,
    selectedTemplate,
    setSelectedTemplate,
    selectedTone,
    setSelectedTone,
    selectedVoice,
    setSelectedVoice,
    isToneLocked,
    setIsToneLocked,
    isVoiceLocked,
    setIsVoiceLocked,
    isTemplateLocked,
    setIsTemplateLocked,
    title,
    setTitle,
    storyPrompt,
    setStoryPrompt,
    episodeCount,
    setEpisodeCount,
    savedProjects,
    isLoadingSaved,
    isSaving,
    saveSuccessMsg,
    fetchSavedProjects,
    handleLaunchProject,
    handleSelectExistingProject,
    handleDeleteProject,
  } = useReelModalState({ onClose, onProjectCreated });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md animate-fade-in overflow-y-auto font-['Poppins',sans-serif]">
      <div
        className="relative w-full max-w-[960px] max-h-[92vh] flex flex-col rounded-[26px] border-2 border-[#2A2E3D] bg-[#14161D] text-white shadow-[8px_8px_0px_#0F172A] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <ReelModalHeader
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onClose={onClose}
        />

        {/* Modal Body */}
        {activeTab === "create" ? (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 max-h-[calc(92vh-140px)]">
            <ReelFormatSelector
              selectedFormat={selectedFormat}
              onSelectFormat={(formatId, defaultTemplate, defaultTone) => {
                setSelectedFormat(formatId);
                setSelectedTemplate(defaultTemplate);
                setSelectedTone(defaultTone);
              }}
            />

            <ReelStyleLocks
              selectedRatio={selectedRatio}
              setSelectedRatio={setSelectedRatio}
              selectedTemplate={selectedTemplate}
              setSelectedTemplate={setSelectedTemplate}
              isTemplateLocked={isTemplateLocked}
              setIsTemplateLocked={setIsTemplateLocked}
              selectedTone={selectedTone}
              setSelectedTone={setSelectedTone}
              isToneLocked={isToneLocked}
              setIsToneLocked={setIsToneLocked}
              selectedVoice={selectedVoice}
              setSelectedVoice={setSelectedVoice}
              isVoiceLocked={isVoiceLocked}
              setIsVoiceLocked={setIsVoiceLocked}
            />

            <ReelProjectForm
              selectedFormat={selectedFormat}
              title={title}
              setTitle={setTitle}
              episodeCount={episodeCount}
              setEpisodeCount={setEpisodeCount}
              storyPrompt={storyPrompt}
              setStoryPrompt={setStoryPrompt}
              selectedTone={selectedTone}
              selectedVoice={selectedVoice}
              selectedTemplate={selectedTemplate}
              selectedRatio={selectedRatio}
            />
          </div>
        ) : (
          <ReelSavedProjectsTab
            savedProjects={savedProjects}
            activeProjectId={activeProject?.id}
            isLoadingSaved={isLoadingSaved}
            onRefresh={fetchSavedProjects}
            onSelectProject={handleSelectExistingProject}
            onDeleteProject={handleDeleteProject}
            onSwitchToCreate={() => setActiveTab("create")}
          />
        )}

        {/* Modal Footer */}
        <ReelModalFooter
          activeTab={activeTab}
          selectedFormat={selectedFormat}
          saveSuccessMsg={saveSuccessMsg}
          isSaving={isSaving}
          onClose={onClose}
          onLaunchProject={handleLaunchProject}
        />
      </div>
    </div>
  );
}
