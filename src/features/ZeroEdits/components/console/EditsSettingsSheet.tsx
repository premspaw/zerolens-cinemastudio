import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  Brain,
  Check,
  ChevronDown,
  Clock,
  Globe,
  LayoutGrid,
  RectangleVertical,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useAppStore } from "../../../../store";
import {
  AUTO_EDIT_TEMPLATE_OPTIONS,
  ENGINE_OPTIONS,
  FORMAT_OPTIONS,
  TIMING_OPTIONS,
  VOICE_OPTIONS,
  type AutoEditTemplateId,
  type EngineType,
  type FormatType,
  type TimingType,
  type VideoAspectRatio,
  type VoiceType,
} from "../../types";

export interface EditsSettingsSheetProps {
  open: boolean;
  onClose: () => void;
  anchorRef?: React.RefObject<HTMLButtonElement | null>;
  busy?: boolean;
  studioMode: "create" | "autoEdit";
  format: FormatType;
  setFormat: (f: FormatType) => void;
  autoEditTemplate: AutoEditTemplateId;
  setAutoEditTemplate: (t: any) => void;
  cuttingPace?: "fast" | "normal" | "slow";
  setCuttingPace?: React.Dispatch<React.SetStateAction<"fast" | "normal" | "slow">>;
  thinkingEffort?: "low" | "medium" | "high";
  setThinkingEffort?: React.Dispatch<React.SetStateAction<"low" | "medium" | "high">>;
  engine?: EngineType;
  setEngine?: (e: EngineType) => void;
  timing: TimingType;
  setTiming: (t: TimingType) => void;
  aspectRatio: VideoAspectRatio;
  setAspectRatio: (r: VideoAspectRatio) => void;
  voice: VoiceType;
  setVoice: (v: VoiceType) => void;
  voiceEnabled: boolean;
  setVoiceEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  soundEffectsEnabled?: boolean;
  setSoundEffectsEnabled?: React.Dispatch<React.SetStateAction<boolean>>;
  isInternetEnabled?: boolean;
  setIsInternetEnabled?: React.Dispatch<React.SetStateAction<boolean>>;
  hasUploadedAudio?: boolean;
  onOpenTemplateHouse?: () => void;
}

const PACE_OPTIONS = [
  { id: "fast" as const, label: "Fast", desc: "Tight jump cuts & snappy energy" },
  { id: "normal" as const, label: "Normal", desc: "Balanced natural editorial rhythm" },
  { id: "slow" as const, label: "Slow", desc: "Full thoughts & unhurried visuals" },
];

const RATIO_OPTIONS: { id: VideoAspectRatio; label: string; sub: string }[] = [
  { id: "9:16", label: "9:16", sub: "Vertical" },
  { id: "16:9", label: "16:9", sub: "Wide" },
];

export default function EditsSettingsSheet({
  open,
  onClose,
  anchorRef,
  busy = false,
  studioMode,
  format,
  setFormat,
  autoEditTemplate,
  setAutoEditTemplate,
  cuttingPace = "fast",
  setCuttingPace,
  thinkingEffort = "low",
  setThinkingEffort,
  engine = "gemini",
  setEngine,
  timing,
  setTiming,
  aspectRatio,
  setAspectRatio,
  voice,
  setVoice,
  voiceEnabled,
  setVoiceEnabled,
  soundEffectsEnabled = true,
  setSoundEffectsEnabled,
  isInternetEnabled = false,
  setIsInternetEnabled,
  hasUploadedAudio = false,
  onOpenTemplateHouse,
}: EditsSettingsSheetProps) {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [voiceSearch, setVoiceSearch] = useState("");
  const [dropupStyle, setDropupStyle] = useState<React.CSSProperties | null>(null);

  const isAdmin = useAppStore(
    (state: any) => Boolean(state?.isAdmin) || state?.userProfile?.role === "admin"
  );

  useEffect(() => {
    if (!open) setOpenDropdown(null);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const computePos = () => {
      const vpW = window.visualViewport?.width || window.innerWidth;
      const vpH = window.visualViewport?.height || window.innerHeight;
      const width = Math.min(460, Math.max(296, vpW - 16));
      const rect = anchorRef?.current?.getBoundingClientRect?.();

      if (rect && rect.top > 80) {
        const left = Math.max(8, Math.min(rect.left, vpW - width - 8));
        const bottom = Math.max(12, vpH - rect.top + 10);
        setDropupStyle({
          position: "fixed",
          left: `${left}px`,
          bottom: `${bottom}px`,
          width: `${width}px`,
        });
      } else {
        const left = Math.max(8, (vpW - width) / 2);
        setDropupStyle({
          position: "fixed",
          left: `${left}px`,
          bottom: "84px",
          width: `${width}px`,
        });
      }
    };

    computePos();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (openDropdown) setOpenDropdown(null);
        else onClose();
      }
    };
    window.addEventListener("resize", computePos, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", computePos);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, anchorRef, onClose, openDropdown]);

  const availableEngines = useMemo(
    () =>
      ENGINE_OPTIONS.filter(
        (e: any) => !e.comingSoon && e.status !== "coming_soon"
      ),
    []
  );

  const filteredVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    if (!q) return VOICE_OPTIONS;
    return VOICE_OPTIONS.filter(
      (v) =>
        String(v.characterName || "").toLowerCase().includes(q) ||
        String(v.persona || "").toLowerCase().includes(q) ||
        String(v.label || "").toLowerCase().includes(q) ||
        String(v.name || "").toLowerCase().includes(q)
    );
  }, [voiceSearch]);

  if (!open) return null;

  const isAutoEdit = studioMode === "autoEdit";
  const currentFormatObj =
    FORMAT_OPTIONS.find((f) => f.id === format) || FORMAT_OPTIONS[0];
  const currentAutoEditTpl =
    AUTO_EDIT_TEMPLATE_OPTIONS.find((t) => t.id === autoEditTemplate) ||
    AUTO_EDIT_TEMPLATE_OPTIONS[0];
  const currentEngine =
    availableEngines.find((e) => e.id === engine) || availableEngines[0] || ENGINE_OPTIONS[0];
  const currentPace =
    PACE_OPTIONS.find((p) => p.id === cuttingPace) || PACE_OPTIONS[0];
  const currentTimingObj =
    TIMING_OPTIONS.find((t) => t.id === timing) || TIMING_OPTIONS[0];
  const currentRatio =
    RATIO_OPTIONS.find((r) => r.id === aspectRatio) || RATIO_OPTIONS[0];
  const activeVoiceObj =
    VOICE_OPTIONS.find((v) => v.id === voice) || VOICE_OPTIONS[0];

  const content = (
    <>
      <div
        className="fixed inset-0 z-[105] bg-black/25"
        onClick={() => {
          if (openDropdown) setOpenDropdown(null);
          else onClose();
        }}
        aria-hidden="true"
      />
      <section
        role="dialog"
        aria-modal="false"
        aria-label="Edits studio settings"
        style={dropupStyle || undefined}
        className="z-[110] flex flex-col overflow-visible rounded-2xl border border-[#D5FF40]/30 bg-gradient-to-b from-[#1B2030] via-[#121623] to-[#0C0F18] font-['Inter',system-ui,sans-serif] text-white antialiased shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_24px_64px_rgba(0,0,0,0.92),0_0_28px_rgba(213,255,64,0.08)] backdrop-blur-2xl"
      >
        {/* Header: Single row with Title + Done + Close */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 rounded-t-2xl border-b border-white/[0.08] bg-white/[0.02] px-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="font-['Space_Grotesk','Inter',sans-serif] text-[14px] font-bold tracking-[-0.015em] text-white">
              Studio Settings
            </h2>
            <span className="rounded-md border border-white/[0.09] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-300">
              {isAutoEdit ? "Z Editor" : "Z Animator"}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-7 items-center rounded-lg border border-[#F0FF9E]/70 bg-gradient-to-b from-[#EBFF80] via-[#D5FF40] to-[#98C90E] px-3 text-[12px] font-extrabold tracking-tight text-[#08090C] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_0_#5D7D05] hover:brightness-105 active:translate-y-[1px] transition-all cursor-pointer"
            >
              Done
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.09] bg-white/[0.04] text-white/60 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-3.5 space-y-3.5">
          {/* ROW 1: Format/Template | Engine | Duration/Pace (localized floating drop-ups) */}
          <div className="grid grid-cols-3 gap-2">
            {/* Column 1: Format (Z Animator) or Template (Z Editor) */}
            <div className="relative">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                {isAutoEdit ? "Style" : "Format"}
              </div>
              <button
                type="button"
                disabled={busy}
                aria-expanded={openDropdown === "format"}
                onClick={() =>
                  setOpenDropdown((prev) => (prev === "format" ? null : "format"))
                }
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  openDropdown === "format"
                    ? "border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white"
                    : "border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45"
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <LayoutGrid size={13} className="shrink-0 text-[#D5FF40]" />
                  <span className="truncate text-[12.5px] font-medium tracking-[-0.01em]">
                    {isAutoEdit
                      ? currentAutoEditTpl?.shortLabel || currentAutoEditTpl?.label
                      : currentFormatObj?.shortLabel || currentFormatObj?.label}
                  </span>
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 text-white/55 transition-transform duration-150 ${
                    openDropdown === "format" ? "text-[#D5FF40]" : "rotate-180"
                  }`}
                />
              </button>

              {openDropdown === "format" && (
                <div className="absolute bottom-full left-0 mb-1.5 z-40 w-64 rounded-xl border border-[#2E3448] bg-[#0E121E]/[.98] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl">
                  <div className="custom-scrollbar max-h-60 overflow-y-auto space-y-0.5">
                    {(isAutoEdit ? AUTO_EDIT_TEMPLATE_OPTIONS : FORMAT_OPTIONS).map(
                      (opt: any) => {
                        const active = isAutoEdit
                          ? autoEditTemplate === opt.id
                          : format === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (isAutoEdit) setAutoEditTemplate(opt.id);
                              else setFormat(opt.id);
                              setOpenDropdown(null);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                              active
                                ? "bg-[#D5FF40]/[0.14] text-white"
                                : "text-white/75 hover:bg-white/[0.06] hover:text-white"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                                style={{ background: opt.swatch || "#D5FF40" }}
                              />
                              <span className="min-w-0">
                                <span className="block truncate text-[12.5px] font-semibold leading-tight">
                                  {opt.label}
                                </span>
                                {opt.desc && (
                                  <span className="block truncate text-[11px] text-slate-400">
                                    {opt.desc}
                                  </span>
                                )}
                              </span>
                            </span>
                            {active && <Check size={13} className="shrink-0 text-[#D5FF40]" />}
                          </button>
                        );
                      }
                    )}
                  </div>
                  {!isAutoEdit && onOpenTemplateHouse && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenDropdown(null);
                        onClose();
                        onOpenTemplateHouse();
                      }}
                      className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D5FF40]/30 bg-[#D5FF40]/[0.08] py-1.5 text-[11.5px] font-bold text-[#D5FF40] hover:bg-[#D5FF40]/15 cursor-pointer"
                    >
                      <Sparkles size={12} />
                      <span>Browse Template House</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Column 2: AI Engine */}
            <div className="relative">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Engine
              </div>
              <button
                type="button"
                disabled={busy || !setEngine}
                aria-expanded={openDropdown === "engine"}
                onClick={() =>
                  setOpenDropdown((prev) => (prev === "engine" ? null : "engine"))
                }
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  openDropdown === "engine"
                    ? "border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white"
                    : "border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45"
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Brain size={13} className="shrink-0 text-[#D5FF40]" />
                  <span className="truncate text-[12.5px] font-medium tracking-[-0.01em]">
                    {(currentEngine as any)?.userLabel || currentEngine?.label}
                  </span>
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 text-white/55 transition-transform duration-150 ${
                    openDropdown === "engine" ? "text-[#D5FF40]" : "rotate-180"
                  }`}
                />
              </button>

              {openDropdown === "engine" && setEngine && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 w-72 rounded-xl border border-[#2E3448] bg-[#0E121E]/[.98] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl space-y-1">
                  {availableEngines.map((eng: any) => {
                    const active = currentEngine?.id === eng.id;
                    const costBadge = eng.userBadge || eng.subLabel;
                    const isCostly = /expensive|cost|premium/i.test(`${costBadge} ${eng.userDesc || eng.desc}`);
                    return (
                      <button
                        key={eng.id}
                        type="button"
                        title={isAdmin && eng.modelTag ? `Internal engine: ${eng.modelTag}` : undefined}
                        onClick={() => {
                          setEngine(eng.id);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                          active
                            ? "bg-[#D5FF40]/[0.14] text-white"
                            : "text-white/80 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        <span className="flex min-w-0 items-start gap-2">
                          <Brain
                            size={14}
                            className="mt-0.5 shrink-0"
                            style={{ color: eng.badgeColor || "#D5FF40" }}
                          />
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[12.5px] font-semibold leading-tight text-white">
                                {eng.userLabel || eng.label}
                              </span>
                              {costBadge && (
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold leading-none ${
                                    isCostly
                                      ? "bg-amber-400/15 text-amber-300 border border-amber-400/30"
                                      : "bg-emerald-400/15 text-emerald-300 border border-emerald-400/30"
                                  }`}
                                >
                                  {costBadge}
                                </span>
                              )}
                            </span>
                            {(eng.userDesc || eng.desc) && (
                              <span className="mt-0.5 block text-[11px] leading-snug text-slate-400">
                                {eng.userDesc || eng.desc}
                              </span>
                            )}
                          </span>
                        </span>
                        {active && <Check size={13} className="mt-0.5 shrink-0 text-[#D5FF40]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Column 3: Duration (Z Animator) or Pace (Z Editor) */}
            <div className="relative">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                {isAutoEdit ? "Pace" : "Duration"}
              </div>
              <button
                type="button"
                disabled={busy || (!isAutoEdit && hasUploadedAudio)}
                aria-expanded={openDropdown === "third"}
                onClick={() =>
                  setOpenDropdown((prev) => (prev === "third" ? null : "third"))
                }
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  openDropdown === "third"
                    ? "border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white"
                    : "border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45"
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  {isAutoEdit ? (
                    <Activity size={13} className="shrink-0 text-[#D5FF40]" />
                  ) : (
                    <Clock size={13} className="shrink-0 text-[#D5FF40]" />
                  )}
                  <span className="truncate text-[12.5px] font-medium tracking-[-0.01em]">
                    {isAutoEdit
                      ? currentPace.label
                      : hasUploadedAudio
                        ? "Audio"
                        : currentTimingObj?.label || timing}
                  </span>
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 text-white/55 transition-transform duration-150 ${
                    openDropdown === "third" ? "text-[#D5FF40]" : "rotate-180"
                  }`}
                />
              </button>

              {openDropdown === "third" && (
                <div className="absolute bottom-full right-0 mb-1.5 z-40 w-52 rounded-xl border border-[#2E3448] bg-[#0E121E]/[.98] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl space-y-0.5">
                  {isAutoEdit
                    ? PACE_OPTIONS.map((p) => {
                        const active = cuttingPace === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setCuttingPace?.(p.id);
                              setOpenDropdown(null);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                              active
                                ? "bg-[#D5FF40]/[0.14] text-white"
                                : "text-white/75 hover:bg-white/[0.06] hover:text-white"
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="block text-[12.5px] font-semibold leading-tight">
                                {p.label}
                              </span>
                              <span className="block text-[11px] text-slate-400">
                                {p.desc}
                              </span>
                            </span>
                            {active && <Check size={13} className="shrink-0 text-[#D5FF40]" />}
                          </button>
                        );
                      })
                    : TIMING_OPTIONS.map((tm) => {
                        const active = timing === tm.id;
                        return (
                          <button
                            key={tm.id}
                            type="button"
                            onClick={() => {
                              setTiming(tm.id);
                              setOpenDropdown(null);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition cursor-pointer ${
                              active
                                ? "bg-[#D5FF40] font-bold text-[#08090C]"
                                : "text-white/80 hover:bg-white/[0.06] hover:text-white"
                            }`}
                          >
                            <span className="text-[12.5px] font-semibold">{tm.label}</span>
                            {active && <Check size={12} className="shrink-0" />}
                          </button>
                        );
                      })}
                </div>
              )}
            </div>
          </div>

          {/* Thinking Depth (Z Animator only): Low (Lowest Cost) / Medium / High */}
          {!isAutoEdit && setThinkingEffort && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  Thinking Depth
                </span>
                <span className="text-[10.5px] font-medium text-slate-400">
                  {thinkingEffort === "low"
                    ? "Lowest Shorts cost"
                    : thinkingEffort === "medium"
                      ? "Balanced detail & cost"
                      : "Deepest reasoning · Higher cost"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.08] bg-[#0B0E17]/90 p-1">
                {(
                  [
                    { id: "low", label: "Low", sub: "Save ~60%" },
                    { id: "medium", label: "Medium", sub: "Balanced" },
                    { id: "high", label: "High", sub: "Max Detail" },
                  ] as const
                ).map((opt) => {
                  const active = thinkingEffort === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={busy}
                      onClick={() => setThinkingEffort(opt.id)}
                      className={`flex flex-col items-center justify-center rounded-lg px-2 py-1.5 text-center transition cursor-pointer disabled:opacity-45 ${
                        active
                          ? "bg-[#D5FF40] text-[#08090C] shadow-xs"
                          : "text-white/75 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      <span className="text-[12px] font-bold leading-tight">{opt.label}</span>
                      <span
                        className={`text-[9.5px] leading-tight mt-0.5 ${
                          active ? "text-[#08090C]/75 font-semibold" : "text-slate-400"
                        }`}
                      >
                        {opt.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ROW 2: Ratio | Sound Effects (SFX) | Web Search */}
          <div className={`grid gap-2 ${!isAutoEdit && setIsInternetEnabled ? "grid-cols-3" : "grid-cols-2"}`}>
            {/* Ratio localized drop-up */}
            <div className="relative">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Ratio
              </div>
              <button
                type="button"
                disabled={busy}
                aria-expanded={openDropdown === "ratio"}
                onClick={() =>
                  setOpenDropdown((prev) => (prev === "ratio" ? null : "ratio"))
                }
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  openDropdown === "ratio"
                    ? "border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white"
                    : "border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45"
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <RectangleVertical size={13} className="shrink-0 text-[#D5FF40]" />
                  <span className="truncate text-[12.5px] font-medium tracking-[-0.01em]">
                    {currentRatio.label}
                  </span>
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 text-white/55 transition-transform duration-150 ${
                    openDropdown === "ratio" ? "text-[#D5FF40]" : "rotate-180"
                  }`}
                />
              </button>

              {openDropdown === "ratio" && (
                <div className="absolute bottom-full left-0 mb-1.5 z-40 w-40 rounded-xl border border-[#2E3448] bg-[#0E121E]/[.98] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl space-y-0.5">
                  {RATIO_OPTIONS.map((r) => {
                    const active = aspectRatio === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setAspectRatio(r.id);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                          active
                            ? "bg-[#D5FF40]/[0.14] text-white"
                            : "text-white/75 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        <span className="text-[12.5px] font-semibold">
                          {r.label}{" "}
                          <span className="ml-1 text-[11px] font-normal text-slate-400">
                            {r.sub}
                          </span>
                        </span>
                        {active && <Check size={13} className="shrink-0 text-[#D5FF40]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* SFX Toggle */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Sound FX
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(soundEffectsEnabled)}
                disabled={busy || !setSoundEffectsEnabled}
                onClick={() => setSoundEffectsEnabled?.((prev) => !prev)}
                className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 transition cursor-pointer disabled:opacity-45 ${
                  soundEffectsEnabled
                    ? "border-[#D5FF40]/40 bg-[#D5FF40]/[0.09] text-white"
                    : "border-white/[0.09] bg-[#0B0E17]/90 text-slate-400 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-1.5 text-[12.5px] font-medium">
                  {soundEffectsEnabled ? (
                    <Volume2 size={13} className="text-[#D5FF40]" />
                  ) : (
                    <VolumeX size={13} className="text-slate-500" />
                  )}
                  <span>SFX</span>
                </span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-extrabold ${
                    soundEffectsEnabled
                      ? "bg-[#D5FF40] text-[#08090C]"
                      : "bg-white/[0.08] text-slate-400"
                  }`}
                >
                  {soundEffectsEnabled ? "ON" : "OFF"}
                </span>
              </button>
            </div>

            {/* Live Web Search Toggle (Z Animator) */}
            {!isAutoEdit && setIsInternetEnabled && (
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  Web Search
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(isInternetEnabled)}
                  disabled={busy}
                  onClick={() => setIsInternetEnabled((prev) => !prev)}
                  className={`flex min-h-[38px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 transition cursor-pointer disabled:opacity-45 ${
                    isInternetEnabled
                      ? "border-cyan-400/45 bg-cyan-500/[0.1] text-white"
                      : "border-white/[0.09] bg-[#0B0E17]/90 text-slate-400 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-[12.5px] font-medium">
                    <Globe
                      size={13}
                      className={isInternetEnabled ? "text-cyan-300" : "text-slate-500"}
                    />
                    <span className="truncate">Live</span>
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-extrabold ${
                      isInternetEnabled
                        ? "bg-cyan-300 text-[#08090C]"
                        : "bg-white/[0.08] text-slate-400"
                    }`}
                  >
                    {isInternetEnabled ? "ON" : "OFF"}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* ROW 3: Single Unified Voice Speaker row (Z Animator when no uploaded audio) */}
          {!isAutoEdit && !hasUploadedAudio && (
            <div className="border-t border-white/[0.08] pt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  Voice Speaker
                </span>
                {voiceEnabled && (
                  <span className="rounded-full border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-slate-300">
                    {activeVoiceObj.flag} {activeVoiceObj.characterName}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {/* Localized upward Voice Speaker picker */}
                <div className="relative min-w-0 flex-1">
                  {openDropdown === "voice" && (
                    <div className="absolute bottom-full left-0 mb-1.5 z-40 w-72 sm:w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#2E3448] bg-[#0E121E]/[.98] p-2 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-xl">
                      <input
                        type="text"
                        value={voiceSearch}
                        onChange={(e) => setVoiceSearch(e.target.value)}
                        placeholder="Search speaker (Indian, US, Hindi, Telugu, Kore…)"
                        className="mb-2 h-8 w-full rounded-lg border border-white/[0.1] bg-[#151A28] px-2.5 text-[12px] text-white placeholder:text-slate-500 outline-none focus:border-[#D5FF40]/50"
                      />
                      <div className="custom-scrollbar max-h-48 overflow-y-auto space-y-0.5">
                        {filteredVoices.slice(0, 50).map((v) => {
                          const active = voice === v.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => {
                                setVoiceEnabled(true);
                                setVoice(v.id);
                                setOpenDropdown(null);
                              }}
                              className={`flex min-h-[34px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] transition cursor-pointer ${
                                active
                                  ? "bg-[#D5FF40]/[0.14] font-semibold text-white"
                                  : "text-white/75 hover:bg-white/[0.06] hover:text-white"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span className="shrink-0 text-[13px]">{v.flag}</span>
                                <span className="truncate">
                                  {v.characterName || v.persona} ·{" "}
                                  <span className="font-normal text-slate-400">
                                    {v.label}
                                  </span>
                                </span>
                              </span>
                              {active && <Check size={12} className="shrink-0 text-[#D5FF40]" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    aria-expanded={openDropdown === "voice"}
                    onClick={() => {
                      if (!voiceEnabled) setVoiceEnabled(true);
                      setOpenDropdown((prev) => (prev === "voice" ? null : "voice"));
                    }}
                    className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left transition cursor-pointer ${
                      !voiceEnabled
                        ? "border-white/[0.07] bg-[#0B0E17]/60 text-slate-400 hover:border-white/20 hover:text-white"
                        : openDropdown === "voice"
                          ? "border-[#D5FF40]/60 bg-[#D5FF40]/[0.1] text-white"
                          : "border-white/[0.09] bg-[#0B0E17]/90 text-white hover:border-[#D5FF40]/45"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {voiceEnabled ? (
                        <Volume2 size={13} className="shrink-0 text-[#D5FF40]" />
                      ) : (
                        <VolumeX size={13} className="shrink-0 text-slate-500" />
                      )}
                      <span className="truncate text-[12.5px] font-medium">
                        {voiceEnabled ? (
                          <>
                            {activeVoiceObj.flag} {activeVoiceObj.characterName} ·{" "}
                            <span className="text-slate-400">{activeVoiceObj.label}</span>
                          </>
                        ) : (
                          "No Speech (tap to choose speaker)"
                        )}
                      </span>
                    </span>
                    <ChevronDown
                      size={13}
                      className={`shrink-0 text-white/55 transition-transform duration-150 ${
                        openDropdown === "voice" ? "text-[#D5FF40]" : "rotate-180"
                      }`}
                    />
                  </button>
                </div>

                {/* Crisp ON / OFF switch */}
                <div className="inline-flex h-[40px] shrink-0 items-center rounded-xl border border-white/[0.09] bg-[#080B12] p-1">
                  <button
                    type="button"
                    onClick={() => setVoiceEnabled(true)}
                    className={`h-full rounded-lg px-2.5 text-[11.5px] font-extrabold transition cursor-pointer ${
                      voiceEnabled
                        ? "bg-[#D5FF40] text-[#08090C]"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceEnabled(false);
                      if (openDropdown === "voice") setOpenDropdown(null);
                    }}
                    className={`h-full rounded-lg px-2.5 text-[11.5px] font-extrabold transition cursor-pointer ${
                      !voiceEnabled
                        ? "bg-white/[0.12] text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    OFF
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
}

