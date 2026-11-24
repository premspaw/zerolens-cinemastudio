import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronUp, Activity } from "lucide-react";
import {
  Icon3DClapper,
  Icon3DScissors,
} from "../SketchDirectorIcons";
import { TemplateHouseIcon } from "../TemplateHouseModal";

interface ConsoleModeSwitchProps {
  studioMode: "create" | "autoEdit";
  setStudioMode: (m: "create" | "autoEdit") => void;
  onClearPopover: () => void;
  cuttingPace?: "fast" | "normal" | "slow";
  setCuttingPace?: React.Dispatch<React.SetStateAction<"fast" | "normal" | "slow">>;
  onOpenTemplateHouse?: () => void;
  onOpenCapsuleLab?: () => void;
  selectedTemplateLabel?: string;
}

export const ConsoleModeSwitch: React.FC<ConsoleModeSwitchProps> = ({
  studioMode,
  setStudioMode,
  onClearPopover,
  cuttingPace = "fast",
  setCuttingPace,
  onOpenTemplateHouse,
  onOpenCapsuleLab,
  selectedTemplateLabel,
}) => {
  const [isPaceOpen, setIsPaceOpen] = useState(false);
  const [pacePos, setPacePos] = useState<{ left: number; bottom: number; ready: boolean }>({
    left: 12,
    bottom: 120,
    ready: false,
  });
  const paceMenuRef = useRef<HTMLDivElement | null>(null);
  const paceDropdownRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!isPaceOpen) {
      setPacePos((p) => (p.ready ? { ...p, ready: false } : p));
      return;
    }
    const update = () => {
      const rect = paceMenuRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = 208;
      setPacePos({
        left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
        bottom: Math.max(12, window.innerHeight - rect.top + 6),
        ready: true,
      });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [isPaceOpen]);

  useEffect(() => {
    if (!isPaceOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (paceMenuRef.current?.contains(target)) return;
      if (paceDropdownRef.current?.contains(target)) return;
      setIsPaceOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [isPaceOpen]);

  return (
    <div className="relative flex items-center justify-between gap-2 pb-2">
      <div className="flex items-center gap-2 flex-wrap">
        <div
          className="h-8 rounded-full border border-[#2A2E3D] overflow-hidden flex items-center bg-[#14161D]"
          role="tablist"
          aria-label="Studio mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioMode === "create"}
            onClick={() => {
              setStudioMode("create");
              onClearPopover();
            }}
            title="Z Animator — skill-aware animation & SFX agent"
            className={`h-full px-3 sm:px-4 flex items-center gap-1.5 mono text-[11px] sm:text-[12px] font-bold transition active:scale-95 cursor-pointer ${
              studioMode === "create"
                ? "bg-sky-500/20 text-sky-200 border-r border-sky-400/40"
                : "text-[#C0C2B8] hover:text-white hover:bg-[#0A0B0E]"
            }`}
          >
            <Icon3DClapper className="size-3.5 shrink-0" />
            <span>Z Animator</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioMode === "autoEdit"}
            onClick={() => {
              setStudioMode("autoEdit");
              onClearPopover();
            }}
            title="Z Editor — raw video to edited reel"
            className={`h-full px-3 sm:px-4 flex items-center gap-1.5 mono text-[11px] sm:text-[12px] font-bold transition active:scale-95 cursor-pointer ${
              studioMode === "autoEdit"
                ? "bg-rose-500/20 text-rose-200 border-l border-rose-400/40"
                : "text-[#C0C2B8] hover:text-white hover:bg-[#0A0B0E]"
            }`}
          >
            <Icon3DScissors className="size-3.5 shrink-0" />
            <span>Z Editor</span>
          </button>
        </div>

        {/* Editing Pace drop-up selector (Fast / Normal / Slow) */}
        {studioMode === "autoEdit" && setCuttingPace && (() => {
          const paceOptions = [
            {
              id: "fast" as const,
              label: "⚡ Fast",
              desc: "Tight jump cuts & snappy energy",
              title: "Fast editing: tight jump cuts (>= 0.22s) and snappy, energetic visual pacing",
              activeClass: "bg-[#261E10] text-amber-200 border-amber-400/55 shadow-[0_0_12px_rgba(245,158,11,0.18)]",
            },
            {
              id: "normal" as const,
              label: "Normal",
              desc: "Balanced natural editorial rhythm",
              title: "Normal editing: balanced natural cuts (>= 0.38s) and editorial animation rhythm",
              activeClass: "bg-[#0F241D] text-emerald-200 border-emerald-400/55 shadow-[0_0_12px_rgba(16,185,129,0.18)]",
            },
            {
              id: "slow" as const,
              label: "🐢 Slow",
              desc: "Full thoughts & unhurried visuals",
              title: "Slow editing: waits for full word/thought completion (>= 0.70s) with unhurried visuals",
              activeClass: "bg-[#191C36] text-indigo-200 border-indigo-400/55 shadow-[0_0_12px_rgba(99,102,241,0.18)]",
            },
          ];
          const activePace = paceOptions.find((o) => o.id === cuttingPace) || paceOptions[0];
          return (
            <div ref={paceMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsPaceOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={isPaceOpen}
                aria-label="Z Editor editing pace"
                title={activePace.title}
                className={`h-8 px-3 rounded-full border flex items-center gap-1.5 mono text-[10.5px] sm:text-[11px] font-bold transition active:scale-95 cursor-pointer whitespace-nowrap ${activePace.activeClass}`}
              >
                <span>{activePace.label}</span>
                <ChevronUp
                  size={12}
                  className={`transition-transform duration-150 ${isPaceOpen ? "rotate-180" : ""}`}
                />
              </button>

              {isPaceOpen && typeof document !== "undefined" && createPortal(
                <div
                  ref={paceDropdownRef}
                  role="listbox"
                  aria-label="Choose editing pace"
                  style={{
                    left: `${pacePos.left}px`,
                    bottom: `${pacePos.bottom}px`,
                    opacity: pacePos.ready ? 1 : 0,
                    backgroundColor: "#161A26",
                  }}
                  className="fixed w-56 rounded-2xl border border-[#3D4663] bg-[#161A26] shadow-[0_18px_48px_rgba(0,0,0,0.88),0_0_0_1px_rgba(213,255,64,0.12)] p-1.5 z-[10010] flex flex-col gap-1"
                >
                  {paceOptions.map((opt) => {
                    const isActive = cuttingPace === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => {
                          setCuttingPace(opt.id);
                          setIsPaceOpen(false);
                        }}
                        title={opt.title}
                        className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 transition cursor-pointer ${
                          isActive
                            ? `${opt.activeClass} border`
                            : "bg-[#10131C] text-[#E2E8F0] hover:text-white hover:bg-[#22283A] border border-white/10"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="mono text-[11px] font-bold leading-tight">{opt.label}</div>
                          <div className="text-[9.5px] opacity-80 truncate">{opt.desc}</div>
                        </div>
                        {isActive && <Check size={12} className="shrink-0" />}
                      </button>
                    );
                  })}
                </div>,
                document.body
              )}
            </div>
          );
        })()}

        {onOpenTemplateHouse && (
          <button
            type="button"
            onClick={onOpenTemplateHouse}
            title={selectedTemplateLabel ? `Template: ${selectedTemplateLabel}` : "Choose Template"}
            className="h-7 sm:h-8 px-2.5 rounded-full border border-[#D5FF40]/40 bg-[#14161D] hover:bg-[#D5FF40]/12 hover:border-[#D5FF40]/70 text-[#D5FF40] font-mono text-[10px] sm:text-[10.5px] font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            <TemplateHouseIcon className="w-3.5 h-3.5 text-[#D5FF40] shrink-0" />
            <span>Template</span>
          </button>
        )}

        {onOpenCapsuleLab && (
          <button
            type="button"
            onClick={onOpenCapsuleLab}
            title="CapsuleMotion Sandbox Lab — test fast MSSIM motion predictor & Viterbi smoothing without touching Pipeline B"
            className="h-7 sm:h-8 px-2.5 rounded-full border border-emerald-400/45 bg-[#101B18] hover:bg-emerald-400/15 hover:border-emerald-300 text-emerald-300 font-mono text-[10px] sm:text-[10.5px] font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            <Activity className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>Capsule Lab</span>
          </button>
        )}
      </div>
    </div>
  );
};


