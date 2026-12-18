import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FlipHorizontal,
  Hand,
  Loader2,
  RotateCcw,
  Send,
  Sliders,
  Sparkles,
  Square,
  User,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import LiveRehearsal from "./mobile-director/LiveRehearsal";
import { SketchCameraCue } from "./components/SketchDirectorIcons";
import {
  analyzeFullBody,
  drawFullBodySkeleton,
  type FullBodyAnalysis,
} from "./mobile-director/poseTracker";
import { framingCue, computeFaceAndFrameLuma } from "./mobile-director/framingCue";
import { matchBeatProgress, tokenizeBeatText } from "./mobile-director/clientBeatTracker";
import {
  formatBeatForTeleprompter,
  type TeleprompterPhraseInput,
} from "./mobile-director/teleprompterFormatter";
import { voiceDirector } from "./mobile-director/voiceDirector";
import { loadPhoneTakeFromCache, savePhoneTakeToCache } from "./lib/phoneTakeCache";
import { uploadMissingPhoneParts } from "./lib/phoneMultipart";
import { getApiUrl } from "../../config/apiConfig";
import "./styles/zeroedits.css";

const MAX_RECORD_SECONDS = 200;

type Beat = {
  spokenLine: string;
  deliveryCue?: string;
  durationSec: number;
  teleprompterPhrases?: TeleprompterPhraseInput[];
};
type Cue = {
  instruction: string;
  pose: string;
  framing: string;
  delivery: string;
  referenceMoment: string;
  teleprompterPhrases?: TeleprompterPhraseInput[];
};

const session = new URLSearchParams(location.search).get("session") || "";
const query = "?session=" + encodeURIComponent(session);

async function request(url: string, options?: RequestInit) {
  const response = await fetch(getApiUrl(url + query), options);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Error(result.error || `Request failed (${response.status}). Try again.`);
  }
  return result;
}

function updateSessionStatus(value: string) {
  return request("/api/mobile-director/status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: value }),
  });
}

export type MobileQualityPreset = "hd24" | "fhd24" | "fhd30";

const CAMERA_QUALITY_PRESETS: Record<
  MobileQualityPreset,
  { label: string; sub: string; width: number; height: number; fps: number; bitrate: number }
> = {
  hd24: { label: "HD · 24fps", sub: "Compact · Balanced 720p", width: 1280, height: 720, fps: 24, bitrate: 4_500_000 },
  fhd24: { label: "1080p · 24fps", sub: "Sharp · Film Motion", width: 1920, height: 1080, fps: 24, bitrate: 6_500_000 },
  fhd30: { label: "1080p · 30fps", sub: "Crisp Full HD · Default", width: 1920, height: 1080, fps: 30, bitrate: 8_000_000 },
};

const TELEPROMPTER_PACE_OPTIONS: { id: "fast" | "normal" | "slow"; label: string }[] = [
  { id: "fast", label: "Fast" },
  { id: "normal", label: "Normal" },
  { id: "slow", label: "Slow" },
];

const TELEPROMPTER_STYLE_OPTIONS: { id: string; label: string }[] = [
  { id: "storyExplainer", label: "Yapping" },
  { id: "motion3d", label: "3D Motion" },
  { id: "imageStory", label: "Image Story" },
  { id: "beast", label: "Beast Fast Edit" },
  { id: "none", label: "Clean Raw" },
  { id: "auto", label: "Auto" },
];

export default function MobileRecordPage() {
  const [beats, setBeats] = useState<Beat[]>([]);
  const [title, setTitle] = useState("Teleprompter");
  const [error, setError] = useState("");
  const [sessionError, setSessionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const uploadInFlight = useRef(false);
  const takeNonce = useRef("");
  const [camera, setCamera] = useState(false);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [qualityPreset, setQualityPreset] = useState<MobileQualityPreset>(() => {
    try {
      const saved = localStorage.getItem("zeroLens.mobileQualityPreset");
      if (saved === "hd24" || saved === "fhd24" || saved === "fhd30") return saved;
    } catch {}
    return "fhd30";
  });
  const [editPace, setEditPace] = useState<"fast" | "normal" | "slow">(() => {
    try {
      const saved = localStorage.getItem("zeroLens.teleprompter.pace");
      if (saved === "fast" || saved === "normal" || saved === "slow") return saved;
    } catch {}
    return "fast";
  });
  const [editStyle, setEditStyle] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("zeroLens.teleprompter.style");
      if (saved && TELEPROMPTER_STYLE_OPTIONS.some((o) => o.id === saved)) return saved;
    } catch {}
    return "storyExplainer";
  });
  const [language, setLanguage] = useState("en-IN");

  // Hands-free Countdown & Auto-Record State
  const [countdown, setCountdown] = useState<number | null>(null);
  const [handsFreeAutoStart, setHandsFreeAutoStart] = useState(true);
  const autoRecordArmedRef = useRef(true);
  const readySinceRef = useRef<number | null>(null);

  // Aragon 4 Master Brain & Gemini 3.8 Live / 3.5 Live Translate Dialogue & Gesture Evaluator
  const [isAnalyzingBeat, setIsAnalyzingBeat] = useState(false);
  const [aragonCritique, setAragonCritique] = useState("");
  const [beatPassed, setBeatPassed] = useState<boolean | null>(null);
  const [performerSpoken, setPerformerSpoken] = useState("");
  const spokenTranscriptRef = useRef("");
  const handMovedDuringBeatRef = useRef(false);
  const isAnalyzingBeatRef = useRef(false);
  const speechSilenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [autoAdvanceBeats, setAutoAdvanceBeats] = useState(true);
  const autoAdvanceBeatsRef = useRef(true);
  useEffect(() => {
    autoAdvanceBeatsRef.current = autoAdvanceBeats;
  }, [autoAdvanceBeats]);

  // Sub-second Live WebSocket State & Explicit Phase Machine: framing_check -> ready -> recording -> review
  type DirectorPhase = "framing_check" | "ready" | "recording" | "review";
  const [directorPhase, setDirectorPhase] = useState<DirectorPhase>("framing_check");
  const directorPhaseRef = useRef<DirectorPhase>("framing_check");
  const cameraSessionIdRef = useRef(0);
  const readyConfirmedRef = useRef(false);
  const recordStartTimeRef = useRef<number | null>(null);
  const [liveFramingStatus, setLiveFramingStatus] = useState<"adjust" | "ready" | "view_unavailable">("adjust");
  const [liveCoachingCue, setLiveCoachingCue] = useState("");
  const [liveWsConnected, setLiveWsConnected] = useState(false);
  const [liveTranslateMode, setLiveTranslateMode] = useState(false);
  const [liveModelBadge, setLiveModelBadge] = useState("3.8 Live");
  const liveWsRef = useRef<WebSocket | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);

  directorPhaseRef.current = directorPhase;

  const elapsedRef = useRef(0);
  const lineIndex = useRef(0);
  const [seconds, setSeconds] = useState(0);
  const [index, setIndex] = useState(0);
  const [activeWordIndex, setActiveWordIndex] = useState(0);
  const activeWordIndexRef = useRef(0);
  const [take, setTake] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [sent, setSent] = useState(false);

  const recordingRef = useRef(recording);
  const pausedRef = useRef(paused);
  const takeRef = useRef<Blob | null>(take);
  const countdownRef = useRef(countdown);
  const facingModeRef = useRef(facingMode);
  const handsFreeAutoStartRef = useRef(handsFreeAutoStart);
  const manualSkipFramingRef = useRef(false);
  const lastLiveAudioAtRef = useRef(0);
  const latestVisionCueRef = useRef<{ key: string; say: string }>({
    key: "noface",
    say: "I can't see you. Hold the phone at eye level.",
  });
  const [size, setSize] = useState(21);

  recordingRef.current = recording;
  pausedRef.current = paused;
  takeRef.current = take;
  countdownRef.current = countdown;
  facingModeRef.current = facingMode;
  handsFreeAutoStartRef.current = handsFreeAutoStart;

  useEffect(() => {
    activeWordIndexRef.current = 0;
    setActiveWordIndex(0);
  }, [index]);
  const [pace, setPace] = useState(1);
  const [reference, setReference] = useState<File | null>(null);
  const [referenceUrl, setReferenceUrl] = useState("");
  const [styleBlueprint, setStyleBlueprint] = useState<any>(null);
  const [analyzingStyle, setAnalyzingStyle] = useState(false);
  const [cues, setCues] = useState<Cue[]>([]);
  const [showRehearsal, setShowRehearsal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // Voice Director State
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isVoiceSpeaking, setIsVoiceSpeaking] = useState(false);

  // Full Body Tracking State
  const [fullBodyInfo, setFullBodyInfo] = useState<FullBodyAnalysis | null>(null);
  const [trackingReady, setTrackingReady] = useState(false);

  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const alive = useRef(false);
  const beatsRef = useRef<Beat[]>(beats);
  const cuesRef = useRef<Cue[]>(cues);

  lineIndex.current = index;
  beatsRef.current = beats;
  cuesRef.current = cues;

  // Global user interaction listener to unlock SpeechSynthesis & WebAudio on mobile
  useEffect(() => {
    const unlockAudio = () => {
      voiceDirector.unlock();
    };
    window.addEventListener("touchstart", unlockAudio, { passive: true });
    window.addEventListener("click", unlockAudio, { passive: true });
    return () => {
      window.removeEventListener("touchstart", unlockAudio);
      window.removeEventListener("click", unlockAudio);
    };
  }, []);

  // Subscribe to Voice Director speaking events
  useEffect(() => {
    return voiceDirector.subscribe(setIsVoiceSpeaking);
  }, []);

  // Update voice muted status
  useEffect(() => {
    voiceDirector.setMuted(!voiceEnabled);
  }, [voiceEnabled]);

  // Bluetooth Ear-Piece Script Reader: when launched with ?scriptAudio=1 (Audio ON),
  // automatically reads each script beat into the creator's connected Bluetooth earbuds during recording.
  const earpieceScriptAudio =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("scriptAudio") === "1";
  const lastSpokenBeatRef = useRef<number>(-1);

  useEffect(() => {
    if (!earpieceScriptAudio || !voiceEnabled) return;
    if (directorPhase !== "recording") {
      lastSpokenBeatRef.current = -1;
      return;
    }
    if (lastSpokenBeatRef.current === index) return;
    const line = beats[index]?.spokenLine?.trim();
    if (!line) return;
    lastSpokenBeatRef.current = index;
    voiceDirector.speak(line, "immediate");
  }, [earpieceScriptAudio, voiceEnabled, directorPhase, index, beats]);

  async function analyzeReferenceStyle(opts: { file?: File | null; url?: string }) {
    if (!session) return;
    setAnalyzingStyle(true);
    setError("");
    try {
      let res: Response;
      const endpoint = `/api/mobile-director/reference?session=${encodeURIComponent(session)}`;
      if (opts.file) {
        const fd = new FormData();
        fd.append("video", opts.file);
        res = await fetch(endpoint, { method: "POST", body: fd });
      } else if (opts.url?.trim()) {
        res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: opts.url.trim() }),
        });
      } else {
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not analyze reference style.");
      if (Array.isArray(data.cues)) setCues(data.cues);
      if (data.styleBlueprint) setStyleBlueprint(data.styleBlueprint);
      setShowSettings(false);
      if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
        readyConfirmedRef.current = false;
        setDirectorPhase("framing_check");
        directorPhaseRef.current = "framing_check";
        setLiveCoachingCue("Style loaded. Checking your framing…");
        liveWsRef.current.send(
          JSON.stringify({
            type: "reset_framing",
            phase: "framing_check",
            cameraSessionId: cameraSessionIdRef.current,
          })
        );
      }
    } catch (e: any) {
      setError(e?.message || "Style analysis failed.");
    } finally {
      setAnalyzingStyle(false);
    }
  }

  // Load Session
  useEffect(() => {
    alive.current = true;
    let valid = true;
    if (!session) {
      setSessionError("Open a recording link from Prompter or Script Room.");
    } else {
      voiceDirector.setSession(session);
      request("/api/script-session")
        .then(async ({ session: s }) => {
          if (!valid) return;
          if (!s?.beats?.length) throw new Error("This recording session has no script.");
          setCues(s.performanceCues || []);
          setStyleBlueprint(s.styleBlueprint || null);
          if (s.referenceUrl) setReferenceUrl(s.referenceUrl);
          setBeats(s.beats || []);
          setTitle(s.title || "Teleprompter");
          setSent(!!s.hasVideo);
          if (!s.hasVideo) {
            updateSessionStatus("mobile_connected").catch(() => {});
            const cached = await loadPhoneTakeFromCache(session);
            if (valid && cached?.nonce && !takeRef.current && !recordingRef.current && !stream.current) {
              takeNonce.current = cached.nonce;
              setTake(cached.blob);
              setSeconds(cached.duration);
              setDirectorPhase("review");
            }
          }
        })
        .catch((e) => {
          if (valid) setSessionError(e.message);
        });
    }

    return () => {
      valid = false;
      alive.current = false;
      voiceDirector.stop();
      if (recorder.current && recorder.current.state !== "inactive") {
        recorder.current.stop();
      }
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Preview Take Blob
  useEffect(() => {
    if (!take) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(take);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [take]);

  // Countdown Stepper (only when creator explicitly triggers countdown, never auto-started)
  useEffect(() => {
    if (countdown === null) return;

    if (countdown === 3) {
      voiceDirector.playCountdownTone(3);
      voiceDirector.speak("Three", "immediate");
      const t = setTimeout(() => setCountdown(2), 1000);
      return () => clearTimeout(t);
    } else if (countdown === 2) {
      voiceDirector.playCountdownTone(2);
      voiceDirector.speak("Two", "immediate");
      const t = setTimeout(() => setCountdown(1), 1000);
      return () => clearTimeout(t);
    } else if (countdown === 1) {
      voiceDirector.playCountdownTone(1);
      voiceDirector.speak("One", "immediate");
      const t = setTimeout(() => setCountdown(0), 1000);
      return () => clearTimeout(t);
    } else if (countdown === 0) {
      voiceDirector.playCountdownTone(0);
      voiceDirector.speak("Action!", "immediate");
      const t = setTimeout(() => {
        setCountdown(null);
        void startRecordTake();
      }, 500);
      return () => clearTimeout(t);
    }
  }, [countdown]);

  // Recording Timer & Teleprompter Sync: Anchored to MediaRecorder's actual onstart timestamp!
  // Keeps running independently even if Live disconnects mid-take.
  useEffect(() => {
    if (!recording || paused) return;
    const start = recordStartTimeRef.current ?? (performance.now() - elapsedRef.current);

    const timer = window.setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      const floored = Math.floor(elapsed);
      setSeconds(Math.min(floored, MAX_RECORD_SECONDS));
      if (floored >= MAX_RECORD_SECONDS && recorder.current && recorder.current.state === "recording") {
        clearInterval(timer);
        setError(`Reached ${MAX_RECORD_SECONDS}s max take limit. Send this take or retake a beat.`);
        try {
          recorder.current.stop();
        } catch {}
      }
    }, 200);

    return () => {
      elapsedRef.current = performance.now() - start;
      clearInterval(timer);
    };
  }, [recording, paused]);

  // Live Director WebSocket (framing_check -> ready -> recording -> review)
  // Connects as soon as the camera opens so Phase 1 checks framing before recording!
  useEffect(() => {
    if (!camera || take || sent || !session) {
      if (liveWsRef.current) {
        try { liveWsRef.current.close(); } catch {}
        liveWsRef.current = null;
      }
      setLiveWsConnected(false);
      return;
    }

    let disposed = false;
    let frameTimer = 0;
    let frameSeq = 0;
    let lastLiveAudioAt = 0;
    let micCtx: AudioContext | null = null;
    let micProc: ScriptProcessorNode | null = null;
    let micSrc: MediaStreamAudioSourceNode | null = null;

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const targetLang = (language || "en-US").split("-")[0] || "en";
    const mode = liveTranslateMode ? "translate" : "live";
    const wsUrl = `${proto}//${window.location.host}/ws/mobile-director?session=${encodeURIComponent(session)}&mode=${mode}&targetLang=${encodeURIComponent(targetLang)}`;

    const ws = new WebSocket(wsUrl);
    liveWsRef.current = ws;

    ws.onopen = () => {
      if (disposed) return;
      ws.send(JSON.stringify({
        type: "reset_framing",
        phase: directorPhaseRef.current,
        cameraSessionId: cameraSessionIdRef.current,
        language,
        orientation: "portrait_9_16",
        mirrored: facingMode === "user",
        beatIndex: lineIndex.current,
      }));

      // Stream fresh camera frames with unique frame_id and capture_time
      const snapCanvas = document.createElement("canvas");
      frameTimer = window.setInterval(() => {
        if (disposed || ws.readyState !== WebSocket.OPEN) return;
        if (ws.bufferedAmount > 256 * 1024) return;
        const phase = directorPhaseRef.current;
        if (phase !== "framing_check") return;

        const v = video.current;
        if (v && v.readyState >= 2 && v.videoWidth > 0) {
          snapCanvas.width = Math.min(v.videoWidth, 384);
          snapCanvas.height = Math.round(snapCanvas.width * (v.videoHeight / v.videoWidth));
          snapCanvas.getContext("2d")?.drawImage(v, 0, 0, snapCanvas.width, snapCanvas.height);
          const b64 = snapCanvas.toDataURL("image/jpeg", 0.55).split(",")[1];
          if (b64) {
            frameSeq += 1;
            const frameId = `cam${cameraSessionIdRef.current}_f${frameSeq}_${Date.now()}`;
            ws.send(JSON.stringify({
              type: "frame",
              frameId,
              captureTime: new Date().toISOString(),
              cameraSessionId: cameraSessionIdRef.current,
              phase,
              language,
              orientation: "portrait_9_16",
              mirrored: facingMode === "user",
              shotIntent: title || "9:16 creator shot",
              beatIndex: lineIndex.current,
              visionKey: latestVisionCueRef.current.key,
              visionSay: latestVisionCueRef.current.say,
              data: b64,
            }));
          }
        }
      }, 1100);

      // Stream 16kHz PCM mic audio for live conversation (Phase 1) and transcription/translation (Phase 2)
      if (stream.current && stream.current.getAudioTracks().length > 0) {
        try {
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioCtx) {
            micCtx = new AudioCtx();
            micCtxRef.current = micCtx;
            if (micCtx.state === "suspended") {
              micCtx.resume().catch(() => {});
            }
            const nativeRate = micCtx.sampleRate || 48000;
            micSrc = micCtx.createMediaStreamSource(stream.current);
            micProc = micCtx.createScriptProcessor(4096, 1, 1);
            micProc.onaudioprocess = (ev) => {
              if (disposed || ws.readyState !== WebSocket.OPEN) return;
              if (ws.bufferedAmount > 256 * 1024) return;
              const phase = directorPhaseRef.current;
              if (phase !== "framing_check" && phase !== "recording") return;
              // Half-duplex guard during framing_check so director voice doesn't self-trigger
              if (phase === "framing_check" && (voiceDirector.isPcmPlaying() || voiceDirector.getIsSpeaking())) {
                return;
              }
              const input = ev.inputBuffer.getChannelData(0);
              const ratio = nativeRate / 16000;
              const outLen = ratio > 1.01 ? Math.floor(input.length / ratio) : input.length;
              const pcm = new Int16Array(outLen);
              for (let i = 0; i < outLen; i++) {
                const idx = ratio > 1.01 ? Math.min(input.length - 1, Math.floor(i * ratio)) : i;
                const s = Math.max(-1, Math.min(1, input[idx]));
                pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
              }
              const bytes = new Uint8Array(pcm.buffer);
              let bin = "";
              for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
              ws.send(JSON.stringify({ type: "audio", data: btoa(bin) }));
            };
            const silentGain = micCtx.createGain();
            silentGain.gain.value = 0;
            micSrc.connect(micProc);
            micProc.connect(silentGain);
            silentGain.connect(micCtx.destination);
            voiceDirector.unlock();
          }
        } catch {
          // Mic streaming optional; camera framing still works
        }
      }
    };

    ws.onmessage = (ev) => {
      if (disposed) return;
      let msg: any;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }

      if (msg.type === "ready") {
        setLiveWsConnected(true);
        setLiveModelBadge(
          msg.mode === "translate"
            ? "3.5 Live Translate"
            : msg.auxModel?.includes("transcribe")
              ? "3.8 Live + 3.5 Transcribe"
              : "3.8 Live"
        );
      } else if (msg.type === "audio_chunk" && msg.data) {
        // Only play Live Director audio during framing_check (never during ready or recording)
        if (directorPhaseRef.current === "framing_check") {
          lastLiveAudioAt = Date.now();
          lastLiveAudioAtRef.current = lastLiveAudioAt;
          voiceDirector.enqueuePcmChunk(msg.data, 24000);
        }
      } else if (msg.type === "interrupted") {
        voiceDirector.stop();
      } else if (msg.type === "framing_cue") {
        if (msg.cameraSessionId !== cameraSessionIdRef.current || directorPhaseRef.current !== "framing_check") {
          return;
        }
        setLiveFramingStatus(msg.status === "view_unavailable" ? "view_unavailable" : "adjust");
        if (msg.cue) {
          setLiveCoachingCue(msg.cue);
          const cueText = String(msg.cue);
          setTimeout(() => {
            if (
              !disposed &&
              voiceEnabled &&
              directorPhaseRef.current === "framing_check" &&
              !voiceDirector.isPcmPlaying() &&
              Date.now() - lastLiveAudioAt > 2500
            ) {
              voiceDirector.speakInstantCue(cueText, "advice");
            }
          }, 800);
        }
      } else if (msg.type === "beat" && Number.isInteger(msg.beat)) {
        const list = beatsRef.current;
        const targetBeat =
          msg.beatDone && autoAdvanceBeatsRef.current
            ? Math.min(list.length - 1, msg.beat + 1)
            : msg.beat;
        if (directorPhaseRef.current === "recording" && targetBeat < list.length) {
          if (targetBeat > lineIndex.current && autoAdvanceBeatsRef.current) {
            if (speechSilenceTimerRef.current) {
              clearTimeout(speechSilenceTimerRef.current);
              speechSilenceTimerRef.current = null;
            }
            lineIndex.current = targetBeat;
            setIndex(targetBeat);
            activeWordIndexRef.current = 0;
            setActiveWordIndex(0);
            spokenTranscriptRef.current = "";
            setPerformerSpoken("");
          } else if (targetBeat === lineIndex.current) {
            if (msg.beatDone && msg.beat === list.length - 1) {
              const totalWords = (list[msg.beat]?.spokenLine || "").trim().split(/\s+/).filter(Boolean).length;
              activeWordIndexRef.current = totalWords;
              setActiveWordIndex(totalWords);
            } else if (Number.isInteger(msg.beatWordIndex)) {
              const nextW = Math.max(activeWordIndexRef.current, msg.beatWordIndex);
              activeWordIndexRef.current = nextW;
              setActiveWordIndex(nextW);
            }
          }
        }
      } else if ((msg.type === "transcript" || msg.type === "input_transcript") && msg.text) {
        if (directorPhaseRef.current === "recording") {
          const nextText = `${spokenTranscriptRef.current} ${msg.text}`.trim().slice(-240);
          spokenTranscriptRef.current = nextText;
          setPerformerSpoken(nextText);
          const curBeatIdx = lineIndex.current;
          const currentBeatObj = beatsRef.current[curBeatIdx];
          if (currentBeatObj) {
            const adv = matchBeatProgress(
              nextText,
              currentBeatObj.spokenLine,
              curBeatIdx,
              activeWordIndexRef.current
            );
            if (adv) {
              if (adv.beatDone) {
                if (autoAdvanceBeatsRef.current && curBeatIdx < beatsRef.current.length - 1) {
                  if (speechSilenceTimerRef.current) {
                    clearTimeout(speechSilenceTimerRef.current);
                    speechSilenceTimerRef.current = null;
                  }
                  const nextIdx = curBeatIdx + 1;
                  lineIndex.current = nextIdx;
                  activeWordIndexRef.current = 0;
                  setActiveWordIndex(0);
                  setIndex(nextIdx);
                  spokenTranscriptRef.current = "";
                  setPerformerSpoken("");
                  if (liveWsRef.current?.readyState === WebSocket.OPEN) {
                    liveWsRef.current.send(
                      JSON.stringify({ type: "beat_context", beatIndex: nextIdx })
                    );
                  }
                } else {
                  const totalWords = currentBeatObj.spokenLine.trim().split(/\s+/).filter(Boolean).length;
                  activeWordIndexRef.current = totalWords;
                  setActiveWordIndex(totalWords);
                }
              } else if (adv.beatWordIndex > activeWordIndexRef.current) {
                activeWordIndexRef.current = adv.beatWordIndex;
                setActiveWordIndex(adv.beatWordIndex);
              }
            }
          }
        }
      } else if (msg.type === "framing_ready") {
        // Accept ready only when current camera session is in framing_check AND local MediaPipe sensor agrees face/framing is ok!
        if (
          msg.cameraSessionId !== cameraSessionIdRef.current ||
          directorPhaseRef.current !== "framing_check" ||
          latestVisionCueRef.current.key !== "ok"
        ) {
          return;
        }
        if (!readyConfirmedRef.current) {
          readyConfirmedRef.current = true;
          manualSkipFramingRef.current = false;
          setLiveFramingStatus("ready");
          setDirectorPhase("ready");
          directorPhaseRef.current = "ready";
          setLiveCoachingCue("Everything is set");
          if (voiceEnabled) {
            voiceDirector.speakInstantCue("Everything is set", "immediate");
          }
        }
      } else if (msg.type === "live_cue") {
        // Phase 2: Silent screen-only overlay cue only
        if (directorPhaseRef.current === "recording" && msg.cue) {
          setLiveCoachingCue(msg.cue);
        }
      } else if (msg.type === "output_transcript" && msg.text) {
        if (directorPhaseRef.current === "framing_check") {
          setLiveCoachingCue((prev) => (prev + msg.text).slice(-160));
        }
      }
    };

    ws.onclose = () => {
      if (!disposed) setLiveWsConnected(false);
    };

    return () => {
      disposed = true;
      if (frameTimer) clearInterval(frameTimer);
      try { micProc?.disconnect(); } catch {}
      try { micSrc?.disconnect(); } catch {}
      try { micCtx?.close(); } catch {}
      if (micCtxRef.current === micCtx) micCtxRef.current = null;
      try { ws.close(); } catch {}
      if (liveWsRef.current === ws) liveWsRef.current = null;
      setLiveWsConnected(false);
    };
  }, [camera, take, sent, session, liveTranslateMode, language, facingMode]);

  // Master Brain Aragon 4 + Live 3.8: Real-time Dialogue & Gesture Evaluation
  async function evaluateCurrentBeatWithAragon() {
    if (isAnalyzingBeatRef.current || !recording) return;
    const currentBeat = beats[index];
    if (!currentBeat) return;

    isAnalyzingBeatRef.current = true;
    setIsAnalyzingBeat(true);

    try {
      const res = await request("/api/mobile-director/evaluate-beat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          beatIndex: index,
          expectedLine: currentBeat.spokenLine,
          deliveryCue: cues[index]?.instruction || currentBeat.deliveryCue,
          performerSpoken: spokenTranscriptRef.current,
          performerMovement: {
            handMoved: handMovedDuringBeatRef.current,
            headRoom: fullBodyInfo?.headRoom || "good",
            isCentered: fullBodyInfo?.isCentered ?? true,
            posture: fullBodyInfo?.posture || "good",
          },
        }),
      });

      if (res?.success) {
        setAragonCritique(res.critique);
        setBeatPassed(res.passed);

        // Speak Aragon's feedback via Vertex AI 3.8 Flash TTS
        if (res.audioUrl) {
          await voiceDirector.playAudioUrl(res.audioUrl);
        } else if (res.critique) {
          voiceDirector.speak(res.critique, "immediate");
        }

        if (res.passed || res.nextAction === "advance") {
          // Beat Passed! Advance to next beat or complete take
          if (index < beats.length - 1) {
            const nextIndex = index + 1;
            setIndex(nextIndex);
            lineIndex.current = nextIndex;
            spokenTranscriptRef.current = "";
            setPerformerSpoken("");
            handMovedDuringBeatRef.current = false;
            setBeatPassed(null);

            // Announce Beat Advance & Cue
            const nextBeat = beats[nextIndex];
            const nextCue = cues[nextIndex]?.instruction || nextBeat?.deliveryCue;
            voiceDirector.playBeatAdvanceTone();
            if (nextCue) {
              setTimeout(() => {
                voiceDirector.speak(`Beat ${nextIndex + 1}: ${nextCue}`, "cue");
              }, 600);
            }
          } else {
            // Final Beat Completed! Stop recording take
            recorder.current?.stop();
          }
        } else {
          // Retry current beat! Performer tries again until getting it right
          spokenTranscriptRef.current = "";
          setPerformerSpoken("");
          handMovedDuringBeatRef.current = false;
        }
      }
    } catch (err) {
      console.warn("Beat evaluation error:", err);
    } finally {
      setIsAnalyzingBeat(false);
      isAnalyzingBeatRef.current = false;
    }
  }

  function skipFramingToTeleprompter() {
    voiceDirector.stop();
    manualSkipFramingRef.current = true;
    readyConfirmedRef.current = true;
    setDirectorPhase("ready");
    directorPhaseRef.current = "ready";
    setLiveCoachingCue('Teleprompter ready. Say "Okay shoot" or tap Record.');
    if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
      liveWsRef.current.send(
        JSON.stringify({
          type: "phase_change",
          phase: "ready",
          cameraSessionId: cameraSessionIdRef.current,
          beatIndex: lineIndex.current,
        })
      );
    }
  }

  // Web Speech API: Hands-free "Okay shoot" trigger before recording, word tracking during recording, & voice commands in review
  // Keep SpeechRecognition continuously alive across framing_check -> countdown -> recording so countdown ticks never abort mic!
  useEffect(() => {
    const api =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!api || (!camera && !take) || sent) return;

    let recognition: any = null;
    let isDisposed = false;
    let trackedBeatIdx = lineIndex.current;
    let consumedTokenCount = 0;

    const advanceToNextBeat = (curBeatIdx: number, totalTokensNow: number) => {
      if (speechSilenceTimerRef.current) {
        clearTimeout(speechSilenceTimerRef.current);
        speechSilenceTimerRef.current = null;
      }
      if (curBeatIdx < beatsRef.current.length - 1) {
        const nextIdx = curBeatIdx + 1;
        lineIndex.current = nextIdx;
        trackedBeatIdx = nextIdx;
        consumedTokenCount = totalTokensNow;
        spokenTranscriptRef.current = "";
        setPerformerSpoken("");
        activeWordIndexRef.current = 0;
        setActiveWordIndex(0);
        setIndex(nextIdx);
        if (liveWsRef.current?.readyState === WebSocket.OPEN) {
          liveWsRef.current.send(
            JSON.stringify({ type: "beat_context", beatIndex: nextIdx })
          );
        }
      } else {
        const currentBeatObj = beatsRef.current[curBeatIdx];
        const totalWords = (currentBeatObj?.spokenLine || "").trim().split(/\s+/).filter(Boolean).length;
        activeWordIndexRef.current = totalWords;
        setActiveWordIndex(totalWords);
      }
    };

    try {
      recognition = new api();
      recognition.lang = language;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event: any) => {
        let fullRaw = "";
        let latestPiece = "";
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i]?.[0]?.transcript || "";
          fullRaw += piece + " ";
          if (i >= event.resultIndex) {
            latestPiece += piece + " ";
          }
        }
        const allTokens = tokenizeBeatText(fullRaw);
        if (allTokens.length < consumedTokenCount) {
          consumedTokenCount = 0;
        }

        const isRec = recordingRef.current && !pausedRef.current;
        const currentTake = takeRef.current;
        const currentCountdown = countdownRef.current;

        if (isRec) {
          const curBeatIdx = lineIndex.current;
          if (curBeatIdx !== trackedBeatIdx) {
            trackedBeatIdx = curBeatIdx;
            consumedTokenCount = Math.max(0, allTokens.length - tokenizeBeatText(latestPiece).length);
          }

          const beatTokens = allTokens.slice(consumedTokenCount);
          const beatTranscript = beatTokens.join(" ").trim();
          if (!beatTranscript) return;

          spokenTranscriptRef.current = beatTranscript;
          setPerformerSpoken(beatTranscript);

          const currentBeatObj = beatsRef.current[curBeatIdx];
          if (currentBeatObj) {
            const adv = matchBeatProgress(
              beatTranscript,
              currentBeatObj.spokenLine,
              curBeatIdx,
              activeWordIndexRef.current
            );

            if (adv) {
              if (adv.beatDone) {
                if (autoAdvanceBeatsRef.current) {
                  advanceToNextBeat(curBeatIdx, allTokens.length);
                  return;
                }
                const totalWords = currentBeatObj.spokenLine.trim().split(/\s+/).filter(Boolean).length;
                activeWordIndexRef.current = totalWords;
                setActiveWordIndex(totalWords);
              } else if (adv.beatWordIndex > activeWordIndexRef.current) {
                activeWordIndexRef.current = adv.beatWordIndex;
                setActiveWordIndex(adv.beatWordIndex);
              }
            }
          }

          // Optional explicit voice trigger to review a beat
          const lower = beatTranscript.toLowerCase();
          if (lower.endsWith("check beat") || lower.endsWith("skip beat")) {
            void evaluateCurrentBeatWithAragon();
          }
          return;
        }

        const cmdTranscript = (latestPiece || fullRaw).trim();
        if (!cmdTranscript) return;

        // Pre-take hands-free voice commands ("Okay shoot", "Shoot now", "Action", "Skip framing")
        if (camera && !recordingRef.current && !currentTake && currentCountdown === null) {
          if (voiceDirector.isPcmPlaying() || voiceDirector.getIsSpeaking()) {
            return;
          }
          const cmd = cmdTranscript
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          if (
            /\b(okay shoot|ok shoot|shoot now|start shoot|start recording|record now|roll camera|action)\b/.test(
              cmd
            )
          ) {
            consumedTokenCount = allTokens.length;
            if (directorPhaseRef.current === "framing_check") {
              skipFramingToTeleprompter();
            }
            setCountdown(3);
            return;
          }
          if (
            directorPhaseRef.current === "framing_check" &&
            /\b(skip framing|skip to teleprompter|show teleprompter|skip guide)\b/.test(cmd)
          ) {
            consumedTokenCount = allTokens.length;
            skipFramingToTeleprompter();
            return;
          }
        }

        // Review screen voice commands ("Send", "Keep", "Retake")
        if (currentTake && !recordingRef.current) {
          const lower = cmdTranscript.toLowerCase();
          if (uploadInFlight.current) return;
          if (/^(?:send|send (?:it|take|to (?:studio|ai edit)))[.!?]*$/.test(lower)) {
            void runAction(sendTakeToEdit);
          } else if (lower.includes("retake") || lower.includes("again") || lower.includes("redo")) {
            void (async () => {
              await enableCamera();
              setTake(null);
              autoRecordArmedRef.current = true;
            })();
          }
        }
      };

      recognition.onerror = () => {
        // Soft error handling, server beatTracker continues in parallel
      };

      recognition.onend = () => {
        if (!isDisposed && alive.current && (camera || recordingRef.current || Boolean(takeRef.current)) && !sent) {
          try {
            recognition.start();
          } catch {
            // Already started or restarting
          }
        }
      };

      recognition.start();
    } catch {
      // Server beatTracker remains active
    }

    return () => {
      isDisposed = true;
      if (speechSilenceTimerRef.current) clearTimeout(speechSilenceTimerRef.current);
      if (recognition) {
        try {
          recognition.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [camera, Boolean(take), sent, language]);

  // MediaPipe Web Worker Loop (~9 fps, off-main-thread, raw unflipped video)
  useEffect(() => {
    if (!camera || take || sent) return;
    let cancelled = false;
    let pumpTimer: ReturnType<typeof setTimeout> | null = null;
    let waitingForWorker = false;
    let workerReady = false;
    let lastVideoTime = -1;
    let lastSendTime = 0;
    let lastTimestampMs = -1;
    let okHoldStart: number | null = null;
    let badHoldStart: number | null = null;
    let cpuRetryDone = false;

    const lumaCanvas = document.createElement("canvas");
    const lumaCtx = lumaCanvas.getContext("2d", { willReadFrequently: true });
    const visionCanvas = document.createElement("canvas");
    const visionCtx = visionCanvas.getContext("2d");

    voiceDirector.preloadFramingClips(session);

    const worker = new Worker(
      new URL("./mobile-director/directorVision.worker.ts", import.meta.url),
      { type: "module" }
    );

    const scheduleNext = (delayMs = 110) => {
      if (cancelled) return;
      if (pumpTimer) clearTimeout(pumpTimer);
      pumpTimer = setTimeout(() => {
        void pumpFrame();
      }, delayMs);
    };

    async function pumpFrame() {
      if (cancelled || !workerReady) return;
      if (waitingForWorker) {
        // Watchdog: if a worker reply was lost (e.g. during a GPU->CPU re-init),
        // never let the tracking loop stall forever.
        if (performance.now() - lastSendTime > 1500) {
          waitingForWorker = false;
        } else {
          scheduleNext(110);
          return;
        }
      }
      const v = video.current;
      if (!v || v.readyState < 2 || v.videoWidth <= 0 || v.paused || v.ended) {
        scheduleNext(110);
        return;
      }

      const lw = 160;
      const lh = Math.max(90, Math.round((160 * v.videoHeight) / v.videoWidth));
      if (lumaCtx) {
        if (lumaCanvas.width !== lw || lumaCanvas.height !== lh) {
          lumaCanvas.width = lw;
          lumaCanvas.height = lh;
        }
        lumaCtx.drawImage(v, 0, 0, lw, lh);
      }

      try {
        // Downscale to <=480px wide: small enough for mobile WebGL/CPU workers, but large
        // enough that the face detector still finds a face when the creator stands back.
        const vw = Math.min(480, v.videoWidth);
        const vh = Math.max(180, Math.round((vw * v.videoHeight) / v.videoWidth));
        if (visionCanvas.width !== vw || visionCanvas.height !== vh) {
          visionCanvas.width = vw;
          visionCanvas.height = vh;
        }
        visionCtx?.drawImage(v, 0, 0, vw, vh);
        const bitmap = await createImageBitmap(visionCanvas);

        if (cancelled) {
          bitmap.close();
          return;
        }

        const now = performance.now();
        const timestampMs = now > lastTimestampMs ? now : lastTimestampMs + 1;
        lastTimestampMs = timestampMs;
        lastSendTime = now;
        waitingForWorker = true;

        // Keep FaceLandmarker active in both framing_check and ready (until recording starts)
        // so stepping out of frame automatically re-triggers framing guidance!
        const runFace = !recordingRef.current;

        worker.postMessage(
          {
            type: "DETECT_VIDEO",
            bitmap,
            timestampMs,
            runFace,
            runPose: true,
          },
          [bitmap]
        );
      } catch {
        waitingForWorker = false;
        scheduleNext(150);
      }
    }

    worker.onerror = (err) => {
      if (cancelled) return;
      console.warn("MediaPipe worker error:", err?.message || err);
    };

    worker.onmessage = (event: MessageEvent) => {
      if (cancelled) return;
      const msg = event.data || {};

      if (msg.type === "ERROR") {
        console.warn("MediaPipe worker init error:", msg.error);
        if (!cpuRetryDone) {
          // GPU init failed outright — retry once on the CPU delegate.
          cpuRetryDone = true;
          worker.postMessage({ type: "INIT", delegate: "CPU" });
        } else {
          setLiveCoachingCue("Auto framing is unavailable on this device. Frame yourself and tap record.");
        }
        return;
      }

      if (msg.type === "DELEGATE_FALLBACK") {
        console.info("[MediaPipe] switched to CPU delegate:", msg.reason);
        waitingForWorker = false;
        return;
      }

      if (msg.type === "INIT_DONE") {
        workerReady = true;
        waitingForWorker = false;
        setTrackingReady(true);
        scheduleNext(50);
        return;
      }

      if (msg.type === "DETECT_SKIPPED" || msg.type === "DETECT_ERROR") {
        waitingForWorker = false;
        scheduleNext(110);
        return;
      }

      if (msg.type === "DETECT_RESULT") {
        waitingForWorker = false;
        const ts = performance.now();
        const v = video.current;
        const c = canvas.current;

        // Landmarks come from the RAW (unflipped) frame, so never invert left/right here —
        // the CSS mirror on the preview is visual only.
        const poseAnalysis = msg.poseLandmarks
          ? analyzeFullBody(msg.poseLandmarks, false)
          : null;

        if (!recordingRef.current) {
          let luma = { face: 120, frame: 120 };
          if (lumaCtx && lumaCanvas.width > 0 && lumaCanvas.height > 0) {
            luma = computeFaceAndFrameLuma(
              lumaCtx,
              lumaCanvas.width,
              lumaCanvas.height,
              msg.faceLandmarks ?? null
            );
          }

          let cue = framingCue(msg.faceLandmarks ?? null, luma, {
            facialMatrix: msg.facialMatrix,
            faceBlendshapes: msg.faceBlendshapes,
          });
          // FaceLandmarker is short-range: when the creator stands back (or the face is
          // small), it reports "noface"/"far" even though PoseLandmarker sees the person.
          // Fall back to the body-pose framing so standing / full-body shots still work.
          if ((cue.key === "noface" || cue.key === "far") && poseAnalysis?.detected) {
            cue = poseAnalysis.isReadyToRecord
              ? { key: "ok", say: "" }
              : { key: `pose-${poseAnalysis.horizontal}-${poseAnalysis.distance}-${poseAnalysis.headRoom}`, say: poseAnalysis.voiceCue };
          }
          latestVisionCueRef.current = { key: cue.key, say: cue.say };

          if (directorPhaseRef.current === "framing_check" && countdownRef.current === null) {
            badHoldStart = null;
            if (cue.key === "ok") {
              if (okHoldStart === null) okHoldStart = ts;
              if (ts - okHoldStart >= 1200 && !readyConfirmedRef.current) {
                readyConfirmedRef.current = true;
                manualSkipFramingRef.current = false;
                setLiveFramingStatus("ready");
                setDirectorPhase("ready");
                directorPhaseRef.current = "ready";
                setLiveCoachingCue("Everything is set");
                voiceDirector.speakInstantCue("Everything is set", "immediate");
                if (liveWsRef.current?.readyState === WebSocket.OPEN) {
                  liveWsRef.current.send(
                    JSON.stringify({
                      type: "phase_change",
                      phase: "ready",
                      cameraSessionId: cameraSessionIdRef.current,
                    })
                  );
                }
                if (handsFreeAutoStartRef.current && autoRecordArmedRef.current) {
                  setTimeout(() => {
                    if (
                      !cancelled &&
                      directorPhaseRef.current === "ready" &&
                      !recordingRef.current &&
                      countdownRef.current === null &&
                      latestVisionCueRef.current.key === "ok"
                    ) {
                      setCountdown(3);
                    }
                  }, 1700);
                }
              }
            } else {
              okHoldStart = null;
              setLiveFramingStatus(cue.key === "noface" ? "view_unavailable" : "adjust");
              setLiveCoachingCue(cue.say);
              if (Date.now() - lastLiveAudioAtRef.current > 2800) {
                voiceDirector.speakInstantCue(cue.say, "advice");
              }
            }
          } else if (
            directorPhaseRef.current === "ready" &&
            !manualSkipFramingRef.current
          ) {
            // Continuous framing guard: if creator leaves the frame or loses framing before recording starts,
            // cancel any countdown and return to framing_check so the director guides them back!
            if (cue.key !== "ok") {
              okHoldStart = null;
              if (badHoldStart === null) badHoldStart = ts;
              const revertDelay = cue.key === "noface" ? 850 : 1400;
              if (ts - badHoldStart >= revertDelay) {
                badHoldStart = null;
                readyConfirmedRef.current = false;
                if (countdownRef.current !== null) {
                  setCountdown(null);
                }
                setDirectorPhase("framing_check");
                directorPhaseRef.current = "framing_check";
                setLiveFramingStatus(cue.key === "noface" ? "view_unavailable" : "adjust");
                setLiveCoachingCue(cue.say);
                voiceDirector.speakInstantCue(cue.say, "advice");
                if (liveWsRef.current?.readyState === WebSocket.OPEN) {
                  liveWsRef.current.send(
                    JSON.stringify({
                      type: "reset_framing",
                      phase: "framing_check",
                      cameraSessionId: cameraSessionIdRef.current,
                    })
                  );
                }
              }
            } else {
              badHoldStart = null;
            }
          }
        } else {
          okHoldStart = null;
          badHoldStart = null;
        }

        if (v && c) {
          if (c.width !== v.videoWidth || c.height !== v.videoHeight) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
          }
          const ctx = c.getContext("2d");
          if (msg.poseLandmarks && poseAnalysis) {
            const analysis = poseAnalysis;
            setFullBodyInfo(analysis);

            if (
              analysis.gesture === "hands_raised" ||
              analysis.gesture === "left_raised" ||
              analysis.gesture === "right_raised" ||
              analysis.isHandWave
            ) {
              handMovedDuringBeatRef.current = true;
            }

            if (ctx) {
              drawFullBodySkeleton(
                ctx,
                msg.poseLandmarks,
                c.width,
                c.height,
                analysis
              );
            }
          } else {
            if (ctx) ctx.clearRect(0, 0, c.width, c.height);
            setFullBodyInfo(null);
          }
        }

        const elapsed = ts - lastSendTime;
        scheduleNext(Math.max(15, 110 - elapsed));
      }
    };

    worker.postMessage({ type: "INIT", delegate: "GPU" });

    return () => {
      cancelled = true;
      if (pumpTimer) clearTimeout(pumpTimer);
      try {
        worker.postMessage({ type: "CLEANUP" });
        worker.terminate();
      } catch {
        // ignore
      }
      if (canvas.current) {
        const ctx = canvas.current.getContext("2d");
        ctx?.clearRect(0, 0, canvas.current.width, canvas.current.height);
      }
    };
  }, [camera, take, sent]);

  async function enableCamera(facing: "user" | "environment" = facingMode, presetOverride?: MobileQualityPreset) {
    try { voiceDirector.unlock(); } catch {}
    if (!navigator.mediaDevices?.getUserMedia) {
      throw Error("Open the HTTPS phone link to use your camera.");
    }
    stream.current?.getTracks().forEach((t) => t.stop());
    setCamera(false);
    const activePreset = CAMERA_QUALITY_PRESETS[presetOverride || qualityPreset] || CAMERA_QUALITY_PRESETS.fhd30;

    // Increment camera session ID & reset framing check on every camera open or switch
    cameraSessionIdRef.current += 1;
    readyConfirmedRef.current = false;
    manualSkipFramingRef.current = false;
    latestVisionCueRef.current = {
      key: "noface",
      say: "I can't see you. Hold the phone at eye level.",
    };
    setDirectorPhase("framing_check");
    directorPhaseRef.current = "framing_check";
    setLiveFramingStatus("adjust");
    setLiveCoachingCue("Checking your framing…");

    const getMediaWithTimeout = (constraints: MediaStreamConstraints, ms = 4500) =>
      Promise.race([
        navigator.mediaDevices.getUserMedia(constraints),
        new Promise<MediaStream>((_, reject) =>
          setTimeout(() => reject(new Error("Camera/audio request timed out")), ms)
        ),
      ]);

    let next: MediaStream;
    try {
      try {
        next = await getMediaWithTimeout({
          video: {
            facingMode: facing,
            width: { ideal: activePreset.width },
            height: { ideal: activePreset.height },
            frameRate: { ideal: activePreset.fps, max: activePreset.fps },
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        }, 4500);
      } catch (constraintErr: any) {
        if (
          constraintErr?.name === "NotAllowedError" ||
          constraintErr?.name === "PermissionDeniedError"
        ) {
          throw constraintErr;
        }
        next = await getMediaWithTimeout({ video: { facingMode: facing }, audio: true }, 3000)
          .catch(() => getMediaWithTimeout({ video: { facingMode: facing }, audio: false }, 3500))
          .catch(() => getMediaWithTimeout({ video: true, audio: false }, 3500));
      }
      // Reset hardware/digital zoom to widest field of view if supported
      const vTrack = next.getVideoTracks()[0];
      const caps = vTrack?.getCapabilities?.() as any;
      if (caps?.zoom?.min !== undefined) {
        try {
          await vTrack.applyConstraints({ advanced: [{ zoom: caps.zoom.min }] as any });
        } catch {}
      }
    } catch (err: any) {
      if (
        err?.name === "NotAllowedError" ||
        err?.name === "PermissionDeniedError"
      ) {
        throw Error(
          "Camera or microphone permission was denied. Allow access in browser settings and tap Open camera again."
        );
      }
      if (err?.name === "NotReadableError" || err?.name === "TrackStartError") {
        throw Error(
          "Camera is in use by another app or tab. Close it and tap Open camera again."
        );
      }
      throw err;
    }

    if (!alive.current) {
      next.getTracks().forEach((t) => t.stop());
      return;
    }

    stream.current = next;
    setFacingMode(facing);
    setCamera(true);
    if (video.current) {
      video.current.srcObject = next;
      void video.current.play().catch(() => {});
    }
    try { voiceDirector.unlock(); } catch {}
    setIndex(0);
    lineIndex.current = 0;

    if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
      liveWsRef.current.send(JSON.stringify({
        type: "reset_framing",
        phase: "framing_check",
        cameraSessionId: cameraSessionIdRef.current,
        language,
        orientation: "portrait_9_16",
        mirrored: facing === "user",
        beatIndex: 0,
      }));
    }
  }

  async function startRecordTake() {
    voiceDirector.unlock();
    if (micCtxRef.current && micCtxRef.current.state === "suspended") {
      micCtxRef.current.resume().catch(() => {});
    }
    if (!stream.current || !window.MediaRecorder) {
      throw Error("Recording is unavailable in this browser.");
    }
    const type = [
      "video/mp4;codecs=avc1.640028,mp4a.40.2",
      "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
      "video/mp4",
      "video/webm;codecs=h264,opus",
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
    ].find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) throw Error("This browser cannot record MP4 or WebM.");

    // Wait for any "Everything is set" voice confirmation to finish before mic capture begins
    await voiceDirector.waitUntilIdle(3500);
    voiceDirector.stop();

    const activePreset = CAMERA_QUALITY_PRESETS[qualityPreset] || CAMERA_QUALITY_PRESETS.fhd30;
    let r: MediaRecorder;
    try {
      r = new MediaRecorder(stream.current, {
        mimeType: type,
        videoBitsPerSecond: activePreset.bitrate,
        audioBitsPerSecond: 128_000,
      });
    } catch {
      r = new MediaRecorder(stream.current, { mimeType: type });
    }
    recorder.current = r;
    const chunks: Blob[] = [];

    r.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };

    r.onstart = () => {
      if (!alive.current) return;
      recordStartTimeRef.current = performance.now();
      elapsedRef.current = 0;
      setPaused(false);
      setIndex(0);
      lineIndex.current = 0;
      setSeconds(0);
      spokenTranscriptRef.current = "";
      setPerformerSpoken("");
      handMovedDuringBeatRef.current = false;
      setAragonCritique("");
      setBeatPassed(null);
      setLiveCoachingCue("");
      setDirectorPhase("recording");
      directorPhaseRef.current = "recording";
      setRecording(true);
      updateSessionStatus("recording").catch(() => {});

      if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
        liveWsRef.current.send(JSON.stringify({
          type: "phase_change",
          phase: "recording",
          cameraSessionId: cameraSessionIdRef.current,
          beatIndex: 0,
        }));
      }
    };

    r.onstop = () => {
      if (!alive.current) return;
      recordStartTimeRef.current = null;
      setRecording(false);
      setDirectorPhase("review");
      directorPhaseRef.current = "review";
      setLiveCoachingCue("");

      if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
        liveWsRef.current.send(JSON.stringify({
          type: "phase_change",
          phase: "review",
          cameraSessionId: cameraSessionIdRef.current,
        }));
      }

      if (chunks.length) {
        takeNonce.current = crypto.randomUUID();
        setTake(new Blob(chunks, { type: r.mimeType || type }));
        voiceDirector.playCutTone();
        voiceDirector.speak("Cut! Preview your take or tap Send to Studio.", "immediate");
      } else {
        setError("No footage captured. Please retake.");
      }
      stream.current?.getTracks().forEach((t) => t.stop());
      setCamera(false);
      updateSessionStatus("mobile_connected").catch(() => {});
    };

    r.start(1000);
  }

  async function runAction(action: () => unknown) {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTakeToEdit() {
    if (!take) return;
    if (!take.size) {
      setError("Recording is empty. Please retake.");
      return;
    }
    if (uploadInFlight.current) return;
    const rawMime = (take.type || "").split(";")[0].trim().toLowerCase();
    const isAppleBrowser = typeof navigator !== "undefined" && /iPad|iPhone|iPod|Macintosh/i.test(navigator.userAgent) && !/Chrome|Android/i.test(navigator.userAgent);
    const isMp4 = rawMime.includes("mp4") || rawMime.includes("m4v") || (!rawMime && isAppleBrowser);
    const isMov = rawMime.includes("quicktime");
    const isMkv = rawMime.includes("matroska");
    const normalizedMime = isMp4
      ? "video/mp4"
      : isMov
        ? "video/quicktime"
        : isMkv
          ? "video/x-matroska"
          : "video/webm";
    const fileName = isMp4
      ? "take.mp4"
      : isMov
        ? "take.mov"
        : isMkv
          ? "take.mkv"
          : "take.webm";
    const legacyFile = () =>
      typeof File !== "undefined"
        ? new File([take], fileName, { type: normalizedMime })
        : rawMime === normalizedMime
          ? take
          : new Blob([take], { type: normalizedMime });
    uploadInFlight.current = true;
    setUploadPercent(0);
    const duration = Math.max(1, seconds);
    const nonce = takeNonce.current || (takeNonce.current = crypto.randomUUID());
    const post = (action: string, body: object) => request("/api/mobile-director/take/" + action, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const sendLegacyDirectUpload = async (maxBytesLimit = 100 * 1024 * 1024) => {
      if (take.size > maxBytesLimit) {
        throw Error("This take exceeds the upload limit. Switch to HD · 24fps in Settings or trim under 100 MB.");
      }
      const form = new FormData();
      form.append("video", legacyFile(), fileName);
      form.append("duration", String(duration));
      form.append("cuttingPace", editPace);
      form.append("templateId", editStyle);
      setUploadPercent(45);
      await request("/api/mobile-director/take", { method: "POST", body: form });
      setUploadPercent(100);
    };
    try {
      try {
        localStorage.setItem("zeroLens.teleprompter.pace", editPace);
        localStorage.setItem("zeroLens.teleprompter.style", editStyle);
      } catch {}
      await savePhoneTakeToCache({ sessionId: session, blob: take, fileName, mimeType: normalizedMime,
        script: beats.map((beat) => beat.spokenLine).join("\n"), title, duration, nonce,
        cuttingPace: editPace, templateId: editStyle }).catch(() => {});
      let privateTake = false;
      try {
        const plan = await post("prepare", { size: take.size, type: normalizedMime, nonce, duration, cuttingPace: editPace, templateId: editStyle });
        privateTake = Boolean(plan.privateTake);
        if (plan.legacy) {
          await sendLegacyDirectUpload(plan.maxBytes || 100 * 1024 * 1024);
        } else if (!plan.complete) {
          await uploadMissingPhoneParts(take, plan, setUploadPercent);
          const receipt = await post("finish", { nonce, cuttingPace: editPace, templateId: editStyle });
          if (!receipt.complete) throw Error("Recording was not confirmed. Tap Send to retry.");
          privateTake = Boolean(receipt.privateTake);
        }
      } catch (r2Err) {
        if (take.size <= 95 * 1024 * 1024) {
          console.warn("[MobileRecordPage] Private R2 upload failed, falling back to direct relay:", r2Err);
          await sendLegacyDirectUpload(95 * 1024 * 1024);
          privateTake = false;
        } else {
          throw r2Err;
        }
      }
      try {
        sessionStorage.setItem("zeroLens.phoneTake", session);
        sessionStorage.setItem("zeroLens.startPhoneEdit", session);
        sessionStorage.setItem("zeroLens.phoneTakePace", editPace);
        sessionStorage.setItem("zeroLens.phoneTakeTemplate", editStyle);
        sessionStorage.setItem("zeroLens.phoneTakeAutoStart", "1");
      } catch {}
      setSent(true);
      setTake(null);
      location.assign(
        `/edits?tab=edit&phoneTake=${encodeURIComponent(session)}${privateTake ? "&stored=1" : ""}&pace=${encodeURIComponent(editPace)}&template=${encodeURIComponent(editStyle)}&autoStart=1`
      );
    } finally {
      uploadInFlight.current = false;
    }

  }

  const beat = beats[index];
  const activeCue = cues[index];

  if (!beats.length) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#0A0B0E] px-4 text-white">
        {sessionError ? (
          <div className="space-y-3 text-center">
            <p role="alert">{sessionError}</p>
            <a href="/edits?tab=director" className="inline-flex min-h-11 items-center rounded-xl bg-[#D5FF40] px-4 text-sm font-bold text-[#0A0B0E]">
              Back to Prompter
            </a>
          </div>
        ) : (
          <p role="status" className="flex items-center gap-2 text-sm text-zinc-300">
            <Loader2 className="size-4 animate-spin" /> Loading recording session
          </p>
        )}
      </main>
    );
  }

  return (
    <main className="relative mx-auto flex h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden bg-black text-white selection:bg-[#D5FF40]/25 antialiased">
      {/* ── Top Floating Header / Brand Bar ───────────────────────────────── */}
      <header className="absolute inset-x-0 top-0 z-30 flex w-full items-center justify-between bg-gradient-to-b from-black/75 via-black/35 to-transparent px-3 pt-2.5 pb-4">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#D5FF40] font-black text-xs text-[#0A0B0E] shadow-xs">
            Z
          </span>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#D5FF40]">
                Teleprompter
              </span>
              <span className="rounded-full bg-white/10 px-1.5 py-0.2 font-mono text-[8px] font-bold text-white">
                9:16
              </span>
            </div>
            <h1 className="max-w-[150px] truncate font-['Space_Grotesk',sans-serif] text-xs font-bold text-white">
              {title}
            </h1>
          </div>
        </div>

        {/* Header Right Status Badges */}
        <div className="flex items-center gap-1.5">
          {/* Hands-Free Auto Mode Toggle */}
          <button
            type="button"
            onClick={() => setHandsFreeAutoStart(!handsFreeAutoStart)}
            title={handsFreeAutoStart ? "Auto-Record is ON (Stand 6-8ft to start)" : "Manual Mode"}
            className={`flex items-center gap-1 rounded-full border px-2 py-1 font-mono text-[9px] font-bold transition active:scale-95 cursor-pointer ${
              handsFreeAutoStart
                ? "border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#D5FF40]"
                : "border-white/15 bg-white/5 text-zinc-400"
            }`}
          >
            <Zap size={11} className={handsFreeAutoStart ? "text-[#D5FF40]" : ""} />
            <span>{handsFreeAutoStart ? "Auto 6-8ft" : "Manual"}</span>
          </button>

          {/* Voice Director Soundwave / Mute Toggle */}
          <button
            type="button"
            onClick={() => {
              voiceDirector.unlock();
              const nextMuted = !voiceEnabled;
              setVoiceEnabled(nextMuted);
              if (nextMuted) {
                voiceDirector.speak("Voice Director active.", "immediate");
              }
            }}
            title={voiceEnabled ? "Voice Director is Active (Tap to mute)" : "Voice Director Muted (Tap to speak)"}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9.5px] font-bold transition active:scale-95 cursor-pointer ${
              voiceEnabled
                ? "border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#D5FF40]"
                : "border-white/15 bg-white/5 text-zinc-400 hover:text-white"
            }`}
          >
            {voiceEnabled ? (
              <>
                <Volume2 size={12} className={isVoiceSpeaking ? "animate-pulse text-[#D5FF40]" : ""} />
                <span className="flex items-end gap-0.5 h-2.5">
                  <span
                    className={`w-0.5 bg-[#D5FF40] rounded-full transition-all ${
                      isVoiceSpeaking ? "h-2.5 animate-bounce" : "h-1"
                    }`}
                  />
                  <span
                    className={`w-0.5 bg-[#D5FF40] rounded-full transition-all ${
                      isVoiceSpeaking ? "h-3 animate-pulse" : "h-1.5"
                    }`}
                  />
                  <span
                    className={`w-0.5 bg-[#D5FF40] rounded-full transition-all ${
                      isVoiceSpeaking ? "h-2 animate-bounce" : "h-1"
                    }`}
                  />
                </span>
              </>
            ) : (
              <>
                <VolumeX size={12} />
                <span>Muted</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            aria-label="Settings"
            className="grid h-7 w-7 place-items-center rounded-full border border-white/15 bg-white/5 text-zinc-300 hover:border-white/30 hover:text-white transition active:scale-95 cursor-pointer"
          >
            <Sliders size={12} />
          </button>
        </div>
      </header>

      {/* ── Main Full-Screen 9:16 Vertical Camera Viewport ────────────────── */}
      <section className="relative z-10 h-full w-full flex-1 overflow-hidden">
        {sent ? (
          /* Success Screen */
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#10121A] p-6 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-[#D5FF40]/15 text-[#D5FF40] shadow-[0_0_24px_rgba(213,255,64,0.3)] mb-4">
              <CheckCircle2 size={36} strokeWidth={2.2} />
            </span>
            <h2 className="font-['Space_Grotesk',sans-serif] text-xl font-bold text-white mb-2">
              9:16 Take Received!
            </h2>
            <p className="text-xs text-zinc-400 max-w-xs mb-6">
              Your take has been approved and delivered to ZeroLens Studio with Aragon&apos;s directorial timeline.
            </p>
            <button
              type="button"
              onClick={() => {
                location.assign(
                  `/edits?tab=edit&phoneTake=${encodeURIComponent(session)}&pace=${encodeURIComponent(editPace)}&template=${encodeURIComponent(editStyle)}&autoStart=1`
                );
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#D5FF40] py-3.5 font-mono text-xs font-black uppercase text-[#0A0B0E] shadow-lg shadow-[#D5FF40]/20 hover:bg-[#C0EC2B] transition active:scale-98 cursor-pointer"
            >
              <span>Open this take in Edit</span>
              <ExternalLink size={14} />
            </button>
          </div>
        ) : (
          /* Full-Screen 9:16 Camera Viewport */
          <div className="relative h-full w-full overflow-hidden bg-black flex items-center justify-center">
            {/* Live Camera Stream */}
            <video
              ref={video}
              muted
              playsInline
              autoPlay
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
                facingMode === "user" ? "-scale-x-100" : ""
              } ${
                take ? "hidden" : camera ? "opacity-100" : "opacity-0"
              }`}
            />

            {/* MediaPipe Full Body Skeleton Overlay Canvas */}
            <canvas
              ref={canvas}
              className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
                facingMode === "user" ? "-scale-x-100" : ""
              } ${
                camera && !take ? "opacity-100" : "opacity-0"
              }`}
            />

            {/* Recorded Take Video Preview */}
            {take && preview && (
              <video
                src={preview}
                playsInline
                controls
                autoPlay
                loop
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}

            {/* Camera Standby Placeholder */}
            {!camera && !take && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-[#0C0E14]/90 backdrop-blur-md">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-[#181B26] border border-white/10 text-[#D5FF40] mb-3 shadow-lg">
                  <Camera size={28} />
                </span>
                <p className="font-['Space_Grotesk'] text-base font-bold text-white mb-1">
                  ZeroLens Teleprompter
                </p>
                <p className="text-xs text-zinc-400 max-w-xs mb-5">
                  Open your camera to frame your shot and record.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction(() => enableCamera())}
                  className="inline-flex items-center gap-2 rounded-full bg-[#D5FF40] px-5 py-3 font-mono text-xs font-black uppercase text-[#0A0B0E] shadow-xl shadow-[#D5FF40]/25 transition hover:bg-[#C0EC2B] active:scale-95 disabled:opacity-60 cursor-pointer"
                >
                  <Camera size={15} />
                  <span>{busy ? "Opening camera…" : "Open 9:16 Camera"}</span>
                </button>
                {error && (
                  <p className="mt-3 max-w-xs rounded-xl border border-red-500/40 bg-red-950/80 px-3 py-1.5 font-mono text-[10px] text-red-200">
                    {error}
                  </p>
                )}
              </div>
            )}

            {/* Floating Teleprompter Card (High Upper-Third Placement Near Lens) */}
            {camera && !take && beat && (
              <div className="absolute inset-x-3 top-14 z-20 flex flex-col gap-1.5">
                <div className="max-h-[44vh] overflow-y-auto rounded-2xl border border-white/15 bg-black/75 p-3 shadow-2xl backdrop-blur-xl">
                  {/* Compact Header Row: Live Status / REC + Beat Count + Controls */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {recording ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-black uppercase text-white animate-pulse ${
                            seconds >= 175
                              ? "bg-amber-600/95 border-amber-300"
                              : "bg-red-600/95 border-red-400"
                          }`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-white" />
                          REC {seconds}s / {MAX_RECORD_SECONDS}s
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                            directorPhase === "ready" || fullBodyInfo?.isReadyToRecord
                              ? "border-[#D5FF40]/70 bg-[#D5FF40]/20 text-[#D5FF40]"
                              : liveFramingStatus === "view_unavailable"
                              ? "border-red-400/70 bg-red-500/20 text-red-200"
                              : "border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              directorPhase === "ready" || fullBodyInfo?.isReadyToRecord
                                ? "bg-[#D5FF40]"
                                : liveFramingStatus === "view_unavailable"
                                ? "bg-red-400"
                                : "bg-cyan-400"
                            }`}
                          />
                          {directorPhase === "ready"
                            ? "Set"
                            : liveFramingStatus === "view_unavailable"
                            ? "No View"
                            : "Framing"}
                        </span>
                      )}

                      <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-300 truncate">
                        Beat {index + 1}/{beats.length}
                      </span>

                      {directorPhase === "ready" && !recording && (
                        <button
                          type="button"
                          onClick={() => {
                            readyConfirmedRef.current = false;
                            setDirectorPhase("framing_check");
                            directorPhaseRef.current = "framing_check";
                            setLiveFramingStatus("adjust");
                            setLiveCoachingCue("Checking your framing…");
                            if (liveWsRef.current && liveWsRef.current.readyState === WebSocket.OPEN) {
                              liveWsRef.current.send(
                                JSON.stringify({
                                  type: "reset_framing",
                                  cameraSessionId: cameraSessionIdRef.current,
                                  phase: "framing_check",
                                })
                              );
                            }
                          }}
                          title="Re-check framing"
                          className="pointer-events-auto rounded-full border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[8.5px] text-zinc-300 hover:text-white cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    {/* Quick Controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAutoAdvanceBeats((v) => !v)}
                        title={
                          autoAdvanceBeats
                            ? "Voice Sync: advances only when you finish the full line (tap for Manual)"
                            : "Manual: never auto-advances notes (tap Next/Prev)"
                        }
                        className={`pointer-events-auto rounded-full border px-2 py-0.5 text-[8.5px] font-mono font-bold transition cursor-pointer ${
                          autoAdvanceBeats
                            ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
                            : "border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
                        }`}
                      >
                        {autoAdvanceBeats ? "Sync" : "Manual"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const cue = cues[index]?.instruction || beat.deliveryCue || beat.spokenLine;
                          voiceDirector.speak(cue, "immediate");
                        }}
                        title="Hear voice direction aloud"
                        className="pointer-events-auto rounded-full bg-[#D5FF40]/15 border border-[#D5FF40]/35 px-2 py-0.5 text-[8.5px] font-mono font-bold text-[#D5FF40] hover:bg-[#D5FF40]/25 transition cursor-pointer"
                      >
                        🔊
                      </button>

                      <button
                        type="button"
                        onClick={() => setSize(Math.max(18, size - 3))}
                        className="pointer-events-auto h-5 w-5 rounded bg-white/10 text-[9px] font-bold text-white hover:bg-white/20 cursor-pointer"
                      >
                        A-
                      </button>
                      <button
                        type="button"
                        onClick={() => setSize(Math.min(44, size + 3))}
                        className="pointer-events-auto h-5 w-5 rounded bg-white/10 text-[9px] font-bold text-white hover:bg-white/20 cursor-pointer"
                      >
                        A+
                      </button>
                    </div>
                  </div>

                  {/* Breath-Grouped Teleprompter Lines + Small [Bracket] Delivery Cues */}
                  {(() => {
                    const phrases = formatBeatForTeleprompter({
                      spokenLine: beat.spokenLine,
                      beatIndex: index,
                      deliveryCue: beat.deliveryCue,
                      activeInstruction: activeCue?.instruction,
                      activeDelivery: activeCue?.delivery,
                      activeFraming: activeCue?.framing,
                      teleprompterPhrases:
                        activeCue?.teleprompterPhrases || beat.teleprompterPhrases,
                    });
                    const nextBeatLine = beats[index + 1]?.spokenLine;

                    return (
                      <div className="flex flex-col gap-2">
                        {phrases.map((phrase, pIdx) => {
                          const hasActiveWord =
                            recording &&
                            phrase.words.some((w) => w.wordIdx === activeWordIndex);
                          return (
                            <div
                              key={pIdx}
                              className={`flex flex-col gap-0.5 rounded-xl px-1.5 py-0.5 transition-colors ${
                                hasActiveWord ? "bg-white/5" : ""
                              }`}
                            >
                              <p
                                style={{ fontSize: `${size}px`, lineHeight: 1.32, textWrap: "pretty" as any }}
                                className="font-['Space_Grotesk',sans-serif] font-bold tracking-[-0.01em] text-white drop-shadow-md"
                              >
                                {phrase.words.map((wObj, localIdx) => {
                                  const isActive =
                                    recording && wObj.wordIdx === activeWordIndex;
                                  const isSpoken =
                                    recording && wObj.wordIdx < activeWordIndex;
                                  const toneClass = isActive
                                    ? "text-[#D5FF40] transition-colors duration-100"
                                    : isSpoken
                                      ? "text-white transition-colors duration-100"
                                      : wObj.emphasized
                                        ? "text-[#F2FF9E] font-extrabold transition-colors duration-100"
                                        : recording
                                          ? "text-white/65 transition-colors duration-100"
                                          : "text-white/95";
                                  // Keep final word glued with non-breaking space so CSS wrapping never leaves a 1-word widow
                                  const sep =
                                    localIdx > 0
                                      ? phrase.words.length >= 3 && localIdx === phrase.words.length - 1
                                        ? "\u00A0"
                                        : " "
                                      : "";

                                  return (
                                    <span key={wObj.wordIdx} className={toneClass}>
                                      {sep}
                                      {wObj.word}
                                    </span>
                                  );
                                })}
                              </p>

                              {phrase.bracketCue && (
                                <p className="font-mono text-[10px] font-medium leading-tight tracking-wide text-[#D5FF40]/85">
                                  [{phrase.bracketCue}]
                                </p>
                              )}
                            </div>
                          );
                        })}

                        {/* Quiet Next-Beat Preview Peek */}
                        {nextBeatLine && (
                          <p className="truncate px-1 pt-0.5 font-sans text-[10.5px] text-zinc-400">
                            <span className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500">
                              Next:{" "}
                            </span>
                            {nextBeatLine}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {/* Pre-Take Framing Cue + Direct Skip to Teleprompter + Hands-Free Voice Hint */}
                  {camera && !recording && directorPhase === "framing_check" && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-cyan-400/35 bg-cyan-950/65 px-2.5 py-1.5 text-left">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <SketchCameraCue className="size-3.5 shrink-0 text-cyan-300" />
                        <p className="truncate font-sans text-[10.5px] font-medium leading-tight text-cyan-100">
                          {liveCoachingCue || "Checking framing, lighting, and angle…"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={skipFramingToTeleprompter}
                        className="shrink-0 rounded-lg border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase text-white transition hover:border-[#D5FF40] hover:text-[#D5FF40] cursor-pointer"
                      >
                        Skip
                      </button>
                    </div>
                  )}

                  {camera && !recording && countdown === null && directorPhase !== "framing_check" && (
                    <div className="mt-1.5 flex items-center justify-center gap-1.5 font-mono text-[9.5px] text-[#D5FF40]/90">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#00FF87]" />
                      <span>Hands-free: say &ldquo;Okay shoot&rdquo; to start 3-2-1</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Hands-Free 3-2-1 Countdown Overlay */}
            {countdown !== null && (
              <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="flex flex-col items-center justify-center">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#D5FF40] mb-2 animate-pulse">
                    {countdown > 0 ? "Framing Locked · Stand By" : "Recording Initiated"}
                  </span>
                  <div className="grid h-32 w-32 place-items-center rounded-full border-4 border-[#D5FF40] bg-black/85 shadow-[0_0_50px_rgba(213,255,64,0.6)]">
                    <span className="font-['Space_Grotesk'] text-6xl font-black text-white">
                      {countdown > 0 ? countdown : "GO!"}
                    </span>
                  </div>
                  <p className="mt-3 font-mono text-xs text-zinc-300">
                    {countdown > 0 ? "Stand 6-8ft in position" : "Action! Reading Beat 1"}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCountdown(null);
                      autoRecordArmedRef.current = false;
                    }}
                    className="mt-4 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 font-mono text-[10px] text-zinc-300 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Gemini Live Rehearsal Overlay Modal */}
            {showRehearsal && camera && !recording && !take && (
              <div className="absolute inset-x-3 bottom-14 z-30 rounded-2xl border border-white/20 bg-black/90 p-3.5 backdrop-blur-xl shadow-2xl">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#D5FF40]">
                    Rehearsal
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRehearsal(false)}
                    className="text-zinc-400 hover:text-white text-xs font-mono"
                  >
                    ✕ Close
                  </button>
                </div>
                <LiveRehearsal video={video} query={query} beatIndex={index} />
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── Settings Drawer Modal ────────────────────────────────────────── */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#12141C] p-4 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
              <h3 className="font-['Space_Grotesk'] text-sm font-bold">
                Camera &amp; Voice Settings
              </h3>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="text-xs text-zinc-400 hover:text-white"
              >
                ✕ Close
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-semibold text-white">
                    Video Quality &amp; FPS
                  </label>
                  <span className="font-mono text-[10px] text-[#D5FF40]">
                    {CAMERA_QUALITY_PRESETS[qualityPreset].sub}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(CAMERA_QUALITY_PRESETS) as MobileQualityPreset[]).map((key) => {
                    const p = CAMERA_QUALITY_PRESETS[key];
                    const active = qualityPreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setQualityPreset(key);
                          try { localStorage.setItem("zeroLens.mobileQualityPreset", key); } catch {}
                          if (camera && !recording) {
                            void runAction(() => enableCamera(facingMode, key));
                          }
                        }}
                        className={`rounded-xl border px-2 py-2 text-center transition cursor-pointer ${
                          active
                            ? "border-[#D5FF40] bg-[#D5FF40]/15 text-[#D5FF40]"
                            : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                        }`}
                      >
                        <div className="font-mono text-[10.5px] font-bold">{p.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Reading Pace ({pace}×)
                </label>
                <input
                  type="range"
                  min="0.6"
                  max="1.5"
                  step="0.1"
                  value={pace}
                  onChange={(e) => setPace(Number(e.target.value))}
                  className="w-full accent-[#D5FF40]"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <label className="block text-[11px] font-semibold text-white">
                  Clone Reel Style (Link or Video)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="url"
                    value={referenceUrl}
                    onChange={(e) => setReferenceUrl(e.target.value)}
                    placeholder="Paste Instagram Reel / video link…"
                    className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-500"
                  />
                  <button
                    type="button"
                    disabled={analyzingStyle || !referenceUrl.trim()}
                    onClick={() => void analyzeReferenceStyle({ url: referenceUrl })}
                    className="rounded-lg bg-[#D5FF40] px-2.5 py-1.5 font-mono text-[10px] font-black uppercase text-[#0A0B0E] disabled:opacity-40 cursor-pointer"
                  >
                    {analyzingStyle ? "…" : "Analyze"}
                  </button>
                </div>
                <input
                  type="file"
                  accept="video/*"
                  disabled={analyzingStyle}
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setReference(f);
                    if (f) void analyzeReferenceStyle({ file: f });
                  }}
                  className="w-full text-[11px] text-zinc-400 file:mr-2 file:rounded-full file:border-0 file:bg-[#1C202C] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#D5FF40]"
                />
                {styleBlueprint?.summary && (
                  <p className="text-[10.5px] leading-snug text-[#D5FF40]">
                    Style Memory: {styleBlueprint.summary}
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2 pt-1 text-[11px] text-zinc-300">
                <input
                  type="checkbox"
                  checked={handsFreeAutoStart}
                  onChange={(e) => setHandsFreeAutoStart(e.target.checked)}
                  className="accent-[#D5FF40]"
                />
                <span>Auto-start countdown when framed at 6-8ft</span>
              </label>

              <label className="flex items-center gap-2 pt-1 text-[11px] text-zinc-300">
                <input
                  type="checkbox"
                  checked={liveTranslateMode}
                  onChange={(e) => setLiveTranslateMode(e.target.checked)}
                  className="accent-[#D5FF40]"
                />
                <span>Live Voice Translation (70+ languages)</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ── Bottom Floating Tactile Control Dock ─────────────────────────── */}
      <footer className="pointer-events-auto absolute inset-x-0 bottom-0 z-30 flex w-full flex-col items-center gap-2 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pb-4 pt-6">
        {take ? (
          /* Post Take Controls: Edit Pace + Style + Send Directly to Auto-Edit */
          <div className="flex w-full flex-col gap-2 rounded-2xl border border-white/15 bg-[#0A0B0E]/90 p-2.5 backdrop-blur-xl shadow-2xl">
            <div className="flex items-center justify-between px-1">
              <span className="font-mono text-[10px] font-bold text-[#D5FF40]">
                Take Recorded ({seconds}s)
              </span>
              <span className="font-mono text-[9px] text-zinc-400">
                Say &quot;Send&quot; or &quot;Retake&quot;
              </span>
            </div>

            {/* Edit Preference Picker: Pace & Visual Style */}
            <div className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-black/50 p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-400 shrink-0">
                  Pace
                </span>
                <div className="flex items-center gap-1">
                  {TELEPROMPTER_PACE_OPTIONS.map((opt) => {
                    const active = editPace === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditPace(opt.id);
                          try {
                            localStorage.setItem("zeroLens.teleprompter.pace", opt.id);
                          } catch {}
                        }}
                        className={`rounded-lg px-2 py-1 font-mono text-[10px] font-bold transition cursor-pointer ${
                          active
                            ? "bg-[#D5FF40] text-[#0A0B0E] shadow-xs"
                            : "border border-white/10 bg-[#141720] text-zinc-300 hover:border-white/25"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-400 shrink-0">
                  Style
                </span>
                <div className="flex flex-1 flex-wrap justify-end gap-1">
                  {TELEPROMPTER_STYLE_OPTIONS.map((opt) => {
                    const active = editStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditStyle(opt.id);
                          try {
                            localStorage.setItem("zeroLens.teleprompter.style", opt.id);
                          } catch {}
                        }}
                        className={`rounded-lg px-2 py-1 font-mono text-[10px] font-bold transition cursor-pointer ${
                          active
                            ? "bg-[#00FF87]/20 border border-[#00FF87]/60 text-[#00FF87]"
                            : "border border-white/10 bg-[#141720] text-zinc-300 hover:border-white/25"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex w-full items-center gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    await enableCamera();
                    setTake(null);
                    autoRecordArmedRef.current = true;
                  })
                }
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-white/20 bg-[#161922] py-3 font-mono text-xs font-bold uppercase text-white shadow-lg transition active:scale-95 cursor-pointer"
              >
                <RotateCcw size={14} />
                <span>Retake</span>
              </button>

              <button
                type="button"
                onClick={() => runAction(sendTakeToEdit)}
                disabled={busy}
                className="inline-flex flex-[2] items-center justify-center gap-2 rounded-2xl bg-[#D5FF40] py-3 font-mono text-xs font-black uppercase text-[#0A0B0E] shadow-xl shadow-[#D5FF40]/25 transition hover:bg-[#C0EC2B] active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                {busy ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>{uploadPercent === 100 ? "Confirming take…" : `Sending… ${uploadPercent}%`}</span>
                  </>
                ) : (
                  <>
                    <Send size={14} />
                    <span>Send &amp; Auto-Edit</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : recording ? (
          /* Minimal Live Recording Controls: Prev · Stop · Next */
          <div className="flex w-full items-center justify-between gap-3 px-4">
            <button
              type="button"
              disabled={!index}
              onClick={() => {
                setIndex(index - 1);
                lineIndex.current = index - 1;
                activeWordIndexRef.current = 0;
                setActiveWordIndex(0);
                spokenTranscriptRef.current = "";
                setPerformerSpoken("");
              }}
              className="grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-[#141720] text-zinc-300 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft size={18} />
            </button>

            {/* Big Tactile Stop Button */}
            <button
              type="button"
              onClick={() => recorder.current?.stop()}
              aria-label="Stop recording"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 border-4 border-white/30 text-white shadow-[0_0_24px_rgba(239,68,68,0.5)] transition active:scale-90 cursor-pointer"
            >
              <Square size={20} fill="white" />
            </button>

            {/* Next Beat Fast-Forward */}
            <button
              type="button"
              disabled={index >= beats.length - 1}
              onClick={() => {
                setIndex(index + 1);
                lineIndex.current = index + 1;
                activeWordIndexRef.current = 0;
                setActiveWordIndex(0);
                spokenTranscriptRef.current = "";
                setPerformerSpoken("");
              }}
              title="Skip to next beat"
              className="grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-[#141720] text-zinc-300 disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        ) : (
          /* Camera Ready Dock: Flip / Hands-Free Trigger or Manual Record / Rehearse */
          <div className="flex w-full items-center justify-between gap-3">
            {/* Flip Camera */}
            <button
              type="button"
              disabled={!camera || busy}
              onClick={() =>
                runAction(() =>
                  enableCamera(facingMode === "user" ? "environment" : "user")
                )
              }
              aria-label="Flip camera"
              className="grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-[#141720] text-zinc-300 hover:text-white transition active:scale-95 disabled:opacity-30 cursor-pointer"
            >
              <FlipHorizontal size={18} />
            </button>

            {/* Big Tactile Record / Action Button */}
            {!camera ? (
              <button
                type="button"
                onClick={() => runAction(() => enableCamera())}
                disabled={busy}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#D5FF40] py-3.5 font-mono text-xs font-black uppercase text-[#0A0B0E] shadow-xl shadow-[#D5FF40]/20 hover:bg-[#C0EC2B] active:scale-95 cursor-pointer"
              >
                <Camera size={16} />
                <span>Open 9:16 Camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void runAction(() => startRecordTake());
                }}
                disabled={busy || !beats.length}
                aria-label="Start recording"
                className="relative flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#D5FF40] bg-[#141720] shadow-[0_0_24px_rgba(213,255,64,0.3)] transition hover:scale-105 active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                <span className="h-10 w-10 rounded-full bg-red-600 shadow-md transition-all" />
              </button>
            )}

            {/* Rehearse / AI Coach Drawer Trigger */}
            <button
              type="button"
              disabled={!camera || busy}
              onClick={() => setShowRehearsal(!showRehearsal)}
              aria-label="AI Rehearsal"
              className={`grid h-12 w-12 place-items-center rounded-2xl border transition active:scale-95 disabled:opacity-30 cursor-pointer ${
                showRehearsal
                  ? "border-[#D5FF40] bg-[#D5FF40]/20 text-[#D5FF40]"
                  : "border-white/15 bg-[#141720] text-zinc-300 hover:text-white"
              }`}
            >
              <Sparkles size={18} />
            </button>
          </div>
        )}

        {/* Previous / Next Beat Line Jumpers */}
        {camera && !take && !recording && beats.length > 1 && (
          <div className="flex w-full items-center justify-between gap-2 pt-0.5 font-mono text-[9px] text-zinc-400">
            <button
              type="button"
              disabled={!index}
              onClick={() => setIndex(index - 1)}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 bg-white/5 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft size={10} />
              <span>Prev Beat</span>
            </button>
            <span>
              Beat {index + 1} / {beats.length}
            </span>
            <button
              type="button"
              disabled={index >= beats.length - 1}
              onClick={() => setIndex(index + 1)}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 bg-white/5 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
            >
              <span>Next Beat</span>
              <ChevronRight size={10} />
            </button>
          </div>
        )}

        {/* Global Error Banner */}
        {error && (
          <p
            role="alert"
            className="w-full rounded-xl border border-red-500/40 bg-red-950/80 px-3 py-1.5 text-center font-mono text-[10px] text-red-200"
          >
            {error}
          </p>
        )}
      </footer>
    </main>
  );
}
