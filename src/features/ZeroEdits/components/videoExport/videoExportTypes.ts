export interface StoryboardBeat {
  id: number;
  label: string;
  duration: string;
  script: string;
  durNum?: number;
  tone?: string;
  role?: string;
  start?: number;
  end?: number;
  visualDesc?: string;
  voiceover?: string;
  headline?: string;
  sub?: string;
  text?: string;
  camera?: string;
  lighting?: string;
  sound?: string;
  motion?: string;
  color?: string;
  emoji?: string;
}

export interface VoiceTrackInfo {
  id: number | string;
  url: string;
  start: number;
  end: number;
  duration: number;
  hasAudio: boolean;
}

export interface GalleryBrollSegment {
  start: number;
  end: number;
  assetUrl?: string;
  galleryClipKind?: "video" | "image";
  assetStart?: number;
  galleryClipName?: string;
}

export interface VideoExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  aspectRatio?: "9:16" | "16:9";
  beats: StoryboardBeat[];
  duration?: number;
  timing?: string;
  theme?: any;
  topic?: string;
  format?: string;
  storyboard?: any;
  sparkCode?: string;
  renderedVideoUrl?: string;
  onVideoFinalized?: (url: string) => void;
  voiceTracks?: VoiceTrackInfo[];
  soundEffectsUrl?: string;
  soundEffectsEnabled?: boolean;
  pipelineBRunId?: string;
  regeneratedSceneCode?: string;
  regeneratedSceneDuration?: number;
  pipelineBVideoUrl?: string;
  editPlan?: any;
  regeneratedSceneStart?: number;
  regeneratedSceneCameraPacing?: Array<{ time: number; zoom: number }>;
  galleryBrollSegments?: GalleryBrollSegment[];
}

