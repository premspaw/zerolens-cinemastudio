"use client";

import { CaptionStyleId, CAPTION_STYLES, CAPTION_STYLE_LIST } from "@zeroedits/lib/captions/styles";
import { decodeMaskToRaster, decodeMaskToSVGPath } from "@meta-sam/parser";
import { createSparkPreviewDocument } from "@zeroedits/components/spark-preview-document";

export type { CaptionStyleId };
export { CAPTION_STYLES, CAPTION_STYLE_LIST };

export type ExplainerLayoutMode = "auto_reel" | "cutout_reel" | "speaker_only";
export type PaletteId =
  | "auto"
  | "editorial_warm"
  | "midnight_neon"
  | "cyber_blue"
  | "emerald_growth"
  | "royal_violet"
  | "emerald_gold"
  | "titanium_minimal";

export interface VisualPalette {
  id: Exclude<PaletteId, "auto">;
  label: string;
  swatch: string;
  isDarkCanvas: boolean;
  canvasBg: string;
  canvasGradInner: string;
  canvasGradOuter: string;
  cardBg: string;
  cardBorder: string;
  cardShadow: string;
  primaryText: string;
  secondaryText: string;
  accent: string;
  accentSoftBg: string;
  highlight: string;
  calloutBg: string;
  calloutBorder: string;
  calloutText: string;
}

export const PALETTES: Record<Exclude<PaletteId, "auto">, VisualPalette> = {
  editorial_warm: {
    id: "editorial_warm",
    label: "Warm Studio",
    swatch: "#E4491B",
    isDarkCanvas: true,
    canvasBg: "radial-gradient(circle at 50% 35%, #1A1412 0%, #0A0807 100%)",
    canvasGradInner: "#1A1412",
    canvasGradOuter: "#0A0807",
    cardBg: "#161210",
    cardBorder: "#E4491B",
    cardShadow: "0 16px 40px -10px rgba(228, 73, 27, 0.4)",
    primaryText: "#FFFDF9",
    secondaryText: "#D6C7B7",
    accent: "#E4491B",
    accentSoftBg: "rgba(228, 73, 27, 0.18)",
    highlight: "#FFE600",
    calloutBg: "rgba(20, 16, 14, 0.94)",
    calloutBorder: "#E4491B",
    calloutText: "#FFFFFF",
  },
  midnight_neon: {
    id: "midnight_neon",
    label: "Midnight Studio",
    swatch: "#FF5520",
    isDarkCanvas: true,
    canvasBg: "radial-gradient(circle at 50% 35%, #161926 0%, #090B10 100%)",
    canvasGradInner: "#161926",
    canvasGradOuter: "#090B10",
    cardBg: "#121521",
    cardBorder: "#FF5520",
    cardShadow: "0 16px 40px -10px rgba(255, 85, 32, 0.35)",
    primaryText: "#FFFFFF",
    secondaryText: "#9CA3AF",
    accent: "#FF5520",
    accentSoftBg: "rgba(255, 85, 32, 0.16)",
    highlight: "#FFE600",
    calloutBg: "rgba(12, 14, 22, 0.92)",
    calloutBorder: "#FF5520",
    calloutText: "#FFFFFF",
  },
  cyber_blue: {
    id: "cyber_blue",
    label: "Cyber Blue",
    swatch: "#2563EB",
    isDarkCanvas: true,
    canvasBg: "radial-gradient(circle at 50% 35%, #0F1E36 0%, #070D19 100%)",
    canvasGradInner: "#0F1E36",
    canvasGradOuter: "#070D19",
    cardBg: "#111C30",
    cardBorder: "#38BDF8",
    cardShadow: "0 16px 40px -10px rgba(56, 189, 248, 0.3)",
    primaryText: "#F8FAFC",
    secondaryText: "#94A3B8",
    accent: "#38BDF8",
    accentSoftBg: "rgba(56, 189, 248, 0.16)",
    highlight: "#FACC15",
    calloutBg: "rgba(10, 18, 34, 0.92)",
    calloutBorder: "#38BDF8",
    calloutText: "#FFFFFF",
  },
  emerald_growth: {
    id: "emerald_growth",
    label: "Emerald Pulse",
    swatch: "#10B981",
    isDarkCanvas: true,
    canvasBg: "radial-gradient(circle at 50% 35%, #0D261F 0%, #06120E 100%)",
    canvasGradInner: "#0D261F",
    canvasGradOuter: "#06120E",
    cardBg: "#0F241D",
    cardBorder: "#10B981",
    cardShadow: "0 16px 40px -10px rgba(16, 185, 129, 0.3)",
    primaryText: "#ECFDF5",
    secondaryText: "#A7F3D0",
    accent: "#10B981",
    accentSoftBg: "rgba(16, 185, 129, 0.16)",
    highlight: "#FDE047",
    calloutBg: "rgba(8, 22, 18, 0.92)",
    calloutBorder: "#10B981",
    calloutText: "#FFFFFF",
  },
  royal_violet: {
    id: "royal_violet",
    label: "Royal Violet",
    swatch: "#8B5CF6",
    isDarkCanvas: true,
    canvasBg: "radial-gradient(circle at 50% 35%, #1E1338 0%, #0C071A 100%)",
    canvasGradInner: "#1E1338",
    canvasGradOuter: "#0C071A",
    cardBg: "#18102E",
    cardBorder: "#A855F7",
    cardShadow: "0 16px 40px -10px rgba(168, 85, 247, 0.35)",
    primaryText: "#FAF5FF",
    secondaryText: "#D8B4FE",
    accent: "#C084FC",
    accentSoftBg: "rgba(192, 132, 252, 0.16)",
    highlight: "#FDE047",
    calloutBg: "rgba(17, 10, 34, 0.92)",
    calloutBorder: "#A855F7",
    calloutText: "#FFFFFF",
  },
  emerald_gold: {
    id: "emerald_gold",
    label: "Emerald Gold",
    swatch: "#FFD700",
    isDarkCanvas: true,
    canvasBg: "radial-gradient(circle at 50% 35%, #082119 0%, #030D09 100%)",
    canvasGradInner: "#082119",
    canvasGradOuter: "#030D09",
    cardBg: "#0B261D",
    cardBorder: "#FFD700",
    cardShadow: "0 16px 40px -10px rgba(255, 215, 0, 0.35)",
    primaryText: "#FFFDF5",
    secondaryText: "#A7F3D0",
    accent: "#FFD700",
    accentSoftBg: "rgba(255, 215, 0, 0.16)",
    highlight: "#10B981",
    calloutBg: "rgba(6, 25, 19, 0.94)",
    calloutBorder: "#FFD700",
    calloutText: "#FFFFFF",
  },
  titanium_minimal: {
    id: "titanium_minimal",
    label: "Titanium Minimal",
    swatch: "#F8FAFC",
    isDarkCanvas: true,
    canvasBg: "radial-gradient(circle at 50% 35%, #141722 0%, #07090E 100%)",
    canvasGradInner: "#141722",
    canvasGradOuter: "#07090E",
    cardBg: "#11141C",
    cardBorder: "rgba(255, 255, 255, 0.22)",
    cardShadow: "0 16px 40px -10px rgba(0, 0, 0, 0.6)",
    primaryText: "#FFFFFF",
    secondaryText: "#94A3B8",
    accent: "#F8FAFC",
    accentSoftBg: "rgba(255, 255, 255, 0.12)",
    highlight: "#FACC15",
    calloutBg: "rgba(10, 12, 18, 0.95)",
    calloutBorder: "rgba(255, 255, 255, 0.25)",
    calloutText: "#FFFFFF",
  },
};

export type IconKey =
  | "scissors"
  | "captions"
  | "sparkles"
  | "sound"
  | "zap"
  | "clock"
  | "rocket"
  | "check";

export interface WordItem {
  word: string;
  start: number;
  end: number;
}

export interface SpokenStepBeat {
  id: string;
  label: string;
  subText: string;
  iconKey: IconKey;
  triggerTime: number;
  endTime: number;
}

export interface SpokenContrastPlan {
  headerLabel: string;
  partALabel: string;
  partAMetric: string;
  partASub: string;
  partATime: number;
  partABarPct: number;
  partBLabel: string;
  partBMetric: string;
  partBSub: string;
  partBTime: number;
  partBBarPct: number;
}

export interface FaceSpaceCallout {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  iconKey: IconKey;
  triggerTime: number;
  endTime: number;
}

export type BeatRole =
  | "HOOK"
  | "CLAIM"
  | "EXPLAIN"
  | "PROCESS"
  | "LIST"
  | "STAT"
  | "COMPARE"
  | "STORY"
  | "EMPHASIS"
  | "CTA";

export type VisualMode =
  | "A_ROLL"
  | "A_ROLL_PUNCH"
  | "TEXT_BEHIND"
  | "ANIM_BEHIND"
  | "SPLIT"
  | "B_ROLL_FULL";

export interface GalleryClipItem {
  id: string;
  name: string;
  folderName?: string;
  url: string;
  kind: "video" | "image";
  tags: string[];
}

const GALLERY_SEMANTIC_CLUSTERS: string[][] = [
  ["gym", "gyming", "workout", "exercise", "exercising", "fitness", "lifting", "weights", "training", "muscle", "body", "strength", "health", "pushup", "squat", "dumbbell"],
  ["walk", "walking", "steps", "run", "running", "jog", "jogging", "cardio", "outdoor", "outside", "park", "street", "road", "morning", "stroll", "hike", "nature"],
  ["work", "working", "coding", "code", "laptop", "computer", "desk", "office", "study", "studying", "focus", "productive", "typing", "build", "building", "project"],
  ["phone", "scrolling", "screen", "social", "media", "reels", "instagram", "youtube", "app", "mobile", "notification", "distraction"],
  ["food", "eat", "eating", "meal", "diet", "nutrition", "protein", "cook", "cooking", "kitchen", "coffee", "drink", "water", "breakfast", "lunch", "dinner"],
  ["travel", "trip", "drive", "driving", "car", "bike", "cycling", "flight", "city", "beach", "vacation", "explore"],
  ["sleep", "sleeping", "bed", "rest", "night", "wake", "tired", "recovery", "routine", "habit", "life", "personal", "daily", "day"],
];

export function extractGalleryTagsFromName(fileName: string, folderName?: string): string[] {
  const raw = `${folderName || ""} ${fileName.replace(/\.[^/.]+$/, "")}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !["mp4", "mov", "webm", "jpg", "jpeg", "png", "img", "vid", "video", "clip", "final", "new", "copy"].includes(w));
  return Array.from(new Set(raw));
}

export function matchGalleryClipForScene(
  spokenText: string,
  headlineText: string,
  galleryClips: GalleryClipItem[],
  usedClipIds: Set<string>,
  sceneIdx: number,
  allowFallbackCutaway: boolean
): GalleryClipItem | undefined {
  if (!galleryClips || galleryClips.length === 0) return undefined;
  const combined = `${spokenText} ${headlineText}`.toLowerCase();
  const tokens = new Set(
    combined
      .replace(/[^a-z0-9]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2)
  );

  // Expand spoken tokens with semantic clusters (e.g. "gyming" -> matches "workout", "gym", "exercise", etc.)
  const expandedTokens = new Set<string>(tokens);
  for (const cluster of GALLERY_SEMANTIC_CLUSTERS) {
    if (cluster.some((word) => tokens.has(word) || combined.includes(word))) {
      for (const syn of cluster) expandedTokens.add(syn);
    }
  }

  let bestClip: GalleryClipItem | undefined;
  let bestScore = 0;

  for (const clip of galleryClips) {
    let score = 0;
    const clipTags = clip.tags.length > 0 ? clip.tags : extractGalleryTagsFromName(clip.name, clip.folderName);
    for (const tag of clipTags) {
      if (tokens.has(tag) || combined.includes(tag)) {
        score += 4; // Direct keyword hit
      } else if (expandedTokens.has(tag)) {
        score += 2; // Semantic cluster hit (e.g. talking about exercise matches gym.mp4)
      } else {
        for (const tok of expandedTokens) {
          if (tok.length >= 3 && tag.length >= 3 && (tok.startsWith(tag) || tag.startsWith(tok))) {
            score += 1.5;
          }
        }
      }
    }
    if (score > 0 && !usedClipIds.has(clip.id)) {
      score += 0.5; // Prefer unused clips first for variety
    }
    if (score > bestScore) {
      bestScore = score;
      bestClip = clip;
    }
  }

  if (bestClip && bestScore > 0) {
    usedClipIds.add(bestClip.id);
    return bestClip;
  }

  return undefined;
}

export const DEFAULT_CREATIVE_GALLERY_PACK: GalleryClipItem[] = [
  {
    id: "curated-phone-scroll",
    name: "Phone_Scrolling.jpg",
    folderName: "Creative Pack",
    url: "https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=900&q=80",
    kind: "image",
    tags: ["phone", "scrolling", "screen", "minutes", "social", "media", "reels", "pick", "habit", "distraction"],
  },
  {
    id: "curated-gym-fitness",
    name: "Gym_Workout.jpg",
    folderName: "Creative Pack",
    url: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=900&q=80",
    kind: "image",
    tags: ["gym", "gyming", "workout", "exercise", "fitness", "lifting", "weights", "training", "health", "body"],
  },
  {
    id: "curated-morning-walk",
    name: "Morning_Walk.jpg",
    folderName: "Creative Pack",
    url: "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=900&q=80",
    kind: "image",
    tags: ["walk", "walking", "steps", "run", "running", "outdoor", "morning", "cardio", "nature", "outside"],
  },
  {
    id: "curated-deep-work",
    name: "Deep_Work_Desk.jpg",
    folderName: "Creative Pack",
    url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80",
    kind: "image",
    tags: ["work", "coding", "laptop", "desk", "focus", "productive", "study", "build", "project", "office"],
  },
  {
    id: "curated-time-clock",
    name: "Time_Vanishing.jpg",
    folderName: "Creative Pack",
    url: "https://images.unsplash.com/photo-1508962914676-134849a727f0?auto=format&fit=crop&w=900&q=80",
    kind: "image",
    tags: ["time", "clock", "hour", "hours", "minutes", "gone", "waste", "schedule", "day", "wait"],
  },
  {
    id: "curated-mind-focus",
    name: "Mind_Dopamine.jpg",
    folderName: "Creative Pack",
    url: "https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&w=900&q=80",
    kind: "image",
    tags: ["brain", "mind", "think", "thinking", "dopamine", "attention", "idea", "energy", "focus"],
  },
];

export type StoryVisualArchetype =
  | "phone_timer"
  | "time_drain"
  | "feed_vs_dreams"
  | "battery_vs_life"
  | "scroll_to_build"
  | "money_growth"
  | "code_system"
  | "contrast_split"
  | "process_flow"
  | "mind_focus";

export function inferStoryVisualArchetype(
  spoken: string,
  motionIntent = "",
  headline = "",
  technique = ""
): StoryVisualArchetype {
  const text = `${spoken} ${motionIntent} ${headline}`.toLowerCase();

  // 1. Battery / Power / Life Draining ("phone battery might run out, do not let your life run out")
  if (/\b(battery|charge|recharge|power\s+bar|draining\s+bars?|run\s+out\s+of\s+time)\b/.test(text)) {
    return "battery_vs_life";
  }

  // 2. Stop Scrolling / Start Building / Future ("stop scrolling and start building", "future is waiting")
  if (
    /\b(stop\s+scrolling|start\s+building|building\s+blocks|future\s+is\s+waiting|build\s+your|start\s+creating)\b/.test(
      text
    )
  ) {
    return "scroll_to_build";
  }

  // 3. Watching Other People's Feed vs. Own Dreams ("watching other people's success, lifestyle... ignoring your own dreams")
  if (
    /\b(other\s+people|watching\s+other|lifestyle|happiness|ignoring\s+your|own\s+dreams|borrowed\s+lives|comparison)\b/.test(
      text
    )
  ) {
    return "feed_vs_dreams";
  }

  // 4. Smartphone / Pick Up Phone ("pick up your phone", "it's your smartphone")
  if (/\b(smartphone|cellphone|pick\s+up\s+your\s+phone|scrolling\s+feed)\b/.test(text)) {
    return "phone_timer";
  }

  // 5. Time Drain / Entire Hour Gone / Stealing Valuable Time ("entire hour is gone", "stealing the most valuable")
  if (
    /\b(entire\s+hour|hour\s+is\s+gone|hours?\s+gone|stealing|valuable\s+things?|disappearing\s+hour|time\s+loss|clock|stopwatch|wasting\s+time)\b/.test(
      text
    )
  ) {
    return "time_drain";
  }

  // 6. Money / Revenue / Growth / Views / Analytics
  if (/\b(money|revenue|profit|sales|income|wealth|dollars?|\$|views|followers|growth|roi|metrics?)\b/.test(text)) {
    return "money_growth";
  }

  // 7. Code / AI / System / Pipeline / Automation
  if (/\b(code|coding|ai|algorithm|software|pipeline|system|automate|api|database|terminal|model)\b/.test(text)) {
    return "code_system";
  }

  // 8. Contrast / VS / Comparison
  if (/\b(versus|vs|instead\s+of|rather\s+than|compared\s+to|before\s+and\s+after)\b/.test(text)) {
    return "contrast_split";
  }

  // 9. Multi-Step Process / Workflow
  if (/\b(step\s+1|first|second|third|workflow|process|how\s+to|method)\b/.test(text) || technique === "animated_diagram") {
    return "process_flow";
  }

  return "mind_focus";
}

export type YappingPopupZone =
  | "top-right"
  | "top-left"
  | "mid-right"
  | "mid-left"
  | "top-center";

export type YappingPropKind =
  | "stealing_radar"
  | "diamond_value"
  | "phone_timer"
  | "time_drain"
  | "social_feed"
  | "dream_target"
  | "battery_alert"
  | "build_blocks"
  | "future_rocket"
  | "money_ticker"
  | "code_terminal"
  | "brain_synapse"
  | "metric_counter"
  | "script_glass_card";

export interface YappingPopupBeat {
  id: string;
  start: number;
  end: number;
  zone: YappingPopupZone;
  propKind: YappingPropKind;
  chipLabel: string;
  subBadge: string;
  metricValue?: number;
  metricUnit?: string;
}

export function inferYappingPropFromPhrase(
  phrase: string,
  motionIntent = "",
  fallbackHeadline = ""
): {
  propKind: YappingPropKind;
  chipLabel: string;
  subBadge: string;
  metricValue?: number;
  metricUnit?: string;
} {
  const combined = `${phrase} ${motionIntent}`.toLowerCase();
  const rawWords = phrase
    .replace(/[^\w\s$%]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const meaningful = rawWords.filter(
    (w) => w.length > 2 && !STOP_WORDS.has(w.toLowerCase())
  );
  const shortKeywords =
    meaningful
      .slice(-2)
      .join(" ")
      .toUpperCase() ||
    fallbackHeadline.toUpperCase() ||
    "KEY BEAT";

  // 1. Stealing / Thief / Lock / Trap
  if (/\b(steal|stealing|thief|rob|trap|hijack|hooked|addict)\b/.test(combined)) {
    return {
      propKind: "stealing_radar",
      chipLabel: "TIME THIEF",
      subBadge: "ALERT",
    };
  }

  // 2. Valuable / Precious / Important / Treasure / Life
  if (/\b(valuable|precious|most\s+important|treasure|worth|priceless)\b/.test(combined)) {
    return {
      propKind: "diamond_value",
      chipLabel: "MOST VALUABLE",
      subBadge: "ASSET",
    };
  }

  // 3. Battery / Charge / Power / Run out
  if (/\b(battery|charge|recharge|power|run\s+out|drain|empty|low)\b/.test(combined)) {
    return {
      propKind: "battery_alert",
      chipLabel: "NO RECHARGE",
      subBadge: "FINITE",
    };
  }

  // 4. Stop Scrolling / Start Building / Build / Create
  if (/\b(stop\s+scrolling|start\s+building|building|build|create|creating|execution|action)\b/.test(combined)) {
    return {
      propKind: "build_blocks",
      chipLabel: "START BUILDING",
      subBadge: "ACTION",
    };
  }

  // 5. Future / Waiting / Ahead / Tomorrow / Launch
  if (/\b(future|waiting\s+for\s+you|tomorrow|ahead|destiny|potential|launch|level\s+up)\b/.test(combined)) {
    return {
      propKind: "future_rocket",
      chipLabel: "YOUR FUTURE",
      subBadge: "NEXT LEVEL",
    };
  }

  // 6. Dreams / Goals / Vision / Own Path
  if (/\b(dreams?|goals?|vision|ambition|ignoring\s+your|own\s+path|purpose)\b/.test(combined)) {
    return {
      propKind: "dream_target",
      chipLabel: "YOUR DREAMS",
      subBadge: "FOCUS",
    };
  }

  // 7. Watching Others / Lifestyle / Social Feed / Reels / Happiness
  if (/\b(other\s+people|watching|lifestyle|happiness|success|scrolling|feed|reels|tiktok|instagram)\b/.test(combined)) {
    return {
      propKind: "social_feed",
      chipLabel: "OTHERS' FEED",
      subBadge: "SCROLLING",
    };
  }

  // 8. Phone / Smartphone / Scrolling Feed
  if (/\b(smartphone|cellphone|pick\s+up\s+your\s+phone|scrolling\s*feed)\b/.test(combined)) {
    return {
      propKind: "phone_timer",
      chipLabel: shortKeywords.slice(0, 16) || "SMARTPHONE",
      subBadge: "MOBILE",
    };
  }

  // 9. Time Focus / Speed / Clock / Duration
  if (/\b(hour|gone|wasting|time|minutes?|seconds?|clock|disappear|vanish|lost)\b/.test(combined)) {
    return {
      propKind: "metric_counter",
      chipLabel: shortKeywords.slice(0, 16) || "TIME FLOW",
      subBadge: "PACE",
    };
  }

  // 10. Money / Revenue / Sales / Profit / Growth
  if (/\b(money|revenue|profit|sales|income|dollars?|\$|wealth|clients|roi)\b/.test(combined)) {
    return {
      propKind: "money_ticker",
      chipLabel: shortKeywords.slice(0, 16),
      subBadge: "GROWTH",
    };
  }

  // 11. Code / AI / Software / System / Tech
  if (/\b(code|coding|ai|software|system|algorithm|api|automate|tech|agent|app)\b/.test(combined)) {
    return {
      propKind: "code_terminal",
      chipLabel: shortKeywords.slice(0, 16),
      subBadge: "SYSTEM",
    };
  }

  // 12. Decision / Skill / Action / Education
  if (/\b(decision|decisions|choice|choices|skill|skills|learn\w*|study|educat\w*|lesson|lessons|step|steps|habit|habits|practice|master\w*|knowledge)\b/.test(combined)) {
    return {
      propKind: "build_blocks",
      chipLabel: shortKeywords.slice(0, 16),
      subBadge: "SKILL & ACTION",
    };
  }

  // 13. Opportunity / Transformation / Future Breakthrough
  if (/\b(opportunity|opportunities|change|changes|transform\w*|year|years|future|potential|unlock|possible|completely|journey|compound)\b/.test(combined)) {
    return {
      propKind: "future_rocket",
      chipLabel: shortKeywords.slice(0, 16),
      subBadge: "BREAKTHROUGH",
    };
  }

  // 14. Brain / Mindset / Think / Wonder / Insight
  if (/\b(brain|mind|mindset|think|thinking|focus|dopamine|neuro|wonder\w*|imagine|clarity|idea)\b/.test(combined)) {
    return {
      propKind: "brain_synapse",
      chipLabel: shortKeywords.slice(0, 16),
      subBadge: "INSIGHT",
    };
  }

  // 13. Any explicit number or stat in the spoken phrase
  const numMatch = phrase.match(/(\d[\d,.]*)\s*(%|x|hrs?|hours?|mins?|minutes?|days?|years?|k|m|\$)?/i);
  if (numMatch) {
    const val = parseFloat(numMatch[1].replace(/,/g, "")) || 10;
    const unit = (numMatch[2] || "").toUpperCase();
    return {
      propKind: "metric_counter",
      chipLabel: shortKeywords.slice(0, 16),
      subBadge: "LIVE STAT",
      metricValue: val,
      metricUnit: unit,
    };
  }

  // 14. Dynamic Script Glassmorphic UI Card built directly from the spoken words
  return {
    propKind: "script_glass_card",
    chipLabel: shortKeywords.slice(0, 16),
    subBadge: "STORY BEAT",
  };
}

const YAPPING_ZONES: YappingPopupZone[] = [
  "top-right",
  "top-left",
  "mid-right",
  "mid-left",
  "top-center",
];

export function buildYappingPopupsForScene(
  sceneWords: WordItem[],
  spokenText: string,
  sceneStart: number,
  sceneEnd: number,
  motionIntent = "",
  headlineText = "",
  sceneIdx = 0
): YappingPopupBeat[] {
  const dur = Math.max(0.8, sceneEnd - sceneStart);
  // Split scene into snappy 2.0s–2.8s pop-up beats so pop-ups feel alive and move around the face
  const numBeats = Math.max(1, Math.min(3, Math.round(dur / 2.4)));
  const beatDur = dur / numBeats;
  const beats: YappingPopupBeat[] = [];
  let prevProp: YappingPropKind | null = null;

  for (let b = 0; b < numBeats; b++) {
    const bStart = +(sceneStart + b * beatDur).toFixed(2);
    const bEnd = +(sceneStart + (b + 1) * beatDur).toFixed(2);
    const sliceWords = sceneWords.filter(
      (w) => w.start >= bStart - 0.12 && w.start < bEnd + 0.1
    );
    const phrase =
      sliceWords.map((w) => w.word).join(" ") ||
      spokenText ||
      headlineText;

    const inferred = inferYappingPropFromPhrase(
      phrase,
      b === 0 ? motionIntent : "",
      headlineText
    );

    // If two adjacent sub-beats inside the same scene resolved to the exact same prop,
    // vary the second sub-beat based on its words so it feels fresh!
    let propKind = inferred.propKind;
    if (propKind === prevProp && b > 0) {
      propKind = "script_glass_card";
    }
    prevProp = propKind;

    // Derive the starting zone from this beat's actual language/director cue,
    // then move around the frame within the scene instead of repeating a fixed cycle.
    const placementText = `${phrase} ${motionIntent} ${headlineText}`.toLowerCase();
    let placementHash = 0;
    for (let i = 0; i < placementText.length; i++) {
      placementHash = (placementHash * 31 + placementText.charCodeAt(i)) >>> 0;
    }
    const zone = YAPPING_ZONES[(placementHash + sceneIdx * 3 + b * 2) % YAPPING_ZONES.length];

    beats.push({
      id: `yap-pop-${sceneIdx}-${b}`,
      start: bStart,
      end: bEnd,
      zone,
      propKind,
      chipLabel: inferred.chipLabel,
      subBadge: inferred.subBadge,
      metricValue: inferred.metricValue,
      metricUnit: inferred.metricUnit,
    });
  }

  return beats;
}

export interface SceneSegment {
  id: string;
  start: number;
  end: number;
  shotType: "fullscreen_speaker" | "fullscreen_animation" | "sam_cutout" | "depth_cutout" | VisualMode;
  manualShotOverride?: boolean;
  visualKind: "contrast_comparison" | "step_stack" | "concept_spotlight";
  storyArchetype?: StoryVisualArchetype;
  visualRecipe?: {
    metaphor?: string;
    style?: "auto" | "clay_3d" | "paper_cut" | "paper_card" | "procedural" | "glass" | "black_neon" | "anime";
    objects: Array<{
      label: string;
      shape: "circle" | "rect" | "diamond" | "line" | "text";
      motion: "rise" | "orbit" | "pulse" | "slide" | "unfold" | "scatter";
      position: "upper-left" | "upper-right" | "center" | "lower-left" | "lower-right";
    }>;
  };
  technique?: string;
  motionIntent?: string;
  cutawayWindow?: { start: number; end: number };
  yappingPopups?: YappingPopupBeat[];
  beatRole?: BeatRole;
  visualMode?: VisualMode;
  visualScore?: number;
  spokenReference: string;
  headlineText: string;
  subLabel: string;
  contrast?: SpokenContrastPlan;
  steps: SpokenStepBeat[];
  faceCallouts: FaceSpaceCallout[];
  assetUrl?: string;
  galleryClipName?: string;
  galleryClipKind?: "video" | "image";
  assetStart?: number;
  assetDuration?: number;
  cameraZoom: number;
  cameraPacing?: Array<{ time: number; zoom: number }>;
  animationLeadInSec?: number;
  cutoutMode?: string;
  samCutoutUrl?: string;
  samTrackUrl?: string;
  samBox?: {
    normX: number;
    normY: number;
    normW: number;
    normH: number;
    maskWidth?: number;
    maskHeight?: number;
    maskEncoding?: "lossless" | "one_bit";
    maskPayload?: string;
    maskRle?: {
      size: [number, number];
      counts: string | number[];
    };
    maskSvgPath?: string;
    trackUrl?: string;
    trackFrameCount?: number;
  };
}

export const STOP_WORDS = new Set([
  "the", "and", "that", "this", "with", "from", "your", "have", "just",
  "like", "uh", "uhhh", "um", "umm", "okay", "so", "when", "what", "into",
  "only", "very", "really", "about", "going", "were", "they", "them", "let",
  "me", "tell", "you", "why", "are", "we", "it", "is", "in", "on", "to", "of",
  "for", "a", "an", "then", "there",
]);

