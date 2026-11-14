export interface StoryboardBeat {
  id: number;
  label: string;
  duration: string;
  script: string;
  visualDesc?: string;
  voiceover?: string;
  motion?: string;
  camera?: string;
  transition?: string;
  sound?: string;
  start?: number;
  end?: number;
  spokenReference?: string;
  description?: string;
}

export interface WonderStoryboardProps {
  beats: StoryboardBeat[];
  storyboard?: any;
  editPlan?: any;
  pipeline?: "pipeline-a" | "pipeline-b";
  pipelineBRunId?: string;
  status?: "storyboarding" | "rendering" | "ready" | "error";
  error?: string;
  onPlay: () => void;
  onRetry?: () => void;
  onApproveCuts?: () => void;
  onRebuildCuts?: (customCuts: any[], updatedState?: any) => void;
  onSeekTime?: (timeSec: number) => void;
  disabled?: boolean;
  timing?: string;
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    estimated?: boolean;
  };
  modelUsed?: string;
  engine?: string;
  shortsCharged?: number;
  voiceEnabled?: boolean;
  voiceTracks?: any[];
  onEdit?: (scene: number) => void;
  onRecreateScene?: (
    sceneIndex: number,
    instruction: string,
    customStart?: number,
    customEnd?: number,
    visualStyle?: string
  ) => Promise<any> | any;
  unifiedMode?: boolean;
  format?: string;
  activeBeat?: number;
  isGenerating?: boolean;
  generatingStep?: string;
  soundEffectsTrack?: { url: string; count?: number; cues?: any[] };
  onSelectBeat?: (index: number) => void;
  onSoundTrackGenerated?: (track: { url: string; count?: number; cues?: any[] }) => void;
}

export function suppliedText(value: unknown): string {
  return typeof value === "string" && value.trim().toLowerCase() !== "none"
    ? value.trim()
    : "";
}

export function sceneTiming(beat: StoryboardBeat): string {
  if (Number.isFinite(beat.start) && Number.isFinite(beat.end)) {
    return `${beat.start}s – ${beat.end}s`;
  }
  return beat.duration;
}

