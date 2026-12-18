import { getApiUrl } from "../../../../config/apiConfig";
import {
  applyCameraMotionPreset, applyHydrogenOperations, computeTimelineLayout, mapWordsToEditedTimeline, nextTableId,
  type EditTableSnapshot, type HydrogenOperation, type TimelineClip,
} from "./editTableTypes";
import type { VideoFramingAnalysis } from "./editTableFraming";

export const STYLE_RECIPES = {
  storyExplainer: "Yapping / Talking Head",
  beast: "Beast Fast Edit",
  motion3d: "Manim / 3D Explainer",
  imageStory: "Image Story",
  none: "Clean Raw",
} as const;
export type RecipeId = keyof typeof STYLE_RECIPES;

/**
 * Which recipe is currently baked into an Edit Table timeline.
 * `"original"` = pristine upload, no style recipe applied yet.
 */
export type AppliedRecipe = RecipeId | "original";

/**
 * Read-only snapshot of the Edit Table timeline, published upward so the Animator
 * workspace header can show the same project state (recipe + how much is cut).
 * `null` from the publisher means "no timeline loaded in the Edit Table yet".
 */
export interface EditTimelineSummary {
  /** Style recipe baked into the timeline; null when unknown (e.g. a restored run). */
  recipe: AppliedRecipe | null;
  /** Active cuts — enabled clips with real length (`layout.activeClips`). */
  cutCount: number;
  /** Rendered duration of those cuts in seconds. */
  durationSec: number;
}

/**
 * Prompter (Director) template ids. Mirrors `DirectorTemplateId` in `../DirectorView`,
 * kept as a local union so this module stays free of component imports.
 */
export type PrompterTemplateId = "talking_head" | "reference_clone" | "transition_reel" | "travel_vlog";

/**
 * Which style recipe a Prompter recording hands off to the Edit Table with.
 * Without this map the prompter's template id (`talking_head`, …) never matches a
 * `STYLE_RECIPES` key, so the creator's chosen format was silently ignored.
 */
export const PROMPTER_TEMPLATE_RECIPES: Record<PrompterTemplateId, RecipeId> = {
  talking_head: "storyExplainer",
  reference_clone: "beast",
  transition_reel: "beast",
  travel_vlog: "imageStory",
};

export type RecordingImport = ({ file: File; sessionId?: never } | { sessionId: string; file?: never }) & { recipe: RecipeId };

/**
 * Resolves a style recipe from either a Prompter template id or a raw recipe id.
 * Returns null when the value is unknown so callers can fall back to pace.
 */
export function recipeForPrompterTemplate(template?: string | null): RecipeId | null {
  const key = String(template || "").trim();
  if (!key) return null;
  if (Object.hasOwn(PROMPTER_TEMPLATE_RECIPES, key)) {
    return PROMPTER_TEMPLATE_RECIPES[key as PrompterTemplateId];
  }
  if (Object.hasOwn(STYLE_RECIPES, key)) return key as RecipeId;
  return null;
}

export function resolveRecordingRecipe(template?: string, pace?: string, autoStart = true): RecipeId {
  if (!autoStart) return "none";
  const fromTemplate = recipeForPrompterTemplate(template);
  if (fromTemplate) return fromTemplate;
  return pace === "fast" ? "beast" : "storyExplainer";
}

type Cut = { start: number; end: number; reason?: string };
export function trimDetectedCut(clips: TimelineClip[], cut: Cut): TimelineClip[] {
  const rebuilt: TimelineClip[] = [];
  for (const c of clips) {
    if (!c.enabled || cut.end <= c.rawStart || cut.start >= c.rawEnd) {
      rebuilt.push(c);
      continue;
    }
    const cs = Math.max(c.rawStart, cut.start);
    const ce = Math.min(c.rawEnd, cut.end);
    if (Math.round((cs - c.rawStart) * 1000) >= 40) {
      rebuilt.push({ ...c, id: nextTableId("clip"), rawEnd: +cs.toFixed(3) });
    }
    rebuilt.push({
      ...c,
      id: nextTableId("clip"),
      label: cut.reason || "Trimmed",
      rawStart: +cs.toFixed(3),
      rawEnd: +ce.toFixed(3),
      enabled: false,
      cutReason: cut.reason || "Trimmed",
    });
    if (Math.round((c.rawEnd - ce) * 1000) >= 40) {
      rebuilt.push({ ...c, id: nextTableId("clip"), rawStart: +ce.toFixed(3), ...(c.aiVideoUrl ? { aiOffsetSec: (c.aiOffsetSec || 0) + (ce - c.rawStart) / (c.playbackRate || 1) } : {}) });
    }
  }
  return rebuilt;
}

type OverlayTemplate =
  | "auto"
  | "minimal_edu"
  | "chalkboard_edu"
  | "blackNeon"
  | "minimal"
  | "cutout"
  | "anime"
  | "glass"
  | "clay3d"
  | "paperCut"
  | "stickman"
  | "illustrated_card";
interface OverlayRequest {
  titleStyle?: "outline" | "solid";
  titleText?: string;
  aspectRatio?: "9:16" | "16:9";
  runId: string | null;
  words: { word: string; start: number; end: number }[];
  durationSec: number;
  templateId: OverlayTemplate;
  targetStartSec?: number | null;
  targetEndSec?: number | null;
  userInstruction?: string;
  engine?: string;
  reasoningEffort?: "low" | "medium" | "high";
  userId?: string;
  behindSpeaker?: boolean;
  captionsEnabled?: boolean;
  framingAnalysis?: VideoFramingAnalysis | null;
}
export async function requestOverlayOperations({
  runId, aspectRatio, titleStyle, titleText, words, durationSec, templateId, targetStartSec, targetEndSec, userInstruction, engine, reasoningEffort, userId, behindSpeaker, captionsEnabled = true, framingAnalysis = null,
}: OverlayRequest) {
  const res = await fetch(getApiUrl("/api/edit-table/generate-overlays"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      runId,
      words,
      durationSec,
      aspectRatio,
      titleStyle,
      titleText,
      templateId,
      engine,
      reasoningEffort,
      userId,
      behindSpeaker: Boolean(behindSpeaker),
      captionsEnabled: Boolean(captionsEnabled),
      framingAnalysis,
      targetStartSec,
      targetEndSec,
      userInstruction: userInstruction,
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success || !Array.isArray(data.overlays)) {
    throw new Error(data?.error || "Overlay generation failed");
  }

  const ops: HydrogenOperation[] = data.overlays.map((ov: any) => ({
    tool: "add_animation",
    startSec: Number(ov.startSec) || 0,
    endSec: Number(ov.endSec) || 3.5,
    template: ov.template || templateId,
    headline: ov.headline || "Key Concept",
    metric: ov.metric || undefined,
    subtext: ov.subtext || undefined,
    placement: ov.placement || "above_head",
    behindSpeaker: typeof ov.behindSpeaker === "boolean" ? ov.behindSpeaker : undefined,
    htmlOverlay: ov.htmlOverlay,
    imageUrl: ov.imageUrl ? getApiUrl(ov.imageUrl) : undefined,
  }));

  return { ops, summary: data.summary, billing: data.billing || null };
}

export async function buildRecipeSnapshot(original: EditTableSnapshot, cuts: Cut[], recipe: RecipeId, runId: string, aspectRatio: "9:16" | "16:9" = "9:16") {
  if (recipe === "none") return { ...original, captionsEnabled: false };
  let styled = { ...original, clips: cuts.reduce(trimDetectedCut, original.clips), captionsEnabled: true };
  if (!styled.clips.some(c => c.enabled)) styled.clips = original.clips;
  if (recipe === "beast") return applyCameraMotionPreset({ ...styled, captionStyle: "beast" }, "beast_fast");
  if (recipe === "motion3d") styled = applyCameraMotionPreset(styled, "zoom_in");
  if (recipe === "storyExplainer") styled.captionStyle = "hormozi";
  const layout = computeTimelineLayout(styled.clips);
  const words = mapWordsToEditedTimeline(styled.rawWords, layout.activeClips)
    .map(w => ({ word: w.word, start: w.editStart, end: w.editEnd }));
  if (!words.length) return styled;
  const templateId = recipe === "motion3d" ? "chalkboard_edu" : recipe === "imageStory" ? "illustrated_card" : "minimal_edu";
  const { ops } = await requestOverlayOperations({
    runId, aspectRatio, durationSec: layout.totalEditDuration, words, templateId,
    titleStyle: recipe === "storyExplainer" ? "solid" : undefined,
  });
  return applyHydrogenOperations(styled, ops, []);
}
