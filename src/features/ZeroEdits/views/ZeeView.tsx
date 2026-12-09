"use client";

import React from "react";
import {
  ArrowRight,
  AudioLines,
  Clapperboard,
  Download,
  Film,
  Layers,
  MessageSquareText,
  Scissors,
  ScanSearch,
  Sparkles,
  Video,
  Wand2,
} from "lucide-react";
import Pip from "@zeroedits/components/Pip";
import type { HeaderTab } from "@zeroedits/components/AppleDockNav";
import { useZeeBrain } from "@zeroedits/lib/zee-brain";
import { useAppStore } from "../../../store";

interface ZeeViewProps {
  onSwitchToTab: (tab: HeaderTab) => void;
  onNewReel?: () => void;
  recentTopic?: string;
  totalReelsCount?: number;
  isAdmin?: boolean;
}

interface FlowStep {
  step: string;
  title: string;
  summary: string;
  tab: HeaderTab;
  action: string;
  accent: string;
  icon: React.ReactNode;
}

interface CapabilityCard {
  tag: string;
  title: string;
  description: string;
  points: string[];
  tab: HeaderTab;
  cta: string;
  icon: React.ReactNode;
}

export default function ZeeView({
  onSwitchToTab,
  onNewReel,
  recentTopic,
  totalReelsCount = 0,
  isAdmin = false,
}: ZeeViewProps) {
  const { brain } = useZeeBrain();
  const userName = brain.virtualYou.userName.trim();

  const creativeFlow: FlowStep[] = [
    {
      step: "01",
      title: "Single-Prompt Brief",
      summary:
        "Type one idea, product, or story. Z maps the hook, script, beat timing, and visual direction automatically.",
      tab: "animator",
      action: "Prompt in Studio",
      accent: "#D5FF40",
      icon: <Wand2 size={17} />,
    },
    {
      step: "02",
      title: "Direct & Capture",
      summary:
        "Need real camera takes? Z guides your framing, eye-line, and teleprompter pacing shot by shot.",
      tab: "director",
      action: "Open Teleprompter",
      accent: "#38BDF8",
      icon: <Video size={17} />,
    },
    {
      step: "03",
      title: "Analyze & Auto-Cut",
      summary:
        "Upload raw clips and Z transcribes speech, removes silences, filler words, and retakes, and tightens pacing.",
      tab: "edit",
      action: "Analyze Footage",
      accent: "#A78BFA",
      icon: <ScanSearch size={17} />,
    },
    {
      step: "04",
      title: "Style, Captions & SFX",
      summary:
        "Adds word-synced captions, motion-graphic cutaways, Z3D stylized scenes, and scene-matched sound effects.",
      tab: "edit",
      action: "Open Edit Studio",
      accent: "#F59E0B",
      icon: <Sparkles size={17} />,
    },
    {
      step: "05",
      title: "Preview & Export MP4",
      summary:
        "Inspect the full 9:16 timeline, tweak any single scene with a prompt, and export a ready-to-post MP4.",
      tab: "edit",
      action: "Preview & Export",
      accent: "#34D399",
      icon: <Download size={17} />,
    },
  ];

  const capabilities: CapabilityCard[] = [
    {
      tag: "End-to-End Creation",
      title: "Complete Video From One Prompt",
      description:
        "Go from a blank page to a finished reel without switching tools. Z handles structure, pacing, visuals, and assembly in one continuous flow.",
      points: [
        "Generates scroll-stopping 0–2s hooks and beat-by-beat scripts",
        "Builds multi-scene visuals, text plates, and transitions automatically",
        "Lets you regenerate or refine any individual scene in chat",
      ],
      tab: "animator",
      cta: "Create in Video Studio",
      icon: <Clapperboard size={18} />,
    },
    {
      tag: "Pinpoint Edit Table",
      title: "Multi-Track Timeline & Hydrogen Co-Editor",
      description:
        "Drop 1 to 5 raw clips up to 5 minutes total. Scissor dead air, set hyperlapse speed, add talking-point animations, and swap backgrounds with Meta SAM cutout.",
      points: [
        "Free FFmpeg cutting, silence pruning, and 0.5x to 8x hyperlapse",
        "Right-side Hydrogen AI chat applies surgical edits at exact timestamps",
        "Meta SAM foreground speaker cutout with AI studio backgrounds",
      ],
      tab: "edit",
      cta: "Open AI Edit Table",
      icon: <Scissors size={18} />,
    },
    {
      tag: "Video Intelligence",
      title: "Analyze Any Video & Fix Pacing",
      description:
        "Drop in talking-head recordings, podcasts, or rough clips. Z reads the footage and transcript so you edit by meaning instead of scrubbing timelines.",
      points: [
        "Detects dead air, umms, false starts, and accidental repeats",
        "Highlights weak hook moments and suggests tighter cut points",
        "Aligns 9:16 reframing and B-roll cutaways to spoken words",
      ],
      tab: "edit",
      cta: "Upload & Analyze",
      icon: <Scissors size={18} />,
    },
    {
      tag: "How to Make Better Videos",
      title: "Live Camera & Script Coaching",
      description:
        "Not sure how to shoot or deliver a line? Z coaches you while filming so your raw footage already looks edited before post-production.",
      points: [
        "Breath-chunked teleprompter with natural delivery cues",
        "Real-time framing, headroom, and lighting feedback",
        "Clone pacing and visual rhythm from reference reels",
      ],
      tab: "director",
      cta: "Launch Teleprompter",
      icon: <Film size={18} />,
    },
    {
      tag: "Visual Worlds",
      title: "Motion Graphics & AI Storyboards",
      description:
        "Choose a visual language—editorial paper cards, clay 3D, anime impact, shadowbox, or Z3D—and Z renders every beat in that style.",
      points: [
        "Supports talking-head overlays, faceless explainers, and full AI reels",
        "Keeps characters, palette, and typography consistent across scenes",
        "Inspect and edit Script, Cast, Scenes, Cuts, and Audio per beat",
      ],
      tab: "edit",
      cta: "Open Edit Studio",
      icon: <Layers size={18} />,
    },
    {
      tag: "Captions & Sound",
      title: "Kinetic Typography & SFX Mixing",
      description:
        "Every word and transition lands with crisp visual emphasis and clean, commercial-safe sound design that never drowns out your voice.",
      points: [
        "Single-source word-by-word active captions with keyword highlights",
        "Automatic voiceover generation or synced creator audio",
        "Frame-accurate whooshes, impacts, and foley ducked under speech",
      ],
      tab: "edit",
      cta: "Open Caption & Audio Flow",
      icon: <AudioLines size={18} />,
    },
    {
      tag: "Iterative Control",
      title: "Conversational Scene Editing",
      description:
        "Nothing is locked in a black box. Ask Z to change a hook, swap a cutaway, shorten a beat, or switch aspect ratios in plain language.",
      points: [
        "Chat-driven revisions on the active project without starting over",
        "Instant mobile and desktop 9:16 preview before downloading",
        "Saves project history so you can reopen and remix anytime",
      ],
      tab: "animator",
      cta: "Start Editing with Z",
      icon: <MessageSquareText size={18} />,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1380px] px-3 pb-14 pt-2 sm:px-6 animate-fade-in">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-[28px] border border-[#2A2E3D] bg-gradient-to-br from-[#14161D] via-[#171B26] to-[#111319] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.45)] sm:p-8 lg:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#D5FF40]/10 blur-3xl"
        />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_320px] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
              <Sparkles size={12} /> Z · End-to-End Video Engine
            </span>

            <h1 className="mt-4 max-w-3xl font-serif text-3xl font-semibold leading-[1.12] tracking-tight text-white sm:text-5xl">
              One prompt to plan, film, analyze, and finish your entire video.
            </h1>

            <p className="mt-3.5 max-w-2xl text-sm leading-6 text-[#C0C2B8] sm:text-base">
              Z is your complete creative flow inside ZeroEdits. Whether you start with a single sentence or raw camera footage, Z writes the script, coaches your shots, analyzes pacing, cuts dead air, designs motion graphics and captions, and exports a ready-to-share MP4.
            </p>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (onNewReel) onNewReel();
                  onSwitchToTab("animator");
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D5FF40] px-4 py-3 text-sm font-bold text-[#0A0B0E] shadow-[0_0_24px_rgba(213,255,64,0.22)] transition hover:bg-[#C0EC2B] cursor-pointer"
              >
                <Wand2 size={16} /> Start with a Prompt <ArrowRight size={15} />
              </button>

              <button
                type="button"
                onClick={() => onSwitchToTab("director")}
                className="inline-flex items-center gap-2 rounded-xl border border-[#2A2E3D] bg-[#14161D] px-4 py-3 text-sm font-semibold text-white transition hover:border-[#38BDF8] hover:text-[#38BDF8] cursor-pointer"
              >
                <Video size={16} /> Teleprompter
              </button>

              <button
                type="button"
                onClick={() => useAppStore.getState().setActiveTab("ai")}
                className="inline-flex items-center gap-2 rounded-xl border border-[#2A2E3D] bg-[#14161D] px-4 py-3 text-sm font-semibold text-white transition hover:border-[#D5FF40] hover:text-[#D5FF40] cursor-pointer"
              >
                <Sparkles size={16} /> AI
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-[#2A2E3D] bg-[#0D0F14]/90 p-4 sm:p-5">
            <Pip mood="happy" size={64} interactive showDialogue={false} />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D5FF40]">
                Z Workspace Ready
              </p>
              <p className="mt-1 font-serif text-xl text-white">
                {userName ? `Welcome, ${userName}` : "Creative Flow Active"}
              </p>
              <p className="mt-1 text-xs leading-5 text-[#9EA4B8]">
                {totalReelsCount} {totalReelsCount === 1 ? "project" : "projects"} · {brain.memories.length} {brain.memories.length === 1 ? "story" : "stories"} · {brain.gallery.length} visuals
              </p>
              {recentTopic && (
                <p
                  className="mt-2 truncate rounded-lg bg-white/[0.04] px-2.5 py-1 text-[10px] text-[#C0C2B8]"
                  title={recentTopic}
                >
                  Recent: {recentTopic}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5-Step End-to-End Creative Flow */}
      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
              The Creative Flow
            </p>
            <h2 className="mt-1 font-serif text-2xl text-white sm:text-3xl">
              How Z builds a complete video end-to-end
            </h2>
          </div>
          <p className="text-xs text-[#9EA4B8]">
            Click any stage to jump straight into that tool.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {creativeFlow.map((item) => (
            <button
              key={item.step}
              type="button"
              onClick={() => onSwitchToTab(item.tab)}
              className="group flex flex-col rounded-2xl border border-[#242836] bg-[#14161D] p-4 text-left transition hover:-translate-y-0.5 hover:border-[#D5FF40]/70 cursor-pointer"
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className="mono text-[10px] font-bold tracking-[0.14em]"
                  style={{ color: item.accent }}
                >
                  STEP {item.step}
                </span>
                <span
                  className="grid h-8 w-8 place-items-center rounded-xl"
                  style={{ color: item.accent, backgroundColor: `${item.accent}18` }}
                >
                  {item.icon}
                </span>
              </div>

              <h3 className="mt-3.5 text-base font-semibold text-white">
                {item.title}
              </h3>
              <p className="mt-1.5 flex-1 text-xs leading-5 text-[#A9AFBF]">
                {item.summary}
              </p>

              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#C0C2B8] group-hover:text-[#D5FF40]">
                {item.action} <ArrowRight size={13} />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Detailed Z Breakdown */}
      <section className="mt-9">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D5FF40]">
              What Z Can Do
            </p>
            <h2 className="mt-1 font-serif text-2xl text-white sm:text-3xl">
              Every capability inside your creative workspace
            </h2>
          </div>
          <p className="text-xs text-[#9EA4B8]">
            Make, analyze, direct, stylize, and export in one place.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {capabilities.map((cap) => (
            <div
              key={cap.title}
              className="flex flex-col rounded-2xl border border-[#242836] bg-[#14161D] p-5 transition hover:border-[#343A4F]"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5FF40]/25 bg-[#D5FF40]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D5FF40]">
                  {cap.tag}
                </span>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#2A2E3D] bg-[#0D0F14] text-[#D5FF40]">
                  {cap.icon}
                </span>
              </div>

              <h3 className="mt-3.5 font-serif text-xl font-semibold text-white">
                {cap.title}
              </h3>
              <p className="mt-2 text-xs leading-5 text-[#A9AFBF]">
                {cap.description}
              </p>

              <ul className="mt-4 flex-1 space-y-2 border-t border-white/[0.06] pt-3.5">
                {cap.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2 text-xs leading-5 text-[#D8DCE6]"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D5FF40]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => onSwitchToTab(cap.tab)}
                className="mt-4 inline-flex items-center justify-between rounded-xl border border-[#2A2E3D] bg-[#0D0F14] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:border-[#D5FF40] hover:text-[#D5FF40] cursor-pointer"
              >
                <span>{cap.cta}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Launch Bar */}
      <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#2A2E3D] bg-gradient-to-r from-[#14161D] to-[#181C26] px-5 py-4 sm:px-6">
        <div>
          <p className="text-sm font-semibold text-white">
            Ready to build your next video with Z?
          </p>
          <p className="mt-0.5 text-xs text-[#9EA4B8]">
            Start with a single prompt in Video Studio, upload footage to analyze, or film with Teleprompter.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onSwitchToTab("script")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E3D] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-[#C0C2B8] transition hover:border-[#D5FF40] hover:text-[#D5FF40] cursor-pointer"
            >
              Script Room
            </button>
          )}
          <button
            type="button"
            onClick={() => useAppStore.getState().setActiveTab("ai")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E3D] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-white transition hover:border-[#D5FF40] hover:text-[#D5FF40] cursor-pointer"
          >
            AI
          </button>
          <button
            type="button"
            onClick={() => onSwitchToTab("animator")}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D5FF40] px-4 py-2 text-xs font-bold text-[#0A0B0E] transition hover:bg-[#C0EC2B] cursor-pointer"
          >
            Open Video Studio <ArrowRight size={14} />
          </button>
        </div>
      </section>
    </div>
  );
}
