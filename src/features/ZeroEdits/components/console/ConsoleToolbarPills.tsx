import React, { useState, useRef, useEffect } from "react";
import {
  Clock,
  Mic,
  Volume2,
  VolumeX,
  Upload,
  Check,
  FileText,
  ChevronUp,
  Smartphone,
  Monitor,
} from "lucide-react";
import {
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
  composerAccessory?: React.ReactNode;
  studioMode: "create" | "autoEdit";
  activePopover: "format" | "engine" | "timing" | "voice" | null;
  setActivePopover: React.Dispatch<
    React.SetStateAction<"format" | "engine" | "timing" | "voice" | null>
  >;
  engine?: EngineType;
  format: FormatType;
  autoEditTemplate: "cutout" | "storyExplainer" | "auto" | "clay3d" | "gallery";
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
  audioFileInputRef: React.RefObject<HTMLInputElement | null>;
  handleAudioVoiceoverFile: (file?: File) => void;
  referenceImageName: string | null;
  referenceImageInputRef: React.RefObject<HTMLInputElement | null>;
  handleReferenceImageFile: (file?: File) => void;
  editFileInputRef: React.RefObject<HTMLInputElement | null>;
  editVideoName: string | null;
  editVideoDuration: number;
  handleEditVideoFile: (file?: File) => void;
  showEditScript: boolean;
  setShowEditScript: React.Dispatch<React.SetStateAction<boolean>>;
  editScript: string;
}

export const ConsoleToolbarPills: React.FC<ConsoleToolbarPillsProps> = ({
  hideTimingPill = false,
  hideFormatPill = false,
  hideEnginePill = false,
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
  audioFileInputRef,
  handleAudioVoiceoverFile,
  referenceImageName,
  referenceImageInputRef,
  handleReferenceImageFile,
  editFileInputRef,
  editVideoName,
  editVideoDuration,
  handleEditVideoFile,
  showEditScript,
  setShowEditScript,
  editScript,
}) => {
  const [isRatioOpen, setIsRatioOpen] = useState(false);
  const ratioDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        ratioDropdownRef.current &&
        !ratioDropdownRef.current.contains(e.target as Node)
      ) {
        setIsRatioOpen(false);
      }
    };
    if (isRatioOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isRatioOpen]);

  useEffect(() => {
    if (activePopover !== null) {
      setIsRatioOpen(false);
    }
  }, [activePopover]);

  const currentEngine =
    ENGINE_OPTIONS.find((e) => e.id === engine) || ENGINE_OPTIONS[0];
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
        onClick={() => {
          setActivePopover(null);
          setIsRatioOpen((prev) => !prev);
        }}
        title={`Ratio: ${aspectRatio} (Click to change)`}
        className={`h-6.5 sm:h-7 px-2 rounded-full border flex items-center gap-1 mono text-[10px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
          isRatioOpen
            ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
            : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-[#D5FF40]/40"
        }`}
      >
        {aspectRatio === "16:9" ? (
          <Monitor
            size={11}
            className={isRatioOpen ? "text-[#0A0B0E]" : "text-[#D5FF40]"}
          />
        ) : (
          <Smartphone
            size={11}
            className={isRatioOpen ? "text-[#0A0B0E]" : "text-[#D5FF40]"}
          />
        )}
        <span>{aspectRatio}</span>
        <ChevronUp
          size={10}
          className={`transition-transform duration-200 opacity-60 ${
            isRatioOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isRatioOpen && (
        <div className="absolute bottom-full mb-1.5 left-0 z-50 min-w-[130px] rounded-[12px] border border-[#2A2E3D] bg-[#14161D]/95 backdrop-blur-md p-1 shadow-2xl flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => {
              setAspectRatio("9:16");
              setIsRatioOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] mono text-[10px] font-bold transition text-left cursor-pointer ${
              aspectRatio === "9:16"
                ? "bg-[#D5FF40] text-[#0A0B0E]"
                : "text-white hover:bg-[#1C1F2B]"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Smartphone size={11} />
              <span>9:16 Vertical</span>
            </span>
            {aspectRatio === "9:16" && <Check size={11} />}
          </button>
          <button
            type="button"
            onClick={() => {
              setAspectRatio("16:9");
              setIsRatioOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] mono text-[10px] font-bold transition text-left cursor-pointer ${
              aspectRatio === "16:9"
                ? "bg-[#D5FF40] text-[#0A0B0E]"
                : "text-white hover:bg-[#1C1F2B]"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Monitor size={11} />
              <span>16:9 Wide</span>
            </span>
            {aspectRatio === "16:9" && <Check size={11} />}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto scrollbar-none min-w-0">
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
            className={`h-6.5 sm:h-7 px-2 sm:px-2.5 rounded-full border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
              editVideoName
                ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
                : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-[#D5FF40]/40"
            }`}
          >
            {editVideoName ? (
              <Check size={11} className="text-[#0A0B0E]" />
            ) : (
              <Upload size={11} className="text-[#D5FF40]" />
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

          {/* 3. Script Pill â€” immediately next to Upload Video */}
          <button
            type="button"
            onClick={() => {
              setIsRatioOpen(false);
              setShowEditScript((prev) => !prev);
            }}
            title="Paste the running script for speech alignment"
            className={`h-6.5 sm:h-7 px-2 sm:px-2.5 rounded-full border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
              showEditScript || editScript.trim()
                ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
                : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-[#D5FF40]/40"
            }`}
          >
            <FileText
              size={11}
              className={
                showEditScript || editScript.trim()
                  ? "text-[#0A0B0E]"
                  : "text-[#D5FF40]"
              }
            />
            <span>Script</span>
            {editScript.trim() && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            )}
          </button>

          {/* 4. Aspect Ratio Dropdown in Auto-Edit Mode */}
          {renderRatioDropdown()}
        </>
      )}

      {/* AI Engine Selector Pill â€” compact in chat bar */}
      {!hideEnginePill && <button
        type="button"
        data-console-pill="engine"
        onClick={() => {
          setIsRatioOpen(false);
          setActivePopover((prev) => (prev === "engine" ? null : "engine"));
        }}
        title={`AI Engine: ${currentEngine.label} (${currentEngine.modelTag})`}
        className={`h-6.5 sm:h-7 px-2 rounded-full border flex items-center gap-0.5 mono text-[10px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
          activePopover === "engine" || engine !== "spark"
            ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
            : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-[#D5FF40]/40"
        }`}
      >
        <span>{currentEngine.label}</span>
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
          className={`h-6.5 sm:h-7 px-2 sm:px-2.5 rounded-full border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
            activePopover === "timing"
              ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
              : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-[#D5FF40]/40"
          }`}
        >
          <Clock size={11} className="text-[#D5FF40]" />
          <span>{timing}</span>
          <ChevronUp
            size={10}
            className={`transition-transform duration-200 opacity-60 ${
              activePopover === "timing" ? "rotate-180" : ""
            }`}
          />
        </button>
      )}

      {/* Voice Selector Pill â€” Create Mode */}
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
          className={`h-6.5 sm:h-7 px-2 sm:px-2.5 rounded-full border hidden sm:flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
            activePopover === "voice"
              ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
              : voiceEnabled
              ? "bg-[rgba(213,255,64,0.15)] border-[#D5FF40]/40 text-[#D5FF40]"
              : "bg-[#14161D] border-[#2A2E3D] text-[#C0C2B8] hover:border-[#D5FF40]/40"
          }`}
        >
          <Mic
            size={11}
            className={voiceEnabled ? "text-[#D5FF40]" : "text-[#C0C2B8]"}
          />
          <span>
            {voiceEnabled
              ? `${currentLangObj.flag} ${currentVoiceObj.characterName}`
              : "Voice: Off"}
          </span>
          <ChevronUp
            size={10}
            className={`transition-transform duration-200 opacity-60 ${
              activePopover === "voice" ? "rotate-180" : ""
            }`}
          />
        </button>
      )}

      {/* Sound Effects (SFX) Toggle Pill */}
      {setSoundEffectsEnabled && studioMode === "create" && (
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
              ? "bg-[rgba(213,255,64,0.12)] border-[#D5FF40]/40 text-[#D5FF40] hover:bg-[rgba(213,255,64,0.2)]"
              : "bg-[#14161D] border-[#2A2E3D] text-[#C0C2B8]/70 hover:border-red-400/50 hover:text-white"
          }`}
        >
          {soundEffectsEnabled ? (
            <Volume2 size={11} className="text-[#D5FF40]" />
          ) : (
            <VolumeX size={11} className="text-red-400" />
          )}
          <span>{soundEffectsEnabled ? "SFX" : "SFX OFF"}</span>
        </button>
      )}

      {/* Voiceover Audio & Reference Image Upload Pills â€” Create Mode */}
      {studioMode === "create" && (
        <>
          <button
            type="button"
            onClick={() => {
              setIsRatioOpen(false);
              audioFileInputRef?.current?.click();
            }}
            title={
              audioVoiceoverName
                ? `Voiceover: ${audioVoiceoverName}`
                : "Upload voiceover audio"
            }
            className={`h-6.5 sm:h-7 px-2 sm:px-2.5 rounded-full border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
              audioVoiceoverName
                ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
                : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-[#D5FF40]/40"
            }`}
          >
            <Volume2
              size={11}
              className={audioVoiceoverName ? "text-[#0A0B0E]" : "text-[#D5FF40]"}
            />
            <span>
              {audioVoiceoverName
                ? `Audio ready${
                    audioVoiceoverDuration
                      ? ` â€¢ ${Math.round(audioVoiceoverDuration)}s`
                      : ""
                  }`
                : "Audio"}
            </span>
          </button>
          <input
            ref={audioFileInputRef as React.RefObject<HTMLInputElement>}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.webm,.flac"
            className="hidden"
            onChange={(e) => {
              handleAudioVoiceoverFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {composerAccessory}

          <button
            type="button"
            onClick={() => {
              setIsRatioOpen(false);
              referenceImageInputRef?.current?.click();
            }}
            title={
              referenceImageName
                ? `Reference image: ${referenceImageName}`
                : "Upload optional reference image"
            }
            className={`h-6.5 sm:h-7 px-2 sm:px-2.5 rounded-full border flex items-center gap-1 mono text-[10px] sm:text-[10.5px] font-bold transition active:scale-95 shrink-0 whitespace-nowrap cursor-pointer ${
              referenceImageName
                ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]"
                : "bg-[#14161D] border-[#2A2E3D] text-white hover:border-[#D5FF40]/40"
            }`}
          >
            <Upload
              size={11}
              className={referenceImageName ? "text-[#0A0B0E]" : "text-[#D5FF40]"}
            />
            <span>{referenceImageName ? "Ref Image âœ“" : "Ref Image"}</span>
          </button>
          <input
            ref={referenceImageInputRef as React.RefObject<HTMLInputElement>}
            type="file"
            accept="image/*,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => {
              handleReferenceImageFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </>
      )}
    </div>
  );
};
