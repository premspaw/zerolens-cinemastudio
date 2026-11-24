"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Upload,
  Play,
  Activity,
  Zap,
  Scissors,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  Film,
  RefreshCw,
} from "lucide-react";
import { getApiUrl } from "../../../config/apiConfig";

export interface CapsuleFramePoint {
  index: number;
  timeSec: number;
  sadY2: number;
  hdYBits: number;
  sadCr: number;
  sadCenter64: number;
  gridMaxSad: number;
  predictedMssim: number;
  exactMssim?: number;
  rawState: "OBSOLETE_STATIC" | "SLOW_DRIFT" | "ACTIVE_MOTION";
  viterbiState: "OBSOLETE_STATIC" | "SLOW_DRIFT" | "ACTIVE_MOTION";
}

export interface CapsuleSegment {
  id: number;
  state: "OBSOLETE_STATIC" | "SLOW_DRIFT" | "ACTIVE_MOTION";
  startSec: number;
  endSec: number;
  durationSec: number;
  frameCount: number;
  avgMssim: number;
  recommendation: string;
}

export interface CapsuleAnalysisResult {
  success: boolean;
  sourceLabel: string;
  probe: {
    width: number;
    height: number;
    durationSec: number;
    nativeFps: number;
    sizeMb: number;
  };
  config: {
    modelVariant: number;
    sampleFps: number;
    obsoleteThreshold: number;
    slowThreshold: number;
    viterbiStickiness: number;
  };
  summary: {
    totalSampledFrames: number;
    obsoleteStaticFrames: number;
    slowDriftFrames: number;
    activeMotionFrames: number;
    vlmTokenSavingsPct: number;
    deadAirPruneSec: number;
    viterbiFlickerFixes: number;
    sceneCutSpikesCount: number;
    isFrozenAiGeneration: boolean;
    capsulePredictorTimeMs: number;
    exactSsimTimeMs: number;
    ffmpegDecodeMs: number;
    speedupFactor: number;
    rSquaredVsExactSsim: number | null;
    rmseVsExactSsim: number | null;
  };
  segments: CapsuleSegment[];
  sceneCutSpikes: Array<{ timeSec: number; predictedMssim: number; note: string }>;
  frames: CapsuleFramePoint[];
}

interface CapsuleMotionLabModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  embeddedAsTab?: boolean;
  /** Optional currently loaded video in Z Editor so user can test it in 1 click without re-selecting */
  currentEditorVideoFile?: File | null;
}

export default function CapsuleMotionLabModal({
  isOpen = true,
  onClose,
  embeddedAsTab = false,
  currentEditorVideoFile = null,
}: CapsuleMotionLabModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);
  const [existingRuns, setExistingRuns] = useState<
    Array<{ runId: string; fileName: string; sizeMb: number; updatedAt: string }>
  >([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");

  // Tunable CapsuleMotion Paper Hyperparameters
  const [modelVariant, setModelVariant] = useState<number>(2); // Model 2 (SAD y2 + HD y bitstring = 20.66% best savings in paper)
  const [sampleFps, setSampleFps] = useState<number>(10);
  const [obsoleteThreshold, setObsoleteThreshold] = useState<number>(0.95);
  const [slowThreshold, setSlowThreshold] = useState<number>(0.85);
  const [viterbiStickiness, setViterbiStickiness] = useState<number>(0.88);
  const [activeSubTab, setActiveSubTab] = useState<"timeline" | "segments" | "benchmark">("timeline");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CapsuleAnalysisResult | null>(null);
  const [hoveredFrame, setHoveredFrame] = useState<CapsuleFramePoint | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoPlayerRef = useRef<HTMLVideoElement | null>(null);

  // Sync optional Z Editor file if user hasn't picked one in the lab yet
  useEffect(() => {
    if (currentEditorVideoFile && !selectedFile) {
      setSelectedFile(currentEditorVideoFile);
    }
  }, [currentEditorVideoFile, selectedFile]);

  // Manage local object URL for video scrubbing
  useEffect(() => {
    if (!selectedFile) {
      setPreviewVideoUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewVideoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  // Fetch recent local Pipeline B runs (read-only) + auto-load synthetic benchmark on first open
  useEffect(() => {
    if (!isOpen && !embeddedAsTab) return;
    fetch(getApiUrl("/api/capsule-motion/runs"))
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.runs)) {
          setExistingRuns(data.runs);
        }
      })
      .catch(() => {});

    if (!result && !selectedFile) {
      void runSyntheticDemo();
    }
  }, [isOpen, embeddedAsTab]);

  if (!isOpen && !embeddedAsTab) return null;

  const runSyntheticDemo = async () => {
    setIsAnalyzing(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl("/api/capsule-motion/demo-synthetic"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          obsoleteThreshold,
          slowThreshold,
          viterbiStickiness,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Synthetic simulation failed");
      }
      setResult(data);
    } catch (err: any) {
      setError(err?.message || "Could not run synthetic demo");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const runRealVideoAnalysis = async (overrideFile?: File | null, overrideRunId?: string) => {
    const fileToUse = overrideFile !== undefined ? overrideFile : selectedFile;
    const runIdToUse = overrideRunId !== undefined ? overrideRunId : selectedRunId;

    if (!fileToUse && !runIdToUse) {
      return runSyntheticDemo();
    }

    setIsAnalyzing(true);
    setError(null);
    try {
      const form = new FormData();
      if (fileToUse) {
        form.append("video", fileToUse);
      } else if (runIdToUse) {
        form.append("existingRunId", runIdToUse);
      }
      form.append("modelVariant", String(modelVariant));
      form.append("sampleFps", String(sampleFps));
      form.append("obsoleteThreshold", String(obsoleteThreshold));
      form.append("slowThreshold", String(slowThreshold));
      form.append("viterbiStickiness", String(viterbiStickiness));

      const res = await fetch(getApiUrl("/api/capsule-motion/analyze"), {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Analysis failed");
      }
      setResult(data);
    } catch (err: any) {
      setError(err?.message || "Failed to analyze video");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const seekVideoTo = (sec: number) => {
    if (videoPlayerRef.current) {
      videoPlayerRef.current.currentTime = Math.max(0, sec);
    }
  };

  const stateBadge = (state: string) => {
    if (state === "OBSOLETE_STATIC") {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40">
          STATIC / PRUNE (&gt;{obsoleteThreshold})
        </span>
      );
    }
    if (state === "SLOW_DRIFT") {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40">
          SLOW DRIFT ({slowThreshold}–{obsoleteThreshold})
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
        ACTIVE MOTION (&lt;{slowThreshold})
      </span>
    );
  };

  const renderSvgCurve = (frames: CapsuleFramePoint[]) => {
    if (!frames || frames.length < 2) return null;
    const W = 820;
    const H = 190;
    const padX = 28;
    const padY = 16;
    const innerW = W - padX * 2;
    const innerH = H - padY * 2;

    const toX = (idx: number) => padX + (idx / Math.max(1, frames.length - 1)) * innerW;
    const toY = (val: number) => padY + (1 - Math.max(0, Math.min(1, val))) * innerH;

    const predPoints = frames.map((f, i) => `${toX(i).toFixed(1)},${toY(f.predictedMssim).toFixed(1)}`).join(" ");
    const exactPoints = frames
      .filter((f) => typeof f.exactMssim === "number")
      .map((f, i) => `${toX(i).toFixed(1)},${toY(f.exactMssim ?? f.predictedMssim).toFixed(1)}`)
      .join(" ");

    const yObs = toY(obsoleteThreshold);
    const ySlow = toY(slowThreshold);

    return (
      <div className="relative w-full overflow-hidden rounded-2xl border border-[#2A2E3D] bg-[#0B0D13] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] font-mono">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[#D5FF40]">
              <span className="w-2.5 h-0.5 bg-[#D5FF40] inline-block" />
              Predicted MSSIM (Ridge Model {modelVariant})
            </span>
            {exactPoints && (
              <span className="inline-flex items-center gap-1.5 text-sky-300/85">
                <span className="w-2.5 h-0.5 bg-sky-400 inline-block opacity-75" />
                Ground-Truth Exact SSIM
              </span>
            )}
          </div>
          {hoveredFrame ? (
            <div className="text-white/90 bg-[#161A26] px-2.5 py-0.5 rounded-lg border border-white/10">
              t={hoveredFrame.timeSec.toFixed(2)}s · Pred MSSIM:{" "}
              <b className="text-[#D5FF40]">{hoveredFrame.predictedMssim.toFixed(3)}</b>
              {typeof hoveredFrame.exactMssim === "number" && (
                <> · Exact: <b className="text-sky-300">{hoveredFrame.exactMssim.toFixed(3)}</b></>
              )}{" "}
              · Viterbi: <b>{hoveredFrame.viterbiState.replace("_", " ")}</b>
            </div>
          ) : (
            <span className="text-[#8E96B0]">Hover / click timeline to scrub frame metrics</span>
          )}
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-[185px] select-none cursor-crosshair"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
            const idx = Math.max(0, Math.min(frames.length - 1, Math.round(relX * (frames.length - 1))));
            setHoveredFrame(frames[idx]);
          }}
          onMouseLeave={() => setHoveredFrame(null)}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
            const idx = Math.max(0, Math.min(frames.length - 1, Math.round(relX * (frames.length - 1))));
            const fr = frames[idx];
            if (fr) seekVideoTo(fr.timeSec);
          }}
        >
          {/* Background Viterbi state color bands */}
          {frames.map((f, i) => {
            if (i === frames.length - 1) return null;
            const x1 = toX(i);
            const x2 = toX(i + 1);
            const fill =
              f.viterbiState === "OBSOLETE_STATIC"
                ? "rgba(244,63,94,0.14)"
                : f.viterbiState === "SLOW_DRIFT"
                ? "rgba(245,158,11,0.10)"
                : "rgba(16,185,129,0.11)";
            return (
              <rect
                key={i}
                x={x1}
                y={padY}
                width={Math.max(1, x2 - x1 + 0.4)}
                height={innerH}
                fill={fill}
              />
            );
          })}

          {/* Threshold reference lines */}
          <line
            x1={padX}
            y1={yObs}
            x2={W - padX}
            y2={yObs}
            stroke="#FB7185"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
          <text x={padX + 4} y={Math.max(12, yObs - 4)} fill="#FDA4AF" fontSize="9.5" fontFamily="monospace">
            Obsolete Static ({obsoleteThreshold})
          </text>

          <line
            x1={padX}
            y1={ySlow}
            x2={W - padX}
            y2={ySlow}
            stroke="#FBBF24"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
          <text x={padX + 4} y={Math.max(22, ySlow - 4)} fill="#FDE68A" fontSize="9.5" fontFamily="monospace">
            Slow Motion ({slowThreshold})
          </text>

          {/* Exact SSIM reference line */}
          {exactPoints && (
            <polyline
              fill="none"
              stroke="#38BDF8"
              strokeOpacity="0.65"
              strokeWidth="1.4"
              points={exactPoints}
            />
          )}

          {/* CapsuleMotion Ridge Predicted MSSIM line */}
          <polyline
            fill="none"
            stroke="#D5FF40"
            strokeWidth="2.1"
            strokeLinejoin="round"
            points={predPoints}
          />

          {/* Hover scrubber */}
          {hoveredFrame && (
            <line
              x1={toX(hoveredFrame.index)}
              y1={padY}
              x2={toX(hoveredFrame.index)}
              y2={H - padY}
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
          )}
        </svg>

        {/* Bottom Raw vs Viterbi Strip */}
        <div className="mt-2 space-y-1">
          <div className="flex items-center gap-2 text-[10px] font-mono text-[#949EBA]">
            <span className="w-28 shrink-0">Raw Threshold:</span>
            <div className="flex-1 h-2 rounded-full overflow-hidden flex bg-[#151822]">
              {frames.map((f, idx) => (
                <div
                  key={idx}
                  style={{ width: `${100 / frames.length}%` }}
                  className={
                    f.rawState === "OBSOLETE_STATIC"
                      ? "bg-rose-500/80"
                      : f.rawState === "SLOW_DRIFT"
                      ? "bg-amber-400/80"
                      : "bg-emerald-400/85"
                  }
                />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono text-white">
            <span className="w-28 shrink-0 text-[#D5FF40]">HMM + Viterbi:</span>
            <div className="flex-1 h-2.5 rounded-full overflow-hidden flex bg-[#151822] ring-1 ring-[#D5FF40]/30">
              {frames.map((f, idx) => (
                <div
                  key={idx}
                  style={{ width: `${100 / frames.length}%` }}
                  className={
                    f.viterbiState === "OBSOLETE_STATIC"
                      ? "bg-rose-500"
                      : f.viterbiState === "SLOW_DRIFT"
                      ? "bg-amber-400"
                      : "bg-emerald-400"
                  }
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const innerContent = (
    <div
      className={`w-full ${
        embeddedAsTab
          ? "max-w-[1440px] mx-auto px-3 sm:px-6 pt-14 pb-12"
          : "max-w-[1160px] max-h-[90dvh] rounded-[26px] border border-[#D5FF40]/45 bg-[#0E1118] shadow-[0_28px_90px_rgba(0,0,0,0.88),0_0_32px_rgba(213,255,64,0.14)] flex flex-col overflow-hidden"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#252A3A] bg-gradient-to-r from-[#141926] via-[#10131D] to-[#141926] shrink-0 rounded-t-[24px]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#D5FF40]/15 border border-[#D5FF40]/50 flex items-center justify-center text-[#D5FF40] shrink-0">
            <Activity size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                CapsuleMotion Sandbox Lab
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[9.5px] font-mono font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-400/35">
                Isolated Test Mode · Zero Pipeline Impact
              </span>
            </div>
            <p className="text-[11px] text-[#9BA3BC] truncate">
              Test fast SAD Ridge MSSIM motion prediction + HMM Viterbi smoothing before wiring into Pipeline B or C.
            </p>
          </div>
        </div>

        {!embeddedAsTab && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-[#2D3346] bg-[#161A25] text-[#C0C2B8] hover:text-white hover:border-white/30 flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Close CapsuleMotion Sandbox"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* Body */}
      <div className={`${embeddedAsTab ? "mt-4" : "p-4 sm:p-5 overflow-y-auto flex-1"} space-y-4`}>
        {/* Top Controls Grid: Video Source + Hyperparameter Sliders */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Source Picker (5 cols) */}
          <div className="lg:col-span-5 rounded-2xl border border-[#262B3C] bg-[#121621] p-3.5 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#D5FF40] font-bold flex items-center gap-1.5">
                  <Film size={13} /> 1. Pick Test Video Source
                </span>
                <button
                  type="button"
                  onClick={runSyntheticDemo}
                  disabled={isAnalyzing}
                  className="text-[10.5px] font-mono text-sky-300 hover:text-sky-200 underline cursor-pointer"
                >
                  Run 20s Synthetic Sim
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  if (f) {
                    setSelectedFile(f);
                    setSelectedRunId("");
                    void runRealVideoAnalysis(f, "");
                  }
                  e.target.value = "";
                }}
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-[#D5FF40] text-[#0A0B0E] text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer"
                >
                  <Upload size={13} />
                  <span>{selectedFile ? "Change Video" : "Upload Any Video"}</span>
                </button>

                {currentEditorVideoFile && selectedFile !== currentEditorVideoFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(currentEditorVideoFile);
                      setSelectedRunId("");
                      void runRealVideoAnalysis(currentEditorVideoFile, "");
                    }}
                    className="px-2.5 py-2 rounded-xl border border-rose-400/45 bg-rose-500/15 text-rose-200 text-[11px] font-mono font-semibold hover:bg-rose-500/25 transition cursor-pointer"
                  >
                    Use Current Z-Editor Clip
                  </button>
                )}
              </div>

              {selectedFile && (
                <div className="mt-2 text-[11px] text-emerald-300 font-mono truncate">
                  Loaded: {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(1)} MB)
                </div>
              )}

              {existingRuns.length > 0 && (
                <div className="mt-2.5">
                  <label className="block text-[10px] font-mono text-[#8E96B0] mb-1">
                    Or inspect an existing local Pipeline B recording (Read-Only):
                  </label>
                  <select
                    value={selectedRunId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedRunId(val);
                      if (val) {
                        setSelectedFile(null);
                        void runRealVideoAnalysis(null, val);
                      }
                    }}
                    className="w-full h-8 rounded-lg bg-[#0A0C12] border border-[#2B3145] text-xs text-white px-2 font-mono"
                  >
                    <option value="">-- Choose recent run --</option>
                    {existingRuns.map((r) => (
                      <option key={r.runId} value={r.runId}>
                        {r.runId.slice(0, 22)} · {r.fileName} ({r.sizeMb} MB)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {previewVideoUrl && (
              <video
                ref={videoPlayerRef}
                src={previewVideoUrl}
                controls
                playsInline
                className="w-full max-h-[135px] rounded-xl bg-black object-contain border border-white/10"
              />
            )}
          </div>

          {/* Paper Parameters & Re-Run (7 cols) */}
          <div className="lg:col-span-7 rounded-2xl border border-[#262B3C] bg-[#121621] p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#D5FF40] font-bold flex items-center gap-1.5">
                <Sliders size={13} /> 2. CapsuleMotion &amp; Viterbi Controls (Bause et al. Table I)
              </span>
              <button
                type="button"
                onClick={() => runRealVideoAnalysis()}
                disabled={isAnalyzing}
                className="px-3 py-1.5 rounded-xl bg-emerald-400 text-[#08120E] text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
              >
                {isAnalyzing ? <RefreshCw size={13} className="animate-spin" /> : <Play size={13} />}
                <span>{isAnalyzing ? "Analyzing..." : "Run CapsuleMotion"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {/* Ridge Regression Model Selector */}
              <div className="rounded-xl bg-[#0B0D14] border border-[#232838] p-2.5">
                <div className="flex justify-between font-mono text-[10.5px] text-[#9BA3BC] mb-1">
                  <span>Ridge Predictor Model</span>
                  <span className="text-[#D5FF40] font-bold">Model {modelVariant}</span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { m: 1, label: "M1 (1 feat)" },
                    { m: 2, label: "M2 (Best ⚡)" },
                    { m: 3, label: "M3 (3 feat)" },
                    { m: 4, label: "M4 (4 feat)" },
                  ].map((item) => (
                    <button
                      key={item.m}
                      type="button"
                      onClick={() => setModelVariant(item.m)}
                      className={`py-1 rounded-lg font-mono text-[10px] font-bold border transition cursor-pointer ${
                        modelVariant === item.m
                          ? "bg-[#D5FF40]/20 text-[#D5FF40] border-[#D5FF40]/60"
                          : "bg-[#141824] text-[#8E96B0] border-transparent hover:text-white"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sample FPS */}
              <div className="rounded-xl bg-[#0B0D14] border border-[#232838] p-2.5">
                <div className="flex justify-between font-mono text-[10.5px] text-[#9BA3BC] mb-1">
                  <span>Scan Frame Rate</span>
                  <span className="text-white font-bold">{sampleFps} fps</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={20}
                  step={2}
                  value={sampleFps}
                  onChange={(e) => setSampleFps(Number(e.target.value))}
                  className="w-full accent-[#D5FF40]"
                />
              </div>

              {/* Obsolete Static Threshold */}
              <div className="rounded-xl bg-[#0B0D14] border border-[#232838] p-2.5">
                <div className="flex justify-between font-mono text-[10.5px] text-[#9BA3BC] mb-1">
                  <span>Obsolete / Dead-Air MSSIM</span>
                  <span className="text-rose-300 font-bold">&ge; {obsoleteThreshold.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.88}
                  max={0.99}
                  step={0.01}
                  value={obsoleteThreshold}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setObsoleteThreshold(v);
                    if (slowThreshold >= v - 0.02) setSlowThreshold(+(v - 0.05).toFixed(2));
                  }}
                  className="w-full accent-rose-400"
                />
              </div>

              {/* HMM Viterbi Stickiness */}
              <div className="rounded-xl bg-[#0B0D14] border border-[#232838] p-2.5">
                <div className="flex justify-between font-mono text-[10.5px] text-[#9BA3BC] mb-1">
                  <span>HMM Viterbi Anti-Flicker</span>
                  <span className="text-emerald-300 font-bold">{Math.round(viterbiStickiness * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.60}
                  max={0.97}
                  step={0.02}
                  value={viterbiStickiness}
                  onChange={(e) => setViterbiStickiness(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/50 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200 flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Results Dashboard */}
        {result && (
          <>
            {/* KPI Metric Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-[#262B3C] bg-[#121621] p-3">
                <div className="text-[10px] font-mono uppercase text-[#8E96B0] flex items-center gap-1">
                  <Zap size={12} className="text-[#D5FF40]" /> VLM / Frame Savings
                </div>
                <div className="mt-1 text-2xl font-bold text-[#D5FF40] font-mono">
                  {result.summary.vlmTokenSavingsPct}%
                </div>
                <div className="text-[10.5px] text-[#9BA3BC]">
                  {result.summary.obsoleteStaticFrames} static + {result.summary.slowDriftFrames} slow /{" "}
                  {result.summary.totalSampledFrames} frames
                </div>
              </div>

              <div className="rounded-2xl border border-[#262B3C] bg-[#121621] p-3">
                <div className="text-[10px] font-mono uppercase text-[#8E96B0] flex items-center gap-1">
                  <Scissors size={12} className="text-rose-400" /> Visual Dead-Air Found
                </div>
                <div className="mt-1 text-2xl font-bold text-rose-300 font-mono">
                  {result.summary.deadAirPruneSec}s
                </div>
                <div className="text-[10.5px] text-[#9BA3BC]">
                  {result.summary.isFrozenAiGeneration
                    ? "⚠️ Frozen AI clip detected!"
                    : "Auto-prunable static pauses"}
                </div>
              </div>

              <div className="rounded-2xl border border-[#262B3C] bg-[#121621] p-3">
                <div className="text-[10px] font-mono uppercase text-[#8E96B0] flex items-center gap-1">
                  <Sparkles size={12} className="text-emerald-400" /> Viterbi Flicker Fixes
                </div>
                <div className="mt-1 text-2xl font-bold text-emerald-300 font-mono">
                  {result.summary.viterbiFlickerFixes}
                </div>
                <div className="text-[10.5px] text-[#9BA3BC]">
                  Noisy 1-frame mislabels smoothed
                </div>
              </div>

              <div className="rounded-2xl border border-[#262B3C] bg-[#121621] p-3">
                <div className="text-[10px] font-mono uppercase text-[#8E96B0] flex items-center gap-1">
                  <CheckCircle2 size={12} className="text-sky-400" /> Speedup vs Full SSIM
                </div>
                <div className="mt-1 text-2xl font-bold text-sky-300 font-mono">
                  {result.summary.speedupFactor}x
                </div>
                <div className="text-[10.5px] text-[#9BA3BC]">
                  {result.summary.capsulePredictorTimeMs}ms vs {result.summary.exactSsimTimeMs}ms
                  {result.summary.rSquaredVsExactSsim !== null &&
                    ` · R²=${result.summary.rSquaredVsExactSsim}`}
                </div>
              </div>
            </div>

            {/* Sub-Tab Switcher */}
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="inline-flex rounded-xl border border-[#282E40] bg-[#11141E] p-1 gap-1">
                {[
                  { id: "timeline" as const, label: "MSSIM & Viterbi Timeline" },
                  { id: "segments" as const, label: `Proposed Edit Segments (${result.segments.length})` },
                  { id: "benchmark" as const, label: "4-Feature Breakdown" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveSubTab(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition cursor-pointer ${
                      activeSubTab === t.id
                        ? "bg-[#D5FF40] text-[#0A0B0E]"
                        : "text-[#9BA3BC] hover:text-white"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-mono text-[#8E96B0]">
                Source: <b className="text-white">{result.sourceLabel}</b> ({result.probe.width}x
                {result.probe.height} · {result.probe.durationSec}s)
              </span>
            </div>

            {activeSubTab === "timeline" && renderSvgCurve(result.frames)}

            {activeSubTab === "segments" && (
              <div className="rounded-2xl border border-[#2A2E3D] bg-[#0B0D13] overflow-hidden">
                <div className="max-h-[240px] overflow-y-auto divide-y divide-[#1D2230]">
                  {result.segments.map((seg) => (
                    <div
                      key={seg.id}
                      onClick={() => seekVideoTo(seg.startSec)}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] cursor-pointer text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono text-[#D5FF40] font-bold shrink-0">
                          {seg.startSec.toFixed(2)}s – {seg.endSec.toFixed(2)}s
                        </span>
                        {stateBadge(seg.state)}
                        <span className="text-[#9BA3BC] font-mono text-[11px]">
                          ({seg.durationSec}s · avg MSSIM {seg.avgMssim})
                        </span>
                      </div>
                      <span className="text-[11px] text-white/90 truncate">{seg.recommendation}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeSubTab === "benchmark" && (
              <div className="rounded-2xl border border-[#2A2E3D] bg-[#0B0D13] p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="font-mono font-bold text-[#D5FF40] uppercase text-[11px]">
                    Extracted Compression-Proxy Features (Bause et al. Table I)
                  </div>
                  <ul className="space-y-1.5 text-[#C0C6DC] font-mono text-[11px]">
                    <li>• <b>Feature 1 (SAD y2 + 5x5 Grid):</b> Luma sub-sampled difference (Active in M1–M4)</li>
                    <li>• <b>Feature 2 (HD y bitstring):</b> 64-bit block hash Hamming distance (Active in M2, M4)</li>
                    <li>• <b>Feature 3 (SAD Cr):</b> Chroma red-difference SAD (Active in M3, M4)</li>
                    <li>• <b>Feature 4 (SAD 64x64 crop):</b> Center subject ROI SAD (Active in M3, M4)</li>
                  </ul>
                </div>
                <div className="space-y-2">
                  <div className="font-mono font-bold text-sky-300 uppercase text-[11px]">
                    Detected Hard Cuts / Morph Spikes ({result.sceneCutSpikes.length})
                  </div>
                  {result.sceneCutSpikes.length === 0 ? (
                    <p className="text-[#8E96B0] text-[11px]">
                      No abrupt structural tears or hard scene cuts (&lt; 0.42 MSSIM) detected in this clip.
                    </p>
                  ) : (
                    <div className="space-y-1 max-h-[120px] overflow-y-auto">
                      {result.sceneCutSpikes.map((sp, i) => (
                        <div
                          key={i}
                          onClick={() => seekVideoTo(sp.timeSec)}
                          className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-[#151926] hover:bg-[#1D2334] cursor-pointer font-mono text-[11px]"
                        >
                          <span className="text-amber-300">t = {sp.timeSec.toFixed(2)}s</span>
                          <span className="text-white/85">MSSIM {sp.predictedMssim}</span>
                          <span className="text-[#9BA3BC]">{sp.note}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  if (embeddedAsTab) {
    return <div className="w-full flex-1 overflow-y-auto">{innerContent}</div>;
  }

  return (
    <div
      className="fixed inset-0 z-[10050] bg-black/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      {innerContent}
    </div>
  );
}

