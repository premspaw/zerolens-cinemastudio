import React, { useEffect, useRef, useState } from "react";
import {
  ChevronUp,
  FileText,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Mic,
  Pause,
  Play,
  Plus,
  Scissors,
  Settings2,
  Sparkles,
  X,
} from "lucide-react";
import Pip from "./Pip";
import {
  AUTO_EDIT_TEMPLATE_OPTIONS,
  FORMAT_OPTIONS,
  TIMING_OPTIONS,
  type AutoEditTemplateId,
  type EngineType,
  type FormatType,
  type TimingType,
  type VideoAspectRatio,
  type VoiceType,
} from "../types";
import EditsSettingsSheet from "./console/EditsSettingsSheet";

export interface StudioInputConsoleProps {
  inputPlaceholder?: string;
  alignRight?: boolean;
  hideModeSwitch?: boolean;
  hideTimingPill?: boolean;
  hideFormatPill?: boolean;
  hideEnginePill?: boolean;
  hideVoicePill?: boolean;
  hideSfxPill?: boolean;
  hideScriptPill?: boolean;
  stackedToolbar?: boolean;
  noToolbarScroll?: boolean;
  hideSelectedTemplateBadge?: boolean;
  seamlessToolbar?: boolean;
  hideStorytellerBanner?: boolean;
  hidePip?: boolean;
  compactContainer?: boolean;
  inputAccessory?: React.ReactNode;
  leadingPills?: React.ReactNode;
  referencePillLabel?: string;
  composerAccessory?: React.ReactNode;
  activePopover: "format" | "engine" | "timing" | "voice" | null;
  setActivePopover: React.Dispatch<
    React.SetStateAction<"format" | "engine" | "timing" | "voice" | null>
  >;
  studioMode: "create" | "autoEdit";
  setStudioMode: React.Dispatch<React.SetStateAction<"create" | "autoEdit">>;
  autoEditTemplate: AutoEditTemplateId;
  setAutoEditTemplate: (t: any) => void;
  cuttingPace?: "fast" | "normal" | "slow";
  setCuttingPace?: React.Dispatch<React.SetStateAction<"fast" | "normal" | "slow">>;
  thinkingEffort?: "low" | "medium" | "high";
  setThinkingEffort?: React.Dispatch<React.SetStateAction<"low" | "medium" | "high">>;
  engine?: EngineType;
  setEngine?: (e: EngineType) => void;
  format: FormatType;
  setFormat: (f: FormatType) => void;
  currentFormat: any;
  timing: TimingType;
  setTiming: (t: TimingType) => void;
  voice: VoiceType;
  setVoice: (v: VoiceType) => void;
  voiceEnabled: boolean;
  setVoiceEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  soundEffectsEnabled?: boolean;
  setSoundEffectsEnabled?: React.Dispatch<React.SetStateAction<boolean>>;
  aspectRatio: VideoAspectRatio;
  setAspectRatio: (r: VideoAspectRatio) => void;
  audioVoiceoverName: string | null;
  audioVoiceoverUrl: string | null;
  audioVoiceoverDuration: number;
  audioVoiceoverPlaying: boolean;
  audioVoiceoverOverLimit: boolean;
  toggleAudioVoiceoverPreview: () => void;
  handleClearAudioVoiceover: () => void;
  handleAudioVoiceoverFile: (file?: File) => void;
  audioPreviewAudioRef: React.RefObject<HTMLAudioElement | null>;
  audioFileInputRef: React.RefObject<HTMLInputElement | null>;
  referenceImageName: string | null;
  referenceImageUrl: string | null;
  handleClearReferenceImage: () => void;
  handleReferenceImageFile: (file?: File) => void;
  referenceImageInputRef: React.RefObject<HTMLInputElement | null>;
  showEditScript: boolean;
  setShowEditScript: React.Dispatch<React.SetStateAction<boolean>>;
  editScript: string;
  setEditScript: (v: string) => void;
  setActiveHeaderTab: (tab: any) => void;
  editVideoName: string | null;
  editVideoDuration: number;
  editFileInputRef: React.RefObject<HTMLInputElement | null>;
  editVideoFileRef: React.RefObject<File | null>;
  handleEditVideoFile: (file?: File) => void;
  /** Hand the currently attached video to the unified editor (Edit Table mode). */
  onOpenEditorWithVideo?: () => void;
  input: string;
  setInput: (v: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  handleSend: () => void;
  isGenerating: boolean;
  isGeneratingCode: boolean;
  generatingStep: string;
  isInternetEnabled: boolean;
  onOpenTemplateHouse?: () => void;
  onOpenCapsuleLab?: () => void;
  setIsInternetEnabled?: React.Dispatch<React.SetStateAction<boolean>>;
  audioStyle: string;
}

export default function StudioInputConsole({
  inputPlaceholder,
  alignRight = false,
  hideModeSwitch = false,
  hideScriptPill = false,
  hidePip = false,
  compactContainer = false,
  inputAccessory,
  leadingPills,
  referencePillLabel = "Style Ref",
  setActivePopover,
  studioMode,
  setStudioMode,
  autoEditTemplate,
  setAutoEditTemplate,
  cuttingPace = "fast",
  setCuttingPace,
  thinkingEffort = "low",
  setThinkingEffort,
  engine = "gemini",
  setEngine,
  format,
  setFormat,
  currentFormat,
  timing,
  setTiming,
  voice,
  setVoice,
  voiceEnabled,
  setVoiceEnabled,
  soundEffectsEnabled = true,
  setSoundEffectsEnabled,
  aspectRatio,
  setAspectRatio,
  audioVoiceoverName,
  audioVoiceoverUrl,
  audioVoiceoverDuration,
  audioVoiceoverPlaying,
  audioVoiceoverOverLimit,
  toggleAudioVoiceoverPreview,
  handleClearAudioVoiceover,
  handleAudioVoiceoverFile,
  audioPreviewAudioRef,
  audioFileInputRef,
  referenceImageName,
  handleClearReferenceImage,
  handleReferenceImageFile,
  referenceImageInputRef,
  showEditScript,
  setShowEditScript,
  editScript,
  setEditScript,
  setActiveHeaderTab,
  editVideoName,
  editVideoDuration,
  editFileInputRef,
  editVideoFileRef,
  handleEditVideoFile,
  onOpenEditorWithVideo,
  input,
  setInput,
  textareaRef,
  handleSend,
  isGenerating,
  isGeneratingCode,
  isInternetEnabled,
  setIsInternetEnabled,
  onOpenTemplateHouse,
}: StudioInputConsoleProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const settingsBtnRef = useRef<HTMLButtonElement | null>(null);
  const attachWrapRef = useRef<HTMLDivElement | null>(null);
  const consoleContainerRef = useRef<HTMLDivElement | null>(null);
  const fallbackTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resolvedTextareaRef =
    (textareaRef as React.RefObject<HTMLTextAreaElement | null>) || fallbackTextareaRef;

  useEffect(() => {
    if (!attachOpen) return undefined;
    const onOutside = (e: PointerEvent) => {
      if (attachWrapRef.current && !attachWrapRef.current.contains(e.target as Node)) {
        setAttachOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAttachOpen(false);
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [attachOpen]);

  const ensureVisibleAboveKeyboard = React.useCallback((el: HTMLElement | null) => {
    if (!el || typeof window === "undefined" || window.innerWidth >= 1024) return;
    const nudge = () => {
      try {
        el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      } catch {
        // ignore scroll error
      }
    };
    window.requestAnimationFrame(nudge);
    window.setTimeout(nudge, 220);
  }, []);

  const isBusy = Boolean(isGenerating || isGeneratingCode);
  const isAutoEdit = studioMode === "autoEdit";
  const isSendDisabled =
    isBusy ||
    (audioVoiceoverName
      ? !isAutoEdit && audioVoiceoverOverLimit
      : isAutoEdit
        ? (!editVideoFileRef?.current && !editVideoName && !input.trim()) ||
          editVideoDuration > 180.5
        : !input.trim() &&
          !editScript.trim() &&
          !referenceImageName &&
          !leadingPills &&
          !inputAccessory);

  const buttonLabel = isBusy
    ? isAutoEdit
      ? "Editing…"
      : "Working…"
    : isAutoEdit
      ? "Auto-Edit"
      : "Generate";

  const activeFormatObj =
    FORMAT_OPTIONS.find((f) => f.id === format) || FORMAT_OPTIONS[0];
  const activeAutoEditTpl =
    AUTO_EDIT_TEMPLATE_OPTIONS.find((t) => t.id === autoEditTemplate) ||
    AUTO_EDIT_TEMPLATE_OPTIONS[0];
  const activeTimingObj =
    TIMING_OPTIONS.find((t) => t.id === timing) || TIMING_OPTIONS[0];

  const mobileSettingsLabel = isAutoEdit
    ? `${activeAutoEditTpl?.shortLabel || activeAutoEditTpl?.label || "Auto"} · ${
        cuttingPace.charAt(0).toUpperCase() + cuttingPace.slice(1)
      }`
    : audioVoiceoverName
      ? "Audio"
      : activeTimingObj?.label || timing;

  const settingsSummaryLabel = isAutoEdit
    ? `${activeAutoEditTpl?.shortLabel || activeAutoEditTpl?.label || "Auto"} · ${
        cuttingPace.charAt(0).toUpperCase() + cuttingPace.slice(1)
      } · ${aspectRatio}`
    : `${activeFormatObj?.shortLabel || activeFormatObj?.label || "Auto"} · ${
        audioVoiceoverName ? "Audio" : activeTimingObj?.label || timing
      } · ${aspectRatio}`;

  const hasChips = Boolean(
    (!isAutoEdit && audioVoiceoverName) ||
      (!isAutoEdit && referenceImageName) ||
      (isAutoEdit && editVideoName) ||
      editScript.trim()
  );

  return (
    <div
      className={
        compactContainer
          ? "relative z-20 mt-auto shrink-0 bg-transparent px-0 pt-0.5 pb-0"
          : "relative z-20 mt-auto shrink-0 border-t border-white/[0.08] bg-[#0B0C0E]/95 backdrop-blur-xl px-2.5 sm:px-5 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
      }
    >
      {/* Hidden native file inputs & audio preview element */}
      <audio
        ref={audioPreviewAudioRef as React.RefObject<HTMLAudioElement>}
        src={audioVoiceoverUrl || undefined}
        className="hidden"
      />
      <input
        ref={audioFileInputRef as React.RefObject<HTMLInputElement>}
        type="file"
        accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.webm,.flac,.mp4,.mov,.m4v,.mkv"
        className="hidden"
        onChange={(e) => {
          handleAudioVoiceoverFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={referenceImageInputRef as React.RefObject<HTMLInputElement>}
        type="file"
        accept="image/*,video/*,.png,.jpg,.jpeg,.webp,.mp4,.mov,.webm,.m4v"
        className="hidden"
        onChange={(e) => {
          handleReferenceImageFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={editFileInputRef as React.RefObject<HTMLInputElement>}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          handleEditVideoFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <div
        ref={consoleContainerRef}
        className={`${alignRight ? "ml-auto mr-0" : "mx-auto"} w-full max-w-[780px] space-y-2`}
      >
        {/* Top Row: Single compact row — Simple Mode Tab + Templates + Settings */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 px-0.5 min-w-0">
          {/* Simple compact tab switch (anchored left so switching modes never shifts its position) */}
          <div className="flex min-w-0 items-center gap-1.5">
            {!hideModeSwitch && (
              <div
                role="tablist"
                aria-label="Edits studio mode"
                className="inline-flex h-8 shrink-0 items-center rounded-xl border border-white/[0.09] bg-[#11131B] p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isAutoEdit}
                  onClick={() => {
                    setStudioMode("create");
                    setActivePopover(null);
                  }}
                  className={`h-full rounded-lg px-2 sm:px-2.5 text-[11px] sm:text-[11.5px] font-bold transition cursor-pointer whitespace-nowrap ${
                    !isAutoEdit
                      ? "bg-[#D5FF40] text-[#08090C]"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Z Animator
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isAutoEdit}
                  onClick={() => {
                    setStudioMode("autoEdit");
                    setActivePopover(null);
                  }}
                  className={`h-full rounded-lg px-2 sm:px-2.5 text-[11px] sm:text-[11.5px] font-bold transition cursor-pointer whitespace-nowrap ${
                    isAutoEdit
                      ? "bg-[#D5FF40] text-[#08090C]"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Z Editor
                </button>
              </div>
            )}
            {leadingPills}
          </div>

          {/* Right controls: Templates (Z Animator only) + Compact Settings Pill (never stretches) */}
          <div className="ml-auto flex min-w-0 items-center gap-1.5">
            {!isAutoEdit && onOpenTemplateHouse && (
              <button
                type="button"
                onClick={onOpenTemplateHouse}
                title="Browse Template House (choose visual template)"
                className="inline-flex h-8 max-w-[108px] sm:max-w-none items-center gap-1 sm:gap-1.5 rounded-xl border border-[#D5FF40]/35 bg-[#131620] px-2 sm:px-2.5 text-[11px] sm:text-[11.5px] font-semibold text-white/90 hover:border-[#D5FF40]/70 hover:text-white transition cursor-pointer shrink-0"
              >
                <span
                  className="h-2 w-2 sm:h-2.5 sm:w-2.5 shrink-0 rounded-full border border-white/25"
                  style={{ background: activeFormatObj?.swatch || "#D5FF40" }}
                />
                <LayoutGrid size={12} className="hidden sm:block text-[#D5FF40] shrink-0" />
                <span className="truncate">
                  {format && format !== "auto"
                    ? activeFormatObj?.shortLabel || activeFormatObj?.label || "Templates"
                    : "Templates"}
                </span>
              </button>
            )}

            <button
              ref={settingsBtnRef}
              type="button"
              onClick={() => {
                setActivePopover(null);
                setAttachOpen(false);
                setSettingsOpen((prev) => !prev);
              }}
              aria-expanded={settingsOpen}
              className={`inline-flex h-8 shrink-0 max-w-[140px] sm:max-w-none items-center gap-1 sm:gap-1.5 rounded-xl border px-2 sm:px-2.5 text-[11px] sm:text-[12px] font-medium transition cursor-pointer ${
                settingsOpen
                  ? "border-[#D5FF40]/60 bg-[#D5FF40]/[0.12] text-white"
                  : "border-white/[0.1] bg-[#131620] text-white/80 hover:border-[#D5FF40]/45 hover:text-white"
              }`}
            >
              <Settings2 size={13} className="shrink-0 text-[#D5FF40]" />
              <span className="truncate sm:hidden">{mobileSettingsLabel}</span>
              <span className="hidden truncate sm:inline">{settingsSummaryLabel}</span>
              <ChevronUp
                size={12}
                className={`shrink-0 text-white/50 transition-transform ${
                  settingsOpen ? "rotate-180 text-[#D5FF40]" : ""
                }`}
              />
            </button>
          </div>
        </div>

        {/* Upload Limit Warnings */}
        {!isAutoEdit && audioVoiceoverOverLimit && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-[11.5px] text-rose-200">
            <span className="font-semibold">
              {audioVoiceoverDuration && audioVoiceoverDuration > 75.5
                ? `Uploaded audio is ${Math.round(audioVoiceoverDuration)}s — max limit is 75s (1m 15s).`
                : "Uploaded file exceeds 40 MB / 75s limit."}
            </span>
            <button
              type="button"
              onClick={handleClearAudioVoiceover}
              className="shrink-0 rounded-full bg-rose-500/25 px-2.5 py-0.5 text-[11px] font-bold text-rose-100 hover:bg-rose-500/40 cursor-pointer"
            >
              Remove
            </button>
          </div>
        )}

        {isAutoEdit && editVideoDuration > 180.5 && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-[11.5px] font-semibold text-rose-200">
            Uploaded video is {Math.round(editVideoDuration)}s — max raw input is 3 minutes (180s).
          </div>
        )}

        {/* Collapsible Script Drawer */}
        {showEditScript && (
          <div className="rounded-xl border border-white/[0.1] bg-[#121520] p-2.5">
            <div className="flex items-center justify-between px-1 pb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {isAutoEdit
                  ? "Running Script — AI aligns cuts to speech"
                  : "Exact Voiceover Script (Optional)"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveHeaderTab("script")}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D5FF40] hover:underline cursor-pointer"
                >
                  <Sparkles size={11} />
                  <span>Script Cards</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditScript(false)}
                  aria-label="Close script box"
                  className="grid h-6 w-6 place-items-center rounded-md border border-white/10 bg-[#0B0D14] text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            </div>
            <textarea
              value={editScript}
              onChange={(e) => setEditScript(e.target.value)}
              onFocus={(e) => {
                setSettingsOpen(false);
                ensureVisibleAboveKeyboard(consoleContainerRef.current || e.currentTarget);
              }}
              placeholder={
                isAutoEdit
                  ? "Paste the script you spoke (optional). Z Editor removes pauses & filler words cleanly."
                  : "Paste your exact voiceover script for direct, faster generation…"
              }
              rows={3}
              className="w-full resize-y bg-transparent text-[13.5px] leading-[1.45] text-white placeholder:text-slate-500 outline-none min-h-[56px] max-h-[130px]"
            />
            {editScript.trim() && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setEditScript("")}
                  className="text-[11px] font-semibold text-slate-400 hover:text-[#D5FF40] cursor-pointer"
                >
                  Clear script
                </button>
              </div>
            )}
          </div>
        )}

        {/* Attached File Chips */}
        {hasChips && (
          <div className="flex flex-wrap items-center gap-1.5">
            {!isAutoEdit && audioVoiceoverName && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 px-2.5 py-1 text-[12px] text-sky-100">
                <button data-zl-action="play"
                  type="button"
                  onClick={toggleAudioVoiceoverPreview}
                  aria-label={audioVoiceoverPlaying ? "Pause audio" : "Play audio"}
                  className="grid h-5 w-5 place-items-center rounded-md bg-sky-400/20 text-sky-200 hover:bg-sky-400/30 cursor-pointer"
                >
                  {audioVoiceoverPlaying ? <Pause size={10} /> : <Play size={10} />}
                </button>
                <span className="max-w-[160px] truncate font-medium">
                  {audioVoiceoverName}
                </span>
                {audioVoiceoverDuration > 0 && (
                  <span className="font-mono text-[11px] text-sky-300/80">
                    {Math.round(audioVoiceoverDuration)}s
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleClearAudioVoiceover}
                  aria-label="Remove audio"
                  className="ml-0.5 text-sky-200/70 hover:text-white cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            )}

            {!isAutoEdit && referenceImageName && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-400/35 bg-fuchsia-500/10 px-2.5 py-1 text-[12px] text-fuchsia-100">
                <ImageIcon size={12} className="shrink-0 text-fuchsia-300" />
                <span className="max-w-[160px] truncate font-medium">
                  {referenceImageName}
                </span>
                <button
                  type="button"
                  onClick={handleClearReferenceImage}
                  aria-label="Remove style reference"
                  className="ml-0.5 text-fuchsia-200/70 hover:text-white cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            )}

            {isAutoEdit && editVideoName && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 text-[12px] text-emerald-100">
                <Film size={12} className="shrink-0 text-emerald-300" />
                <span className="max-w-[180px] truncate font-medium">{editVideoName}</span>
                {editVideoDuration > 0 && (
                  <span className="font-mono text-[11px] text-emerald-300/80">
                    {Math.round(editVideoDuration)}s
                  </span>
                )}
                {onOpenEditorWithVideo && editVideoFileRef?.current && (
                  <button
                    type="button"
                    onClick={onOpenEditorWithVideo}
                    title="Open this video in the Edit Table timeline (same editor, different workspace)"
                    className="ml-0.5 inline-flex items-center gap-1 rounded-lg border border-emerald-300/40 bg-emerald-400/15 px-1.5 py-0.5 text-[10.5px] font-bold text-emerald-100 hover:bg-emerald-400/25 hover:text-white transition cursor-pointer shrink-0"
                  >
                    <Scissors size={10} className="shrink-0" />
                    <span>Edit Table</span>
                  </button>
                )}
              </div>
            )}

            {editScript.trim() && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5FF40]/35 bg-[#D5FF40]/10 px-2.5 py-1 text-[12px] text-[#EFFFAA]">
                <FileText size={12} className="shrink-0 text-[#D5FF40]" />
                <button
                  type="button"
                  onClick={() => setShowEditScript((prev) => !prev)}
                  className="font-medium hover:underline cursor-pointer"
                >
                  Script attached
                </button>
                <button
                  type="button"
                  onClick={() => setEditScript("")}
                  aria-label="Clear script"
                  className="ml-0.5 text-[#D5FF40]/70 hover:text-white cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Elevated Lime-Bordered Prompt Dock (matching AI Video Studio Composer) */}
        <div className="relative flex items-end gap-2 rounded-2xl border border-[#D5FF40]/35 bg-gradient-to-b from-[#1A1E2B] via-[#131620] to-[#0E1017] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_18px_48px_rgba(0,0,0,0.75),0_0_24px_rgba(213,255,64,0.07)] focus-within:border-[#D5FF40]/65 transition-colors">
          {/* + Attach Drop-up Trigger */}
          <div ref={attachWrapRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                setAttachOpen((prev) => !prev);
              }}
              aria-expanded={attachOpen}
              aria-label="Attach media or script"
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-2.5 text-[12px] font-semibold transition cursor-pointer ${
                attachOpen
                  ? "border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#D5FF40]"
                  : "border-white/[0.12] bg-[#161926] text-white/85 hover:border-[#D5FF40]/45 hover:text-white"
              }`}
            >
              <Plus size={14} className="stroke-[2.5] text-[#D5FF40]" />
              <span className="hidden sm:inline">Attach</span>
            </button>

            {attachOpen && (
              <div
                role="menu"
                className="absolute bottom-full left-0 mb-2.5 z-[95] w-60 rounded-2xl border border-[#2E3448] bg-[#141824] p-1.5 shadow-[0_18px_45px_rgba(0,0,0,0.92)] space-y-0.5"
              >
                <div className="px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  {isAutoEdit ? "Attach for Z Editor" : "Attach Media or Script"}
                </div>

                {isAutoEdit ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAttachOpen(false);
                      editFileInputRef.current?.click();
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-white/85 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                  >
                    <Film size={15} className="shrink-0 text-[#D5FF40]" />
                    <span>{editVideoName ? "Replace talking video" : "Raw talking video"}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAttachOpen(false);
                        audioFileInputRef.current?.click();
                      }}
                      className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-white/85 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                    >
                      <Mic size={15} className="shrink-0 text-[#D5FF40]" />
                      <span>Voiceover / Audio</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAttachOpen(false);
                        referenceImageInputRef.current?.click();
                      }}
                      className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-white/85 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                    >
                      <ImageIcon size={15} className="shrink-0 text-[#D5FF40]" />
                      <span>{referencePillLabel} (img / video)</span>
                    </button>
                  </>
                )}

                {!hideScriptPill && (
                  <>
                    <div className="my-1 h-px bg-white/[0.08]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAttachOpen(false);
                        setShowEditScript((prev) => !prev);
                      }}
                      className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-white/85 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                    >
                      <FileText size={15} className="shrink-0 text-[#D5FF40]" />
                      <span>{showEditScript ? "Hide script box" : "Paste / Edit script"}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {!hidePip && (
            <div className="hidden sm:flex shrink-0 self-center pb-1">
              <Pip
                mood={isBusy ? "writing" : input.trim().length > 0 ? "listening" : "idle"}
                size={22}
                interactive={true}
              />
            </div>
          )}

          {inputAccessory}

          {/* Taller Prompt Textarea */}
          <textarea
            ref={resolvedTextareaRef as React.RefObject<HTMLTextAreaElement>}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={(e) => {
              setSettingsOpen(false);
              setAttachOpen(false);
              ensureVisibleAboveKeyboard(consoleContainerRef.current || e.currentTarget);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (!isSendDisabled) handleSend();
              }
              if (e.key === "Escape") {
                setSettingsOpen(false);
                setAttachOpen(false);
              }
            }}
            onInput={(e) => {
              const target = e.currentTarget;
              target.style.height = "auto";
              target.style.height = `${Math.min(Math.max(target.scrollHeight, 54), 132)}px`;
            }}
            placeholder={
              inputPlaceholder ||
              (audioVoiceoverName
                ? "Add optional style or story prompt…"
                : isAutoEdit
                  ? "Add custom edit instructions (or attach raw talking video)…"
                  : format === "auto"
                    ? "Describe your video idea or paste dialogue…"
                    : `Describe your ${currentFormat?.shortLabel || currentFormat?.label || "video"} idea…`)
            }
            enterKeyHint="send"
            className="no-scrollbar max-h-[132px] min-h-[54px] sm:min-h-[58px] min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-1.5 text-[16px] sm:text-[14px] leading-[1.45] text-white placeholder-[#C0C2B8]/60 select-text touch-manipulation focus:outline-none"
          />

          {/* Tactile 3D Generate / Auto-Edit CTA Button (taller & narrower) */}
          <button data-zl-action="generate"
            type="button"
            onClick={handleSend}
            disabled={isSendDisabled}
            aria-label={buttonLabel}
            className="flex h-12 sm:h-[52px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-[#F0FF9E]/75 bg-gradient-to-b from-[#EBFF80] via-[#D5FF40] to-[#98C90E] px-3 sm:px-3.5 text-[#08090C] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_3px_0_#5D7D05,0_10px_24px_rgba(213,255,64,0.34)] transition-all hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_#5D7D05] cursor-pointer touch-manipulation disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isBusy ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <span className="text-[12px] font-black leading-none tracking-tight whitespace-nowrap">
                {buttonLabel}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Unified Settings Drop-Up Sheet */}
      <EditsSettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        anchorRef={settingsBtnRef}
        busy={isBusy}
        studioMode={studioMode}
        format={format}
        setFormat={setFormat}
        autoEditTemplate={autoEditTemplate}
        setAutoEditTemplate={setAutoEditTemplate}
        cuttingPace={cuttingPace}
        setCuttingPace={setCuttingPace}
        thinkingEffort={thinkingEffort}
        setThinkingEffort={setThinkingEffort}
        engine={engine}
        setEngine={setEngine}
        timing={timing}
        setTiming={setTiming}
        aspectRatio={aspectRatio}
        setAspectRatio={setAspectRatio}
        voice={voice}
        setVoice={setVoice}
        voiceEnabled={voiceEnabled}
        setVoiceEnabled={setVoiceEnabled}
        soundEffectsEnabled={soundEffectsEnabled}
        setSoundEffectsEnabled={setSoundEffectsEnabled}
        isInternetEnabled={isInternetEnabled}
        setIsInternetEnabled={setIsInternetEnabled}
        hasUploadedAudio={Boolean(audioVoiceoverName)}
        onOpenTemplateHouse={onOpenTemplateHouse}
      />
    </div>
  );
}
