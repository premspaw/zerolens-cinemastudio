import React from 'react';
import { 
  Play, 
  Pause, 
  Download, 
  Trash2, 
  Loader2, 
  Sparkles, 
  Music, 
  Copy, 
  Clock, 
  Globe, 
  RotateCcw, 
  Mic, 
  AudioWaveform, 
  ChevronRight 
} from 'lucide-react';
import { motion } from 'framer-motion';
import { VOICES, QUICK_PROMPTS } from '../yourVoiceConstants';

export function ChatAudioPlayer({ item, isPlaying, onTogglePlay, audioProgress, onSeek, playbackRate, onChangePlaybackRate }) {
  const bars = [40, 75, 55, 95, 30, 85, 60, 100, 45, 90, 70, 35, 80, 50, 95, 65, 40, 85];

  return (
    <div className="bg-black/60 border border-white/10 rounded-2xl p-3.5 space-y-3 shadow-inner">
      <div className="flex items-center gap-3">
        {/* Play/Pause Button */}
        <button
          onClick={onTogglePlay}
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer shadow-lg ${
            isPlaying 
              ? 'bg-[#D5FF40] text-black shadow-[#D5FF40]/30 scale-105' 
              : 'bg-white/10 hover:bg-[#D5FF40] text-white hover:text-black hover:scale-105'
          }`}
          title={isPlaying ? 'Pause speech' : 'Play speech'}
        >
          {isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        {/* Visualizer & Progress bar */}
        <div className="flex-1 min-w-0 space-y-1.5">
          {/* Animated sound wave bars */}
          <div className="flex items-center gap-0.5 sm:gap-1 h-6 px-1">
            {bars.map((h, i) => {
              const active = isPlaying;
              return (
                <motion.div
                  key={i}
                  animate={active ? {
                    height: [`${Math.max(15, h * 0.3)}%`, `${h}%`, `${Math.max(20, h * 0.5)}%`],
                    opacity: [0.6, 1, 0.7]
                  } : { height: `${Math.max(20, h * 0.4)}%`, opacity: 0.35 }}
                  transition={active ? {
                    duration: 0.6 + (i % 5) * 0.1,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut'
                  } : { duration: 0.2 }}
                  className={`flex-1 rounded-full min-w-[2px] ${active ? 'bg-[#D5FF40]' : 'bg-[#C0C2B8]/40'}`}
                />
              );
            })}
          </div>

          {/* Interactive Seek Bar */}
          <div 
            onClick={onSeek}
            className="h-1.5 bg-white/10 rounded-full cursor-pointer relative overflow-hidden group"
          >
            <div 
              className="absolute left-0 top-0 bottom-0 bg-[#D5FF40] rounded-full transition-all duration-100 group-hover:bg-[#e4ff70]"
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
}

export default function YourVoiceFeed({
  history,
  loadingHistory,
  playingId,
  playbackProgress,
  playbackRate,
  cyclePlaybackRate,
  handlePlayAudio,
  handleSeek,
  handleReuseSettings,
  copyToClipboard,
  handleDownloadAudio,
  downloadingId,
  handleDeleteHistoryItem,
  generating,
  voiceName,
  selectedStyle,
  getEstimatedShorts,
  chatBottomRef,
  setPrompt,
  textareaRef
}) {
  return (
    <main className="flex-1 min-h-0 w-full max-w-full overflow-y-auto overflow-x-hidden overscroll-y-contain custom-scrollbar px-2.5 sm:px-6 md:px-8 py-4 sm:py-6 space-y-5 font-['Poppins',sans-serif]">
      <div className="max-w-4xl mx-auto w-full min-w-0 space-y-5">
        
        {/* Welcome Screen / Empty State */}
        {history.length === 0 && !loadingHistory && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="py-8 sm:py-12 px-4 rounded-3xl border border-white/[0.08] bg-gradient-to-b from-white/[0.03] to-transparent text-center space-y-6 backdrop-blur-sm"
          >
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#D5FF40]/20 to-neutral-900 border border-[#D5FF40]/30 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(213,255,64,0.15)]">
              <AudioWaveform className="w-8 h-8 text-[#D5FF40]" />
            </div>

            <div className="space-y-2 max-w-lg mx-auto">
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white">
                ElevenLabs Voice Studio
              </h2>
              <p className="text-xs sm:text-sm text-[#C0C2B8] leading-relaxed">
                Type your script below to generate ultra-realistic speech with ElevenLabs voices, clone your own voice, transform recordings, create sound effects, or isolate clean vocals.
              </p>
            </div>

            {/* Quick Template Prompts */}
            <div className="space-y-2 max-w-2xl mx-auto text-left pt-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#C0C2B8]/50 px-1">
                Try an example script:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {QUICK_PROMPTS.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setPrompt(p.text);
                      if (textareaRef?.current) textareaRef.current.focus();
                    }}
                    className="p-3 rounded-xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/5 hover:border-[#D5FF40]/30 transition-all text-left space-y-1 group cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white/90 group-hover:text-[#D5FF40] transition-colors">{p.title}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-white/20 group-hover:text-[#D5FF40] transition-colors" />
                    </div>
                    <p className="text-[11px] text-[#C0C2B8] line-clamp-2 leading-relaxed font-mono">
                      {p.text}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Loading History Indicator */}
        {loadingHistory && (
          <div className="py-12 text-center text-white/30 flex flex-col items-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-[#D5FF40]" />
            <p className="text-xs font-black uppercase tracking-wider text-[#D5FF40]">Loading Voice Stream...</p>
          </div>
        )}

        {/* Conversation Stream */}
        {history.map((item) => {
          const isThisAudioPlaying = playingId === item.id;
          const isEleven = item.provider === 'elevenlabs';
          const itemVoice = !isEleven ? VOICES.find(v => v.name === item.voiceName) : null;
          const modeLabel =
            item.mode === 'sfx'
              ? 'ElevenLabs SFX'
              : item.mode === 'voice-changer'
              ? 'Voice Changer'
              : item.mode === 'audio-isolation'
              ? 'Voice Isolator'
              : isEleven
              ? 'ElevenLabs TTS'
              : itemVoice?.gender === 'Female'
              ? '♀ Female'
              : '♂ Male';
          const isMp3 = isEleven || (item.url && item.url.toLowerCase().includes('.mp3'));
          const ext = isMp3 ? 'mp3' : 'wav';
          const formatLabel = item.format || (isMp3 ? 'MP3 44.1kHz' : '24kHz PCM WAV');

          return (
            <div key={item.id} className="space-y-4">
              
              {/* User Prompt Message (Right Bubble) */}
              <div className="flex justify-end">
                <div className="max-w-xl bg-[#151520] border border-white/10 rounded-2xl rounded-tr-sm px-4 py-3 shadow-lg space-y-2 group">
                  <div className="flex items-center justify-between gap-3 text-[10px] text-[#C0C2B8]/60 font-mono">
                    <span className="font-bold text-white/60">You</span>
                    <div className="flex items-center gap-2">
                      <span>{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <button
                        onClick={() => handleReuseSettings(item)}
                        className="opacity-0 group-hover:opacity-100 hover:text-[#D5FF40] transition-opacity cursor-pointer flex items-center gap-1"
                        title="Reuse this prompt & settings"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reuse</span>
                      </button>
                    </div>
                  </div>
                  
                  <p className="text-xs sm:text-sm text-white/90 leading-relaxed break-words whitespace-pre-wrap">
                    {/* Highlight bracket tags like [whispers] */}
                    {(item.prompt || '').split(/(\[[^\]]+\])/g).map((chunk, ci) => {
                      if (chunk.startsWith('[') && chunk.endsWith(']')) {
                        return (
                          <span key={ci} className="text-[#D5FF40] font-bold font-mono px-1 py-0.5 bg-[#D5FF40]/10 rounded border border-[#D5FF40]/20 mx-0.5">
                            {chunk}
                          </span>
                        );
                      }
                      return chunk;
                    })}
                  </p>
                </div>
              </div>

              {/* AI Assistant Audio Response Message (Left Bubble) */}
              <div className="flex justify-start items-start gap-3 max-w-2xl w-full">
                {/* Avatar */}
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#D5FF40]/20 to-neutral-950 border border-[#D5FF40]/40 flex items-center justify-center shrink-0 shadow-md">
                  <span className="text-xs font-black text-[#D5FF40]">
                    {isEleven ? '11' : (item.voiceName?.substring(0, 2).toUpperCase() || 'AI')}
                  </span>
                </div>

                {/* Main Response Box */}
                <div className="flex-1 bg-zinc-950/80 border border-white/10 rounded-2xl rounded-tl-sm p-4 space-y-4 backdrop-blur-md shadow-xl">
                  
                  {/* Header: Voice & Metrics Details */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-tight text-white flex items-center gap-1.5">
                        {item.voiceName}
                      </span>
                      <span className={`text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                        isEleven
                          ? 'bg-purple-500/15 text-purple-300 border-purple-400/30'
                          : 'bg-white/5 text-[#D5FF40] border-white/10'
                      }`}>
                        {modeLabel}
                      </span>
                    </div>
                    
                    {(() => {
                      const deductedShorts =
                        typeof item.creditsCharged === 'number'
                          ? item.creditsCharged
                          : item.pricing?.totalOurCostUSD !== undefined
                          ? Math.max(0.5, Math.ceil(item.pricing.totalOurCostUSD * 96 * 10) / 10)
                          : null;
                      if (deductedShorts === null) return null;
                      return (
                        <div className="text-[9.5px] font-mono text-[#D5FF40] bg-[#D5FF40]/10 border border-[#D5FF40]/25 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5 text-[#D5FF40]" />
                          <span className="font-bold">{deductedShorts}⚡ Shorts deducted</span>
                        </div>
                      );
                    })()}
                    {!item.pricing && item.model && (
                      <div className="text-[9px] font-mono text-[#C0C2B8]/60">
                        {item.model}
                      </div>
                    )}
                  </div>

                  {/* Interactive Player */}
                  <ChatAudioPlayer 
                    item={item}
                    isPlaying={isThisAudioPlaying}
                    onTogglePlay={() => handlePlayAudio(item.id, item.url)}
                    audioProgress={isThisAudioPlaying ? playbackProgress : 0}
                    onSeek={handleSeek}
                    playbackRate={playbackRate}
                    onChangePlaybackRate={cyclePlaybackRate}
                  />

                  {/* Generated Voice Options Badges */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <div className="flex items-center gap-1 text-[8.5px] font-bold uppercase tracking-wider bg-[#D5FF40]/10 text-[#D5FF40] border border-[#D5FF40]/25 px-2 py-0.5 rounded-lg">
                      <Mic className="w-3 h-3" /> {isEleven ? 'ElevenLabs' : 'Gemini'}: {item.voiceName}
                    </div>

                    {item.style && item.style !== 'Default' && (
                      <div className="flex items-center gap-1 text-[8.5px] font-medium text-white/60 bg-white/5 border border-white/5 px-2 py-0.5 rounded-lg">
                        <Sparkles className="w-3 h-3 text-amber-400" /> Style: {item.style}
                      </div>
                    )}

                    {item.pace && item.pace !== 'Default' && (
                      <div className="flex items-center gap-1 text-[8.5px] font-medium text-white/60 bg-white/5 border border-white/5 px-2 py-0.5 rounded-lg">
                        <Clock className="w-3 h-3 text-cyan-400" /> Pace: {item.pace}
                      </div>
                    )}

                    {item.accent && item.accent !== 'Neutral' && (
                      <div className="flex items-center gap-1 text-[8.5px] font-medium text-white/60 bg-white/5 border border-white/5 px-2 py-0.5 rounded-lg">
                        <Globe className="w-3 h-3 text-purple-400" /> Accent: {item.accent}
                      </div>
                    )}

                    {item.language && item.language !== 'English' && (
                      <div className="flex items-center gap-1 text-[8.5px] font-medium text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 px-2 py-0.5 rounded-lg">
                        <Globe className="w-3 h-3" /> Lang: {item.language}
                      </div>
                    )}

                    <div className="text-[8.5px] font-mono text-white/30 bg-black/40 px-2 py-0.5 rounded-lg border border-white/5 ml-auto">
                      {formatLabel}
                    </div>
                  </div>

                  {/* Bottom Actions Row */}
                  <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs text-white/50">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => copyToClipboard(item.url)}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 hover:text-white transition-colors cursor-pointer text-[10px]"
                        title="Copy direct audio URL"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy link</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadAudio(item)}
                        disabled={downloadingId === item.id}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D5FF40]/15 hover:bg-[#D5FF40] text-[#D5FF40] hover:text-black font-bold transition-colors cursor-pointer text-[10px] disabled:opacity-50"
                        title={`Save ${ext.toUpperCase()} directly to your device (stays on this page)`}
                      >
                        {downloadingId === item.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        <span>{downloadingId === item.id ? 'Saving...' : `Save ${ext.toUpperCase()}`}</span>
                      </button>

                      <button
                        onClick={() => handleReuseSettings(item)}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-[#D5FF40]/20 hover:text-[#D5FF40] transition-colors cursor-pointer text-[10px]"
                        title="Load this prompt and voice settings into chat composer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Use in Chat</span>
                      </button>
                    </div>

                    <button
                      onClick={(e) => handleDeleteHistoryItem(item.id, e)}
                      className="p-1.5 rounded-lg hover:bg-red-500/15 hover:text-red-400 text-white/30 transition-colors cursor-pointer"
                      title="Delete generation"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                </div>
              </div>

            </div>
          );
        })}

        {/* Synthesizing indicator bubble while generating */}
        {generating && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-start items-start gap-3 max-w-lg w-full"
          >
            <div className="w-9 h-9 rounded-xl bg-[#D5FF40]/20 border border-[#D5FF40] flex items-center justify-center shrink-0">
              <Loader2 className="w-4 h-4 animate-spin text-[#D5FF40]" />
            </div>
            <div className="bg-zinc-950/90 border border-[#D5FF40]/40 rounded-2xl rounded-tl-sm p-4 space-y-2 backdrop-blur-md shadow-xl w-full">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-[#D5FF40] flex items-center gap-2">
                  <Music className="w-3.5 h-3.5 animate-bounce" /> Synthesizing Speech...
                </span>
                <span className="text-[9px] font-mono text-[#C0C2B8]/60">~{getEstimatedShorts()}⚡</span>
              </div>
              <p className="text-[11px] text-[#C0C2B8]">
                Generating vocal performance using <strong className="text-white">{voiceName}</strong> with {selectedStyle !== 'Default' ? selectedStyle : 'natural'} style...
              </p>
              <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden">
                <motion.div 
                  animate={{ x: ['-100%', '100%'] }} 
                  transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-1/3 h-full bg-[#D5FF40] rounded-full" 
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* Anchor to scroll to bottom */}
        <div ref={chatBottomRef} className="h-4" />
      </div>
    </main>
  );
}

