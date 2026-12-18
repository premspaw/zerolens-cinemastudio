"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Disc3, Loader2, Play, Pause, RotateCcw, Volume2, VolumeX, Download, Maximize2 } from "lucide-react";
import Pip, {
  inferPipMoodFromContext,
  inferPipScenePersona,
  cleanZeeDialogue,
  type PipMood,
  type PipActionType,
} from "../components/Pip";
import SparkLiveRunner from "./SparkLiveRunner";
import TalkingHeadExplainerStage from "./TalkingHeadExplainerStage";
import CinematicStoryStage from "./CinematicStoryStage";
import ProceduralStage from "./ProceduralStage";
import type { SceneScript } from "../lib/procedural-engine";
import type { GalleryClipItem } from "../lib/pipeline-b/explainer-canvas-renderer";
import {
  type FormatType,
  type Beat,
  type TimingType,
  type VoiceType,
  type VoiceTrack,
  type ThemeConfig,
  type VideoAspectRatio,
  type ChatMessageItem,
  TEMPLATES,
  VOICE_OPTIONS,
} from "../types";
import { getApiUrl } from "../../../config/apiConfig";

export interface PreviewCardProps {
  format: FormatType | string;
  beats: Beat[];
  activeBeat: number;
  isPlaying: boolean;
  voice: VoiceType;
  timing: TimingType;
  voiceTracks?: VoiceTrack[];
  soundEffectsUrl?: string;
  soundEffectsEnabled?: boolean;
  voiceEnabled?: boolean;
  theme?: ThemeConfig;
  compact?: boolean;
  isGenerating?: boolean;
  generatingStep?: string;
  sparkCode?: string;
  storyboard?: any;
  editPlan?: any;
  topic?: string;
  videoUrl?: string;
  finalDownloadUrl?: string;
  renderedVideoUrl?: string;
  onVideoFinalized?: (url: string) => void;
  audioStory?: any;
  proceduralStory?: ChatMessageItem["proceduralStory"];
  onUpdateProceduralScript?: (updated: SceneScript) => void;
  onRetry?: () => void;
  errorMessage?: string | null;
  onReady?: () => void;
  onError?: (message: string) => void;
  onExportMP4?: () => void;
  onRecreateScene?: (sceneIndex: number, instruction: string, visualStyle?: string) => Promise<any> | any;
  galleryClips?: GalleryClipItem[];
  aspectRatio?: VideoAspectRatio;
  onTogglePlay?: () => void;
  onSelectBeat?: (beatIndex: number) => void;
}

export default function PreviewCard({
  format,
  beats,
  activeBeat,
  isPlaying,
  voice,
  timing,
  voiceTracks = [],
  soundEffectsUrl,
  soundEffectsEnabled = true,
  voiceEnabled = false,
  theme,
  compact = false,
  isGenerating = false,
  generatingStep = "",
  sparkCode = "",
  storyboard,
  editPlan,
  topic = "",
  videoUrl,
  finalDownloadUrl,
  renderedVideoUrl,
  onVideoFinalized,
  audioStory,
  proceduralStory,
  onUpdateProceduralScript,
  onRetry,
  errorMessage,
  onReady,
  onError,
  onExportMP4,
  onRecreateScene,
  galleryClips = [],
  aspectRatio = "9:16",
  onTogglePlay,
  onSelectBeat,
}: PreviewCardProps) {
  const beatsDuration = beats.reduce(
    (m, b) => Math.max(m, typeof b.end === "number" ? b.end : 0),
    0
  );
  const uploadedDuration = voiceTracks?.find((track) => String(track.id).startsWith("upload-"))?.duration || 0;
  const durationNum = Math.max(beatsDuration, Number(storyboard?.duration) || 0, uploadedDuration) || Number(timing.replace("s", "")) || 10;
  const effectiveTheme = theme || (format !== "auto" && TEMPLATES[format] ? TEMPLATES[format] : null);
  const [showCleanCut, setShowCleanCut] = useState(false);
  const [sparkRuntimeFailed, setSparkRuntimeFailed] = useState(false);
  const [finalizedVideoFailed, setFinalizedVideoFailed] = useState(false);
  const finalizedVideoRef = useRef<HTMLVideoElement | null>(null);
  const [finalizedPlaying, setFinalizedPlaying] = useState(true);
  const [finalizedMuted, setFinalizedMuted] = useState(false);
  const [finalizedTime, setFinalizedTime] = useState(0);
  const [finalizedDur, setFinalizedDur] = useState(durationNum);
  const onVideoFinalizedRef = useRef(onVideoFinalized);
  onVideoFinalizedRef.current = onVideoFinalized;

  useEffect(() => {
    setSparkRuntimeFailed(false);
  }, [sparkCode]);

  useEffect(() => {
    setFinalizedVideoFailed(false);
  }, [renderedVideoUrl]);

  const resolvedFinalizedVideoUrl = renderedVideoUrl
    ? renderedVideoUrl.startsWith("/api/")
      ? getApiUrl(renderedVideoUrl)
      : renderedVideoUrl
    : "";
  const useFinalizedMp4Stage = Boolean(resolvedFinalizedVideoUrl && !finalizedVideoFailed);

  const useSparkStage = Boolean(
    !useFinalizedMp4Stage && (sparkCode || ((errorMessage || storyboard) && !sparkRuntimeFailed))
  );

  const beatAudioRef = useRef<HTMLAudioElement | null>(null);
  const soundEffectsAudioRef = useRef<HTMLAudioElement | null>(null);
  const sfxUnlockPendingRef = useRef(false);
  const voicedBeatRef = useRef(-1);
  const wasPlayingRef = useRef(true);
  const lastSfxTimeRef = useRef(0);
  const lastSfxPlayingRef = useRef(false);
  const uploadedNarration = voiceTracks?.length === 1 && String(voiceTracks[0]?.id).startsWith("upload-")
    ? voiceTracks[0]
    : null;
  const hasActiveVoice = Boolean((voiceEnabled && voiceTracks?.some((t) => t?.hasAudio)) || uploadedNarration);

  const lastPreparedKeyRef = useRef<string>("");

  // Auto-finalize Pipeline A animation into a stored H.264/AAC MP4 (video + voice + SFX)
  // in the background and save its URL onto the reel so refreshes, revisits & downloads
  // play the saved video instantly without re-running code or consuming tokens.
  useEffect(() => {
    if (
      isGenerating ||
      videoUrl ||
      audioStory ||
      useFinalizedMp4Stage ||
      !sparkCode ||
      sparkCode.trim().length <= 30
    ) {
      return undefined;
    }
    const audioTracksPayload = (voiceTracks || [])
      .filter((t) => t?.hasAudio && t?.url)
      .map((t) => ({ url: t.url, start: t.start }));
    const mobileFriendly = typeof window !== "undefined" && window.innerWidth < 1024;
    const payload = {
      sparkCode,
      storyboard,
      beats,
      format,
      duration: durationNum,
      fps: 30,
      aspectRatio,
      audioTracks: audioTracksPayload,
      soundEffectsUrl: soundEffectsEnabled ? (soundEffectsUrl || "") : "",
      soundEffectsEnabled: Boolean(soundEffectsEnabled),
      mobileFriendly,
    };
    const key = `${sparkCode.length}:${durationNum}:${aspectRatio}:${audioTracksPayload.map((t) => t.url).join("|")}:${soundEffectsEnabled ? soundEffectsUrl || "" : ""}:${mobileFriendly}`;
    if (lastPreparedKeyRef.current === key) return undefined;

    let cancelled = false;
    const controller = new AbortController();
    // Give in-flight SFX a brief 4.5s window to land before pre-bundling MP4 (instead of sitting idle for 12s)
    const delayMs = soundEffectsEnabled && !soundEffectsUrl && beats.length > 0 ? 4500 : 800;
    const timer = setTimeout(() => {
      lastPreparedKeyRef.current = key;
      void (async () => {
        try {
          const prepRes = await fetch(getApiUrl("/api/render-video/prepare"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const prepJson = await prepRes.json().catch(() => null);
          if (cancelled || !prepJson?.success || !prepJson?.renderHash) return;

          const rHash = String(prepJson.renderHash);
          if (prepJson.status === "ready") {
            const finalUrl = String(prepJson.r2Url || prepJson.downloadPath || `/api/render-video/file/${rHash}`);
            onVideoFinalizedRef.current?.(finalUrl);
            return;
          }

          // Quietly poll until server finishes baking the MP4, then store its URL on the reel
          const pollStart = Date.now();
          while (!cancelled && Date.now() - pollStart < 6 * 60 * 1000) {
            await new Promise((r) => setTimeout(r, 3000));
            if (cancelled) return;
            const stRes = await fetch(getApiUrl(`/api/render-video/status/${encodeURIComponent(rHash)}`), {
              method: "GET",
              cache: "no-store",
              signal: controller.signal,
            }).catch(() => null);
            const stJson = stRes && stRes.ok ? await stRes.json().catch(() => null) : null;
            if (!stJson?.success) continue;
            if (stJson.status === "ready") {
              const finalUrl = String(stJson.r2Url || stJson.downloadPath || `/api/render-video/file/${rHash}`);
              if (!cancelled) onVideoFinalizedRef.current?.(finalUrl);
              return;
            }
            if (stJson.status === "failed" || stJson.status === "missing") {
              return;
            }
          }
        } catch {
          // Non-fatal: live preview still works and Download can still render on demand
        }
      })();
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      try { controller.abort(); } catch {}
    };
  }, [
    isGenerating,
    videoUrl,
    audioStory,
    useFinalizedMp4Stage,
    sparkCode,
    storyboard,
    beats,
    format,
    durationNum,
    aspectRatio,
    voiceTracks,
    soundEffectsUrl,
    soundEffectsEnabled,
  ]);

  const sfxConfigRef = useRef({ compact, hasActiveVoice, soundEffectsEnabled });
  sfxConfigRef.current = { compact, hasActiveVoice, soundEffectsEnabled };

  useEffect(() => {
    if (!soundEffectsUrl) return;
    const cdnMatch = soundEffectsUrl.match(/\/pipeline-b\/([^/?#]+)\/sfx\.wav/i);
    const normalizedSfxPath = cdnMatch
      ? `/api/pipeline-b/media/${cdnMatch[1]}/sfx?download=1`
      : soundEffectsUrl;
    const resolvedSfxUrl = normalizedSfxPath.startsWith("/api/")
      ? getApiUrl(normalizedSfxPath)
      : normalizedSfxPath;

    let cancelled = false;
    let objectUrl: string | null = null;
    const controller = new AbortController();
    const fetchTimeout = window.setTimeout(() => controller.abort(), 25000);
    const audio = new Audio();
    audio.preload = "auto";
    audio.loop = false;
    // Gently duck SFX well underneath narration so speech is always clear
    audio.volume = sfxConfigRef.current.hasActiveVoice ? 0.22 : 0.90;
    soundEffectsAudioRef.current = audio;

    const tryStartSfx = () => {
      const cfg = sfxConfigRef.current;
      if (cancelled || cfg.compact || !cfg.soundEffectsEnabled || !lastSfxPlayingRef.current || !audio.src) return;
      const t = Math.max(0, lastSfxTimeRef.current || 0);
      const maxT = Number.isFinite(audio.duration) ? Math.max(0, audio.duration - 0.05) : Infinity;
      if (t < maxT) {
        try {
          audio.currentTime = t;
        } catch {}
        const p = audio.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            sfxUnlockPendingRef.current = false;
          }).catch((err) => {
            if (err?.name === "NotAllowedError") {
              sfxUnlockPendingRef.current = true;
            }
          });
        }
      }
    };

    audio.addEventListener("canplay", tryStartSfx, { once: true });

    void (async () => {
      try {
        const res = await fetch(resolvedSfxUrl, { cache: "no-store", signal: controller.signal });
        window.clearTimeout(fetchTimeout);
        if (!res.ok || cancelled) {
          if (!cancelled) {
            audio.src = resolvedSfxUrl;
            audio.load();
          }
          return;
        }
        const blob = await res.blob();
        if (cancelled || !blob.size) return;
        objectUrl = URL.createObjectURL(blob);
        audio.src = objectUrl;
        audio.load();
        tryStartSfx();
      } catch {
        window.clearTimeout(fetchTimeout);
        // Fallback to direct media URL streaming if blob fetch aborted/failed
        if (!cancelled && !audio.src) {
          audio.src = resolvedSfxUrl;
          audio.load();
        }
      }
    })();

    const handleUserUnlock = () => {
      const cfg = sfxConfigRef.current;
      if (!sfxUnlockPendingRef.current || !audio.src || cfg.compact || !cfg.soundEffectsEnabled) return;
      sfxUnlockPendingRef.current = false;
      try {
        audio.currentTime = Math.max(0, lastSfxTimeRef.current || 0);
      } catch {}
      void audio.play().catch(() => {});
    };
    window.addEventListener("pointerdown", handleUserUnlock, { passive: true });
    window.addEventListener("keydown", handleUserUnlock, { passive: true });
    return () => {
      cancelled = true;
      window.clearTimeout(fetchTimeout);
      try { controller.abort(); } catch {}
      audio.removeEventListener("canplay", tryStartSfx);
      window.removeEventListener("pointerdown", handleUserUnlock);
      window.removeEventListener("keydown", handleUserUnlock);
      sfxUnlockPendingRef.current = false;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      if (objectUrl) {
        try { URL.revokeObjectURL(objectUrl); } catch {}
      }
      if (soundEffectsAudioRef.current === audio) soundEffectsAudioRef.current = null;
    };
  }, [soundEffectsUrl]);

  // Update SFX volume / mute state in-place without re-fetching or restarting playback
  useEffect(() => {
    const audio = soundEffectsAudioRef.current;
    if (!audio) return;
    audio.volume = hasActiveVoice ? 0.22 : 0.90;
    if (compact || !soundEffectsEnabled) {
      audio.pause();
    } else if (lastSfxPlayingRef.current && audio.src && audio.paused) {
      const t = Math.max(0, lastSfxTimeRef.current || 0);
      const maxT = Number.isFinite(audio.duration) ? Math.max(0, audio.duration - 0.05) : Infinity;
      if (t < maxT) {
        try { audio.currentTime = t; } catch {}
        void audio.play().catch(() => {});
      }
    }
  }, [compact, hasActiveVoice, soundEffectsEnabled]);

  const syncSoundEffects = useCallback((time: number, playing: boolean) => {
    lastSfxTimeRef.current = time;
    lastSfxPlayingRef.current = playing;
    const audio = soundEffectsAudioRef.current;
    if (!audio || !audio.src) return;
    if (compact || !playing || !soundEffectsEnabled) {
      audio.pause();
      return;
    }
    const maxT = Number.isFinite(audio.duration) ? Math.max(0, audio.duration - 0.05) : Infinity;
    if (time < maxT && Math.abs(audio.currentTime - time) > 0.35) {
      try {
        audio.currentTime = Math.max(0, time);
      } catch {}
    }
    if (audio.paused && time < maxT) {
      const p = audio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          sfxUnlockPendingRef.current = false;
        }).catch((err) => {
          if (err?.name === "NotAllowedError") {
            sfxUnlockPendingRef.current = true;
          }
        });
      }
    }
  }, [compact, soundEffectsEnabled]);

  const syncUploadedNarration = useCallback((time: number, playing: boolean) => {
    if (!uploadedNarration?.url) return;
    let audio = beatAudioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = "auto";
      beatAudioRef.current = audio;
    }
    if (audio.dataset.trackUrl !== uploadedNarration.url) {
      audio.pause();
      audio.src = uploadedNarration.url;
      audio.dataset.trackUrl = uploadedNarration.url;
      audio.currentTime = Math.max(0, time);
    }
    if (!playing) {
      audio.pause();
      return;
    }
    const withinAudio = !Number.isFinite(audio.duration) || time < audio.duration;
    if (Number.isFinite(audio.duration) && Math.abs(audio.currentTime - time) > 0.35 && withinAudio) {
      try { audio.currentTime = Math.max(0, time); } catch {}
    }
    if (audio.paused && withinAudio) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
    }
  }, [uploadedNarration]);

  const stopVoice = useCallback((destroy = false) => {
    voicedBeatRef.current = -1;
    const a = beatAudioRef.current;
    if (a) {
      try {
        a.pause();
        if (destroy) {
          a.removeAttribute("src");
          a.load();
          beatAudioRef.current = null;
        }
      } catch {}
    }
    const sfx = soundEffectsAudioRef.current;
    if (sfx) {
      try {
        sfx.pause();
        if (destroy) {
          sfx.removeAttribute("src");
          sfx.load();
          soundEffectsAudioRef.current = null;
        }
      } catch {}
    }
  }, []);

  const playBeatVoice = useCallback(
    (index: number) => {
      if (!voiceEnabled) return;
      const track = voiceTracks?.[index];
      const a0 = beatAudioRef.current;
      if (!track || !track.hasAudio) {
        voicedBeatRef.current = index;
        if (a0) {
          try {
            a0.pause();
          } catch {}
        }
        return;
      }
      if (voicedBeatRef.current === index) return;
      voicedBeatRef.current = index;
      let a = a0;
      if (!a) {
        a = new Audio();
        a.preload = "auto";
        beatAudioRef.current = a;
      }
      try {
        a.pause();
        a.src = track.url;
        a.currentTime = 0;
        const p = a.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      } catch {}
    },
    [voiceEnabled, voiceTracks]
  );

  const beatIndexAt = useCallback(
    (t: number) => {
      for (let i = 0; i < beats.length; i++) {
        const b = beats[i];
        const s = typeof b.start === "number" ? b.start : i * 2.5;
        const e = typeof b.end === "number" ? b.end : (i + 1) * 2.5;
        if (t >= s && t < e) return i;
      }
      return beats.length ? beats.length - 1 : -1;
    },
    [beats]
  );

  const handleVoiceTime = useCallback(
    (t: number, playing: boolean) => {
      syncSoundEffects(t, playing);
      const idx = beatIndexAt(t);
      if (uploadedNarration) {
        syncUploadedNarration(t, playing);
        return;
      }
      if (!playing) {
        wasPlayingRef.current = false;
        const a = beatAudioRef.current;
        if (a) {
          try {
            a.pause();
          } catch {}
        }
        return;
      }
      if (!wasPlayingRef.current) {
        wasPlayingRef.current = true;
        voicedBeatRef.current = -1;
      }
      if (idx >= 0) playBeatVoice(idx);
    },
    [beatIndexAt, playBeatVoice, uploadedNarration, syncUploadedNarration, syncSoundEffects]
  );

  const activeVideoUrl = showCleanCut ? (videoUrl || finalDownloadUrl) : (finalDownloadUrl || videoUrl);

  useEffect(() => {
    if (useSparkStage || useFinalizedMp4Stage || activeVideoUrl) return;
    const currentBeatStart =
      typeof beats[activeBeat]?.start === "number" ? beats[activeBeat].start : activeBeat * 2.5;
    syncSoundEffects(currentBeatStart, isPlaying);
    if (!isPlaying) {
      wasPlayingRef.current = false;
      const a = beatAudioRef.current;
      if (a) {
        try {
          a.pause();
        } catch {}
      }
      return;
    }
    if (!wasPlayingRef.current) {
      wasPlayingRef.current = true;
      voicedBeatRef.current = -1;
    }
    playBeatVoice(activeBeat);
  }, [activeBeat, isPlaying, useSparkStage, useFinalizedMp4Stage, activeVideoUrl, beats, playBeatVoice, syncSoundEffects]);

  useEffect(() => {
    stopVoice();
    wasPlayingRef.current = true;
  }, [sparkCode, beats.length, stopVoice]);

  useEffect(() => () => stopVoice(true), [stopVoice]);

  useEffect(() => {
    if (activeVideoUrl || useFinalizedMp4Stage || audioStory || proceduralStory) {
      stopVoice();
    }
  }, [activeVideoUrl, useFinalizedMp4Stage, audioStory, proceduralStory, stopVoice]);

  useEffect(() => {
    if (!useFinalizedMp4Stage) return;
    const vid = finalizedVideoRef.current;
    if (!vid) return;
    setFinalizedPlaying(isPlaying);
    if (isPlaying) {
      vid.play().catch(() => {
        vid.muted = true;
        setFinalizedMuted(true);
        vid.play().catch(() => {});
      });
    } else {
      vid.pause();
    }
  }, [isPlaying, useFinalizedMp4Stage]);

  const [GeneratingClock, setGeneratingElapsedSec] = useState(0);
  useEffect(() => {
    if (!isGenerating) {
      setGeneratingElapsedSec(0);
      return;
    }
    const startMs = Date.now();
    const id = window.setInterval(() => {
      setGeneratingElapsedSec(Math.floor((Date.now() - startMs) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isGenerating]);

  if (isGenerating && (!activeVideoUrl || (!editPlan && !finalDownloadUrl && !sparkCode))) {
    const isEditingMode =
      format === "cutout" ||
      format === "storyExplainer" ||
      Boolean(editPlan) ||
      /cut|speech|transcri|edit/i.test(generatingStep || "");
    const phaseIndex = Math.floor(GeneratingClock / 4);
    const livePhases: Array<{ mood: PipMood; action: PipActionType; text: string }> = isEditingMode
      ? [
          { mood: "listening", action: "tilt-right", text: "Listening to your speech & mapping word timestamps..." },
          { mood: "reading", action: "float", text: "Scanning retakes, pauses & dead air to make clean cuts..." },
          { mood: "teaching", action: "wave", text: "Choreographing zoom punch-ins & visual callouts per scene..." },
          { mood: "writing", action: "bounce", text: "Syncing kinetic captions & sound effects to your voice..." },
          { mood: "excited", action: "spin-right", text: "Polishing your final edited reel — almost ready to watch!" },
        ]
      : [
          { mood: "thinking", action: "tilt-right", text: "Structuring your hook & storyboard beats..." },
          { mood: "teaching", action: "wave", text: "Designing scene visuals & character expressions..." },
          { mood: "writing", action: "float", text: "Animating 60fps motion keyframes & transitions..." },
          { mood: "idea", action: "bounce", text: "Layering voiceover & sound effects across scenes..." },
          { mood: "excited", action: "spin-right", text: "Stitching all scenes together — your video is coming out!" },
        ];
    const activePhase = livePhases[phaseIndex % livePhases.length];
    const hasSceneBeats = Array.isArray(beats) && beats.length > 0;
    const previewSceneIdx = hasSceneBeats ? phaseIndex % beats.length : 0;
    const scenePersona = hasSceneBeats
      ? inferPipScenePersona(beats[previewSceneIdx], previewSceneIdx, beats.length)
      : null;

    const stageMood: PipMood = scenePersona
      ? scenePersona.mood
      : generatingStep
      ? inferPipMoodFromContext(generatingStep, activePhase.mood)
      : activePhase.mood;
    const stageAction: PipActionType = scenePersona ? scenePersona.action : activePhase.action;
    const cleanSpeech = scenePersona
      ? scenePersona.commentary
      : generatingStep && phaseIndex % 2 === 0
      ? cleanZeeDialogue(generatingStep, stageMood, isEditingMode)
      : activePhase.text;
    const mins = String(Math.floor(GeneratingClock / 60)).padStart(2, "0");
    const secs = String(GeneratingClock % 60).padStart(2, "0");

    return (
      <div
        className={`aspect-[9/16] w-full rounded-[22px] border-2 border-[#252A3A] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)] overflow-hidden relative bg-[#0B0C10] text-white flex flex-col items-center justify-between p-5 text-center select-none ${
          compact ? "scale-[0.98]" : ""
        }`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(213,255,64,0.12)_0%,transparent_65%)] pointer-events-none" />
        <div className="absolute inset-0 opacity-[0.035] pointer-events-none bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]" />

        {/* Top status header + Live Clock */}
        <div className="w-full flex items-center justify-between text-[9.5px] mono uppercase tracking-wider px-1 z-10">
          <div className="flex items-center gap-1.5 font-bold text-[#D5FF40]">
            <span className="w-2 h-2 rounded-full bg-[#D5FF40] animate-ping" />
            <span>{isEditingMode ? "Editing Video" : "Animating Reel"}</span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141722] border border-[#2A2E3D] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#D5FF40]">
            <Loader2 size={10} className="animate-spin text-[#D5FF40]" />
            {mins}:{secs}
          </span>
        </div>

        {/* Center Animated Stage */}
        <div className="w-full max-w-[270px] flex flex-col items-center gap-3 relative z-10 my-auto">
          <div className="relative flex items-center justify-center">
            <div className="absolute -inset-3 rounded-full border border-dashed border-[#D5FF40]/30 animate-[spin_10s_linear_infinite] pointer-events-none" />
            <Pip
              mood={stageMood}
              action={stageAction}
              size={80}
              interactive={true}
              showDialogue={true}
              question={cleanSpeech}
            />
          </div>

          <div className="mt-1 rounded-2xl border border-[#242938] bg-[#12151E]/90 px-3.5 py-2.5 w-full space-y-1.5">
            <p className="text-[11.5px] font-bold text-white">
              {isEditingMode
                ? "Your edited video is getting ready..."
                : "Your animation is getting ready..."}
            </p>
            <p className="text-[10px] leading-relaxed text-[#C0C2B8]">
              {generatingStep
                ? generatingStep
                : isEditingMode
                ? "Cutting dead air, syncing captions & rendering overlays."
                : "Building scene visuals, motion choreography & sound effects."}
            </p>
            <p className="mono text-[9px] text-[#D5FF40]/85 pt-0.5">
              Est. time: ~1–5 mins • Keep this tab open
            </p>
          </div>
        </div>

        {/* Bottom Progress Bar */}
        <div className="w-full flex flex-col items-center gap-1.5 z-10">
          <div className="w-full h-1.5 bg-[#14161D] border border-[#252A3A] rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-[#D5FF40] via-[#00FF87] to-[#D5FF40] w-2/3 animate-pulse rounded-full" />
          </div>
          <span className="mono text-[8.5px] uppercase tracking-widest text-[#C0C2B8]">
            {isEditingMode ? "AI Video Editor Active" : "60fps Motion Engine Active"}
          </span>
        </div>
      </div>
    );
  }

  if (activeVideoUrl) {
    return (
      <TalkingHeadExplainerStage
        key={editPlan?.runId || editPlan?.planId || activeVideoUrl}
        cleanVideoUrl={videoUrl}
        finalVideoUrl={finalDownloadUrl}
        runId={editPlan?.runId || editPlan?.planId}
        editPlan={editPlan}
        sparkCode={sparkCode}
        beats={beats}
        topic={topic}
        compact={compact}
        previewCropRatio={aspectRatio}
        galleryClips={galleryClips}
        soundEffectsUrl={soundEffectsUrl}
        soundEffectsEnabled={soundEffectsEnabled}
        externalIsPlaying={isPlaying}
        onExternalTogglePlay={onTogglePlay}
        onExportMP4={onExportMP4}
        onRecreateScene={onRecreateScene}
      />
    );
  }

  if (useFinalizedMp4Stage) {
    const safeDur = Math.max(0.1, finalizedDur || durationNum || 10);
    const fmtSec = (s: number) => {
      const m = Math.floor(s / 60);
      const sec = Math.floor(s % 60);
      return `${m}:${String(sec).padStart(2, "0")}`;
    };
    return (
      <div className={`w-full flex flex-col gap-2 text-white ${compact ? "scale-[0.98]" : ""}`}>
        <div
          className="relative mx-auto overflow-hidden rounded-[20px] border-2 border-[#1E2028] bg-[#0B0C10] shadow-[0_18px_50px_-22px_rgba(0,0,0,0.6)]"
          style={{
            aspectRatio: aspectRatio === "16:9" ? "16/9" : "9/16",
            width:
              aspectRatio === "16:9"
                ? "100%"
                : "min(100%, calc(var(--preview-video-max-h, calc(100dvh - 210px)) * 9 / 16))",
          }}
        >
          <video
            ref={finalizedVideoRef}
            key={resolvedFinalizedVideoUrl}
            src={resolvedFinalizedVideoUrl}
            autoPlay={isPlaying}
            loop
            muted={finalizedMuted}
            playsInline
            preload="auto"
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setFinalizedDur(d);
            }}
            onTimeUpdate={(e) => {
              const nextT = e.currentTarget.currentTime || 0;
              setFinalizedTime((prev) => (Math.abs(prev - nextT) >= 0.2 || nextT === 0 ? nextT : prev));
            }}
            onPlay={() => setFinalizedPlaying(true)}
            onPause={() => setFinalizedPlaying(false)}
            onError={() => setFinalizedVideoFailed(true)}
            onClick={() => {
              const v = finalizedVideoRef.current;
              if (!v) return;
              const nextPlaying = v.paused;
              setFinalizedPlaying(nextPlaying);
              if (nextPlaying) {
                v.play().catch(() => {});
              } else {
                v.pause();
              }
              if (isPlaying !== nextPlaying) {
                onTogglePlay?.();
              }
            }}
            className="w-full h-full object-cover cursor-pointer"
          />

          <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 rounded-full bg-black/65 backdrop-blur-md border border-emerald-400/35 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>Saved Video</span>
          </div>

          <button
            type="button"
            onClick={() => {
              const v = finalizedVideoRef.current;
              if (!v) return;
              if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
              } else {
                v.requestFullscreen?.().catch(() => {});
              }
            }}
            aria-label="Fullscreen video"
            title="Fullscreen"
            className="absolute top-2.5 right-2.5 z-20 w-7 h-7 rounded-full grid place-items-center bg-black/55 hover:bg-black/80 backdrop-blur-md text-white/90 border border-white/15 transition active:scale-95 cursor-pointer"
          >
            <Maximize2 size={12} />
          </button>
        </div>

        {/* Sleek Video Controls Bar */}
        <div className="mx-auto w-full flex items-center gap-2 rounded-xl border border-[#252A3A] bg-[#12151E] px-2.5 py-1.5">
          <button data-zl-action="play"
            type="button"
            onClick={() => {
              const v = finalizedVideoRef.current;
              if (!v) return;
              const nextPlaying = v.paused;
              setFinalizedPlaying(nextPlaying);
              if (nextPlaying) {
                v.play().catch(() => {});
              } else {
                v.pause();
              }
              if (isPlaying !== nextPlaying) {
                onTogglePlay?.();
              }
            }}
            aria-label={finalizedPlaying ? "Pause" : "Play"}
            className="w-7 h-7 rounded-full bg-[#D5FF40] text-[#0A0B0E] grid place-items-center shrink-0 hover:bg-[#C0EC2B] transition active:scale-95 cursor-pointer"
          >
            {finalizedPlaying ? <Pause size={12} /> : <Play size={12} className="ml-0.5 fill-current" />}
          </button>

          <button
            type="button"
            onClick={() => {
              const v = finalizedVideoRef.current;
              if (!v) return;
              v.currentTime = 0;
              setFinalizedPlaying(true);
              v.play().catch(() => {});
              if (!isPlaying) {
                onTogglePlay?.();
              }
            }}
            aria-label="Replay"
            title="Replay"
            className="w-6.5 h-6.5 rounded-full bg-[#191D2A] border border-[#2A2E3D] text-white/80 hover:text-white grid place-items-center shrink-0 transition cursor-pointer"
          >
            <RotateCcw size={11} />
          </button>

          <input
            type="range"
            min={0}
            max={safeDur}
            step={0.05}
            value={Math.min(finalizedTime, safeDur)}
            onChange={(e) => {
              const t = Number(e.target.value);
              setFinalizedTime(t);
              if (finalizedVideoRef.current) finalizedVideoRef.current.currentTime = t;
            }}
            aria-label="Seek video"
            className="flex-1 min-w-0 accent-[#D5FF40] h-1 cursor-pointer"
          />

          <span className="mono text-[9.5px] text-[#A2A8B4] tabular-nums shrink-0">
            {fmtSec(finalizedTime)}/{fmtSec(safeDur)}
          </span>

          <button
            type="button"
            onClick={() => {
              const next = !finalizedMuted;
              setFinalizedMuted(next);
              if (finalizedVideoRef.current) finalizedVideoRef.current.muted = next;
            }}
            aria-label={finalizedMuted ? "Unmute" : "Mute"}
            className="w-6.5 h-6.5 rounded-full bg-[#191D2A] border border-[#2A2E3D] text-white/80 hover:text-white grid place-items-center shrink-0 transition cursor-pointer"
          >
            {finalizedMuted ? <VolumeX size={11} /> : <Volume2 size={11} />}
          </button>

          {onExportMP4 && (
            <button
              type="button"
              onClick={onExportMP4}
              title="Download MP4"
              aria-label="Download MP4"
              className="h-7 px-2.5 rounded-full bg-[#D5FF40]/15 hover:bg-[#D5FF40]/25 border border-[#D5FF40]/45 text-[#D5FF40] mono text-[10px] font-bold inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
            >
              <Download size={11} />
              <span>MP4</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (useSparkStage) {
    return (
      <div className={`w-full ${compact ? "scale-[0.98]" : ""}`}>
        <SparkLiveRunner
          code={sparkCode}
          duration={durationNum}
          previewCropRatio={aspectRatio}
          isGenerating={isGenerating}
          generatingStep={generatingStep}
          theme={effectiveTheme}
          storyboard={storyboard}
          topic={topic || beats[0]?.script || ""}
          showControls={true}
          onRetry={storyboard || beats.length ? onRetry : undefined}
          errorMessage={errorMessage}
          onReady={onReady}
          onError={(err) => {
            if (!sparkCode) {
              setSparkRuntimeFailed(true);
            }
            onError?.(err);
          }}
          onExportMP4={onExportMP4}
          onTimeUpdate={handleVoiceTime}
          playbackIsPlaying={isPlaying}
          onTogglePlay={() => {
            const sfx = soundEffectsAudioRef.current;
            if (isPlaying) {
              if (sfx && !sfx.paused) {
                try { sfx.pause(); } catch {}
              }
            } else if (sfx && sfx.src && soundEffectsEnabled) {
              try {
                sfx.currentTime = Math.max(0, lastSfxTimeRef.current || 0);
              } catch {}
              void sfx.play().catch(() => {});
            }
            onTogglePlay?.();
          }}
        />
      </div>
    );
  }

  if (proceduralStory?.sceneScript && typeof proceduralStory.sceneScript === "object") {
    return (
      <ProceduralStage
        sceneScript={proceduralStory.sceneScript}
        audioUrl={proceduralStory.audioUrl}
        runId={proceduralStory.runId}
        topic={proceduralStory.title || topic}
        onUpdateScript={onUpdateProceduralScript}
      />
    );
  }

  if (audioStory && Array.isArray(audioStory.scenes) && audioStory.scenes.length > 0) {
    return (
      <CinematicStoryStage
        audioUrl={audioStory.audioUrl}
        finalVideoUrl={audioStory.finalVideoUrl}
        scenes={audioStory.scenes}
        words={audioStory.words}
        duration={audioStory.duration}
        aspectRatio={audioStory.aspectRatio || aspectRatio}
        topic={audioStory.title || topic}
        style={format === "storyBeatReel" ? "storyBeatReel" : format === "clay3d" ? "clay3d" : audioStory.style}
        runId={audioStory.runId}
      />
    );
  }

  const currentBeat = beats[activeBeat] || beats[0];
  const isClay = format === "clay3d" || (effectiveTheme ? effectiveTheme.effect.toLowerCase().includes("clay") : false);
  const isProcedural = format === "procedural" || (effectiveTheme ? effectiveTheme.effect.toLowerCase().includes("procedural") : false);
  const isPaper = !isClay && !isProcedural && (format === "paperCard" || (effectiveTheme ? effectiveTheme.effect.includes("torn paper") : true));
  const isNeon = format === "blackNeon" || (effectiveTheme ? effectiveTheme.bg === "#0A0A0A" : false);
  const isAnime = format === "anime" || (effectiveTheme ? effectiveTheme.effect.includes("anime") : false);
  const cardBg = isClay ? "#2A1F18" : isProcedural ? "#0D0F18" : effectiveTheme?.paper || (isPaper ? "#12141C" : isNeon ? "#0A0A0A" : isAnime ? "#222238" : "#0B0C10");
  const textColor = "text-white";

  return (
    <div
      className={`aspect-[9/16] mx-auto rounded-[22px] border-2 ${isGenerating ? "border-[#1E2028] bg-[#0B0C10]" : "border-[#2A2E3D]"} shadow-[0_18px_50px_-22px_rgba(0,0,0,0.35)] overflow-hidden relative ${textColor} ${compact ? "scale-[0.98]" : ""}`}
      style={{
        perspective: "1000px",
        backgroundColor: isGenerating ? "#0B0C10" : cardBg,
        width: "min(100%, calc(var(--preview-video-max-h, calc(100dvh - 210px)) * 9 / 16))",
      }}
    >
      {isPaper && (
        <div
          className="absolute inset-0 opacity-[0.04] pointer-events-none"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
          }}
        />
      )}

      {isPaper && (
        <>
          <div
            className="absolute top-0 left-0 right-0 h-[18px] bg-[#FFFEFB] pointer-events-none z-10"
            style={{
              clipPath:
                "polygon(0 0, 5% 60%, 12% 20%, 18% 55%, 26% 15%, 33% 50%, 42% 10%, 51% 45%, 60% 20%, 70% 60%, 78% 15%, 88% 40%, 100% 0)",
            }}
          />
          <div
            className="absolute bottom-0 left-0 right-0 h-[18px] bg-[#FFFEFB] pointer-events-none rotate-180 z-10"
            style={{
              clipPath:
                "polygon(0 0, 5% 60%, 12% 20%, 18% 55%, 26% 15%, 33% 50%, 42% 10%, 51% 45%, 60% 20%, 70% 60%, 78% 15%, 88% 40%, 100% 0)",
            }}
          />
        </>
      )}

      {isGenerating ? (
        <div className="absolute inset-0 p-5 flex flex-col items-center justify-center text-center z-20 bg-[#0B0C10] text-white">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(213,255,64,0.12)_0%,transparent_65%)] pointer-events-none" />
          <motion.div
            animate={{
              rotateY: [0, 180, 360],
              rotateZ: [-2, 2.5, -2],
              scale: [0.96, 1.02, 0.96],
            }}
            transition={{
              repeat: Infinity,
              duration: 2.4,
              ease: "easeInOut",
            }}
            className="w-36 h-52 rounded-[18px] bg-[#141620] border-2 border-white/20 shadow-[0_16px_36px_rgba(0,0,0,0.5)] p-3.5 flex flex-col justify-between mb-5 relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <Disc3 className="w-4 h-4 text-[#D5FF40] animate-spin" />
              <span className="mono text-[8px] font-bold tracking-wider text-[#D5FF40] bg-[#D5FF40]/20 border border-[#D5FF40]/30 px-1.5 py-0.5 rounded-full">
                AI ENGINE
              </span>
            </div>
            <div className="my-auto">
              <div className="font-['Space_Grotesk','Poppins',sans-serif] text-[20px] font-bold leading-none text-white">
                Studio Reel
              </div>
              <div className="font-['Poppins','Inter',sans-serif] text-[10px] text-white/65 mt-1">
                Video Preview
              </div>
            </div>
            <div className="w-full bg-[#14161D]/15 h-1 rounded-full overflow-hidden">
              <motion.div
                animate={{ x: ["-100%", "100%"] }}
                transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
                className="w-1/2 h-full bg-[#D5FF40]"
              />
            </div>
          </motion.div>

          <div className="flex items-center gap-2 font-['Space_Grotesk','Poppins',sans-serif] text-[13px] font-bold text-white tracking-tight mb-1.5 z-10">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D5FF40]" />
            <span>Creating your video...</span>
          </div>
          <div className="font-['Poppins','Inter',sans-serif] text-[11px] text-white/75 max-w-[230px] leading-snug z-10">
            {generatingStep || "Your video is coming up. Please wait a moment while we get everything ready."}
          </div>
        </div>
      ) : !currentBeat ? (
        <div className="aspect-[9/16] rounded-[22px] bg-[#0B0C10] border border-dashed border-white/20 grid place-items-center p-8 text-center">
          <div className="mono text-[12px] text-white/60">
            Type a topic to generate paper cards
          </div>
        </div>
      ) : (
        <div
          onClick={() => onTogglePlay?.()}
          className="absolute inset-0 p-4 lg:p-5 flex flex-col z-0 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div
              className={`flex items-center gap-2 px-2.5 py-1 rounded-full mono text-[10px] tracking-widest border ${
                isNeon
                  ? "bg-[#14161D]/10 border-white/20 text-white/70"
                  : "bg-[#0A0B0E] border-[#2A2E3D] text-[#C0C2B8]"
              }`}
            >
              <span>{timing}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                {VOICE_OPTIONS.find((v) => v.id === voice)?.characterName || voice}
                {isPlaying && (
                  <span className="flex items-end gap-[2px] h-2.5 ml-0.5">
                    <span className="w-[2px] bg-[#D5FF40] rounded-full animate-pulse h-full" />
                    <span className="w-[2px] bg-[#D5FF40] rounded-full animate-pulse h-2/3" />
                    <span className="w-[2px] bg-[#D5FF40] rounded-full animate-pulse h-4/5" />
                  </span>
                )}
              </span>
              <span>•</span>
              <span className={isPlaying ? "text-[#D5FF40] font-semibold" : ""}>
                {isPlaying ? "PLAYING" : "PAUSED"}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="mono text-[10px] text-[#C0C2B8]">
                {(() => {
                  const totalSec = Number(timing.replace("s", "")) || 15;
                  const slice = totalSec / (beats.length || 6);
                  const currentSec = (activeBeat * slice).toFixed(1);
                  return `0:${currentSec.padStart(4, "0")} / 0:${totalSec.toFixed(1)}s`;
                })()}
              </span>
              <div
                className={`w-2 h-2 rounded-full ${
                  isPlaying ? "bg-[#D5FF40] animate-pulse" : "bg-[#E2E8F0]"
                }`}
              />
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`card-${activeBeat}-${currentBeat.id}`}
              initial={{
                opacity: 0,
                y: 18,
                rotate: activeBeat % 2 === 0 ? -3.5 : 3.5,
                scale: 0.94,
              }}
              animate={{
                opacity: 1,
                y: 0,
                rotate: activeBeat % 2 === 0 ? -1.2 : 1.2,
                scale: 1,
              }}
              exit={{
                opacity: 0,
                y: -18,
                rotate: activeBeat % 2 === 0 ? 3 : -3,
                scale: 0.95,
              }}
              transition={{
                type: "spring",
                stiffness: 320,
                damping: 24,
              }}
              className="flex-1 flex flex-col justify-center gap-4 mt-6 select-none"
            >
              <div
                className={`inline-flex self-start px-3 py-1 rounded-full mono text-[10px] tracking-widest shadow-sm ${
                  isClay ? "bg-[#F59E0B] text-[#1A120B] font-bold" : isNeon ? "bg-[#D5FF40] text-[#0A0B0E]" : "bg-[#111] text-white"
                }`}
              >
                {currentBeat.label.toUpperCase()} — {currentBeat.tone}
              </div>

              {isClay && (
                <motion.div
                  animate={{
                    y: [0, -6, 0],
                    scaleY: [1, 0.94, 1.05, 1],
                    scaleX: [1, 1.05, 0.96, 1],
                  }}
                  transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }}
                  className="self-center my-1 relative w-28 h-28 rounded-[34px] bg-gradient-to-br from-[#FCD34D] via-[#F59E0B] to-[#B45309] shadow-[inset_-6px_-8px_16px_rgba(0,0,0,0.35),inset_6px_6px_14px_rgba(255,255,255,0.45),0_14px_24px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center border-2 border-[#FDE68A]/40"
                >
                  <div className="flex items-center gap-4 mb-1">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#1C1917] shadow-inner relative">
                      <span className="w-1.5 h-1.5 rounded-full bg-white absolute top-0.5 left-0.5" />
                    </span>
                    <span className="w-3.5 h-3.5 rounded-full bg-[#1C1917] shadow-inner relative">
                      <span className="w-1.5 h-1.5 rounded-full bg-white absolute top-0.5 left-0.5" />
                    </span>
                  </div>
                  <div className="w-6 h-3 rounded-b-full bg-[#78350F] border-t-2 border-[#FEF3C7]/60 mt-1" />
                  <span className="absolute -bottom-2 px-2 py-0.5 rounded-full bg-[#1A120B]/90 border border-[#F59E0B]/40 text-[8px] mono text-[#FDE68A] uppercase tracking-wider">
                    Clay 3D • 12fps
                  </span>
                </motion.div>
              )}

              <div className="serif leading-[0.95] tracking-[-0.02em] text-[30px] lg:text-[34px] drop-shadow-sm">
                <span className={isClay ? "text-[#FEF3C7]" : isNeon ? "text-white" : "text-white"}>
                  {currentBeat.script}
                </span>
              </div>

              {currentBeat.visualDesc && (
                <div
                  className={`rounded-[10px] p-2.5 mono text-[10px] leading-[1.4] border ${
                    isNeon
                      ? "bg-[#14161D]/[0.06] border-white/10 text-white/80"
                      : "bg-[#0A0B0E] border-[#2A2E3D] text-[#C0C2B8]"
                  }`}
                >
                  <span className="text-[#D5FF40] font-semibold mr-1.5 uppercase tracking-wider text-[9px]">
                    Visual:
                  </span>
                  <span>{currentBeat.visualDesc}</span>
                </div>
              )}

              <div
                className={`h-px w-full ${
                  isNeon ? "bg-[#14161D]/15" : "bg-[#E2E8F0]"
                } my-1`}
              />

              <div className="flex gap-1.5">
                {beats.map((b, segIndex) => {
                  const isActive = segIndex === activeBeat;
                  const isPast = segIndex < activeBeat;
                  const segDuration = b.durNum || 2.5;

                  return (
                    <div
                      key={b.id ?? segIndex}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectBeat?.(segIndex);
                      }}
                      title={`Jump to Scene ${segIndex + 1}`}
                      className={`h-[4px] flex-1 rounded-full overflow-hidden cursor-pointer ${
                        isNeon ? "bg-[#14161D]/10" : "bg-[#E2E8F0]/80"
                      }`}
                    >
                      <div
                        className="h-full bg-[#D5FF40] transition-all ease-linear"
                        style={{
                          width: isPast ? "100%" : isActive ? "100%" : "0%",
                          opacity: isPast ? 0.45 : 1,
                          transitionDuration: isActive ? `${segDuration * 1000}ms` : "150ms",
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-auto">
            <div
              className={`rounded-[14px] border p-3 flex items-center gap-3 shadow-sm ${
                isNeon
                  ? "bg-[#14161D]/[0.06] border-white/10"
                  : "bg-[#0A0B0E]/80 border-[#2A2E3D] backdrop-blur"
              }`}
            >
              <div
                className={`w-9 h-9 rounded-full grid place-items-center shrink-0 ${
                  isNeon ? "bg-[#14161D] text-black" : "bg-[#111] text-white"
                }`}
              >
                <Disc3
                  size={16}
                  className={isPlaying ? "animate-spin text-[#D5FF40]" : ""}
                />
              </div>
              <div className="min-w-0">
                <div className="mono text-[11px] font-medium leading-none truncate flex items-center gap-1.5">
                  <span>Paper physics • 60fps</span>
                  {isPlaying && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping inline-block" />
                  )}
                </div>
                <div className="mono text-[10px] opacity-60 mt-1 leading-none">
                  {beats.length} cards • Ready to export
                </div>
              </div>
              <div className="ml-auto mono text-[10px] px-2 py-1 rounded-full bg-[#D5FF40] text-[#0A0B0E] font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#14161D] animate-pulse" />
                <span>REC</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {isNeon && (
        <div
          className="absolute -inset-[40px] pointer-events-none opacity-30 blur-[40px]"
          style={{
            background:
              "radial-gradient(400px at 50% 0%, #D5FF40 0%, transparent 60%)",
          }}
        />
      )}
    </div>
  );
}

