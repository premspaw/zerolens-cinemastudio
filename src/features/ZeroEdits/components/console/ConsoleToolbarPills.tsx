import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronUp, Film, Globe, Upload, X } from "lucide-react";
import {
  Icon3DClock,
  Icon3DSoundWave,
  Icon3DMute,
  Icon3DUpload,
  Icon3DScript,
  Icon3DCamera,
} from "../SketchDirectorIcons";
import { useAppStore } from "../../../../store";
import {
  type AutoEditTemplateId,
  type EngineType,
  ENGINE_OPTIONS,
  FormatType,
  TimingType,
  VideoAspectRatio,
  VoiceType,
  VOICE_OPTIONS,
  VOICE_LANGUAGES,
  voiceLangOf,
} from "../../types";

interface ConsoleToolbarPillsProps {
  hideTimingPill?: boolean;
  hideFormatPill?: boolean;
  hideEnginePill?: boolean;
  hideSfxPill?: boolean;
  hideScriptPill?: boolean;
  solidPills?: boolean;
  noToolbarScroll?: boolean;
  composerAccessory?: React.ReactNode;
  studioMode: "create" | "autoEdit";
  activePopover: "format" | "engine" | "timing" | "voice" | null;
  setActivePopover: React.Dispatch<
    React.SetStateAction<"format" | "engine" | "timing" | "voice" | null>
  >;
  engine?: EngineType;
  format: FormatType;
  autoEditTemplate: AutoEditTemplateId;
  currentFormat: any;
  aspectRatio: VideoAspectRatio;
  setAspectRatio: (r: VideoAspectRatio) => void;
  audioVoiceoverName: string | null;
  audioVoiceoverDuration: number;
  timing: TimingType;
  voice?: VoiceType;
  voiceEnabled: boolean;
  soundEffectsEnabled?: boolean;
  setSoundEffectsEnabled?: React.Dispatch<React.SetStateAction<boolean>>;
  isInternetEnabled?: boolean;
  setIsInternetEnabled?: React.Dispatch<React.SetStateAction<boolean>>;
  audioFileInputRef: React.RefObject<HTMLInputElement | null>;
  handleAudioVoiceoverFile: (file?: File) => void;
  handleClearAudioVoiceover?: () => void;
  showInlineAudioClear?: boolean;
  referenceImageName: string | null;
  referenceImageInputRef: React.RefObject<HTMLInputElement | null>;
  handleReferenceImageFile: (file?: File) => void;
  handleClearReferenceImage?: () => void;
  editFileInputRef: React.RefObject<HTMLInputElement | null>;
  editVideoName: string | null;
  editVideoDuration: number;
  handleEditVideoFile: (file?: File) => void;
  showEditScript: boolean;
  setShowEditScript: React.Dispatch<React.SetStateAction<boolean>>;
  editScript: string;
  onOpenTemplateHouse?: () => void;
}

export const ConsoleToolbarPills: React.FC<ConsoleToolbarPillsProps> = ({
  hideTimingPill = false,
  hideFormatPill = false,
  hideEnginePill = false,
  hideSfxPill = false,
  hideScriptPill = false,
  solidPills = false,
  noToolbarScroll = false,
  composerAccessory,
  studioMode,
  activePopover,
  setActivePopover,
  engine = "spark",
  format,
  autoEditTemplate,
  currentFormat,
  aspectRatio,
  setAspectRatio,
  audioVoiceoverName,
  audioVoiceoverDuration,
  timing,
  voice = "EN-IN",
  voiceEnabled,
  soundEffectsEnabled = true,
  setSoundEffectsEnabled,
  isInternetEnabled = false,
  setIsInternetEnabled,
  audioFileInputRef,
  handleAudioVoiceoverFile,
  handleClearAudioVoiceover,
  showInlineAudioClear = false,
  referenceImageName,
  referenceImageInputRef,
  handleReferenceImageFile,
  handleClearReferenceImage,
  editFileInputRef,
  editVideoName,
  editVideoDuration,
  handleEditVideoFile,
  showEditScript,
  setShowEditScript,
  editScript,
  onOpenTemplateHouse,
}) => {
  const [isRatioOpen, setIsRatioOpen] = useState(false);
  const [ratioPos, setRatioPos] = useState<{ left: number; bottom: number }>({ left: 0, bottom: 0 });
  const ratioDropdownRef = useRef<HTMLDivElement>(null);
  const ratioMenuRef = useRef<HTMLDivElement>(null);
  const audioUploadInputId = React.useId();
  const isAdmin = useAppStore(
    (state: any) => Boolean(state?.isAdmin) || state?.userProfile?.role === "admin"
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (ratioDropdownRef.current?.contains(target)) return;
      if (ratioMenuRef.current?.contains(target)) return;
      setIsRatioOpen(false);
    };
    if (isRatioOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [isRatioOpen]);

  useEffect(() => {
    if (activePopover !== null) {
      setIsRatioOpen(false);
    }
  }, [activePopover]);

  const rawEngine =
    ENGINE_OPTIONS.find((e) => e.id === engine) || ENGINE_OPTIONS[0];
  const currentEngine =
    rawEngine.comingSoon || rawEngine.status === "coming_soon"
      ? ENGINE_OPTIONS[0]
      : rawEngine;
  const currentVoiceObj =
    VOICE_OPTIONS.find((v) => v.id === voice) || VOICE_OPTIONS[0];
  const currentLangObj =
    VOICE_LANGUAGES.find((l) => l.id === voiceLangOf(voice || "EN-IN")) ||
    VOICE_LANGUAGES[0];

  // Ratio Dropdown Pill (replaces side-by-side buttons with a compact dropdown)
  const renderRatioDropdown = () => (
    <div ref={ratioDropdownRef} className="relative shrink-0">
      <button
        type="button"
        onClick={(e) => {
          setActivePopover(null);
          const rect = e.currentTarget.getBoundingClientRect();
          setRatioPos({
            left: Math.max(8, Math.min(rect.left, window.innerWidth - 150)),
            bottom: window.innerHeight - rect.top + 8,
          });
          setIsRatioOpen((prev) => !prev);
        }}
        title={`Ratio: ${aspectRatio} (Click to change)`}
        className={`h-6.5 sm:h-7 px-2 rounded-full border flex items-center gap-1 mono text-[10px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
          isRatioOpen
            ? "bg-violet-500/20 text-violet-200 border-violet-400/50"
            : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-violet-400/40"
        }`}
      >
        <Icon3DCamera className="size-3.5 shrink-0" />
        <span>{aspectRatio}</span>
        <ChevronUp
          size={10}
          className={`transition-transform duration-200 opacity-60 ${
            isRatioOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isRatioOpen && typeof document !== "undefined" && createPortal(
        <div
          ref={ratioMenuRef}
          style={{ left: `${ratioPos.left}px`, bottom: `${ratioPos.bottom}px` }}
          className="fixed z-[10010] min-w-[140px] rounded-[14px] border border-[#3D4663] bg-[#191E2C] p-1 shadow-[0_24px_60px_rgba(0,0,0,0.92),0_0_0_1px_rgba(213,255,64,0.14)] flex flex-col gap-0.5"
        >
          <button
            type="button"
            onClick={() => {
              setAspectRatio("9:16");
              setIsRatioOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] mono text-[10px] font-bold transition text-left cursor-pointer ${
              aspectRatio === "9:16"
                ? "bg-violet-500/20 text-violet-200 border border-violet-400/40"
                : "text-white hover:bg-[#1C1F2B]"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Icon3DCamera className="size-3.5" />
              <span>9:16 Vertical</span>
            </span>
            {aspectRatio === "9:16" && <Check size={11} className="text-violet-300" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setAspectRatio("16:9");
              setIsRatioOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] mono text-[10px] font-bold transition text-left cursor-pointer ${
              aspectRatio === "16:9"
                ? "bg-violet-500/20 text-violet-200 border border-violet-400/40"
                : "text-white hover:bg-[#1C1F2B]"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Icon3DCamera className="size-3.5" />
              <span>16:9 Wide</span>
            </span>
            {aspectRatio === "16:9" && <Check size={11} className="text-violet-300" />}
          </button>
        </div>,
        document.body
      )}
    </div>
  );

  return (
    <div className={noToolbarScroll ? "flex items-center gap-1.5 flex-nowrap min-w-0 py-0.5" : "flex items-center gap-2 flex-nowrap overflow-x-auto scrollbar-none min-w-0 py-0.5"}>
      {/* 1. Format / Template Selector Pill */}
      {!hideFormatPill && <button
        type="button"
        data-console-pill="format"
        onClick={() => {
          setIsRatioOpen(false);
          setActivePopover((prev) => (prev === "format" ? null : "format"));
        }}
        className={`h-6.5 sm:h-7 px-2 sm:px-2.5 rounded-full border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
          activePopover === "format" ||
          (studioMode === "autoEdit"
            ? autoEditTemplate !== "auto"
            : format !== "auto")
            ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
            : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-[#D5FF40]/40"
        }`}
      >
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{
            background:
              studioMode === "autoEdit"
                ? currentFormat?.swatch
                : format === "blackNeon"
                ? "#00D9FF"
                : format === "anime"
                ? "#FF3366"
                : format === "clay3d"
                ? "#E76F51"
                : format === "motion3d"
                ? "#FFB800"
                : format === "stickman"
                ? "#D93829"
                : format === "minimal"
                ? "#111111"
                : currentFormat?.swatch || "#D5FF40",
          }}
        />
        <span>{currentFormat?.shortLabel || currentFormat?.label}</span>
        <ChevronUp
          size={10}
          className={`transition-transform duration-200 opacity-60 ${
            activePopover === "format" ? "rotate-180" : ""
          }`}
        />
      </button>}

      {/* PIPELINE B / AUTO-EDIT SPECIFIC: Upload Video and Script placed directly NEXT to Template Selector */}
      {studioMode === "autoEdit" && (
        <>
          {/* 2. Upload Video Pill â€” immediately next to template/yapping selector */}
          <button
            type="button"
            onClick={() => {
              setIsRatioOpen(false);
              editFileInputRef?.current?.click();
            }}
            title={
              editVideoName
                ? `Uploaded: ${editVideoName}`
                : "Upload your talking video"
            }
            className={`h-7 px-2 sm:px-2.5 rounded-full border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold leading-none transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
              editVideoName
                ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50"
                : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-emerald-400/40"
            }`}
          >
            {editVideoName ? (
              <Check size={11} className="text-emerald-300" />
            ) : (
              <Icon3DUpload className="size-3.5 shrink-0" />
            )}
            <span>
              {editVideoName
                ? editVideoDuration
                  ? `${Math.round(editVideoDuration)}s`
                  : "Ready"
                : "Upload"}
            </span>
          </button>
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

          {/* 4. Aspect Ratio Dropdown in Auto-Edit Mode */}
          {renderRatioDropdown()}
        </>
      )}

      {/* Script Pill — available in both Create (fast direct script + voiceover) and Auto-Edit modes */}
      {!hideScriptPill && (
      <button
        type="button"
        onClick={() => {
          setIsRatioOpen(false);
          setShowEditScript((prev) => !prev);
        }}
        title={
          studioMode === "autoEdit"
            ? "Paste the running script for speech alignment"
            : "Paste your exact voiceover script (skips script writing for faster generation)"
        }
        className={`h-7 px-2 sm:px-2.5 rounded-full border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold leading-none transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
          showEditScript || editScript.trim()
            ? solidPills
              ? "bg-[#112433] text-sky-200 border-sky-400/55"
              : "bg-sky-500/20 text-sky-200 border-sky-400/50"
            : solidPills
            ? "bg-[#161B26] border-[#2C3347] text-white hover:border-sky-400/45"
            : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-sky-400/40"
        }`}
      >
        <Icon3DScript className="size-3.5 shrink-0" />
        <span>Script</span>
        {editScript.trim() && (
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        )}
      </button>
      )}

      {/* AI Engine Selector Pill — compact in chat bar */}
      {!hideEnginePill && <button
        type="button"
        data-console-pill="engine"
        onClick={() => {
          setIsRatioOpen(false);
          setActivePopover((prev) => (prev === "engine" ? null : "engine"));
        }}
        title={
          isAdmin
            ? `AI Engine: ${currentEngine.label} (${currentEngine.modelTag})`
            : `AI Mode: ${currentEngine.userLabel || currentEngine.label}`
        }
        className={`h-6.5 sm:h-7 px-2 rounded-full border flex items-center gap-0.5 mono text-[10px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
          activePopover === "engine" || currentEngine.id !== "gemini"
            ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
            : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-[#D5FF40]/40"
        }`}
      >
        <span>
          {isAdmin
            ? currentEngine.label
            : currentEngine.userLabel || currentEngine.label}
        </span>
        <ChevronUp
          size={10}
          className={`transition-transform duration-200 opacity-60 ${
            activePopover === "engine" ? "rotate-180" : ""
          }`}
        />
      </button>}

      {/* Aspect Ratio Dropdown for Create Mode (when applicable) */}
      {studioMode === "create" &&
        (format === "imageStory" ||
          format === "imageStory2" ||
          (format === "auto" && Boolean(audioVoiceoverName))) &&
        renderRatioDropdown()}

      {/* Timing Selector Pill â€” Create Mode */}
      {studioMode === "create" && !audioVoiceoverName && !hideTimingPill && (
        <button
          type="button"
          data-console-pill="timing"
          onClick={() => {
            setIsRatioOpen(false);
            setActivePopover((prev) => (prev === "timing" ? null : "timing"));
          }}
          className={`h-7 px-2 sm:px-2.5 rounded-full border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold leading-none transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
            activePopover === "timing"
              ? "bg-amber-500/20 text-amber-200 border-amber-400/50"
              : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-amber-400/40"
          }`}
        >
          <Icon3DClock className="size-3.5 shrink-0" />
          <span>{timing}</span>
          <ChevronUp
            size={10}
            className={`transition-transform duration-200 opacity-60 ${
              activePopover === "timing" ? "rotate-180" : ""
            }`}
          />
        </button>
      )}

      {/* Voice Selector Pill — Create Mode */}
      {studioMode === "create" && !audioVoiceoverName && (
        <button
          type="button"
          data-console-pill="voice"
          onClick={() => {
            setIsRatioOpen(false);
            setActivePopover((prev) => (prev === "voice" ? null : "voice"));
          }}
          title={
            voiceEnabled
              ? `Voiceover ON: ${currentVoiceObj.characterName} (${currentLangObj.label})`
              : "Voiceover OFF (Click to configure)"
          }
          className={`h-7 px-2 sm:px-2.5 rounded-full border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold leading-none transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
            voiceEnabled
              ? solidPills
                ? activePopover === "voice"
                  ? "bg-[#133024] text-emerald-100 border-emerald-400/70"
                  : "bg-[#10261D] border-emerald-400/50 text-emerald-200"
                : activePopover === "voice"
                ? "bg-emerald-500/25 text-emerald-100 border-emerald-400/60"
                : "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
              : solidPills
              ? "bg-[#161B26] border-[#2C3347] text-[#9AA0B4] hover:border-white/30 hover:text-white"
              : activePopover === "voice"
              ? "bg-white/10 border-white/25 text-white"
              : "bg-[#14161D] border-[#2A2E3D] text-[#7A7E8F] hover:border-white/25 hover:text-[#C0C2B8]"
          }`}
        >
          {voiceEnabled ? (
            <Icon3DSoundWave className="size-3.5 shrink-0" />
          ) : (
            <Icon3DMute className="size-3.5 shrink-0 opacity-65 grayscale" />
          )}
          <span>
            {voiceEnabled
              ? `${currentLangObj.flag} ${currentVoiceObj.characterName}`
              : "Voice"}
          </span>
          <ChevronUp
            size={10}
            className={`transition-transform duration-200 opacity-60 ${
              activePopover === "voice" ? "rotate-180" : ""
            }`}
          />
        </button>
      )}

      {/* Sound Effects (SFX) Toggle Pill (shown in both Create & Z Editor modes unless hidden) */}
      {!hideSfxPill && setSoundEffectsEnabled && (
        <button
          type="button"
          onClick={() => setSoundEffectsEnabled((prev) => !prev)}
          aria-pressed={soundEffectsEnabled}
          title={
            soundEffectsEnabled
              ? "Sound Effects: ON (Click to turn off SFX)"
              : "Sound Effects: OFF (Click to turn on SFX)"
          }
          className={`h-6.5 sm:h-7 px-2 rounded-full border flex items-center gap-1 mono text-[10px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
            soundEffectsEnabled
              ? "bg-teal-500/15 border-teal-400/45 text-teal-200 hover:bg-teal-500/25"
              : "bg-[#14161D] border-[#2A2E3D] text-[#7A7E8F] hover:border-white/25 hover:text-[#C0C2B8]"
          }`}
        >
          {soundEffectsEnabled ? (
            <Icon3DSoundWave className="size-3.5 shrink-0" />
          ) : (
            <Icon3DMute className="size-3.5 shrink-0 opacity-65 grayscale" />
          )}
          <span>SFX</span>
        </button>
      )}

      {/* Internet Search (Globe) + Upload Audio (Symbol-only) — Create Mode */}
      {studioMode === "create" && (
        <>
          {setIsInternetEnabled && (
            <button
              type="button"
              data-console-pill="internet"
              onClick={() => setIsInternetEnabled((prev) => !prev)}
              aria-pressed={Boolean(isInternetEnabled)}
              aria-label="Toggle live Google internet search"
              title={
                isInternetEnabled
                  ? "Internet Search ON — grounding story with live Google Search"
                  : "Internet Search OFF (Click to search live Google events & facts)"
              }
              className={`h-6.5 sm:h-7 w-7 sm:w-7.5 rounded-full border flex items-center justify-center transition active:scale-95 shrink-0 cursor-pointer ${
                isInternetEnabled
                  ? solidPills
                    ? "bg-[#0F2630] border-cyan-400/65 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.2)]"
                    : "bg-cyan-500/20 border-cyan-400/60 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.25)]"
                  : solidPills
                  ? "bg-[#161B26] border-[#2C3347] text-[#9A9CA8] hover:border-cyan-400/45 hover:text-cyan-200"
                  : "bg-[#14161D] border-[#2A2E3D] text-[#9A9CA8] hover:border-cyan-400/40 hover:text-cyan-200"
              }`}
            >
              <Globe size={13} className="shrink-0" />
            </button>
          )}

          <div className="inline-flex items-center shrink-0">
            <label
              htmlFor={audioUploadInputId}
              data-console-pill="audio-upload"
              onClick={() => setIsRatioOpen(false)}
              aria-label={
                audioVoiceoverName
                  ? `Audio/Video: ${audioVoiceoverName}`
                  : "Upload audio or video (max 30s · 25 MB)"
              }
              title={
                audioVoiceoverName
                  ? `Voiceover: ${audioVoiceoverName}${
                      audioVoiceoverDuration
                        ? ` (${Math.round(audioVoiceoverDuration)}s)`
                        : ""
                    } — Limit: 30s · 25 MB`
                  : "Upload Audio or Video (MP3, WAV, M4A, MP4, MOV — Max 30s · 25 MB; understands any language)"
              }
              className={`relative h-7 px-2 sm:px-2.5 border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold leading-none transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
                audioVoiceoverName && showInlineAudioClear && handleClearAudioVoiceover
                  ? solidPills
                    ? "rounded-l-full border-r-0 bg-[#112433] text-sky-200 border-sky-400/55"
                    : "rounded-l-full border-r-0 bg-sky-500/20 text-sky-200 border-sky-400/50"
                  : audioVoiceoverName
                  ? solidPills
                    ? "rounded-full bg-[#112433] text-sky-200 border-sky-400/55"
                    : "rounded-full bg-sky-500/20 text-sky-200 border-sky-400/50"
                  : solidPills
                  ? "rounded-full bg-[#161B26] border-[#2C3347] text-white hover:border-sky-400/45"
                  : "rounded-full bg-[#14161D] border-[#2A2E3D] text-white hover:border-sky-400/40"
              }`}
            >
              <Upload size={12} className="shrink-0" />
              <span>{audioVoiceoverName ? "Audio ✓" : "Audio"}</span>
              {audioVoiceoverName && !(showInlineAudioClear && handleClearAudioVoiceover) && (
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
              )}
            </label>
            {audioVoiceoverName && showInlineAudioClear && handleClearAudioVoiceover && (
              <button
                type="button"
                onClick={handleClearAudioVoiceover}
                title="Remove uploaded audio"
                aria-label="Remove uploaded audio"
                className="h-7 px-1.5 rounded-r-full border border-sky-400/50 bg-sky-500/20 text-sky-200 hover:bg-rose-500/30 hover:text-rose-100 hover:border-rose-400/50 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X size={11} />
              </button>
            )}
          </div>
          <input
            id={audioUploadInputId}
            ref={audioFileInputRef as React.RefObject<HTMLInputElement>}
            type="file"
            accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.webm,.flac,.mp4,.mov,.m4v,.mkv"
            className="sr-only"
            onChange={(e) => {
              handleAudioVoiceoverFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {/* Universal Style Reference Upload (Image OR Video -> CapsuleMotion Style Cloner) */}
          <div className="inline-flex items-center shrink-0">
            <button
              type="button"
              data-console-pill="style-ref"
              onClick={() => {
                setIsRatioOpen(false);
                referenceImageInputRef.current?.click();
              }}
              title={
                referenceImageName
                  ? `Cloned Style Reference: ${referenceImageName} (+1⚡ img / +2⚡ video)`
                  : "Upload a Reference Image OR Reference Video to clone its exact colors, layout & motion style (no template needed)"
              }
              className={`h-7 px-2 sm:px-2.5 border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold leading-none transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
                referenceImageName && handleClearReferenceImage
                  ? "rounded-l-full border-r-0 bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/55"
                  : referenceImageName
                  ? "rounded-full bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/55"
                  : solidPills
                  ? "rounded-full bg-[#161B26] border-[#2C3347] text-white hover:border-fuchsia-400/50"
                  : "rounded-full bg-[#14161D] border-[#2A2E3D] text-white hover:border-fuchsia-400/45"
              }`}
            >
              <Film size={12} className="shrink-0 text-fuchsia-300" />
              <span>{referenceImageName ? "Style Ref ✓" : "Style Ref"}</span>
            </button>
            {referenceImageName && handleClearReferenceImage && (
              <button
                type="button"
                onClick={handleClearReferenceImage}
                title="Remove style reference"
                aria-label="Remove style reference"
                className="h-7 px-1.5 rounded-r-full border border-fuchsia-400/55 bg-fuchsia-500/20 text-fuchsia-200 hover:bg-rose-500/30 hover:text-rose-100 hover:border-rose-400/50 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X size={11} />
              </button>
            )}
          </div>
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

          {composerAccessory}
        </>
      )}
    </div>
  );
};
