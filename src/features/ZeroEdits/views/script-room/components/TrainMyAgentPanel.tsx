"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BookOpenText, Brain, Check, FileText, Loader2, Sparkles, Trash2, Upload, X } from "lucide-react";
import { useZeeBrain } from "@zeroedits/lib/zee-brain";
import { useAppStore } from "@/store";
import { extractTrainFileText } from "./trainFileText";

type VoiceProfile = {
  examplesCount: number; docsCount: number; lessonsCount: number; totalWords: number;
  avgSentenceWords: number; cadence: string; signatureHookStyle: string;
  hookPatterns?: { pattern: string; count: number }[];
  hookExamples?: string[]; ctaExamples?: string[]; signaturePhrases: string[]; voiceRules: string[];
};
type TrainingState = {
  examples: { id: string; title: string; script: string; createdAt: string }[];
  docs: { id: string; name: string; chars?: number }[];
  lessons: unknown[]; profile: VoiceProfile | null;
  activeTemplate?: "creator-voice" | "film-writer";
  activeSkills?: string[];
};

export default function TrainMyAgentPanel({
  isOpen,
  onClose,
  activeTemplate = "creator-voice",
  onSelectTemplate,
}: {
  isOpen: boolean;
  onClose: () => void;
  activeTemplate?: "creator-voice" | "film-writer";
  onSelectTemplate?: (t: "creator-voice" | "film-writer") => void;
}) {
  const { updateBrain } = useZeeBrain();
  const userId = (useAppStore((state: any) => state.userProfile?.id) as string | undefined) || "anon";
  const [data, setData] = useState<TrainingState | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [script, setScript] = useState("");
  const [docText, setDocText] = useState("");
  const [tab, setTab] = useState<"scripts" | "docs" | "profile">("scripts");
  const fileRef = useRef<HTMLInputElement>(null);
  const docFileRef = useRef<HTMLInputElement>(null);

  // Sync the learned profile into the creator brain so every page uses it.
  const syncProfile = useCallback((p: VoiceProfile | null) => {
    if (!p) return;
    updateBrain((prev) => ({
      ...prev,
      virtualYou: {
        ...prev.virtualYou,
        voiceCadence: p.cadence,
        signatureHookStyle: p.signatureHookStyle,
        signaturePhrases: p.signaturePhrases,
        twinSyncScore: Math.min(99, Math.max(prev.virtualYou.twinSyncScore, 30 + p.examplesCount * 4)),
      },
    }));
  }, [updateBrain]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/script-training?userId=${encodeURIComponent(userId)}`, {
        headers: { "x-user-id": userId },
      });
      const j = await r.json();
      if (j.success) {
        setData(j);
        // After a browser refresh the server-side training survives, so
        // re-sync the stored voice profile into Zee Brain from it.
        if (j.profile) syncProfile(j.profile);
      }
    } catch { /* offline */ } finally { setLoading(false); }
  }, [syncProfile, userId]);

  useEffect(() => { if (isOpen) void refresh(); }, [isOpen, refresh]);

  const post = async (url: string, body: unknown, busyKey: string) => {
    setBusy(busyKey); setError("");
    try {
      const sep = url.includes("?") ? "&" : "?";
      const r = await fetch(`${url}${sep}userId=${encodeURIComponent(userId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-id": userId },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.error || "Something went wrong");
      if (j.profile) syncProfile(j.profile);
      await refresh();
      return j;
    } catch (e: any) { setError(e?.message || "Failed"); return null; } finally { setBusy(""); }
  };

  const addScript = async () => {
    const j = await post("/api/script-training/examples", { title, script }, "script");
    if (j) { setTitle(""); setScript(""); }
  };

  const readFile = async (file: File, kind: "script" | "doc") => {
    setBusy(kind === "doc" ? "docfile" : "scriptfile"); setError("");
    try {
      // Reads .txt/.md directly, extracts text from PDF (in-browser) and Word .docx.
      const content = await extractTrainFileText(file);
      if (!content) throw new Error("That file looks empty.");
      if (kind === "doc") await post("/api/script-training/docs", { name: file.name, content }, "docfile");
      else await post("/api/script-training/examples", { title: file.name.replace(/\.[^.]+$/, ""), script: content }, "scriptfile");
    } catch (e: any) {
      setError(e?.message || `Could not read ${file.name}`);
    } finally { setBusy(""); }
  };

  const remove = async (kind: string, id: string) => {
    await fetch(`/api/script-training/${kind}/${id}?userId=${encodeURIComponent(userId)}`, {
      method: "DELETE",
      headers: { "x-user-id": userId },
    }).catch(() => {});
    void refresh();
  };

  if (!isOpen) return null;
  const p = data?.profile;
  const syncScore = !p ? 0 : Math.min(99, 25 + p.examplesCount * 5 + p.docsCount * 4 + p.lessonsCount * 2);

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" role="dialog" aria-label="Train my script agent">
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[24px] border border-[#2A2E3D] bg-[#0F1117] text-white shadow-2xl sm:rounded-[24px]">
        <div className="flex items-start justify-between gap-3 border-b border-[#242836] px-5 py-4">
          <div>
            <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-[#D5FF40]"><Brain size={14} /> Train My Agent</p>
            <h2 className="mt-1 text-xl font-bold">Teach Z to write like you</h2>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-zinc-400">Upload your own best scripts and your script-writing knowledge docs. Every script Z writes will learn your hook style, sentence rhythm and phrases from these.</p>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#2A2E3D] text-zinc-300 hover:text-white" aria-label="Close"><X size={16} /></button>
        </div>

        <div className="grid grid-cols-4 gap-2 px-5 pt-4">
          {[[`${data?.examples.length || 0}`, "Your scripts"], [`${data?.docs.length || 0}`, "Knowledge docs"], [`${data?.lessons.length || 0}`, "Edit lessons"], [`${syncScore}%`, "Voice sync"]].map(([v, l]) => (
            <div key={l} className="rounded-2xl border border-[#242836] bg-[#14161D] px-3 py-2.5 text-center">
              <p className="text-lg font-black text-[#D5FF40]">{loading ? "…" : v}</p><p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">{l}</p>
            </div>
          ))}
        </div>

        <div className="mx-5 mt-4 flex gap-1 rounded-full border border-[#242836] bg-[#14161D] p-1">
          {([["scripts", "1 · Your scripts"], ["docs", "2 · Knowledge docs"], ["profile", "3 · Your voice profile"]] as const).map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)} className={`flex-1 rounded-full px-3 py-2 text-xs font-bold transition ${tab === key ? "bg-[#D5FF40] text-black" : "text-zinc-400 hover:text-white"}`}>{label}</button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {error && <p className="mb-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

          {tab === "scripts" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#242836] bg-[#14161D] p-4">
                <label className="text-xs font-bold uppercase tracking-wide text-zinc-300">Script title</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Why creators fail — my best reel" className="mt-1.5 w-full rounded-xl border border-[#2A2E3D] bg-[#0A0B0E] px-3 py-2.5 text-sm outline-none placeholder:text-zinc-600 focus:border-[#D5FF40]/60" />
                <label className="mt-3 block text-xs font-bold uppercase tracking-wide text-zinc-300">Paste your script</label>
                <textarea value={script} onChange={(e) => setScript(e.target.value)} rows={7} placeholder={"Paste one full script you wrote or approved.\nTip: paste many scripts at once separated by a line with ---"} className="mt-1.5 w-full resize-y rounded-xl border border-[#2A2E3D] bg-[#0A0B0E] px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-zinc-600 focus:border-[#D5FF40]/60" />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => void addScript()} disabled={busy === "script" || script.trim().length < 20} className="inline-flex items-center gap-2 rounded-full bg-[#D5FF40] px-4 py-2 text-xs font-black text-black transition hover:bg-[#c3ef35] disabled:opacity-40">{busy === "script" ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} Teach Z this script</button>
                  <button onClick={() => fileRef.current?.click()} disabled={busy === "scriptfile"} className="inline-flex items-center gap-2 rounded-full border border-[#2A2E3D] px-4 py-2 text-xs font-bold text-zinc-200 hover:border-[#D5FF40]/60 disabled:opacity-50">{busy === "scriptfile" ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} {busy === "scriptfile" ? "Reading file…" : "Upload PDF / Word / .txt"}</button>
                  <input ref={fileRef} type="file" accept=".txt,.md,.markdown,.pdf,.docx,text/plain,application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f, "script"); e.target.value = ""; }} />
                </div>
                <p className="mt-2 text-[11px] text-zinc-500">20 scripts is a good start · 30–50 makes Z sound like you. PDF and Word (.docx) files are read automatically.</p>
              </div>
              <div className="space-y-2">
                {(data?.examples || []).map((e) => (
                  <div key={e.id} className="flex items-start justify-between gap-3 rounded-2xl border border-[#242836] bg-[#14161D] px-4 py-3">
                    <div className="min-w-0"><p className="truncate text-sm font-bold">{e.title}</p><p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">{e.script}</p></div>
                    <button onClick={() => void remove("examples", e.id)} className="shrink-0 rounded-full border border-[#2A2E3D] p-2 text-zinc-400 hover:border-red-400 hover:text-red-300" aria-label="Delete script"><Trash2 size={13} /></button>
                  </div>
                ))}
                {!data?.examples.length && !loading && <p className="rounded-2xl border border-dashed border-[#2A2E3D] px-4 py-6 text-center text-sm text-zinc-500">No training scripts yet. Paste your first one above — that's where Z starts learning your voice.</p>}
              </div>
            </div>
          )}

          {tab === "docs" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#D5FF40]/40 bg-[#14161D] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-bold text-[#D5FF40]">
                      <Sparkles size={15} /> Built-in Skill: Film Writer (film-storyteller)
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                      Develops and writes original scripts for Films, Documentaries, Episodic Series, YouTube videos, and Short-Form storytelling with continuity tracking, character arcs, and factual claim ledgers.
                    </p>
                  </div>
                  {onSelectTemplate && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTemplate(activeTemplate === "film-writer" ? "creator-voice" : "film-writer");
                        onClose();
                      }}
                      className={`rounded-full px-4 py-2 text-xs font-black transition cursor-pointer ${
                        activeTemplate === "film-writer"
                          ? "bg-[#D5FF40] text-black"
                          : "border border-[#D5FF40] text-[#D5FF40] hover:bg-[#D5FF40] hover:text-black"
                      }`}
                    >
                      {activeTemplate === "film-writer" ? "✓ Film Writer Active" : "Use Film Writer Template"}
                    </button>
                  )}
                </div>
              </div>
              <div className="rounded-2xl border border-[#242836] bg-[#14161D] p-4">
                <p className="flex items-center gap-2 text-sm font-bold"><BookOpenText size={15} className="text-[#D5FF40]" /> Script knowledge / skills docs</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">Your hook formulas, script structures, do's &amp; don'ts, niche knowledge. Z will follow these rules on every script and pull the relevant parts per topic.</p>
                <textarea value={docText} onChange={(e) => setDocText(e.target.value)} rows={7} placeholder="Paste your script-writing knowledge here…" className="mt-3 w-full resize-y rounded-xl border border-[#2A2E3D] bg-[#0A0B0E] px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-zinc-600 focus:border-[#D5FF40]/60" />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={async () => { const j = await post("/api/script-training/docs", { name: "Pasted knowledge doc", content: docText }, "doc"); if (j) setDocText(""); }} disabled={busy === "doc" || docText.trim().length < 40} className="inline-flex items-center gap-2 rounded-full bg-[#D5FF40] px-4 py-2 text-xs font-black text-black disabled:opacity-40">{busy === "doc" ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Save knowledge doc</button>
                  <button onClick={() => docFileRef.current?.click()} disabled={busy === "docfile"} className="inline-flex items-center gap-2 rounded-full border border-[#2A2E3D] px-4 py-2 text-xs font-bold text-zinc-200 hover:border-[#D5FF40]/60 disabled:opacity-50">{busy === "docfile" ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} {busy === "docfile" ? "Reading file…" : "Upload PDF / Word / .txt doc"}</button>
                  <input ref={docFileRef} type="file" accept=".txt,.md,.markdown,.pdf,.docx,text/plain,application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f, "doc"); e.target.value = ""; }} />
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">Your PDF/Word skills docs are stored and broken into pieces. Every time Z writes a script, it searches these docs and uses only the parts relevant to that topic — so yes, it refers to your docs while writing.</p>
              </div>
              {(data?.docs || []).map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#242836] bg-[#14161D] px-4 py-3">
                  <p className="flex min-w-0 items-center gap-2 text-sm font-bold"><FileText size={14} className="shrink-0 text-[#D5FF40]" /><span className="truncate">{d.name}</span><span className="shrink-0 text-[11px] font-medium text-zinc-500">{d.chars || 0} chars</span></p>
                  <button onClick={() => void remove("docs", d.id)} className="shrink-0 rounded-full border border-[#2A2E3D] p-2 text-zinc-400 hover:border-red-400 hover:text-red-300" aria-label="Delete doc"><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
          )}

          {tab === "profile" && (
            <div className="space-y-3">
              {!p ? <p className="rounded-2xl border border-dashed border-[#2A2E3D] px-4 py-8 text-center text-sm leading-relaxed text-zinc-500">No voice profile yet.<br />Add at least one of your scripts and Z will learn how you open, how long your sentences run, and the phrases you actually say.</p> : (
                <>
                  <Info label="How you open scripts" value={p.signatureHookStyle} />
                  <Info label="Your sentence rhythm" value={`${p.cadence} (~${p.avgSentenceWords} words per sentence, learned from ${p.totalWords} of your words)`} />
                  {!!p.signaturePhrases.length && <div className="rounded-2xl border border-[#242836] bg-[#14161D] p-4"><p className="text-[11px] font-black uppercase tracking-wide text-zinc-400">Phrases you actually say</p><div className="mt-2 flex flex-wrap gap-1.5">{p.signaturePhrases.map((x) => <span key={x} className="rounded-full border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-2.5 py-1 text-[11px] font-semibold text-[#D5FF40]">{x}</span>)}</div></div>}
                  {!!p.voiceRules.length && <div className="rounded-2xl border border-[#242836] bg-[#14161D] p-4"><p className="text-[11px] font-black uppercase tracking-wide text-zinc-400">Rules Z follows for you</p><ul className="mt-2 space-y-1.5">{p.voiceRules.map((x) => <li key={x} className="flex gap-2 text-[13px] leading-relaxed text-zinc-200"><Check size={14} className="mt-0.5 shrink-0 text-[#D5FF40]" />{x}</li>)}</ul></div>}
                  <button onClick={async () => { const j = await post("/api/script-training/analyze", {}, "analyze"); if (j?.profile) syncProfile(j.profile); }} disabled={busy === "analyze"} className="inline-flex items-center gap-2 rounded-full bg-[#D5FF40] px-4 py-2 text-xs font-black text-black disabled:opacity-40">{busy === "analyze" ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} Re-learn my voice</button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-[#242836] bg-[#14161D] p-4"><p className="text-[11px] font-black uppercase tracking-wide text-zinc-400">{label}</p><p className="mt-1 text-sm font-semibold leading-relaxed text-white">{value}</p></div>;
}
