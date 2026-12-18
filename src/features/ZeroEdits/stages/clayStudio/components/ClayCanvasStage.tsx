import React from "react";
import { motion } from "framer-motion";
import { Play, Pause, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { ClayTopicPreset } from "../clayStudioConstants";

interface ClayCanvasStageProps {
  currentPreset: ClayTopicPreset;
  selectedPresetId: string;
  is12Fps: boolean;
  setIs12Fps: (val: boolean) => void;
  isAudioEnabled: boolean;
  setIsAudioEnabled: (val: boolean) => void;
  renderTime: number;
  cameraZoom: number;
  scaleX: number;
  scaleY: number;
  jarY: number;
  rotation: number;
  isBlinking: boolean;
  titleWords: string[];
  metricProgress: number;
  isSubtitleVisible: boolean;
  currentTime: number;
  setCurrentTime: (time: number) => void;
  isPlaying: boolean;
  setIsPlaying: (val: boolean) => void;
  playbackSpeed: number;
  setPlaybackSpeed: (speed: number) => void;
  onResetTimer: () => void;
}

export const ClayCanvasStage: React.FC<ClayCanvasStageProps> = ({
  currentPreset,
  selectedPresetId,
  is12Fps,
  setIs12Fps,
  isAudioEnabled,
  setIsAudioEnabled,
  renderTime,
  cameraZoom,
  scaleX,
  scaleY,
  jarY,
  rotation,
  isBlinking,
  titleWords,
  metricProgress,
  isSubtitleVisible,
  currentTime,
  setCurrentTime,
  isPlaying,
  setIsPlaying,
  playbackSpeed,
  setPlaybackSpeed,
  onResetTimer,
}) => {
  return (
    <div className="w-full max-w-[380px] bg-[#0C0C0E] border border-white/10 rounded-3xl p-3 shadow-2xl relative font-['Poppins']">
      {/* Header info bar */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 px-1">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D5FF40] animate-pulse" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-white">
            Clay 3D Canvas (9:16)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIs12Fps(!is12Fps)}
            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition ${
              is12Fps
                ? "bg-[#D5FF40] text-black border-[#D5FF40]"
                : "bg-black/60 text-[#C0C2B8] border-white/10"
            }`}
            title="Toggle 12 FPS Stop-Motion stepping cadence"
          >
            {is12Fps ? "12 FPS Step" : "60 FPS Fluid"}
          </button>
          <button
            onClick={() => setIsAudioEnabled(!isAudioEnabled)}
            className="p-1 rounded-md text-[#C0C2B8] hover:text-white transition"
            title="Toggle Clay SFX Synthesizer"
          >
            {isAudioEnabled ? <Volume2 size={15} /> : <VolumeX size={15} className="text-[#C0C2B8]/40" />}
          </button>
        </div>
      </div>

      {/* Vertical Video Stage (9:16 Aspect Ratio) */}
      <div
        className="relative w-full aspect-[9/16] rounded-2xl overflow-hidden border border-white/10 shadow-inner select-none"
        style={{
          background: "linear-gradient(180deg, #FBE8D3 0%, #F5D2B3 55%, #E9C46A 100%)",
        }}
      >
        {/* Camera Push-in Wrapper */}
        <div
          className="w-full h-full relative flex flex-col items-center justify-between p-5 transition-transform duration-75"
          style={{
            transform: `scale(${cameraZoom})`,
            transformOrigin: "center 55%",
          }}
        >
          {/* Subtle Table Horizon Line */}
          <div
            className="absolute bottom-0 left-0 right-0 h-[42%] bg-gradient-to-t from-[#E5A86D] via-[#F4A261] to-[#FBE8D3] border-t-2 border-[#D48C18]/40"
            style={{
              borderRadius: "40% 40% 0 0 / 12px",
            }}
          />

          {/* Soft Studio Shadow beneath character */}
          <div
            className="absolute bottom-[35%] w-[140px] h-[34px] rounded-full bg-[#3D2612]/25 blur-[6px] transition-all duration-75"
            style={{
              transform: `scale(${scaleX * 1.05}, ${scaleY * 0.45}) translate(${jarY * 0.1}px, ${-jarY * 0.15}px)`,
              opacity: jarY < -50 ? 0.2 : 0.6,
            }}
          />

          {/* TOP: Pop-in Word-by-Word Title (0.8s - 1.6s) */}
          <div className="relative z-20 w-full pt-4 flex flex-col items-center text-center">
            <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-[260px]">
              {titleWords.map((word, idx) => {
                const wordPopTime = 0.8 + idx * 0.24;
                const isVisible = renderTime >= wordPopTime;
                const isPill = word.toUpperCase() === currentPreset.pillWord.toUpperCase();

                if (!isVisible) return null;

                if (isPill) {
                  return (
                    <span
                      key={idx}
                      className="inline-block px-3 py-1 rounded-full text-white font-extrabold text-[15px] tracking-wide shadow-[0px_4px_10px_rgba(231,111,81,0.5)] border-2 border-[#FFFDF7]"
                      style={{
                        backgroundColor: "#E76F51",
                        transform: `scale(${renderTime < wordPopTime + 0.14 ? 1.25 : 1.0})`,
                        transition: "transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1)",
                      }}
                    >
                      {word}
                    </span>
                  );
                }

                return (
                  <span
                    key={idx}
                    className="font-black text-[17px] tracking-tight text-[#FFFDF7] drop-shadow-[0_2px_4px_rgba(20,20,20,0.6)]"
                    style={{
                      transform: `scale(${renderTime < wordPopTime + 0.12 ? 1.18 : 1.0})`,
                      transition: "transform 0.12s ease-out",
                    }}
                  >
                    {word}
                  </span>
                );
              })}
            </div>
          </div>

          {/* MIDDLE: Animated Clay Character with Drop & Squash/Stretch */}
          <div
            className="relative z-10 flex flex-col items-center justify-center my-auto transition-transform duration-75"
            style={{
              transform: `translateY(${jarY}px) scale(${scaleX}, ${scaleY}) rotate(${rotation}deg)`,
              transformOrigin: "bottom center",
            }}
          >
            {/* Clay Jar Character Illustration */}
            <div className="relative w-[130px] h-[155px] flex flex-col items-center">
              {/* Clay Lid */}
              <div
                className="w-[90px] h-[26px] rounded-t-xl rounded-b-md border-3 border-[#2A170B] shadow-[0_4px_0_#9E452E] flex items-center justify-center relative z-20"
                style={{ backgroundColor: "#E76F51" }}
              >
                <div className="w-[30px] h-[6px] rounded-full bg-[#FFFDF7]/40 mb-1" />
              </div>

              {/* Clay Jar Neck & Ribbon */}
              <div className="w-[74px] h-[12px] bg-[#C85A3E] border-x-3 border-[#2A170B] z-15" />

              {/* Clay Jar Body with Honey Glow */}
              <div
                className="w-[126px] h-[120px] rounded-3xl border-3 border-[#2A170B] shadow-[inset_0_-8px_0_rgba(0,0,0,0.15),0_6px_14px_rgba(40,20,5,0.3)] flex flex-col items-center justify-center relative overflow-hidden"
                style={{
                  background:
                    selectedPresetId === "octopus"
                      ? "linear-gradient(180deg, #F4A261 0%, #E76F51 100%)"
                      : selectedPresetId === "banana"
                      ? "linear-gradient(180deg, #FFE17D 0%, #F4A261 100%)"
                      : selectedPresetId === "trees"
                      ? "linear-gradient(180deg, #2A9D8F 0%, #264653 100%)"
                      : "linear-gradient(180deg, #F4A261 0%, #D48C18 70%, #B8730E 100%)",
                }}
              >
                {/* Clay highlight streak */}
                <div className="absolute top-2 left-3 w-[16px] h-[40px] rounded-full bg-[#FFFDF7]/45 rotate-[18deg]" />

                {/* Character Face: Big Bead Eyes with Specular Highlights */}
                <div className="flex items-center gap-7 mt-[-10px] relative z-10">
                  {/* Left Eye */}
                  <div
                    className="w-[16px] h-[16px] rounded-full bg-[#1A1A1A] border border-[#000] relative flex items-start justify-end p-0.5 transition-transform"
                    style={{
                      height: isBlinking ? "2px" : "16px",
                      transform: isBlinking ? "scaleY(0.1)" : "none",
                    }}
                  >
                    {!isBlinking && (
                      <>
                        <div className="w-[5px] h-[5px] rounded-full bg-white mr-0.5 mt-0.5" />
                        <div className="w-[2px] h-[2px] rounded-full bg-white absolute bottom-1 left-1" />
                      </>
                    )}
                  </div>

                  {/* Right Eye */}
                  <div
                    className="w-[16px] h-[16px] rounded-full bg-[#1A1A1A] border border-[#000] relative flex items-start justify-end p-0.5 transition-transform"
                    style={{
                      height: isBlinking ? "2px" : "16px",
                      transform: isBlinking ? "scaleY(0.1)" : "none",
                    }}
                  >
                    {!isBlinking && (
                      <>
                        <div className="w-[5px] h-[5px] rounded-full bg-white mr-0.5 mt-0.5" />
                        <div className="w-[2px] h-[2px] rounded-full bg-white absolute bottom-1 left-1" />
                      </>
                    )}
                  </div>
                </div>

                {/* Clay Rosy Cheeks */}
                <div className="w-full flex items-center justify-between px-5 mt-[-2px] opacity-75">
                  <div className="w-[12px] h-[6px] rounded-full bg-[#E76F51]" />
                  <div className="w-[12px] h-[6px] rounded-full bg-[#E76F51]" />
                </div>

                {/* Happy Clay Smile */}
                <div className="w-[20px] h-[10px] border-b-3 border-[#1A1A1A] rounded-b-full mt-[-2px]" />

                {/* Clay Label / Emblem on belly */}
                <div className="mt-2 px-2.5 py-0.5 rounded-md bg-[#FFFDF7] border border-[#2A170B]/60 text-[9px] font-black text-[#2A170B] tracking-wider uppercase shadow-xs">
                  {selectedPresetId === "honey"
                    ? "PURE HONEY"
                    : selectedPresetId === "octopus"
                    ? "3 HEARTS"
                    : selectedPresetId === "banana"
                    ? "100% BERRY"
                    : "MYCELIUM"}
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM: Metric Counter & Physical Clay Bar (1.8s - 3.2s) + Subtitle (3.0s - 4.8s) */}
          <div className="relative z-20 w-full flex flex-col items-center gap-2 pb-2">
            {/* Metric Counter & Clay Bar */}
            {renderTime >= 1.8 && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-[260px] bg-[#FFFDF7]/95 border border-[#2A170B]/20 rounded-xl p-2.5 shadow-md flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-[#E76F51] tracking-wider">
                    Physical Evidence
                  </span>
                  <span className="text-[14px] font-black text-[#0C0C0E]">
                    {metricProgress >= 0.98
                      ? `${currentPreset.metricNumber} ${currentPreset.metricLabel}`
                      : `${Math.round(metricProgress * (parseInt(currentPreset.metricNumber.replace(/[^0-9]/g, "")) || 100))} ${currentPreset.metricLabel}`}
                  </span>
                </div>

                {/* Clay Progress Bar */}
                <div className="w-full h-3 bg-black/10 rounded-full border border-black/10 overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full transition-all duration-75 shadow-xs"
                    style={{
                      width: `${Math.min(100, Math.max(8, metricProgress * 100))}%`,
                      background: "linear-gradient(90deg, #F4A261 0%, #E76F51 100%)",
                    }}
                  />
                </div>
              </motion.div>
            )}

            {/* Subtitle with highlighted keyword */}
            {isSubtitleVisible && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-[270px] bg-[#0C0C0E]/90 text-white border border-white/20 rounded-xl px-3 py-1.5 text-center shadow-lg"
              >
                <p className="text-[11px] font-semibold leading-tight text-white">
                  {currentPreset.subtitle.split(currentPreset.subtitleHighlight)[0]}
                  <span className="text-[#D5FF40] font-black underline decoration-2 underline-offset-2">
                    {currentPreset.subtitleHighlight}
                  </span>
                  {currentPreset.subtitle.split(currentPreset.subtitleHighlight)[1]}
                </p>
              </motion.div>
            )}
          </div>

          {/* Tactile 35mm Film Grain Simulation Overlay */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-overlay"
            style={{
              backgroundImage: `radial-gradient(#000 1px, transparent 1px)`,
              backgroundSize: "4px 4px",
            }}
          />
        </div>
      </div>

      {/* Playback Scrub & Control Bar */}
      <div className="mt-3 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <input
            type="range"
            min="0"
            max="5"
            step="0.05"
            value={currentTime}
            onChange={(e) => setCurrentTime(parseFloat(e.target.value))}
            className="w-full h-1.5 bg-black/60 rounded-lg appearance-none cursor-pointer accent-[#D5FF40]"
          />
          <span className="font-mono text-[11px] font-bold text-white w-[38px] text-right">
            {renderTime.toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5">
            <button data-zl-action="play"
              onClick={() => setIsPlaying(!isPlaying)}
              className="p-1.5 rounded-lg border border-white/10 bg-[#18181B] text-white hover:bg-white/10 transition"
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button
              onClick={onResetTimer}
              className="p-1.5 rounded-lg border border-white/10 bg-[#18181B] text-white hover:bg-white/10 transition"
              title="Restart reel to 0.0s"
            >
              <RotateCcw size={14} />
            </button>
          </div>

          <div className="flex items-center gap-1">
            {[0.5, 1.0, 1.5].map((speed) => (
              <button
                key={speed}
                onClick={() => setPlaybackSpeed(speed)}
                className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-md border transition ${
                  playbackSpeed === speed
                    ? "bg-[#D5FF40] text-black border-[#D5FF40]"
                    : "bg-[#18181B] text-[#C0C2B8] border-white/10 hover:text-white"
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

