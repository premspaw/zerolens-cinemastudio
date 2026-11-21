import React from "react";
import { Sparkles, X, Send, ChevronDown } from "lucide-react";
import Pip, { inferPipMoodFromContext } from "./Pip";
import {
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
  autoEditTemplate: "cutout" | "storyExplainer" | "auto" | "clay3d" | "motion3d" | "gallery";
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
          : "shrink-0 mt-auto relative z-20 px-2 sm:px-3 lg:px-8 pb-0 pt-1.5 lg:pt-2 bg-[#0A0B0E] lg:bg-[#0A0B0E]/95 border-t border-[#2A2E3D]/60 lg:border-[#2A2E3D]/35 overflow-visible"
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
              selectedTemplateLabel={currentFormat?.shortLabel || currentFormat?.label}
            />
          )}

          {/* Structured, Aligned Studio Input Console (Highlighted Dock) */}
          <div className="oks-chat-dock-highlight rounded-[20px] border-[1.5px] border-[#D5FF40]/75 bg-gradient-to-br from-[#1F2538] via-[#141827] to-[#101420] shadow-[0_0_24px_rgba(213,255,64,0.18),0_16px_42px_rgba(0,0,0,0.85)] transition-all overflow-hidden">
            {/* Top Luminous Phosphor Highlight Ribbon */}
            <div
              className="h-[2.5px] w-full"
              style={{
                background: "linear-gradient(90deg, #D5FF40 0%, #00FF87 55%, #ffdada 100%)",
              }}
            />
            {/* Selected Template Status Bar inside Chat Bar (Z Animator mode) */}
            {!hideSelectedTemplateBadge && studioMode === "create" && currentFormat && (
              <div className="px-3.5 pt-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onOpenTemplateHouse}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#161924] border border-[#D5FF40]/35 hover:border-[#D5FF40]/70 font-mono text-[10px] text-white transition cursor-pointer"
                  title="Click to switch template"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0 border border-white/25"
                    style={{ background: currentFormat.swatch }}
                  />
                  <span className="text-[#C0C2B8]">Template Selected:</span>
                  <span className="font-bold text-[#D5FF40]">{currentFormat.label}</span>
                </button>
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

            {/* Image Storyteller Controller Banner */}
            {!hideStorytellerBanner && (
              <ConsoleStorytellerBanner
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
                    ? "Add optional story direction, character details, or visual prompt..."
                    : studioMode === "autoEdit"
                    ? "Hey, I’m Zee! Add custom edit instructions (optional) — e.g. 'cut retakes & silences, 50/50 story explainer'"
                    : `Template selected: ${currentFormat?.label || "Paper Card"} — Type your prompt here to create your animation...`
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
                      ? !editVideoFileRef.current && !editVideoName && !input.trim()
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
            <div className={`${stackedToolbar ? "px-2.5 sm:px-3 py-2 bg-[#0D1018] border-t border-[#242938]" : seamlessToolbar ? "px-2.5 sm:px-3 pt-1 pb-2 bg-transparent" : "px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#0A0B0E]/95 border-t border-[#2A2E3D]"} flex items-center justify-between gap-2 flex-nowrap`}>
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
                    ? !editVideoFileRef.current && !editVideoName && !input.trim()
                    : !input.trim() && !editScript.trim() && !referenceImageName)
                }
                aria-label="Generate Reel"
                className="h-8 sm:h-8.5 px-3.5 sm:px-4 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] font-bold text-[13px] flex items-center gap-1.5 shadow-[0_0_20px_rgba(213,255,64,0.35)] disabled:opacity-40 disabled:shadow-none hover:scale-[1.02] active:scale-[0.98] transition shrink-0 ml-auto cursor-pointer"
              >
                {!hidePip ? (
                  <div className="shrink-0">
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
                        ? `Direct ${audioStyle.toUpperCase()} Story`
                        : studioMode === "autoEdit"
                        ? "Auto-Edit Video"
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
