"use client";

import React from "react";
import { Check, Play } from "lucide-react";
import { cn } from "../../../../lib/utils";

export type MotionOverlayTemplateId =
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

export interface MotionTemplateItem {
  id: MotionOverlayTemplateId;
  title: string;
  badge: string;
  desc: string;
}

interface MotionTemplateSampleCardProps {
  template: MotionTemplateItem;
  isSelected: boolean;
  onSelect: () => void;
}

/**
 * Live looping visual sample preview for each Edit Table Motion template,
 * matching the Z Animator Template House preview aesthetic.
 */
function TemplateLiveSample({ id }: { id: MotionOverlayTemplateId }) {
  if (id === "minimal_edu") {
    return (
      <div className="relative w-full h-full bg-gradient-to-br from-[#231F1A] via-[#171512] to-[#0E0D0B] overflow-hidden flex items-center justify-center p-2.5">
        {/* Authentic Z Animator Paper Card (universal-reel-skill) */}
        <div
          className="relative z-10 w-full max-w-[202px] rounded-xl border border-[#141413]/20 bg-[#FFFEFB] px-2.5 py-2 shadow-[0_10px_24px_rgba(0,0,0,0.55)] -rotate-[0.7deg]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(20,20,19,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,20,19,0.05) 1px, transparent 1px)",
            backgroundSize: "12px 12px",
          }}
        >
          <div className="flex items-center justify-between gap-1.5 mb-1">
            <span className="rounded-full bg-[#E4491B]/12 px-1.5 py-0.5 text-[7px] font-extrabold text-[#E4491B] tracking-wider uppercase">
              KEY POINT
            </span>
            <span className="text-[7px] font-bold text-[#2563EB]">3.4x</span>
          </div>

          {/* Serif headline with animated signal-orange highlighter sweep */}
          <div
            className="text-[11px] font-bold text-[#141413] leading-tight mb-1.5"
            style={{ fontFamily: "Georgia, 'Instrument Serif', serif" }}
          >
            Focus on{" "}
            <span className="relative inline-block px-0.5">
              <span className="absolute inset-x-0 bottom-0.5 top-0.5 rounded-sm bg-[#E4491B]/30 origin-left zl-sample-highlight" />
              <span className="relative">Clarity</span>
            </span>
          </div>

          {/* Animated ink bar chart + checklist tick */}
          <div className="flex items-end justify-between gap-2 rounded-lg bg-[#F5F1E8] border border-[#141413]/10 px-2 py-1">
            <div className="flex items-center gap-1">
              <span className="size-3.5 rounded bg-[#E4491B] text-[#FFFEFB] text-[8px] font-black grid place-items-center">
                ✓
              </span>
              <span className="text-[8px] font-bold text-[#141413]">Step 1 Ready</span>
            </div>
            <svg viewBox="0 0 46 20" className="w-11 h-5 overflow-visible">
              <rect x="2" y="10" width="8" height="9" rx="2" fill="#CBD5E1" />
              <rect x="14" y="6" width="8" height="13" rx="2" fill="#2563EB" />
              <rect x="26" y="2" width="8" height="17" rx="2" fill="#E4491B" />
              <rect x="38" y="0" width="7" height="19" rx="2" fill="#141413" />
            </svg>
          </div>
        </div>
      </div>
    );
  }

  if (id === "chalkboard_edu") {
    return (
      <div className="relative w-full h-full bg-[#16181E] overflow-hidden flex items-center justify-center p-2.5">
        {/* Authentic 3Blue1Brown / Manim Studio coordinate grid */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(88,196,221,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(88,196,221,0.28) 1px, transparent 1px)",
            backgroundSize: "16px 16px",
          }}
        />

        {/* Manim blackboard overlay card */}
        <div className="relative z-10 w-full max-w-[202px] rounded-xl border border-[#58C4DD]/35 bg-[#1C1C1C]/95 px-2.5 py-2 shadow-[0_10px_24px_rgba(0,0,0,0.65)]">
          <div className="flex items-center justify-between mb-1">
            <span className="font-mono text-[8px] font-bold text-[#58C4DD] tracking-wide">
              f(x) = eˣ
            </span>
            <span className="font-mono text-[7.5px] font-bold text-[#83C167]">
              VECTOR
            </span>
          </div>

          <svg viewBox="0 0 180 50" className="w-full h-11 overflow-visible">
            {/* Opacity-layered Manim axes */}
            <line x1="12" y1="42" x2="170" y2="42" stroke="rgba(255,255,255,0.25)" strokeWidth="1.2" />
            <line x1="12" y1="6" x2="12" y2="42" stroke="rgba(255,255,255,0.25)" strokeWidth="1.2" />

            {/* Smooth Create() blue curve */}
            <path
              d="M16 39 C 52 38, 92 31, 124 18 C 142 11, 155 8, 166 7"
              fill="none"
              stroke="#58C4DD"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="190"
              className="zl-sample-curve"
            />

            {/* Yellow tangent dot + Green vector */}
            <line x1="124" y1="18" x2="124" y2="42" stroke="#F7D046" strokeWidth="1.1" strokeDasharray="2.5 2.5" />
            <circle cx="124" cy="18" r="3.6" fill="#F7D046" className="animate-pulse" />
            <circle cx="166" cy="7" r="3.2" fill="#83C167" />
            <rect x="129" y="12" width="38" height="12" rx="3" fill="#F7D046" fillOpacity="0.16" stroke="#F7D046" strokeWidth="0.8" />
            <text x="148" y="20" textAnchor="middle" fill="#F7D046" fontSize="6.5" fontWeight="700">NODE</text>
          </svg>
        </div>
      </div>
    );
  }

  if (id === "auto") {
    return (
      <div className="relative w-full h-full bg-gradient-to-br from-[#171C2B] via-[#10131D] to-[#0B0D14] overflow-hidden flex items-center justify-center p-2.5">
        <div className="grid grid-cols-3 gap-1.5 w-full max-w-[206px]">
          <div className="rounded-lg bg-[#FFFEFB] p-1.5 border border-black/15 -rotate-1">
            <div className="h-1.5 w-8 rounded bg-[#E4491B] mb-1" />
            <div className="flex items-end gap-0.5 h-6">
              <div className="w-2 h-2.5 rounded-sm bg-[#CBD5E1]" />
              <div className="w-2 h-4 rounded-sm bg-[#2563EB]" />
              <div className="w-2 h-6 rounded-sm bg-[#E4491B]" />
            </div>
          </div>
          <div className="rounded-lg bg-[#FFE600] p-1.5 border-2 border-[#0D0D0D] shadow-[2px_2px_0_#0D0D0D] rotate-1 flex flex-col justify-between">
            <span className="text-[7px] font-black text-[#0D0D0D]">POP!</span>
            <div className="size-4 rounded-full bg-[#FF2A85] border border-[#0D0D0D] self-end animate-pulse" />
          </div>
          <div className="rounded-lg bg-[#1E152A] p-1.5 border border-[#FF7EB6]/40 flex items-center justify-center">
            <div className="size-6 rounded-full bg-gradient-to-br from-[#FF9EC6] via-[#FF7EB6] to-[#B83280] shadow-inner" />
          </div>
        </div>
      </div>
    );
  }

  if (id === "cutout") {
    return (
      <div className="relative w-full h-full bg-[#FFE600] overflow-hidden flex items-center justify-center p-2.5">
        <div
          className="relative z-10 w-full max-w-[196px] rounded-xl bg-white border-2 border-[#0D0D0D] px-2.5 py-2 -rotate-1"
          style={{ boxShadow: "4px 4px 0px #0D0D0D" }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="rounded bg-[#FF2A85] px-1.5 py-0.5 text-[7px] font-black text-white border border-[#0D0D0D]">
              POP CUTOUT
            </span>
            <span className="size-3.5 rounded-full bg-[#00E5FF] border border-[#0D0D0D] animate-bounce" />
          </div>
          <svg viewBox="0 0 160 36" className="w-full h-9 overflow-visible">
            <polygon points="18,4 22,14 33,14 24,20 28,31 18,24 8,31 12,20 3,14 14,14" fill="#FF2A85" stroke="#0D0D0D" strokeWidth="2" />
            <rect x="46" y="10" width="96" height="16" rx="4" fill="#00E5FF" stroke="#0D0D0D" strokeWidth="2" />
            <path d="M56 18 L130 18" stroke="#0D0D0D" strokeWidth="3" strokeLinecap="round" strokeDasharray="40" className="zl-sample-draw" />
          </svg>
        </div>
      </div>
    );
  }

  if (id === "clay3d") {
    return (
      <div className="relative w-full h-full bg-gradient-to-b from-[#2B1F42] via-[#1E152A] to-[#171022] overflow-hidden flex items-center justify-center p-2.5">
        <svg viewBox="0 0 180 80" className="w-full h-full max-w-[196px]">
          <defs>
            <radialGradient id="zl-clay-body" cx="35%" cy="28%" r="68%">
              <stop offset="0%" stopColor="#FFB5D5" />
              <stop offset="55%" stopColor="#FF7EB6" />
              <stop offset="100%" stopColor="#B83280" />
            </radialGradient>
            <radialGradient id="zl-clay-orb" cx="35%" cy="28%" r="68%">
              <stop offset="0%" stopColor="#B8F3FF" />
              <stop offset="100%" stopColor="#2B9891" />
            </radialGradient>
          </defs>
          <ellipse cx="90" cy="68" rx="44" ry="7" fill="rgba(0,0,0,0.35)" />
          <circle cx="90" cy="40" r="24" fill="url(#zl-clay-body)" stroke="#3E2723" strokeWidth="3" />
          <ellipse cx="81" cy="30" rx="6" ry="3.5" fill="rgba(255,255,255,0.55)" transform="rotate(-22 81 30)" />
          <circle cx="83" cy="39" r="3" fill="#2A1815" />
          <circle cx="97" cy="39" r="3" fill="#2A1815" />
          <path d="M85 46 Q90 51 95 46" stroke="#2A1815" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <circle cx="136" cy="28" r="10" fill="url(#zl-clay-orb)" stroke="#3E2723" strokeWidth="2.4" className="animate-pulse" />
        </svg>
      </div>
    );
  }

  if (id === "stickman") {
    return (
      <div className="relative w-full h-full bg-[#E4DFD3] overflow-hidden flex items-center justify-center p-2">
        <svg viewBox="0 0 180 82" className="w-full h-full max-w-[196px]">
          <line x1="12" y1="68" x2="168" y2="68" stroke="#161614" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="62" cy="24" r="9" fill="#FFFFFF" stroke="#161614" strokeWidth="2.4" />
          <line x1="62" y1="33" x2="62" y2="52" stroke="#161614" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M62 39 L48 47 M62 39 L78 33" stroke="#161614" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M62 52 L53 68 M62 52 L71 68" stroke="#161614" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M88 34 L132 20" stroke="#D93829" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="40" className="zl-sample-draw" />
          <rect x="134" y="12" width="28" height="22" rx="4" fill="#6E9942" fillOpacity="0.25" stroke="#161614" strokeWidth="2" />
        </svg>
      </div>
    );
  }

  if (id === "blackNeon") {
    return (
      <div className="relative w-full h-full bg-[#08090C] overflow-hidden flex items-center justify-center p-2.5">
        <div className="relative z-10 w-full max-w-[196px] rounded-xl border border-[#00F0FF]/40 bg-[#11131A] px-2.5 py-2 shadow-[0_0_20px_rgba(0,240,255,0.2)]">
          <svg viewBox="0 0 160 44" className="w-full h-11">
            <path d="M8 34 L38 28 L66 12 L98 26 L128 8 L152 16" fill="none" stroke="#00F0FF" strokeWidth="2.4" strokeDasharray="190" className="zl-sample-curve" />
            <circle cx="66" cy="12" r="3.5" fill="#A855F7" className="animate-pulse" />
            <circle cx="128" cy="8" r="3.5" fill="#D5FF40" />
          </svg>
        </div>
      </div>
    );
  }

  if (id === "minimal") {
    return (
      <div className="relative w-full h-full bg-[#F4F4F5] overflow-hidden flex items-center justify-center p-2.5">
        <div className="w-full max-w-[196px] rounded-2xl bg-white border border-black/10 p-2.5 shadow-sm flex items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="h-2 w-14 rounded-full bg-[#09090B]" />
            <div className="h-1.5 w-20 rounded-full bg-[#D4D4D8]" />
          </div>
          <svg viewBox="0 0 42 42" className="size-10 shrink-0">
            <circle cx="21" cy="21" r="15" fill="none" stroke="#E4E4E7" strokeWidth="4" />
            <circle cx="21" cy="21" r="15" fill="none" stroke="#2563EB" strokeWidth="4" strokeDasharray="72" strokeLinecap="round" className="zl-sample-draw" />
          </svg>
        </div>
      </div>
    );
  }

  if (id === "anime") {
    return (
      <div className="relative w-full h-full bg-[#0B0719] overflow-hidden flex items-center justify-center p-2">
        <svg viewBox="0 0 180 80" className="w-full h-full">
          <line x1="0" y1="10" x2="180" y2="24" stroke="#FF2E63" strokeWidth="1.2" opacity="0.45" />
          <line x1="0" y1="70" x2="180" y2="52" stroke="#08D9D6" strokeWidth="1.2" opacity="0.45" />
          <polygon points="24,58 148,16 156,30 32,72" fill="#FF2E63" fillOpacity="0.22" stroke="#FF2E63" strokeWidth="2" />
          <path d="M36 52 L144 22" stroke="#08D9D6" strokeWidth="3" strokeLinecap="round" strokeDasharray="190" className="zl-sample-curve" />
        </svg>
      </div>
    );
  }

  if (id === "glass") {
    return (
      <div className="relative w-full h-full bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#0F172A] overflow-hidden flex items-center justify-center p-2.5">
        <div className="absolute -top-3 -left-3 size-14 rounded-full bg-[#38BDF8]/35 blur-lg" />
        <div className="absolute -bottom-3 -right-3 size-14 rounded-full bg-[#F472B6]/35 blur-lg" />
        <div className="relative z-10 w-full max-w-[194px] rounded-2xl border border-white/25 bg-white/10 backdrop-blur-md p-2.5 flex items-center justify-between">
          <div className="space-y-1.5">
            <div className="h-2 w-16 rounded-full bg-white/80" />
            <div className="h-1.5 w-11 rounded-full bg-[#38BDF8]/80" />
          </div>
          <div className="size-7 rounded-full border border-white/40 bg-gradient-to-br from-[#38BDF8]/60 to-[#F472B6]/60 animate-pulse" />
        </div>
      </div>
    );
  }

  if (id === "paperCut") {
    return (
      <div className="relative w-full h-full bg-[#F4EFE6] overflow-hidden flex items-center justify-center">
        <svg viewBox="0 0 180 84" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <line x1="132" y1="0" x2="132" y2="20" stroke="#6E747B" strokeWidth="1" />
          <circle cx="132" cy="24" r="10" fill="#E05A47" />
          <path d="M0 64 Q45 36 90 54 T180 44 L180 84 L0 84 Z" fill="#D9D0C1" />
          <path d="M0 74 Q55 48 115 64 T180 56 L180 84 L0 84 Z" fill="#2A7B6F" />
        </svg>
      </div>
    );
  }

  // illustrated_card
  return (
    <div className="relative w-full h-full bg-gradient-to-br from-[#1B162C] via-[#121626] to-[#0B0E17] overflow-hidden flex items-center justify-center p-2.5">
      <div className="relative z-10 w-full max-w-[200px] h-[86px] rounded-xl border border-white/[0.16] bg-[#141827] overflow-hidden shadow-[0_10px_24px_rgba(0,0,0,0.65)]">
        {/* Stylized animated Ken Burns editorial illustration */}
        <svg
          viewBox="0 0 200 90"
          className="w-full h-full zl-sample-kenburns"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="zl-illu-sky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#261D45" />
              <stop offset="55%" stopColor="#1A2C4E" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="zl-illu-sun" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFE066" />
              <stop offset="100%" stopColor="#F97316" />
            </linearGradient>
          </defs>
          <rect width="200" height="90" fill="url(#zl-illu-sky)" />
          {/* Glowing sun / planet */}
          <circle cx="152" cy="26" r="14" fill="url(#zl-illu-sun)" />
          <circle cx="152" cy="26" r="22" fill="#F97316" fillOpacity="0.16" />
          {/* Stars */}
          <circle cx="28" cy="18" r="1.3" fill="#D5FF40" />
          <circle cx="58" cy="12" r="1" fill="#FFFFFF" fillOpacity="0.7" />
          <circle cx="96" cy="20" r="1.2" fill="#38BDF8" />
          {/* Layered geometric mountains / editorial landscape */}
          <path d="M0 72 L46 42 L94 68 L142 36 L200 66 L200 90 L0 90 Z" fill="#1E293B" />
          <path d="M0 82 L60 54 L118 76 L172 48 L200 64 L200 90 L0 90 Z" fill="#0F172A" />
          {/* Floating concept beam */}
          <path d="M46 42 L152 26" stroke="#D5FF40" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.75" />
        </svg>

        {/* Bottom editorial headline pill */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-2.5 py-1.5 flex items-center justify-between">
          <span className="text-[8.5px] font-extrabold text-white tracking-tight truncate">
            Bespoke Scene Visual
          </span>
          <span className="rounded bg-[#D5FF40] px-1 py-0.5 mono text-[7px] font-black text-[#0A0B0E]">
            AI ART
          </span>
        </div>
      </div>
    </div>
  );
}

export default function MotionTemplateSampleCard({
  template,
  isSelected,
  onSelect,
}: MotionTemplateSampleCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "group w-full rounded-xl border overflow-hidden text-left transition-all cursor-pointer",
        isSelected
          ? "border-[#D5FF40] bg-[#D5FF40]/10 shadow-[0_0_0_1px_rgba(213,255,64,0.35)]"
          : "border-white/[0.09] bg-[#131722] hover:border-white/25"
      )}
    >
      {/* Inline keyframes scoped cleanly for the looping mini samples */}
      <style>{`
        @keyframes zlSampleDraw {
          0%, 10% { stroke-dashoffset: 40; opacity: 0.35; }
          45%, 85% { stroke-dashoffset: 0; opacity: 1; }
          100% { stroke-dashoffset: 0; opacity: 0.35; }
        }
        @keyframes zlSampleCurve {
          0%, 10% { stroke-dashoffset: 190; }
          55%, 88% { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes zlSampleKenBurns {
          0% { transform: scale(1) translate(0px, 0px); }
          50% { transform: scale(1.08) translate(-3px, -2px); }
          100% { transform: scale(1) translate(0px, 0px); }
        }
        @keyframes zlSampleHighlight {
          0%, 12% { transform: scaleX(0); }
          45%, 88% { transform: scaleX(1); }
          100% { transform: scaleX(0); }
        }
        .zl-sample-highlight { animation: zlSampleHighlight 3s ease-out infinite; }
        .zl-sample-draw { animation: zlSampleDraw 3.2s ease-in-out infinite; }
        .zl-sample-draw-delay { animation: zlSampleDraw 3.2s ease-in-out 0.45s infinite; }
        .zl-sample-curve { animation: zlSampleCurve 3.4s ease-out infinite; }
        .zl-sample-kenburns { animation: zlSampleKenBurns 6s ease-in-out infinite; }
      `}</style>

      {/* Live Visual Sample Stage (matches Z Animator Template House style) */}
      <div className="relative w-full h-[108px] border-b border-white/[0.07] overflow-hidden">
        <TemplateLiveSample id={template.id} />

        {/* Top overlay pills */}
        <div className="pointer-events-none absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/75 backdrop-blur-md px-1.5 py-0.5 mono text-[8px] font-bold text-white border border-white/15">
            <Play className="size-2 text-[#D5FF40] fill-[#D5FF40]" />
            Sample
          </span>
          <span className="rounded-full bg-black/75 backdrop-blur-md border border-white/15 px-1.5 py-0.5 mono text-[8px] font-bold text-[#D5FF40]">
            {template.badge}
          </span>
        </div>
      </div>

      {/* Footer: Title + Description + Selected Pill */}
      <div className="p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "text-[11.5px] font-extrabold truncate",
              isSelected ? "text-[#D5FF40]" : "text-white"
            )}
          >
            {template.title}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 mono text-[8.5px] font-extrabold uppercase shrink-0",
              isSelected
                ? "bg-[#D5FF40] text-[#0A0B0E]"
                : "bg-white/[0.07] text-[#9EA3B5] group-hover:bg-white/[0.14] group-hover:text-white"
            )}
          >
            {isSelected && <Check className="size-2.5 stroke-[3]" />}
            <span>{isSelected ? "Selected" : "Use"}</span>
          </span>
        </div>
        <p className="mt-1 text-[10px] text-[#9EA3B5] leading-snug">
          {template.desc}
        </p>
      </div>
    </button>
  );
}
