import React, { useEffect, useState } from 'react';
import { Sparkles, Video, Film, CheckCircle2, AlertTriangle, Brain, Loader2, ThumbsUp, ThumbsDown, Upload, MessageSquare, Send } from 'lucide-react';

type Tab = 'b' | 'c' | 'chat';

export default function PrismLabPage() {
  const [tab, setTab] = useState<Tab>('b');
  const [status, setStatus] = useState<any>(null);

  // PRISM-B state
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [cuttingPace, setCuttingPace] = useState<'fast' | 'normal' | 'slow'>('fast');
  const [creatorId, setCreatorId] = useState('lab-creator');
  const [userScript, setUserScript] = useState('');
  const [bLoading, setBLoading] = useState(false);
  const [bResult, setBResult] = useState<any>(null);
  const [bError, setBError] = useState('');

  // PRISM-C state
  const [prompt, setPrompt] = useState('Matte black titanium smartwatch with 14-day battery for marathon runners.');
  const [templateId, setTemplateId] = useState<'productAd' | 'microDrama' | 'zack3d'>('productAd');
  const [durationSec, setDurationSec] = useState(16);
  const [brandId, setBrandId] = useState('lab-brand');
  const [cLoading, setCLoading] = useState(false);
  const [cResult, setCResult] = useState<any>(null);
  const [cError, setCError] = useState('');
  const [toast, setToast] = useState('');

  // Talk to PRISM state
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    { role: 'assistant', content: 'Hi! I am PRISM. Ask me to brainstorm a 30s Product Ad, refine a beat, write an Omni Flash 1.2 prompt, or review your current plan.' },
  ]);

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatLoading) return;
    const nextMsgs = [...chatMessages, { role: 'user' as const, content: text }];
    setChatMessages(nextMsgs);
    setChatInput('');
    setChatLoading(true);
    try {
      const r = await fetch('/api/prism-agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMsgs,
          activePlan: cResult?.plan || bResult?.manifest || null,
          creatorId,
          brandId,
        }),
      });
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.error || `HTTP ${r.status}`);
      setChatMessages([...nextMsgs, { role: 'assistant', content: j.reply }]);
    } catch (err: any) {
      setChatMessages([...nextMsgs, { role: 'assistant', content: `Error: ${err.message}` }]);
    } finally {
      setChatLoading(false);
    }
  };

  const fetchStatus = async () => {
    try {
      const r = await fetch('/api/prism-agent/status');
      const j = await r.json();
      if (j.success) setStatus(j);
    } catch {}
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const runPrismB = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoFile) return setBError('Please select a video file first.');
    setBError('');
    setBResult(null);
    setBLoading(true);
    try {
      const fd = new FormData();
      fd.append('video', videoFile);
      fd.append('cuttingPace', cuttingPace);
      fd.append('creatorId', creatorId);
      if (userScript.trim()) fd.append('userScript', userScript.trim());
      const r = await fetch('/api/prism-agent/pipeline-b', { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.error || `HTTP ${r.status}`);
      setBResult(j);
      fetchStatus();
    } catch (err: any) {
      setBError(err.message || 'PRISM-B run failed');
    } finally {
      setBLoading(false);
    }
  };

  const runPrismC = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return setCError('Please enter a prompt.');
    setCError('');
    setCResult(null);
    setCLoading(true);
    try {
      const r = await fetch('/api/prism-agent/pipeline-c', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, templateId, targetDurationSec: durationSec, brandId }),
      });
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.error || `HTTP ${r.status}`);
      setCResult(j);
      fetchStatus();
    } catch (err: any) {
      setCError(err.message || 'PRISM-C run failed');
    } finally {
      setCLoading(false);
    }
  };

  const sendFeedback = async (payload: Record<string, any>, label: string) => {
    try {
      const r = await fetch('/api/prism-agent/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (r.ok) {
        showToast(`Saved to PRISM Memory: ${label}`);
        fetchStatus();
      }
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-white px-4 py-6 md:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30 mb-2">
              <Sparkles className="w-3.5 h-3.5" /> Isolated Sandbox · Main Flow Untouched
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
              <Brain className="w-6 h-6 text-violet-400" />
              ZeroLens PRISM Agent Lab
            </h1>
            <p className="text-sm text-zinc-400 mt-0.5">
              Plan · Refine · Inspect · Self-Master (Deepgram Nova-3 + Gemini + FFmpeg Seam Critic)
            </p>
          </div>
          {status && (
            <div className="flex flex-wrap gap-2 text-xs">
              <span className={`px-2.5 py-1 rounded-md border ${status.keys?.deepgram ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-red-500/10 border-red-500/30 text-red-300'}`}>
                Deepgram: {status.keys?.deepgram ? 'Active' : 'Missing'}
              </span>
              <span className={`px-2.5 py-1 rounded-md border ${status.keys?.geminiVertex || status.keys?.geminiApiKey ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-red-500/10 border-red-500/30 text-red-300'}`}>
                Brain: {status.brainChain?.[0]?.model || 'gemini'}
              </span>
              <span className="px-2.5 py-1 rounded-md border bg-white/5 border-white/10 text-zinc-300">
                Learned Creators: {Object.keys(status.memory?.creators || {}).length}
              </span>
            </div>
          )}
        </div>

        {toast && (
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-4 py-2.5 text-sm text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2">
          <button
            onClick={() => setTab('b')}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 border transition ${
              tab === 'b' ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Video className="w-4 h-4" /> PRISM-B · Video Editor
          </button>
          <button
            onClick={() => setTab('c')}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 border transition ${
              tab === 'c' ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Film className="w-4 h-4" /> PRISM-C · Story &amp; Product Ads
          </button>
          <button
            onClick={() => setTab('chat')}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 border transition ${
              tab === 'chat' ? 'bg-violet-600 border-violet-500 text-white' : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
            }`}
          >
            <MessageSquare className="w-4 h-4" /> Talk to PRISM
          </button>
        </div>

        {tab === 'chat' && (
          <div className="rounded-xl bg-white/[0.03] border border-white/10 p-5 flex flex-col h-[520px]">
            <div className="flex-1 overflow-y-auto space-y-3 pr-2">
              {chatMessages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                    m.role === 'user' ? 'bg-violet-600 text-white' : 'bg-black/50 border border-white/10 text-zinc-200'
                  }`}>
                    {m.content}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="text-xs text-zinc-400 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> PRISM is thinking...
                </div>
              )}
            </div>
            <form onSubmit={sendChat} className="mt-4 flex gap-2">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask PRISM to brainstorm hooks, tweak Beat 1, or write an Omni Flash 1.2 prompt..."
                className="flex-1 bg-black/40 border border-white/15 rounded-lg px-3.5 py-2.5 text-sm"
              />
              <button
                disabled={chatLoading}
                className="px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-sm font-medium flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" /> Send
              </button>
            </form>
          </div>
        )}

        {/* Tab B */}
        {tab === 'b' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={runPrismB} className="rounded-xl bg-white/[0.03] border border-white/10 p-5 space-y-4">
              <h2 className="font-semibold text-base">Upload Talking-Head Video</h2>
              <label className="block border border-dashed border-white/20 rounded-xl p-5 text-center cursor-pointer hover:border-violet-400/60 transition">
                <Upload className="w-6 h-6 mx-auto text-zinc-400 mb-2" />
                <span className="text-sm text-zinc-200 block">
                  {videoFile ? `${videoFile.name} (${(videoFile.size / 1024 / 1024).toFixed(2)} MB)` : 'Click to pick an MP4 / MOV / WebM'}
                </span>
                <input
                  type="file"
                  accept="video/*,audio/*"
                  className="hidden"
                  onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Cutting Pace</label>
                  <select
                    value={cuttingPace}
                    onChange={(e) => setCuttingPace(e.target.value as any)}
                    className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="fast">Fast</option>
                    <option value="normal">Normal</option>
                    <option value="slow">Slow</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Creator Memory ID</label>
                  <input
                    value={creatorId}
                    onChange={(e) => setCreatorId(e.target.value)}
                    className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1">Optional Script (helps catch retakes)</label>
                <textarea
                  rows={2}
                  value={userScript}
                  onChange={(e) => setUserScript(e.target.value)}
                  placeholder="Paste intended script if you have one..."
                  className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              {bError && (
                <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg p-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" /> {bError}
                </div>
              )}

              <button
                disabled={bLoading}
                className="w-full py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 font-medium text-sm flex items-center justify-center gap-2"
              >
                {bLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Running PRISM-B...</> : 'Run PRISM-B Agent'}
              </button>
            </form>

            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-5 space-y-4">
              <h2 className="font-semibold text-base">PRISM-B Output &amp; Self-Improvement</h2>
              {!bResult && !bLoading && (
                <p className="text-sm text-zinc-500">Upload a video and run PRISM-B to inspect its cut video, seam repairs, and trace.</p>
              )}
              {bResult && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-300">ASR: {bResult.asrSource}</span>
                    <span className="px-2 py-1 rounded bg-violet-500/15 text-violet-300">Brain: {bResult.brainMeta?.model}</span>
                    <span className="px-2 py-1 rounded bg-amber-500/15 text-amber-300">Seam Repairs: {bResult.seamRepairCount}</span>
                    <span className="px-2 py-1 rounded bg-white/10 text-zinc-200">
                      Calibrated Pause: {bResult.calibration?.minPauseSec}s
                    </span>
                  </div>

                  {bResult.videoUrl && (
                    <video src={bResult.videoUrl} controls className="w-full max-h-80 rounded-lg bg-black border border-white/10" />
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => sendFeedback({ domain: 'pipelineB', creatorId, mode: 'too_aggressive', note: 'Relax pause threshold' }, 'Keep slightly longer pauses')}
                      className="text-xs px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center gap-1.5"
                    >
                      <ThumbsDown className="w-3.5 h-3.5 text-amber-400" /> Too aggressive (pad more)
                    </button>
                    <button
                      type="button"
                      onClick={() => sendFeedback({ domain: 'pipelineB', creatorId, mode: 'missed_silence', note: 'Cut tighter dead air' }, 'Tighten pause threshold')}
                      className="text-xs px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center gap-1.5"
                    >
                      <ThumbsUp className="w-3.5 h-3.5 text-emerald-400" /> Left dead air (cut tighter)
                    </button>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-zinc-400 mb-1">Agent Trace</div>
                    <div className="text-xs font-mono bg-black/50 rounded-lg p-2.5 text-zinc-300 max-h-28 overflow-auto">
                      {(bResult.prismTrace || []).map((t: any, i: number) => (
                        <div key={i}>{t.stage} {t.words !== undefined ? `(${t.words} words)` : ''} {t.repairedEdges ? `(fixed ${t.repairedEdges})` : ''}</div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab C */}
        {tab === 'c' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={runPrismC} className="rounded-xl bg-white/[0.03] border border-white/10 p-5 space-y-4">
              <h2 className="font-semibold text-base">Story Script &amp; Product Ad Brief</h2>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Template</label>
                  <select
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value as any)}
                    className="w-full bg-black/40 border border-white/15 rounded-lg px-2.5 py-2 text-sm"
                  >
                    <option value="productAd">Product Ad</option>
                    <option value="microDrama">Micro Drama</option>
                    <option value="zack3d">Zack 3D</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Duration (s)</label>
                  <input
                    type="number"
                    min={8}
                    max={60}
                    value={durationSec}
                    onChange={(e) => setDurationSec(Number(e.target.value))}
                    className="w-full bg-black/40 border border-white/15 rounded-lg px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Brand ID</label>
                  <input
                    value={brandId}
                    onChange={(e) => setBrandId(e.target.value)}
                    className="w-full bg-black/40 border border-white/15 rounded-lg px-2.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1">Brief / Story Prompt</label>
                <textarea
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="w-full bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              {cError && (
                <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg p-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" /> {cError}
                </div>
              )}

              <button
                disabled={cLoading}
                className="w-full py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 font-medium text-sm flex items-center justify-center gap-2"
              >
                {cLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating &amp; Validating...</> : 'Run PRISM-C Director'}
              </button>
            </form>

            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-5 space-y-4">
              <h2 className="font-semibold text-base">PRISM-C Output &amp; Self-Repair</h2>
              {!cResult && !cLoading && (
                <p className="text-sm text-zinc-500">Enter a brief and run PRISM-C to inspect hooks, voiceover, beats, and contract self-repair.</p>
              )}
              {cResult && (
                <div className="space-y-3 text-sm">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className={`px-2 py-1 rounded ${cResult.status === 'ready' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`}>
                      Status: {cResult.status}
                    </span>
                    <span className="px-2 py-1 rounded bg-violet-500/15 text-violet-300">
                      Attempts: {cResult.attempts} {cResult.repaired ? '(Auto-Repaired)' : ''}
                    </span>
                    <span className="px-2 py-1 rounded bg-white/10 text-zinc-300">Model: {cResult.brainMeta?.model}</span>
                  </div>

                  {cResult.plan && (
                    <>
                      <div>
                        <div className="text-xs text-zinc-400">Title</div>
                        <div className="font-semibold">{cResult.plan.title}</div>
                      </div>
                      <div>
                        <div className="text-xs text-zinc-400">Voiceover</div>
                        <div className="text-zinc-200 bg-black/40 rounded-lg p-2.5 text-xs">{cResult.plan.voiceover}</div>
                      </div>
                      <div>
                        <div className="text-xs text-zinc-400 mb-1">Hooks (click to teach PRISM)</div>
                        <div className="space-y-1.5">
                          {(cResult.plan.hookSuggestions || []).map((h: string, i: number) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => sendFeedback({ domain: 'pipelineC', brandId, winningHook: h }, 'Saved winning hook')}
                              className="w-full text-left text-xs bg-black/40 hover:bg-violet-500/15 border border-white/10 rounded-lg px-2.5 py-2 transition"
                            >
                              ★ {h}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="text-xs text-zinc-400">
                        Beats: {cResult.plan.beats?.length || 0} · Clips: {cResult.plan.clips?.length || 0}
                      </div>
                    </>
                  )}
                  {cResult.errors?.length > 0 && (
                    <div className="text-xs text-red-300 bg-red-500/10 rounded-lg p-2.5">
                      {cResult.errors.join(' | ')}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
