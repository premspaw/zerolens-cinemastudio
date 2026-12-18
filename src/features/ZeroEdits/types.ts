import type { SceneScript } from "./lib/procedural-engine";

export type FormatType =
  | "auto"
  | "procedural"
  | "paperCut"
  | "imageStory"
  | "imageStory2"
  | "storyBeatReel"
  | "storyExplainer"
  | "paperCard"
  | "blackNeon"
  | "minimal"
  | "cutout"
  | "anime"
  | "glass"
  | "clay3d"
  | "toon3d"
  | "storyReel2d"
  | "textMessage"
  | "dataChart"
  | "mapStory"
  | "kineticType"
  | "motion3d"
  | "stickman"
  | "fable_cutout_story"
  | "newsroom"
  | "vox"
  | "appleKeynote"
  | "kurzgesagt"
  | "chalkboard"
  | "logo3d"
  | "gourmetDish"
  | "mascot3d"
  | "deviceMockup3d"
  | "universalExplainer"
  | "desktopStickman"
  | "kurzgesagtCosmos"
  | "tededPaperCut"
  | "voxHalftone"
  | "neuralMatrix3d"
  | "geopoliticsGlobe"
  | "noirDossier"
  | "crimeRoom3d"
  | "machineCutaway3d"
  | "orbitalNetwork3d"
  | "microchip3d"
  | "cityScale3d";

export type TimingType = "5s" | "10s" | "15s" | "20s" | "30s" | "45s" | "60s" | "75s";

export type EngineType =
  | "spark"
  | "gemini"
  | "carbon_neon"
  | "hydrogen_carbon"
  | "hydrogen"
  | "neon"
  | "carbon"
  | "codex"
  | "claude";

export interface EngineOption {
  id: EngineType;
  label: string;
  subLabel: string;
  modelTag: string;
  status: "connected" | "ready" | "coming_soon";
  badgeColor: string;
  desc: string;
  /** Simplified creator-facing labels & availability for non-admin users */
  userLabel?: string;
  userBadge?: string;
  userDesc?: string;
  comingSoon?: boolean;
  isDefault?: boolean;
}

export const ENGINE_OPTIONS: EngineOption[] = [
  {
    id: "gemini",
    label: "Smart Auto",
    subLabel: "Balanced",
    modelTag: "Hydrogen",
    status: "connected",
    badgeColor: "#38BDF8",
    desc: "Best all-rounder for daily reels & smooth 60fps animations. Best value.",
    userLabel: "Smart Auto",
    userBadge: "Balanced",
    userDesc: "Best all-rounder for daily reels & smooth 60fps animations. Best value.",
    isDefault: true,
  },
  {
    id: "carbon_neon",
    label: "Creative Plus",
    subLabel: "Slightly Costlier",
    modelTag: "Carbon",
    status: "connected",
    badgeColor: "#22D3EE",
    desc: "Better for deeper stories & creative scene ideas. Slightly more expensive.",
    userLabel: "Creative Plus",
    userBadge: "Slightly Costlier",
    userDesc: "Better for deeper stories & creative scene ideas. Slightly more expensive.",
  },
  {
    id: "hydrogen_carbon",
    label: "Studio Craft",
    subLabel: "Higher Cost",
    modelTag: "Carbon Craft",
    status: "connected",
    badgeColor: "#D5FF40",
    desc: "Better for rich illustrations & layered visual detail. A little expensive.",
    userLabel: "Studio Craft",
    userBadge: "Higher Cost",
    userDesc: "Better for rich illustrations & layered visual detail. A little expensive.",
  },
  {
    id: "carbon",
    label: "Ultra Smart",
    subLabel: "Premium Cost",
    modelTag: "Full Carbon",
    status: "connected",
    badgeColor: "#F59E0B",
    desc: "Maximum visual artistry for complex stories & 3D craft. Most expensive.",
    userLabel: "Ultra Smart",
    userBadge: "Premium Cost",
    userDesc: "Maximum visual artistry for complex stories & 3D craft. Most expensive.",
  },
  {
    id: "neon",
    label: "Quick Draft",
    subLabel: "Fast · Higher Cost",
    modelTag: "Full Neon",
    status: "connected",
    badgeColor: "#A855F7",
    desc: "Fastest generation for rapid drafts & quick edits. Slightly expensive.",
    userLabel: "Quick Draft",
    userBadge: "Fast · Higher Cost",
    userDesc: "Fastest generation for rapid drafts & quick edits. Slightly expensive.",
  },
  {
    id: "codex",
    label: "OpenAI 6.3",
    subLabel: "GPT-6.3 Astra",
    modelTag: "GPT-6.3",
    status: "connected",
    badgeColor: "#00FF87",
    desc: "High-precision OpenAI GPT-6.3 Astra for complex code-driven explainers & 3D motion.",
    userLabel: "OpenAI 6.3",
    userBadge: "GPT-6.3 Astra",
    userDesc: "High-precision OpenAI GPT-6.3 Astra for complex explainers & animations.",
  },
];

export type VoiceType =
  | "IN-SLANG"
  | "IN-HINGLISH"
  | "IN-SOUTH"
  | "IN-NEERJA"
  | "IN-KAVYA"
  | "IN-ARJUN"
  | "IN-VIHAAN-EN"
  | "IN-MAYA"
  | "IN-ROHIT"
  | "US-SLANG"
  | "US-JENNY"
  | "US-GUY"
  | "US-ERIC"
  | "US-LEDA"
  | "US-DESPINA"
  | "US-ALGIEBA"
  | "US-CALLIRRHOE"
  | "UK-SLANG"
  | "UK-FEMALE"
  | "UK-ARTHUR"
  | "UK-LIBBY"
  | "UK-GEORGE"
  | "UK-BEATRICE"
  | "AU-SLANG"
  | "GLOBAL-STUDIO"
  | "EN-IN"
  | "EN-US"
  | "HI-VIHAAN"
  | "HI-ANANYA"
  | "HI-MADHUR"
  | "HI-SWARA"
  | "HI-ROSHAN"
  | "HI-PRIYA"
  | "KN-DIVYA"
  | "KN-KIRAN"
  | "KN-CHETAN"
  | "KN-SAHANA"
  | "KN-RAKESH"
  | "TA-VALLUVAR"
  | "TA-PALLAVI"
  | "TA-KARTHIK"
  | "TA-MEERA"
  | "TA-SURYA"
  | "TA-ANITHA"
  | "TE-MOHAN"
  | "TE-SHRUTI"
  | "TE-CHAITANYA"
  | "TE-BHAVANA"
  | "TE-SURYA"
  | "TE-ANANYA"
  | "TE-KARTHIK"
  | "TE-DEEPTHI"
  | "ML-MIDHUN"
  | "ML-SOBHANA"
  | "ML-RAHUL"
  | "ML-ANJALI"
  | "ML-ARUN"
  | "ES-MATEO"
  | "ES-SOFIA"
  | "ES-ALVARO"
  | "ES-ELVIRA"
  | "FR-HENRI"
  | "FR-DENISE"
  | "FR-ALAIN"
  | "FR-BRIGITTE"
  | "DE-CONRAD"
  | "DE-KATJA"
  | "DE-KILLIAN"
  | "DE-BERNA"
  | (string & {});

export type VoiceLang =
  | "GEMINI"
  | "EN-UK"
  | "EN-US"
  | "ES"
  | "FR"
  | "DE"
  | "EN-IN"
  | "HI"
  | "KN"
  | "TA"
  | "TE"
  | "ML"
  | "EN";

export type VideoAspectRatio = "9:16" | "16:9";

export const MAX_AUDIO_STORY_DURATION_SEC = 75;

export interface VoiceTrack {
  id: number | string;
  url: string;
  file: string;
  start: number;
  end: number;
  duration: number;
  hasAudio: boolean;
}

export interface ThemeConfig {
  bg: string;
  paper: string;
  accent: string;
  effect: string;
  font?: string;
}

export interface Beat {
  id: number;
  role?: string;
  label: string;
  tone: string;
  start?: number;
  end?: number;
  duration: string;
  durNum?: number;
  script: string;
  text?: string;
  words?: Array<{
    word: string;
    start: number;
    end: number;
  }>;
  visualDesc?: string;
  motion?: string;
  layout?: string;
  camera?: string;
  lighting?: string;
  transition?: string;
  voiceover?: string | any;
  sound?: string | any;
  sfxCues?: Array<{
    soundId: string;
    category?: string;
    query: string;
    offsetSec: number;
    gainDb?: number;
    reason?: string;
  }>;
  emphasis?: string[];
  headline?: string;
  action?: string;
  heroKey?: string;
  world?: string;
  props?: string[];
  elements?: any[];
  animationCues?: any[];
  renderNotes?: string;
  caption?: string;
  subtitle?: string;
  motionBeats?: Array<{
    cueText?: string;
    startSec?: number;
    target?: string;
    action?: string;
    endState?: string;
    holdReason?: string;
  }>;
}

export interface ChatMessageItem {
  id: string;
  ownerUserId?: string;
  role: "user" | "assistant";
  text: string;
  typing?: boolean;
  beats?: Beat[];
  format?: FormatType | string;
  engine?: EngineType;
  modelUsed?: string;
  /** Shorts deducted when this reel was generated (engine + length + voice). */
  shortsCharged?: number;
  /** Unique idempotency key for this reel's Shorts charge / refund guard. */
  creditChargeKey?: string;
  /** Durable server async job pointer so tab switches / reloads auto-resume polling. */
  activeJob?: {
    jobId: string;
    kind: "storyBeatReel" | "imageStory" | "imageStory2" | "generate" | "code" | "chainedGenerate";
    pollBaseUrl?: string;
    startedAt: number;
    codeRequestMeta?: Record<string, any>;
  };
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    estimated?: boolean;
  };
  aspectRatio?: VideoAspectRatio;
  timing?: TimingType;
  voice?: VoiceType;
  voiceEnabled?: boolean;
  voiceLang?: VoiceLang;
  voiceTracks?: VoiceTrack[];
  soundEffectsTrack?: {
    url: string;
    count?: number;
    /** Per-cue decisions from the sound engine, shown in the Edit page. */
    cues?: Array<{ time: number; kind: string; description?: string }>;
  };
  theme?: ThemeConfig;
  styleHint?: string;
  storyboard?: any;
  /** Pipeline A delivery bundle (A10): ONE shared timeline, cue sheet, captions. */
  timeline?: { duration: number; fps: number; beats: Array<{ id: number; start: number; end: number }> };
  cueSheet?: Array<{ time: number; beatId: number; kind: string; soundId: string; query: string; gainDb: number; reason: string }>;
  captionsSrt?: string;
  editPlan?: any;
  sparkCode?: string;
  /** Durable finalized H.264/AAC MP4 video URL (baked from sparkCode + voice + SFX so revisits & downloads play instantly without re-running code). */
  renderedVideoUrl?: string;
  generationStatus?: "storyboarding" | "rendering" | "ready" | "error";
  generationError?: string;
  /** Set when the server quality gate replaced model output (e.g. clay richness). */
  qualityNote?: string;
  topic?: string;
  pipeline?: "pipeline-a" | "pipeline-b";
  pipelineBRunId?: string;
  videoUrl?: string;
  finalDownloadUrl?: string;
  audioStory?: {
    runId: string;
    audioUrl: string;
    finalVideoUrl?: string;
    referenceImageUrl?: string;
    characterAndWorldBible?: string;
    scenes: any[];
    words: any[];
    duration: number;
    aspectRatio?: VideoAspectRatio;
    title: string;
    style: string;
  };
  proceduralStory?: {
    runId: string;
    audioUrl?: string;
    sceneScript: SceneScript;
    duration: number;
    title: string;
  };
}

export const TEMPLATES: Record<string, ThemeConfig> = {
  procedural: {
    bg: "#090D24",
    paper: "#161B33",
    accent: "#F97316",
    effect: "Procedural math & noise animation engine",
    font: "Montserrat",
  },
  paperCut: {
    bg: "#F8FAFC",
    paper: "#FFFEFB",
    accent: "#D5FF40",
    effect: "Handmade layered paper-cut animation with depth & tactile edges",
    font: "Instrument Serif",
  },
  imageStory: {
    bg: "#090D24",
    paper: "#16193B",
    accent: "#FFE17D",
    effect: "Consistent AI story images with 2.5D camera motion & dynamic VFX",
    font: "Montserrat",
  },
  imageStory2: {
    bg: "#0B1026",
    paper: "#1B1440",
    accent: "#FFD166",
    effect: "Universal cinematic storyteller — exactly 5 Nano Banana 2 Lite frames, story-driven timing, parallax & camera moves",
    font: "Montserrat",
  },
  storyBeatReel: {
    bg: "#090A0F",
    paper: "#14161D",
    accent: "#FACC15",
    effect: "Image Story — fast beat-synced Nano Banana Lite illustrated frames + voiceover or uploaded audio + karaoke",
    font: "Montserrat",
  },
  storyExplainer: {
    bg: "#0E101A",
    paper: "#FFFFFF",
    accent: "#D5FF40",
    effect: "High face-value talking-head with script pop-up motions and visual bursts",
    font: "Montserrat",
  },
  paperCard: {
    bg: "#F8FAFC",
    paper: "#FFFEFB",
    accent: "#D5FF40",
    effect: "Torn paper edges, soft shadow, #F8FAFC bg, orange pop",
    font: "Instrument Serif",
  },
  blackNeon: {
    bg: "#0A0A0A",
    paper: "#0F172A",
    accent: "#00D9FF",
    effect: "Black bg, electric blue + purple glow, glitch, RGB split",
    font: "JetBrains Mono",
  },
  minimal: {
    bg: "#FFFFFF",
    paper: "#FAFAFA",
    accent: "#111111",
    effect: "White bg, black bold typography, generous negative space",
    font: "Inter",
  },
  cutout: {
    bg: "#0E101A",
    paper: "#FFFFFF",
    accent: "#D5FF40",
    effect: "Speaker cutouts with layered depth typography",
    font: "Montserrat",
  },
  anime: {
    bg: "#181824",
    paper: "#222238",
    accent: "#FF3366",
    effect: "Anime cel shading, speed lines, impact frames",
    font: "Impact, Inter",
  },
  glass: {
    bg: "#1E1E2E",
    paper: "rgba(255, 255, 255, 0.12)",
    accent: "#64B5F6",
    effect: "Glassmorphism blur, frosted floating cards",
    font: "Inter",
  },
  clay3d: {
    bg: "#FBE8D3",
    paper: "#FFFDF7",
    accent: "#E76F51",
    effect: "Tactile clay 3D stop-motion, plasticine diorama, squash-and-stretch",
    font: "Montserrat",
  },
  toon3d: {
    bg: "#1B1330",
    paper: "#FFF6E3",
    accent: "#E8644A",
    effect: "Three.js cel-shaded 3D story world with parallax ridges, orbiting cameras & ink outlines",
    font: "Nunito, Plus Jakarta Sans",
  },
  storyReel2d: {
    bg: "#070B1E",
    paper: "#101730",
    accent: "#D7263D",
    effect: "Flat night-noir 2D suspense series with calm push-ins, location-locked palettes, ticking countdown HUD & boxless karaoke captions",
    font: "Noto Sans Devanagari, Montserrat",
  },
  textMessage: {
    bg: "#07090F",
    paper: "#1E293B",
    accent: "#2563EB",
    effect: "Viral iMessage/WhatsApp chat story reels with animated bubbles, typing indicators & read receipts",
    font: "Inter",
  },
  dataChart: {
    bg: "#090D16",
    paper: "#111827",
    accent: "#38BDF8",
    effect: "Animated bar/line charts, rolling KPI counters & high-contrast infographic storytelling",
    font: "Montserrat, Inter",
  },
  mapStory: {
    bg: "#DDE6E8",
    paper: "#EFE9DB",
    accent: "#D93829",
    effect: "Vox-style animated editorial maps with dashed routes, pulsing pins & camera tracking",
    font: "Montserrat, Inter",
  },
  kineticType: {
    bg: "#0A0B0F",
    paper: "#F4F0E8",
    accent: "#FF5A36",
    effect: "Editorial kinetic typography with baseline mask-up rises, per-character staggers, curved textPath ribbons & stroke draw-on reveals",
    font: "Montserrat, Inter",
  },
  motion3d: {
    bg: "#08090C",
    paper: "#12151E",
    accent: "#FFB800",
    effect: "Prompt-adaptive Three.js 3D products, kinetic retail posters, medical/luxury caustic & SaaS spatial UI",
    font: "Anton, Playfair Display, Inter",
  },
  stickman: {
    bg: "#E4DFD3",
    paper: "#EDE9DF",
    accent: "#D93829",
    effect: "DEMIC 2D stick-figure contrast storytelling on warm parchment (#E4DFD3)",
    font: "Montserrat, Inter",
  },
  fable_cutout_story: {
    bg: "#172030",
    paper: "#ECE8DC",
    accent: "#E76F51",
    effect: "5-layer cutout diorama storytelling with dynamic per-beat palette shifts",
    font: "Instrument Serif, Inter",
  },
  newsroom: {
    bg: "#F7F4EB",
    paper: "#FFFDF9",
    accent: "#B91C1C",
    effect: "Clean newsroom broadsheet: off-white paper, deep red masthead & highlight pans, serif headline + sans body, linked facts & source card",
    font: "Playfair Display, Inter",
  },
  vox: {
    bg: "#F4EFE4",
    paper: "#FFFDF8",
    accent: "#FFE600",
    effect: "Vox documentary editorial: archival paper grain, yellow marker sweeps, annotated maps, elbow callouts & live data charts",
    font: "Playfair Display, JetBrains Mono",
  },
  appleKeynote: {
    bg: "#000000",
    paper: "#12141B",
    accent: "#2997FF",
    effect: "Apple Keynote OLED obsidian stage, titanium silicon chip reveal, glass sheen & staggered bento spec grid",
    font: "Inter, SF Pro Display",
  },
  kurzgesagt: {
    bg: "#0B1026",
    paper: "#161E45",
    accent: "#FFD166",
    effect: "Kurzgesagt vibrant flat-vector cosmic skies, orbiting planets, friendly geometric mascot & energy rings",
    font: "Plus Jakarta Sans, Montserrat",
  },
  chalkboard: {
    bg: "#10151C",
    paper: "#19222D",
    accent: "#58C4DD",
    effect: "3Blue1Brown slate blackboard, animated chalk axes & curves, live tangent vectors & boxed theorems",
    font: "Playfair Display, JetBrains Mono",
  },
};

export const FORMAT_OPTIONS: {
  id: FormatType;
  label: string;
  shortLabel?: string;
  swatch: string;
  desc: string;
}[] = [
  {
    id: "auto",
    label: "Auto (AI Decides)",
    shortLabel: "Auto",
    swatch: "linear-gradient(135deg, #D5FF40 0%, #00D9FF 100%)",
    desc: "AI decides theme & style",
  },
  {
    id: "desktopStickman",
    label: "Desktop Stickman Animation",
    shortLabel: "Desktop Stickman",
    swatch: "linear-gradient(135deg, #1E2430 0%, #F97316 55%, #0F172A 100%)",
    desc: "Stick figure interacts with a live desktop UI, marquee tools & cursor physics",
  },
  {
    id: "kurzgesagtCosmos",
    label: "Flat Vector Science Cosmos",
    shortLabel: "Science Cosmos",
    swatch: "linear-gradient(135deg, #0D1030 0%, #38BDF8 50%, #F472B6 100%)",
    desc: "Vibrant flat-vector cosmic & prism science storytelling",
  },
  {
    id: "tededPaperCut",
    label: "Storybook Paper-Cut Animation",
    shortLabel: "Storybook Cutout",
    swatch: "linear-gradient(135deg, #F5EFE6 0%, #E05A47 55%, #2A7B6F 100%)",
    desc: "Tactile storybook paper-cut collage with warm editorial depth",
  },
  {
    id: "voxHalftone",
    label: "Editorial Halftone & Relief Map",
    shortLabel: "Halftone Map",
    swatch: "linear-gradient(135deg, #F6F1E3 0%, #FACC15 55%, #18181B 100%)",
    desc: "Editorial halftone print textures, orbital relief maps & callouts",
  },
  {
    id: "neuralMatrix3d",
    label: "3D Neural & Math Matrix",
    shortLabel: "3D Neural Matrix",
    swatch: "linear-gradient(135deg, #090D1A 0%, #58C4DD 50%, #F7D046 100%)",
    desc: "Glowing 3D token tensors, attention matrices & math transformations",
  },
  {
    id: "geopoliticsGlobe",
    label: "3D Geopolitical Map & Globe",
    shortLabel: "Geopolitics Globe",
    swatch: "linear-gradient(135deg, #17202A 0%, #E74C3C 55%, #F4EBD0 100%)",
    desc: "Paper globe dive to maritime chokepoints, routes & distance callouts",
  },
  {
    id: "noirDossier",
    label: "Dark Minimalist Mystery Dossier",
    shortLabel: "Noir Dossier",
    swatch: "linear-gradient(135deg, #090A0D 0%, #DC2626 55%, #1E2026 100%)",
    desc: "Dark-noir ink portraits, red timeline pins & investigative evidence",
  },
  {
    id: "crimeRoom3d",
    label: "3D Isometric Crime Scene",
    shortLabel: "3D Crime Scene",
    swatch: "linear-gradient(135deg, #11131A 0%, #F59E0B 55%, #1F2937 100%)",
    desc: "Moody 3D isometric rooms, vault walkthroughs & animated floor plans",
  },
  {
    id: "machineCutaway3d",
    label: "3D Engineering Cutaway",
    shortLabel: "3D Cutaway",
    swatch: "linear-gradient(135deg, #18202C 0%, #38BDF8 55%, #94A3B8 100%)",
    desc: "3D mechanical assemblies transitioning into working cross-sections",
  },
  {
    id: "orbitalNetwork3d",
    label: "3D Subsea & Orbital Network",
    shortLabel: "Subsea & Orbit 3D",
    swatch: "linear-gradient(135deg, #060B19 0%, #00F0FF 55%, #3B82F6 100%)",
    desc: "3D Earth globe tracing subsea fiber cables & low-Earth satellites",
  },
  {
    id: "microchip3d",
    label: "3D Microchip & Silicon Cutaway",
    shortLabel: "3D Microchip",
    swatch: "linear-gradient(135deg, #0B1410 0%, #10B981 55%, #F59E0B 100%)",
    desc: "Macro 3D circuit-board dive down to silicon transistor channels",
  },
  {
    id: "cityScale3d",
    label: "3D City-Scale Size Comparison",
    shortLabel: "3D City Scale",
    swatch: "linear-gradient(135deg, #0F172A 0%, #D5FF40 55%, #38BDF8 100%)",
    desc: "Dramatic 3D pullback comparing human-scale objects against city skylines",
  },
  {
    id: "storyBeatReel",
    label: "Image Story",
    shortLabel: "Image Story",
    swatch: "linear-gradient(135deg, #090A0F 0%, #FACC15 55%, #EA580C 100%)",
    desc: "Fast beat-synced Nano Banana Lite illustrated story with voiceover or your uploaded audio",
  },
  {
    id: "toon3d",
    label: "Toon 3D Story",
    shortLabel: "Toon 3D",
    swatch: "linear-gradient(135deg, #FFF6E3 0%, #E8644A 52%, #1B1330 100%)",
    desc: "Three.js cel-shaded 3D story world with parallax ridges & orbiting cameras",
  },
  {
    id: "stickman",
    label: "Stickman DEMIC",
    shortLabel: "Stickman",
    swatch: "linear-gradient(135deg, #E4DFD3 0%, #D93829 65%, #161614 100%)",
    desc: "2D parchment stick-figure comparisons & before/after rewind",
  },
  {
    id: "clay3d",
    label: "Clay 3D",
    shortLabel: "Clay 3D",
    swatch: "linear-gradient(135deg, #FBE8D3 0%, #F4A261 50%, #E76F51 100%)",
    desc: "Plasticine stop-motion, tactile characters, squash & stretch",
  },
  {
    id: "textMessage",
    label: "Text Message Story",
    shortLabel: "Chat Story",
    swatch: "linear-gradient(135deg, #07090F 0%, #2563EB 55%, #DC2626 100%)",
    desc: "Viral chat story bubbles, typing indicators & dramatic twists",
  },
  {
    id: "minimal",
    label: "Clean Minimal",
    shortLabel: "Minimal",
    swatch: "#FFFFFF",
    desc: "Clean, editorial",
  },
  {
    id: "mapStory",
    label: "Editorial Map Story",
    shortLabel: "Map Story",
    swatch: "linear-gradient(135deg, #DDE6E8 0%, #1F6E6C 55%, #D93829 100%)",
    desc: "Animated route maps, pulsing pins & smooth camera pans",
  },
  {
    id: "paperCard",
    label: "Paper Card",
    shortLabel: "Paper",
    swatch: "#FFFEFB",
    desc: "Torn edges, soft shadow",
  },
  {
    id: "vox",
    label: "Vox Documentary",
    shortLabel: "Vox",
    swatch: "linear-gradient(135deg, #F4EFE4 0%, #FFE600 52%, #181816 100%)",
    desc: "Vox yellow sweeps, annotated maps, elbow callouts & data charts",
  },
  {
    id: "appleKeynote",
    label: "Apple Keynote",
    shortLabel: "Apple",
    swatch: "linear-gradient(135deg, #000000 0%, #2997FF 52%, #A855F7 100%)",
    desc: "OLED obsidian, titanium silicon chip, glass sheen & bento specs",
  },
  {
    id: "kineticType",
    label: "Kinetic Typography",
    shortLabel: "Kinetic Type",
    swatch: "linear-gradient(135deg, #0A0B0F 0%, #FF5A36 52%, #F4F0E8 100%)",
    desc: "Editorial mask-up rises, char staggers, curved textPath ribbons & stroke reveals",
  },
];

export type AutoEditTemplateId =
  | "storyExplainer"
  | "motion3d"
  | "imageStory"
  | "auto"
  | "gallery"
  | "clay3d"
  | "cutout";

export const AUTO_EDIT_TEMPLATE_OPTIONS: {
  id: AutoEditTemplateId;
  label: string;
  shortLabel?: string;
  badgeText?: string;
  swatch: string;
  desc: string;
  comingSoon?: boolean;
}[] = [
  {
    id: "storyExplainer",
    label: "Yapping Style",
    shortLabel: "Yapping",
    badgeText: "Aa",
    swatch: "linear-gradient(135deg, #14182B 0%, #D5FF40 50%, #FFE600 100%)",
    desc: "High face-value talking-head edit + script-driven pop-up motions & short visual bursts",
  },
  {
    id: "motion3d",
    label: "3D Motion",
    shortLabel: "3D Motion",
    badgeText: "3D",
    swatch: "linear-gradient(135deg, #E4002B 0%, #FFB800 50%, #0C0A09 100%)",
    desc: "Talking-head edit powered by Z8 3D motion overlays, studio glare & 3D cutaways",
  },
  {
    id: "imageStory",
    label: "Image Story",
    shortLabel: "Image Story",
    badgeText: "IMG",
    swatch: "linear-gradient(135deg, #F59E0B 0%, #10B981 55%, #0F172A 100%)",
    desc: "Talking-head edit with illustrated AI story images & floating pop-up cutouts",
  },
  {
    id: "auto",
    label: "Auto (AI Decides)",
    shortLabel: "Auto",
    badgeText: "AI",
    swatch: "linear-gradient(135deg, #D5FF40 0%, #00D9FF 100%)",
    desc: "AI Master Editor picks the best active talking-head style for your video",
  },
  {
    id: "gallery",
    label: "Gallery B-Roll Editor",
    shortLabel: "Gallery",
    badgeText: "BR",
    swatch: "linear-gradient(135deg, #10B981 0%, #D5FF40 50%, #F59E0B 100%)",
    desc: "AI matches sampled gallery frames to spoken scenes, trimmed into B-roll",
    comingSoon: true,
  },
  {
    id: "clay3d",
    label: "Clay 3D Explainer",
    shortLabel: "Clay 3D",
    badgeText: "C3D",
    swatch: "linear-gradient(135deg, #FBE8D3 0%, #F4A261 50%, #E76F51 100%)",
    desc: "Handmade clay 3D characters, squash & stretch bounce, warm coral/amber palette",
    comingSoon: true,
  },
  {
    id: "cutout",
    label: "Cutout",
    shortLabel: "Cutout",
    badgeText: "CUT",
    swatch: "linear-gradient(135deg, #D5FF40 0%, #FFE600 50%, #00D9FF 100%)",
    desc: "Layered speaker cutout overlays behind animated scenes",
    comingSoon: true,
  },
];

export const TIMING_OPTIONS: {
  id: TimingType;
  label: string;
  words: string;
  count: number;
  desc: string;
}[] = [
  { id: "5s", label: "5s", words: "14 words", count: 2, desc: "Fast whipPan, 2 beats" },
  { id: "10s", label: "10s", words: "28 words", count: 4, desc: "Punchy, 4 beats" },
  { id: "15s", label: "15s", words: "42 words", count: 4, desc: "Detailed, 4 beats" },
  { id: "20s", label: "20s", words: "56 words", count: 5, desc: "Storytelling, 5 beats" },
  { id: "30s", label: "30s", words: "84 words", count: 6, desc: "Standard 30s, 6 beats" },
  { id: "45s", label: "45s", words: "120 words", count: 9, desc: "Extended 45s, 9 beats" },
  { id: "60s", label: "1m (60s)", words: "160 words", count: 12, desc: "Full 1 min reel, 12 beats" },
  { id: "75s", label: "1m 15s (75s)", words: "200 words", count: 15, desc: "Max 1m 15s reel, 15 beats" },
];

export interface VoiceLanguageItem {
  id: VoiceLang;
  label: string;
  nativeLabel?: string;
  flag: string;
  category: "international" | "indian";
}

export const VOICE_LANGUAGES: VoiceLanguageItem[] = [
  // Multilingual Voices
  { id: "GEMINI", label: "Voice", nativeLabel: "Multilingual", flag: "🎙️", category: "international" },

  // International Languages
  { id: "EN-US", label: "English (US)", flag: "🇺🇸", category: "international" },
  { id: "EN-UK", label: "English (UK)", flag: "🇬🇧", category: "international" },
  { id: "ES", label: "Spanish", nativeLabel: "Español", flag: "🇪🇸", category: "international" },
  { id: "FR", label: "French", nativeLabel: "Français", flag: "🇫🇷", category: "international" },
  { id: "DE", label: "German", nativeLabel: "Deutsch", flag: "🇩🇪", category: "international" },

  // Indian Local Languages
  { id: "EN-IN", label: "English (India)", flag: "🇮🇳", category: "indian" },
  { id: "TE", label: "Telugu", nativeLabel: "తెలుగు", flag: "🇮🇳", category: "indian" },
  { id: "HI", label: "Hindi", nativeLabel: "हिंदी", flag: "🇮🇳", category: "indian" },
  { id: "KN", label: "Kannada", nativeLabel: "ಕನ್ನಡ", flag: "🇮🇳", category: "indian" },
  { id: "TA", label: "Tamil", nativeLabel: "தமிழ்", flag: "🇮🇳", category: "indian" },
  { id: "ML", label: "Malayalam", nativeLabel: "മലയാളം", flag: "🇮🇳", category: "indian" },
];

export interface VoiceOptionItem {
  id: VoiceType;
  lang: VoiceLang;
  label: string;
  flag: string;
  characterName: string;
  persona: string;
  name: string;
}

export const VOICE_OPTIONS: VoiceOptionItem[] = [
  // ── Multilingual Voices ────────────────────────────────────────────────────
  { id: "GEMINI-PUCK", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Puck", persona: "Playful & Upbeat • Natural Multilingual", name: "Puck • Playful & Upbeat" },
  { id: "GEMINI-AOEDE", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Aoede", persona: "Breezy & Melodic • High Narrative Clarity", name: "Aoede • Breezy & Melodic" },
  { id: "GEMINI-KORE", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Kore", persona: "Firm & Professional • Clear Articulation", name: "Kore • Firm & Professional" },
  { id: "GEMINI-FENRIR", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Fenrir", persona: "Excitable & High-Energy • Dramatic Turn", name: "Fenrir • High Energy" },
  { id: "GEMINI-CHARON", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Charon", persona: "Informative & Steady • Clear Cadence", name: "Charon • Informative & Clear" },
  { id: "GEMINI-ZEPHYR", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Zephyr", persona: "Bright & Velvety • Cinematic Documentary", name: "Zephyr • Cinematic & Bright" },
  { id: "GEMINI-ORUS", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Orus", persona: "Firm & Authoritative • Resonant Tone", name: "Orus • Authoritative & Deep" },
  { id: "GEMINI-LEDA", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Leda", persona: "Youthful & Friendly • Relatable Creator", name: "Leda • Youthful & Friendly" },
  { id: "GEMINI-ACHERNAR", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Achernar", persona: "Soft & Gentle • Delicate Storytelling", name: "Achernar • Soft & Gentle" },
  { id: "GEMINI-ACHIRD", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Achird", persona: "Friendly & Natural • Lower Middle Pitch", name: "Achird • Friendly & Natural" },
  { id: "GEMINI-ALGENIB", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Algenib", persona: "Gravelly & Deep • Character Delivery", name: "Algenib • Gravelly & Deep" },
  { id: "GEMINI-ALGIEBA", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Algieba", persona: "Smooth & Warm • Rich Storytelling", name: "Algieba • Smooth & Warm" },
  { id: "GEMINI-ALNILAM", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Alnilam", persona: "Firm & Steady • Grounded Delivery", name: "Alnilam • Firm & Steady" },
  { id: "GEMINI-AUTONOE", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Autonoe", persona: "Bright & Clear • Crisp Articulation", name: "Autonoe • Bright & Clear" },
  { id: "GEMINI-CALLIRRHOE", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Callirrhoe", persona: "Easy-going & Conversational • Relatable", name: "Callirrhoe • Easy-going" },
  { id: "GEMINI-DESPINA", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Despina", persona: "Smooth & Intimate • Soft Pacing", name: "Despina • Smooth & Intimate" },
  { id: "GEMINI-ENCELADUS", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Enceladus", persona: "Breathy & Close • Near-Mic Proximity", name: "Enceladus • Breathy & Close" },
  { id: "GEMINI-ERINOME", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Erinome", persona: "Clear & Direct • Crisp Voice", name: "Erinome • Clear & Direct" },
  { id: "GEMINI-GACRUX", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Gacrux", persona: "Mature & Deep • Resonant Authority", name: "Gacrux • Mature & Deep" },
  { id: "GEMINI-IAPETUS", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Iapetus", persona: "Clear & Natural • Effortless Delivery", name: "Iapetus • Clear & Natural" },
  { id: "GEMINI-LAOMEDEIA", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Laomedeia", persona: "Upbeat & Friendly • Warm Enthusiasm", name: "Laomedeia • Upbeat & Friendly" },
  { id: "GEMINI-PULCHERRIMA", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Pulcherrima", persona: "Forward & Expressive • Dynamic Story", name: "Pulcherrima • Expressive" },
  { id: "GEMINI-RASALGETHI", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Rasalgethi", persona: "Informative & Steady • Calm Pacing", name: "Rasalgethi • Steady Narrator" },
  { id: "GEMINI-SADACHBIA", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Sadachbia", persona: "Lively & Low Pitch • Charismatic", name: "Sadachbia • Lively & Warm" },
  { id: "GEMINI-SADALTAGER", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Sadaltager", persona: "Knowledgeable & Measured • Documentary", name: "Sadaltager • Knowledgeable" },
  { id: "GEMINI-SCHEDAR", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Schedar", persona: "Even & Balanced • Neutral Tone", name: "Schedar • Balanced & Calm" },
  { id: "GEMINI-SULAFAT", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Sulafat", persona: "Warm & Middle Pitch • Inviting Voice", name: "Sulafat • Warm & Inviting" },
  { id: "GEMINI-UMBRIEL", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Umbriel", persona: "Easy-going & Casual • Lower Pitch", name: "Umbriel • Casual & Relaxed" },
  { id: "GEMINI-VINDEMIATRIX", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Vindemiatrix", persona: "Gentle & Poised • Elegant Storytelling", name: "Vindemiatrix • Poised & Gentle" },
  { id: "GEMINI-ZUBENELGENUBI", lang: "GEMINI", label: "VOICE", flag: "🎙️", characterName: "Zubenelgenubi", persona: "Casual & Lower Middle Pitch • Conversational", name: "Zubenelgenubi • Casual & Grounded" },

  // ── English (India) ────────────────────────────────────────────────────────
  { id: "EN-IN", lang: "EN-IN", label: "EN-IN", flag: "🇮🇳", characterName: "Prabhat", persona: "Urban Indian Creator • Natural & Direct", name: "Prabhat • Urban Indian Creator" },
  { id: "IN-SLANG", lang: "EN-IN", label: "IN-SLANG", flag: "🇮🇳", characterName: "Kore", persona: "Conversational & Relatable Indian Creator", name: "Kore • Casual & Relatable" },
  { id: "IN-NEERJA", lang: "EN-IN", label: "EN-IN", flag: "🇮🇳", characterName: "Neerja", persona: "Expressive & Articulate Storyteller", name: "Neerja • Expressive Narrator" },
  { id: "IN-KAVYA", lang: "EN-IN", label: "EN-IN", flag: "🇮🇳", characterName: "Kavya", persona: "Warm & Melodic Indian Creator", name: "Kavya • Warm & Melodic" },
  { id: "IN-ARJUN", lang: "EN-IN", label: "EN-IN", flag: "🇮🇳", characterName: "Arjun", persona: "Confident Tech & Business Narrator", name: "Arjun • Confident Tech Voice" },
  { id: "IN-VIHAAN-EN", lang: "EN-IN", label: "EN-IN", flag: "🇮🇳", characterName: "Vihaan", persona: "Resonant Indian English Storyteller", name: "Vihaan • Resonant Storyteller" },
  { id: "IN-MAYA", lang: "EN-IN", label: "EN-IN", flag: "🇮🇳", characterName: "Maya", persona: "Bright & Contemporary Creator Voice", name: "Maya • Bright & Engaging" },
  { id: "IN-ROHIT", lang: "EN-IN", label: "EN-IN", flag: "🇮🇳", characterName: "Rohit", persona: "Casual & Witty Urban Creator", name: "Rohit • Casual & Witty" },

  // ── Telugu (TE) ────────────────────────────────────────────────────────────
  { id: "TE-MOHAN", lang: "TE", label: "TE-IN", flag: "🇮🇳", characterName: "Mohan", persona: "Confident & Deep Telugu Storyteller", name: "Mohan • Confident & Deep" },
  { id: "TE-SHRUTI", lang: "TE", label: "TE-IN", flag: "🇮🇳", characterName: "Shruti", persona: "Warm & Melodic Telugu Voice", name: "Shruti • Warm & Melodic" },
  { id: "TE-CHAITANYA", lang: "TE", label: "TE-IN", flag: "🇮🇳", characterName: "Chaitanya", persona: "Energetic & Punchy Telugu Reel Creator", name: "Chaitanya • Energetic Creator" },
  { id: "TE-BHAVANA", lang: "TE", label: "TE-IN", flag: "🇮🇳", characterName: "Bhavana", persona: "Bright & Expressive Telugu Narrator", name: "Bhavana • Bright & Expressive" },
  { id: "TE-SURYA", lang: "TE", label: "TE-IN", flag: "🇮🇳", characterName: "Surya", persona: "Resonant & Dramatic Telugu Storyteller", name: "Surya • Dramatic Storyteller" },
  { id: "TE-ANANYA", lang: "TE", label: "TE-IN", flag: "🇮🇳", characterName: "Ananya", persona: "Gentle & Relatable Telugu Voice", name: "Ananya • Gentle & Relatable" },
  { id: "TE-KARTHIK", lang: "TE", label: "TE-IN", flag: "🇮🇳", characterName: "Karthik", persona: "Clear & Crisp Conversational Vlogger", name: "Karthik • Crisp Conversational" },
  { id: "TE-DEEPTHI", lang: "TE", label: "TE-IN", flag: "🇮🇳", characterName: "Deepthi", persona: "Velvety Cinematic Documentary Narrator", name: "Deepthi • Cinematic Documentary" },

  // ── Hindi (HI) ─────────────────────────────────────────────────────────────
  { id: "HI-VIHAAN", lang: "HI", label: "HI-IN", flag: "🇮🇳", characterName: "Vihaan", persona: "Warm Hindi Storyteller • Deep & Natural", name: "Vihaan • Warm Storyteller" },
  { id: "HI-ANANYA", lang: "HI", label: "HI-IN", flag: "🇮🇳", characterName: "Ananya", persona: "Expressive & Bright Narrator", name: "Ananya • Expressive & Bright" },
  { id: "IN-HINGLISH", lang: "HI", label: "HINGLISH", flag: "🇮🇳", characterName: "Kabir", persona: "High-Energy Desi Hinglish Creator", name: "Kabir • Hinglish Vibe" },
  { id: "HI-MADHUR", lang: "HI", label: "HI-IN", flag: "🇮🇳", characterName: "Madhur", persona: "Confident & Resonant Hindi Voice", name: "Madhur • Confident & Deep" },
  { id: "HI-SWARA", lang: "HI", label: "HI-IN", flag: "🇮🇳", characterName: "Swara", persona: "Gentle & Melodic Hindi Narrator", name: "Swara • Melodic & Gentle" },
  { id: "HI-ROSHAN", lang: "HI", label: "HI-IN", flag: "🇮🇳", characterName: "Roshan", persona: "Punchy & Enthusiastic Hindi Vlogger", name: "Roshan • Punchy Vlogger" },
  { id: "HI-PRIYA", lang: "HI", label: "HI-IN", flag: "🇮🇳", characterName: "Priya", persona: "Smooth & Cinematic Hindi Storyteller", name: "Priya • Smooth & Cinematic" },

  // ── Kannada (KN) ───────────────────────────────────────────────────────────
  { id: "KN-KIRAN", lang: "KN", label: "KN-IN", flag: "🇮🇳", characterName: "Kiran", persona: "Resonant Kannada Storyteller", name: "Kiran • Resonant Storyteller" },
  { id: "KN-DIVYA", lang: "KN", label: "KN-IN", flag: "🇮🇳", characterName: "Divya", persona: "Warm & Melodic Kannada Voice", name: "Divya • Warm & Melodic" },
  { id: "IN-SOUTH", lang: "KN", label: "IN-SOUTH", flag: "🇮🇳", characterName: "Gagan", persona: "Bengaluru South Storyteller", name: "Gagan • Grounded Narrative" },
  { id: "KN-CHETAN", lang: "KN", label: "KN-IN", flag: "🇮🇳", characterName: "Chetan", persona: "Vibrant & High-Energy Kannada Creator", name: "Chetan • Vibrant & High-Energy" },
  { id: "KN-SAHANA", lang: "KN", label: "KN-IN", flag: "🇮🇳", characterName: "Sahana", persona: "Gentle & Expressive Kannada Narrator", name: "Sahana • Gentle & Expressive" },
  { id: "KN-RAKESH", lang: "KN", label: "KN-IN", flag: "🇮🇳", characterName: "Rakesh", persona: "Crisp & Clear Conversational Kannada", name: "Rakesh • Crisp Conversational" },

  // ── Tamil (TA) ─────────────────────────────────────────────────────────────
  { id: "TA-VALLUVAR", lang: "TA", label: "TA-IN", flag: "🇮🇳", characterName: "Valluvar", persona: "Grounded & Articulate Tamil Voice", name: "Valluvar • Grounded Storyteller" },
  { id: "TA-PALLAVI", lang: "TA", label: "TA-IN", flag: "🇮🇳", characterName: "Pallavi", persona: "Bright & Expressive Tamil Narrator", name: "Pallavi • Bright & Expressive" },
  { id: "TA-KARTHIK", lang: "TA", label: "TA-IN", flag: "🇮🇳", characterName: "Karthik", persona: "Confident & Deep Tamil Narrator", name: "Karthik • Deep & Confident" },
  { id: "TA-MEERA", lang: "TA", label: "TA-IN", flag: "🇮🇳", characterName: "Meera", persona: "Gentle & Melodic Tamil Conversational", name: "Meera • Melodic & Warm" },
  { id: "TA-SURYA", lang: "TA", label: "TA-IN", flag: "🇮🇳", characterName: "Surya", persona: "Dynamic & Punchy Tamil Creator", name: "Surya • Dynamic & Punchy" },
  { id: "TA-ANITHA", lang: "TA", label: "TA-IN", flag: "🇮🇳", characterName: "Anitha", persona: "Velvety Cinematic Tamil Documentary", name: "Anitha • Cinematic Narrator" },

  // ── Malayalam (ML) ─────────────────────────────────────────────────────────
  { id: "ML-MIDHUN", lang: "ML", label: "ML-IN", flag: "🇮🇳", characterName: "Midhun", persona: "Natural Malayalam Storyteller", name: "Midhun • Natural Storyteller" },
  { id: "ML-SOBHANA", lang: "ML", label: "ML-IN", flag: "🇮🇳", characterName: "Sobhana", persona: "Gentle & Expressive Malayalam Voice", name: "Sobhana • Gentle & Melodic" },
  { id: "ML-RAHUL", lang: "ML", label: "ML-IN", flag: "🇮🇳", characterName: "Rahul", persona: "Confident & Resonant Malayalam Voice", name: "Rahul • Confident & Resonant" },
  { id: "ML-ANJALI", lang: "ML", label: "ML-IN", flag: "🇮🇳", characterName: "Anjali", persona: "Warm & Expressive Storyteller", name: "Anjali • Warm & Expressive" },
  { id: "ML-ARUN", lang: "ML", label: "ML-IN", flag: "🇮🇳", characterName: "Arun", persona: "Punchy & Upbeat Malayalam Creator", name: "Arun • Punchy Creator" },

  // ── English (US) ───────────────────────────────────────────────────────────
  { id: "EN-US", lang: "EN-US", label: "EN-US", flag: "🇺🇸", characterName: "Christopher", persona: "Dynamic Creator • Punchy & Confident", name: "Christopher • Dynamic Creator" },
  { id: "GLOBAL-STUDIO", lang: "EN-US", label: "STUDIO", flag: "🎙️", characterName: "Aria", persona: "Documentary Narrator • Smooth & Cinematic", name: "Aria • Smooth & Cinematic" },
  { id: "US-SLANG", lang: "EN-US", label: "US-SLANG", flag: "🇺🇸", characterName: "Tyler", persona: "Conversational & Upbeat Creator", name: "Tyler • Casual Creator" },
  { id: "US-JENNY", lang: "EN-US", label: "EN-US", flag: "🇺🇸", characterName: "Jenny", persona: "Warm & Welcoming Narrator", name: "Jenny • Warm & Welcoming" },
  { id: "US-GUY", lang: "EN-US", label: "EN-US", flag: "🇺🇸", characterName: "Guy", persona: "High-Energy & Hype Reel Narrator", name: "Guy • High Energy Hype" },
  { id: "US-ERIC", lang: "EN-US", label: "EN-US", flag: "🇺🇸", characterName: "Eric", persona: "Authoritative & Deep Broadcast Tone", name: "Eric • Deep & Authoritative" },
  { id: "US-LEDA", lang: "EN-US", label: "EN-US", flag: "🇺🇸", characterName: "Leda", persona: "Youthful & Vibrant American Creator", name: "Leda • Youthful & Vibrant" },
  { id: "US-DESPINA", lang: "EN-US", label: "EN-US", flag: "🇺🇸", characterName: "Despina", persona: "Smooth & Intimate American Storyteller", name: "Despina • Smooth & Intimate" },
  { id: "US-ALGIEBA", lang: "EN-US", label: "EN-US", flag: "🇺🇸", characterName: "Algieba", persona: "Rich & Resonant American Narrator", name: "Algieba • Rich & Resonant" },
  { id: "US-CALLIRRHOE", lang: "EN-US", label: "EN-US", flag: "🇺🇸", characterName: "Callirrhoe", persona: "Relatable & Easy-going Conversational", name: "Callirrhoe • Relatable & Casual" },

  // ── English (UK) ───────────────────────────────────────────────────────────
  { id: "UK-SLANG", lang: "EN-UK", label: "UK-EN", flag: "🇬🇧", characterName: "Oliver", persona: "London Storyteller • Crisp & Articulate", name: "Oliver • London Storyteller" },
  { id: "UK-FEMALE", lang: "EN-UK", label: "UK-EN", flag: "🇬🇧", characterName: "Emma", persona: "Warm & Elegant Narrator", name: "Emma • Elegant & Warm" },
  { id: "UK-ARTHUR", lang: "EN-UK", label: "UK-EN", flag: "🇬🇧", characterName: "Arthur", persona: "Classic BBC Documentary Narrator", name: "Arthur • Classic BBC Style" },
  { id: "UK-LIBBY", lang: "EN-UK", label: "UK-EN", flag: "🇬🇧", characterName: "Libby", persona: "Crisp & Direct Contemporary British", name: "Libby • Crisp & Direct" },
  { id: "UK-GEORGE", lang: "EN-UK", label: "UK-EN", flag: "🇬🇧", characterName: "George", persona: "Witty & Engaging British Creator", name: "George • Witty & Engaging" },
  { id: "UK-BEATRICE", lang: "EN-UK", label: "UK-EN", flag: "🇬🇧", characterName: "Beatrice", persona: "Velvety & Scholarly Storyteller", name: "Beatrice • Velvety Scholarly" },

  // ── Spanish ────────────────────────────────────────────────────────────────
  { id: "ES-MATEO", lang: "ES", label: "ES-ES", flag: "🇪🇸", characterName: "Mateo", persona: "Expressive & Warm Storyteller", name: "Mateo • Warm Storyteller" },
  { id: "ES-SOFIA", lang: "ES", label: "ES-ES", flag: "🇪🇸", characterName: "Sofia", persona: "Clear & Melodic Narrator", name: "Sofia • Clear & Melodic" },
  { id: "ES-ALVARO", lang: "ES", label: "ES-ES", flag: "🇪🇸", characterName: "Alvaro", persona: "Confident & Punchy Spanish Creator", name: "Alvaro • Punchy Creator" },
  { id: "ES-ELVIRA", lang: "ES", label: "ES-ES", flag: "🇪🇸", characterName: "Elvira", persona: "Smooth & Cinematic Spanish Voice", name: "Elvira • Smooth & Cinematic" },

  // ── French ─────────────────────────────────────────────────────────────────
  { id: "FR-HENRI", lang: "FR", label: "FR-FR", flag: "🇫🇷", characterName: "Henri", persona: "Sophisticated & Resonant Voice", name: "Henri • Sophisticated & Rich" },
  { id: "FR-DENISE", lang: "FR", label: "FR-FR", flag: "🇫🇷", characterName: "Denise", persona: "Elegant & Poised Storyteller", name: "Denise • Elegant & Poised" },
  { id: "FR-ALAIN", lang: "FR", label: "FR-FR", flag: "🇫🇷", characterName: "Alain", persona: "Resonant & Confident French Narrator", name: "Alain • Confident Narrator" },
  { id: "FR-BRIGITTE", lang: "FR", label: "FR-FR", flag: "🇫🇷", characterName: "Brigitte", persona: "Warm & Melodic French Storyteller", name: "Brigitte • Warm & Melodic" },

  // ── German ─────────────────────────────────────────────────────────────────
  { id: "DE-CONRAD", lang: "DE", label: "DE-DE", flag: "🇩🇪", characterName: "Conrad", persona: "Confident & Deep Narrator", name: "Conrad • Confident & Deep" },
  { id: "DE-KATJA", lang: "DE", label: "DE-DE", flag: "🇩🇪", characterName: "Katja", persona: "Natural & Precise Storyteller", name: "Katja • Natural & Precise" },
  { id: "DE-KILLIAN", lang: "DE", label: "DE-DE", flag: "🇩🇪", characterName: "Killian", persona: "Dynamic & Engaging German Creator", name: "Killian • Dynamic & Engaging" },
  { id: "DE-BERNA", lang: "DE", label: "DE-DE", flag: "🇩🇪", characterName: "Berna", persona: "Warm & Melodic German Narrator", name: "Berna • Melodic Narrator" },
];

export function voiceLangOf(v: VoiceType): VoiceLang {
  const found = VOICE_OPTIONS.find((o) => o.id === v);
  if (found) return found.lang;
  if (typeof v === "string" && (v.startsWith("GEMINI-") || v.startsWith("gemini-"))) return "GEMINI";
  if (typeof v === "string" && v.startsWith("TE-")) return "TE";
  if (typeof v === "string" && v.startsWith("TA-")) return "TA";
  if (typeof v === "string" && v.startsWith("KN-")) return "KN";
  if (typeof v === "string" && v.startsWith("HI-")) return "HI";
  if (typeof v === "string" && v.startsWith("ML-")) return "ML";
  if (typeof v === "string" && v.startsWith("UK-")) return "EN-UK";
  if (typeof v === "string" && v.startsWith("US-")) return "EN-US";
  if (typeof v === "string" && v.startsWith("ES-")) return "ES";
  if (typeof v === "string" && v.startsWith("FR-")) return "FR";
  if (typeof v === "string" && v.startsWith("DE-")) return "DE";
  if (typeof v === "string" && (v.startsWith("IN-") || v === "EN-IN")) return "EN-IN";
  return "EN-IN";
}

export function voiceNameOf(v: VoiceType): string {
  return VOICE_OPTIONS.find((o) => o.id === v)?.name || v;
}

export const PROMPT_SUGGESTIONS = [
  "how to ride a bicycle in anime style",
  "Now Edit Reels with AI",
  "Why paper cards convert better",
  "Explain quantum computing in 5s",
];

export function generateBeats(topic: string, timing: TimingType): Beat[] {
  const cleanTopic = topic.trim().replace(/[.!?]+$/, "");
  const durationNum = parseInt(timing.replace("s", ""), 10) || 10;
  const count =
    durationNum <= 7
      ? 2
      : durationNum <= 10
      ? 4
      : durationNum <= 15
      ? 6
      : durationNum <= 30
      ? 8
      : durationNum <= 45
      ? 10
      : durationNum <= 60
      ? 12
      : 15;

  const beatTemplates = [
    { label: "Hook", tone: "tension" },
    { label: "Transform", tone: "shift" },
    { label: "Mechanism", tone: "proof" },
    { label: "Magic", tone: "wonder" },
    { label: "Benefit", tone: "uplift" },
    { label: "Payoff", tone: "action" },
    { label: "Detail", tone: "clarity" },
    { label: "Outro", tone: "impact" },
  ];

  return Array.from({ length: count }, (_, i) => {
    const tmpl = beatTemplates[i % beatTemplates.length];
    const durPerBeat = (durationNum / count).toFixed(1);
    return {
      id: i + 1,
      label: tmpl.label,
      tone: tmpl.tone,
      duration: `${durPerBeat}s`,
      durNum: parseFloat(durPerBeat),
      start: (i * durationNum) / count,
      end: ((i + 1) * durationNum) / count,
      script:
        i === 0
          ? `Stop doing ${cleanTopic || "this"} the hard way.`
          : i === 1
          ? `Here is the shift that changes everything.`
          : i === count - 1
          ? `Now try it yourself.`
          : `Observe how this unlocks immediate clarity.`,
      visualDesc: `Tactile scene ${i + 1} for ${cleanTopic || "story"}`,
      motion: i === 0 ? "scaleSpringPop" : "smoothPan",
      camera: "front",
      lighting: "studioSoft",
      transition: "cut",
    };
  });
}

