import { useState, useEffect, useRef, useMemo } from "react";
import { CLAY_PRESETS, ClayTopicPreset } from "../clayStudioConstants";
import { ClaySoundEngine } from "./useClaySoundEngine";

export const useClayStudioState = () => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>("honey");
  const [activeTab, setActiveTab] = useState<"player" | "storyboard" | "prompts" | "guide">("player");
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [is12Fps, setIs12Fps] = useState<boolean>(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Custom topic / script editing state
  const [customTopic, setCustomTopic] = useState<string>("");
  const [customScript, setCustomScript] = useState<string>("");
  const [isDirectingCustom, setIsDirectingCustom] = useState<boolean>(false);

  const soundEngineRef = useRef<ClaySoundEngine | null>(null);
  const lastSoundTriggerRef = useRef<{ [key: string]: boolean }>({});
  const animationFrameRef = useRef<number | null>(null);
  const lastWallTimeRef = useRef<number>(performance.now());

  const currentPreset: ClayTopicPreset = useMemo(() => {
    return CLAY_PRESETS.find((p) => p.id === selectedPresetId) || CLAY_PRESETS[0];
  }, [selectedPresetId]);

  // Initialize sound engine on client
  useEffect(() => {
    soundEngineRef.current = new ClaySoundEngine();
  }, []);

  // Main playback timer loop (0.0 to 5.0 seconds loop)
  useEffect(() => {
    if (!isPlaying) {
      lastWallTimeRef.current = performance.now();
      return;
    }

    lastWallTimeRef.current = performance.now();

    const loop = (now: number) => {
      const deltaSec = ((now - lastWallTimeRef.current) / 1000) * playbackSpeed;
      lastWallTimeRef.current = now;

      setCurrentTime((prev) => {
        let next = prev + deltaSec;
        if (next >= 5.0) {
          next = 0.0;
          lastSoundTriggerRef.current = {}; // reset triggers
        }
        return next;
      });

      animationFrameRef.current = requestAnimationFrame(loop);
    };

    animationFrameRef.current = requestAnimationFrame(loop);

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isPlaying, playbackSpeed]);

  // Step-quantized time if 12 FPS stop-motion is enabled
  const renderTime = useMemo(() => {
    if (!is12Fps) return currentTime;
    const fps = 12;
    return Math.floor(currentTime * fps) / fps;
  }, [currentTime, is12Fps]);

  // Audio Cue Synchronizer
  useEffect(() => {
    if (!isAudioEnabled || !soundEngineRef.current) return;

    // 0.35s - Thud on impact
    if (renderTime >= 0.35 && renderTime < 0.6 && !lastSoundTriggerRef.current["thud"]) {
      soundEngineRef.current.playThud();
      lastSoundTriggerRef.current["thud"] = true;
    }
    // 1.10s - Pop on pill reveal
    if (renderTime >= 1.1 && renderTime < 1.35 && !lastSoundTriggerRef.current["pill"]) {
      soundEngineRef.current.playPop();
      lastSoundTriggerRef.current["pill"] = true;
    }
    // 3.0s - Chime on subtitle & hop
    if (renderTime >= 3.0 && renderTime < 3.4 && !lastSoundTriggerRef.current["hop"]) {
      soundEngineRef.current.playChime();
      lastSoundTriggerRef.current["hop"] = true;
    }
  }, [renderTime, isAudioEnabled]);

  // Copy helper
  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Physics calculation for squash and stretch
  const { jarY, scaleX, scaleY, rotation, isBlinking } = useMemo(() => {
    const t = renderTime;

    let y = 0;
    let sx = 1.0;
    let sy = 1.0;
    let rot = 0;

    // 0.0s to 0.8s: Drop, Impact, Squash & Stretch, Settle
    if (t < 0.35) {
      const p = t / 0.35;
      y = -190 * (1 - p * p);
      sx = 0.94;
      sy = 1.08;
      rot = -3 * (1 - p);
    } else if (t < 0.46) {
      const p = (t - 0.35) / 0.11;
      y = 12 * Math.sin(p * Math.PI);
      sx = 1.0 + 0.38 * Math.sin(p * Math.PI);
      sy = 1.0 - 0.36 * Math.sin(p * Math.PI);
      rot = 0;
    } else if (t < 0.62) {
      const p = (t - 0.46) / 0.16;
      y = -22 * Math.sin(p * Math.PI);
      sx = 1.0 - 0.14 * Math.sin(p * Math.PI);
      sy = 1.0 + 0.2 * Math.sin(p * Math.PI);
      rot = 2 * Math.sin(p * Math.PI);
    } else if (t < 0.82) {
      const p = (t - 0.62) / 0.2;
      y = 4 * Math.sin(p * Math.PI);
      sx = 1.0 + 0.08 * Math.sin(p * Math.PI);
      sy = 1.0 - 0.08 * Math.sin(p * Math.PI);
    } else if (t >= 3.0 && t < 3.65) {
      const p = (t - 3.0) / 0.65;
      y = -32 * Math.sin(p * Math.PI);
      sx = p < 0.5 ? 0.92 : 1.08;
      sy = p < 0.5 ? 1.15 : 0.92;
      rot = 4 * Math.sin(p * Math.PI * 2);
    } else {
      const breathe = Math.sin((t - 0.82) * 3.5);
      y = 0;
      sx = 1.0 + breathe * 0.02;
      sy = 1.0 - breathe * 0.02;
    }

    const isBlink =
      (t >= 1.25 && t <= 1.38) ||
      (t >= 3.75 && t <= 3.88);

    return { jarY: y, scaleX: sx, scaleY: sy, rotation: rot, isBlinking: isBlink };
  }, [renderTime]);

  const titleWords = useMemo(() => {
    return currentPreset.title.split(" ");
  }, [currentPreset.title]);

  const metricProgress = useMemo(() => {
    if (renderTime < 1.8) return 0;
    if (renderTime >= 3.2) return 1;
    return (renderTime - 1.8) / 1.4;
  }, [renderTime]);

  const isSubtitleVisible = renderTime >= 3.0;
  const cameraZoom = 1.0 + (renderTime / 5.0) * 0.09;

  const storyboardJson = useMemo(() => {
    return {
      meta: {
        topic: currentPreset.title,
        aspect: "9:16",
        fps: is12Fps ? 12 : 30,
        audio_duration: 5.0,
      },
      style_bible: "clay-v1",
      scenes: [
        {
          id: 1,
          start: 0.0,
          end: 2.4,
          vo_text: currentPreset.hookLine,
          word_timestamps: [
            { word: titleWords[0] || "Topic", start: 0.8, end: 1.1 },
            { word: currentPreset.pillWord, start: 1.1, end: 1.4 },
            { word: titleWords[titleWords.length - 1] || "Fact", start: 1.4, end: 1.8 },
          ],
          world: currentPreset.worldDesc,
          hero_object: currentPreset.heroObject,
          personality: currentPreset.personality,
          camera: { move: "slow push-in", speed: "subtle" },
          motion: ["drop", "squash-stretch", "blink"],
          on_screen: {
            title: currentPreset.title,
            highlight: [currentPreset.pillWord],
            max_words_visible: 3,
          },
          data_viz: {
            type: "bar",
            value: currentPreset.metricNumber,
            unit: currentPreset.metricLabel,
          },
          render_route: "video_model",
          video_prompt: currentPreset.masterPrompt,
          fallback_route: "remotion_puppet",
          transition: "clay wipe",
          sfx: [
            { t: 0.35, cue: "clay_thud" },
            { t: 1.1, cue: "pill_pop" },
          ],
        },
        {
          id: 2,
          start: 2.4,
          end: 5.0,
          vo_text: currentPreset.subtitle,
          word_timestamps: [
            { word: currentPreset.subtitleHighlight, start: 3.0, end: 3.5 },
          ],
          world: currentPreset.worldDesc,
          hero_object: currentPreset.heroObject,
          personality: currentPreset.personality,
          camera: { move: "macro tracking", speed: "gentle" },
          motion: ["joy_hop", "side_tilt", "smile_expand"],
          on_screen: {
            subtitle: currentPreset.subtitle,
            highlight: [currentPreset.subtitleHighlight],
          },
          data_viz: {
            type: "counter_fill",
            current: currentPreset.metricNumber,
          },
          render_route: "video_model",
          video_prompt: `Handmade claymation 3D close-up. ${currentPreset.heroObject} hops joyfully with big glossy eyes, clay particles around. Warm amber studio light, 12 fps stop-motion.`,
          fallback_route: "remotion_puppet",
          transition: "fade to clay emblem",
          sfx: [{ t: 3.0, cue: "chime_hop" }],
        },
      ],
    };
  }, [currentPreset, is12Fps, titleWords]);

  return {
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
    customScript,
    setCustomScript,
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
  };
};

