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
} from "lucide-react";
import Pip from "../components/Pip";
import PrompterCartoonStage from "./director/PrompterCartoonStage";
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
  const [sessionSynced, setSessionSynced] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const [simActiveIndex, setSimActiveIndex] = useState(0);
  const [isSimPlaying, setIsSimPlaying] = useState(false);
  const [scriptFeedback, setScriptFeedback] = useState<"" | "cleared" | "pasted" | "manual">("");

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

  useEffect(() => {
    if (!beats.length) {
      setSessionSynced(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch(getApiUrl("/api/script-session"), {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify({
            sessionId,
            title: title.trim() || activeTemplate.demoTitle,
            beats,
            activeBeatIndex: 0,
            status: "ready",
          }),
        });
        if (!cancelled && res.ok) {
          setSessionSynced(true);
        }
      } catch {
        // Non-blocking background sync
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sessionId, title, beats, activeTemplate.demoTitle]);

  async function ensureSessionSaved(sid = sessionId): Promise<SessionBeat[]> {
    const built = splitScriptToBeats(scriptText, activeTemplate.defaultCue, customCues);
    if (!built.length) {
      throw new Error("Add at least one spoken line before launching.");
    }
    const authHeaders = await getAuthHeaders();
    const res = await fetch(getApiUrl("/api/script-session"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        sessionId: sid,
        title: title.trim() || activeTemplate.demoTitle,
        beats: built,
        activeBeatIndex: 0,
        status: "ready",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || "Could not prepare director session.");
    }
    setSessionSynced(true);
    return built;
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
      setStatusError("Insufficient Shorts credits (2⚡ required for Reference Style Clone).");
      return;
    }
    const spendRes = await spend("director_reference_clone");
    if (!spendRes?.success) {
      setStatusError("Could not deduct Shorts credits. Please sign in or top up.");
      return;
    }
    setAnalyzingRef(true);
    try {
      await ensureSessionSaved(sessionId);
      const authHeaders = await getAuthHeaders();
      const endpoint = getApiUrl(`/api/mobile-director/reference?session=${encodeURIComponent(sessionId)}`);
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
      if (!sessionSynced || !beats.length) {
        await ensureSessionSaved(sessionId);
      }
      window.location.assign(`/mobile-record?session=${encodeURIComponent(sessionId)}`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Could not open teleprompter.");
      setLaunching(false);
    }
  }

  async function handleOpenQrModal() {
    setStatusError("");
    try {
      await ensureSessionSaved(sessionId);
      setShowQrModal(true);
      setWaitingForPhone(true);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Could not prepare phone QR code.");
    }
  }

  async function handleCopyPhoneLink() {
    setStatusError("");
    try {
      await ensureSessionSaved(sessionId);
      const url = phoneLink(sessionId);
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
          `/api/script-session?sessionId=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const payload = await res.json();
        const sess = payload?.session;
        if (sess?.status === "completed" && sess?.hasVideo) {
          handledTakeRef.current = true;
          clearInterval(timer);
          const pace = (sess.cuttingPace || sessionStorage.getItem("zeroLens.phoneTakePace") || "fast") as "fast" | "normal" | "slow";
          const tmpl = sess.templateId || sessionStorage.getItem("zeroLens.phoneTakeTemplate") || "storyExplainer";
          try {
            sessionStorage.setItem("zeroLens.phoneTakePace", pace);
            sessionStorage.setItem("zeroLens.phoneTakeTemplate", tmpl);
            sessionStorage.setItem("zeroLens.phoneTakeAutoStart", "1");
            sessionStorage.setItem("zeroLens.startPhoneEdit", sessionId);
          } catch {}
          if (sess.takeStorage === "r2") {
            window.location.assign(
              `/edits?stored=1&phoneTake=${encodeURIComponent(sessionId)}&pace=${encodeURIComponent(pace)}&template=${encodeURIComponent(tmpl)}&autoStart=1`
            );
            return;
          }
          const mediaRes = await fetch(
            `/api/script-session?sessionId=${encodeURIComponent(sessionId)}&media=1`,
            { cache: "no-store" }
          );
          if (!mediaRes.ok) return;
          const blob = await mediaRes.blob();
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
    sessionSynced,
    sessionId,
    scriptText,
    title,
    activeTemplate.demoTitle,
    onCompleteRecordingToStudio,
  ]);

  const qrUrl = useMemo(() => phoneLink(sessionId), [sessionId]);
  const qrSvgDataUri = useMemo(() => qrImage(qrUrl), [qrUrl]);

  // Keep the phone session synced automatically whenever beats are ready so
  // scanning the inline QR code or opening the shareable link works immediately.
  useEffect(() => {
    if (!beats.length || !sessionId || sessionSynced) return;
    const timer = setTimeout(() => {
      void ensureSessionSaved(sessionId).catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beats.length, sessionId, sessionSynced]);

  async function handleSharePhoneLink() {
    setStatusError("");
    try {
      await ensureSessionSaved(sessionId);
      const url = phoneLink(sessionId);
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
    setSessionSynced(false);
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

  return (
    <div className="oks-dotted-stage flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-[#080A0F] text-white">
      <div className="mx-auto flex h-full min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-2.5 px-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-4 sm:pb-3">
        {/* MOBILE ONLY (< lg): RECESSED 3D TOP HEADER BAR ALIGNED NEXT TO TOP-LEFT APPLE DOCK */}
        <div className="flex shrink-0 items-center gap-2 pl-[56px] lg:hidden">
          <div className="grid h-[40px] flex-1 grid-cols-2 gap-1 rounded-2xl border border-white/[0.1] bg-[#0B0D14] p-1 shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)]">
            <button
              type="button"
              onClick={() => setMobilePane("script")}
              aria-pressed={mobilePane === "script"}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-xl text-[11.5px] font-bold transition-all cursor-pointer border",
                mobilePane === "script"
                  ? "bg-gradient-to-b from-[#2A3318] via-[#1C2310] to-[#12170B] text-[#e6ff70] border-[#c8f135]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_12px_rgba(200,241,53,0.16)]"
                  : "border-transparent text-neutral-400 hover:text-white"
              )}
            >
              <Icon3DScript className="size-3.5" />
              <span>Script</span>
            </button>
            <button
              type="button"
              onClick={() => setMobilePane("preview")}
              aria-pressed={mobilePane === "preview"}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-xl text-[11.5px] font-bold transition-all cursor-pointer border",
                mobilePane === "preview"
                  ? "bg-gradient-to-b from-[#2A3318] via-[#1C2310] to-[#12170B] text-[#e6ff70] border-[#c8f135]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_12px_rgba(200,241,53,0.16)]"
                  : "border-transparent text-neutral-400 hover:text-white"
              )}
            >
              <Icon3DSparkles className="size-3.5" />
              <span>AI Guide &amp; QR</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleLaunchTeleprompter}
            disabled={launching || !beats.length}
            aria-label="Open Teleprompter and Record"
            className="inline-flex h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#dcff57] to-[#b2db1d] px-3.5 text-xs font-extrabold text-[#090B0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_16px_rgba(200,241,53,0.28)] transition hover:brightness-105 enabled:active:scale-[0.96] disabled:opacity-40 cursor-pointer"
          >
            {launching ? <Loader2 size={13} className="animate-spin" /> : <Icon3DCamera className="size-3.5" />}
            <span>Record</span>
          </button>
        </div>

        {/* STATUS ALERTS (ONLY WHEN ACTIVE) */}
        {(statusError || waitingForPhone) && (
          <div className="shrink-0 space-y-1.5">
            {statusError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 rounded-xl border border-[#FF3B5C]/40 bg-[#FF3B5C]/10 px-3 py-1.5 text-xs text-white"
              >
                <span className="truncate">{statusError}</span>
                <button
                  type="button"
                  onClick={() => setStatusError("")}
                  aria-label="Dismiss error"
                  className="text-[#FF3B5C] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {waitingForPhone && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#00FF87]/35 bg-[#00FF87]/10 px-3 py-1.5 text-xs text-white">
                <span className="flex items-center gap-2 truncate">
                  <Loader2 size={13} className="shrink-0 animate-spin text-[#00FF87]" />
                  <span className="truncate">
                    <strong className="text-[#00FF87]">Listening for Phone Take</strong>. Tap{" "}
                    <strong>Send</strong> on mobile to open straight in Edit.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setWaitingForPhone(false)}
                  className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-[#C0C2B8] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}

        {/* FULL-HEIGHT 12-COLUMN SPLIT COCKPIT FROM TOP EDGE */}
        <section className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-hidden lg:grid-cols-12 sm:gap-3">
          {/* LEFT PANEL (7 cols): TITLE, UNIFIED 3D STYLE BAR & SCRIPT EDITOR */}
          <div
            className={cn(
              "min-h-0 flex-col rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#161A25] via-[#11141E] to-[#0B0D14] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_40px_rgba(0,0,0,0.6)] p-2.5 sm:p-3.5 lg:col-span-7 lg:flex",
              mobilePane === "script" ? "flex flex-1" : "hidden"
            )}
          >
            {/* Row A: Shoot Title + Script Room Link */}
            <div className="flex shrink-0 items-center justify-between gap-2 pb-2.5">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <div className="hidden shrink-0 sm:block">
                  <Pip
                    mood={analyzingRef ? "reading" : waitingForPhone ? "listening" : "happy"}
                    size={28}
                    interactive
                    showDialogue={false}
                  />
                </div>

                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  aria-label="Shoot title"
                  placeholder="Untitled Shoot"
                  className="h-8.5 min-w-0 flex-1 max-w-[340px] rounded-xl border border-white/[0.1] bg-[#090B11] px-3 font-serif text-base md:text-sm text-white placeholder-[#7E828E] shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)] outline-none transition-colors focus:border-[#c8f135]/60"
                />
              </div>

              {onSwitchToTab && (
                <button
                  type="button"
                  onClick={() => onSwitchToTab("script")}
                  title="Open Script Room"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-gradient-to-b from-[#1D212E] to-[#11141D] px-2.5 text-[11px] font-bold text-neutral-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_10px_rgba(0,0,0,0.4)] transition hover:border-[#c8f135]/55 hover:text-[#e6ff70] active:scale-95 cursor-pointer"
                >
                  <Icon3DBook className="size-3.5" />
                  <span className="hidden sm:inline">Script Room</span>
                </button>
              )}
            </div>

            {/* Row B: Recessed 3D Shoot Styles (Single Scrollable Row on Mobile) */}
            <div className="flex shrink-0 items-center border-t border-white/[0.07] pt-2.5 pb-2">
              <div className="flex w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-white/[0.09] bg-[#090B11] p-1 shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)] sm:inline-flex sm:w-auto">
                {DIRECTOR_TEMPLATES.map((tpl) => {
                  const active = tpl.id === templateId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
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
                      aria-pressed={active}
                      title={tpl.hint}
                      className={cn(
                        "inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-center text-[11px] font-bold transition-all active:scale-[0.96] sm:flex-none sm:py-1 cursor-pointer border",
                        active
                          ? "bg-gradient-to-b from-[#2A3318] via-[#1C2310] to-[#12170B] text-[#e6ff70] border-[#c8f135]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_10px_rgba(200,241,53,0.16)]"
                          : "border-transparent text-neutral-400 hover:text-white hover:bg-white/[0.04]"
                      )}
                    >
                      <SketchStyleIcon styleId={tpl.id} className="size-3.5 shrink-0" />
                      <span>{tpl.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row C: Script / Beats Tab + Single-Line 3D Polish Chips */}
            <div className="flex shrink-0 items-center justify-between gap-1.5 border-b border-white/[0.07] pb-2">
              <div className="inline-flex shrink-0 gap-1 rounded-xl border border-white/[0.09] bg-[#090B11] p-0.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.7)]">
                <button
                  type="button"
                  onClick={() => setScriptViewMode("text")}
                  aria-pressed={scriptViewMode === "text"}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer border",
                    scriptViewMode === "text"
                      ? "bg-gradient-to-b from-[#2A3318] to-[#141A0C] text-[#e6ff70] border-[#c8f135]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
                      : "border-transparent text-neutral-400 hover:text-white"
                  )}
                >
                  <Icon3DScript className="size-3.5" />
                  <span>Script</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScriptViewMode("cards")}
                  aria-pressed={scriptViewMode === "cards"}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer border",
                    scriptViewMode === "cards"
                      ? "bg-gradient-to-b from-[#2A3318] to-[#141A0C] text-[#e6ff70] border-[#c8f135]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
                      : "border-transparent text-neutral-400 hover:text-white"
                  )}
                >
                  <Icon3DBeats className="size-3.5" />
                  <span>Beats</span>
                </button>
              </div>

              <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => handleApplyScriptPreset("punchy")}
                  className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.1] bg-gradient-to-b from-[#1C202D] to-[#11141D] px-2 text-[11px] font-semibold text-neutral-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition hover:border-[#c8f135]/50 hover:text-[#e6ff70] active:scale-95 cursor-pointer"
                >
                  <Icon3DFlame className="size-3.5" />
                  <span>Punchier</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyScriptPreset("eyeline")}
                  className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.1] bg-gradient-to-b from-[#1C202D] to-[#11141D] px-2 text-[11px] font-semibold text-neutral-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition hover:border-[#c8f135]/50 hover:text-[#e6ff70] active:scale-95 cursor-pointer"
                >
                  <Icon3DEye className="size-3.5" />
                  <span>Eye Cues</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyScriptPreset("shorten")}
                  className="hidden sm:inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.1] bg-gradient-to-b from-[#1C202D] to-[#11141D] px-2 text-[11px] font-semibold text-neutral-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition hover:border-[#c8f135]/50 hover:text-[#e6ff70] active:scale-95 cursor-pointer"
                >
                  <Icon3DClock className="size-3.5" />
                  <span>Trim 3</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTitle(activeTemplate.demoTitle);
                    setScriptText(activeTemplate.demoScript);
                    setCustomCues({});
                    setSimActiveIndex(0);
                  }}
                  aria-label="Reset sample script"
                  title="Reset Sample"
                  className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.1] bg-gradient-to-b from-[#1C202D] to-[#11141D] px-2 font-mono text-[10px] font-semibold text-neutral-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition hover:border-[#c8f135]/50 hover:text-white active:scale-95 cursor-pointer"
                >
                  <RotateCcw size={10} />
                  <span className="hidden sm:inline">Reset</span>
                </button>
                {scriptViewMode === "cards" && (
                  <button
                    type="button"
                    onClick={handleAddBeat}
                    className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-gradient-to-b from-[#dcff57] to-[#b2db1d] px-2.5 text-[11px] font-bold text-[#090B0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition active:scale-95 cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Add</span>
                  </button>
                )}
              </div>
            </div>

            {/* Script or Beats View (Internal Scroll Only, Zero Outer Height Growth) */}
            {scriptViewMode === "text" ? (
              <div className="flex min-h-0 flex-1 flex-col gap-1.5 pt-2">
                {/* Quick Script Actions Bar: Always visible on mobile & desktop for 1-tap Paste & Clear */}
                <div className="flex shrink-0 items-center justify-between gap-2">
                  <span className="truncate font-mono text-[10px] text-[#7E828E]">
                    {scriptFeedback === "pasted" ? (
                      <span className="font-semibold text-[#00FF87]">Script pasted</span>
                    ) : scriptFeedback === "cleared" ? (
                      <span className="font-semibold text-[#D5FF40]">Cleared · ready to paste</span>
                    ) : scriptFeedback === "manual" ? (
                      <span className="font-semibold text-[#D5FF40]">Tap inside box &amp; paste</span>
                    ) : (
                      `${totalWords} words · ~${totalSec}s`
                    )}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handlePasteScript()}
                      aria-label="Paste script from clipboard"
                      title="Paste copied script"
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#D5FF40]/35 bg-[#D5FF40]/10 px-2.5 text-[11px] font-semibold text-[#D5FF40] transition-colors hover:bg-[#D5FF40] hover:text-[#0A0B0E] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
                    >
                      <ClipboardPaste size={12} />
                      <span>Paste</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearScript}
                      disabled={!scriptText.trim()}
                      aria-label="Clear script"
                      title="Clear script"
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 text-[11px] font-semibold text-[#C0C2B8] transition-colors hover:border-[#FF3B5C]/60 hover:bg-[#FF3B5C]/10 hover:text-[#FF3B5C] active:scale-[0.96] disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
                    >
                      <Trash2 size={12} />
                      <span>Clear</span>
                    </button>
                  </div>
                </div>
                <textarea
                  ref={scriptTextareaRef}
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value)}
                  placeholder="Write or paste your script here. Start a new line for each sentence or camera cue."
                  aria-label="Full spoken script"
                  enterKeyHint="enter"
                  className="min-h-0 w-full flex-1 resize-none rounded-xl border border-[#2A2E3D] bg-[#0A0B0E] p-3.5 text-base leading-relaxed text-white placeholder-[#7E828E] outline-none focus:border-[#D5FF40] md:text-[15px]"
                />
                <p className="shrink-0 font-mono text-[10px] text-[#7E828E]">
                  Write or paste naturally. Every line flows into your teleprompter automatically.
                </p>
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-2 pr-1">
                {beats.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[#2A2E3D] bg-[#0A0B0E] p-6 text-center">
                    <p className="text-sm font-semibold text-white">No Beats Yet</p>
                    <p className="mt-1 max-w-xs text-xs text-[#C0C2B8]">
                      Add a beat or switch to Script to write your lines.
                    </p>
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
                            "rounded-xl border p-2.5 transition-[border-color,background-color] cursor-pointer",
                            isSelected
                              ? "border-[#D5FF40] bg-[#181C26]"
                              : "border-[#2A2E3D] bg-[#0A0B0E] hover:border-[#D5FF40]/50"
                          )}
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                "shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase",
                                isSelected
                                  ? "bg-[#D5FF40] text-[#0A0B0E]"
                                  : "border border-[#2A2E3D] bg-[#14161D] text-[#D5FF40]"
                              )}
                            >
                              {idx + 1} · {b.phase}
                            </span>

                            <div className="flex min-w-[140px] flex-1 items-center gap-1 rounded-lg border border-[#2A2E3D] bg-[#14161D] px-2 py-0.5">
                              <span className="shrink-0 font-mono text-[9.5px] uppercase text-[#7E828E]">
                                Cue
                              </span>
                              <input
                                type="text"
                                value={customCues[idx] ?? (learned?.instruction || b.deliveryCue)}
                                onClick={(e) => e.stopPropagation()}
                                onFocus={() => setSimActiveIndex(idx)}
                                onChange={(e) => handleUpdateBeatCue(idx, e.target.value)}
                                aria-label={`Beat ${idx + 1} delivery cue`}
                                className="min-w-0 flex-1 bg-transparent font-mono text-[11px] text-[#D5FF40] outline-none"
                              />
                            </div>

                            {beats.length > 1 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveBeat(idx);
                                }}
                                aria-label={`Remove beat ${idx + 1}`}
                                title="Remove Beat"
                                className="grid size-6 shrink-0 place-items-center rounded-md text-[#7E828E] transition-colors hover:bg-[#FF3B5C]/15 hover:text-[#FF3B5C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] cursor-pointer"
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
                            className="mt-1.5 w-full resize-none rounded-lg border border-[#2A2E3D]/70 bg-[#14161D]/80 px-2.5 py-1.5 text-xs leading-snug text-white outline-none transition-colors focus:border-[#D5FF40] sm:text-[13px]"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT PANEL (5 cols): 3D PHONE QR / WEB LAUNCH + AI REEL CHOREOGRAPHER SKILL */}
          <div
            className={cn(
              "min-h-0 flex-col gap-2.5 rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#161A25] via-[#11141E] to-[#0B0D14] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_40px_rgba(0,0,0,0.6)] p-2.5 sm:p-3.5 lg:col-span-5 lg:flex",
              mobilePane === "preview" ? "flex flex-1" : "hidden"
            )}
          >
            {/* Shoot Anywhere Dock: Scannable QR + Shareable Phone Link + Open on Phone / Web */}
            <div className="flex shrink-0 flex-col gap-2.5 rounded-2xl border border-white/[0.09] bg-[#090B11] p-3 shadow-[inset_0_2px_8px_rgba(0,0,0,0.65)]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenQrModal}
                  disabled={!beats.length}
                  aria-label="Enlarge phone teleprompter QR code"
                  title="Tap to enlarge QR for phone"
                  className="shrink-0 rounded-xl bg-white p-1.5 shadow-[0_8px_20px_rgba(0,0,0,0.55)] ring-1 ring-white/20 transition-transform hover:scale-[1.04] active:scale-95 disabled:opacity-40 cursor-pointer"
                >
                  <img
                    src={qrSvgDataUri}
                    alt="Scan to open teleprompter on phone"
                    className="size-18 sm:size-20 rounded-sm"
                  />
                </button>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate text-xs font-bold text-white">Shoot Anywhere</span>
                      {waitingForPhone && (
                        <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-semibold text-emerald-400">
                          <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
                          Listening
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenQrModal}
                      disabled={!beats.length}
                      className="text-[10px] font-mono font-semibold text-[#c8f135] hover:underline disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      Enlarge QR
                    </button>
                  </div>

                  <p className="text-[10.5px] text-neutral-400 leading-snug">
                    Scan QR with phone camera, share the link, or record right here.
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleLaunchTeleprompter}
                      disabled={launching || !beats.length}
                      className="inline-flex h-7.5 items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#dcff57] to-[#b2db1d] px-2.5 text-[10.5px] font-extrabold text-[#090B0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_12px_rgba(200,241,53,0.25)] transition hover:brightness-105 enabled:active:scale-[0.96] disabled:opacity-40 cursor-pointer"
                    >
                      {launching ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Icon3DCamera className="size-3.5" />
                      )}
                      <span>Open Camera</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyPhoneLink}
                      disabled={!beats.length}
                      title="Copy Phone Link"
                      className="inline-flex h-7.5 items-center gap-1 rounded-lg border border-white/[0.12] bg-gradient-to-b from-[#1D212E] to-[#11141D] px-2 font-mono text-[10px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition hover:border-[#c8f135]/55 hover:text-[#e6ff70] active:scale-95 disabled:opacity-40 cursor-pointer"
                    >
                      {copiedPhoneLink ? (
                        <Check size={11} className="text-emerald-400" />
                      ) : (
                        <Copy size={11} />
                      )}
                      <span>{copiedPhoneLink ? "Copied" : "Copy"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSharePhoneLink}
                      disabled={!beats.length}
                      title="Share Phone Link"
                      className="inline-flex h-7.5 items-center gap-1 rounded-lg border border-white/[0.12] bg-gradient-to-b from-[#1D212E] to-[#11141D] px-2 font-mono text-[10px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition hover:border-[#c8f135]/55 hover:text-[#e6ff70] active:scale-95 disabled:opacity-40 cursor-pointer"
                    >
                      <Smartphone size={11} />
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Visible Shareable Phone URL (tap-to-copy, never opens mobile keyboard) */}
              <button
                type="button"
                onClick={handleCopyPhoneLink}
                aria-label="Copy shareable phone teleprompter link"
                className="flex w-full items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#121520] px-2.5 py-1.5 text-left transition-colors hover:border-[#c8f135]/50 cursor-pointer"
              >
                <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-[#c8f135] shrink-0">
                  Phone Link
                </span>
                <span className="min-w-0 flex-1 font-mono text-[10px] text-neutral-400 truncate">
                  {qrUrl}
                </span>
                <span className="text-[9.5px] font-semibold text-[#c8f135] shrink-0">
                  {copiedPhoneLink ? "Copied" : "Copy"}
                </span>
              </button>
            </div>

            {/* AI Reel Choreographer & Guiding Skill Panel */}
            <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain rounded-2xl border border-white/[0.09] bg-[#090B11] p-3 shadow-[inset_0_2px_8px_rgba(0,0,0,0.65)]">
              <div className="flex shrink-0 items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Icon3DSparkles className="size-4" />
                  <span className="text-xs font-bold text-white">
                    {styleBlueprint ? "Cloned Reel Guiding Skill" : "AI Reel Choreographer"}
                  </span>
                </div>
                <span
                  className={cn(
                    "rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold",
                    styleBlueprint
                      ? "border-[#00FF87]/40 bg-[#00FF87]/10 text-[#00FF87]"
                      : "border-[#D5FF40]/35 bg-[#D5FF40]/10 text-[#D5FF40]"
                  )}
                >
                  {styleBlueprint
                    ? `Reel Cloned · ${learnedCues.length || beats.length} beats`
                    : `${activeTemplate.label} Skill`}
                </span>
              </div>

              {/* Single Clone Reel Bar: Paste Instagram/TikTok Link OR Upload MP4 (Mobile-Stacked cleanly) */}
              <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row sm:items-center">
                <div className="relative min-w-0 flex-1">
                  <Link2
                    size={12}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7E828E]"
                  />
                  <input
                    ref={cloneUrlInputRef}
                    type="url"
                    value={referenceUrl}
                    onChange={(e) => setReferenceUrl(e.target.value)}
                    placeholder="Paste Instagram / TikTok reel link or .mp4"
                    aria-label="Instagram or TikTok reel link"
                    className="h-8 w-full rounded-lg border border-[#2A2E3D] bg-[#14161D] pl-7 pr-2.5 text-[11px] text-white placeholder-[#7E828E] outline-none focus:border-[#D5FF40]"
                  />
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <label
                    title="Upload MP4/MOV if link is private"
                    className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-dashed border-[#2A2E3D] bg-[#14161D] px-2.5 text-[11px] font-medium text-[#C0C2B8] transition-colors hover:border-[#D5FF40] hover:text-white sm:flex-none"
                  >
                    <Icon3DUpload className="size-3.5" />
                    <span className="max-w-[90px] truncate">
                      {referenceFile ? referenceFile.name : "Upload"}
                    </span>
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
                    className="inline-flex h-8 flex-1 shrink-0 items-center justify-center gap-1 rounded-lg bg-[#D5FF40] px-2.5 text-[11px] font-bold text-[#0A0B0E] transition-[background-color,transform] hover:bg-[#C0EC2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] enabled:active:scale-[0.96] disabled:opacity-40 sm:flex-none cursor-pointer"
                  >
                    {analyzingRef ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Icon3DSparkles className="size-3.5" />
                    )}
                    <span>{analyzingRef ? "Analyzing" : "Clone Skill"}</span>
                  </button>
                </div>
              </div>

              {/* Live 2D Cartoon Character Stage showing framing, eye-line & active beat */}
              <PrompterCartoonStage
                templateId={templateId}
                activeLine={activeBeat?.spokenLine}
                activeCue={customCues[simActiveIndex] ?? activeLearnedCue?.instruction ?? activeBeat?.deliveryCue}
                waitingForPhone={waitingForPhone}
                analyzingRef={analyzingRef}
              />

              {/* Extracted or Default Guiding Skill Matrix with 3D Beveled Cards */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.1] bg-gradient-to-b from-[#1A1E2B] to-[#11141E] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_6px_14px_rgba(0,0,0,0.4)] p-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9px] font-bold uppercase text-[#c8f135]">
                      Camera &amp; Angle
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-white">
                      {styleBlueprint?.camera?.shotSize ||
                        (templateId === "travel_vlog"
                          ? "Wide POV / Dynamic"
                          : templateId === "transition_reel"
                            ? "Medium Tight (Chest Up)"
                            : "Medium Close-Up (Eye Level)")}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-snug text-neutral-400">
                      {styleBlueprint?.camera?.angle
                        ? `${styleBlueprint.camera.angle} · ${styleBlueprint.camera.distanceHint || "4-6 ft"}`
                        : templateId === "travel_vlog"
                          ? "Keep horizon level · wide 0.5x/1x"
                          : "Lens at eye height · 1x/2x portrait"}
                    </p>
                  </div>
                  <SketchCameraAngle className="h-11 w-14 shrink-0" />
                </div>

                <div className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.1] bg-gradient-to-b from-[#1A1E2B] to-[#11141E] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_6px_14px_rgba(0,0,0,0.4)] p-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9px] font-bold uppercase text-emerald-400">
                      Lighting &amp; Depth
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-white">
                      {styleBlueprint?.lighting?.keyDirection || "45° Soft Key Light"}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-snug text-neutral-400">
                      {styleBlueprint?.lighting?.backgroundDepth ||
                        "Face window/key light · 3+ ft off wall"}
                    </p>
                  </div>
                  <SketchLightingDepth className="h-11 w-14 shrink-0" />
                </div>

                <div className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.1] bg-gradient-to-b from-[#1A1E2B] to-[#11141E] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_6px_14px_rgba(0,0,0,0.4)] p-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9px] font-bold uppercase text-[#c8f135]">
                      0-2s Hook Action
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-white">
                      {styleBlueprint?.hookAction?.type ||
                        (templateId === "transition_reel"
                          ? "Snap-In + Pattern Interrupt"
                          : templateId === "travel_vlog"
                            ? "Motion Reveal + Walk-In"
                            : "Lean-In + Eye Lock")}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-snug text-neutral-400">
                      {styleBlueprint?.hookAction?.executionCue ||
                        "Start mid-motion on beat 1 with expressive hands"}
                    </p>
                  </div>
                  <SketchHookMotion className="h-11 w-14 shrink-0" />
                </div>

                <div className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.1] bg-gradient-to-b from-[#1A1E2B] to-[#11141E] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_6px_14px_rgba(0,0,0,0.4)] p-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9px] font-bold uppercase text-emerald-400">
                      Blocking &amp; Energy
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-white">
                      {styleBlueprint?.blocking?.primaryZone || "Upper-Third Eye Line"}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-snug text-neutral-400">
                      {styleBlueprint?.gestureProfile?.dominantGestures?.length
                        ? styleBlueprint.gestureProfile.dominantGestures.slice(0, 2).join(" · ")
                        : "Keep hands in chest box · 10% headroom"}
                    </p>
                  </div>
                  <SketchBlockingFrame className="h-11 w-14 shrink-0" />
                </div>
              </div>

              {/* Phase 1 Live Director Coaching & Hands-Free Voice Commands */}
              <div className="rounded-xl border border-white/[0.1] bg-gradient-to-b from-[#1A1E2B] to-[#11141E] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_6px_14px_rgba(0,0,0,0.4)] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] font-bold uppercase text-neutral-300">
                    Live AI Teleprompter
                  </span>
                  <span className="font-mono text-[9px] text-emerald-400">
                    Hands-Free Voice Ready
                  </span>
                </div>

                {styleBlueprint?.phase1SetupSteps?.length ? (
                  <ul className="mt-1 space-y-0.5 text-[10.5px] leading-snug text-[#C0C2B8]">
                    {styleBlueprint.phase1SetupSteps.slice(0, 3).map((step: string, i: number) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="font-mono text-[9.5px] font-bold text-[#D5FF40]">
                          0{i + 1}
                        </span>
                        <span className="line-clamp-1">{step}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[10.5px] leading-snug text-[#C0C2B8]">
                    Checks lighting, angle, headroom, and hook pose live. Tap Skip anytime to jump straight to the teleprompter.
                  </p>
                )}

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-[#2A2E3D] pt-1.5 font-mono text-[9.5px]">
                  <span className="rounded bg-[#0A0B0E] px-1.5 py-0.5 text-[#D5FF40]">
                    Say &quot;Okay shoot&quot; → 3-2-1 Record
                  </span>
                  <span className="rounded bg-[#0A0B0E] px-1.5 py-0.5 text-[#00FF87]">
                    Say &quot;Skip framing&quot; → Teleprompter
                  </span>
                </div>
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
          className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/85 p-4 backdrop-blur-xl"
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
            <p className="mt-1 text-xs text-[#C0C2B8] text-pretty">
              Scan with your phone camera to launch the synced 9:16 teleprompter.
            </p>

            <div className="mt-3 inline-block rounded-2xl border border-[#2A2E3D] bg-white p-4 shadow-lg outline outline-1 outline-white/10">
              <img
                src={qrSvgDataUri}
                alt="Scan QR to record on phone"
                className="mx-auto size-64"
              />
            </div>

            <div className="mt-3 rounded-xl border border-[#00FF87]/35 bg-[#0A0B0E] p-2.5 text-xs">
              <div className="flex items-center justify-center gap-2 font-mono text-[11px] font-semibold text-[#00FF87]">
                <span className="size-2 animate-ping rounded-full bg-[#00FF87]" />
                <span>Waiting for Phone Take</span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#C0C2B8]">
                Tap <strong>Send</strong> after recording to open straight in Edit.
              </p>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <div
                aria-label="Mobile teleprompter URL"
                className="min-w-0 flex-1 rounded-xl border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-2 font-mono text-[11px] text-[#C0C2B8] truncate select-all"
              >
                {qrUrl}
              </div>
              <button
                type="button"
                onClick={handleCopyPhoneLink}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#D5FF40] px-3 py-2 text-xs font-bold text-[#0A0B0E] transition-[background-color,transform] hover:bg-[#C0EC2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] enabled:active:scale-[0.96] cursor-pointer"
              >
                {copiedPhoneLink ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedPhoneLink ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
