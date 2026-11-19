import React from "react";
import {
  Tv,
  Clapperboard,
  Flame,
  Layers,
  Presentation,
  Sparkles,
} from "lucide-react";
import type {
  ProjectFormatType,
  AspectRatioType,
} from "@zeroedits/lib/studio-projects";

export interface FormatCardOption {
  id: ProjectFormatType;
  title: string;
  badge: string;
  description: string;
  icon: React.ReactNode;
  accent: string;
  defaultTemplate: string;
  defaultTone: string;
}

export const FORMAT_OPTIONS: FormatCardOption[] = [
  {
    id: "series",
    title: "Episodic Series",
    badge: "TONE & VOICE LOCKED",
    description:
      "Multi-part series with locked identity. Retains the exact same tone, voiceover, and animation styling across all episodes.",
    icon: <Tv size={20} className="text-[#D5FF40]" />,
    accent: "#D5FF40",
    defaultTemplate: "cutout",
    defaultTone: "punchy",
  },
  {
    id: "documentary",
    title: "Documentary & Deep Dive",
    badge: "CINEMATIC NARRATIVE",
    description:
      "Story-driven journalism and deep dives with cinematic pacing, archival cutaways, and thought-provoking insights.",
    icon: <Clapperboard size={20} className="text-[#3B82F6]" />,
    accent: "#3B82F6",
    defaultTemplate: "paperCut",
    defaultTone: "cinematic",
  },
  {
    id: "explainer",
    title: "Explainer & Talking-Head",
    badge: "HIGH RETENTION",
    description:
      "Punchy hook, kinetic typography, dynamic pop-ups, and speaker cutout for viral retention reels.",
    icon: <Flame size={20} className="text-[#F59E0B]" />,
    accent: "#F59E0B",
    defaultTemplate: "cutout",
    defaultTone: "punchy",
  },
  {
    id: "procedural",
    title: "Procedural & Tactile World",
    badge: "TACTILE 3D / PAPER",
    description:
      "Tactile paper cut scenery or Clay 3D stop-motion worlds driven by generative math and audio tracks.",
    icon: <Layers size={20} className="text-[#10B981]" />,
    accent: "#10B981",
    defaultTemplate: "procedural",
    defaultTone: "calm",
  },
  {
    id: "brand",
    title: "Brand & Product Showcase",
    badge: "HIGH CONVERTING",
    description:
      "Polished launch videos, software feature demos, and founder stories with sleek Swiss typography.",
    icon: <Presentation size={20} className="text-[#8B5CF6]" />,
    accent: "#8B5CF6",
    defaultTemplate: "minimal",
    defaultTone: "hormozi",
  },
  {
    id: "personalized",
    title: "Personalized Template Recipe",
    badge: "REUSABLE SIGNATURE",
    description:
      "Save your personal animation recipe, signature colors, font, and pace as a locked reusable template.",
    icon: <Sparkles size={20} className="text-[#EC4899]" />,
    accent: "#EC4899",
    defaultTemplate: "cutout",
    defaultTone: "punchy",
  },
];

export const ASPECT_RATIOS: Array<{
  id: AspectRatioType;
  label: string;
  sublabel: string;
  isAvailable: boolean;
}> = [
  { id: "9:16", label: "9:16 Vertical", sublabel: "Reels / TikTok / Shorts", isAvailable: true },
  { id: "1:1", label: "1:1 Square", sublabel: "Feed & LinkedIn", isAvailable: true },
  { id: "16:9", label: "16:9 Widescreen", sublabel: "YouTube / Docs", isAvailable: false },
  { id: "4:5", label: "4:5 Portrait", sublabel: "Instagram Feed", isAvailable: false },
];

export const TEMPLATES: Array<{
  id: string;
  name: string;
  category: string;
  isAvailable: boolean;
}> = [
  { id: "cutout", name: "ZAI Cutout (Talking Head + Cutouts)", category: "High Energy", isAvailable: true },
  { id: "motion3d", name: "3D Motion (Product, Poster, Medical, SaaS, Edu)", category: "3D Adaptive", isAvailable: true },
  { id: "stickman", name: "Stickman DEMIC (Minimalist Contrast)", category: "Narrative", isAvailable: true },
  { id: "paperCut", name: "Paper Cut (Tactile Handmade Scenery)", category: "Narrative", isAvailable: true },
  { id: "clay3d", name: "Clay 3D (Plasticine Stop-Motion)", category: "Artistic", isAvailable: true },
  { id: "procedural", name: "Procedural (Math & Generative Tracks)", category: "Dynamic", isAvailable: true },
  { id: "blackNeon", name: "Black Neon (Cyberpunk Glitch)", category: "Bold", isAvailable: true },
  { id: "minimal", name: "Minimalist Bold (Clean Typography)", category: "Editorial", isAvailable: true },
  { id: "anime", name: "Anime Cel-Shading (Impact Frames)", category: "Anime", isAvailable: false },
  { id: "unreal3d", name: "Unreal Photoreal 3D Cinematic", category: "Hyper-Real", isAvailable: false },
];

export const TONES: Array<{ id: string; label: string; desc: string }> = [
  { id: "punchy", label: "💥 Energetic & Punchy", desc: "Fast-paced, bold hook, snappy retention rhythm" },
  { id: "calm", label: "🧘 Calm & Thoughtful", desc: "Reflective, philosophical, atmospheric cadence" },
  { id: "cinematic", label: "🌟 Inspiring & Cinematic", desc: "Hero's journey, sweeping storytelling, inspiring" },
  { id: "hormozi", label: "🦁 Hormozi Raw & Direct", desc: "No fluff, high authority, high actionable value" },
  { id: "humorous", label: "😄 Witty & Humorous", desc: "Playful irony, relatable humor, light comedic timing" },
  { id: "dramatic", label: "🎭 Dramatic & Suspenseful", desc: "Curiosity hooks, tension build-up, mystery payoff" },
];

export const VOICES: Array<{ id: string; name: string; lang: string; isAvailable: boolean }> = [
  // Telugu
  { id: "TE-MOHAN", name: "Mohan (Telugu)", lang: "Telugu (Confident)", isAvailable: true },
  { id: "TE-SHRUTI", name: "Shruti (Telugu)", lang: "Telugu (Melodic)", isAvailable: true },
  { id: "TE-CHAITANYA", name: "Chaitanya (Telugu)", lang: "Telugu (Punchy Creator)", isAvailable: true },
  { id: "TE-BHAVANA", name: "Bhavana (Telugu)", lang: "Telugu (Expressive)", isAvailable: true },
  { id: "TE-SURYA", name: "Surya (Telugu)", lang: "Telugu (Dramatic Story)", isAvailable: true },
  { id: "TE-ANANYA", name: "Ananya (Telugu)", lang: "Telugu (Gentle & Friendly)", isAvailable: true },
  { id: "TE-KARTHIK", name: "Karthik (Telugu)", lang: "Telugu (Conversational)", isAvailable: true },
  { id: "TE-DEEPTHI", name: "Deepthi (Telugu)", lang: "Telugu (Cinematic)", isAvailable: true },

  // English (India)
  { id: "EN-IN", name: "Prabhat (India)", lang: "English (India Urban)", isAvailable: true },
  { id: "IN-SLANG", name: "Kore (India)", lang: "English (India Creator)", isAvailable: true },
  { id: "IN-NEERJA", name: "Neerja (India)", lang: "English (India Expressive)", isAvailable: true },
  { id: "IN-KAVYA", name: "Kavya (India)", lang: "English (India Melodic)", isAvailable: true },
  { id: "IN-ARJUN", name: "Arjun (India)", lang: "English (India Tech)", isAvailable: true },
  { id: "IN-VIHAAN-EN", name: "Vihaan (India EN)", lang: "English (India Story)", isAvailable: true },
  { id: "IN-MAYA", name: "Maya (India)", lang: "English (India Modern)", isAvailable: true },
  { id: "IN-ROHIT", name: "Rohit (India)", lang: "English (India Casual)", isAvailable: true },

  // Hindi & Hinglish
  { id: "HI-VIHAAN", name: "Vihaan (Hindi)", lang: "Hindi (Warm Story)", isAvailable: true },
  { id: "HI-ANANYA", name: "Ananya (Hindi)", lang: "Hindi (Expressive)", isAvailable: true },
  { id: "IN-HINGLISH", name: "Kabir (Hinglish)", lang: "Hinglish (High Energy)", isAvailable: true },
  { id: "HI-MADHUR", name: "Madhur (Hindi)", lang: "Hindi (Confident)", isAvailable: true },
  { id: "HI-SWARA", name: "Swara (Hindi)", lang: "Hindi (Melodic)", isAvailable: true },
  { id: "HI-ROSHAN", name: "Roshan (Hindi)", lang: "Hindi (Punchy Vlogger)", isAvailable: true },
  { id: "HI-PRIYA", name: "Priya (Hindi)", lang: "Hindi (Cinematic)", isAvailable: true },

  // Kannada
  { id: "KN-KIRAN", name: "Kiran (Kannada)", lang: "Kannada (Resonant)", isAvailable: true },
  { id: "KN-DIVYA", name: "Divya (Kannada)", lang: "Kannada (Melodic)", isAvailable: true },
  { id: "IN-SOUTH", name: "Gagan (Kannada)", lang: "Kannada (South Story)", isAvailable: true },
  { id: "KN-CHETAN", name: "Chetan (Kannada)", lang: "Kannada (High Energy)", isAvailable: true },
  { id: "KN-SAHANA", name: "Sahana (Kannada)", lang: "Kannada (Gentle)", isAvailable: true },
  { id: "KN-RAKESH", name: "Rakesh (Kannada)", lang: "Kannada (Conversational)", isAvailable: true },

  // Tamil
  { id: "TA-VALLUVAR", name: "Valluvar (Tamil)", lang: "Tamil (Grounded)", isAvailable: true },
  { id: "TA-PALLAVI", name: "Pallavi (Tamil)", lang: "Tamil (Expressive)", isAvailable: true },
  { id: "TA-KARTHIK", name: "Karthik (Tamil)", lang: "Tamil (Confident)", isAvailable: true },
  { id: "TA-MEERA", name: "Meera (Tamil)", lang: "Tamil (Gentle)", isAvailable: true },
  { id: "TA-SURYA", name: "Surya (Tamil)", lang: "Tamil (Dynamic)", isAvailable: true },
  { id: "TA-ANITHA", name: "Anitha (Tamil)", lang: "Tamil (Documentary)", isAvailable: true },

  // Malayalam
  { id: "ML-MIDHUN", name: "Midhun (Malayalam)", lang: "Malayalam (Natural)", isAvailable: true },
  { id: "ML-SOBHANA", name: "Sobhana (Malayalam)", lang: "Malayalam (Gentle)", isAvailable: true },
  { id: "ML-RAHUL", name: "Rahul (Malayalam)", lang: "Malayalam (Confident)", isAvailable: true },
  { id: "ML-ANJALI", name: "Anjali (Malayalam)", lang: "Malayalam (Storyteller)", isAvailable: true },
  { id: "ML-ARUN", name: "Arun (Malayalam)", lang: "Malayalam (Punchy)", isAvailable: true },

  // English (US)
  { id: "EN-US", name: "Christopher (US)", lang: "English (US Dynamic)", isAvailable: true },
  { id: "GLOBAL-STUDIO", name: "Aria (US Studio)", lang: "English (US Cinematic)", isAvailable: true },
  { id: "US-SLANG", name: "Tyler (US Casual)", lang: "English (US Upbeat)", isAvailable: true },
  { id: "US-JENNY", name: "Jenny (US)", lang: "English (US Warm)", isAvailable: true },
  { id: "US-GUY", name: "Guy (US Hype)", lang: "English (US High Energy)", isAvailable: true },
  { id: "US-ERIC", name: "Eric (US)", lang: "English (US Deep Authority)", isAvailable: true },
  { id: "US-LEDA", name: "Leda (US)", lang: "English (US Vibrant)", isAvailable: true },
  { id: "US-DESPINA", name: "Despina (US)", lang: "English (US Intimate)", isAvailable: true },
  { id: "US-ALGIEBA", name: "Algieba (US)", lang: "English (US Resonant)", isAvailable: true },
  { id: "US-CALLIRRHOE", name: "Callirrhoe (US)", lang: "English (US Relatable)", isAvailable: true },

  // English (UK)
  { id: "UK-SLANG", name: "Oliver (UK)", lang: "English (UK London)", isAvailable: true },
  { id: "UK-FEMALE", name: "Emma (UK)", lang: "English (UK Elegant)", isAvailable: true },
  { id: "UK-ARTHUR", name: "Arthur (UK)", lang: "English (UK BBC Style)", isAvailable: true },
  { id: "UK-LIBBY", name: "Libby (UK)", lang: "English (UK Crisp)", isAvailable: true },
  { id: "UK-GEORGE", name: "George (UK)", lang: "English (UK Witty)", isAvailable: true },
  { id: "UK-BEATRICE", name: "Beatrice (UK)", lang: "English (UK Scholarly)", isAvailable: true },

  // Spanish, French, German
  { id: "ES-MATEO", name: "Mateo (Spanish)", lang: "Spanish (Warm)", isAvailable: true },
  { id: "ES-SOFIA", name: "Sofia (Spanish)", lang: "Spanish (Melodic)", isAvailable: true },
  { id: "FR-HENRI", name: "Henri (French)", lang: "French (Sophisticated)", isAvailable: true },
  { id: "FR-DENISE", name: "Denise (French)", lang: "French (Elegant)", isAvailable: true },
  { id: "DE-CONRAD", name: "Conrad (German)", lang: "German (Confident)", isAvailable: true },
  { id: "DE-KATJA", name: "Katja (German)", lang: "German (Precise)", isAvailable: true },

  // Multilingual Voices
  { id: "GEMINI-PUCK", name: "Puck", lang: "🎙️ Voice (Playful)", isAvailable: true },
  { id: "GEMINI-AOEDE", name: "Aoede", lang: "🎙️ Voice (Breezy)", isAvailable: true },
  { id: "GEMINI-KORE", name: "Kore", lang: "🎙️ Voice (Firm Pro)", isAvailable: true },
  { id: "GEMINI-FENRIR", name: "Fenrir", lang: "🎙️ Voice (High Energy)", isAvailable: true },
  { id: "GEMINI-ZEPHYR", name: "Zephyr", lang: "🎙️ Voice (Cinematic)", isAvailable: true },
  { id: "GEMINI-CHARON", name: "Charon", lang: "🎙️ Voice (Informative)", isAvailable: true },
  { id: "GEMINI-ORUS", name: "Orus", lang: "🎙️ Voice (Authoritative)", isAvailable: true },
  { id: "GEMINI-LEDA", name: "Leda", lang: "🎙️ Voice (Youthful)", isAvailable: true },

  // Future Personal Clone
  { id: "AI-TWIN", name: "Personal AI Voice Clone", lang: "Trained on your mic", isAvailable: false },
];

