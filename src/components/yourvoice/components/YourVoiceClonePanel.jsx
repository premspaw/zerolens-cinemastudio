import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Mic,
  Square,
  Upload,
  Trash2,
  Sparkles,
  Loader2,
  AudioWaveform,
  Play,
  Pause,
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

const MAYA_CLONE_LANGUAGES = [
  { code: '', label: 'Auto-Detect (Recommended)' },
  { code: 'en', label: 'English' },
  { code: 'zh', label: 'Chinese' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'ar', label: 'Arabic' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'it', label: 'Italian' },
  { code: 'ru', label: 'Russian' },
  { code: 'th', label: 'Thai' },
  { code: 'id', label: 'Indonesian' },
  { code: 'vi', label: 'Vietnamese' },
  { code: 'ms', label: 'Malay' },
  { code: 'fil', label: 'Filipino' },
];

export default function YourVoiceClonePanel({
  clonedVoices = [],
  mayaClonedVoices = [],
  cloning,
  elevenLabsConfigured,
  handleCloneVoice,
  handleCloneMayaVoice,
  handleDeleteClone,
  selectClonedVoiceForTts,
  refreshElevenLabsVoices,
  refreshMayaVoices,
  loadingElevenVoices,
  copyToClipboard,
}) {
  const [cloneEngine, setCloneEngine] = useState('maya'); // 'maya' | 'pro'
  const [mayaLanguage, setMayaLanguage] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [gender, setGender] = useState('Neutral');
  const [accent, setAccent] = useState('');
  const [useCase, setUseCase] = useState('Narration');
  const [removeNoise, setRemoveNoise] = useState(true);
  const [files, setFiles] = useState([]);

  // In-browser microphone recording + live input level state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [recError, setRecError] = useState('');
  const [previewIdx, setPreviewIdx] = useState(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const meterRafRef = useRef(null);
  const audioCtxRef = useRef(null);
  const sampleAudioRef = useRef(null);
  const fileInputRef = useRef(null);

  const maxFiles = cloneEngine === 'maya' ? 1 : 5;

  const fileObjectUrls = useMemo(
    () => files.map((f) => URL.createObjectURL(f)),
    [files]
  );

  useEffect(() => {
    return () => {
      fileObjectUrls.forEach((u) => {
        try { URL.revokeObjectURL(u); } catch { /* ignore */ }
      });
    };
  }, [fileObjectUrls]);

  const cleanupAudioGraph = () => {
    if (meterRafRef.current) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (sampleAudioRef.current) {
        sampleAudioRef.current.pause();
      }
      cleanupAudioGraph();
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    cleanupAudioGraph();
    setIsRecording(false);
  };

  const startRecording = async () => {
    setRecError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        cleanupAudioGraph();
        const outMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: outMime });
        if (blob.size > 0) {
          const ext = outMime.includes('mp4') ? 'm4a' : 'webm';
          const recFile = new File([blob], `mic_sample_${Date.now()}.${ext}`, { type: outMime });
          setFiles((prev) => (cloneEngine === 'maya' ? [recFile] : [...prev, recFile].slice(0, 5)));
        }
      };

      // Live mic RMS level meter so muted mics are immediately visible
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          src.connect(analyser);
          const data = new Uint8Array(analyser.fftSize);
          const tick = () => {
            analyser.getByteTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i += 1) {
              const v = (data[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / data.length);
            setMicLevel(Math.min(100, Math.round(rms * 380)));
            meterRafRef.current = requestAnimationFrame(tick);
          };
          meterRafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // non-blocking if AudioContext unavailable
      }

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setRecordingSec(0);
      const maxSec = cloneEngine === 'maya' ? 15 : 120;
      timerRef.current = setInterval(() => {
        setRecordingSec((s) => {
          const next = s + 1;
          if (next >= maxSec) {
            stopRecording();
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      setRecError(err?.message || 'Microphone access denied.');
    }
  };

  const handleFilePick = (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length > 0) {
      setFiles((prev) => (cloneEngine === 'maya' ? [picked[0]] : [...prev, ...picked].slice(0, 5)));
    }
    e.target.value = '';
  };

  const togglePreviewSample = (idx) => {
    if (previewIdx === idx) {
      sampleAudioRef.current?.pause();
      setPreviewIdx(null);
      return;
    }
    if (sampleAudioRef.current) {
      sampleAudioRef.current.pause();
    }
    const url = fileObjectUrls[idx];
    if (!url) return;
    const audio = new Audio(url);
    sampleAudioRef.current = audio;
    audio.onended = () => setPreviewIdx(null);
    audio.onerror = () => setPreviewIdx(null);
    setPreviewIdx(idx);
    audio.play().catch(() => setPreviewIdx(null));
  };

  const removeFile = (index) => {
    if (previewIdx === index) {
      sampleAudioRef.current?.pause();
      setPreviewIdx(null);
    }
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const created = cloneEngine === 'maya'
      ? await handleCloneMayaVoice?.({
          name,
          language: mayaLanguage,
          files,
        })
      : await handleCloneVoice({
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
  const totalClonedCount = clonedVoices.length + mayaClonedVoices.length;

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
        {cloneEngine === 'pro' && !elevenLabsConfigured && (
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Pro Voice API Key Not Configured</p>
              <p className="text-amber-200/80 mt-0.5">
                Add <code className="bg-black/40 px-1.5 py-0.5 rounded font-mono text-[11px]">ELEVENLABS_API_KEY</code> to your server <code className="bg-black/40 px-1.5 py-0.5 rounded font-mono text-[11px]">.env</code> and restart the server, or use <strong>MAYA</strong> Voice Clone.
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
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#D5FF40]/15 border border-[#D5FF40]/30 flex items-center justify-center">
                  <AudioWaveform className="w-5 h-5 text-[#D5FF40]" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-white">
                    {cloneEngine === 'maya' ? 'MAYA Voice Clone' : 'Pro Voice Clone'}
                  </h2>
                  <p className="text-[11px] text-[#C0C2B8]">
                    {cloneEngine === 'maya'
                      ? 'Upload or record 5–14s of clear spoken sentences · Auto-normalized for MAYA'
                      : 'Upload 1–5 clean voice samples (30s–2m ideal) or record live'}
                  </p>
                </div>
              </div>

              {/* Engine Switcher: MAYA vs Pro Voice */}
              <div className="flex items-center gap-1 rounded-xl bg-black/60 p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setCloneEngine('maya');
                    setFiles((prev) => prev.slice(0, 1));
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
                    cloneEngine === 'maya'
                      ? 'bg-[#D5FF40] text-black shadow-sm'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  MAYA
                </button>
                <button
                  type="button"
                  onClick={() => setCloneEngine('pro')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
                    cloneEngine === 'pro'
                      ? 'bg-[#D5FF40] text-black shadow-sm'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  Pro Voice
                </button>
              </div>
            </div>

            {cloneEngine === 'maya' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
                      MAYA Voice Name *
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Studio Host, Founder Voice"
                      maxLength={128}
                      className="w-full bg-black/60 border border-white/10 focus:border-[#D5FF40]/60 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-white/25 outline-none transition-colors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
                      Sample Language
                    </label>
                    <select
                      value={mayaLanguage}
                      onChange={(e) => setMayaLanguage(e.target.value)}
                      className="w-full bg-black/60 [color-scheme:dark] border border-white/10 focus:border-[#D5FF40]/60 rounded-xl px-3 py-2.5 text-xs text-white outline-none cursor-pointer"
                    >
                      {MAYA_CLONE_LANGUAGES.map((l) => (
                        <option key={l.code || 'auto'} value={l.code}>{l.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Read-Aloud Script Helper for clean ASR transcription */}
                <div className="rounded-2xl bg-[#11151E] border border-white/10 px-3.5 py-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-black uppercase tracking-wider text-[#D5FF40]">
                      Quick Read-Aloud Script (6–10 sec)
                    </span>
                    <span className="text-white/45">Clear spoken words required (no music/humming)</span>
                  </div>
                  <p className="text-xs text-white/85 leading-relaxed italic">
                    &ldquo;Hi, I am recording my studio voice sample for MAYA so my AI character can speak naturally with clear tone, pacing, and expression.&rdquo;
                  </p>
                </div>
              </div>
            ) : (
              <>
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
              </>
            )}

            {/* Audio Samples Upload / Record */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
                  {cloneEngine === 'maya'
                    ? `Reference Speech Clip (${files.length}/1) *`
                    : `Audio Samples (${files.length}/5) *`}
                </label>
                <span className="text-[10px] text-[#C0C2B8]/70">
                  {cloneEngine === 'maya'
                    ? 'WAV, MP3, M4A, WebM, MP4 · 5–15s clear speech'
                    : 'MP3, WAV, M4A, WebM · Max 25MB'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Upload Button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={cloneEngine !== 'maya' && files.length >= maxFiles}
                  className="p-4 rounded-2xl border border-dashed border-white/20 hover:border-[#D5FF40]/60 bg-white/[0.02] hover:bg-[#D5FF40]/5 transition-all flex flex-col items-center justify-center gap-2 text-center cursor-pointer disabled:opacity-40"
                >
                  <Upload className="w-5 h-5 text-[#D5FF40]" />
                  <span className="text-xs font-bold text-white">
                    {cloneEngine === 'maya' ? 'Upload Speech Clip' : 'Upload Audio Files'}
                  </span>
                  <span className="text-[10px] text-[#C0C2B8]">
                    {cloneEngine === 'maya' ? 'Audio or talking video (auto-trimmed to 14.5s)' : 'Click to browse samples'}
                  </span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={cloneEngine === 'maya' ? 'audio/*,video/mp4,video/quicktime,video/webm' : 'audio/*'}
                  multiple={cloneEngine !== 'maya'}
                  onChange={handleFilePick}
                  className="hidden"
                />

                {/* Record Live Button */}
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={!isRecording && cloneEngine !== 'maya' && files.length >= maxFiles}
                  className={`p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 text-center cursor-pointer disabled:opacity-40 ${
                    isRecording
                      ? 'border-red-500 bg-red-500/15 text-red-300 shadow-[0_0_20px_rgba(239,68,68,0.2)]'
                      : 'border-white/15 hover:border-[#D5FF40]/60 bg-white/[0.02] hover:bg-[#D5FF40]/5 text-white'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-5 h-5 text-red-400 fill-red-400 animate-pulse" />
                      <span className="text-xs font-black text-red-300">
                        Stop Recording ({formatTimer(recordingSec)}{cloneEngine === 'maya' ? ' / 00:15' : ''})
                      </span>
                      <div className="w-full max-w-[160px] h-1.5 rounded-full bg-black/50 overflow-hidden">
                        <div
                          className="h-full bg-[#D5FF40] transition-[width] duration-75 rounded-full"
                          style={{ width: `${Math.max(4, micLevel)}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-red-200/80">
                        {micLevel < 6
                          ? 'Listening… speak louder or check mic input'
                          : cloneEngine === 'maya'
                            ? 'Voice detected · Speak 5–14s clearly'
                            : 'Speak clearly for 20–60 seconds'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-5 h-5 text-[#D5FF40]" />
                      <span className="text-xs font-bold text-white">Record From Mic</span>
                      <span className="text-[10px] text-[#C0C2B8]">
                        {cloneEngine === 'maya' ? 'Read the 8s script above live' : 'Clone your own voice live'}
                      </span>
                    </>
                  )}
                </button>
              </div>

              {recError && (
                <p className="text-[11px] text-red-400">{recError}</p>
              )}

              {/* Attached files list with inline Play/Pause verification */}
              {files.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {files.map((f, idx) => {
                    const isPlayingThis = previewIdx === idx;
                    return (
                      <div
                        key={`${f.name}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() => togglePreviewSample(idx)}
                            className="size-7 rounded-lg bg-[#D5FF40]/15 hover:bg-[#D5FF40] text-[#D5FF40] hover:text-black flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                            title={isPlayingThis ? 'Pause sample preview' : 'Play sample to check clarity'}
                          >
                            {isPlayingThis ? (
                              <Pause className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            )}
                          </button>
                          <FileAudio className="w-4 h-4 text-[#D5FF40] shrink-0" />
                          <span className="truncate text-white/90 font-medium">{f.name}</span>
                          <span className="text-[10px] font-mono text-white/40 shrink-0">
                            {f.size >= 1024 * 1024
                              ? `${(f.size / (1024 * 1024)).toFixed(2)} MB`
                              : `${Math.max(1, Math.round(f.size / 1024))} KB`}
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
                    );
                  })}
                </div>
              )}
            </div>

            {/* Noise Removal Toggle (Pro Voice only; MAYA auto-normalizes via FFmpeg) */}
            {cloneEngine === 'pro' && (
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-white">Remove Background Noise</p>
                  <p className="text-[10px] text-[#C0C2B8]">
                    Isolates clean vocal frequencies before training the voice clone
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={removeNoise}
                  onChange={(e) => setRemoveNoise(e.target.checked)}
                  className="w-4 h-4 accent-[#D5FF40] cursor-pointer"
                />
              </label>
            )}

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
                  <span>{cloneEngine === 'maya' ? 'Cloning Voice with MAYA...' : 'Cloning Pro Voice...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{cloneEngine === 'maya' ? 'Clone MAYA Voice' : 'Create Pro Voice Clone (5⚡)'}</span>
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
                  Your Cloned Voices ({totalClonedCount})
                </h3>
                <p className="text-[10px] text-[#C0C2B8]">
                  MAYA Avatar Voices &amp; Pro TTS Voices
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  refreshElevenLabsVoices?.(true);
                  refreshMayaVoices?.();
                }}
                disabled={loadingElevenVoices}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-[#D5FF40] transition-colors cursor-pointer"
                title="Refresh cloned voices"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingElevenVoices ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {totalClonedCount === 0 ? (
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
                {mayaClonedVoices.map((v) => (
                  <div
                    key={v.voice_id}
                    className="p-3.5 rounded-2xl bg-[#D5FF40]/[0.04] border border-[#D5FF40]/25 hover:border-[#D5FF40]/55 transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#D5FF40] shrink-0" />
                          <span className="text-xs font-black text-white truncate">{v.name}</span>
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          <span className="text-[8.5px] font-black uppercase bg-[#D5FF40] text-black px-1.5 py-0.5 rounded">
                            MAYA
                          </span>
                          {v.language && (
                            <span className="text-[8.5px] uppercase font-mono bg-white/5 text-white/70 px-1.5 py-0.5 rounded">
                              {v.language}
                            </span>
                          )}
                          <span className="text-[8.5px] font-mono text-white/45 truncate max-w-[140px]">
                            {v.voice_id}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                      <button
                        type="button"
                        onClick={() => copyToClipboard?.(v.voice_id)}
                        className="flex-1 py-1.5 px-3 rounded-xl bg-[#D5FF40]/15 hover:bg-[#D5FF40] text-[#D5FF40] hover:text-black font-black text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <span>Copy MAYA Voice ID</span>
                      </button>
                    </div>
                  </div>
                ))}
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
