import React from "react";
import { Play, Pause, X } from "lucide-react";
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
  inline?: boolean;
}

export const ConsoleStorytellerBanner: React.FC<ConsoleStorytellerBannerProps> = ({
  studioMode,
  audioVoiceoverName,
  audioVoiceoverUrl,
  audioVoiceoverDuration,
  audioVoiceoverPlaying,
  toggleAudioVoiceoverPreview,
  handleClearAudioVoiceover,
  audioPreviewAudioRef,
  inline = false,
}) => {
  if (studioMode !== "create" || !audioVoiceoverName) {
    return null;
  }

  const isVideoFile = /\.(mp4|mov|m4v|mkv|webm|avi)$/i.test(audioVoiceoverName);
  const roundedSec = audioVoiceoverDuration && audioVoiceoverDuration > 0
    ? Math.round(audioVoiceoverDuration)
    : 0;
  const mediaLabel = isVideoFile
    ? roundedSec
      ? `Video uploaded · ${roundedSec}s`
      : "Video uploaded"
    : roundedSec
    ? `Audio uploaded · ${roundedSec}s`
    : "Audio uploaded";

  const chip = (
    <div
      title={audioVoiceoverName}
      className="inline-flex items-center gap-1.5 bg-[#0A0B0E] border border-[#2A2E3D] rounded-full pl-1 pr-2 py-0.5 shrink-0 whitespace-nowrap"
    >
      {audioVoiceoverUrl && (
        <audio
          ref={audioPreviewAudioRef as React.RefObject<HTMLAudioElement>}
          src={audioVoiceoverUrl}
          onEnded={() => {}}
        />
      )}
      <button data-zl-action="play"
        type="button"
        onClick={toggleAudioVoiceoverPreview}
        className="w-4.5 h-4.5 rounded-full bg-[#D5FF40] text-[#0A0B0E] flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition cursor-pointer"
        title={audioVoiceoverPlaying ? "Pause preview" : "Play preview"}
        aria-label={audioVoiceoverPlaying ? "Pause preview" : "Play preview"}
      >
        {audioVoiceoverPlaying ? <Pause size={9} /> : <Play size={9} className="ml-0.5" />}
      </button>
      <span className="font-mono font-bold text-[10px] text-[#D5FF40]">
        {mediaLabel}
      </span>
      <button
        type="button"
        onClick={handleClearAudioVoiceover}
        className="text-[#C0C2B8] hover:text-rose-400 transition ml-0.5 cursor-pointer"
        title="Remove uploaded media"
        aria-label="Remove uploaded media"
      >
        <X size={11} />
      </button>
    </div>
  );

  if (inline) {
    return chip;
  }

  return (
    <div className="w-full px-3 pt-1.5 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
      {chip}
    </div>
  );
};
