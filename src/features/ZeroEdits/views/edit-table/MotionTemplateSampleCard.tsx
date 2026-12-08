"use client";

import React from "react";
import { Check, Play } from "lucide-react";
import { cn } from "../../../../lib/utils";

export type MotionOverlayTemplateId = "minimal_edu" | "chalkboard_edu" | "illustrated_card";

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
