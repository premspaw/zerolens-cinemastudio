import { useState, useEffect } from "react";
import type {
  StudioProject,
  ProjectFormatType,
  AspectRatioType,
  LockedMemorySettings,
} from "@zeroedits/lib/studio-projects";
import { TEMPLATES } from "../reelModalConstants";

interface UseReelModalStateProps {
  onClose: () => void;
  onProjectCreated: (project: StudioProject, launchPrompt?: string) => void;
}

export function useReelModalState({ onClose, onProjectCreated }: UseReelModalStateProps) {
  const [activeTab, setActiveTab] = useState<"create" | "saved">("create");
  const [selectedFormat, setSelectedFormat] = useState<ProjectFormatType>("series");
  const [selectedRatio, setSelectedRatio] = useState<AspectRatioType>("9:16");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("cutout");
  const [selectedTone, setSelectedTone] = useState<string>("punchy");
  const [selectedVoice, setSelectedVoice] = useState<string>("EN-IN");

  // Lock toggles
  const [isToneLocked, setIsToneLocked] = useState<boolean>(true);
  const [isVoiceLocked, setIsVoiceLocked] = useState<boolean>(true);
  const [isTemplateLocked, setIsTemplateLocked] = useState<boolean>(true);

  // Form details
  const [title, setTitle] = useState<string>("");
  const [storyPrompt, setStoryPrompt] = useState<string>("");
  const [episodeCount, setEpisodeCount] = useState<number>(5);

  // Saved projects list
  const [savedProjects, setSavedProjects] = useState<StudioProject[]>([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Auto-generate a title placeholder when format changes
  useEffect(() => {
    const defaultTitles: Record<string, string> = {
      series: "Startup Lessons & Stories",
      documentary: "The History of Digital Gold",
      explainer: "Why Focus Is Your Superpower",
      procedural: "Origins of the Honeybee",
      brand: "ZeroEdits Studio Launch",
      personalized: "My Signature Minimal Recipe",
    };
    const allDefaults = new Set(Object.values(defaultTitles));
    const nextDefault = defaultTitles[selectedFormat] || "Origins of the Honeybee";
    setTitle((prev) => (!prev || allDefaults.has(prev) ? nextDefault : prev));
  }, [selectedFormat]);

  // Load saved projects when "saved" tab opens
  const fetchSavedProjects = async () => {
    setIsLoadingSaved(true);
    try {
      const res = await fetch("/api/studio/project");
      const data = await res.json();
      if (data.success && Array.isArray(data.projects)) {
        setSavedProjects(data.projects);
      }
    } catch (e) {
      console.error("Failed to load saved projects", e);
    } finally {
      setIsLoadingSaved(false);
    }
  };

  useEffect(() => {
    if (activeTab === "saved") {
      fetchSavedProjects();
    }
  }, [activeTab]);

  const handleLaunchProject = async () => {
    setIsSaving(true);
    setSaveSuccessMsg(null);

    const slug = (title.trim() || "studio-reel")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const projectId = `${selectedFormat}-${slug}-${Date.now().toString(36)}`;

    const lockedMemory: LockedMemorySettings = {
      isToneLocked,
      tonality: selectedTone,
      toneBible: `Tone locked to ${selectedTone}. Maintain consistent emotional cadence and delivery across all reels.`,
      isVoiceLocked,
      voice: selectedVoice,
      voiceSpeed: 1.0,
      voicePitch: 1.0,
      isTemplateLocked,
      template: selectedTemplate,
      templateStyleName: TEMPLATES.find((t) => t.id === selectedTemplate)?.name || selectedTemplate,
      aspectRatio: selectedRatio,
    };

    const newProject: Partial<StudioProject> = {
      id: projectId,
      title: title.trim() || `${selectedFormat.toUpperCase()} Project`,
      formatType: selectedFormat,
      description: `${selectedFormat === "series" ? "Episodic series" : selectedFormat} with locked memory.`,
      storyPrompt: storyPrompt.trim(),
      goal: "personal-brand",
      lockedMemory,
      seriesMeta:
        selectedFormat === "series"
          ? {
              seriesName: title.trim() || "My Series",
              currentEpisode: 1,
              totalPlannedEpisodes: episodeCount,
              episodes: [
                {
                  id: `ep-1-${Date.now()}`,
                  episodeNumber: 1,
                  title: `${title.trim() || "My Series"} - Episode 1`,
                  hook: storyPrompt.trim() || "Episode 1 Hook",
                  status: "in_progress",
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : undefined,
    };

    try {
      const res = await fetch("/api/studio/project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newProject),
      });
      const data = await res.json();
      if (data.success && data.project) {
        setSaveSuccessMsg(`Database file "${data.databaseFileName}" locked & saved!`);
        setTimeout(() => {
          onProjectCreated(data.project, storyPrompt.trim() || title.trim());
          onClose();
        }, 600);
      } else {
        alert("Failed to initialize project: " + (data.error || "Unknown error"));
      }
    } catch (e: any) {
      alert("Error creating project database: " + e.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectExistingProject = (proj: StudioProject) => {
    onProjectCreated(proj);
    onClose();
  };

  const handleDeleteProject = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this project database file?")) return;
    try {
      await fetch(`/api/studio/project?id=${id}`, { method: "DELETE" });
      setSavedProjects((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      console.error("Failed to delete project", err);
    }
  };

  return {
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
  };
}

