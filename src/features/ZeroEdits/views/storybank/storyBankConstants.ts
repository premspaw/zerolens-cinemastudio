"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUpRight,
  ChevronRight,
  Clock3,
  Eye,
  Flame,
  Hash,
  Layers,
  Lightbulb,
  Menu,
  Mic,
  MicOff,
  Music2,
  Play,
  Pause,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Video,
  Wand2,
  X,
  QrCode,
  Smartphone,
  RotateCcw,
  ExternalLink,
  Camera,
  Square,
  Check,
  Edit3,
  Copy,
  Lock,
  Unlock,
  Send,
  MessageSquare,
  Bot,
  FileText,
  ListOrdered,
} from "lucide-react";
import {
  useZeeBrain,
  CATEGORY_META,
  type LifeCategory,
  type MemoryBankItem,
} from "@zeroedits/lib/zee-brain";
import {
  CreatorLaptopDoodle,
  PencilAscendingStepsDoodle,
  HighFiveCelebrationDoodle,
  DoodleFlourishCurl,
} from "@zeroedits/components/ScriptAngleCardDoodles";

export interface ScriptBeatCard {
  id: number;
  label: string;
  range: string;
  text: string;
  visual: string;
  motion: string;
  voice: string;
  coaching: string;
  durationSec: number;
  bRollLabel?: string;
  matchedPhotoUrl?: string;
  memoryTag?: string;
  bRollWindow?: string;
  isLoopBack?: boolean;
}

export interface CompactMemoryLog {
  id: string;
  title: string;
  time: string;
  emotion: string;
  color: string;
  note: string;
  category: LifeCategory;
  story: string;
  suggestionTitle: string;
  suggestionSub: string;
  beats: ScriptBeatCard[];
}

export interface StoryBankViewProps {
  onSwitchToStudio?: (fullScriptText?: string, title?: string) => void;
  onCompleteRecordingToStudio?: (
    videoFile: File,
    fullScriptText: string,
    title: string,
    duration?: number
  ) => void;
  hideHeader?: boolean;
  initialTopicFromYou?: string;
}

export const DEFAULT_BEATS: ScriptBeatCard[] = [
  {
    id: 1,
    label: "HOOK",
    range: "0–2s",
    text: "Still editing reels manually for 3 hours?",
    visual:
      "Close-up of Prem staring at timeline, cursor lagging — jump cut to 3x speed scrub. Paper ripped corner shows clock.",
    motion: "whip-pan + scale pop",
    voice: "annoyed, fast — your real voice",
    coaching:
      "use your own voice here, faster pace — like you're venting to a friend. Add that sigh before 'manually'.",
    durationSec: 3,
    bRollLabel: "B-ROLL + PAPER CUT",
  },
  {
    id: 2,
    label: "TRANSFORM",
    range: "2–5s",
    text: "I was same, then I found this workflow that cuts it to 11 minutes.",
    visual:
      "Torn paper reveal: before/after timeline — messy → clean with AI blocks. Your hands tap 'Generate'.",
    motion: "paper slide left, ink bleed",
    voice: "calm, confiding",
    coaching:
      "Lower your shoulders, look slightly off-cam. This is the 'let me show you' moment your audience trusts.",
    durationSec: 4,
    bRollLabel: "B-ROLL + PAPER CUT",
  },
  {
    id: 3,
    label: "MAGIC",
    range: "5–8s",
    text: "Watch — prompt in, 10 sec transformation. Count with me: 3, 2, 1...",
    visual:
      "Split screen counting numbers torn out, AI avatar renders, UGC captions auto-popping like stickers.",
    motion: "countdown zoom, sticker burst",
    voice: "playful, counting",
    coaching:
      "Point at screen on each count. Your gym memory energy works here — driven but light.",
    durationSec: 4,
    bRollLabel: "B-ROLL + PAPER CUT",
  },
  {
    id: 4,
    label: "PAYOFF",
    range: "8–10s",
    text: "Comment AI and I'll send the exact prompt + template. No gatekeeping.",
    visual:
      "You leaning forward, paper CTA 'COMMENT AI' taped on desk. B-roll: DMs flooding screenshot (blurred).",
    motion: "dolly-in + CTA wiggle",
    voice: "warm, direct CTA",
    coaching:
      "Smile on 'no gatekeeping' — that's your 2am call vulnerability tone. It converts.",
    durationSec: 3,
    bRollLabel: "B-ROLL + PAPER CUT",
  },
];

export const CURATED_MEMORY_LOGS: CompactMemoryLog[] = [
  {
    id: "curated-pitch",
    title: "Client pitch anxiety",
    time: "2:04",
    emotion: "tense",
    color: "#FFB5A7",
    note: "84% engagement",
    category: "work",
    story:
      "Client asked for 5 revisions at 11pm while I was still editing manually — until we automated the entire AI UGC pipeline.",
    suggestionTitle: "Make reel: POV: client asks for 5 revisions at 11pm",
    suggestionSub:
      "Use your 2:04am voice log, add paper-cut counting of revisions.",
    beats: DEFAULT_BEATS,
  },
  {
    id: "curated-chai",
    title: "Morning chai thought",
    time: "2:12",
    emotion: "calm",
    color: "#F5D6A8",
    note: "idea on hook",
    category: "personal",
    story:
      "Every morning starts with chai and three raw lines in a physical notebook before touching a single screen.",
    suggestionTitle:
      "Make reel: POV: 45 mins of analog notebook before touching AI",
    suggestionSub:
      "Pair your 2:12 morning chai voice log with warm paper-cut B-roll.",
    beats: [
      {
        id: 1,
        label: "HOOK",
        range: "0–3s",
        text: "Why do my best AI product ideas always happen over morning chai with zero screens?",
        visual:
          "Steam rising from chai cup next to a physical notebook — torn paper clock badge shows 6:45 AM.",
        motion: "soft push-in + paper tear",
        voice: "calm, unhurried morning voice",
        coaching:
          "hold the cup naturally, speak softly for the first two words so viewers lean in.",
        durationSec: 3,
        bRollLabel: "MORNING B-ROLL + PAPER CUT",
      },
      {
        id: 2,
        label: "TRANSFORM",
        range: "3–6s",
        text: "For months I started my day inside Slack and notifications — and my creative output felt like autopilot.",
        visual:
          "Torn paper split: chaotic notification wall vs clean ink lines in your notebook.",
        motion: "paper slide left, ink bleed",
        voice: "honest, confiding",
        coaching:
          "slight head shake on 'autopilot' — let your founder honesty come through.",
        durationSec: 3,
        bRollLabel: "NOTEBOOK + PAPER CUT",
      },
      {
        id: 3,
        label: "MAGIC",
        range: "6–9s",
        text: "Now I write 3 raw lines by hand, feed that voice note to Zee, and my entire reel script is ready in 60 seconds.",
        visual:
          "Handwritten note morphs into your AI studio timeline with kinetic captions popping.",
        motion: "snap zoom + sticker burst",
        voice: "energized, clear",
        coaching:
          "tap the notebook then point to the screen — bridges analog soul with AI speed.",
        durationSec: 3,
        bRollLabel: "AI STUDIO + PAPER CUT",
      },
      {
        id: 4,
        label: "PAYOFF",
        range: "9–12s",
        text: "Protect your first 45 minutes. Comment CHAI and I'll share my morning founder workflow.",
        visual:
          "Warm smile at desk, taped paper card 'PROTECT YOUR MORNING' in foreground.",
        motion: "dolly-in + CTA wiggle",
        voice: "warm, friend-to-friend CTA",
        coaching:
          "pause half a beat before 'Comment CHAI' and keep warm eye contact.",
        durationSec: 3,
        bRollLabel: "CTA + PAPER CUT",
      },
    ],
  },
  {
    id: "curated-2am",
    title: "Love - 2am call",
    time: "2:31",
    emotion: "vulnerable",
    color: "#C1B6FF",
    note: "storytelling gold",
    category: "relationships",
    story:
      "A 2am unfiltered conversation reminded me that people don't connect with perfection — they connect with what's real.",
    suggestionTitle:
      "Make reel: What a 2AM call taught me about building real things",
    suggestionSub:
      "Use your 2:31 vulnerable voice log + low-light studio B-roll.",
    beats: [
      {
        id: 1,
        label: "HOOK",
        range: "0–3s",
        text: "Someone told me one sentence on a 2 AM call last night that completely changed how I build.",
        visual:
          "Warm desk lamp glow at 2:00 AM, phone on speaker, torn paper timestamp '02:14 AM'.",
        motion: "slow push-in + subtle grain",
        voice: "quiet, vulnerable — late-night tone",
        coaching:
          "drop your volume 20% here. Make it feel like the viewer is right there at 2 AM.",
        durationSec: 3,
        bRollLabel: "2AM LAMP + PAPER CUT",
      },
      {
        id: 2,
        label: "TRANSFORM",
        range: "3–6s",
        text: "We spend hours polishing every frame so we look invincible online, hiding the real messy journey.",
        visual:
          "Torn paper reveal stripping away a glossy template to show raw studio notes.",
        motion: "paper peel + ink bleed",
        voice: "reflective, real",
        coaching:
          "look briefly down at your desk, then straight back into the lens.",
        durationSec: 3,
        bRollLabel: "RAW NOTES + PAPER CUT",
      },
      {
        id: 3,
        label: "MAGIC",
        range: "6–9s",
        text: "The moment I started putting my real life, my Gokarna trips, and my honest lessons into my work — everything clicked.",
        visual:
          "Quick 3-frame paper collage: Gokarna cliff sunset → studio whiteboard → engagement graph.",
        motion: "3-beat collage pop",
        voice: "warm conviction",
        coaching:
          "let your energy rise naturally on 'everything clicked'.",
        durationSec: 3,
        bRollLabel: "GOKARNA + STUDIO CUT",
      },
      {
        id: 4,
        label: "PAYOFF",
        range: "9–12s",
        text: "Stop sanding off your human edges. Save this for the next time you overthink a post.",
        visual:
          "Direct eye contact, paper sticker 'STAY HUMAN' taped to monitor corner.",
        motion: "gentle dolly-in",
        voice: "warm, grounding sign-off",
        coaching:
          "slight nod at the end — leave 0.5s of quiet before the cut.",
        durationSec: 3,
        bRollLabel: "SIGN-OFF + PAPER CUT",
      },
    ],
  },
  {
    id: "curated-aivideo",
    title: "AI video idea",
    time: "2:18",
    emotion: "excited",
    color: "#A8E6CF",
    note: "your top saver",
    category: "insight",
    story:
      "Turning raw spoken memories directly into paper-cut UGC ads and reels without touching a complex timeline.",
    suggestionTitle:
      "Make reel: How I turn a 2-min voice note into an AI UGC Reel",
    suggestionSub:
      "Combine your 2:18 AI video idea log with before/after paper-cut blocks.",
    beats: DEFAULT_BEATS,
  },
  {
    id: "curated-gokarna",
    title: "Gokarna dawn & gym drive",
    time: "2:02",
    emotion: "driven",
    color: "#FFE082",
    note: "Gokarna B-roll ready",
    category: "travel",
    story:
      "Walking the coastal cliffs in Gokarna at 6 AM with espresso unlocked the exact clarity I couldn't see from my desk.",
    suggestionTitle:
      "Make reel: I left my desk for Gokarna — and solved a 3-month bug",
    suggestionSub:
      "Pair your Gokarna GPS cliff photos with your 2:02 driven voice log.",
    beats: [
      {
        id: 1,
        label: "HOOK",
        range: "0–3s",
        text: "I left my studio desk for 72 hours in Gokarna — and realized I was solving the wrong problem.",
        visual:
          "Om Beach golden cliff in Gokarna at sunrise with torn-paper GPS tag '14.5°N GOKARNA'.",
        motion: "whip-pan + horizon pop",
        voice: "driven, crisp dawn energy",
        coaching:
          "start with energy right on '72 hours in Gokarna' — your travel visuals hook immediately.",
        durationSec: 3,
        bRollLabel: "GOKARNA GPS + PAPER CUT",
      },
      {
        id: 2,
        label: "TRANSFORM",
        range: "3–6s",
        text: "Back at my desk, I was trying to force features. Standing by the Arabian Sea, the real bottleneck became obvious.",
        visual:
          "Torn paper transition from Kudle headland palm horizon to your clean studio architecture diagram.",
        motion: "paper slide left, ink bleed",
        voice: "calm, sharp clarity",
        coaching:
          "use your hands to contrast 'back at my desk' vs 'standing by the sea'.",
        durationSec: 3,
        bRollLabel: "COAST TO STUDIO CUT",
      },
      {
        id: 3,
        label: "MAGIC",
        range: "6–9s",
        text: "We rebuilt the workflow around your real memories — voice in, paper-cut story out in 11 minutes.",
        visual:
          "Split screen: Gokarna travel folder auto-syncing into the AI reel timeline.",
        motion: "countdown zoom, sticker burst",
        voice: "excited, builder pride",
        coaching:
          "point at the synced Gokarna folder cutaway — shows real product magic.",
        durationSec: 3,
        bRollLabel: "WALLET SYNC + PAPER CUT",
      },
      {
        id: 4,
        label: "PAYOFF",
        range: "9–12s",
        text: "Change your horizon when you're stuck. Comment GOKARNA for my founder reset checklist.",
        visual:
          "Prem smiling in studio with Gokarna polaroid taped to monitor edge.",
        motion: "dolly-in + CTA wiggle",
        voice: "warm, direct CTA",
        coaching:
          "warm smile at the end — blends travel soul with founder execution.",
        durationSec: 3,
        bRollLabel: "POLAROID CTA + PAPER CUT",
      },
    ],
  },
];

export const POPPING_IG_FORMATS = [
  {
    title: "POV: your edit hits different",
    views: "2.4M",
    growth: "+312%",
    hookPrefix: "POV: your edit hits different when you stop doing it manually — ",
  },
  {
    title: "I was today years old...",
    views: "1.8M",
    growth: "+188%",
    hookPrefix:
      "I was today years old when I realized you can turn a 2-min voice note into this — ",
  },
  {
    title: "Tell me you edit without telling me",
    views: "956K",
    growth: "+94%",
    hookPrefix:
      "Tell me you're a founder building AI video tools at 2am without telling me — ",
  },
];

export const TRENDING_AUDIOS = [
  {
    name: "sped up phonk",
    use: "12.4K reels",
    bars: [65, 88, 52, 95, 74, 60, 92, 48, 84, 70, 96, 62],
  },
  {
    name: "soft morning vlog",
    use: "8.1K reels",
    bars: [45, 62, 78, 55, 82, 68, 50, 75, 60, 85, 58, 72],
  },
];

export const NICHE_PILLS = [
  "AI avatars",
  "UGC ads with paper cut",
  "Before/After AI",
  "AI voice clones",
  "Prompt packs",
];

export const HASHTAGS = [
  "#AIVideo",
  "#UGCAds",
  "#ContentCreator",
  "#PremEdits",
  "#AIautomation",
  "#ReelTips",
];

export const ANGLES = ["POV burnout", "Client savage", "Founder flex", "Gokarna horizon"];

export interface ScriptAngleOption {
  id: string;
  badge: string;
  subtitle?: string;
  title: string;
  hook: string;
  tone: string;
  targetLength: "15s" | "30s";
  metrics: { hookRate: string; saves: string };
  fullScriptText: string;
  beats: ScriptBeatCard[];
}

export function buildScriptAnglesForMemory(
  mem: CompactMemoryLog,
  userName: string = "Prem"
): ScriptAngleOption[] {
  const baseTitle = mem?.title || "My Founder Story";

  // 1. ZAI Lived Truth & 3s Authentic Hook (Zero Synthetic Cliches)
  const opt1Beats: ScriptBeatCard[] = [
    {
      id: 1,
      label: "HOOK",
      range: "0–3s",
      text:
        mem?.beats?.[0]?.text ||
        `POV: ${baseTitle.toLowerCase()} — and you realize nobody admits the messy part out loud.`,
      visual: "A-Roll close-up with ZeroLensAI memory-tag overlay (MG: WhatsApp Voice Note • 11:42 PM). Safe-zone centered.",
      motion: "soft push-in + subtle paper jitter",
      voice: "raw, authentic creator tone",
      coaching: "A-Roll: Close eye contact, zero artificial hype — speak like confiding in a trusted friend.",
      durationSec: 3,
      bRollLabel: "A-ROLL 3S AUTHENTIC HOOK",
      memoryTag: "WhatsApp Voice Note • 11:42 PM",
      bRollWindow: "A-Roll Primary Eye Contact (0s - 3s)",
    },
    {
      id: 2,
      label: "TRANSFORM",
      range: "3–7s",
      text:
        mem?.beats?.[1]?.text ||
        `For months I was trapped doing this manually until 2 AM, feeling like an autopilot robot.`,
      visual: "Cleanest Gallery B-Roll Window [01.2s -> 04.5s] — steady visual proof (shaky frames discarded).",
      motion: "paper tear transition + speed cut",
      voice: "honest, confiding realization",
      coaching: "A-Roll: Natural breath pause on the shift — let the gallery slice carry visual proof.",
      durationSec: 4,
      bRollLabel: "CLEANEST GALLERY B-ROLL",
      memoryTag: "Personal Archive • Lived Evidence",
      bRollWindow: "[01.2s -> 04.5s] Cleanest stable slice",
    },
    {
      id: 3,
      label: "MAGIC",
      range: "7–11s",
      text:
        mem?.beats?.[2]?.text ||
        `Then we rebuilt our entire workflow around real voice notes — turning 2-minute thoughts into finished video.`,
      visual: "Tactile ZeroLensAI memory card + kinetic typography in 9:16 central safe zone.",
      motion: "dolly zoom + sticker pop",
      voice: "clear, energized, builder pride",
      coaching: "A-Roll: Grounded conviction, drop pitch slightly on key realization.",
      durationSec: 4,
      bRollLabel: "ZEROLENS MEMORY CARD",
      memoryTag: "Founder Log • Breakthrough",
      bRollWindow: "Gallery B-Roll Window [02.0s -> 05.5s]",
    },
    {
      id: 4,
      label: "PAYOFF",
      range: "11–15s",
      text:
        mem?.beats?.[3]?.text ||
        `And that is why the real secret to high retention is starting with this:`,
      visual: "A-Roll natural return + subtle taped CTA in 9:16 safe zone, looping seamlessly to frame 1.",
      motion: "dolly-in + CTA wiggle",
      voice: "warm, direct sign-off resolving to opening hook",
      coaching: "A-Roll: Warm nod, hold eye contact — the closing sentence flows seamlessly back into the opening frame.",
      durationSec: 4,
      bRollLabel: "SEAMLESS LOOP PAYOFF ↻",
      memoryTag: "ZeroLensAI • Infinite Loop Payoff",
      bRollWindow: "A-Roll Loop Return (11s - 15s)",
      isLoopBack: true,
    },
  ];

  // 2. ZAI Pattern Interrupt & Cleanest Gallery B-Roll (2-4s Visual Shifts)
  const opt2Beats: ScriptBeatCard[] = [
    {
      id: 1,
      label: "HOOK",
      range: "0–3s",
      text: `Stop editing reels frame-by-frame. Here's why that 3-hour manual edit is actually hurting your reach.`,
      visual: "Direct A-Roll eye contact, hand up to camera with minimal ZeroLensAI memory badge.",
      motion: "hard cut + whip punch",
      voice: "direct, authoritative, scroll-stopping",
      coaching: "A-Roll: Hit 'Stop' with crisp authority — immediate pattern interrupt in feed.",
      durationSec: 3,
      bRollLabel: "PATTERN INTERRUPT",
      memoryTag: "Creator Archive • Pattern Shift",
      bRollWindow: "A-Roll Primary Eye Contact (0s - 3s)",
    },
    {
      id: 2,
      label: "TRANSFORM",
      range: "3–7s",
      text: `Viewers don't connect with sterile 60fps polished ads anymore. They save raw, personal stories like this.`,
      visual: "Cleanest Gallery B-Roll Window [02.1s -> 05.3s] — side-by-side metric comparison.",
      motion: "split-screen slider",
      voice: "grounded, insightful contrast",
      coaching: "A-Roll: Use natural hands to contrast 'sterile' with 'real'.",
      durationSec: 4,
      bRollLabel: "CLEANEST GALLERY B-ROLL",
      memoryTag: "Gallery B-Roll • Clean Slice",
      bRollWindow: "[02.1s -> 05.3s] Stable slice",
    },
    {
      id: 3,
      label: "MAGIC",
      range: "7–11s",
      text: `We feed our raw voice notes into our AI engine, and it builds kinetic paper layers around our exact voice.`,
      visual: "Paper layers falling into place with tactile shadow depth inside 9:16 safe zone.",
      motion: "layered pop + kinetic bounce",
      voice: "fascinated, quick tempo",
      coaching: "A-Roll: Keep pace crisp — maintain high viewer velocity with WhisperX rhythm.",
      durationSec: 4,
      bRollLabel: "SAFE-ZONE PAPER ENGINE",
      memoryTag: "Engine Demo • Central Safe Zone",
      bRollWindow: "Paper Animation Layer",
    },
    {
      id: 4,
      label: "PAYOFF",
      range: "11–15s",
      text: `Save this reel before your next shoot, because the biggest mistake creators make is:`,
      visual: "Animated save bookmark icon + seamless loop transition back to opening hook.",
      motion: "bookmark pulse + camera zoom",
      voice: "actionable, clear instruction resolving to hook",
      coaching: "A-Roll: Look straight down lens on 'Save this reel' — loops cleanly into beat 1.",
      durationSec: 4,
      bRollLabel: "SEAMLESS LOOP PAYOFF ↻",
      memoryTag: "ZeroLensAI • Infinite Loop Payoff",
      bRollWindow: "A-Roll Loop Return (11s - 15s)",
      isLoopBack: true,
    },
  ];

  // 3. ZAI WhisperX Cadence & Infinite Retention Loop
  const opt3Beats: ScriptBeatCard[] = [
    {
      id: 1,
      label: "HOOK",
      range: "0–3s",
      text: `Here is the exact 3-step storytelling blueprint we use to turn a 2-minute voice note into 100K views.`,
      visual: `${userName} holding up fingers '1-2-3' with 3 torn paper badges popping on screen.`,
      motion: "snap zoom + badge pop",
      voice: "curious, value-driven, educational",
      coaching: "A-Roll: Crisp hand gesture on '3-step blueprint' to anchor viewer visual attention.",
      durationSec: 3,
      bRollLabel: "BLUEPRINT PROMISE",
      memoryTag: "WhatsApp Voice Note • 100K Case Study",
      bRollWindow: "A-Roll Primary Eye Contact (0s - 3s)",
    },
    {
      id: 2,
      label: "TRANSFORM",
      range: "3–7s",
      text: `Step 1: Record your unfiltered thought the moment it happens. Don't edit it. Keep the raw pauses.`,
      visual: "Cleanest Gallery B-Roll Window [00.8s -> 03.9s]: phone lock screen with active voice memo recording.",
      motion: "paper push-in + audio wave glow",
      voice: "instructive, encouraging",
      coaching: "A-Roll: Emphasize 'Keep the raw pauses' — counters standard perfectionism.",
      durationSec: 4,
      bRollLabel: "CLEANEST GALLERY B-ROLL",
      memoryTag: "Mobile Capture • Zero Shaky Frames",
      bRollWindow: "[00.8s -> 03.9s] Clean mobile slice",
    },
    {
      id: 3,
      label: "MAGIC",
      range: "7–11s",
      text: `Step 2: Let AI generate kinetic paper-cut layers that visualize the metaphor behind your story.`,
      visual: "Metaphor animation bursting from paper background: clock, compass, lightbulb.",
      motion: "paper origami unfold",
      voice: "illuminating, crisp breakdown",
      coaching: "A-Roll: Nod as the origami unfolds — validates the visual payoff in 9:16 safe zone.",
      durationSec: 4,
      bRollLabel: "METAPHOR BURST",
      memoryTag: "Tactile Cutout • Safe Zone",
      bRollWindow: "Origami Unfold Window",
    },
    {
      id: 4,
      label: "PAYOFF",
      range: "11–15s",
      text: `Step 3: End with one clear lesson, and loop the closing phrase so viewers rewatch from:`,
      visual: `${userName} in studio smiling, seamless replay loop connecting back to opening line.`,
      motion: "dolly-in + stamp impact",
      voice: "sharp, confident sign-off",
      coaching: "A-Roll: Warm nod at the end — makes viewer re-listen from the very first frame.",
      durationSec: 4,
      bRollLabel: "SEAMLESS LOOP PAYOFF ↻",
      memoryTag: "ZeroLensAI • Infinite Loop Payoff",
      bRollWindow: "A-Roll Loop Return (11s - 15s)",
      isLoopBack: true,
    },
  ];

  return [
    {
      id: "angle-vulnerable",
      badge: "ZAI Lived Truth · 0-3s Authentic Hook",
      subtitle: "YOU ONLY NEED ONE SCRIPT",
      title: "Access your real voice, no filter",
      hook: opt1Beats[0].text,
      tone: "Authentic Truth · Memory Gathering · 9:16 Safe Zone",
      targetLength: "15s",
      metrics: { hookRate: "92%", saves: "78%" },
      fullScriptText: opt1Beats.map((b) => b.text).join(" "),
      beats: opt1Beats,
    },
    {
      id: "angle-contrarian",
      badge: "ZAI Pattern Interrupt · Cleanest B-Roll",
      subtitle: "YOU ONLY NEED ONE SCRIPT",
      title: "Quick snap-and-hook process",
      hook: opt2Beats[0].text,
      tone: "Pattern Interrupt · 2-4s Visual Shifts · Gallery Clean Slice",
      targetLength: "15s",
      metrics: { hookRate: "88%", saves: "94%" },
      fullScriptText: opt2Beats.map((b) => b.text).join(" "),
      beats: opt2Beats,
    },
    {
      id: "angle-breakdown",
      badge: "ZAI Infinite Loop · WhisperX Cadence",
      subtitle: "YOU ONLY NEED ONE SCRIPT",
      title: "Secure viral retention always",
      hook: opt3Beats[0].text,
      tone: "WhisperX Timing · Seamless Loop Payoff · High Saves",
      targetLength: "15s",
      metrics: { hookRate: "85%", saves: "96%" },
      fullScriptText: opt3Beats.map((b) => b.text).join(" "),
      beats: opt3Beats,
    },
  ];
}
