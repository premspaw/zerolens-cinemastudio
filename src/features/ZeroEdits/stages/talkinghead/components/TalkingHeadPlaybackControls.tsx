import React from "react";
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  MessageSquare, 
  Download, 
  Loader2 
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
  showCCStudio,
  setShowCCStudio,
  handleDownloadMp3,
  isDownloadingMp3,
  handleDownloadMp4,
  downloadProgress,
}: TalkingHeadPlaybackControlsProps) {
  if (isDownloading) return null;

  return (
    <div className="absolute bottom-3 inset-x-3 z-40 bg-[#0C0C0E]/90 backdrop-blur-md border border-[#2A2E3D] rounded-full px-3 py-1.5 flex items-center justify-between text-white shadow-2xl pointer-events-auto font-['Poppins',sans-serif]">
      <div className="flex items-center gap-1.5">
        {/* 1. Play / Pause Button */}
        <button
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
          className="w-6 h-6 rounded-full bg-[#14161D] hover:bg-[#2A2E3D] border border-[#2A2E3D] text-[#C0C2B8] hover:text-white grid place-items-center transition active:scale-95 cursor-pointer"
          title="Replay from start"
        >
          <RotateCcw size={11} />
        </button>

        {/* 3. Sound Button */}
        <button
          type="button"
          onClick={toggleMute}
          className="w-6 h-6 rounded-full bg-[#14161D] hover:bg-[#2A2E3D] border border-[#2A2E3D] text-[#C0C2B8] hover:text-white grid place-items-center transition active:scale-95 cursor-pointer"
          title={isMuted ? "Unmute sound" : "Mute sound"}
        >
          {isMuted ? <VolumeX size={11} /> : <Volume2 size={11} />}
        </button>

        {/* Time display */}
        <span className="mono text-[9.5px] font-bold text-[#C0C2B8] ml-0.5 select-none">
          {currentTime.toFixed(1)}s / {duration.toFixed(1)}s
        </span>
      </div>

      {/* 4. Controls: CC Studio & Downloads */}
      <div className="flex items-center gap-1">
        {/* CC Subtitles Studio Button */}
        <button
          type="button"
          onClick={() => setShowCCStudio(!showCCStudio)}
          className={`px-2.5 py-1 rounded-full text-[9px] font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-sm ${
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
          className="px-2.5 py-1 rounded-full bg-[#14161D] hover:bg-[#2A2E3D] border border-[#2A2E3D] disabled:opacity-50 text-[#C0C2B8] hover:text-white text-[9px] font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-sm"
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
          className="px-3 py-1 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] border border-[#2A2E3D] disabled:opacity-50 text-[#0A0B0E] text-[9.5px] font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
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

