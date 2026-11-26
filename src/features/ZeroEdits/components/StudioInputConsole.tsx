import React from "react";
import { ArrowRight, Check, Loader2, Plus, Sparkles, X } from "lucide-react";
import Pip from "./Pip";
import {
  type AutoEditTemplateId,
  type EngineType,
  type FormatType,
  type TimingType,
  type VoiceType,
  type VideoAspectRatio,
} from "../types";
import { ConsolePopovers } from "./console/ConsolePopovers";
import { ConsoleModeSwitch } from "./console/ConsoleModeSwitch";
import { ConsoleStorytellerBanner } from "./console/ConsoleStorytellerBanner";
import { ConsoleToolbarPills } from "./console/ConsoleToolbarPills";

export interface StudioInputConsoleProps {
  inputPlaceholder?: string;
  alignRight?: boolean;
  hideModeSwitch?: boolean;
  hideTimingPill?: boolean;
  hideFormatPill?: boolean;
  hideEnginePill?: boolean;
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
  hideTimingPill = false,
  hideFormatPill = false,
  hideEnginePill = false,
  hideSfxPill = false,
  hideScriptPill = false,
  hideStorytellerBanner = false,
  hidePip = false,
  compactContainer = false,
  inputAccessory,
  leadingPills,
  referencePillLabel,
  composerAccessory,
  activePopover,
  setActivePopover,
  studioMode,
  setStudioMode,
  autoEditTemplate,
  setAutoEditTemplate,
  cuttingPace = "fast",
  setCuttingPace,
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
  soundEffectsEnabled,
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
  referenceImageUrl,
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
  input,
  setInput,
  textareaRef,
  handleSend,
  isGenerating,
  isGeneratingCode,
  isInternetEnabled,
  setIsInternetEnabled,
  onOpenTemplateHouse,
  onOpenCapsuleLab,
}: StudioInputConsoleProps) {
  const consoleContainerRef = React.useRef<HTMLDivElement>(null);
  const fallbackTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const resolvedTextareaRef =
    (textareaRef as React.RefObject<HTMLTextAreaElement | null>) || fallbackTextareaRef;

  const ensureVisibleAboveKeyboard = React.useCallback((el: HTMLElement | null) => {
    if (!el || typeof window === "undefined" || window.innerWidth >= 1024) return;
    const nudge = () => {
      try {
        el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      } catch {}
    };
    window.requestAnimationFrame(nudge);
    window.setTimeout(nudge, 220);
  }, []);

  const isBusy = Boolean(isGenerating || isGeneratingCode);
  const isSendDisabled =
    isBusy ||
    (audioVoiceoverName
      ? studioMode === "create" && audioVoiceoverOverLimit
      : studioMode === "autoEdit"
      ? (!editVideoFileRef?.current && !editVideoName && !input.trim()) || editVideoDuration > 180.5
      : !input.trim() && !editScript.trim() && !referenceImageName && !leadingPills && !inputAccessory);

  const buttonLabel = isBusy
    ? studioMode === "autoEdit"
      ? "Editing..."
      : "Generating..."
    : studioMode === "autoEdit"
    ? "Auto-Edit"
    : "Generate";

  return (
    <div
      className={
        compactContainer
          ? "shrink-0 mt-auto relative z-20 px-0 pt-0.5 pb-0 bg-transparent"
          : "shrink-0 mt-auto relative z-20 px-2.5 sm:px-4 lg:px-6 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:pb-3 pt-1.5 lg:pt-2 bg-[#080A0F]/95 backdrop-blur-md border-t border-white/[0.06] overflow-visible"
      }
    >
      <div
        className={`${alignRight ? "ml-auto mr-0" : "mx-auto"} ${
          compactContainer ? "w-full max-w-[880px]" : "w-full max-w-[860px]"
        }`}
      >
        <div ref={consoleContainerRef} className="relative">
          {/* Popovers (Format, Engine, Timing, Voice) */}
          <ConsolePopovers
            anchorContainerRef={consoleContainerRef}
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            studioMode={studioMode}
            autoEditTemplate={autoEditTemplate}
            setAutoEditTemplate={setAutoEditTemplate}
            engine={engine}
            setEngine={setEngine}
            format={format}
            setFormat={setFormat}
            timing={timing}
            setTiming={setTiming}
            voice={voice}
            setVoice={setVoice}
            voiceEnabled={voiceEnabled}
            setVoiceEnabled={setVoiceEnabled}
            onOpenTemplateHouse={onOpenTemplateHouse}
          />

          {/* Mode Switch + Z Editor Pace Selector above chat bar */}
          {!hideModeSwitch && (
            <ConsoleModeSwitch
              studioMode={studioMode}
              setStudioMode={setStudioMode}
              onClearPopover={() => setActivePopover(null)}
              cuttingPace={cuttingPace}
              setCuttingPace={setCuttingPace}
              onOpenTemplateHouse={onOpenTemplateHouse}
              onOpenCapsuleLab={onOpenCapsuleLab}
              selectedTemplateLabel={currentFormat?.shortLabel || currentFormat?.label}
            />
          )}

          {/* 3D Beveled Obsidian Chat Box (matches Landing Quick Bar craft) */}
          <div className="relative rounded-2xl border border-white/[0.15] border-b-white/[0.06] focus-within:border-[#D5FF40]/50 bg-gradient-to-b from-[#1B202C] via-[#12151E] to-[#0A0C12] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_-2px_0_rgba(0,0,0,0.65),0_20px_54px_rgba(0,0,0,0.85),0_0_24px_rgba(213,255,64,0.08)] transition-colors overflow-hidden">
            {/* Top specular glass rim */}
            <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />

            {/* Optional Attached Voiceover Preview Strip */}
            {studioMode === "create" && !hideStorytellerBanner && audioVoiceoverName && (
              <div className="mb-1.5 px-1 flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar">
                <ConsoleStorytellerBanner
                  inline
                  studioMode={studioMode}
                  format={format}
                  audioVoiceoverName={audioVoiceoverName}
                  audioVoiceoverUrl={audioVoiceoverUrl}
                  audioVoiceoverDuration={audioVoiceoverDuration}
                  audioVoiceoverPlaying={audioVoiceoverPlaying}
                  toggleAudioVoiceoverPreview={toggleAudioVoiceoverPreview}
                  handleClearAudioVoiceover={handleClearAudioVoiceover}
                  audioFileInputRef={audioFileInputRef}
                  audioPreviewAudioRef={audioPreviewAudioRef}
                  referenceImageName={referenceImageName}
                  referenceImageUrl={referenceImageUrl}
                  handleClearReferenceImage={handleClearReferenceImage}
                  referenceImageInputRef={referenceImageInputRef}
                />
              </div>
            )}

            {/* Collapsible Optional Script Drawer */}
            {showEditScript && (
              <div className="mb-2">
                <div className="rounded-xl border border-dashed border-[#2A2E3D] bg-[#141722] p-2.5">
                  <div className="flex items-center justify-between px-1 pb-1.5">
                    <div className="mono text-[10px] uppercase tracking-widest text-[#C0C2B8] font-semibold">
                      Pipeline B Script — AI matches speech to this
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveHeaderTab("script")}
                        className="mono text-[10px] font-bold text-[#D5FF40] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles size={11} /> Browse Script Cards
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowEditScript(false)}
                        title="Collapse script box"
                        aria-label="Collapse script box"
                        className="flex h-5 w-5 items-center justify-center rounded-md border border-white/10 bg-[#0E1017] text-[#C0C2B8] hover:border-[#D5FF40]/40 hover:text-white transition cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  </div>
                  <textarea
                    value={editScript}
                    onChange={(e) => setEditScript(e.target.value)}
                    onFocus={(e) => {
                      setActivePopover(null);
                      ensureVisibleAboveKeyboard(consoleContainerRef.current || e.currentTarget);
                    }}
                    placeholder="Paste the script you spoke (optional). Pipeline B cuts pauses & filler words, keeping matching speech."
                    rows={3}
                    className="w-full resize-y bg-transparent outline-none border-none text-[15px] sm:text-[13px] leading-[1.45] text-white placeholder:text-[#C0C2B8]/60 min-h-[56px] max-h-[130px]"
                  />
                  {editScript.trim() && (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => setEditScript("")}
                        className="mono text-[10px] text-[#C0C2B8] hover:text-[#D5FF40] font-semibold transition cursor-pointer"
                      >
                        Clear script
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Hard Upload Limit Warning Banners */}
            {studioMode === "create" && audioVoiceoverOverLimit && (
              <div className="mb-1.5 rounded-xl px-3 py-1.5 bg-rose-500/15 border border-rose-500/35 flex items-center justify-between gap-2 text-[11px] text-rose-200">
                <span className="font-semibold">
                  {audioVoiceoverDuration && audioVoiceoverDuration > 60.5
                    ? `Uploaded audio is ${Math.round(audioVoiceoverDuration)}s — max limit is 60s.`
                    : "Uploaded file exceeds 40 MB / 60s limit."}
                </span>
                <button
                  type="button"
                  onClick={handleClearAudioVoiceover}
                  className="shrink-0 px-2 py-0.5 rounded-full bg-rose-500/25 hover:bg-rose-500/40 text-rose-100 mono text-[10px] font-bold transition cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}

            {studioMode === "autoEdit" && editVideoDuration > 180.5 && (
              <div className="mb-1.5 rounded-xl px-3 py-1.5 bg-rose-500/15 border border-rose-500/35 flex items-center justify-between gap-2 text-[11px] text-rose-200">
                <span className="font-semibold">
                  Uploaded video is {Math.round(editVideoDuration)}s — max raw input is 3 minutes (180s).
                </span>
              </div>
            )}

            {/* MAIN 2-COLUMN COMPOSER: Left (Prompt Input on Top + Scrollable Pills Underneath) | Right (Big 3D Generate Button) */}
            <div className="flex items-stretch gap-2">
              {/* LEFT COLUMN */}
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
                {/* Top Row: Clean Prompt Input (+ inline Plus upload trigger in ZeroEdits) */}
                <div className="flex min-h-[44px] sm:min-h-[46px] items-center gap-2 rounded-xl border border-white/[0.09] bg-black/40 px-2.5 py-1.5 transition focus-within:border-[#D5FF40]/45">
                  {!hideModeSwitch && (
                    <button
                      type="button"
                      onClick={() => {
                        setActivePopover(null);
                        if (studioMode === "autoEdit") {
                          editFileInputRef?.current?.click();
                        } else {
                          audioFileInputRef?.current?.click();
                        }
                      }}
                      title={
                        studioMode === "autoEdit"
                          ? editVideoName
                            ? `Uploaded video: ${editVideoName} (Click to replace)`
                            : "Upload raw talking video"
                          : audioVoiceoverName
                          ? `Uploaded audio: ${audioVoiceoverName} (Click to replace)`
                          : "Upload audio voiceover (max 60s)"
                      }
                      aria-label={
                        studioMode === "autoEdit" ? "Upload talking video" : "Upload audio"
                      }
                      className={`shrink-0 inline-flex items-center justify-center gap-1 rounded-lg border transition active:scale-95 cursor-pointer ${
                        studioMode === "autoEdit" && editVideoName
                          ? "h-7 px-2 border-emerald-400/55 bg-emerald-500/20 text-emerald-200 font-mono text-[10px] font-bold"
                          : studioMode === "create" && audioVoiceoverName
                          ? "h-7 px-2 border-sky-400/55 bg-sky-500/20 text-sky-200 font-mono text-[10px] font-bold"
                          : "size-7 border-white/[0.14] bg-[#171C28] text-[#D5FF40] hover:border-[#D5FF40]/60 hover:bg-[#1E2535]"
                      }`}
                    >
                      {studioMode === "autoEdit" && editVideoName ? (
                        <>
                          <Check size={12} className="text-emerald-300 shrink-0" />
                          <span>
                            {editVideoDuration ? `${Math.round(editVideoDuration)}s` : "Video"}
                          </span>
                        </>
                      ) : studioMode === "create" && audioVoiceoverName ? (
                        <>
                          <Check size={12} className="text-sky-300 shrink-0" />
                          <span>
                            {audioVoiceoverDuration ? `${Math.round(audioVoiceoverDuration)}s` : "Audio"}
                          </span>
                        </>
                      ) : (
                        <Plus size={15} strokeWidth={2.5} />
                      )}
                    </button>
                  )}

                  {!hidePip && (
                    <div
                      className="shrink-0"
                      title={
                        isBusy
                          ? "Zee is crafting your custom script & video..."
                          : input.trim().length > 0
                          ? "Zee is listening to your instruction..."
                          : "Hey, I’m Zee! Tell me your idea!"
                      }
                    >
                      <Pip
                        mood={
                          isBusy
                            ? "writing"
                            : input.trim().length > 0
                            ? "listening"
                            : "idle"
                        }
                        size={24}
                        interactive={true}
                      />
                    </div>
                  )}

                  {inputAccessory}

                  <textarea
                    ref={resolvedTextareaRef as React.RefObject<HTMLTextAreaElement>}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onFocus={(e) => {
                      setActivePopover(null);
                      ensureVisibleAboveKeyboard(consoleContainerRef.current || e.currentTarget);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                      if (e.key === "Escape") {
                        setActivePopover(null);
                      }
                    }}
                    onInput={(e) => {
                      const target = e.currentTarget;
                      target.style.height = "auto";
                      target.style.height = `${Math.min(target.scrollHeight, 92)}px`;
                    }}
                    placeholder={
                      inputPlaceholder ||
                      (audioVoiceoverName
                        ? "Add optional style or story prompt..."
                        : studioMode === "autoEdit"
                        ? "Add custom edit instructions (optional)..."
                        : format === "auto"
                        ? "Describe your video idea or paste dialogue..."
                        : `Describe your ${currentFormat?.shortLabel || currentFormat?.label || "video"} idea...`)
                    }
                    rows={1}
                    enterKeyHint="send"
                    className="w-full min-w-0 flex-1 resize-none bg-transparent outline-none border-none text-[15px] sm:text-[13.5px] leading-[1.4] text-white placeholder:text-white/40 min-h-[26px] max-h-[92px] py-0.5 font-sans select-text"
                  />

                  {input.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setInput("");
                        if (resolvedTextareaRef.current) {
                          resolvedTextareaRef.current.style.height = "auto";
                        }
                        if (typeof window !== "undefined" && window.innerWidth >= 768) {
                          resolvedTextareaRef.current?.focus();
                        }
                      }}
                      title="Clear input"
                      className="shrink-0 p-1 rounded-full text-white/55 hover:text-white hover:bg-white/10 transition active:scale-95 cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                {/* Bottom Row: Horizontally Scrollable Pills Strip Underneath */}
                <div className="relative min-w-0">
                  <div
                    onWheel={(e) => {
                      if (
                        Math.abs(e.deltaY) > Math.abs(e.deltaX) &&
                        e.currentTarget.scrollWidth > e.currentTarget.clientWidth
                      ) {
                        e.currentTarget.scrollLeft += e.deltaY;
                      }
                    }}
                    className="min-w-0 w-full overflow-x-auto no-scrollbar scroll-smooth touch-pan-x pr-3"
                  >
                    <ConsoleToolbarPills
                      hideTimingPill={hideTimingPill}
                      hideFormatPill={hideFormatPill}
                      hideEnginePill={hideEnginePill}
                      hideSfxPill={hideSfxPill}
                      hideScriptPill={hideScriptPill}
                      solidPills={true}
                      noToolbarScroll={true}
                      leadingPills={leadingPills}
                      referencePillLabel={referencePillLabel}
                      composerAccessory={composerAccessory}
                      studioMode={studioMode}
                      activePopover={activePopover}
                      setActivePopover={setActivePopover}
                      engine={engine}
                      format={format}
                      autoEditTemplate={autoEditTemplate}
                      currentFormat={currentFormat}
                      aspectRatio={aspectRatio}
                      setAspectRatio={setAspectRatio}
                      audioVoiceoverName={audioVoiceoverName}
                      audioVoiceoverDuration={audioVoiceoverDuration}
                      timing={timing}
                      voice={voice}
                      voiceEnabled={voiceEnabled}
                      soundEffectsEnabled={soundEffectsEnabled}
                      setSoundEffectsEnabled={setSoundEffectsEnabled}
                      isInternetEnabled={isInternetEnabled}
                      setIsInternetEnabled={setIsInternetEnabled}
                      audioFileInputRef={audioFileInputRef}
                      handleAudioVoiceoverFile={handleAudioVoiceoverFile}
                      handleClearAudioVoiceover={handleClearAudioVoiceover}
                      showInlineAudioClear={hideStorytellerBanner}
                      referenceImageName={referenceImageName}
                      referenceImageInputRef={referenceImageInputRef}
                      handleReferenceImageFile={handleReferenceImageFile}
                      handleClearReferenceImage={handleClearReferenceImage}
                      editFileInputRef={editFileInputRef}
                      editVideoName={editVideoName}
                      editVideoDuration={editVideoDuration}
                      handleEditVideoFile={handleEditVideoFile}
                      showEditScript={showEditScript}
                      setShowEditScript={setShowEditScript}
                      editScript={editScript}
                      onOpenTemplateHouse={onOpenTemplateHouse}
                    />
                  </div>
                  {/* Subtle right-edge fade hinting horizontal scroll when pills overflow */}
                  <div className="pointer-events-none absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-[#0E1119] to-transparent" />
                </div>
              </div>

              {/* RIGHT COLUMN: Full-Inner-Height Rectangular 3D Beveled Generate Button */}
              <button
                type="button"
                onClick={handleSend}
                disabled={isSendDisabled}
                aria-label={buttonLabel}
                style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                className="group relative inline-flex self-stretch min-w-[106px] sm:min-w-[152px] shrink-0 items-center justify-center gap-1.5 sm:gap-2 overflow-hidden rounded-xl border border-[#F0FF9E]/80 bg-gradient-to-b from-[#EBFF80] via-[#D5FF40] to-[#98C90E] px-3.5 sm:px-5 text-[12.5px] sm:text-[14.5px] font-extrabold tracking-[-0.015em] text-[#07090B] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.78),0_4px_0_#5D7D05,0_12px_30px_rgba(213,255,64,0.38)] transition-all duration-150 hover:brightness-105 hover:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.85),0_4px_0_#5D7D05,0_16px_38px_rgba(213,255,64,0.52)] active:translate-y-[2px] active:shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_2px_0_#5D7D05,0_6px_16px_rgba(213,255,64,0.28)] disabled:opacity-40 disabled:shadow-none disabled:hover:brightness-100 disabled:active:translate-y-0 cursor-pointer disabled:cursor-not-allowed"
              >
                {/* Subtle metallic sheen sweep */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[340%]"
                />
                {isBusy ? (
                  <Loader2 className="relative z-10 size-4 shrink-0 animate-spin text-[#07090B]" strokeWidth={2.5} />
                ) : (
                  <Sparkles className="relative z-10 size-4 shrink-0 text-[#07090B]" strokeWidth={2.4} />
                )}
                <span className="relative z-10 whitespace-nowrap">{buttonLabel}</span>
                {!isBusy && (
                  <ArrowRight
                    className="relative z-10 hidden sm:block size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                    strokeWidth={2.5}
                  />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
