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
    id: "minimal_edu",
    title: "Minimal Educational",
    badge: "SVG DIAGRAM",
    desc: "AI reads your script and draws clean animated SVG diagrams, concept flows & steps directly over each teaching beat.",
    icon: Icon3DMotionCube,
  },
  {
    id: "chalkboard_edu",
    title: "Chalkboard Diagram",
    badge: "CHALK / VOX",
    desc: "Dark translucent slate overlay with animated chalk vectors, arrows, formulas, and highlighter reveals synced to speech.",
    icon: Icon3DLayers,
  },
  {
    id: "illustrated_card",
    title: "AI Illustrated Visual",
    badge: "AI IMAGE CARD",
    desc: "Generates bespoke educational illustrations matching what you explain, framed in a smooth animated overlay card.",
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
  const [selected, setSelected] = useState<HtmlOverlayTemplateId>("minimal_edu");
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
                AI Beat-Matched HTML Overlays
              </h2>
              <p className="text-[11px] text-[#8E93A4]">
                Reads your spoken script and renders transparent animated overlays synced to each beat.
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

        <div className="p-5 space-y-4">
          <div className="space-y-2">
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
            <button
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

            <button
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
