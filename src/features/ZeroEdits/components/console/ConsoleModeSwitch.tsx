import React, { useEffect, useRef, useState } from "react";
import { Plus, Check, RefreshCw, ChevronUp } from "lucide-react";
import { useAppStore } from "../../../../store";
import {
  Icon3DClapper,
  Icon3DScissors,
  Icon3DSparkles,
} from "../SketchDirectorIcons";

interface ConsoleModeSwitchProps {
  studioMode: "create" | "autoEdit";
  setStudioMode: (m: "create" | "autoEdit") => void;
  onClearPopover: () => void;
  cuttingPace?: "fast" | "normal" | "slow";
  setCuttingPace?: React.Dispatch<React.SetStateAction<"fast" | "normal" | "slow">>;
}

interface ZAnimatorStatus {
  agentName: string;
  role?: string;
  skillCount?: number;
  totalSkills?: number;
  skills: Array<{
    id: string;
    name: string;
    description: string;
  }>;
  memory: {
    version?: number;
    updatedAt: string;
    generationsCount?: number;
    generationCount?: number;
    coreDirectivesCount: number;
    learnedRules: Array<{
      id: string;
      rule: string;
      category: string;
      addedAt: string;
    }>;
    recentAssets?: Array<{
      timestamp: string;
      prompt: string;
      format: string;
      engine: string;
    }>;
  };
}

export const ConsoleModeSwitch: React.FC<ConsoleModeSwitchProps> = ({
  studioMode,
  setStudioMode,
  onClearPopover,
  cuttingPace = "fast",
  setCuttingPace,
}) => {
  const isAdmin = useAppStore(
    (state: any) => Boolean(state?.isAdmin) || state?.userProfile?.role === "admin"
  );
  const [brainStatus, setBrainStatus] = useState<ZAnimatorStatus | null>(null);
  const [isBrainOpen, setIsBrainOpen] = useState(false);
  const [isPaceOpen, setIsPaceOpen] = useState(false);
  const paceMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isPaceOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (paceMenuRef.current && !paceMenuRef.current.contains(e.target as Node)) {
        setIsPaceOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isPaceOpen]);
  const [trainRuleInput, setTrainRuleInput] = useState("");
  const [isTraining, setIsTraining] = useState(false);
  const [trainSuccess, setTrainSuccess] = useState(false);

  const fetchBrainStatus = async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch("/api/z-animator/status");
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        setBrainStatus(data);
      }
    } catch {
      // Ignore transient offline status
    }
  };

  useEffect(() => {
    if (!isAdmin) {
      setIsBrainOpen(false);
      return;
    }
    fetchBrainStatus();
  }, [studioMode, isAdmin]);

  const handleTrainRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const rule = trainRuleInput.trim();
    if (!rule || isTraining) return;
    setIsTraining(true);
    try {
      const res = await fetch("/api/z-animator/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rule, category: "user-trained" }),
      });
      const data = await res.json();
      if (data?.success) {
        setTrainRuleInput("");
        setTrainSuccess(true);
        setTimeout(() => setTrainSuccess(false), 1800);
        await fetchBrainStatus();
      }
    } catch {
      // Ignore error
    } finally {
      setIsTraining(false);
    }
  };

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
              setIsBrainOpen(false);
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
              activeClass: "bg-amber-500/20 text-amber-200 border-amber-400/40",
            },
            {
              id: "normal" as const,
              label: "Normal",
              desc: "Balanced natural editorial rhythm",
              title: "Normal editing: balanced natural cuts (>= 0.38s) and editorial animation rhythm",
              activeClass: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
            },
            {
              id: "slow" as const,
              label: "🐢 Slow",
              desc: "Full thoughts & unhurried visuals",
              title: "Slow editing: waits for full word/thought completion (>= 0.70s) with unhurried visuals",
              activeClass: "bg-indigo-500/20 text-indigo-200 border-indigo-400/40",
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

              {isPaceOpen && (
                <div
                  role="listbox"
                  aria-label="Choose editing pace"
                  className="absolute bottom-full left-0 mb-1.5 w-52 rounded-2xl border border-[#2A2E3D] bg-[#14161D]/98 backdrop-blur-xl shadow-[0_14px_36px_rgba(0,0,0,0.65)] p-1.5 z-50 flex flex-col gap-1"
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
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 transition cursor-pointer ${
                          isActive
                            ? `${opt.activeClass} border`
                            : "text-[#C0C2B8] hover:text-white hover:bg-[#1C1F2B] border border-transparent"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="mono text-[11px] font-bold leading-tight">{opt.label}</div>
                          <div className="text-[9.5px] opacity-75 truncate">{opt.desc}</div>
                        </div>
                        {isActive && <Check size={12} className="shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {isAdmin && studioMode === "create" && (
          <button
            type="button"
            onClick={() => {
              setIsBrainOpen((prev) => !prev);
              if (!isBrainOpen) fetchBrainStatus();
            }}
            title="Inspect Z Animator Memory & Auto-Loaded Skills"
            className={`h-7 px-2.5 rounded-full border mono text-[10px] font-medium flex items-center gap-1.5 transition cursor-pointer ${
              isBrainOpen
                ? "bg-violet-500/20 border-violet-400/50 text-violet-200"
                : "bg-[#14161D] border-[#2A2E3D] text-[#C0C2B8] hover:text-white hover:border-violet-400/40"
            }`}
          >
            <Icon3DSparkles className="size-3.5 shrink-0" />
            <span>
              {brainStatus
                ? `${brainStatus.skillCount ?? brainStatus.totalSkills ?? 0} Skills`
                : "Brain"}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </button>
        )}
      </div>

      {isAdmin && isBrainOpen && studioMode === "create" && (
        <div className="absolute bottom-full left-0 mb-2 w-[320px] sm:w-[370px] rounded-2xl border border-[#2A2E3D] bg-[#11131A]/98 backdrop-blur-xl p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)] z-50 text-left">
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#232736]">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-violet-500/15 border border-violet-400/40 flex items-center justify-center">
                <Icon3DSparkles className="size-3.5" />
              </div>
              <div>
                <div className="mono text-[11px] font-bold text-white flex items-center gap-1.5">
                  <span>Z Animator Brain</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Active
                  </span>
                </div>
                <div className="mono text-[9px] text-[#8E929F]">
                  Auto-discovers skills & builds persistent memory
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={fetchBrainStatus}
              title="Rescan skills folder"
              className="p-1.5 rounded-lg bg-[#181B24] hover:bg-[#232736] text-[#C0C2B8] hover:text-white transition cursor-pointer"
            >
              <RefreshCw size={11} />
            </button>
          </div>

          <form onSubmit={handleTrainRule} className="mb-3">
            <label className="block mono text-[9px] uppercase tracking-wider text-[#C0C2B8] mb-1">
              Train Z Animator Memory (Persists Across All Engines)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={trainRuleInput}
                onChange={(e) => setTrainRuleInput(e.target.value)}
                placeholder="e.g. Always add kinetic pop & bass whoosh on cuts..."
                className="flex-1 h-7 px-2.5 rounded-lg bg-[#0A0B0E] border border-[#2A2E3D] text-[11px] text-white placeholder:text-[#686C7A] focus:outline-none focus:border-[#D5FF40]"
              />
              <button
                type="submit"
                disabled={isTraining || !trainRuleInput.trim()}
                className="h-7 px-2.5 rounded-lg bg-[#D5FF40] text-[#0A0B0E] mono text-[10px] font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
              >
                {trainSuccess ? <Check size={11} /> : <Plus size={11} />}
                <span>{trainSuccess ? "Saved" : "Train"}</span>
              </button>
            </div>
          </form>

          {brainStatus?.memory?.learnedRules && brainStatus.memory.learnedRules.length > 0 && (
            <div className="mb-2.5">
              <div className="mono text-[9px] uppercase tracking-wider text-[#D5FF40] mb-1 flex items-center justify-between">
                <span>Learned Memory Rules ({brainStatus.memory.learnedRules.length})</span>
                <span className="text-[#8E929F]">
                  {brainStatus.memory.generationsCount ?? brainStatus.memory.generationCount ?? 0} reels directed
                </span>
              </div>
              <div className="max-h-20 overflow-y-auto space-y-1 pr-1">
                {brainStatus.memory.learnedRules.slice(0, 4).map((r) => (
                  <div
                    key={r.id}
                    className="text-[10px] text-white/85 bg-[#161922] border border-[#232736] rounded-lg px-2 py-1 leading-tight"
                  >
                    • {r.rule}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mono text-[9px] uppercase tracking-wider text-[#8E929F] mb-1 flex items-center justify-between">
              <span>
                Auto-Detected Skills ({brainStatus?.skillCount ?? brainStatus?.totalSkills ?? 0})
              </span>
              <span className="text-[8px] text-emerald-400">Hot-Reload Enabled</span>
            </div>
            <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
              {(brainStatus?.skills || []).slice(0, 14).map((sk) => (
                <span
                  key={sk.id}
                  title={sk.description}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#181B24] border border-[#262B3A] mono text-[9px] text-[#D0D3DC]"
                >
                  <Icon3DSparkles className="size-2.5" />
                  {sk.id}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


