import React from "react";
import { Sparkles, X, Send, ChevronDown } from "lucide-react";
import Pip, { inferPipMoodFromContext } from "./Pip";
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
  stackedToolbar = false,
  noToolbarScroll = false,
  hideSelectedTemplateBadge = false,
  seamlessToolbar = false,
  hideStorytellerBanner = false,
  hidePip = false,
  compactContainer = false,
  inputAccessory,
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
  generatingStep,
  isInternetEnabled,
  setIsInternetEnabled,
  audioStyle,
  onOpenTemplateHouse,
  onOpenCapsuleLab,
}: StudioInputConsoleProps) {
  const consoleContainerRef = React.useRef<HTMLDivElement>(null);
  const fallbackTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const resolvedTextareaRef = (textareaRef as React.RefObject<HTMLTextAreaElement | null>) || fallbackTextareaRef;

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

  return (
    <div
      className={
        compactContainer
          ? "shrink-0 mt-auto relative z-20 px-0 pt-0.5 pb-0 bg-transparent"
          : "shrink-0 mt-auto relative z-20 px-2.5 sm:px-4 lg:px-8 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:pb-3 pt-1.5 lg:pt-2 bg-[#080A0F]/95 backdrop-blur-md border-t border-white/[0.06] overflow-visible"
      }
    >
      <div className={`${alignRight ? "ml-auto mr-0" : "mx-auto"} ${compactContainer ? "w-full max-w-[840px]" : "max-w-[780px]"}`}>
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

          {/* Minimal 3D Beveled Obsidian Input Dock */}
          <div className="relative rounded-2xl border border-white/[0.12] focus-within:border-[#c8f135]/55 bg-gradient-to-b from-[#171B26] via-[#11141E] to-[#0B0D14] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_16px_42px_rgba(0,0,0,0.75)] transition-colors overflow-hidden">
            {/* Subtle top specular rim highlight */}
            <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
            {/* Compact Single-Row Status Strip inside Chat Bar (Template 1-2 words + Uploaded Media) */}
            {studioMode === "create" &&
              ((!hideSelectedTemplateBadge && currentFormat) ||
                (!hideStorytellerBanner && audioVoiceoverName)) && (
                <div className="px-3 pt-1.5 flex items-center gap-1.5 flex-nowrap overflow-x-auto scrollbar-none">
                  {!hideSelectedTemplateBadge && currentFormat && (
                    <button
                      type="button"
                      onClick={onOpenTemplateHouse}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#161924] border border-[#D5FF40]/35 hover:border-[#D5FF40]/70 font-mono text-[10px] text-white transition cursor-pointer shrink-0 whitespace-nowrap"
                      title={`Template: ${currentFormat.label} (Click to switch)`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0 border border-white/25"
                        style={{ background: currentFormat.swatch }}
                      />
                      <span className="font-bold text-[#D5FF40]">
                        {currentFormat.shortLabel || currentFormat.label}
                      </span>
                    </button>
                  )}

                  {!hideStorytellerBanner && audioVoiceoverName && (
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
                  )}
                </div>
              )}
            {/* Script box — works in both Create (direct voiceover script) and Auto-Edit modes */}
            {showEditScript && (
              <div className="px-3.5 pt-2.5">
                <div className="rounded-[14px] border-2 border-dashed border-[#2A2E3D] bg-[#1C1F2B] p-2.5">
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
                        className="flex h-5 w-5 items-center justify-center rounded-md border border-white/10 bg-[#14161D] text-[#C0C2B8] hover:border-[#D5FF40]/40 hover:text-white transition cursor-pointer"
                      >
                        <ChevronDown size={12} />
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
                    className="w-full resize-y bg-transparent outline-none border-none text-[16px] sm:text-[13px] leading-[1.45] text-white placeholder:text-[#C0C2B8]/60 min-h-[60px] max-h-[140px]"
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

            {/* Hard Upload Limit Warning Banner (Max 60s / 40 MB in Z Animator) */}
            {studioMode === "create" && audioVoiceoverOverLimit && (
              <div className="w-full px-3.5 py-1.5 bg-rose-500/15 border-b border-rose-500/35 flex items-center justify-between gap-2 text-[11px] text-rose-200">
                <span className="font-semibold">
                  {audioVoiceoverDuration && audioVoiceoverDuration > 60.5
                    ? `Uploaded audio is ${Math.round(audioVoiceoverDuration)}s — Z Animator max limit is 60s. Please trim to 60s or less.`
                    : "Uploaded file exceeds Z Animator's 40 MB / 60s limit. Please choose a smaller file."}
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

            {/* Pipeline B Raw Video Input Limit Warning Banner (Max 3 minutes / 180s) */}
            {studioMode === "autoEdit" && editVideoDuration > 180.5 && (
              <div className="w-full px-3.5 py-1.5 bg-rose-500/15 border-b border-rose-500/35 flex items-center justify-between gap-2 text-[11px] text-rose-200">
                <span className="font-semibold">
                  Uploaded video is {Math.round(editVideoDuration)}s — Pipeline B max raw input is 3 minutes (180s). Please trim to 3 minutes or less.
                </span>
              </div>
            )}

            {/* Top: Text Input + Optional Pip + Clear button (+ Rectangular Generate button when stackedToolbar) */}
            <div className={stackedToolbar ? "px-2.5 sm:px-3 pt-2.5 pb-2 relative flex items-center gap-2" : seamlessToolbar ? "px-3 pt-2.5 pb-1 relative flex items-center gap-2" : "px-3 sm:px-3.5 pt-2.5 pb-2 relative flex items-center gap-2.5"}>
              {!hidePip && (
                <div
                  className="shrink-0 self-start pt-0.5"
                  title={
                    isGenerating || isGeneratingCode
                      ? "Zee is crafting your custom script & video..."
                      : input.trim().length > 0
                      ? "Zee is listening to your instruction..."
                      : "Hey, I’m Zee! Tell me your idea!"
                  }
                >
                  <Pip
                    mood={
                      isGenerating || isGeneratingCode
                        ? "writing"
                        : input.trim().length > 0
                        ? "listening"
                        : "idle"
                    }
                    size={32}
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
                  target.style.height = `${Math.min(target.scrollHeight, 104)}px`;
                }}
                placeholder={inputPlaceholder || (
                  audioVoiceoverName
                    ? "Add optional style or story prompt..."
                    : studioMode === "autoEdit"
                    ? "Add custom edit instructions (optional)..."
                    : format === "auto"
                    ? "Describe your video idea or paste dialogue..."
                    : `Describe your ${currentFormat?.shortLabel || currentFormat?.label || "video"} idea...`
                )}
                rows={seamlessToolbar ? 1 : 2}
                enterKeyHint="send"
                className={`w-full min-w-0 flex-1 resize-none bg-transparent outline-none border-none text-[16px] sm:text-[14px] leading-[1.4] text-white placeholder:text-[#C0C2B8]/65 ${seamlessToolbar ? "min-h-[40px] max-h-[112px] py-1" : "min-h-[48px] sm:min-h-[42px] max-h-[140px] py-1"} font-sans select-text`}
              />
              {input.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setInput("");
                    if (typeof window !== "undefined" && window.innerWidth >= 768) {
                      resolvedTextareaRef.current?.focus();
                    }
                  }}
                  title="Clear input"
                  className="shrink-0 p-1.5 rounded-full text-[#C0C2B8] hover:text-white hover:bg-[#1C1F2B] transition active:scale-95 cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}

              {stackedToolbar && (
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={
                    isGenerating ||
                    isGeneratingCode ||
                    (audioVoiceoverName
                      ? studioMode === "create" && audioVoiceoverOverLimit
                      : studioMode === "autoEdit"
                      ? (!editVideoFileRef.current && !editVideoName && !input.trim()) || editVideoDuration > 180.5
                      : !input.trim() && !editScript.trim() && !referenceImageName)
                  }
                  aria-label="Generate Reel"
                  className="h-10 sm:h-11 px-3 sm:px-3.5 rounded-xl bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] font-extrabold text-[12px] flex items-center justify-center gap-1.5 shadow-[0_0_18px_rgba(213,255,64,0.3)] disabled:opacity-40 disabled:shadow-none active:scale-[0.97] transition shrink-0 whitespace-nowrap cursor-pointer"
                >
                  {isGenerating || isGeneratingCode ? (
                    <>
                      <Sparkles size={13} className="shrink-0 animate-pulse" />
                      <span>{studioMode === "autoEdit" ? "Editing" : "Directing"}</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {audioVoiceoverName
                          ? "Direct"
                          : studioMode === "autoEdit"
                          ? "Edit"
                          : "Direct"}
                      </span>
                      <Send size={12} className="opacity-85 shrink-0" />
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Bottom Toolbar */}
            <div className={`${stackedToolbar ? "px-2.5 sm:px-3 py-2 bg-[#0B0E16]/90 border-t border-white/[0.07]" : seamlessToolbar ? "px-2.5 sm:px-3 pt-1 pb-2 bg-transparent" : "px-2.5 sm:px-3 py-2 bg-[#090B12]/90 border-t border-white/[0.07]"} flex items-center justify-between gap-2 flex-nowrap`}>
              <div className={stackedToolbar ? "min-w-0 flex-1 overflow-x-auto no-scrollbar" : noToolbarScroll ? "min-w-0 flex-1" : "min-w-0 flex-1 overflow-x-auto no-scrollbar"}>
                <ConsoleToolbarPills
                hideTimingPill={hideTimingPill}
                hideFormatPill={hideFormatPill}
                hideEnginePill={hideEnginePill}
                hideSfxPill={hideSfxPill}
                hideScriptPill={hideScriptPill}
                solidPills={stackedToolbar}
                noToolbarScroll={stackedToolbar ? false : noToolbarScroll}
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

              {/* Right: Vibrant Generate Button (standard inline mode when not stackedToolbar) */}
              {!stackedToolbar && (
              <button
                type="button"
                onClick={handleSend}
                disabled={
                  isGenerating ||
                  isGeneratingCode ||
                  (audioVoiceoverName
                    ? studioMode === "create" && audioVoiceoverOverLimit
                    : studioMode === "autoEdit"
                    ? (!editVideoFileRef.current && !editVideoName && !input.trim()) || editVideoDuration > 180.5
                    : !input.trim() && !editScript.trim() && !referenceImageName)
                }
                aria-label="Generate Reel"
                className="h-9 px-3.5 sm:px-4 rounded-xl bg-gradient-to-b from-[#dcff57] to-[#b2db1d] hover:from-[#e4ff73] hover:to-[#bce426] text-[#090B0E] font-bold text-[12px] sm:text-[13px] flex items-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_18px_rgba(200,241,53,0.28)] disabled:opacity-40 disabled:shadow-none hover:scale-[1.02] active:scale-[0.97] transition shrink-0 ml-auto cursor-pointer"
              >
                {!hidePip ? (
                  <div className="hidden sm:block shrink-0">
                    <Pip
                      mood={
                        isGenerating || isGeneratingCode
                          ? inferPipMoodFromContext(generatingStep, "writing")
                          : studioMode === "autoEdit" && editVideoName
                          ? "listening"
                          : input.trim().length > 100
                          ? "thinking"
                          : input.trim().length > 0
                          ? isInternetEnabled
                            ? "reading"
                            : "listening"
                          : activePopover !== null
                          ? "thinking"
                          : "idle"
                      }
                      size={18}
                      interactive={false}
                    />
                  </div>
                ) : (
                  <Sparkles size={13} className="shrink-0" />
                )}
                {isGenerating || isGeneratingCode ? (
                  <span>{studioMode === "autoEdit" ? "Editing..." : "Directing..."}</span>
                ) : (
                  <>
                    <span>
                      {audioVoiceoverName
                        ? "Generate"
                        : studioMode === "autoEdit"
                        ? "Auto-Edit"
                        : "Generate"}
                    </span>
                    <Send size={12} className="opacity-80 ml-0.5" />
                  </>
                )}
              </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
