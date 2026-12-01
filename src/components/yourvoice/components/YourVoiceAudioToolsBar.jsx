import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  Mic,
  Square,
  FileAudio,
  X,
  Loader2,
  Wand2,
  Sparkles,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';
import { ELEVENLABS_STS_MODELS } from '../yourVoiceConstants';
import { calculateVoiceShorts } from '../../../config/shortsConfig';
import { useAppStore } from '../../../store';
import { canAccessStudioFeature } from '../../../config/planTiers';

export default function YourVoiceAudioToolsBar({
  studioMode, // 'voice-changer' | 'audio-isolation'
  allElevenLabsVoices,
  selectedElevenVoiceId,
  setSelectedElevenVoiceId,
  stsModelId,
  setStsModelId,
  stsRemoveNoise,
  setStsRemoveNoise,
  generating,
  handleVoiceChanger,
  handleAudioIsolation,
}) {
  const [audioFile, setAudioFile] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size > 0) {
          setAudioFile(new File([blob], `recording_${Date.now()}.webm`, { type: mimeType }));
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSec(0);
      timerRef.current = setInterval(() => setRecordingSec((s) => s + 1), 1000);
    } catch (err) {
      console.error('Mic recording failed:', err);
    }
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const onRun = async () => {
    if (!audioFile) return;
    if (studioMode === 'voice-changer') {
      await handleVoiceChanger(audioFile);
    } else {
      await handleAudioIsolation(audioFile);
    }
    setAudioFile(null);
  };

  const userProfile = useAppStore((s) => s.userProfile);
  const storeIsAdmin = useAppStore((s) => s.isAdmin);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const isChanger = studioMode === 'voice-changer';
  const hasToolAccess = canAccessStudioFeature(
    isChanger ? 'voice_dubbing' : 'audio_isolation',
    userProfile,
    storeIsAdmin
  );
  const costShorts = calculateVoiceShorts({
    mode: studioMode,
    fileBytes: audioFile?.size || 0,
  });

  return (
    <footer className="shrink-0 w-full max-w-full overflow-x-hidden px-2 pt-1.5 pb-1 md:p-4 bg-[#07070a] border-t border-white/10 z-30 font-['Poppins',sans-serif]">
      <div className="max-w-4xl mx-auto w-full space-y-2.5">
        {!hasToolAccess && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#D5FF40]/35 bg-[#151C10] px-3.5 py-2 text-xs">
            <span className="text-[#DCE0EA]">
              <strong className="text-[#D5FF40]">
                {isChanger ? 'AI Voice Dubbing & Multilingual STS' : 'Studio Vocal Isolator'}
              </strong>{' '}
              unlocks on Director (₹4,999 / $55) &amp; Agency Max (₹9,999 / $109).
            </span>
            <button
              type="button"
              onClick={() => setActiveTab?.('pricing')}
              className="rounded-lg bg-[#D5FF40] px-3 py-1 text-[11px] font-extrabold text-[#08090C] hover:brightness-105 cursor-pointer"
            >
              Upgrade Plan
            </button>
          </div>
        )}
        <div className="rounded-2xl border border-white/10 bg-[#12121a]/95 p-3 sm:p-4 shadow-2xl flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* Upload Audio */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-[#D5FF40]/15 border border-white/15 hover:border-[#D5FF40]/40 text-xs font-bold text-white transition-all cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#D5FF40]" />
                <span>{audioFile ? 'Change Audio' : 'Upload Audio'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,video/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setAudioFile(f);
                  e.target.value = '';
                }}
                className="hidden"
              />

              {/* Record Audio */}
              <button
                type="button"
                onClick={isRecording ? stopRecording : startRecording}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  isRecording
                    ? 'bg-red-500/20 border-red-500 text-red-300'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/15 text-white'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-red-400 text-red-400 animate-pulse" />
                    <span>Stop ({recordingSec}s)</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5 text-[#D5FF40]" />
                    <span>Record Mic</span>
                  </>
                )}
              </button>

              {/* Selected File Chip */}
              {audioFile ? (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#D5FF40]/10 border border-[#D5FF40]/30 text-xs text-[#D5FF40] max-w-xs">
                  <FileAudio className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate font-semibold">{audioFile.name}</span>
                  <button
                    type="button"
                    onClick={() => setAudioFile(null)}
                    className="hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <span className="text-[11px] text-[#C0C2B8]/70">
                  {isChanger
                    ? 'Upload or record speech to dub or transform across 29+ languages & cloned voices'
                    : 'Upload or record noisy audio to strip background noise & music'}
                </span>
              )}
            </div>

            {/* Voice Changer target voice & model options */}
            {isChanger && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/5 text-[11px]">
                <div className="relative flex items-center">
                  <Mic className="w-3 h-3 text-[#D5FF40] absolute left-2.5 pointer-events-none" />
                  <select
                    value={selectedElevenVoiceId}
                    onChange={(e) => setSelectedElevenVoiceId(e.target.value)}
                    className="bg-[#181822] [color-scheme:dark] border border-white/15 hover:border-[#D5FF40]/40 rounded-xl pl-7 pr-7 py-1.5 text-[11px] font-bold text-white outline-none cursor-pointer appearance-none max-w-[220px]"
                  >
                    {allElevenLabsVoices.map((v) => (
                      <option key={v.voice_id} value={v.voice_id} className="bg-[#111118] text-white">
                        {v.category === 'cloned' ? `★ ${v.name} (Cloned)` : `${v.name} (${v.gender})`}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
                </div>

                <div className="relative flex items-center">
                  <select
                    value={stsModelId}
                    onChange={(e) => setStsModelId(e.target.value)}
                    className="bg-[#181822] [color-scheme:dark] border border-white/15 rounded-xl px-3 pr-7 py-1.5 text-[10.5px] font-semibold text-white outline-none cursor-pointer appearance-none"
                  >
                    {ELEVENLABS_STS_MODELS.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#111118] text-white">
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3 h-3 text-white/40 absolute right-2 pointer-events-none" />
                </div>

                <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/10 text-[10.5px] text-white/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stsRemoveNoise}
                    onChange={(e) => setStsRemoveNoise(e.target.checked)}
                    className="accent-[#D5FF40]"
                  />
                  <span>Denoise input</span>
                </label>
              </div>
            )}

            {!isChanger && (
              <div className="flex items-center gap-2 pt-1.5 border-t border-white/5 text-[10.5px] text-[#C0C2B8]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#D5FF40]" />
                <span>ElevenLabs Audio Isolation strips traffic, wind, crowd noise & music (minimum clip length: 5 seconds).</span>
              </div>
            )}
          </div>

          {/* Action Button */}
          <button
            type="button"
            onClick={onRun}
            disabled={generating || !audioFile || isRecording}
            className={`w-full sm:w-44 h-12 sm:h-20 rounded-xl flex sm:flex-col items-center justify-center gap-2 sm:gap-1 font-black uppercase tracking-wider text-black transition-all cursor-pointer shrink-0 select-none ${
              generating || !audioFile || isRecording
                ? 'bg-white/10 text-white/25 border border-white/5 cursor-not-allowed'
                : 'bg-[#D5FF40] hover:bg-[#e4ff70] active:scale-95 shadow-[0_0_25px_rgba(213,255,64,0.3)]'
            }`}
          >
            {generating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-black" />
                <span className="text-[11px] font-black">PROCESSING...</span>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  {isChanger ? <Wand2 className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                  <span className="text-xs font-black tracking-tight">
                    {isChanger ? 'TRANSFORM' : 'ISOLATE'}
                  </span>
                </div>
                <span className="text-[9px] font-mono tracking-widest bg-black/15 px-2 py-0.5 rounded-full font-bold">
                  {costShorts}⚡ SHORTS
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </footer>
  );
}

