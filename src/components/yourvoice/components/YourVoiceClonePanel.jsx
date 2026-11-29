import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Square,
  Upload,
  Trash2,
  Sparkles,
  Loader2,
  AudioWaveform,
  Play,
  ArrowRight,
  FileAudio,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { CLONE_USE_CASES } from '../yourVoiceConstants';
import { useAppStore } from '../../../store';
import { canAccessStudioFeature } from '../../../config/planTiers';

export default function YourVoiceClonePanel({
  clonedVoices,
  cloning,
  elevenLabsConfigured,
  handleCloneVoice,
  handleDeleteClone,
  selectClonedVoiceForTts,
  refreshElevenLabsVoices,
  loadingElevenVoices,
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [gender, setGender] = useState('Neutral');
  const [accent, setAccent] = useState('');
  const [useCase, setUseCase] = useState('Narration');
  const [removeNoise, setRemoveNoise] = useState(true);
  const [files, setFiles] = useState([]);

  // In-browser microphone recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [recError, setRecError] = useState('');
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const startRecording = async () => {
    setRecError('');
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
          const recFile = new File([blob], `mic_sample_${Date.now()}.webm`, { type: mimeType });
          setFiles((prev) => [...prev, recFile].slice(0, 5));
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSec(0);
      timerRef.current = setInterval(() => {
        setRecordingSec((s) => s + 1);
      }, 1000);
    } catch (err) {
      setRecError(err?.message || 'Microphone access denied.');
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

  const handleFilePick = (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length > 0) {
      setFiles((prev) => [...prev, ...picked].slice(0, 5));
    }
    e.target.value = '';
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const created = await handleCloneVoice({
      name,
      description,
      accent,
      gender,
      useCase,
      removeBackgroundNoise: removeNoise,
      files,
    });
    if (created) {
      setName('');
      setDescription('');
      setAccent('');
      setFiles([]);
    }
  };

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const userProfile = useAppStore((s) => s.userProfile);
  const storeIsAdmin = useAppStore((s) => s.isAdmin);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const hasCloneAccess = canAccessStudioFeature('voice_clone', userProfile, storeIsAdmin);

  return (
    <main className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3 sm:px-6 md:px-8 py-6 font-['Poppins',sans-serif]">
      <div className="max-w-5xl mx-auto w-full space-y-6">
        {!hasCloneAccess && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5FF40]/40 bg-gradient-to-r from-[#1A2311] via-[#11171D] to-[#0E1118] px-4 py-3 text-xs">
            <div>
              <p className="font-bold text-[#D5FF40]">Director &amp; Agency Max Exclusive (₹4,999 / $55+)</p>
              <p className="text-[#C0C2B8] mt-0.5">
                Instant Voice Cloning &amp; Custom Brand Voices unlock on ₹4,999+ packs with 1-year validity.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab?.('pricing')}
              className="rounded-xl bg-[#D5FF40] px-3.5 py-2 text-xs font-extrabold text-[#08090C] hover:brightness-105 cursor-pointer"
            >
              View ₹4,999+ Packs
            </button>
          </div>
        )}
        {!elevenLabsConfigured && (
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">ElevenLabs API Key Not Configured</p>
              <p className="text-amber-200/80 mt-0.5">
                Add <code className="bg-black/40 px-1.5 py-0.5 rounded font-mono text-[11px]">ELEVENLABS_API_KEY</code> to your server <code className="bg-black/40 px-1.5 py-0.5 rounded font-mono text-[11px]">.env</code> and restart the server to enable Instant Voice Cloning.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* LEFT: Clone Creator Form */}
          <motion.form
            onSubmit={onSubmit}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-3 bg-zinc-950/80 border border-white/10 rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#D5FF40]/15 border border-[#D5FF40]/30 flex items-center justify-center">
                  <AudioWaveform className="w-5 h-5 text-[#D5FF40]" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-white">
                    Instant Voice Cloning
                  </h2>
                  <p className="text-[11px] text-[#C0C2B8]">
                    Upload 1–5 clean voice samples (30s–2m ideal) or record live
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-mono font-bold text-[#D5FF40] bg-[#D5FF40]/10 border border-[#D5FF40]/25 px-2.5 py-1 rounded-full">
                5⚡ Shorts
              </span>
            </div>

            {/* Name & Gender */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
                  Voice Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. My Narrator Voice, Brand Host"
                  maxLength={80}
                  className="w-full bg-black/60 border border-white/10 focus:border-[#D5FF40]/60 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-white/25 outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
                  Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full bg-black/60 [color-scheme:dark] border border-white/10 focus:border-[#D5FF40]/60 rounded-xl px-3 py-2.5 text-xs text-white outline-none cursor-pointer"
                >
                  <option value="Neutral">Neutral</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
            </div>

            {/* Accent & Use Case */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
                  Accent (Optional)
                </label>
                <input
                  type="text"
                  value={accent}
                  onChange={(e) => setAccent(e.target.value)}
                  placeholder="e.g. Indian, American, British"
                  className="w-full bg-black/60 border border-white/10 focus:border-[#D5FF40]/60 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-white/25 outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
                  Use Case
                </label>
                <select
                  value={useCase}
                  onChange={(e) => setUseCase(e.target.value)}
                  className="w-full bg-black/60 [color-scheme:dark] border border-white/10 focus:border-[#D5FF40]/60 rounded-xl px-3 py-2.5 text-xs text-white outline-none cursor-pointer"
                >
                  {CLONE_USE_CASES.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
                Description (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Warm conversational voice with crisp pacing..."
                maxLength={300}
                className="w-full bg-black/60 border border-white/10 focus:border-[#D5FF40]/60 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-white/25 outline-none transition-colors"
              />
            </div>

            {/* Audio Samples Upload / Record */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
                  Audio Samples ({files.length}/5) *
                </label>
                <span className="text-[10px] text-[#C0C2B8]/70">MP3, WAV, M4A, WebM · Max 25MB</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Upload Button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={files.length >= 5}
                  className="p-4 rounded-2xl border border-dashed border-white/20 hover:border-[#D5FF40]/60 bg-white/[0.02] hover:bg-[#D5FF40]/5 transition-all flex flex-col items-center justify-center gap-2 text-center cursor-pointer disabled:opacity-40"
                >
                  <Upload className="w-5 h-5 text-[#D5FF40]" />
                  <span className="text-xs font-bold text-white">Upload Audio Files</span>
                  <span className="text-[10px] text-[#C0C2B8]">Click to browse samples</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  multiple
                  onChange={handleFilePick}
                  className="hidden"
                />

                {/* Record Live Button */}
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={!isRecording && files.length >= 5}
                  className={`p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 text-center cursor-pointer disabled:opacity-40 ${
                    isRecording
                      ? 'border-red-500 bg-red-500/15 text-red-300 shadow-[0_0_20px_rgba(239,68,68,0.2)]'
                      : 'border-white/15 hover:border-[#D5FF40]/60 bg-white/[0.02] hover:bg-[#D5FF40]/5 text-white'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-5 h-5 text-red-400 fill-red-400 animate-pulse" />
                      <span className="text-xs font-black text-red-300">Stop Recording ({formatTimer(recordingSec)})</span>
                      <span className="text-[10px] text-red-200/70">Speak clearly for 20–60 seconds</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-5 h-5 text-[#D5FF40]" />
                      <span className="text-xs font-bold text-white">Record From Mic</span>
                      <span className="text-[10px] text-[#C0C2B8]">Clone your own voice live</span>
                    </>
                  )}
                </button>
              </div>

              {recError && (
                <p className="text-[11px] text-red-400">{recError}</p>
              )}

              {/* Attached files list */}
              {files.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {files.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileAudio className="w-4 h-4 text-[#D5FF40] shrink-0" />
                        <span className="truncate text-white/90 font-medium">{f.name}</span>
                        <span className="text-[10px] font-mono text-white/40 shrink-0">
                          {(f.size / (1024 * 1024)).toFixed(2)} MB
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        className="p-1 rounded-lg hover:bg-red-500/15 text-white/40 hover:text-red-400 cursor-pointer"
                        title="Remove sample"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Noise Removal Toggle */}
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-white">Remove Background Noise</p>
                <p className="text-[10px] text-[#C0C2B8]">
                  Uses ElevenLabs audio isolation on your samples before training the clone
                </p>
              </div>
              <input
                type="checkbox"
                checked={removeNoise}
                onChange={(e) => setRemoveNoise(e.target.checked)}
                className="w-4 h-4 accent-[#D5FF40] cursor-pointer"
              />
            </label>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={cloning || !name.trim() || files.length === 0 || isRecording}
              className={`w-full py-3.5 rounded-2xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                cloning || !name.trim() || files.length === 0 || isRecording
                  ? 'bg-white/10 text-white/30 cursor-not-allowed'
                  : 'bg-[#D5FF40] hover:bg-[#e4ff70] text-black shadow-[0_0_25px_rgba(213,255,64,0.3)] active:scale-[0.99]'
              }`}
            >
              {cloning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Cloning Voice with ElevenLabs...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Create Voice Clone (5⚡)</span>
                </>
              )}
            </button>
          </motion.form>

          {/* RIGHT: Cloned Voices Library */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="lg:col-span-2 bg-zinc-950/80 border border-white/10 rounded-3xl p-5 sm:p-6 flex flex-col space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-black uppercase tracking-tight text-white">
                  Your Cloned Voices ({clonedVoices.length})
                </h3>
                <p className="text-[10px] text-[#C0C2B8]">
                  Private to your account · Usable in TTS & Voice Changer
                </p>
              </div>
              <button
                type="button"
                onClick={() => refreshElevenLabsVoices(true)}
                disabled={loadingElevenVoices}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-[#D5FF40] transition-colors cursor-pointer"
                title="Refresh cloned voices"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingElevenVoices ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {clonedVoices.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                  <Mic className="w-5 h-5 text-white/30" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <p className="text-xs font-bold text-white/80">No cloned voices yet</p>
                  <p className="text-[11px] text-[#C0C2B8]/70 leading-relaxed">
                    Upload or record a short sample on the left to clone any voice in seconds.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 overflow-y-auto custom-scrollbar max-h-[460px] pr-1">
                {clonedVoices.map((v) => (
                  <div
                    key={v.voice_id}
                    className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-[#D5FF40]/40 transition-all space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#D5FF40] shrink-0" />
                          <span className="text-xs font-black text-white truncate">{v.name}</span>
                        </div>
                        {v.description && (
                          <p className="text-[10px] text-[#C0C2B8] mt-1 line-clamp-2">{v.description}</p>
                        )}
                        <div className="flex flex-wrap gap-1 mt-2">
                          <span className="text-[8.5px] font-black uppercase bg-[#D5FF40]/15 text-[#D5FF40] px-1.5 py-0.5 rounded">
                            Cloned
                          </span>
                          {v.gender && v.gender !== 'Neutral' && (
                            <span className="text-[8.5px] bg-white/5 text-white/70 px-1.5 py-0.5 rounded">
                              {v.gender}
                            </span>
                          )}
                          {v.accent && (
                            <span className="text-[8.5px] bg-white/5 text-white/70 px-1.5 py-0.5 rounded">
                              {v.accent}
                            </span>
                          )}
                          {v.use_case && (
                            <span className="text-[8.5px] bg-white/5 text-white/70 px-1.5 py-0.5 rounded">
                              {v.use_case}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteClone(v.voice_id)}
                        className="p-1.5 rounded-lg hover:bg-red-500/15 text-white/30 hover:text-red-400 transition-colors cursor-pointer shrink-0"
                        title="Delete cloned voice"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                      <button
                        type="button"
                        onClick={() => selectClonedVoiceForTts(v)}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#D5FF40]/15 hover:bg-[#D5FF40] text-[#D5FF40] hover:text-black font-black text-[10.5px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Use in TTS</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </main>
  );
}

