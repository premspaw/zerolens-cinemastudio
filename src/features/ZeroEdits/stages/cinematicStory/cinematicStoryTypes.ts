export type CameraMotionType =
  | "push_in"
  | "pull_out"
  | "pan_left"
  | "pan_right"
  | "tilt_up"
  | "dramatic_zoom"
  | "slow_drift";

export type AtmosphereType =
  | "sakura"
  | "embers"
  | "rain"
  | "starlight"
  | "golden_dust"
  | "snow"
  | "wind_streaks"
  | "none";

export type LightingMoodType =
  | "golden_hour"
  | "twilight"
  | "moonlight"
  | "neon_night"
  | "stormy"
  | "sunbeams";

export type VisualEffectType =
  | "divine_aura"
  | "lightning_flash"
  | "speed_lines"
  | "sun_flare"
  | "shockwave"
  | "magic_sparkles"
  | "none";

export type ForegroundMotionType =
  | "pop_up"
  | "pop_in_left"
  | "pop_in_right"
  | "zoom_pop"
  | "float_parallax";

export interface CinematicStoryScene {
  id: string;
  index: number;
  start: number;
  end: number;
  duration: number;
  spokenText: string;
  headline: string;
  visualPrompt: string;
  cameraMotion: CameraMotionType;
  atmosphere?: AtmosphereType;
  lightingMood?: LightingMoodType;
  visualEffect?: VisualEffectType;
  assetUrl?: string;
  backgroundAssetUrl?: string;
  foregroundAssetUrl?: string;
  foregroundMotion?: ForegroundMotionType;
}

export interface CinematicWordItem {
  word: string;
  start: number;
  end: number;
}

export interface SpokenClauseItem {
  text: string;
  start: number;
  end: number;
  words: CinematicWordItem[];
}

export interface CinematicStoryStageProps {
  audioUrl?: string;
  finalVideoUrl?: string;
  scenes?: CinematicStoryScene[];
  words?: CinematicWordItem[];
  duration?: number;
  topic?: string;
  style?: string;
  runId?: string;
  aspectRatio?: "9:16" | "16:9";
  onDownloadMp4?: () => void;
}

