"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Download,
  Scissors,
  Zap,
  CheckCircle2,
  Clock,
  Volume2,
  VolumeX,
  Film,
  UserCheck,
  MessageSquare,
  Wand2,
  Volume1,
  Layers,
  Rocket,
  Palette,
  Loader2,
  AlertCircle,
  Edit3,
  Trash2,
  Sparkles,
  Check,
  X,
  MoveVertical,
  GripVertical,
  Eye,
  EyeOff,
  Sliders,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Plus,
  Minus,
} from "lucide-react";
import {
  ExplainerLayoutMode,
  PaletteId,
  VisualPalette,
  PALETTES,
  WordItem,
  SpokenStepBeat,
  SpokenContrastPlan,
  FaceSpaceCallout,
  SceneSegment,
  GalleryClipItem,
  buildSceneDialoguePlan,
  resolveActivePalette,
  extractWordsFromPlan,
  buildExplainerScenes,
  preloadExplainerBrollImages,
  ensureExplainerFontsLoaded,
  renderExplainerFrameToCanvas,
  exportExactExplainerMp4,
  inferIconKey,
  inferStoryVisualArchetype,
} from "@zeroedits/lib/pipeline-b/explainer-canvas-renderer";
import { CaptionStyleId, CAPTION_STYLES, CAPTION_STYLE_LIST } from "@zeroedits/lib/captions/styles";
import CaptionLayerOverlay from "@zeroedits/components/CaptionLayerOverlay";
import SparkLiveRunner from "@zeroedits/stages/SparkLiveRunner";

export type {
  ExplainerLayoutMode,
  PaletteId,
  VisualPalette,
  WordItem,
  SpokenStepBeat,
  SpokenContrastPlan,
  FaceSpaceCallout,
  SceneSegment,
  GalleryClipItem,
};

export {
  PALETTES,
  buildSceneDialoguePlan,
  STYLE_VISUAL_PREVIEWS,
  parseCustomTranscriptInput,
};

/**
 * Encodes an AudioBuffer into a standard WAV container blob (MIME: audio/mp3).
 * Plays universally across all media players and browsers.
 */
function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const out = new DataView(new ArrayBuffer(length));
  let pos = 0;

  const setUint16 = (data: number) => {
    out.setUint16(pos, data, true);
    pos += 2;
  };
  const setUint32 = (data: number) => {
    out.setUint32(pos, data, true);
    pos += 4;
  };

  // "RIFF"
  setUint32(0x46464952);
  setUint32(length - 8);
  // "WAVE"
  setUint32(0x45564157);

  // "fmt " chunk
  setUint32(0x20746d66);
  setUint32(16); // 16 for PCM
  setUint16(1); // Linear quantization (PCM)
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * 2 * numOfChan); // byte rate
  setUint16(numOfChan * 2); // block align
  setUint16(16); // 16-bit

  // "data" chunk
  setUint32(0x61746164);
  setUint32(length - pos - 4);

  const channels: Float32Array[] = [];
  for (let i = 0; i < numOfChan; i++) {
    channels.push(buffer.getChannelData(i));
  }

  for (let offset = 0; offset < buffer.length; offset++) {
    for (let ch = 0; ch < numOfChan; ch++) {
      let sample = Math.max(-1, Math.min(1, channels[ch][offset]));
      let intSample = sample < 0 ? sample * 32768 : sample * 32767;
      out.setInt16(pos, intSample, true);
      pos += 2;
    }
  }

  return new Blob([out], { type: "audio/mp3" });
}

function parseCustomTranscriptInput(input: string, totalDuration: number): WordItem[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  // 1. Try parsing JSON (Whisper / faster-whisper array or object)
  try {
    const parsed = JSON.parse(trimmed);
    let rawWords: any[] = [];
    if (Array.isArray(parsed)) {
      rawWords = parsed;
    } else if (parsed.segments && Array.isArray(parsed.segments)) {
      rawWords = parsed.segments.flatMap((s: any) => s.words || []);
    } else if (parsed.words && Array.isArray(parsed.words)) {
      rawWords = parsed.words;
    }
    if (rawWords.length > 0) {
      return rawWords
        .map((w: any) => ({
          word: String(w.word || w.text || "").trim(),
          start: typeof w.start === "number" ? w.start : 0,
          end: typeof w.end === "number" ? w.end : (w.start || 0) + 0.3,
        }))
        .filter((w) => w.word.length > 0);
    }
  } catch {}

  // 2. Parse SRT / VTT timestamps or raw text
  const cleanTokens = trimmed
    .replace(/^\d+\s+\d{2}:\d{2}:\d{2}[,\.]\d{3}\s+-->\s+\d{2}:\d{2}:\d{2}[,\.]\d{3}/gm, "")
    .replace(/\r?\n+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  if (cleanTokens.length === 0) return [];

  const timePerWord = Math.max(0.18, (totalDuration - 0.4) / cleanTokens.length);
  return cleanTokens.map((tok, i) => ({
    word: tok,
    start: +(i * timePerWord + 0.15).toFixed(2),
    end: +((i + 1) * timePerWord + 0.1).toFixed(2),
  }));
}

export function renderContextualIcon(
  iconKey: SpokenStepBeat["iconKey"],
  size = 16,
  className = ""
) {
  switch (iconKey) {
    case "scissors":
      return <Scissors size={size} className={className} />;
    case "captions":
      return <MessageSquare size={size} className={className} />;
    case "sparkles":
      return <Wand2 size={size} className={className} />;
    case "sound":
      return <Volume1 size={size} className={className} />;
    case "clock":
      return <Clock size={size} className={className} />;
    case "rocket":
      return <Rocket size={size} className={className} />;
    case "zap":
      return <Zap size={size} className={className} />;
    default:
      return <CheckCircle2 size={size} className={className} />;
  }
}

/** Visual Typography Previews for all 10 Caption Styles */
const STYLE_VISUAL_PREVIEWS: Record<
  CaptionStyleId,
  {
    tagline: string;
    renderText: () => React.ReactNode;
  }
> = {
  hormozi: {
    tagline: "Bold Montserrat 900 · Kinetic Pop",
    renderText: () => (
      <div className="flex items-center gap-1 font-black uppercase tracking-tight text-[11px]" style={{ fontFamily: "'Montserrat', sans-serif" }}>
        <span className="text-white drop-shadow-[0_1.5px_2px_#000]">SCALE</span>
        <span className="text-[#FFE814] bg-black/70 px-1 py-0.5 rounded drop-shadow-[0_1.5px_2px_#000]">VIRAL</span>
        <span className="text-[#00FF66] drop-shadow-[0_1.5px_2px_#000]">HOOK</span>
      </div>
    ),
  },
  beast: {
    tagline: "Heavy 3D Pop · MrBeast Energy",
    renderText: () => (
      <div className="flex items-center gap-1 font-black uppercase text-[11px] tracking-wide" style={{ fontFamily: "'Anton', 'Luckiest Guy', sans-serif" }}>
        <span className="text-[#FFE600] drop-shadow-[0_2px_0px_#000]">100%</span>
        <span className="text-white drop-shadow-[0_2px_0px_#000]">INSANE</span>
        <span className="text-[#FFE600] drop-shadow-[0_2px_0px_#000]">REEL</span>
      </div>
    ),
  },
  pinterest: {
    tagline: "DM Serif Display · Editorial Grace",
    renderText: () => (
      <div className="flex items-center gap-1 font-serif italic text-[11.5px] tracking-normal" style={{ fontFamily: "'DM Serif Display', serif" }}>
        <span className="text-[#FFF9F0]">modern</span>
        <span className="text-[#E6C687] font-semibold underline decoration-[#E6C687]/50">aesthetic</span>
        <span className="text-[#FFF9F0]/80">story</span>
      </div>
    ),
  },
  pill: {
    tagline: "Frosted Pill · Active Word Glow",
    renderText: () => (
      <div className="px-2 py-0.5 rounded-full bg-black/80 border border-white/30 backdrop-blur-sm flex items-center gap-1 text-[10px] font-bold" style={{ fontFamily: "'Poppins', sans-serif" }}>
        <span className="text-white/80">SMART</span>
        <span className="text-[#FFE814] font-extrabold bg-[#FF4A1C]/80 px-1 rounded">ACTIVE</span>
        <span className="text-white/80">PILL</span>
      </div>
    ),
  },
  neon: {
    tagline: "Electric Cyan Glow · High Voltage",
    renderText: () => (
      <div className="flex items-center gap-1 uppercase tracking-wider text-[11px] font-extrabold" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
        <span className="text-white drop-shadow-[0_0_8px_#00F0FF]">FUTURE</span>
        <span className="text-[#00F0FF] drop-shadow-[0_0_10px_#00F0FF]">CYBER</span>
        <span className="text-white drop-shadow-[0_0_8px_#00F0FF]">GLOW</span>
      </div>
    ),
  },
  cinzel: {
    tagline: "Roman Serif · Luxury Metallic Gold",
    renderText: () => (
      <div className="flex items-center gap-1.5 uppercase tracking-[0.16em] text-[10px] font-serif font-bold" style={{ fontFamily: "'Cinzel', serif" }}>
        <span className="text-[#FAF5E8]/80">LEGACY</span>
        <span className="text-[#E5C378] font-extrabold drop-shadow-[0_1px_3px_rgba(229,195,120,0.5)]">EMPIRE</span>
      </div>
    ),
  },
  editorial: {
    tagline: "Bodoni Moda · High Fashion Noir",
    renderText: () => (
      <div className="flex items-center gap-1 font-serif italic text-[11.5px]" style={{ fontFamily: "'Bodoni Moda', serif" }}>
        <span className="text-white">The</span>
        <span className="text-[#E5A88B] font-bold">Refined</span>
        <span className="text-white/80">Cut</span>
      </div>
    ),
  },
  trailer: {
    tagline: "Impact Block Caps · Cinematic Trailer",
    renderText: () => (
      <div className="flex items-center gap-1 uppercase tracking-[0.15em] text-[10.5px] font-black" style={{ fontFamily: "'Anton', sans-serif" }}>
        <span className="text-white">DON&apos;T</span>
        <span className="text-[#FF2D20] drop-shadow-[0_0_6px_#FF2D20]">BLINK</span>
        <span className="text-white">NOW</span>
      </div>
    ),
  },
  clean: {
    tagline: "Modern Inter · Clean Subtitles",
    renderText: () => (
      <div className="flex items-center gap-1 text-[10.5px] font-medium" style={{ fontFamily: "'Inter', sans-serif" }}>
        <span className="text-white/80">Clean</span>
        <span className="text-white font-extrabold underline decoration-white/40">dialogue</span>
        <span className="text-white/80">flow</span>
      </div>
    ),
  },
  whisper: {
    tagline: "Jost Tracking · Subtle Minimalist",
    renderText: () => (
      <div className="flex items-center gap-1 uppercase text-[9.5px] font-light tracking-[0.22em]" style={{ fontFamily: "'Jost', sans-serif" }}>
        <span className="text-white/60">QUIET</span>
        <span className="text-white font-medium">WHISPER</span>
      </div>
    ),
  },
};

interface TalkingHeadExplainerStageProps {
  cleanVideoUrl?: string;
  finalVideoUrl?: string;
  runId?: string;
  editPlan?: any;
  sparkCode?: string;
  beats?: any[];
  topic?: string;
  compact?: boolean;
  previewCropRatio?: "9:16" | "16:9";
  galleryClips?: GalleryClipItem[];
  soundEffectsUrl?: string;
  soundEffectsEnabled?: boolean;
  externalIsPlaying?: boolean;
  onExternalTogglePlay?: () => void;
  onExportMP4?: () => void;
  onRecreateScene?: (sceneIndex: number, instruction: string, visualStyle?: string, customStart?: number, customEnd?: number) => Promise<any> | any;
}

/**
 * TalkingHeadExplainerStage
 * 
 * Unified Preview & Export Stage with Interactive Edit Mode:
 * - Direct mouse-click deletion & editing of overlay callouts, steps, and headlines
 * - Shiftable CC titles (Top, Center, Bottom) with live positioning
 * - Exact scene-by-scene navigation and scrubber
 * - Pinned scene recreation ("Pin Recreate") with live progress
 * - 100% visual parity between live preview and exported MP4
 */

export type { TalkingHeadExplainerStageProps };
