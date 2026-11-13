export type AgentTemplate = "creator-voice" | "film-writer";
export type FilmFormat = "film" | "documentary" | "youtube" | "short_form";
export type FilmDelivery = "standalone" | "series";
export type FilmDeliverable =
  | "full_script"
  | "outline"
  | "treatment"
  | "concept"
  | "episode_plan"
  | "series_bible"
  | "revision";
export type FilmOperation = "develop" | "outline" | "draft" | "revise" | "critique";

export type FilmSceneLine = {
  kind: "dialogue" | "narration" | "on_screen_text" | "sound_cue";
  speaker: string | null;
  text: string;
};

export type FilmScene = {
  id: string;
  heading: string;
  purpose: string;
  action: string;
  lines: FilmSceneLine[];
  turn: string;
  estimated_duration_seconds: number;
  claim_ids: string[];
  continuity_notes: string;
};

export type FilmCharacter = {
  id: string;
  name: string;
  role: string;
  goal: string;
  contradiction: string;
  arc: string;
};

export type FilmStructureItem = {
  id: string;
  label: string;
  purpose: string;
  development: string;
  payoff: string;
  scene_ids: string[];
};

export type FilmSource = {
  id: string;
  title: string;
  locator: string;
  inspected: boolean;
  limitations: string;
};

export type FilmClaim = {
  id: string;
  text: string;
  source_ids: string[];
  status: "verified" | "attributed" | "inference" | "disputed" | "unsupported" | string;
  scene_ids: string[];
};

export type FilmContinuity = {
  established_facts: string[];
  changes: string[];
  unresolved_threads: string[];
  episode_payoff: string;
  season_progression: string;
};

export type FilmStoryFoundation = {
  logline_or_question: string;
  audience_promise: string;
  central_conflict_or_uncertainty: string;
  theme: string;
  ending_or_conclusion: string;
};

export type SeriesEpisodeRecord = {
  episodeNumber: number;
  title: string;
  deliverable: string;
  status: string;
  summary: string;
  payoff: string;
  draft?: ScriptDraft;
  updatedAt: string;
};

export type SeriesProject = {
  id: string;
  title: string;
  format: FilmFormat;
  genre: string;
  logline: string;
  storyEngine: string;
  seasonArc: string;
  worldRules: string;
  totalPlannedEpisodes?: number;
  characters: FilmCharacter[];
  continuity: FilmContinuity;
  episodes: SeriesEpisodeRecord[];
  updatedAt?: string;
};

export type SavedScriptItem = {
  id: string;
  title: string;
  episodeNumber?: number;
  seriesId?: string | null;
  seriesTitle?: string;
  format?: string;
  delivery?: string;
  targetDurationSec?: number;
  summary: string;
  scriptText: string;
  draft: ScriptDraft;
  continuity?: FilmContinuity;
  createdAt: string;
  updatedAt: string;
};

export type ScriptBeat = {
  phase?: string;
  spokenLine: string;
  deliveryCue?: string;
  visualCutaway?: string;
  bRollWindow?: string;
  durationSec?: number;
  /** Sound the story demands in this scene — written by the writer AI or the Sound Design panel. */
  soundEffect?: string;
};

export type ScriptHook = { hookText: string; badge?: string; whyItWorks?: string };
export type ScriptQualityReview = { status?: string; reviewer?: string; summary?: string; concerns?: string[] };
export type ScriptFormatInfluence = { creatorStyle?: string; detectedFormat?: string; hookPattern?: string; pacingBpm?: string; source?: string };
export type StoryQuestionOption = { label: string; direction: string };
export type StoryQuestion = { question: string; context?: string; options: StoryQuestionOption[] };

export type ScriptDraft = {
  title: string;
  directorNote?: string;
  treatment?: string;
  loopPayoff?: string;
  targetDurationSec?: number;
  hooks?: ScriptHook[];
  storyQuestions?: StoryQuestion[];
  qualityReview?: ScriptQualityReview;
  whyThisWorks?: string;
  formatInfluence?: ScriptFormatInfluence;
  agentFlow?: { memory?: string; writer?: string };
  beats: ScriptBeat[];
  // Film Writer (film-storyteller skill) fields
  schema_version?: string;
  project_id?: string | null;
  request_id?: string | null;
  status?: "complete" | "draft" | "needs_input" | "research_pending" | string;
  agentTemplate?: AgentTemplate;
  skillUsed?: string;
  format?: FilmFormat;
  delivery?: FilmDelivery;
  deliverable?: FilmDeliverable;
  language?: string;
  assumptions?: string[];
  story?: FilmStoryFoundation;
  characters?: FilmCharacter[];
  structure?: FilmStructureItem[];
  scenes?: FilmScene[];
  sources?: FilmSource[];
  claims?: FilmClaim[];
  continuity?: FilmContinuity;
  timing?: {
    spoken_word_count: number;
    assumed_delivery_rate: string;
    estimated_total_seconds: number;
    method: string;
    limitations: string;
  };
  review?: {
    checks_performed: string[];
    changes_made: string[];
    remaining_issues: string[];
  };
  next_actions?: string[];
};

export type ChatLine = { role: "z" | "you"; text: string };

export interface ScriptRoomProps {
  onSwitchToStudio?: (fullScriptText?: string, title?: string) => void;
  onCompleteRecordingToStudio?: (videoFile: File, fullScriptText: string, title: string, duration?: number) => void;
  initialTopicFromYou?: string;
}

export const scriptLengthOptions = [30, 45, 60, 90, 120, 180, 300, 600] as const;
export type ScriptLength = (typeof scriptLengthOptions)[number];

export const durationLabel = (seconds: number) =>
  seconds === 90
    ? "1:30"
    : seconds === 120
    ? "2:00"
    : seconds === 180
    ? "3m"
    : seconds === 300
    ? "5m"
    : seconds === 600
    ? "10m"
    : `${seconds}s`;

export const memoryMarks: Record<string, string> = {
  insight: "I",
  work: "W",
  travel: "T",
  personal: "P",
  family: "F",
  relationships: "R",
};

export type StudioColorPaletteId = "prism" | "ivory" | "cinema" | "emerald";

export type CardColorTheme = {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  surfaceTint: string;
  border: string;
  badgeBg: string;
  badgeText: string;
  glow: string;
  pillLight: string;
};

export const CARD_COLOR_THEMES: CardColorTheme[] = [
  {
    id: "chartreuse",
    name: "Neon Chartreuse (Primary)",
    primary: "#D5FF40",
    secondary: "#c9f232",
    surfaceTint:
      "linear-gradient(135deg, rgba(213,255,64,0.14) 0%, rgba(174,213,2,0.05) 55%, #12141C 100%)",
    border: "rgba(213,255,64,0.45)",
    badgeBg: "#c9f232",
    badgeText: "#171e00",
    glow: "0 0 16px rgba(213,255,64,0.18)",
    pillLight: "#c9f232",
  },
  {
    id: "mint",
    name: "Phosphor Mint (Secondary)",
    primary: "#00FF87",
    secondary: "#60ff98",
    surfaceTint:
      "linear-gradient(135deg, rgba(0,255,135,0.14) 0%, rgba(52,255,140,0.05) 55%, #12141C 100%)",
    border: "rgba(0,255,135,0.45)",
    badgeBg: "#34ff8c",
    badgeText: "#003919",
    glow: "0 0 16px rgba(0,255,135,0.18)",
    pillLight: "#f5fff3",
  },
  {
    id: "crimson",
    name: "Crimson Blush (Tertiary)",
    primary: "#FF3B5C",
    secondary: "#ffb3b6",
    surfaceTint:
      "linear-gradient(135deg, rgba(255,59,92,0.15) 0%, rgba(255,218,218,0.06) 55%, #12141C 100%)",
    border: "rgba(255,59,92,0.48)",
    badgeBg: "#ffdada",
    badgeText: "#68001a",
    glow: "0 0 16px rgba(255,59,92,0.18)",
    pillLight: "#ffdada",
  },
  {
    id: "white",
    name: "Pure White (Primary High-Contrast)",
    primary: "#FFFFFF",
    secondary: "#e1e1ed",
    surfaceTint:
      "linear-gradient(135deg, rgba(255,255,255,0.13) 0%, rgba(225,225,237,0.05) 55%, #12141C 100%)",
    border: "rgba(255,255,255,0.42)",
    badgeBg: "#FFFFFF",
    badgeText: "#11131b",
    glow: "0 0 16px rgba(255,255,255,0.16)",
    pillLight: "#FFFFFF",
  },
  {
    id: "sage",
    name: "Sage Olive (Surface Variant)",
    primary: "#c5c9ae",
    secondary: "#aed502",
    surfaceTint:
      "linear-gradient(135deg, rgba(197,201,174,0.15) 0%, rgba(143,147,122,0.06) 55%, #12141C 100%)",
    border: "rgba(197,201,174,0.45)",
    badgeBg: "#c5c9ae",
    badgeText: "#171e00",
    glow: "0 0 16px rgba(197,201,174,0.16)",
    pillLight: "#e1e1ed",
  },
];

export const STUDIO_COLOR_PALETTES: {
  id: StudioColorPaletteId;
  label: string;
  theory: string;
  swatches: [string, string, string, string];
  heroGradient: string;
  heroPillBg: string;
  heroPillText: string;
  ambientLeft: string;
  ambientRight: string;
  ambientCenter: string;
}[] = [
  {
    id: "prism",
    label: "Obsidian Kinetic",
    theory: "Chartreuse #D5FF40 · Phosphor Mint #00FF87 · Crimson #FF3B5C · Pure White #FFFFFF",
    swatches: ["#D5FF40", "#00FF87", "#FF3B5C", "#FFFFFF"],
    heroGradient: "linear-gradient(90deg, #D5FF40 0%, #00FF87 48%, #FFFFFF 76%, #FF3B5C 100%)",
    heroPillBg: "#D5FF40",
    heroPillText: "#0A0B0E",
    ambientLeft: "rgba(213,255,64,0.07)",
    ambientRight: "rgba(0,255,135,0.06)",
    ambientCenter: "rgba(255,59,92,0.05)",
  },
  {
    id: "ivory",
    label: "Pure White + Lime",
    theory: "Primary #FFFFFF · Container #C9F232 · Variant #C5C9AE · Inverse #E1E1ED",
    swatches: ["#FFFFFF", "#c9f232", "#c5c9ae", "#34ff8c"],
    heroGradient: "linear-gradient(90deg, #FFFFFF 0%, #c9f232 55%, #34ff8c 100%)",
    heroPillBg: "#FFFFFF",
    heroPillText: "#11131b",
    ambientLeft: "rgba(255,255,255,0.06)",
    ambientRight: "rgba(201,242,50,0.07)",
    ambientCenter: "rgba(197,201,174,0.05)",
  },
  {
    id: "emerald",
    label: "Phosphor Mint",
    theory: "Secondary #00FF87 · Mint #60FF98 · Chartreuse #D5FF40 · Mint White #F5FFF3",
    swatches: ["#00FF87", "#60ff98", "#D5FF40", "#f5fff3"],
    heroGradient: "linear-gradient(90deg, #00FF87 0%, #60ff98 50%, #D5FF40 100%)",
    heroPillBg: "#34ff8c",
    heroPillText: "#003919",
    ambientLeft: "rgba(0,255,135,0.08)",
    ambientRight: "rgba(213,255,64,0.06)",
    ambientCenter: "rgba(245,255,243,0.05)",
  },
  {
    id: "cinema",
    label: "Crimson Signal",
    theory: "Tertiary #FF3B5C · Blush #FFDADA · Chartreuse #D5FF40 · White #FFFFFF",
    swatches: ["#FF3B5C", "#ffdada", "#D5FF40", "#FFFFFF"],
    heroGradient: "linear-gradient(90deg, #FF3B5C 0%, #ffdada 50%, #D5FF40 100%)",
    heroPillBg: "#ffdada",
    heroPillText: "#68001a",
    ambientLeft: "rgba(255,59,92,0.08)",
    ambientRight: "rgba(255,218,218,0.06)",
    ambientCenter: "rgba(213,255,64,0.06)",
  },
];

export function getCardColorTheme(category?: string, index = 0): CardColorTheme {
  const cat = String(category || "").toLowerCase().trim();
  const byCategory: Record<string, string> = {
    insight: "mint",
    work: "chartreuse",
    travel: "white",
    personal: "crimson",
    family: "sage",
    relationships: "crimson",
  };
  const targetId = byCategory[cat];
  if (targetId) {
    const found = CARD_COLOR_THEMES.find((t) => t.id === targetId);
    if (found) return found;
  }
  return CARD_COLOR_THEMES[index % CARD_COLOR_THEMES.length] || CARD_COLOR_THEMES[0]!;
}

export const memoryBrainNodes: [number, number][] = [
  [182, 26], [193, 20], [207, 26], [180, 37], [195, 34],
  [211, 38], [185, 49], [201, 48], [217, 49], [192, 59], [207, 59]
];

export function finalizedScriptKey(scope: string, title: string, text: string) {
  const input = `${scope}\u0000${title}\u0000${text}`;
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `final-script-${(hash >>> 0).toString(36)}`;
}

export const hookAngles: Record<string, string[]> = {
  insight: ["A small truth I learned", "I used to believe...", "The moment it clicked"],
  work: ["The part nobody sees", "One decision changed it", "A lesson from the hard day"],
  travel: ["I almost missed this", "A place that stayed with me", "The quiet moment before"],
  personal: ["A note I needed then", "I didn't expect this", "One honest thing"],
  family: ["A moment at our table", "What they taught me", "The little thing I remember"],
  relationships: ["A conversation I kept", "What changed between us", "The truth we don't say"],
};

export const ctaAngles: Record<string, string[]> = {
  insight: ["What changed your mind?", "Tell me what you noticed."],
  work: ["What did you learn the hard way?", "Share the moment it clicked."],
  travel: ["Where would you go next?", "What place stayed with you?"],
  personal: ["What would you tell your past self?", "Have you felt this too?"],
  family: ["What small moment do you keep?", "Who came to mind?"],
  relationships: ["What would you say now?", "What conversation mattered?"],
};

export function draftText(draft: ScriptDraft | null) {
  if (!draft) return "";
  if (Array.isArray(draft.scenes) && draft.scenes.length > 0) {
    return draft.scenes
      .map((scene) => {
        const header = scene.heading ? `${scene.heading}\n` : "";
        const action = scene.action ? `${scene.action}\n` : "";
        const lines = (scene.lines || [])
          .map((l) => {
            if (l.kind === "dialogue" && l.speaker) return `${l.speaker}: ${l.text}`;
            if (l.kind === "narration") return l.speaker ? `${l.speaker} (V.O.): ${l.text}` : l.text;
            if (l.kind === "on_screen_text") return `[ON SCREEN: ${l.text}]`;
            if (l.kind === "sound_cue") return `[SFX: ${l.text}]`;
            return l.text;
          })
          .filter(Boolean)
          .join("\n");
        return `${header}${action}${lines}`.trim();
      })
      .filter(Boolean)
      .join("\n\n");
  }
  return draft.beats.map((beat) => beat.spokenLine).filter(Boolean).join("\n\n") || "";
}

export function readDraft(value: any, fallbackTitle: string, fallbackTargetSeconds = 45): ScriptDraft | null {
  const scenes: FilmScene[] = Array.isArray(value?.scenes)
    ? value.scenes.map((sc: any, idx: number) => ({
        id: String(sc.id || `sc-${idx + 1}`),
        heading: String(sc.heading || `SCENE ${idx + 1}`),
        purpose: String(sc.purpose || ""),
        action: String(sc.action || ""),
        lines: Array.isArray(sc.lines)
          ? sc.lines
              .map((l: any) => ({
                kind: (["dialogue", "narration", "on_screen_text", "sound_cue"].includes(l?.kind)
                  ? l.kind
                  : "dialogue") as FilmSceneLine["kind"],
                speaker: l?.speaker ? String(l.speaker) : null,
                text: String(l?.text || "").trim(),
              }))
              .filter((l: FilmSceneLine) => l.text)
          : [],
        turn: String(sc.turn || ""),
        estimated_duration_seconds: Number(sc.estimated_duration_seconds) || 15,
        claim_ids: Array.isArray(sc.claim_ids) ? sc.claim_ids.map(String) : [],
        continuity_notes: String(sc.continuity_notes || ""),
      }))
    : [];

  let beats: ScriptBeat[] = Array.isArray(value?.beats)
    ? value.beats
        .map((beat: any) => ({
          phase: String(beat.phase || beat.label || ""),
          spokenLine: String(beat.spokenLine || beat.text || "").trim(),
          deliveryCue: String(beat.deliveryCue || beat.coaching || "").trim(),
          visualCutaway: String(beat.visualCutaway || "").trim(),
          bRollWindow: String(beat.bRollWindow || "").trim(),
          durationSec: Number(beat.durationSec) || undefined,
          soundEffect: String(beat.soundEffect || beat.sound || beat.sfx || "").trim() || undefined,
        }))
        .filter((beat: ScriptBeat) => beat.spokenLine)
    : [];

  if (!beats.length && scenes.length > 0) {
    beats = scenes.map((sc, idx) => ({
      phase: sc.heading || `Scene ${idx + 1}`,
      spokenLine:
        sc.lines
          .map((l) => (l.speaker ? `${l.speaker}: ${l.text}` : l.text))
          .filter(Boolean)
          .join("\n") || sc.action || sc.purpose,
      deliveryCue: sc.purpose ? `${sc.purpose}${sc.turn ? ` → ${sc.turn}` : ""}` : sc.turn,
      visualCutaway: sc.action,
      bRollWindow: sc.continuity_notes,
      durationSec: sc.estimated_duration_seconds,
      soundEffect: sc.lines.find((l) => l.kind === "sound_cue")?.text || undefined,
    }));
  }

  if (!beats.length && !scenes.length) return null;

  return {
    title: String(value.title || fallbackTitle),
    directorNote: String(value.directorNote || value.zDirectorNote || value.zeeDirectorNote || ""),
    treatment: String(value.treatment || value.story?.logline_or_question || "").trim(),
    loopPayoff: String(value.loopPayoff || value.story?.ending_or_conclusion || "").trim(),
    targetDurationSec: Number(value.targetDurationSec || value.timing?.estimated_total_seconds) || fallbackTargetSeconds,
    qualityReview: value.qualityReview && typeof value.qualityReview === "object" ? value.qualityReview : undefined,
    whyThisWorks: String(value.whyThisWorks || "").trim(),
    formatInfluence: value.formatInfluence && typeof value.formatInfluence === "object" ? value.formatInfluence : undefined,
    agentFlow: value.agentFlow && typeof value.agentFlow === "object" ? value.agentFlow : undefined,
    hooks: Array.isArray(value.hooks)
      ? value.hooks.map((hook: any) => ({
          hookText: String(hook.hookText || hook.text || "").trim(),
          badge: String(hook.badge || "").trim(),
          whyItWorks: String(hook.whyItWorks || "").trim(),
        })).filter((hook: ScriptHook) => hook.hookText).slice(0, 3)
      : [],
    storyQuestions: Array.isArray(value.storyQuestions)
      ? value.storyQuestions.map((item: any) => ({
          question: String(item.question || "").trim(),
          context: String(item.context || "").trim(),
          options: Array.isArray(item.options)
            ? item.options.map((option: any) => ({ label: String(option.label || "").trim(), direction: String(option.direction || "").trim() })).filter((option: StoryQuestionOption) => option.label && option.direction).slice(0, 3)
            : [],
        })).filter((item: StoryQuestion) => item.question && item.options.length > 0).slice(0, 2)
      : [],
    beats,
    schema_version: value.schema_version ? String(value.schema_version) : undefined,
    project_id: value.project_id ?? null,
    request_id: value.request_id ?? null,
    status: value.status ? String(value.status) : undefined,
    agentTemplate: value.agentTemplate === "film-writer" || value.skillUsed === "film-storyteller" || scenes.length > 0 ? "film-writer" : "creator-voice",
    skillUsed: value.skillUsed ? String(value.skillUsed) : undefined,
    format: value.format,
    delivery: value.delivery,
    deliverable: value.deliverable,
    language: value.language ? String(value.language) : undefined,
    assumptions: Array.isArray(value.assumptions) ? value.assumptions.map(String) : undefined,
    story: value.story && typeof value.story === "object" ? value.story : undefined,
    characters: Array.isArray(value.characters) ? value.characters : undefined,
    structure: Array.isArray(value.structure) ? value.structure : undefined,
    scenes: scenes.length > 0 ? scenes : undefined,
    sources: Array.isArray(value.sources) ? value.sources : undefined,
    claims: Array.isArray(value.claims) ? value.claims : undefined,
    continuity: value.continuity && typeof value.continuity === "object" ? value.continuity : undefined,
    timing: value.timing && typeof value.timing === "object" ? value.timing : undefined,
    review: value.review && typeof value.review === "object" ? value.review : undefined,
    next_actions: Array.isArray(value.next_actions) ? value.next_actions.map(String) : undefined,
  };
}

