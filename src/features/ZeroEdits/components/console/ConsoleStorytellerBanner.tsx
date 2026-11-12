import React from "react";
import { Mic, Play, Pause, X, Upload, Sparkles } from "lucide-react";
import { FormatType } from "../../types";

interface ConsoleStorytellerBannerProps {
  studioMode: "create" | "autoEdit";
  format: FormatType;
  audioVoiceoverName: string | null;
  audioVoiceoverUrl: string | null;
  audioVoiceoverDuration: number;
  audioVoiceoverPlaying: boolean;
  toggleAudioVoiceoverPreview: () => void;
  handleClearAudioVoiceover: () => void;
  audioFileInputRef: React.RefObject<HTMLInputElement | null>;
  audioPreviewAudioRef: React.RefObject<HTMLAudioElement | null>;
  referenceImageName: string | null;
  referenceImageUrl: string | null;
  handleClearReferenceImage: () => void;
  referenceImageInputRef: React.RefObject<HTMLInputElement | null>;
}

export const ConsoleStorytellerBanner: React.FC<ConsoleStorytellerBannerProps> = ({
  studioMode,
  format,
  audioVoiceoverName,
  audioVoiceoverUrl,
  audioVoiceoverDuration,
  audioVoiceoverPlaying,
  toggleAudioVoiceoverPreview,
  handleClearAudioVoiceover,
  audioFileInputRef,
  audioPreviewAudioRef,
  referenceImageName,
  referenceImageUrl,
  handleClearReferenceImage,
  referenceImageInputRef,
}) => {
  if (
    studioMode !== "create" ||
    (format !== "imageStory" && format !== "imageStory2" && !audioVoiceoverName && !referenceImageName)
  ) {
    return null;
  }

  return (
    <div className="w-full px-3.5 py-2 bg-gradient-to-r from-[#14161D] via-[#181B24] to-[#14161D] border-b border-[#2A2E3D] flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="px-2 py-0.5 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] text-[#D5FF40] mono text-[9.5px] font-bold tracking-wide uppercase">
          {format === "auto"
            ? "AI Decides • Media"
            : format === "imageStory"
            ? "Image Storyteller"
            : format === "imageStory2"
            ? "Image Storyteller 2 • Nano Banana 2 Lite"
            : format === "procedural"
            ? "Procedural"
            : `${format} • Media`}
        </span>

        {audioVoiceoverName ? (
          <div className="flex items-center gap-2 bg-[#0A0B0E] border border-[#2A2E3D] rounded-full pl-1.5 pr-2.5 py-0.5 shadow-2xs">
            {audioVoiceoverUrl && (
              <audio
                ref={audioPreviewAudioRef as React.RefObject<HTMLAudioElement>}
                src={audioVoiceoverUrl}
                onEnded={() => {}}
              />
            )}
            <button
              type="button"
              onClick={toggleAudioVoiceoverPreview}
              className="w-5 h-5 rounded-full bg-[#D5FF40] text-[#0A0B0E] flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition"
              title={audioVoiceoverPlaying ? "Pause preview" : "Play voiceover preview"}
            >
              {audioVoiceoverPlaying ? <Pause size={10} /> : <Play size={10} className="ml-0.5" />}
            </button>
            <span className="font-bold text-[11px] text-white truncate max-w-[140px]">
              {audioVoiceoverName}
            </span>
            <span className="px-1.5 py-0.2 rounded-full bg-[rgba(213,255,64,0.15)] text-[#D5FF40] mono text-[9px] font-bold">
              {audioVoiceoverDuration ? `${Math.round(audioVoiceoverDuration)}s` : "Audio"}
            </span>
            <button
              type="button"
              onClick={handleClearAudioVoiceover}
              className="text-[#C0C2B8] hover:text-rose-500 transition ml-0.5"
              title="Remove voiceover audio"
            >
              <X size={11} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => audioFileInputRef.current?.click()}
            className="px-2.5 py-0.5 rounded-full bg-[#0A0B0E] hover:bg-[#1C1F2B] border border-dashed border-[#2A2E3D] text-[10.5px] font-bold text-[#C0C2B8] hover:text-white flex items-center gap-1 transition"
            title="Upload optional voiceover audio"
          >
            <Mic size={10} className="text-[#D5FF40]" />
            <span>+ Voiceover Audio (Optional)</span>
          </button>
        )}

        {referenceImageName ? (
          <div className="flex items-center gap-2 bg-[#0A0B0E] border border-[#2A2E3D] rounded-full pl-1.5 pr-2.5 py-0.5 shadow-2xs">
            {referenceImageUrl && (
              <img
                src={referenceImageUrl}
                alt="Reference"
                className="w-5 h-5 rounded-full object-cover border border-white/15 shrink-0"
              />
            )}
            <span className="font-bold text-[11px] text-white truncate max-w-[120px]">
              {referenceImageName}
            </span>
            <span className="px-1.5 py-0.2 rounded-full bg-[rgba(213,255,64,0.15)] text-[#D5FF40] mono text-[9px] font-bold">
              Ref Image
            </span>
            <button
              type="button"
              onClick={handleClearReferenceImage}
              className="text-[#C0C2B8] hover:text-rose-500 transition ml-0.5"
              title="Remove reference image"
            >
              <X size={11} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => referenceImageInputRef.current?.click()}
            className="px-2.5 py-0.5 rounded-full bg-[#0A0B0E] hover:bg-[#1C1F2B] border border-dashed border-[#2A2E3D] text-[10.5px] font-bold text-[#C0C2B8] hover:text-white flex items-center gap-1 transition"
            title="Add reference image for character or style consistency"
          >
            <Upload size={10} className="text-[#D5FF40]" />
            <span>+ Ref Image</span>
          </button>
        )}
      </div>

      <div className="mono text-[9.5px] text-[#C0C2B8] flex items-center gap-1.5">
        <Sparkles size={10} className="text-[#D5FF40] shrink-0" />
        <span>Wonder + Muse Image • Style locked with Character Sheet</span>
      </div>
    </div>
  );
};
