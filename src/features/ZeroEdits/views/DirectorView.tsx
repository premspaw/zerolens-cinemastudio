import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ClipboardPaste,
  Copy,
  Link2,
  Loader2,
  Plus,
  QrCode,
  RotateCcw,
  Smartphone,
  Trash2,
  X,
  Bluetooth,
  Headphones,
  RefreshCw,
  Volume2,
} from "lucide-react";
import Pip from "../components/Pip";
import EditorModeSwitch from "../components/EditorModeSwitch";
import PrompterCartoonStage from "./director/PrompterCartoonStage";
import DirectorArt, { type DirectorArtKind } from "./director/DirectorArt";
import "./edit-table/editTableGlass.css";
import {
  Icon3DBeats,
  Icon3DBook,
  Icon3DCamera,
  Icon3DClock,
  Icon3DEye,
  Icon3DFlame,
  Icon3DScript,
  Icon3DSparkles,
  Icon3DUpload,
  SketchBlockingFrame,
  SketchCameraAngle,
  SketchHookMotion,
  SketchLightingDepth,
  SketchStyleIcon,
} from "../components/SketchDirectorIcons";
import type { HeaderTab } from "../components/AppleDockNav";
import { phoneLink, qrImage } from "../mobile-director/phoneLink";
import { cn } from "../../../lib/utils";
import { useShorts } from "../../../hooks/useShorts";
import { ensureSignedInOrRedirect } from "../../../utils/authRedirect";
import { supabase } from "../../../lib/supabase";
import { getApiUrl } from "../../../config/apiConfig";
import { STYLE_RECIPES, recipeForPrompterTemplate } from "./edit-table/editTableRecipes";

export type DirectorTemplateId =
  | "talking_head"
  | "reference_clone"
  | "transition_reel"
  | "travel_vlog";

type DirectorTemplate = {
  id: DirectorTemplateId;
  label: string;
  shortLabel: string;
  hint: string;
  defaultCue: string;
  demoTitle: string;
  demoScript: string;
  suggestedPacingWpm: number;
};

const DIRECTOR_TEMPLATES: DirectorTemplate[] = [
  {
    id: "talking_head",
    label: "Talking Head",
    shortLabel: "Talking Head",
    hint: "Voice-synced lines with eye-line pause cues",
    defaultCue: "Eye lock on lens, natural conversational cadence",
    demoTitle: "Zero Edits Reel",
    demoScript:
      "Now you can just drop your raw video into Zero Edits, and our AI will edit everything for you.\n\nNo more spending hours cutting out awkward pauses, typing captions, or searching for sound effects and background music. Just hit record, talk naturally to your camera, and upload the clip.\n\nWithin seconds, Zero Edits cleans up the dead air and bad takes, then adds smooth transitions, animated captions, motion graphics, sound effects, and music—all automatically.\n\nYou just focus on what you want to say, and your Reel is ready to post.\n\nWant to try it on your next video? Comment ‘ZERO EDITS’ and I’ll send you the link.",
    suggestedPacingWpm: 140,
  },
  {
    id: "reference_clone",
    label: "Clone Reference Reel",
    shortLabel: "Clone Reel",
    hint: "Copy framing, lighting, and pacing from any clip",
    defaultCue: "Match reference energy, framing, and hook motion",
    demoTitle: "Reference Style Remake",
    demoScript:
      "Stop scrolling for one second, watch how this exact setup changes your retention.\nKeep your camera at eye level with soft front lighting.\nDeliver the turn with a sharp lean-in right before the final line.",
    suggestedPacingWpm: 150,
  },
  {
    id: "transition_reel",
    label: "Snap Transitions",
    shortLabel: "Snap Cuts",
    hint: "Palm-cover snaps, whip-pans, and beat cuts",
    defaultCue: "Snap motion at the end of the line for clean match cut",
    demoTitle: "Snap Transition Shoot",
    demoScript:
      "Start with your palm covering the lens, then pull back cleanly on the hook.\nHold steady for two beats, then whip-pan right toward the new scene.\nLand centered with a crisp final line.",
    suggestedPacingWpm: 155,
  },
  {
    id: "travel_vlog",
    label: "Travel POV Vlog",
    shortLabel: "Travel POV",
    hint: "Walk-in framing and scenic voiceover beats",
    defaultCue: "Walk slowly into frame, wide background visible",
    demoTitle: "Travel Story Beat Sheet",
    demoScript:
      "This is the one spot nobody tells you about until you arrive at sunrise.\nPan slowly across the street while keeping the subject in the left third.\nWrap with a direct to-camera recommendation before the cut.",
    suggestedPacingWpm: 130,
  },
];

type SessionBeat = {
  phase: string;
  spokenLine: string;
  deliveryCue: string;
  durationSec: number;
};

type LearnedCue = {
  instruction: string;
  pose: string;
  framing: string;
  delivery: string;
  referenceMoment: string;
  teleprompterPhrases?: Array<{
    words?: string;
    pitch?: string;
    cue?: string;
    pauseMs?: number;
    emphasisWords?: string[];
  }>;
};

interface DirectorViewProps {
  initialScript?: string;
  onCompleteRecordingToStudio?: (
    videoFile: File,
    fullScriptText: string,
    title: string,
    takeSeconds?: number,
    preferences?: { cuttingPace?: "fast" | "normal" | "slow"; templateId?: string; autoStart?: boolean }
  ) => void;
  onSwitchToTab?: (tab: HeaderTab) => void;
}

function countSentenceWords(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

function mergeShortSentences(parts: string[], minWords = 4): string[] {
  if (parts.length <= 1) return parts;
  const result = [...parts];
  let i = 0;
  while (i < result.length && result.length > 1) {
    if (countSentenceWords(result[i]) < minWords) {
      if (i > 0) {
        result[i - 1] = `${result[i - 1]} ${result[i]}`;
        result.splice(i, 1);
      } else {
        result[1] = `${result[0]} ${result[1]}`;
        result.shift();
      }
      continue;
    }
    i++;
  }
  while (result.length > 1 && countSentenceWords(result[result.length - 1]) <= 4) {
    const tail = result.pop()!;
    result[result.length - 1] = `${result[result.length - 1]} ${tail}`;
  }
  return result;
}

function getBeatLines(rawScript: string): string[] {
  const cleaned = String(rawScript || "")
    .replace(/\r\n/g, "\n")
    .trim();
  if (!cleaned) return [];

  // Split into paragraphs on blank lines; within each paragraph, unwrap soft line breaks
  // that do not end with sentence punctuation so complete sentences stay intact.
  const paragraphs = cleaned
    .split(/\n\s*\n+/)
    .map((para) => {
      const lines = para
        .split("\n")
        .map((l) => l.replace(/[ \t]+/g, " ").trim())
        .filter(Boolean);
      const merged: string[] = [];
      for (const line of lines) {
        if (merged.length > 0 && !/[.!?…:]$/.test(merged[merged.length - 1])) {
          merged[merged.length - 1] = `${merged[merged.length - 1]} ${line}`;
        } else {
          merged.push(line);
        }
      }
      return merged.join(" ");
    })
    .filter(Boolean);

  const sentences: string[] = [];
  for (const para of paragraphs) {
    const parts = para
      .split(/(?<=[.!?…])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    sentences.push(...mergeShortSentences(parts, 4));
  }
  return mergeShortSentences(sentences, 4);
}

function splitScriptToBeats(
  rawScript: string,
  defaultCue: string,
  customCues: Record<number, string> = {}
): SessionBeat[] {
  const rawLines = getBeatLines(rawScript);
  if (!rawLines.length) return [];

  const phases = ["Hook", "Setup", "Turn", "Proof", "Payoff"];

  return rawLines.map((spokenLine, idx) => {
    const wordCount = spokenLine.split(/\s+/).filter(Boolean).length;
    return {
      phase: phases[idx] || `Beat ${idx + 1}`,
      spokenLine,
      deliveryCue: customCues[idx]?.trim() || defaultCue,
      durationSec: Math.max(3, Math.round(wordCount / 2.3)),
    };
  });
}

function newDirectorSessionId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return "dir-" + Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

export default function DirectorView({
  initialScript,
  onCompleteRecordingToStudio,
  onSwitchToTab,
}: DirectorViewProps) {
  const { canAfford, spend, refund } = useShorts();
  const [templateId, setTemplateId] = useState<DirectorTemplateId>("talking_head");
  const activeTemplate =
    DIRECTOR_TEMPLATES.find((t) => t.id === templateId) || DIRECTOR_TEMPLATES[0];

  const [title, setTitle] = useState(activeTemplate.demoTitle);
  const [scriptText, setScriptText] = useState(() =>
    initialScript?.trim() ? initialScript.trim() : activeTemplate.demoScript
  );
  const [customCues, setCustomCues] = useState<Record<number, string>>({});
  const [scriptViewMode, setScriptViewMode] = useState<"cards" | "text">("text");
  const [mobilePane, setMobilePane] = useState<"script" | "preview">("script");

  const [sessionId, setSessionId] = useState(
    () => newDirectorSessionId()
  );
  const [referenceUrl, setReferenceUrl] = useState("");
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [analyzingRef, setAnalyzingRef] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [styleBlueprint, setStyleBlueprint] = useState<any>(null);
  const [learnedCues, setLearnedCues] = useState<LearnedCue[]>([]);
  const [copiedPhoneLink, setCopiedPhoneLink] = useState(false);
  const [waitingForPhone, setWaitingForPhone] = useState(false);
  const [preparingPhoneLink, setPreparingPhoneLink] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const [simActiveIndex, setSimActiveIndex] = useState(0);
  const [audioOpen, setAudioOpen] = useState(false);
  const [readingPrompt, setReadingPrompt] = useState(false);
  const [audioError, setAudioError] = useState("");
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [isSimPlaying, setIsSimPlaying] = useState(false);
  const [scriptFeedback, setScriptFeedback] = useState<"" | "cleared" | "pasted" | "manual">("");

  const [earpieceEnabled, setEarpieceEnabled] = useState(false);


  const [activeOutputLabel, setActiveOutputLabel] = useState<string>("");
  const [detectingOutput, setDetectingOutput] = useState(false);
  const hasExplicitAudioToggleRef = useRef(false);

  const handledTakeRef = useRef(false);
  const cloneUrlInputRef = useRef<HTMLInputElement | null>(null);
  const scriptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scriptFeedbackTimerRef = useRef<number | null>(null);


  const flashScriptFeedback = (kind: "cleared" | "pasted" | "manual", ms = 1800) => {
    setScriptFeedback(kind);
    if (scriptFeedbackTimerRef.current) window.clearTimeout(scriptFeedbackTimerRef.current);
    scriptFeedbackTimerRef.current = window.setTimeout(() => setScriptFeedback(""), ms);
  };

  useEffect(() => {
    return () => {
      if (scriptFeedbackTimerRef.current) window.clearTimeout(scriptFeedbackTimerRef.current);
    };
  }, []);

  const handleClearScript = () => {
    setScriptText("");
    setCustomCues({});
    setSimActiveIndex(0);
    setIsSimPlaying(false);
    flashScriptFeedback("cleared", 1600);
    window.setTimeout(() => scriptTextareaRef.current?.focus(), 20);
  };

  const handlePasteScript = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip && clip.trim()) {
          setScriptText(clip.trim());
          setCustomCues({});
          setSimActiveIndex(0);
          setIsSimPlaying(false);
          setScriptViewMode("text");
          flashScriptFeedback("pasted", 1800);
          return;
        }
      }
      // Clipboard empty or API unavailable: clear/focus so user can native-paste immediately
      setScriptViewMode("text");
      flashScriptFeedback("manual", 2400);
      window.setTimeout(() => scriptTextareaRef.current?.focus(), 20);
    } catch {
      // Mobile browser blocked clipboard-read permission: focus textarea for native paste
      setScriptViewMode("text");
      flashScriptFeedback("manual", 2400);
      window.setTimeout(() => scriptTextareaRef.current?.focus(), 20);
    }
  };

  const beats = useMemo(
    () => splitScriptToBeats(scriptText, activeTemplate.defaultCue, customCues),
    [scriptText, activeTemplate.defaultCue, customCues]
  );

  const totalSec = useMemo(
    () => beats.reduce((acc, b) => acc + b.durationSec, 0),
    [beats]
  );

  const totalWords = useMemo(
    () => scriptText.split(/\s+/).filter(Boolean).length,
    [scriptText]
  );

  useEffect(() => {
    if (beats.length === 0) {
      setSimActiveIndex(0);
      setIsSimPlaying(false);
    } else if (simActiveIndex >= beats.length) {
      setSimActiveIndex(beats.length - 1);
    }
  }, [beats.length, simActiveIndex]);

  useEffect(() => {
    if (!isSimPlaying || beats.length <= 1) return;
    const ms = Math.max(2400, (beats[simActiveIndex]?.durationSec || 3) * 1000);
    const timer = window.setTimeout(() => {
      setSimActiveIndex((prev) => (prev + 1) % beats.length);
    }, ms);
    return () => clearTimeout(timer);
  }, [isSimPlaying, beats, simActiveIndex]);

  async function getAuthHeaders(): Promise<Record<string, string>> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        return { Authorization: `Bearer ${session.access_token}` };
      }
    } catch {
      // Non-blocking fallback
    }
    return {};
  }

  async function ensureSessionSaved(sid = sessionId, allowRenewal = true): Promise<string> {
    if (!beats.length) {
      throw new Error("Add a line to your script before recording.");
    }
    const authHeaders = await getAuthHeaders();
    const res = await fetch(getApiUrl("/api/script-session"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        sessionId: sid,
        title: title.trim() || activeTemplate.demoTitle,
        beats,
        activeBeatIndex: 0,
        status: "ready",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) {
      throw new Error("Your sign-in expired. Sign in again, then retry.");
    }
    if (!res.ok || !data?.success || data.session?.sessionId !== sid) {
      throw new Error(data?.error || "Could not save the recording session. Try again.");
    }
    const saved = await fetch(getApiUrl(`/api/script-session?session=${encodeURIComponent(sid)}`), {
      cache: "no-store",
    });
    const recording = await saved.json().catch(() => ({}));
    if (allowRenewal && (saved.status === 410 || recording.session?.hasVideo)) {
      const freshId = await ensureSessionSaved(newDirectorSessionId(), false);
      handledTakeRef.current = false;
      setSessionId(freshId);
      return freshId;
    }
    if (!saved.ok || recording.session?.sessionId !== sid || !recording.session.beats?.length) {
      throw new Error(recording.error || "The recorder could not load this session. Try again.");
    }
    return sid;
  }

  async function handleAnalyzeReference() {
    setStatusError("");
    if (!ensureSignedInOrRedirect({ returnTab: "edits" })) {
      return;
    }
    if (!referenceFile && !referenceUrl.trim()) {
      setStatusError("Paste a video URL or upload an MP4 or MOV clip first.");
      return;
    }
    if (!canAfford("director_reference_clone")) {
      setStatusError("Insufficient Coins credits (2⚡ required for Reference Style Clone).");
      return;
    }
    const spendRes = await spend("director_reference_clone");
    if (!spendRes?.success) {
      setStatusError("Could not deduct Coins. Please sign in or top up.");
      return;
    }
    setAnalyzingRef(true);
    try {
      const id = await ensureSessionSaved();
      const authHeaders = await getAuthHeaders();
      const endpoint = getApiUrl(`/api/mobile-director/reference?session=${encodeURIComponent(id)}`);
      let res: Response;
      if (referenceFile) {
        const form = new FormData();
        form.append("video", referenceFile);
        res = await fetch(endpoint, { method: "POST", headers: authHeaders, body: form });
      } else {
        res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify({ url: referenceUrl.trim() }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Could not analyze this reference video.");
      }
      if (data.styleBlueprint) setStyleBlueprint(data.styleBlueprint);
      if (Array.isArray(data.cues)) setLearnedCues(data.cues);
    } catch (err) {
      await refund("director_reference_clone");
      setStatusError(err instanceof Error ? err.message : "Reference analysis failed. Credits refunded.");
    } finally {
      setAnalyzingRef(false);
    }
  }

  async function handleLaunchTeleprompter() {
    setStatusError("");
    setLaunching(true);
    try {
      const id = await ensureSessionSaved();
      window.location.assign(phoneLink(id, { sameDevice: true, scriptAudio: earpieceEnabled }));
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Could not open teleprompter.");
      setLaunching(false);
    }
  }

  async function handleOpenQrModal() {
    setStatusError("");
    setPreparingPhoneLink(true);
    try {
      await ensureSessionSaved();
      setShowQrModal(true);
      setWaitingForPhone(true);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Could not prepare phone QR code.");
    } finally {
      setPreparingPhoneLink(false);
    }
  }

  async function handleCopyPhoneLink() {
    setStatusError("");
    try {
      const url = phoneLink(sessionId, { scriptAudio: earpieceEnabled });
      await navigator.clipboard.writeText(url);
      setCopiedPhoneLink(true);
      setWaitingForPhone(true);
      setTimeout(() => setCopiedPhoneLink(false), 2500);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Could not copy phone link.");
    }
  }

  useEffect(() => {
    if ((!waitingForPhone && !showQrModal) || !sessionId || handledTakeRef.current) return;
    const intervalMs = waitingForPhone ? 1500 : 3000;
    let pollInFlight = false;
    const timer = setInterval(async () => {
      if (handledTakeRef.current || pollInFlight) return;
      if (typeof document !== "undefined" && document.hidden) return;
      pollInFlight = true;
      try {
        const res = await fetch(
          getApiUrl(`/api/script-session?sessionId=${encodeURIComponent(sessionId)}`),
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const payload = await res.json();
        const sess = payload?.session;
        if (sess?.status === "completed" && sess?.hasVideo) {
          const pace = (sess.cuttingPace || sessionStorage.getItem("zeroLens.phoneTakePace") || "fast") as "fast" | "normal" | "slow";
          const tmpl = sess.templateId || sessionStorage.getItem("zeroLens.phoneTakeTemplate") || "storyExplainer";
          try {
            sessionStorage.setItem("zeroLens.phoneTakePace", pace);
            sessionStorage.setItem("zeroLens.phoneTakeTemplate", tmpl);
            sessionStorage.setItem("zeroLens.phoneTakeAutoStart", "1");
            sessionStorage.setItem("zeroLens.startPhoneEdit", sessionId);
          } catch {}
          if (sess.takeStorage === "r2") {
            handledTakeRef.current = true;
            clearInterval(timer);
            window.location.assign(
              `/edits?tab=edit&stored=1&phoneTake=${encodeURIComponent(sessionId)}&pace=${encodeURIComponent(pace)}&template=${encodeURIComponent(tmpl)}&autoStart=1`
            );
            return;
          }
          const mediaRes = await fetch(
            getApiUrl(`/api/script-session?sessionId=${encodeURIComponent(sessionId)}&media=1`),
            { cache: "no-store" }
          );
          if (!mediaRes.ok) return;
          const blob = await mediaRes.blob();
          handledTakeRef.current = true;
          clearInterval(timer);
          const file = new File(
            [blob],
            sess.videoFileName || `director-take-${Date.now()}.webm`,
            { type: blob.type || sess.videoType || "video/webm" }
          );
          setWaitingForPhone(false);
          setShowQrModal(false);
          onCompleteRecordingToStudio?.(
            file,
            scriptText,
            title || activeTemplate.demoTitle,
            sess.takeSeconds || 28,
            { cuttingPace: pace, templateId: tmpl, autoStart: true }
          );
        }
      } catch {
        // Ignore transient polling failures
      } finally {
        pollInFlight = false;
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [
    waitingForPhone,
    showQrModal,
    sessionId,
    scriptText,
    title,
    activeTemplate.demoTitle,
    onCompleteRecordingToStudio,
  ]);

  const qrUrl = useMemo(() => phoneLink(sessionId, { scriptAudio: earpieceEnabled }), [sessionId, earpieceEnabled]);
  const qrSvgDataUri = useMemo(() => showQrModal ? qrImage(qrUrl) : "", [qrUrl, showQrModal]);

  async function handleSharePhoneLink() {
    setStatusError("");
    try {
      const url = phoneLink(sessionId, { scriptAudio: earpieceEnabled });
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: title.trim() || activeTemplate.demoTitle || "ZeroLens Mobile Teleprompter",
          text: "Open this link on your phone to shoot with the synced AI teleprompter:",
          url,
        });
        setWaitingForPhone(true);
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopiedPhoneLink(true);
      setWaitingForPhone(true);
      setTimeout(() => setCopiedPhoneLink(false), 2500);
    } catch (err) {
      if ((err as any)?.name !== "AbortError") {
        setStatusError(err instanceof Error ? err.message : "Could not share phone link.");
      }
    }
  }

  const handleSelectTemplate = (tpl: DirectorTemplate) => {
    setTemplateId(tpl.id);
    setCustomCues({});
    setSimActiveIndex(0);
    setIsSimPlaying(false);
    if (!initialScript?.trim()) {
      setTitle(tpl.demoTitle);
      setScriptText(tpl.demoScript);
    }
    handledTakeRef.current = false;
    setSessionId(
      newDirectorSessionId()
    );
  };

  const handleUpdateBeatLine = (index: number, nextLine: string) => {
    const lines = getBeatLines(scriptText);
    lines[index] = nextLine.replace(/\n+/g, " ");
    setScriptText(lines.join("\n"));
  };

  const handleUpdateBeatCue = (index: number, nextCue: string) => {
    setCustomCues((prev) => ({ ...prev, [index]: nextCue }));
  };

  const handleAddBeat = () => {
    const lines = getBeatLines(scriptText);
    lines.push("Deliver your next spoken line straight to camera.");
    setScriptText(lines.join("\n"));
    setSimActiveIndex(lines.length - 1);
  };

  const handleRemoveBeat = (index: number) => {
    const lines = getBeatLines(scriptText);
    if (lines.length <= 1) return;
    lines.splice(index, 1);
    setScriptText(lines.join("\n"));
    setCustomCues((prev) => {
      const next: Record<number, string> = {};
      Object.entries(prev).forEach(([k, v]) => {
        const ki = Number(k);
        if (ki < index) next[ki] = v;
        else if (ki > index) next[ki - 1] = v;
      });
      return next;
    });
  };

  const handleApplyScriptPreset = (type: "punchy" | "eyeline" | "shorten") => {
    const lines = getBeatLines(scriptText);
    if (!lines.length) return;
    if (type === "punchy") {
      lines[0] = "Stop scrolling. Here is the one change that transforms your next video.";
      setScriptText(lines.join("\n"));
      setSimActiveIndex(0);
    } else if (type === "eyeline") {
      const nextCues: Record<number, string> = {};
      lines.forEach((_, idx) => {
        nextCues[idx] =
          idx === 0
            ? "Eye lock on lens · slight lean-in hook"
            : idx === lines.length - 1
            ? "Steady eye contact · crisp ending beat"
            : "Look into lens · open palm gesture";
      });
      setCustomCues(nextCues);
    } else if (type === "shorten") {
      setScriptText(lines.slice(0, 3).join("\n"));
    }
  };

  const activeBeat = beats[simActiveIndex] || beats[0];
  const activeLearnedCue = learnedCues[simActiveIndex];

  const refreshAudioOutputs = React.useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const outputs = devices.filter((d) => d.kind === "audiooutput");
      const preferred =
        outputs.find((d) => d.deviceId === "default" && d.label) ||
        outputs.find((d) => d.label) ||
        null;
      if (preferred?.label) {
        setActiveOutputLabel(preferred.label.replace(/^Default\s*-\s*/i, "").trim());
      }
    } catch {
      // Ignore device enumeration errors
    }
  }, []);

  useEffect(() => {
    if (!audioOpen) return;
    refreshAudioOutputs();
    const mediaDevices = typeof navigator !== "undefined" ? navigator.mediaDevices : null;
    if (!mediaDevices?.addEventListener) return;
    mediaDevices.addEventListener("devicechange", refreshAudioOutputs);
    return () => {
      mediaDevices.removeEventListener("devicechange", refreshAudioOutputs);
    };
  }, [audioOpen, refreshAudioOutputs]);

  const isBluetoothOutput = Boolean(
    activeOutputLabel &&
      /bluetooth|airpods|buds|earbud|headset|headphone|wh-|wf-|bose|beats|jabra|sony|anker|soundcore|oneplus|nothing ear|pixel buds/i.test(
        activeOutputLabel
      )
  );

  const canSelectAudioOutput =
    typeof navigator !== "undefined" &&
    typeof (navigator.mediaDevices as any)?.selectAudioOutput === "function";

  const handleSelectOrDetectOutput = async () => {
    setAudioError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices) {
      setAudioError("Audio output switching is unavailable in this browser. Pair earbuds in OS Bluetooth settings.");
      return;
    }
    setDetectingOutput(true);
    try {
      if (typeof (navigator.mediaDevices as any).selectAudioOutput === "function") {
        const picked = await (navigator.mediaDevices as any).selectAudioOutput();
        if (picked?.label) {
          setActiveOutputLabel(picked.label.replace(/^Default\s*-\s*/i, "").trim());
        } else {
          await refreshAudioOutputs();
        }
        return;
      }
      // Fallback: briefly request audio permission to reveal real Bluetooth output labels
      if (navigator.mediaDevices.getUserMedia) {
        const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        tempStream.getTracks().forEach((t) => t.stop());
      }
      await refreshAudioOutputs();
    } catch (err: any) {
      if (err?.name !== "AbortError" && err?.name !== "NotAllowedError") {
        setAudioError("Could not read audio devices. Pair Bluetooth earbuds in your device settings.");
      }
    } finally {
      setDetectingOutput(false);
    }
  };

  useEffect(() => () => {
    if (!utteranceRef.current) return;
    utteranceRef.current = null;
    window.speechSynthesis.cancel();
  }, []);

  const readCurrentPrompt = () => {
    if (utteranceRef.current) {
      utteranceRef.current = null;
      window.speechSynthesis.cancel();
      setReadingPrompt(false);
      return;
    }
    if (!beats.length) return;
    if (!("speechSynthesis" in window)) {
      setAudioError("Read Aloud is unavailable in this browser.");
      return;
    }
    setAudioError("");
    window.speechSynthesis.cancel();

    const speakBeatAt = (beatIdx: number) => {
      if (beatIdx >= beats.length) {
        utteranceRef.current = null;
        setReadingPrompt(false);
        return;
      }
      const line = beats[beatIdx]?.spokenLine?.trim();
      if (!line) {
        speakBeatAt(beatIdx + 1);
        return;
      }
      setSimActiveIndex(beatIdx);
      const utterance = new SpeechSynthesisUtterance(line);
      utterance.rate = 0.94;
      utterance.onend = () => {
        if (utteranceRef.current !== utterance) return;
        speakBeatAt(beatIdx + 1);
      };
      utterance.onerror = () => {
        if (utteranceRef.current === utterance) {
          setAudioError("Could not play audio. Check your Bluetooth output.");
          utteranceRef.current = null;
          setReadingPrompt(false);
        }
      };
      utteranceRef.current = utterance;
      setReadingPrompt(true);
      window.speechSynthesis.speak(utterance);
    };

    speakBeatAt(Math.max(0, Math.min(simActiveIndex, beats.length - 1)));
  };

  const STYLE_TONES: Record<DirectorTemplateId, { tone: string; microHint: string }> = {
    talking_head: { tone: "#d5ff52", microHint: "Voice-synced lines" },
    reference_clone: { tone: "#5ce1e6", microHint: "Match any clip" },
    transition_reel: { tone: "#ffd074", microHint: "Snap match cuts" },
    travel_vlog: { tone: "#ff7a90", microHint: "Scenic POV" },
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-[#0A0B0E] text-white">
      {/* Top Bar: Clean Single Row (Desktop Mode Switch + Actions / Mobile Pane Switch + Actions) */}
      <header className="relative flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#11141E]/95 px-3 backdrop-blur-md sm:px-5">
        {/* Left: Shoot Title on Desktop / Script-Guide Toggle on Mobile */}
        <div className="flex min-w-0 items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-white/[0.1] bg-[#0B0D14] p-0.5 lg:hidden">
            <button
              type="button"
              onClick={() => setMobilePane("script")}
              aria-pressed={mobilePane === "script"}
              className={cn(
                "h-8 rounded-lg px-3 text-xs font-bold transition cursor-pointer",
                mobilePane === "script"
                  ? "bg-[#22283A] text-white"
                  : "text-[#8E93A4] hover:text-white"
              )}
            >
              Script
            </button>
            <button
              type="button"
              onClick={() => setMobilePane("preview")}
              aria-pressed={mobilePane === "preview"}
              className={cn(
                "h-8 rounded-lg px-3 text-xs font-bold transition cursor-pointer",
                mobilePane === "preview"
                  ? "bg-[#22283A] text-white"
                  : "text-[#8E93A4] hover:text-white"
              )}
            >
              Guide
            </button>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Shoot title"
            placeholder="Untitled Shoot"
            className="hidden h-9 w-52 rounded-xl border border-white/[0.09] bg-[#0B0D14] px-3 text-xs font-semibold text-white placeholder-[#7E828E] outline-none transition focus:border-[#D5FF40]/60 lg:block xl:w-64"
          />
        </div>

        {/* Center: 3-Mode Workspace Switch (Desktop) */}
        <div className="hidden lg:block">
          <EditorModeSwitch
            mode="director"
            onChange={(next) => {
              if (next === "animator" || next === "edit") onSwitchToTab?.(next);
            }}
          />
        </div>

        {/* Right: Uniform Aligned Action Buttons (Audio, Phone QR, Record) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            aria-expanded={audioOpen}
            aria-controls="prompter-audio"
            onClick={() => {
              setAudioOpen((open) => {
                const next = !open;
                if (next && !hasExplicitAudioToggleRef.current) {
                  setEarpieceEnabled(true);
                }
                return next;
              });
            }}
            title="Bluetooth Earpiece & Read Aloud"
            className={cn(
              "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition focus-visible:ring-2 focus-visible:ring-sky-300 cursor-pointer sm:px-3.5",
              earpieceEnabled
                ? "border-sky-300 bg-sky-500 text-white shadow-[0_0_16px_rgba(14,165,233,0.45)]"
                : audioOpen
                ? "border-sky-300/70 bg-sky-500/20 text-sky-200"
                : "border-sky-400/55 bg-gradient-to-b from-sky-500/90 to-blue-600/90 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_10px_rgba(14,165,233,0.28)] hover:brightness-110"
            )}
          >
            <Bluetooth className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{earpieceEnabled ? "Earpiece ON" : "Audio"}</span>
            {earpieceEnabled && (
              <span className="size-1.5 rounded-full bg-[#D5FF40] shadow-[0_0_8px_#D5FF40]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleOpenQrModal}
            disabled={preparingPhoneLink || launching || !beats.length}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#161A26] px-2.5 text-xs font-bold text-white transition hover:border-[#D5FF40]/50 focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-40 cursor-pointer sm:px-3"
          >
            {preparingPhoneLink ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <QrCode className="size-3.5 text-[#B39DFF]" aria-hidden="true" />
            )}
            <span>Phone QR</span>
          </button>

          <button
            type="button"
            onClick={handleLaunchTeleprompter}
            disabled={launching || preparingPhoneLink || !beats.length}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#F0FF9E]/80 bg-gradient-to-b from-[#E8FF7A] via-[#D5FF40] to-[#98BE14] px-3.5 text-xs font-extrabold text-[#0A0B0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_10px_rgba(213,255,64,0.22)] transition hover:brightness-105 active:translate-y-[1px] focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40 cursor-pointer sm:px-4"
          >
            {launching ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <span className="size-2 rounded-full bg-[#FF3B5C]" aria-hidden="true" />
            )}
            <span>Record</span>
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="mx-auto flex min-h-0 w-full max-w-[1380px] flex-1 flex-col gap-3 overflow-hidden px-3 py-3 sm:px-5">
        {/* Optional Audio Drawer */}
        {audioOpen && (
          <div
            id="prompter-audio"
            className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#5CE1E6]/30 bg-[#121622] px-3.5 py-2.5"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <DirectorArt kind="audio" className="w-10 h-7 shrink-0 text-[#5CE1E6]" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-[#1A2030] px-2 py-0.5 text-[11px] font-bold text-white">
                    {isBluetoothOutput ? (
                      <Bluetooth className="size-3 text-sky-400" aria-hidden="true" />
                    ) : (
                      <Headphones className="size-3 text-[#5CE1E6]" aria-hidden="true" />
                    )}
                    <span className="max-w-[220px] truncate">
                      {activeOutputLabel ? `Output: ${activeOutputLabel}` : "Output: System Default"}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide",
                      earpieceEnabled
                        ? "bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/35"
                        : "bg-white/[0.06] text-[#9EA296] border border-white/[0.08]"
                    )}
                  >
                    {earpieceEnabled ? "Phone Earpiece ON" : "Phone Earpiece OFF"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#9EA296] truncate">
                  Connect Bluetooth earbuds in your device&apos;s Bluetooth settings — browser audio routes automatically.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                role="switch"
                aria-checked={earpieceEnabled}
                onClick={() => {
                  hasExplicitAudioToggleRef.current = true;
                  setEarpieceEnabled((v) => !v);
                }}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition cursor-pointer",
                  earpieceEnabled
                    ? "border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#D5FF40] hover:bg-[#D5FF40]/25"
                    : "border-white/[0.12] bg-[#1A2030] text-[#C0C2B8] hover:text-white"
                )}
              >
                <Bluetooth className="size-3.5" aria-hidden="true" />
                <span>{earpieceEnabled ? "Earpiece: ON" : "Earpiece: OFF"}</span>
              </button>

              <button
                type="button"
                onClick={handleSelectOrDetectOutput}
                disabled={detectingOutput}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#1A2030] px-2.5 text-xs font-bold text-[#C0C2B8] hover:border-[#5CE1E6]/50 hover:text-white disabled:opacity-40 cursor-pointer"
                title={canSelectAudioOutput ? "Pick audio output device" : "Detect active audio output"}
              >
                <RefreshCw className={cn("size-3.5 text-[#5CE1E6]", detectingOutput && "animate-spin")} aria-hidden="true" />
                <span>{canSelectAudioOutput ? "Switch Output" : "Detect Output"}</span>
              </button>

              <button
                type="button"
                onClick={readCurrentPrompt}
                disabled={!activeBeat?.spokenLine}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#1A2030] px-3 text-xs font-bold text-white hover:border-[#5CE1E6]/50 focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:opacity-40 cursor-pointer"
              >
                <Volume2 className="size-3.5 text-[#5CE1E6]" aria-hidden="true" />
                <span>{readingPrompt ? "Stop" : "Read Aloud"}</span>
              </button>
            </div>
          </div>
        )}

        {/* Status Alerts */}
        {(statusError || audioError || waitingForPhone) && (
          <div className="shrink-0 space-y-1.5">
            {(statusError || audioError) && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 rounded-xl border border-[#FF3B5C]/40 bg-[#FF3B5C]/10 px-3 py-2 text-xs text-white"
              >
                <span>{statusError || audioError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setStatusError("");
                    setAudioError("");
                  }}
                  aria-label="Dismiss alert"
                  className="text-[#FF3B5C] hover:text-white cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {waitingForPhone && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#00FF87]/35 bg-[#00FF87]/10 px-3 py-2 text-xs text-white">
                <span className="flex items-center gap-2 truncate">
                  <Loader2 size={13} className="shrink-0 animate-spin text-[#00FF87]" />
                  <span className="truncate">
                    <strong className="text-[#00FF87]">Waiting for Phone Take.</strong> Tap Send on mobile to open in Editor.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setWaitingForPhone(false)}
                  className="shrink-0 font-mono text-[10px] uppercase text-[#C0C2B8] hover:text-white cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}

        {/* Row 1: 4 Interactive SVG Style Cards (Voice / Remix Card System) */}
        <nav
          aria-label="Shoot Format"
          className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5"
        >
          {DIRECTOR_TEMPLATES.map((tpl) => {
            const active = tpl.id === templateId;
            const meta = STYLE_TONES[tpl.id];
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={active}
                style={{ "--tone": meta.tone } as React.CSSProperties}
                onClick={() => {
                  handleSelectTemplate(tpl);
                  if (tpl.id === "reference_clone") {
                    if (window.innerWidth < 1024) {
                      setMobilePane("preview");
                    } else {
                      setTimeout(() => cloneUrlInputRef.current?.focus(), 60);
                    }
                  }
                }}
                className="et-art-btn flex items-center gap-2.5 rounded-2xl px-3 py-2 text-left cursor-pointer sm:gap-3 sm:px-3.5 sm:py-2.5"
              >
                <DirectorArt
                  kind={tpl.id as DirectorArtKind}
                  className="w-12 h-8 shrink-0 sm:w-14 sm:h-9"
                />
                <div className="min-w-0">
                  <div
                    className={cn(
                      "truncate text-xs font-extrabold tracking-tight sm:text-[13px]",
                      active ? "text-[var(--tone)]" : "text-white"
                    )}
                  >
                    {tpl.shortLabel}
                  </div>
                  <div className="truncate text-[10.5px] text-[#9EA3B5]">
                    {meta.microHint}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Row 2: Clean 2-Column Split Workspace */}
        <section className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden lg:grid-cols-12">
          {/* LEFT COLUMN (7 cols): SCRIPT & BEATS WORKSPACE */}
          <div
            className={cn(
              "min-h-0 flex-col rounded-2xl border border-white/[0.09] bg-[#12151F] p-3.5 lg:col-span-7 lg:flex",
              mobilePane === "script" ? "flex flex-1" : "hidden"
            )}
          >
            {/* Clean Script Header Row */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#0A0C12] p-0.5">
                  <button
                    type="button"
                    onClick={() => setScriptViewMode("text")}
                    aria-pressed={scriptViewMode === "text"}
                    className={cn(
                      "rounded-lg px-3 py-1 text-xs font-bold transition cursor-pointer",
                      scriptViewMode === "text"
                        ? "bg-[#22283A] text-[#D5FF40]"
                        : "text-[#8E93A4] hover:text-white"
                    )}
                  >
                    Script
                  </button>
                  <button
                    type="button"
                    onClick={() => setScriptViewMode("cards")}
                    aria-pressed={scriptViewMode === "cards"}
                    className={cn(
                      "rounded-lg px-3 py-1 text-xs font-bold transition cursor-pointer",
                      scriptViewMode === "cards"
                        ? "bg-[#22283A] text-[#D5FF40]"
                        : "text-[#8E93A4] hover:text-white"
                    )}
                  >
                    Beats ({beats.length})
                  </button>
                </div>

                <span className="hidden font-mono text-[10.5px] tabular-nums text-[#8E93A4] sm:inline">
                  {scriptFeedback === "pasted" ? (
                    <span className="text-[#00FF87]">Pasted</span>
                  ) : scriptFeedback === "cleared" ? (
                    <span className="text-[#D5FF40]">Cleared</span>
                  ) : (
                    `${totalWords} words · ${totalSec}s`
                  )}
                </span>
              </div>

              {/* Minimal Utility Controls */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleApplyScriptPreset("punchy")}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.09] bg-[#181C28] px-2.5 text-[11px] font-semibold text-[#D2D6E2] transition hover:border-[#D5FF40]/50 hover:text-[#D5FF40] cursor-pointer"
                >
                  <span>Punchier</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handlePasteScript()}
                  aria-label="Paste script"
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#D5FF40]/35 bg-[#D5FF40]/10 px-2.5 text-[11px] font-semibold text-[#D5FF40] transition hover:bg-[#D5FF40] hover:text-[#0A0B0E] cursor-pointer"
                >
                  <ClipboardPaste size={12} />
                  <span>Paste</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearScript}
                  disabled={!scriptText.trim()}
                  aria-label="Clear script"
                  className="inline-flex h-7 items-center justify-center rounded-lg border border-white/[0.09] bg-[#181C28] px-2 text-[#9EA3B5] transition hover:border-[#FF3B5C]/50 hover:text-[#FF3B5C] disabled:opacity-35 cursor-pointer"
                >
                  <Trash2 size={12} />
                </button>
                {onSwitchToTab && (
                  <button
                    type="button"
                    onClick={() => onSwitchToTab("script")}
                    title="Open Story Bank"
                    className="hidden h-7 items-center gap-1 rounded-lg border border-white/[0.09] bg-[#181C28] px-2.5 text-[11px] font-semibold text-[#D2D6E2] transition hover:border-white/25 hover:text-white sm:inline-flex cursor-pointer"
                  >
                    <span>Story Bank</span>
                  </button>
                )}
              </div>
            </div>

            {/* Script Textarea OR Beats Cards */}
            {scriptViewMode === "text" ? (
              <div className="flex min-h-0 flex-1 flex-col pt-3">
                <textarea
                  ref={scriptTextareaRef}
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value)}
                  placeholder="Write or paste your script here. Start a new line for each beat."
                  aria-label="Full spoken script"
                  enterKeyHint="enter"
                  className="min-h-0 w-full flex-1 resize-none rounded-xl border border-white/[0.08] bg-[#0A0C12] p-4 text-[15px] leading-relaxed text-white placeholder-[#6D7385] outline-none transition focus:border-[#D5FF40]/60"
                />
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-3 pr-1">
                {beats.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.1] bg-[#0A0C12] p-6 text-center">
                    <p className="text-sm font-bold text-white">No Beats Yet</p>
                    <button
                      type="button"
                      onClick={handleAddBeat}
                      className="mt-3 inline-flex items-center gap-1 rounded-xl bg-[#D5FF40] px-3.5 py-1.5 text-xs font-bold text-[#0A0B0E] hover:bg-[#C0EC2B] cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Add Beat</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {beats.map((b, idx) => {
                      const isSelected = simActiveIndex === idx;
                      const learned = learnedCues[idx];
                      return (
                        <div
                          key={idx}
                          onClick={() => setSimActiveIndex(idx)}
                          className={cn(
                            "rounded-xl border p-3 transition cursor-pointer",
                            isSelected
                              ? "border-[#D5FF40]/70 bg-[#171B28]"
                              : "border-white/[0.08] bg-[#0B0D14] hover:border-white/20"
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tabular-nums",
                                isSelected
                                  ? "bg-[#D5FF40] text-[#0A0B0E]"
                                  : "bg-white/[0.07] text-[#D5FF40]"
                              )}
                            >
                              {idx + 1} · {b.phase}
                            </span>
                            <input
                              type="text"
                              value={customCues[idx] ?? (learned?.instruction || b.deliveryCue)}
                              onClick={(e) => e.stopPropagation()}
                              onFocus={() => setSimActiveIndex(idx)}
                              onChange={(e) => handleUpdateBeatCue(idx, e.target.value)}
                              aria-label={`Beat ${idx + 1} delivery cue`}
                              className="min-w-0 flex-1 bg-transparent font-mono text-[11px] text-[#B8BECE] outline-none focus:text-[#D5FF40]"
                            />
                            {beats.length > 1 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveBeat(idx);
                                }}
                                aria-label={`Remove beat ${idx + 1}`}
                                className="grid size-6 shrink-0 place-items-center rounded-md text-[#7E828E] hover:bg-[#FF3B5C]/15 hover:text-[#FF3B5C] cursor-pointer"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                          <textarea
                            value={b.spokenLine}
                            onClick={(e) => e.stopPropagation()}
                            onFocus={() => setSimActiveIndex(idx)}
                            onChange={(e) => handleUpdateBeatLine(idx, e.target.value)}
                            rows={2}
                            aria-label={`Beat ${idx + 1} spoken line`}
                            className="mt-2 w-full resize-none rounded-lg border border-white/[0.07] bg-[#121622] px-2.5 py-1.5 text-xs leading-snug text-white outline-none focus:border-[#D5FF40]/60 sm:text-[13px]"
                          />
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={handleAddBeat}
                      className="w-full rounded-xl border border-dashed border-white/[0.12] py-2 text-xs font-bold text-[#9EA3B5] hover:border-[#D5FF40]/50 hover:text-[#D5FF40] transition cursor-pointer"
                    >
                      + Add Beat
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (5 cols): LIVE FRAMING PREVIEW + CLONE + QUICK CUES */}
          <div
            className={cn(
              "min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain rounded-2xl border border-white/[0.09] bg-[#12151F] p-3.5 lg:col-span-5 lg:flex",
              mobilePane === "preview" ? "flex flex-1" : "hidden"
            )}
          >
            {/* Live Framing Preview */}
            <PrompterCartoonStage
              templateId={templateId}
              activeLine={activeBeat?.spokenLine}
              activeCue={customCues[simActiveIndex] ?? activeLearnedCue?.instruction ?? activeBeat?.deliveryCue}
              waitingForPhone={waitingForPhone}
              analyzingRef={analyzingRef}
            />

            {/* Compact Clone Reference Row */}
            <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0A0C12] p-1.5">
              <Link2 size={13} className="ml-1.5 shrink-0 text-[#7E828E]" />
              <input
                ref={cloneUrlInputRef}
                type="url"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                placeholder="Paste reel link to clone style"
                aria-label="Reference reel link"
                className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder-[#6D7385] outline-none"
              />
              <label
                title="Upload reference MP4"
                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/[0.1] bg-[#161A26] px-2 text-[11px] font-semibold text-[#C0C2B8] hover:text-white"
              >
                <span className="max-w-[68px] truncate">{referenceFile ? referenceFile.name : "File"}</span>
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => setReferenceFile(e.target.files?.[0] || null)}
                />
              </label>
              <button
                type="button"
                onClick={handleAnalyzeReference}
                disabled={analyzingRef || (!referenceFile && !referenceUrl.trim())}
                className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg bg-[#D5FF40] px-2.5 text-[11px] font-bold text-[#0A0B0E] hover:bg-[#C0EC2B] disabled:opacity-40 cursor-pointer"
              >
                {analyzingRef ? <Loader2 size={11} className="animate-spin" /> : null}
                <span>{analyzingRef ? "Working" : "Clone"}</span>
              </button>
            </div>

            {/* Minimal 2x2 Interactive SVG Shoot Cue Cards */}
            <div className="grid shrink-0 grid-cols-2 gap-2">
              <div
                style={{ "--tone": "#d5ff52" } as React.CSSProperties}
                className="et-art-card flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="font-mono text-[9px] font-bold uppercase text-[#D5FF40]">Camera</div>
                  <div className="mt-0.5 truncate text-xs font-bold text-white">
                    {styleBlueprint?.camera?.shotSize ||
                      (templateId === "travel_vlog"
                        ? "Wide POV"
                        : templateId === "transition_reel"
                        ? "Medium Tight"
                        : "Eye-Level Shot")}
                  </div>
                </div>
                <DirectorArt kind="cue_camera" className="w-12 h-8 shrink-0" />
              </div>

              <div
                style={{ "--tone": "#00ff87" } as React.CSSProperties}
                className="et-art-card flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="font-mono text-[9px] font-bold uppercase text-[#00FF87]">Light</div>
                  <div className="mt-0.5 truncate text-xs font-bold text-white">
                    {styleBlueprint?.lighting?.keyDirection || "45° Soft Key"}
                  </div>
                </div>
                <DirectorArt kind="cue_light" className="w-12 h-8 shrink-0" />
              </div>

              <div
                style={{ "--tone": "#5ce1e6" } as React.CSSProperties}
                className="et-art-card flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="font-mono text-[9px] font-bold uppercase text-[#5CE1E6]">Hook</div>
                  <div className="mt-0.5 truncate text-xs font-bold text-white">
                    {styleBlueprint?.hookAction?.type ||
                      (templateId === "transition_reel"
                        ? "Palm Snap Cut"
                        : templateId === "travel_vlog"
                        ? "Walk-In Reveal"
                        : "Eye Lock")}
                  </div>
                </div>
                <DirectorArt kind="cue_hook" className="w-12 h-8 shrink-0" />
              </div>

              <div
                style={{ "--tone": "#ffd074" } as React.CSSProperties}
                className="et-art-card flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="font-mono text-[9px] font-bold uppercase text-[#FFD074]">Framing</div>
                  <div className="mt-0.5 truncate text-xs font-bold text-white">
                    {styleBlueprint?.blocking?.primaryZone || "Two Eye Lines"}
                  </div>
                </div>
                <DirectorArt kind="cue_framing" className="w-12 h-8 shrink-0" />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ENLARGED 3D QR CODE MODAL */}
      {showQrModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Shoot on Your Phone QR"
          onClick={() => setShowQrModal(false)}
          className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/85 p-4 backdrop-blur-xl"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-3xl border border-white/[0.12] bg-gradient-to-b from-[#171B26] via-[#10131C] to-[#090B10] p-5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_28px_80px_rgba(0,0,0,0.9)]"
          >
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              aria-label="Close QR modal"
              className="absolute right-4 top-4 grid size-8 place-items-center rounded-xl border border-white/15 bg-gradient-to-b from-[#232736] to-[#131620] text-neutral-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition hover:border-[#c8f135] hover:text-white active:scale-95 cursor-pointer"
            >
              <X size={15} />
            </button>

            <div className="mx-auto grid size-10 place-items-center rounded-2xl border border-[#D5FF40]/35 bg-[#D5FF40]/10 text-[#D5FF40]">
              <QrCode size={20} />
            </div>

            <h3 className="mt-2.5 font-serif text-xl text-white text-balance">
              Shoot on Your Phone
            </h3>
            <button
              type="button"
              onClick={() => {
                hasExplicitAudioToggleRef.current = true;
                setEarpieceEnabled((v) => !v);
              }}
              className={cn(
                "mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer",
                earpieceEnabled
                  ? "border-sky-400/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25"
                  : "border-white/10 bg-white/[0.04] text-[#9EA296] hover:text-white"
              )}
            >
              <Bluetooth size={12} className={earpieceEnabled ? "text-sky-400" : "text-[#9EA296]"} />
              <span>
                {earpieceEnabled
                  ? "Bluetooth Earpiece Prompter: ON"
                  : "Bluetooth Earpiece Prompter: OFF"}
              </span>
            </button>
            <div className="mt-3 inline-block rounded-2xl border border-[#2A2E3D] bg-white p-4 shadow-lg outline outline-1 outline-white/10">
              <img
                src={qrSvgDataUri}
                alt="Scan QR to record on phone"
                className="mx-auto size-48 sm:size-56"
              />
            </div>

            <div className="mt-3 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleCopyPhoneLink}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#D5FF40] px-3 py-2 text-xs font-bold text-[#0A0B0E] transition-[background-color,transform] hover:bg-[#C0EC2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] enabled:active:scale-[0.96] cursor-pointer"
              >
                {copiedPhoneLink ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedPhoneLink ? "Copied" : "Copy Link"}</span>
              </button>
              <button
                type="button"
                onClick={handleSharePhoneLink}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3 py-2 text-xs font-bold text-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
              >
                <Smartphone size={13} /> Share
              </button>
            </div>
            {statusError && <p role="alert" className="mt-2 text-xs text-[#FF8DA0]">{statusError}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
