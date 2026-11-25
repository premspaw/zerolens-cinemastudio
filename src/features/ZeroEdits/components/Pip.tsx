"use client";

import React, { useState, useEffect, useRef, useId } from "react";

export type PipMood =
  | "idle"
  | "listening"
  | "thinking"
  | "writing"
  | "reading"
  | "teaching"
  | "happy"
  | "idea"
  | "sleeping"
  | "concerned"
  | "excited";

export type PipActionType =
  | "idle"
  | "spin-up"
  | "spin-right"
  | "bounce"
  | "tilt-right"
  | "wave"
  | "float";

export const PIP_MOOD_META: Record<
  PipMood,
  { label: string; badgeBg: string; badgeText: string }
> = {
  idle: { label: "Ready", badgeBg: "rgba(242,84,45,0.18)", badgeText: "#F2542D" },
  listening: { label: "Listening", badgeBg: "rgba(14,165,233,0.22)", badgeText: "#38BDF8" },
  thinking: { label: "Thinking", badgeBg: "rgba(245,158,11,0.22)", badgeText: "#FBBF24" },
  writing: { label: "Animating", badgeBg: "rgba(168,85,247,0.22)", badgeText: "#C084FC" },
  reading: { label: "Scanning", badgeBg: "rgba(59,130,246,0.22)", badgeText: "#60A5FA" },
  teaching: { label: "Explaining", badgeBg: "rgba(213,255,64,0.20)", badgeText: "#D5FF40" },
  happy: { label: "Happy", badgeBg: "rgba(16,185,129,0.22)", badgeText: "#34D399" },
  idea: { label: "Inspired", badgeBg: "rgba(250,204,21,0.22)", badgeText: "#FDE047" },
  sleeping: { label: "Sleeping", badgeBg: "rgba(148,163,184,0.22)", badgeText: "#94A3B8" },
  concerned: { label: "Dramatic", badgeBg: "rgba(244,63,94,0.24)", badgeText: "#FB7185" },
  excited: { label: "Hyped", badgeBg: "rgba(249,115,22,0.25)", badgeText: "#FB923C" },
};

/**
 * Normalizes stage descriptions and complex system outputs into clean, natural,
 * friendly 1-2 line speech lines for Zee, matching what's happening in the pipeline.
 */
export function cleanZeeDialogue(
  rawText?: string,
  mood?: PipMood,
  isAutoEdit?: boolean
): string {
  if (!rawText || rawText.trim().length === 0) {
    if (mood && DEFAULT_DIALOGUE[mood]) return DEFAULT_DIALOGUE[mood];
    return "Tell me your idea. Let’s make something good.";
  }

  const t = rawText.trim().toLowerCase();

  // Voiceover / audio listening
  if (/(transcrib|listen|voiceover|audio|mic|recording|spoken)/i.test(t)) {
    return "Listening to your voiceover...";
  }

  // Story planning / script thinking
  if (
    /(thinking|writing story script|character model sheet|storyboard|planning your scene|finding a story angle|directing your image|hook structure|brain)/i.test(t)
  ) {
    return "Thinking a story for you...";
  }

  // Image / artwork generation
  if (
    /(image|artwork|character-consistent|scene.*artwork|meta image|creating your images|getting the images)/i.test(t)
  ) {
    return "Getting the images for you...";
  }

  // Making video / Spark / motion / synthesis
  if (
    /(making.*video|adding motion|synthesiz|spark|compositor|60fps|stitching all beats|full video|render)/i.test(t)
  ) {
    return "Making the video for you...";
  }

  // Starting point: analyzing / uploading / checking video
  if (/(analyz|getting.*ready|checking your video|inspecting|uploading)/i.test(t)) {
    return isAutoEdit ? "Analyzing your video..." : "Your video is getting ready...";
  }

  // Cutting / trimming / auto-edit
  if (
    /(clean.*video|trimming|cutting|ffmpeg|retake|silence|putting your edit|shaping the cut|finding the best take)/i.test(t)
  ) {
    return isAutoEdit ? "Putting your edits together..." : "Putting your video together...";
  }

  // Recreating a scene
  if (/recreating/i.test(t)) {
    return "Recreating this scene for you...";
  }

  // Ready / finished (only when generation is genuinely complete)
  if (
    !/(getting|analyz|checking|inspecting|preparing|transcrib|listen)/i.test(t) &&
    /(preview_ready|your video is ready|all done|finished|complete)/i.test(t)
  ) {
    return "Your video is ready!";
  }

  // If already a short clean sentence (<= 52 chars) without tech jargon
  if (
    rawText.length <= 52 &&
    !/(wonder|spark|pipeline|ffmpeg|model sheet|api|0s|1s|2s|1.0|1.3)/i.test(rawText)
  ) {
    return rawText;
  }

  if (mood && DEFAULT_DIALOGUE[mood]) {
    return DEFAULT_DIALOGUE[mood];
  }

  return "Making your video...";
}

/**
 * Infers the best contextual Pip emotion from beat role, text content, or stage description.
 */
export function inferPipMoodFromContext(
  text?: string,
  fallback: PipMood = "idle"
): PipMood {
  if (!text) return fallback;
  const t = text.toLowerCase();
  if (/(error|fail|issue|broken|problem|warn|risk|trap|mistake|myth|pain|struggle|dead air|stutter|wrong|don't|never|stop)/i.test(t)) {
    return "concerned";
  }
  if (/(teach|explain|lesson|how to|step|guide|secret|tip|breakdown|because|understand|learn|rule|framework|method|coach)/i.test(t)) {
    return "teaching";
  }
  if (/(hook|attention|boom|shock|viral|celebrat|launch|win|100%|perfect|hyped|climax|reveal)/i.test(t)) {
    return "excited";
  }
  if (/(ready|done|success|solution|payoff|action|cta|watch|play|complete|export|download|final)/i.test(t)) {
    return "happy";
  }
  if (/(creating your images|getting the images|artwork|character|lightbulb|insight|discover|aha)/i.test(t)) {
    return "idea";
  }
  if (/(adding motion|making your video|putting your edit together|finishing your video)/i.test(t)) {
    return "writing";
  }
  if (/(transcrib|read|scan|search|validat|shield|protect|audit|proof|data|fact|inspect|upload|stat|number|chart)/i.test(t)) {
    return "reading";
  }
  if (/(writ|cod|spark|compos|synthesiz|render|stitch|caption|subtitl|rebuild|voic)/i.test(t)) {
    return "writing";
  }
  if (/(storyboard|planning your scenes|finding a story angle|idea)/i.test(t)) {
    return "idea";
  }
  if (/(plan|think|analyz|wonder|structur|question|why|wait|strategy)/i.test(t)) {
    return "thinking";
  }
  if (/(record|mic|listen|speak|talk|audio|hear)/i.test(t)) {
    return "listening";
  }
  return fallback;
}

/**
 * Derives a scene-specific Pip mood, physical micro-action, and director commentary
 * so Pip changes facial expressions, eye movement, and lip-sync per storyboard scene.
 */
export function inferPipScenePersona(
  scene: {
    label?: string;
    tone?: string;
    script?: string;
    spokenReference?: string;
    voiceover?: string;
    visualDesc?: string;
    description?: string;
  } | null | undefined,
  sceneIndex = 0,
  totalScenes = 1
): { mood: PipMood; action: PipActionType; commentary: string } {
  if (!scene) {
    return {
      mood: "idle",
      action: "idle",
      commentary: "Select any scene and I’ll walk you through the visual cues!",
    };
  }

  const labelClean = (scene.label || `Scene ${sceneIndex + 1}`).trim();
  if (sceneIndex === totalScenes - 1 && totalScenes > 1) {
    return {
      mood: "happy",
      action: "idle",
      commentary: `Scene ${sceneIndex + 1} (${labelClean}): Final scene ready!`,
    };
  }

  const gentleCycle: PipMood[] = ["idle", "thinking", "writing", "idle"];
  return {
    mood: gentleCycle[sceneIndex % gentleCycle.length],
    action: "idle",
    commentary: `Scene ${sceneIndex + 1} (${labelClean})`,
  };
}

export interface PipAction {
  label: string;
  onClick: () => void;
  variant?: "primary" | "secondary" | "subtle";
  icon?: React.ReactNode;
}

export function buildZeeThinkingTips(_userInstruction?: string, isAutoEdit?: boolean): string[] {
  return isAutoEdit
    ? ["Putting your edits together...", "Adding motion & captions...", "Your video is ready!"]
    : ["Thinking a story for you...", "Getting the images for you...", "Making the video for you..."];
}

interface PipProps {
  mood?: PipMood;
  action?: PipActionType;
  size?: number | "xs" | "sm" | "md" | "lg" | "xl";
  showDialogue?: boolean;
  dialogue?: string;
  question?: string;
  userInstruction?: string;
  isAutoEdit?: boolean;
  actions?: PipAction[];
  orientation?: "vertical" | "horizontal";
  interactive?: boolean;
  className?: string;
  stageBg?: string;
  onClick?: () => void;
  spin?: boolean;
}

const DEFAULT_DIALOGUE: Record<PipMood, string> = {
  idle: "Tell me your idea. Let’s make something good.",
  listening: "Listening to you...",
  thinking: "Thinking a story for you...",
  writing: "Making the video for you...",
  reading: "Checking the details...",
  teaching: "Walking through this scene step by step!",
  happy: "Your video is ready!",
  idea: "Got a great idea for you!",
  sleeping: "Taking a quick nap. Tap me to wake up!",
  concerned: "Watch out for this key moment!",
  excited: "This scene is going to pop!",
};

const SIZE_MAP: Record<string, number> = {
  xs: 32,
  sm: 48,
  md: 80,
  lg: 140,
  xl: 220,
};

export default function Pip({
  mood = "idle",
  action = "idle",
  size = "md",
  showDialogue = false,
  dialogue,
  question,
  userInstruction: _userInstruction,
  isAutoEdit = false,
  actions = [],
  orientation = "vertical",
  interactive = true,
  className = "",
  stageBg,
  onClick,
  spin = false,
}: PipProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lookRef = useRef<SVGGElement>(null);
  const [currentMood, setCurrentMood] = useState<PipMood>(mood);
  const [isWakingUp, setIsWakingUp] = useState(false);
  const [activeAction, setActiveAction] = useState<PipActionType>(
    action !== "idle" ? action : spin ? "spin-up" : "idle"
  );
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const microActionTimerRef = useRef<NodeJS.Timeout | null>(null);

  const hasDialogue = showDialogue || !!question || !!dialogue || actions.length > 0;
  const rawText = question || dialogue;

  useEffect(() => {
    setCurrentMood(mood);
  }, [mood]);

  useEffect(() => {
    if (action && action !== "idle") {
      setActiveAction(action);
    } else if (spin) {
      setActiveAction("spin-up");
    } else {
      setActiveAction("idle");
    }
  }, [action, spin]);

  // Periodic gentle Z-spin so Zee spins smoothly without constant mouth chattering
  useEffect(() => {
    if (!interactive || action !== "idle" || spin || currentMood === "sleeping") {
      if (microActionTimerRef.current) clearInterval(microActionTimerRef.current);
      return;
    }

    const triggerSpin = () => {
      setActiveAction("spin-right");
      setTimeout(() => {
        setActiveAction("idle");
      }, 1250);
    };

    const interval = setInterval(() => {
      triggerSpin();
    }, 6500);

    return () => clearInterval(interval);
  }, [interactive, action, spin, currentMood]);

  // Inactivity sleeping detection: when idle for 45s without mouse movement, Pip falls asleep
  useEffect(() => {
    if (!interactive || mood !== "idle") {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      return;
    }

    const resetIdleTimer = () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      if (currentMood === "sleeping") {
        setIsWakingUp(true);
        setCurrentMood("happy");
        setActiveAction("bounce");
        setTimeout(() => {
          setCurrentMood("idle");
          setIsWakingUp(false);
          setActiveAction("idle");
        }, 1800);
      }
      idleTimerRef.current = setTimeout(() => {
        if (mood === "idle") {
          setCurrentMood("sleeping");
        }
      }, 45000);
    };

    window.addEventListener("pointermove", resetIdleTimer, { passive: true });
    window.addEventListener("keydown", resetIdleTimer, { passive: true });
    resetIdleTimer();

    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      window.removeEventListener("pointermove", resetIdleTimer);
      window.removeEventListener("keydown", resetIdleTimer);
    };
  }, [interactive, mood, currentMood]);

  // Pointer eye-tracking across all interactive moods
  useEffect(() => {
    if (!interactive) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (currentMood === "sleeping") {
        if (lookRef.current) {
          lookRef.current.style.transform = "";
        }
        return;
      }

      if (!containerRef.current || !lookRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dx = (e.clientX - centerX) / (rect.width || 1);
      const dy = (e.clientY - centerY) / (rect.height || 1);

      const clamp = (v: number) => Math.max(-1, Math.min(1, v * 1.8));
      const tx = (clamp(dx) * 4.2).toFixed(1);
      const ty = (clamp(dy) * 3.5).toFixed(1);

      lookRef.current.style.transform = `translate(${tx}px, ${ty}px)`;
    };

    window.addEventListener("pointermove", handlePointerMove);
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, [currentMood, interactive]);

  const handlePipClick = () => {
    if (currentMood === "sleeping") {
      setIsWakingUp(true);
      setCurrentMood("happy");
      setActiveAction("bounce");
      setTimeout(() => {
        setCurrentMood(mood || "idle");
        setIsWakingUp(false);
        setActiveAction("idle");
      }, 1600);
      return;
    }

    setActiveAction("spin-up");
    setTimeout(() => {
      setActiveAction("idle");
    }, 1250);

    if (onClick) onClick();
  };

  const pixelSize = typeof size === "number" ? size : SIZE_MAP[size] || 80;
  const isMinimal = pixelSize <= 36;
  const uid = useId().replace(/:/g, "");
  const isSpinning = activeAction === "spin-up" || activeAction === "spin-right";
  const [spinState, setSpinState] = useState<{ rad: number; hopY: number; sx: number; sy: number }>({
    rad: 0,
    hopY: 0,
    sx: 1,
    sy: 1,
  });
  const totalSpinRad = activeAction === "spin-up" ? Math.PI * 4 : Math.PI * 2;
  const isActivelySpinning =
    isSpinning &&
    spinState.rad > 0.04 &&
    (spin ? true : spinState.rad < totalSpinRad - 0.12);

  useEffect(() => {
    if (!isSpinning) {
      setSpinState((prev) =>
        prev.rad === 0 && prev.hopY === 0 && prev.sx === 1 && prev.sy === 1
          ? prev
          : { rad: 0, hopY: 0, sx: 1, sy: 1 }
      );
      return;
    }
    let rafId = 0;
    const durationMs = 1150;
    const totalRad = activeAction === "spin-up" ? Math.PI * 4 : Math.PI * 2;
    let startTs = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTs;
      let t = elapsed / durationMs;
      if (t >= 1) {
        if (spin) {
          startTs = now;
          t = 0;
        } else {
          setSpinState({ rad: 0, hopY: 0, sx: 1, sy: 1 });
          return;
        }
      }
      const eased = 1 - Math.pow(1 - t, 3);
      const rad = totalRad * eased;
      const hopY = -Math.sin(t * Math.PI) * 18;
      const stretch = Math.sin(t * Math.PI) * 0.05;
      setSpinState({
        rad,
        hopY,
        sx: 1 - stretch * 0.6,
        sy: 1 + stretch,
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isSpinning, activeAction, spin]);

  const displayDialogue = isWakingUp
    ? "Hey! I’m awake — what are we making?"
    : cleanZeeDialogue(rawText, currentMood, isAutoEdit);

  // SVG Palette from Zee character sheet (with 3D spherical shading)
  const I = "#1A1A1D"; // Ink
  const B = "#F2542D"; // Zee Orange
  const P = "#E4E1DB"; // Paper
  const sphereGradId = `pip-sphere-${uid}`;
  const pawGradId = `pip-paw-${uid}`;
  const rimGradId = `pip-rim-${uid}`;

  // 3D spherical projection values for Y-axis Genie spin
  const cosA = isSpinning ? Math.cos(spinState.rad) : 1;
  const sinA = isSpinning ? Math.sin(spinState.rad) : 0;
  const leftPawPhi = spinState.rad - Math.PI / 2;
  const rightPawPhi = spinState.rad + Math.PI / 2;
  const leftPawX = isSpinning ? 105 + Math.sin(leftPawPhi) * 67 : 38;
  const leftPawZ = isSpinning ? Math.cos(leftPawPhi) : 0.2;
  const leftPawScaleX = isSpinning ? 0.55 + Math.abs(Math.cos(leftPawPhi)) * 0.45 : 1;
  const rightPawX = isSpinning ? 105 + Math.sin(rightPawPhi) * 67 : 172;
  const rightPawZ = isSpinning ? Math.cos(rightPawPhi) : 0.2;
  const rightPawScaleX = isSpinning ? 0.55 + Math.abs(Math.cos(rightPawPhi)) * 0.45 : 1;
  const tailPhi = spinState.rad - 0.55;
  const tailZ = isSpinning ? Math.cos(tailPhi) : 1;
  const tailOffsetX = isSpinning ? Math.sin(tailPhi) * 32 + 20 : 0;
  const tailScaleX = isSpinning ? (Math.cos(tailPhi) >= 0 ? 1 : -1) * Math.max(0.45, Math.abs(Math.cos(tailPhi))) : 1;
  const faceVisible = !isSpinning || cosA > -0.05;
  const faceOpacity = isSpinning ? Math.max(0, Math.min(1, (cosA + 0.05) * 4)) : 1;
  const backVisible = isSpinning && cosA < 0.05;
  const backOpacity = isSpinning ? Math.max(0, Math.min(1, (-cosA + 0.05) * 3.5)) : 0;

  const renderTail = (
    <g
      transform={
        isSpinning
          ? `translate(${66 + tailOffsetX} 168) scale(${tailScaleX}, 1) translate(-66 -168)`
          : undefined
      }
    >
      <path d="M64 150Q58 182 36 192Q76 192 96 168Z" fill={`url(#${sphereGradId})`} />
    </g>
  );

  const renderLeftPaw = (
    <g transform={isSpinning ? `translate(${leftPawX} 122) scale(${leftPawScaleX}, 1) translate(-38 -122)` : undefined}>
      <ellipse
        className="pip-paw pip-paw-left"
        cx="38"
        cy="122"
        rx="10.5"
        ry="7.5"
        fill={`url(#${pawGradId})`}
        stroke={I}
        strokeWidth="2.5"
      />
    </g>
  );

  const renderRightPaw = (
    <g transform={isSpinning ? `translate(${rightPawX} 122) scale(${rightPawScaleX}, 1) translate(-172 -122)` : undefined}>
      <ellipse
        className="pip-paw pip-paw-right"
        cx="172"
        cy="122"
        rx="10.5"
        ry="7.5"
        fill={`url(#${pawGradId})`}
        stroke={I}
        strokeWidth="2.5"
      />
    </g>
  );

  const svgContent = (
    <div
      className={stageBg ? "p-3 rounded-[24px] flex flex-col items-center shrink-0" : "flex flex-col items-center shrink-0"}
      style={{ backgroundColor: stageBg }}
    >
      <svg
        className={`pip-svg pip-${currentMood} ${activeAction !== "idle" ? `pip-action-${activeAction}` : ""}`}
        viewBox="0 0 240 220"
        style={{ width: pixelSize, height: (pixelSize * 220) / 240 }}
        role="img"
        aria-label={`Zee, ${currentMood}`}
      >
        <defs>
          <radialGradient id={sphereGradId} cx="35%" cy="30%" r="70%" fx="30%" fy="25%">
            <stop offset="0%" stopColor="#FF8A65" />
            <stop offset="32%" stopColor="#F2542D" />
            <stop offset="76%" stopColor="#D9411E" />
            <stop offset="100%" stopColor="#9E280E" />
          </radialGradient>
          <radialGradient id={pawGradId} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FF8A65" />
            <stop offset="60%" stopColor="#F2542D" />
            <stop offset="100%" stopColor="#B83214" />
          </radialGradient>
          <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFD2C2" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#F2542D" stopOpacity="0" />
            <stop offset="100%" stopColor="#FFB094" stopOpacity="0.28" />
          </linearGradient>
        </defs>
        {/* Ground Shadow */}
        {!isMinimal && (
          <ellipse
            className="pip-sh"
            cx="105"
            cy="204"
            rx="50"
            ry="6"
            fill="#000"
            opacity="0.25"
          />
        )}

        {/* App-Matched Interactive Corner Mood Props */}
        {currentMood === "listening" && (
          <>
            <circle className="pip-ring" cx="105" cy="100" r="72" />
            <circle className="pip-ring r2" cx="105" cy="100" r="72" />
            {/* Corner Audio Equalizer */}
            <g transform="translate(178 26)">
              <rect x="0" y="0" width="46" height="30" rx="10" fill={I} stroke={P} strokeWidth="2" opacity="0.92" />
              <rect className="pip-eq eq1" x="10" y="10" width="4" height="12" rx="2" fill="#38BDF8" />
              <rect className="pip-eq eq2" x="18" y="6" width="4" height="18" rx="2" fill="#D5FF40" />
              <rect className="pip-eq eq3" x="26" y="8" width="4" height="15" rx="2" fill={B} />
              <rect className="pip-eq eq4" x="34" y="11" width="4" height="10" rx="2" fill="#38BDF8" />
            </g>
          </>
        )}

        {currentMood === "thinking" && (
          <g>
            {/* Corner Thought Cloud */}
            <circle className="pip-dot" cx="174" cy="72" r="4.5" />
            <circle className="pip-dot d2" cx="186" cy="58" r="6" />
            <g className="pip-cloud">
              <path
                d="M188 44 C180 44 175 38 177 31 C174 24 181 17 189 19 C194 12 208 12 213 19 C222 17 229 25 225 32 C228 39 221 45 213 44 Z"
                fill={P}
                stroke={I}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <circle className="pip-dot" cx="192" cy="31" r="2.6" fill={I} />
              <circle className="pip-dot d2" cx="202" cy="31" r="2.6" fill={I} />
              <circle className="pip-dot d3" cx="212" cy="31" r="2.6" fill={I} />
            </g>
          </g>
        )}

        {currentMood === "writing" && (
          <g>
            {/* Corner Script / Code Paper with Moving Stylus */}
            <rect x="172" y="88" width="60" height="78" rx="8" fill={P} stroke={I} strokeWidth="2.5" />
            <rect className="pip-ln" x="181" y="103" width="40" height="5" rx="2.5" fill={I} />
            <rect className="pip-ln l2" x="181" y="118" width="32" height="5" rx="2.5" fill={I} />
            <rect className="pip-ln l3" x="181" y="133" width="38" height="5" rx="2.5" fill={I} />
            <rect className="pip-cur" x="181" y="147" width="5" height="9" rx="1.5" />
            <g className="pip-pen">
              <path d="M216 96 L232 80 L237 85 L221 101 L214 103 Z" fill={B} stroke={I} strokeWidth="2" strokeLinejoin="round" />
            </g>
          </g>
        )}

        {currentMood === "reading" && (
          <g>
            {/* Corner Storyboard / Video Frame with Active Scan Beam */}
            <rect x="170" y="92" width="58" height="74" rx="8" fill={P} stroke={I} strokeWidth="2.5" />
            <rect x="178" y="102" width="42" height="18" rx="4" fill={I} opacity="0.16" />
            <line x1="178" y1="130" x2="218" y2="130" stroke={I} strokeWidth="3" strokeLinecap="round" opacity="0.65" />
            <line x1="178" y1="142" x2="212" y2="142" stroke={I} strokeWidth="3" strokeLinecap="round" opacity="0.65" />
            <line x1="178" y1="154" x2="204" y2="154" stroke={B} strokeWidth="3.5" strokeLinecap="round" />
            <rect className="pip-scanbeam" x="173" y="98" width="52" height="3" rx="1.5" fill={B} />
          </g>
        )}


        {currentMood === "happy" && (
          <>
            <path className="pip-star" d="M30 40l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
            <path className="pip-star t2" d="M188 36l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
          </>
        )}

        {currentMood === "idea" && (
          <g>
            {/* Corner Glowing Lightbulb */}
            <g transform="translate(184 18)">
              <circle cx="20" cy="20" r="12" fill="#FDE047" stroke={I} strokeWidth="2.5" />
              <rect x="15" y="31" width="10" height="6" rx="2" fill={P} stroke={I} strokeWidth="2" />
              <line className="pip-spark" x1="20" y1="3" x2="20" y2="-4" />
              <line className="pip-spark s2" x1="5" y1="10" x2="-1" y2="5" />
              <line className="pip-spark s3" x1="35" y1="10" x2="41" y2="5" />
            </g>
          </g>
        )}

        {currentMood === "sleeping" && (
          <>
            <text className="pip-z" x="176" y="70">z</text>
            <text className="pip-z z2" x="198" y="46">z</text>
          </>
        )}

        {currentMood === "concerned" && (
          <path
            className="pip-sweat"
            d="M174 54C174 54 167 64 167 68.5C167 72.5 170.1 75.5 174 75.5C177.9 75.5 181 72.5 181 68.5C181 64 174 54 174 54Z"
            fill="#38BDF8"
            opacity="0.88"
          />
        )}

        {currentMood === "excited" && (
          <>
            <path className="pip-star" d="M26 36l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" />
            <path className="pip-star t2" d="M188 30l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" />
            <circle className="pip-confetti c1" cx="46" cy="20" r="4" />
            <circle className="pip-confetti c2" cx="166" cy="18" r="4.5" />
          </>
        )}

        {/* Swirling Genie Air / Wind Force — ONLY visible while actively spinning */}
        {isActivelySpinning && (
          <g className="pip-wind-group" fill="none" strokeLinecap="round">
            <ellipse
              className="pip-wind-base"
              cx="105"
              cy="192"
              rx="66"
              ry="13"
              stroke={P}
              strokeWidth="3"
              strokeDasharray="28 16 14 18"
              opacity="0.7"
            />
            <path
              className="pip-wind-arc w1"
              d="M22 138 C46 156, 164 156, 188 134"
              stroke={P}
              strokeWidth="4"
              strokeDasharray="46 22"
              opacity="0.85"
            />
            <path
              className="pip-wind-arc w2"
              d="M16 102 C48 122, 162 122, 194 98"
              stroke="#D5FF40"
              strokeWidth="3.5"
              strokeDasharray="38 24"
              opacity="0.8"
            />
            <path
              className="pip-wind-arc w3"
              d="M30 66 C60 82, 150 82, 180 62"
              stroke={P}
              strokeWidth="3"
              strokeDasharray="30 20"
              opacity="0.7"
            />
          </g>
        )}

        {/* Main 3D Volumetric Body & Tail */}
        <g
          className="pip-bod"
          transform={
            isSpinning
              ? `translate(105 ${100 + spinState.hopY}) scale(${spinState.sx}, ${spinState.sy}) translate(-105 -100)`
              : undefined
          }
        >
          {/* Back-depth limbs & tail when rotated behind the 3D sphere */}
          {tailZ < 0 && renderTail}
          {leftPawZ < 0 && renderLeftPaw}
          {rightPawZ < 0 && renderRightPaw}

          {/* Full 3D Sphere Body (remains perfectly spherical from all 360° angles) */}
          <circle cx="105" cy="100" r="72" fill={`url(#${sphereGradId})`} />
          <circle cx="105" cy="100" r="71" fill="none" stroke={`url(#${rimGradId})`} strokeWidth="2.5" />
          {/* 3D Specular Highlight */}
          <ellipse
            cx="72"
            cy="58"
            rx="18"
            ry="10"
            transform="rotate(-32 72 58)"
            fill="#FFFFFF"
            opacity="0.26"
          />
          <circle cx="58" cy="72" r="4.5" fill="#FFFFFF" opacity="0.2" />

          {/* Back of 3D Sphere: wrapped Z emblem when facing away */}
          {backVisible && (
            <g
              opacity={backOpacity}
              transform={`translate(${105 - sinA * 42} 100) scale(${Math.max(0.08, -cosA)}, 1) translate(-105 -100)`}
            >
              <circle cx="105" cy="100" r="30" fill="#1A1A1D" fillOpacity="0.18" />
              <path
                d="M88 82 H122 L88 118 H122"
                fill="none"
                stroke="#FFF6EE"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.92"
              />
            </g>
          )}

          {/* Front-depth tail & limbs */}
          {tailZ >= 0 && renderTail}
          {leftPawZ >= 0 && renderLeftPaw}
          {rightPawZ >= 0 && renderRightPaw}

          {/* Front Hemisphere Facial Features (3D spherical projection) */}
          {faceVisible && (
            <g
              opacity={faceOpacity}
              transform={
                isSpinning
                  ? `translate(${105 + sinA * 44} 100) scale(${Math.max(0.08, cosA)}, 1) translate(-105 -100)`
                  : undefined
              }
            >
              {/* Soft Rosy Cheeks */}
              <ellipse
                cx="66"
                cy="110"
                rx="9"
                ry="5.2"
                fill="#FFB7AA"
                opacity={currentMood === "happy" || currentMood === "excited" ? "0.74" : "0.52"}
              />
              <ellipse
                cx="144"
                cy="110"
                rx="9"
                ry="5.2"
                fill="#FFB7AA"
                opacity={currentMood === "happy" || currentMood === "excited" ? "0.74" : "0.52"}
              />

              {/* Big Cute Glossy Eyes */}
              <g ref={lookRef} className="pip-look">
                <g
                  className="pip-eye"
                  transform={
                    currentMood === "thinking"
                      ? "translate(2 -2.5)"
                      : currentMood === "writing" || currentMood === "reading"
                      ? "translate(2.5 2.5)"
                      : undefined
                  }
                >
                  {currentMood === "happy" || currentMood === "excited" ? (
                    <>
                      <path d="M72 96 Q82 83 92 96" fill="none" stroke={I} strokeWidth="4.6" strokeLinecap="round" />
                      <path d="M118 96 Q128 83 138 96" fill="none" stroke={I} strokeWidth="4.6" strokeLinecap="round" />
                    </>
                  ) : currentMood === "sleeping" ? (
                    <>
                      <path d="M73 96 Q82 104 91 96" fill="none" stroke={I} strokeWidth="4.2" strokeLinecap="round" />
                      <path d="M119 96 Q128 104 137 96" fill="none" stroke={I} strokeWidth="4.2" strokeLinecap="round" />
                    </>
                  ) : (
                    <>
                      <g className="pip-eye-unit" style={{ transformOrigin: "82px 94px" }}>
                        <ellipse
                          cx="82"
                          cy="94"
                          rx="9.5"
                          ry={currentMood === "writing" || currentMood === "reading" ? "10.2" : "11.5"}
                          fill={I}
                        />
                        <circle cx="85.5" cy="89.5" r="3.6" fill="#FFFDF9" />
                        <circle cx="79" cy="98.5" r="1.6" fill="#FFFDF9" opacity="0.85" />
                      </g>
                      <g className="pip-eye-unit" style={{ transformOrigin: "128px 94px" }}>
                        <ellipse
                          cx="128"
                          cy="94"
                          rx="9.5"
                          ry={currentMood === "writing" || currentMood === "reading" ? "10.2" : "11.5"}
                          fill={I}
                        />
                        <circle cx="131.5" cy="89.5" r="3.6" fill="#FFFDF9" />
                        <circle cx="125" cy="98.5" r="1.6" fill="#FFFDF9" opacity="0.85" />
                      </g>
                    </>
                  )}
                </g>
              </g>

              {/* Cute Expressive Smile & Mouth (warm & friendly across all moods) */}
              {(currentMood === "idle" || currentMood === "teaching" || currentMood === "listening") && (
                <path d="M94 111 Q105 121 116 111" fill="none" stroke={I} strokeWidth="4.2" strokeLinecap="round" />
              )}
              {(currentMood === "thinking" || currentMood === "idea") && (
                <g>
                  <ellipse cx="105" cy="115" rx="4.6" ry="5.2" fill={I} />
                  <ellipse cx="105" cy="117.2" rx="2.4" ry="1.8" fill="#FF8A9B" opacity="0.85" />
                </g>
              )}
              {(currentMood === "writing" || currentMood === "reading") && (
                <path d="M96 112 Q105 119 114 112" fill="none" stroke={I} strokeWidth="3.8" strokeLinecap="round" />
              )}
              {(currentMood === "happy" || currentMood === "excited") && (
                <g>
                  <path d="M92 109 Q105 127 118 109 Q105 112.5 92 109 Z" fill={I} />
                  <ellipse cx="105" cy="116.5" rx="5.5" ry="3.2" fill="#FF8A9B" />
                </g>
              )}
              {currentMood === "concerned" && (
                <g>
                  <ellipse cx="105" cy="115" rx="4.2" ry="4.6" fill={I} />
                  <ellipse cx="105" cy="116.8" rx="2" ry="1.4" fill="#FF8A9B" opacity="0.75" />
                </g>
              )}
              {currentMood === "sleeping" && (
                <path d="M97 113 Q105 118 113 113" fill="none" stroke={I} strokeWidth="3.6" strokeLinecap="round" />
              )}
            </g>
          )}
        </g>
      </svg>
    </div>
  );

  return (
    <div
      ref={containerRef}
      onClick={handlePipClick}
      className={`select-none ${onClick || currentMood === "sleeping" || interactive ? "cursor-pointer active:scale-95 transition-transform" : ""} ${className}`}
      style={{
        display: orientation === "horizontal" && hasDialogue ? "flex" : "inline-flex",
        flexDirection: orientation === "horizontal" ? "row" : "column",
        alignItems: orientation === "horizontal" ? "flex-start" : "center",
        gap: orientation === "horizontal" ? "12px" : "4px",
        width: hasDialogue && orientation === "vertical" ? "auto" : undefined,
      }}
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .pip-svg { overflow: visible; }
        .pip-svg .pip-bod { transform-origin: 105px 172px; }
        .pip-svg .pip-look { transition: transform 0.25s ease-out; }
        .pip-svg ellipse, .pip-svg circle, .pip-svg path, .pip-svg rect, .pip-svg text { transform-box: fill-box; }
        .pip-sh { transform-origin: center; transition: all 0.3s ease; }

        @keyframes pip-bob { 50% { transform: translateY(-6px); } }
        @keyframes pip-shadow { 50% { transform: scale(0.88); } }
        @keyframes pip-breathe { 50% { transform: scale(1.035, 1.02); } }
        @keyframes pip-hop { 0%, 100% { transform: translateY(0) scale(1.05, 0.94); } 45% { transform: translateY(-16px) scale(0.96, 1.05); } }
        @keyframes pip-blink { 0%, 91%, 100% { transform: scaleY(1); } 94% { transform: scaleY(0.08); } }
        @keyframes pip-ring { 0% { transform: scale(1); opacity: 0.55; } 100% { transform: scale(1.45); opacity: 0; } }
        @keyframes pip-dot { 0%, 100% { opacity: 0.25; } 50% { opacity: 1; } }
        @keyframes pip-type { 0% { transform: scaleX(0); } 55%, 100% { transform: scaleX(1); } }
        @keyframes pip-scan { 0%, 100% { transform: translate(-3px, 2px); } 50% { transform: translate(3px, 2px); } }
        @keyframes pip-cur { 50% { opacity: 0; } }
        @keyframes pip-pop { 0%, 100% { transform: scale(0.3); opacity: 0; } 30%, 70% { transform: scale(1); opacity: 1; } }
        @keyframes pip-zz { 0% { opacity: 0; transform: translate(0, 10px); } 50% { opacity: 1; } 100% { opacity: 0; transform: translate(10px, -14px); } }
        @keyframes pip-lean { 50% { transform: rotate(-5deg); } }
        @keyframes pip-wobble { 0%, 100% { transform: rotate(0deg); } 25% { transform: rotate(-4deg); } 75% { transform: rotate(4deg); } }
        @keyframes pip-wave { 0%, 100% { transform: rotate(0deg); } 25% { transform: rotate(-10deg); } 65% { transform: rotate(9deg); } }
        @keyframes pip-stretch { 0%, 100% { transform: scale(1, 1); } 35% { transform: scale(1.08, 0.92); } 65% { transform: scale(0.94, 1.06); } }
        @keyframes pip-drip { 0%, 100% { transform: translateY(0); opacity: 0.85; } 50% { transform: translateY(5px); opacity: 1; } }

        /* Real Character Actions: Genie Y-Axis Spin with Air Force, Tilt-right, Bounce, Wave, Float */
        @keyframes pip-spin-up {
          0% { transform: perspective(420px) translateY(0) rotateY(0deg) scale(1); }
          14% { transform: perspective(420px) translateY(4px) rotateY(45deg) scale(1.06, 0.94); }
          48% { transform: perspective(420px) translateY(-18px) rotateY(360deg) scale(0.95, 1.05); }
          78% { transform: perspective(420px) translateY(-6px) rotateY(690deg) scale(1.02, 0.98); }
          100% { transform: perspective(420px) translateY(0) rotateY(720deg) scale(1); }
        }

        @keyframes pip-spin-right {
          0% { transform: perspective(420px) translate(0, 0) rotateY(0deg) scale(1); }
          25% { transform: perspective(420px) translate(8px, -10px) rotateY(150deg) scale(0.96, 1.04); }
          60% { transform: perspective(420px) translate(12px, -6px) rotateY(320deg) scale(1.03, 0.97); }
          100% { transform: perspective(420px) translate(0, 0) rotateY(360deg) scale(1); }
        }

        @keyframes pip-wind-swirl {
          0% { stroke-dashoffset: 140; opacity: 0; transform: scaleX(0.75); }
          25% { opacity: 0.92; transform: scaleX(1.06); }
          75% { opacity: 0.78; transform: scaleX(1.02); }
          100% { stroke-dashoffset: -140; opacity: 0; transform: scaleX(0.82); }
        }

        @keyframes pip-wind-base {
          0% { stroke-dashoffset: 120; opacity: 0; transform: scale(0.7); }
          30% { opacity: 0.75; transform: scale(1.08); }
          100% { stroke-dashoffset: -120; opacity: 0; transform: scale(1.22); }
        }

        @keyframes pip-tilt-right {
          0%, 100% { transform: rotate(0deg) translateY(0); }
          25% { transform: rotate(16deg) translateY(-4px); }
          65% { transform: rotate(14deg) translateY(-2px); }
          85% { transform: rotate(-3deg) translateY(0); }
        }

        @keyframes pip-bounce-action {
          0%, 100% { transform: translateY(0) scale(1, 1); }
          20% { transform: translateY(5px) scale(1.1, 0.9); }
          45% { transform: translateY(-18px) scale(0.92, 1.08); }
          70% { transform: translateY(2px) scale(1.04, 0.96); }
          85% { transform: translateY(-6px) scale(0.98, 1.02); }
        }

        @keyframes pip-wave-paw {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-35deg) translateY(-4px); }
          50% { transform: rotate(15deg); }
          75% { transform: rotate(-30deg) translateY(-3px); }
        }

        @keyframes pip-float-hover {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-12px); }
        }

        @keyframes pip-shadow-hop {
          0%, 100% { transform: scale(1); opacity: 0.25; }
          50% { transform: scale(0.48); opacity: 0.1; }
        }

        .pip-action-spin-up .pip-sh { animation: pip-shadow-hop 1.15s ease-in-out !important; }
        .pip-action-spin-right .pip-sh { animation: pip-shadow-hop 1.15s ease-in-out !important; }

        .pip-wind-base { transform-origin: 105px 192px; animation: pip-wind-base 1.15s ease-out forwards; }
        .pip-wind-arc { transform-origin: 105px 105px; animation: pip-wind-swirl 1.05s ease-out forwards; }
        .pip-wind-arc.w2 { animation-delay: 0.08s; }
        .pip-wind-arc.w3 { animation-delay: 0.16s; }
        .pip-cloud { animation: pip-bob 2.2s ease-in-out infinite; transform-origin: 202px 32px; }
        .pip-pen { animation: pip-pen-write 1.3s ease-in-out infinite; transform-origin: 216px 96px; }
        .pip-scanbeam { animation: pip-scan-beam 1.8s ease-in-out infinite; }
        .pip-eq { transform-origin: center bottom; animation: pip-eq-bar 0.7s ease-in-out infinite; }
        .pip-eq.eq2 { animation-delay: 0.15s; }
        .pip-eq.eq3 { animation-delay: 0.3s; }
        .pip-eq.eq4 { animation-delay: 0.45s; }
        @keyframes pip-pen-write { 0%, 100% { transform: translate(0, 0) rotate(0deg); } 50% { transform: translate(-10px, 14px) rotate(-8deg); } }
        @keyframes pip-scan-beam { 0%, 100% { transform: translateY(0); opacity: 0.85; } 50% { transform: translateY(58px); opacity: 1; } }
        @keyframes pip-eq-bar { 0%, 100% { transform: scaleY(0.45); } 50% { transform: scaleY(1); } }

        .pip-action-tilt-right .pip-bod { animation: pip-tilt-right 1.2s ease-in-out !important; transform-origin: 105px 160px; }

        .pip-action-bounce .pip-bod { animation: pip-bounce-action 0.95s cubic-bezier(0.34, 1.56, 0.64, 1) !important; transform-origin: 105px 172px; }
        .pip-action-bounce .pip-sh { animation: pip-shadow-hop 0.95s ease-in-out !important; }

        .pip-action-wave .pip-paw-right { animation: pip-wave-paw 0.6s ease-in-out infinite !important; transform-origin: 168px 122px; }

        .pip-action-float .pip-bod { animation: pip-float-hover 2.2s ease-in-out infinite !important; transform-origin: 105px 100px; }
        .pip-action-float .pip-sh { animation: pip-shadow 2.2s ease-in-out infinite !important; }

        .pip-idle .pip-bod, .pip-thinking .pip-bod, .pip-writing .pip-bod { animation: pip-bob 3.2s ease-in-out infinite; }
        .pip-idle .pip-sh, .pip-thinking .pip-sh, .pip-writing .pip-sh { animation: pip-shadow 3.2s ease-in-out infinite; }
        .pip-listening .pip-bod { animation: pip-lean 2.4s ease-in-out infinite; }
        .pip-happy .pip-bod, .pip-excited .pip-bod { animation: pip-hop 0.9s ease-in-out infinite; }
        .pip-happy .pip-sh, .pip-excited .pip-sh { animation: pip-shadow 0.9s ease-in-out infinite; }
        .pip-idea .pip-bod { animation: pip-bob 1.6s ease-in-out infinite; }
        .pip-idea .pip-look { transform-origin: 105px 100px; }
        .pip-listening .pip-look { transform-origin: 105px 100px; }
        .pip-writing .pip-bod { animation: pip-stretch 3.4s ease-in-out infinite; }
        .pip-sleeping .pip-bod { animation: pip-breathe 4s ease-in-out infinite; }
        .pip-reading .pip-bod { animation: pip-bob 2.8s ease-in-out infinite; }
        .pip-reading .pip-look { animation: pip-scan 2.6s ease-in-out infinite; }
        .pip-teaching .pip-bod { animation: pip-bob 2s ease-in-out infinite; }
        .pip-teaching .pip-paw-right { animation: pip-wave-paw 0.9s ease-in-out infinite; transform-origin: 168px 122px; }
        .pip-concerned .pip-bod { animation: pip-wobble 2.2s ease-in-out infinite; }
        .pip-sweat { animation: pip-drip 1.6s ease-in-out infinite; }
        .pip-alert { fill: #FB7185; font: 900 26px 'Bricolage Grotesque', system-ui, sans-serif; animation: pip-pop 1.4s ease-in-out infinite; }
        .pip-confetti { fill: #FDE047; animation: pip-pop 1.1s ease-in-out infinite; }
        .pip-confetti.c2 { fill: #34D399; animation-delay: 0.35s; }

        .pip-idle .pip-eye-unit, .pip-listening .pip-eye-unit, .pip-teaching .pip-eye-unit, .pip-thinking .pip-eye-unit, .pip-idea .pip-eye-unit { animation: pip-blink 4.2s infinite; }

        .pip-ring { transform-origin: 105px 100px; fill: none; stroke: ${P}; stroke-width: 3; animation: pip-ring 1.9s ease-out infinite; }
        .pip-ring.r2 { animation-delay: 0.95s; }
        .pip-dot { fill: ${P}; animation: pip-dot 1.3s infinite; }
        .pip-dot.d2 { animation-delay: 0.22s; }
        .pip-dot.d3 { animation-delay: 0.44s; }
        .pip-ln { fill: ${P}; opacity: 0.7; transform-origin: left center; animation: pip-type 3s infinite; }
        .pip-ln.l2 { animation-delay: 0.5s; }
        .pip-ln.l3 { animation-delay: 1s; }
        .pip-cur { fill: ${B}; animation: pip-cur 0.8s steps(1) infinite; }
        .pip-spark { stroke: ${P}; stroke-width: 4; stroke-linecap: round; transform-origin: 105px 40px; animation: pip-pop 1.6s ease-out infinite; }
        .pip-spark.s2 { animation-delay: 0.15s; }
        .pip-spark.s3 { animation-delay: 0.3s; }
        .pip-star { fill: ${P}; animation: pip-pop 1.2s ease-in-out infinite; }
        .pip-star.t2 { animation-delay: 0.5s; }
        .pip-z { fill: ${P}; font: 800 26px 'Bricolage Grotesque', system-ui, sans-serif; animation: pip-zz 3s infinite; }
        .pip-z.z2 { animation-delay: 1.4s; font-size: 20px; }
      `,
        }}
      />

      {svgContent}

      {/* Dialogue and Decision Actions: Clean, Punchy 1-2 Line UI */}
      {hasDialogue && (
        <div className={orientation === "horizontal" ? "flex-1 min-w-0" : "mt-2 text-center"}>
          <div className="relative inline-block text-left max-w-full">
            <div className="rounded-[16px] bg-[#1A1A1D] text-[#E4E1DB] px-3.5 py-2.5 text-[12.5px] leading-snug font-medium shadow-md border border-white/10 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 mono text-[9.5px] font-bold text-[#F2542D] uppercase tracking-wider">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F2542D] animate-ping" />
                  <span>Zee</span>
                </div>
                <span
                  className="px-2 py-0.5 rounded-full text-[8.5px] font-bold tracking-wider uppercase"
                  style={{
                    backgroundColor: PIP_MOOD_META[currentMood]?.badgeBg,
                    color: PIP_MOOD_META[currentMood]?.badgeText,
                  }}
                >
                  {PIP_MOOD_META[currentMood]?.label || currentMood}
                </span>
              </div>
              <p className="text-[13px] text-[#FFFFFF] leading-snug break-words">
                {displayDialogue}
              </p>

              {/* Action / Decision buttons */}
              {actions.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {actions.map((act, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        act.onClick();
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 transition active:scale-95 ${
                        act.variant === "primary"
                          ? "bg-[#F2542D] text-white hover:bg-[#D94520] shadow-sm"
                          : act.variant === "subtle"
                          ? "bg-[#14161D]/10 text-white/80 hover:bg-[#14161D]/20"
                          : "bg-[#14161D]/20 text-white hover:bg-[#14161D]/30"
                      }`}
                    >
                      {act.icon}
                      <span>{act.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
