import React from "react";
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  MessageSquare, 
  Download, 
  Loader2,
  Layers
} from "lucide-react";

interface TalkingHeadPlaybackControlsProps {
  isDownloading: boolean;
  togglePlay: () => void;
  isPlaying: boolean;
  palette?: { accent?: string };
  handleRestart: () => void;
  toggleMute: () => void;
  isMuted: boolean;
  currentTime: number;
  duration: number;
  isEditMode?: boolean;
  setIsEditMode?: React.Dispatch<React.SetStateAction<boolean>>;
  showCCStudio: boolean;
  setShowCCStudio: React.Dispatch<React.SetStateAction<boolean>>;
  handleDownloadMp3: () => void;
  isDownloadingMp3: boolean;
  handleDownloadMp4: () => void;
  downloadProgress: number;
}

export default function TalkingHeadPlaybackControls({
  isDownloading,
  togglePlay,
  isPlaying,
  palette,
  handleRestart,
  toggleMute,
  isMuted,
  currentTime,
  duration,
  isEditMode = false,
  setIsEditMode,
  showCCStudio,
  setShowCCStudio,
  handleDownloadMp3,
  isDownloadingMp3,
  handleDownloadMp4,
  downloadProgress,
}: TalkingHeadPlaybackControlsProps) {
  if (isDownloading) return null;

  return (
    <div className="w-full bg-[#12141A] border border-[#2A2E3D] rounded-2xl px-2.5 py-2 flex items-center justify-between gap-1.5 text-white shadow-[0_10px_28px_rgba(0,0,0,0.45)] pointer-events-auto font-['Poppins',sans-serif]">
      <div className="flex items-center gap-1.5 shrink-0">
        {/* 1. Play / Pause Button */}
        <button data-zl-action="play"
          type="button"
          onClick={togglePlay}
          className="w-7 h-7 rounded-full text-[#0A0B0E] bg-[#D5FF40] hover:bg-[#C0EC2B] grid place-items-center transition active:scale-95 cursor-pointer shadow-md"
          title={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" className="ml-0.5" />}
        </button>

        {/* 2. Replay Button */}
        <button
          type="button"
          onClick={handleRestart}
          className="w-7 h-7 rounded-full bg-[#14161D] hover:bg-[#2A2E3D] border border-[#2A2E3D] text-[#C0C2B8] hover:text-white grid place-items-center transition active:scale-95 cursor-pointer"
          title="Replay from start"
        >
          <RotateCcw size={12} />
        </button>

        {/* 3. Sound Button */}
        <button
          type="button"
          onClick={toggleMute}
          className="w-7 h-7 rounded-full bg-[#14161D] hover:bg-[#2A2E3D] border border-[#2A2E3D] text-[#C0C2B8] hover:text-white grid place-items-center transition active:scale-95 cursor-pointer"
          title={isMuted ? "Unmute sound" : "Mute sound"}
        >
          {isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
        </button>

        {/* Exact running time display */}
        <span className="mono text-[10px] font-bold text-[#C0C2B8] tabular-nums whitespace-nowrap ml-0.5 select-none">
          {currentTime.toFixed(1)}s
        </span>
      </div>

      {/* 4. Controls: Edit Layer, CC Studio & Downloads */}
      <div className="flex items-center gap-1 shrink-0">
        {setIsEditMode && (
          <button
            type="button"
            onClick={() => setIsEditMode((p) => !p)}
            aria-label="Edit Layers"
            title="Drag & move animations, callouts, and CC captions"
            className={`h-7 px-2.5 rounded-full border text-[9.5px] font-bold transition active:scale-95 cursor-pointer inline-flex items-center gap-1 ${
              isEditMode
                ? "bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40] shadow-[0_0_12px_rgba(213,255,64,0.35)]"
                : "bg-[#14161D] hover:bg-[#2A2E3D] border-[#2A2E3D] text-[#C0C2B8] hover:text-white"
            }`}
          >
            <Layers size={11} className={isEditMode ? "text-[#0A0B0E]" : "text-[#D5FF40]"} />
            <span>{isEditMode ? "Done" : "Edit"}</span>
          </button>
        )}

        {/* CC Subtitles Studio Button */}
        <button
          type="button"
          onClick={() => setShowCCStudio(!showCCStudio)}
          className={`h-7 px-2 rounded-full text-[9.5px] font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-sm ${
            showCCStudio
              ? "bg-[#D5FF40] text-[#0A0B0E] font-extrabold shadow-[0_0_12px_rgba(213,255,64,0.3)]"
              : "bg-[#14161D] hover:bg-[#2A2E3D] border border-[#2A2E3D] text-[#C0C2B8] hover:text-white"
          }`}
          title="CC Subtitles: Change Style, Size & Position"
        >
          <MessageSquare size={10} className={showCCStudio ? "text-[#0A0B0E]" : "text-[#D5FF40]"} />
          <span>CC</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadMp3}
          disabled={isDownloadingMp3}
          className="h-7 px-2 rounded-full bg-[#14161D] hover:bg-[#2A2E3D] border border-[#2A2E3D] disabled:opacity-50 text-[#C0C2B8] hover:text-white text-[9.5px] font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-sm"
          title="Download Audio Only (MP3)"
        >
          {isDownloadingMp3 ? (
            <Loader2 size={10} className="animate-spin text-[#D5FF40]" />
          ) : (
            <Volume2 size={10} className="text-[#D5FF40]" />
          )}
          <span>{isDownloadingMp3 ? "..." : "MP3"}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadMp4}
          disabled={isDownloading}
          className="h-7 px-2.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] border border-[#2A2E3D] disabled:opacity-50 text-[#0A0B0E] text-[9.5px] font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
          title="Download Video (MP4)"
        >
          {isDownloading ? (
            <Loader2 size={10} className="animate-spin text-[#0A0B0E]" />
          ) : (
            <Download size={10} className="text-[#0A0B0E]" />
          )}
          <span>{isDownloading ? `${downloadProgress}%` : "MP4"}</span>
        </button>
      </div>
    </div>
  );
}

