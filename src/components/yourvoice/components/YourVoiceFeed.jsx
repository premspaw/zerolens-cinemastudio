import React, { useEffect, useState } from 'react';
import { Play, Pause, Trash2, Download, Copy, Loader2, Sparkles } from 'lucide-react';

const WAVE_BARS = [40, 75, 55, 95, 30, 85, 60, 100, 45, 90, 70, 35, 80, 50, 95, 65, 40, 85];

export const ChatAudioPlayer = React.memo(function ChatAudioPlayer({
  isPlaying,
  onTogglePlay,
  audioProgress,
  onSeek,
  playbackRate,
  onChangePlaybackRate,
}) {
  return (
    <div className="bg-black/60 border border-white/10 rounded-2xl p-3.5 space-y-3 shadow-inner">
      <div className="flex items-center gap-3">
        {/* Play/Pause Button */}
        <button data-zl-action="play"
          onClick={onTogglePlay}
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors shrink-0 cursor-pointer shadow-lg ${
            isPlaying
              ? 'bg-[#D5FF40] text-black shadow-[#D5FF40]/30'
              : 'bg-white/10 hover:bg-[#D5FF40] text-white hover:text-black'
          }`}
          title={isPlaying ? 'Pause speech' : 'Play speech'}
        >
          {isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        {/* Visualizer & Progress bar (Pure CSS — zero Framer Motion loops per card) */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-0.5 sm:gap-1 h-6 px-1">
            {WAVE_BARS.map((h, i) => (
              <div
                key={i}
                style={{
                  height: `${isPlaying ? h : Math.max(22, Math.round(h * 0.42))}%`,
                  animationDelay: isPlaying ? `${(i % 6) * 110}ms` : undefined,
                }}
                className={`flex-1 rounded-full min-w-[2px] transition-[height,background-color] duration-200 ${
                  isPlaying ? 'bg-[#D5FF40] animate-pulse' : 'bg-[#C0C2B8]/35'
                }`}
              />
            ))}
          </div>

          {/* Interactive Seek Bar */}
          <div
            onClick={onSeek}
            className="h-1.5 bg-white/10 rounded-full cursor-pointer relative overflow-hidden group"
          >
            <div
              className="absolute left-0 top-0 bottom-0 bg-[#D5FF40] rounded-full transition-[width] duration-100 group-hover:bg-[#e4ff70]"
              style={{ width: `${Math.min(100, Math.max(0, audioProgress || 0))}%` }}
            />
          </div>
        </div>

        {/* Playback speed toggle */}
        <button
          onClick={onChangePlaybackRate}
          className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-mono text-white/60 hover:text-white transition-colors cursor-pointer shrink-0"
          title="Playback speed"
        >
          {playbackRate}x
        </button>
      </div>
    </div>
  );
});

function GeneratingAudioCard({ voiceLabel, promptText, isSfx }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  return (
    <article
      role="status"
      aria-live="polite"
      className="vs-stack rounded-2xl border border-[#D5FF40]/45 bg-gradient-to-br from-[#D5FF40]/12 via-[#111510] to-[#0B0D0E] p-4 shadow-[0_0_28px_rgba(213,255,64,0.12)]"
    >
      <div className="vs-line vs-between">
        <div className="flex items-center gap-2 min-w-0">
          <Loader2 className="size-4 text-[#D5FF40] animate-spin shrink-0" />
          <strong className="text-[#E9FF8F] truncate">
            {isSfx ? 'Creating Sound Effect…' : `Generating Speech · ${voiceLabel || 'Google Voice'}`}
          </strong>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-black/50 border border-[#D5FF40]/30 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#D5FF40] tabular-nums shrink-0">
          <Sparkles className="size-3" />
          {mm}:{ss}
        </span>
      </div>
      {promptText && (
        <p className="text-xs text-neutral-300 line-clamp-2 opacity-90">{promptText}</p>
      )}
      <div className="flex items-center gap-1 h-7 px-1">
        {WAVE_BARS.map((h, i) => (
          <div
            key={i}
            style={{
              height: `${Math.max(24, Math.round(h * 0.7))}%`,
              animationDelay: `${(i % 6) * 120}ms`,
            }}
            className="flex-1 rounded-full min-w-[2px] bg-[#D5FF40]/75 animate-pulse"
          />
        ))}
      </div>
      <small className="text-[11px] text-neutral-400">
        Synthesizing high-definition 24kHz audio — it will auto-play when ready.
      </small>
    </article>
  );
}

export default function YourVoiceFeed(s) {
  return (
    <>
      {s.generating && (
        <GeneratingAudioCard
          voiceLabel={s.activeVoiceDisplayName}
          promptText={s.prompt}
          isSfx={s.studioMode === 'sfx'}
        />
      )}
      {s.loadingHistory && !s.history.length && (
        <div className="flex items-center gap-2 py-4 text-xs text-neutral-400">
          <Loader2 className="size-3.5 animate-spin text-[#D5FF40]" />
          <span>Loading audio history…</span>
        </div>
      )}
      {[...s.history].reverse().map((item) => {
        const playing = s.playingId === item.id;
        return (
          <article key={item.id} className="vs-stack">
            <div className="vs-line vs-between">
              <strong>{item.voiceName || 'Audio'}</strong>
              <small>
                {new Date(item.timestamp).toLocaleString()}
                {item.creditsCharged != null && ' · ' + item.creditsCharged + ' Shorts'}
              </small>
            </div>
            {item.prompt && <p>{item.prompt}</p>}
            <ChatAudioPlayer
              isPlaying={playing}
              onTogglePlay={() => s.handlePlayAudio(item.id, item.url)}
              audioProgress={playing ? s.playbackProgress : 0}
              onSeek={playing ? s.handleSeek : undefined}
              playbackRate={s.playbackRate}
              onChangePlaybackRate={s.cyclePlaybackRate}
            />
            <div className="vs-line">
              <button disabled={s.generating} onClick={() => s.handleReuseSettings(item)}>
                Reuse
              </button>
              <button onClick={() => s.copyToClipboard(item.url)}>
                <Copy />
                Copy Link
              </button>
              <button disabled={s.downloadingId === item.id} onClick={() => s.handleDownloadAudio(item)}>
                <Download />
                Save
              </button>
              <button aria-label="Delete audio" onClick={(e) => s.handleDeleteHistoryItem(item.id, e)}>
                <Trash2 />
              </button>
            </div>
          </article>
        );
      })}
    </>
  );
}
