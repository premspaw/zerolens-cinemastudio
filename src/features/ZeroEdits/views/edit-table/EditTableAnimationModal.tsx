"use client";

import React, { useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import {
  Icon3DBackdrop,
  Icon3DLayers,
  Icon3DMotionCube,
} from "../../components/SketchDirectorIcons";
import { formatTimecode } from "./editTableTypes";
import type { HtmlOverlayTemplateId } from "./EditTableLeftDrawer";

interface EditTableAnimationModalProps {
  isOpen: boolean;
  onClose: () => void;
  playheadSec: number;
  isGenerating?: boolean;
  onGenerateOverlays: (opts: {
    templateId: HtmlOverlayTemplateId;
    mode: "full" | "beat";
    userInstruction?: string;
  }) => void;
}

const TEMPLATES: Array<{
  id: HtmlOverlayTemplateId;
  title: string;
  badge: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "auto",
    title: "Auto (AI Picks Best Style)",
    badge: "RECOMMENDED",
    desc: "AI understands what you say, chooses the matching animation style, and creates custom visuals for key moments.",
    icon: Icon3DMotionCube,
  },
  {
    id: "minimal_edu",
    title: "Paper Editorial",
    badge: "EDITORIAL",
    desc: "Warm cream editorial cards with animated diagrams, charts, and visual callouts.",
    icon: Icon3DMotionCube,
  },
  {
    id: "chalkboard_edu",
    title: "Chalkboard Explainer",
    badge: "EXPLAINER",
    desc: "Dark chalkboard animations with glowing curves, arrows, and animated concept diagrams.",
    icon: Icon3DLayers,
  },
  {
    id: "blackNeon",
    title: "Cyber Neon",
    badge: "TECH / AI",
    desc: "Dark glowing neon graphics, circuit animations, live meters, and tech visuals.",
    icon: Icon3DMotionCube,
  },
  {
    id: "minimal",
    title: "Clean Minimal",
    badge: "KEYNOTE",
    desc: "Sleek Apple-style minimal bento graphics, clean icons, and smooth animations.",
    icon: Icon3DLayers,
  },
  {
    id: "cutout",
    title: "Pop Cutout",
    badge: "VIRAL",
    desc: "Bold street-collage stickers, high-energy pop cutouts, and punchy visual hits.",
    icon: Icon3DMotionCube,
  },
  {
    id: "anime",
    title: "Anime Blitz",
    badge: "ACTION",
    desc: "High-impact manga panels, speed lines, and energetic crimson/teal animations.",
    icon: Icon3DLayers,
  },
  {
    id: "glass",
    title: "Spatial Glass",
    badge: "PREMIUM",
    desc: "Frosted translucent glass cards with smooth aurora glow and floating depth.",
    icon: Icon3DMotionCube,
  },
  {
    id: "clay3d",
    title: "Clay 3D",
    badge: "PLAYFUL",
    desc: "Tactile claymation-inspired rounded visuals with bouncy stop-motion charm.",
    icon: Icon3DLayers,
  },
  {
    id: "paperCut",
    title: "Paper-Cut Diorama",
    badge: "CRAFT",
    desc: "Layered paper-cut shadowbox visuals with warm depth and craft textures.",
    icon: Icon3DLayers,
  },
  {
    id: "stickman",
    title: "Stickman Story",
    badge: "STORY",
    desc: "Minimalist stick-figure animations and contrast comparisons on warm parchment.",
    icon: Icon3DMotionCube,
  },
  {
    id: "illustrated_card",
    title: "AI B-Roll Cutaway",
    badge: "ILLUSTRATED",
    desc: "Generates bespoke cinematic illustrations matching what you explain with smooth camera motion.",
    icon: Icon3DBackdrop,
  },
];

export default function EditTableAnimationModal({
  isOpen,
  onClose,
  playheadSec,
  isGenerating = false,
  onGenerateOverlays,
}: EditTableAnimationModalProps) {
  const [selected, setSelected] = useState<HtmlOverlayTemplateId>("auto");
  const [note, setNote] = useState("");

  if (!isOpen) return null;

  const trigger = (mode: "full" | "beat") => {
    onGenerateOverlays({
      templateId: selected,
      mode,
      userInstruction: note.trim(),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Beat-Matched Educational Overlays"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-white/[0.12] bg-gradient-to-b from-[#161925] to-[#0E1018] shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#12151F] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl border border-[#D5FF40]/45 bg-[#1B2030] grid place-items-center">
              <Icon3DMotionCube className="size-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight text-white">
                AI Video Animations
              </h2>
              <p className="text-[11px] text-[#8E93A4]">
                Listens to what you explain and adds matching animations on key moments.
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="size-8 rounded-xl border border-white/[0.08] bg-[#1A1E2B] text-[#C0C2B8] hover:text-white grid place-items-center cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto max-h-[75vh]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {TEMPLATES.map((tpl) => {
              const Icon = tpl.icon;
              const isSel = selected === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelected(tpl.id)}
                  className={`w-full text-left rounded-2xl border p-3.5 transition cursor-pointer flex items-start gap-3 ${
                    isSel
                      ? "border-[#D5FF40] bg-[#D5FF40]/12"
                      : "border-white/[0.08] bg-[#141824] hover:border-white/25"
                  }`}
                >
                  <div className="size-9 rounded-xl border border-white/[0.1] bg-[#0B0D14] grid place-items-center shrink-0 mt-0.5">
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white">
                        {tpl.title}
                      </span>
                      <span className="mono text-[9.5px] font-bold text-[#D5FF40]">
                        {tpl.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#A2A7B8] leading-snug">
                      {tpl.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8E93A4] mb-1">
              Optional Visual Direction
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Show a clean step-by-step diagram of the main concept"
              className="w-full h-9 rounded-xl border border-white/[0.1] bg-[#090B10] px-3 text-xs text-white placeholder:text-[#666B7A] focus:border-[#D5FF40] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button data-zl-action="generate"
              type="button"
              disabled={isGenerating}
              onClick={() => trigger("full")}
              className="h-10 rounded-xl border border-[#F0FF9E]/80 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] text-[#0A0B0E] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_2px_0_#597505] hover:brightness-105 disabled:opacity-40 cursor-pointer"
            >
              {isGenerating ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5" />
              )}
              <span>Auto-Generate Across Video</span>
            </button>

            <button data-zl-action="generate"
              type="button"
              disabled={isGenerating}
              onClick={() => trigger("beat")}
              className="h-10 rounded-xl border border-white/[0.14] bg-[#181D2B] hover:border-[#D5FF40]/60 text-xs font-bold text-white disabled:opacity-40 transition cursor-pointer"
            >
              Generate for Beat at {formatTimecode(playheadSec)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
