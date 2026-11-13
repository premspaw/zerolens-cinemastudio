import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  Clapperboard,
  Copy,
  Film,
  Link2,
  Loader2,
  Play,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { formatBeatForTeleprompter } from "../mobile-director/teleprompterFormatter";

export type DirectorTemplateId =
  | "talking_head"
  | "reference_clone"
  | "transition_reel"
  | "travel_vlog";

type DirectorTemplate = {
  id: DirectorTemplateId;
  label: string;
  badge: string;
  description: string;
  defaultCue: string;
  demoTitle: string;
  demoScript: string;
};

const DIRECTOR_TEMPLATES: DirectorTemplate[] = [
  {
    id: "talking_head",
    label: "Talking Head",
    badge: "Teleprompter",
    description: "Voice-synced breath lines with live camera & eye-line cues.",
    defaultCue: "Eye lock on lens, natural conversational cadence",
    demoTitle: "ZeroLens Talking-Head Hook",
    demoScript:
      "You record yourself talking. One take, pauses, mistakes, everything.\nOur AI listens to every word and trims the dead air, frame-perfect.\nDrop it into ZeroLens and ship your reel in seconds.",
  },
  {
    id: "reference_clone",
    label: "Reference Clone",
    badge: "IG / Video AI",
    description: "Learn framing, energy & movement from any Instagram Reel or video.",
    defaultCue: "Match reference energy, framing, and hook motion",
    demoTitle: "Reference Style Remake",
    demoScript:
      "Stop scrolling for one second—watch how this exact setup changes your retention.\nKeep your camera at eye level with soft front lighting.\nDeliver the turn with a sharp lean-in right before the final line.",
  },
  {
    id: "transition_reel",
    label: "Transition Reel",
    badge: "Action & Cuts",
    description: "Whip-pans, lens-cover snaps, and beat-locked physical transitions.",
    defaultCue: "Snap motion at the end of the line for clean match cut",
    demoTitle: "Snap Transition Shoot",
    demoScript:
      "Start with your palm covering the lens, then pull back cleanly on the hook.\nHold steady for two beats, then whip-pan right toward the new scene.\nLand centered with a crisp final line.",
  },
  {
    id: "travel_vlog",
    label: "Travel / Vlog",
    badge: "POV & Scene",
    description: "Scene-by-scene movement, walk-in framing, and voiceover beats.",
    defaultCue: "Walk slowly into frame, wide background visible",
    demoTitle: "Travel Story Beat Sheet",
    demoScript:
      "This is the one spot nobody tells you about until you arrive at sunrise.\nPan slowly across the street while keeping the subject in the left third.\nWrap with a direct to-camera recommendation before the cut.",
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
    takeSeconds?: number
  ) => void;
}

function splitScriptToBeats(rawScript: string, defaultCue: string): SessionBeat[] {
  const cleaned = String(rawScript || "").trim();
  if (!cleaned) return [];

  const blocks = cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const rawLines =
    blocks.length > 1
      ? blocks
      : cleaned
          .split(/(?<=[.!?])\s+/)
          .map((s) => s.trim())
          .filter(Boolean);

  const phases = ["Hook", "Setup", "Turn", "Proof", "Payoff"];

  return rawLines.map((spokenLine, idx) => {
    const wordCount = spokenLine.split(/\s+/).filter(Boolean).length;
    return {
      phase: phases[idx] || `Beat ${idx + 1}`,
      spokenLine,
      deliveryCue: defaultCue,
      durationSec: Math.max(3, Math.round(wordCount / 2.3)),
    };
  });
}

export default function DirectorView({
  initialScript,
  onCompleteRecordingToStudio,
}: DirectorViewProps) {
  const [templateId, setTemplateId] = useState<DirectorTemplateId>("talking_head");
  const activeTemplate =
    DIRECTOR_TEMPLATES.find((t) => t.id === templateId) || DIRECTOR_TEMPLATES[0];

  const [title, setTitle] = useState(activeTemplate.demoTitle);
  const [scriptText, setScriptText] = useState(() =>
    initialScript?.trim() ? initialScript.trim() : activeTemplate.demoScript
  );

  const [sessionId, setSessionId] = useState(
    () => `dir-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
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
  const handledTakeRef = useRef(false);

  const beats = useMemo(
    () => splitScriptToBeats(scriptText, activeTemplate.defaultCue),
    [scriptText, activeTemplate.defaultCue]
  );

  const totalSec = useMemo(
    () => beats.reduce((acc, b) => acc + b.durationSec, 0),
    [beats]
  );

  async function ensureSessionSaved(sid = sessionId): Promise<SessionBeat[]> {
    const built = splitScriptToBeats(scriptText, activeTemplate.defaultCue);
    if (!built.length) {
      throw new Error("Enter at least one line in your script before launching.");
    }
    const res = await fetch("/api/script-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
    return built;
  }

  async function handleAnalyzeReference() {
    setStatusError("");
    if (!referenceFile && !referenceUrl.trim()) {
      setStatusError("Paste an Instagram Reel / video link or upload a reference video first.");
      return;
    }
    setAnalyzingRef(true);
    try {
      await ensureSessionSaved(sessionId);
      const endpoint = `/api/mobile-director/reference?session=${encodeURIComponent(sessionId)}`;
      let res: Response;
      if (referenceFile) {
        const form = new FormData();
        form.append("video", referenceFile);
        res = await fetch(endpoint, { method: "POST", body: form });
      } else {
        res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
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
      setStatusError(err instanceof Error ? err.message : "Reference analysis failed.");
    } finally {
      setAnalyzingRef(false);
    }
  }

  async function handleLaunchTeleprompter() {
    setStatusError("");
    setLaunching(true);
    try {
      await ensureSessionSaved(sessionId);
      window.location.assign(`/mobile-record?session=${encodeURIComponent(sessionId)}`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Could not open teleprompter.");
      setLaunching(false);
    }
  }

  async function handleCopyPhoneLink() {
    setStatusError("");
    try {
      await ensureSessionSaved(sessionId);
      const url = `${window.location.origin}/mobile-record?session=${encodeURIComponent(sessionId)}`;
      await navigator.clipboard.writeText(url);
      setCopiedPhoneLink(true);
      setWaitingForPhone(true);
      setTimeout(() => setCopiedPhoneLink(false), 2500);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Could not copy phone link.");
    }
  }

  useEffect(() => {
    if (!waitingForPhone || !sessionId || handledTakeRef.current) return;
    const timer = setInterval(async () => {
      if (handledTakeRef.current) return;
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
          onCompleteRecordingToStudio?.(
            file,
            scriptText,
            title || activeTemplate.demoTitle,
            sess.takeSeconds || 28
          );
        }
      } catch {}
    }, 1500);
    return () => clearInterval(timer);
  }, [
    waitingForPhone,
    sessionId,
    scriptText,
    title,
    activeTemplate.demoTitle,
    onCompleteRecordingToStudio,
  ]);

  return (
    <div className="oks-dotted-stage relative h-dvh min-h-[620px] w-full overflow-y-auto lg:overflow-hidden bg-[#0A0B0E] text-white">
      <div className="mx-auto flex h-full max-w-[1560px] flex-col gap-2.5 px-3 pt-9 pb-3 sm:px-4">
        {/* Top Control Strip: Single-Row Shoot Templates + Launch Controls */}
        <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#11141C]/90 px-3 py-2 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D5FF40]">
              <Clapperboard size={13} />
              <span>Director</span>
            </span>
            {DIRECTOR_TEMPLATES.map((tpl) => {
              const active = tpl.id === templateId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setTemplateId(tpl.id);
                    if (!initialScript?.trim()) {
                      setTitle(tpl.demoTitle);
                      setScriptText(tpl.demoScript);
                    }
                    setSessionId(
                      `dir-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
                    );
                  }}
                  title={tpl.badge}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? "bg-[#D5FF40] font-bold text-[#0A0B0E] shadow-sm shadow-[#D5FF40]/20"
                      : "bg-white/[0.04] text-zinc-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span>{tpl.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyPhoneLink}
              disabled={!beats.length}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 font-mono text-[11px] font-semibold text-zinc-200 transition hover:border-[#D5FF40]/50 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              {copiedPhoneLink ? (
                <Check size={13} className="text-[#D5FF40]" />
              ) : (
                <Copy size={13} />
              )}
              <span>{copiedPhoneLink ? "Copied Link" : "Phone Link"}</span>
            </button>

            <button
              type="button"
              onClick={handleLaunchTeleprompter}
              disabled={launching || !beats.length}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D5FF40] px-4 py-1.5 font-mono text-[11px] font-black uppercase tracking-wide text-[#0A0B0E] shadow-md shadow-[#D5FF40]/20 transition hover:bg-[#C3ED2C] active:scale-95 disabled:opacity-40 cursor-pointer"
            >
              {launching ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Camera size={13} />
              )}
              <span>Open Teleprompter</span>
            </button>
          </div>
        </div>

        {(statusError || waitingForPhone) && (
          <div className="flex flex-col gap-1.5">
            {statusError && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200"
              >
                {statusError}
              </div>
            )}
            {waitingForPhone && (
              <div className="flex items-center justify-between rounded-xl border border-[#D5FF40]/35 bg-[#D5FF40]/10 px-3 py-2 text-xs text-[#E8FF8E]">
                <span className="flex items-center gap-2 font-medium">
                  <Loader2 size={13} className="animate-spin text-[#D5FF40]" />
                  Waiting for your phone take… Press Send on mobile and it opens right in Edit.
                </span>
                <button
                  type="button"
                  onClick={() => setWaitingForPhone(false)}
                  className="font-mono text-[10px] uppercase text-zinc-300 hover:text-white cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}

        {/* 3-Column Studio Cockpit: [1. Reference Learner] [2. Script Writer] [3. Teleprompter Monitor] */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Column 1 (3 cols): Reference Video / IG Link Learner */}
          <aside className="flex min-h-0 flex-col gap-3 rounded-2xl border border-white/10 bg-[#11141C]/90 p-3.5 lg:col-span-3 lg:overflow-y-auto">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  1 · Reference Style
                </span>
                <Sparkles size={13} className="text-[#D5FF40]" />
              </div>
              <p className="text-xs leading-relaxed text-zinc-400">
                {activeTemplate.description}
              </p>
            </div>

            <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
              <div>
                <label className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  <Link2 size={11} />
                  <span>Instagram / Video Link</span>
                </label>
                <input
                  type="url"
                  value={referenceUrl}
                  onChange={(e) => setReferenceUrl(e.target.value)}
                  placeholder="https://www.instagram.com/reel/..."
                  className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#D5FF40]/60 focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-white/20 bg-black/35 px-3 py-2.5 text-xs text-zinc-300 transition hover:border-[#D5FF40]/60">
                <span className="flex items-center gap-2 truncate">
                  <Upload size={13} className="shrink-0 text-[#D5FF40]" />
                  <span className="truncate">
                    {referenceFile ? referenceFile.name : "Upload reference clip (MP4/MOV)"}
                  </span>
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#D5FF40]/40 bg-[#D5FF40]/15 py-2 font-mono text-[11px] font-bold uppercase text-[#D5FF40] transition hover:bg-[#D5FF40]/25 disabled:opacity-40 cursor-pointer"
              >
                {analyzingRef ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Learning Style…</span>
                  </>
                ) : (
                  <>
                    <Film size={13} />
                    <span>Analyze &amp; Learn Style</span>
                  </>
                )}
              </button>
            </div>

            {styleBlueprint && (
              <div className="flex flex-col gap-2 rounded-xl border border-[#D5FF40]/30 bg-[#121710] p-3">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D5FF40]">
                  <Play size={10} />
                  <span>Learned Blueprint</span>
                </div>
                {styleBlueprint.summary && (
                  <p className="text-[11px] leading-snug text-zinc-200">
                    {styleBlueprint.summary}
                  </p>
                )}
                <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                  {styleBlueprint.camera && (
                    <div className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5">
                      <span className="block font-mono text-[9px] uppercase text-zinc-400">
                        Camera
                      </span>
                      <span className="text-white">
                        {styleBlueprint.camera.shotSize} · {styleBlueprint.camera.movement}
                      </span>
                    </div>
                  )}
                  {styleBlueprint.lighting && (
                    <div className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5">
                      <span className="block font-mono text-[9px] uppercase text-zinc-400">
                        Lighting
                      </span>
                      <span className="text-white">
                        {styleBlueprint.lighting.keyDirection}
                      </span>
                    </div>
                  )}
                </div>
                {Array.isArray(styleBlueprint.phase1SetupSteps) &&
                  styleBlueprint.phase1SetupSteps.length > 0 && (
                    <ul className="mt-1 flex flex-col gap-1 text-[11px] text-zinc-300">
                      {styleBlueprint.phase1SetupSteps.map((step: string, i: number) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-[#D5FF40]">•</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            )}
          </aside>

          {/* Column 2 (5 cols): Main Script Writing Stage */}
          <section className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-[#11141C]/90 p-4 lg:col-span-5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  2 · Write Script
                </span>
                <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                  {beats.length} {beats.length === 1 ? "beat" : "beats"} · ~{totalSec}s
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setTitle(activeTemplate.demoTitle);
                  setScriptText(activeTemplate.demoScript);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-zinc-300 transition hover:text-white cursor-pointer"
              >
                <Wand2 size={11} />
                <span>Load Demo</span>
              </button>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Shoot title (e.g. Morning Hook Take)"
              className="mb-2.5 w-full rounded-xl border border-white/10 bg-black/45 px-3 py-2 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-[#D5FF40]/60 focus:outline-none"
            />

            <textarea
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder="Paste or type your spoken script here. Put each beat on a new line, or write natural sentences..."
              className="min-h-[220px] w-full flex-1 resize-none rounded-xl border border-white/10 bg-black/55 p-3.5 text-sm leading-relaxed text-white placeholder:text-zinc-500 focus:border-[#D5FF40]/60 focus:outline-none"
            />
          </section>

          {/* Column 3 (4 cols): Teleprompter Live Prompt Monitor */}
          <aside className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-[#0D1017] p-3.5 lg:col-span-4">
            <div className="mb-2.5 flex items-center justify-between gap-2 whitespace-nowrap">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D5FF40]">
                3 · Cue Sheet Preview
              </span>
              <span className="font-mono text-[10px] text-zinc-400">
                Auto-advances on voice
              </span>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              {beats.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-zinc-500">
                  Type or paste your script in Step 2 to generate breathable teleprompter lines &amp; delivery cues.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {beats.map((b, bIdx) => {
                    const cue = learnedCues[bIdx];
                    const phrases = formatBeatForTeleprompter({
                      spokenLine: b.spokenLine,
                      beatIndex: bIdx,
                      deliveryCue: cue?.instruction || b.deliveryCue,
                      activeInstruction: cue?.instruction,
                      activeDelivery: cue?.delivery,
                      activeFraming: cue?.framing,
                      teleprompterPhrases: cue?.teleprompterPhrases,
                    });

                    return (
                      <div
                        key={bIdx}
                        className="rounded-xl border border-white/10 bg-black/55 p-3"
                      >
                        <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-zinc-400">
                          <span className="font-bold uppercase text-[#D5FF40]">
                            Beat {bIdx + 1} · {b.phase}
                          </span>
                          <span>~{b.durationSec}s</span>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          {phrases.map((phrase, pIdx) => (
                            <div key={pIdx}>
                              <p className="font-['Space_Grotesk',sans-serif] text-[15px] font-bold leading-snug text-white">
                                {phrase.words.map((w) => w.word).join(" ")}
                              </p>
                              {phrase.bracketCue && (
                                <p className="font-mono text-[10px] text-[#D5FF40]/85">
                                  [{phrase.bracketCue}]
                                </p>
                              )}
                            </div>
                          ))}
                        </div>

                        {cue && (
                          <div className="mt-2 rounded-lg border border-cyan-400/25 bg-cyan-950/35 px-2.5 py-1.5 text-[11px] text-cyan-100">
                            <span className="font-mono text-[9.5px] uppercase text-cyan-300">
                              Action:{" "}
                            </span>
                            {cue.instruction} ({cue.framing})
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-3 border-t border-white/10 pt-2.5">
              <button
                type="button"
                onClick={handleLaunchTeleprompter}
                disabled={launching || !beats.length}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D5FF40] py-2.5 font-mono text-xs font-black uppercase tracking-wide text-[#0A0B0E] shadow-lg shadow-[#D5FF40]/15 transition hover:bg-[#C3ED2C] active:scale-98 disabled:opacity-40 cursor-pointer"
              >
                {launching ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Camera size={14} />
                )}
                <span>Open Teleprompter &amp; Record</span>
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
