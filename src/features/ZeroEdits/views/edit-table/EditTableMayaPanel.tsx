"use client";

import React from "react";
import { Camera, Loader2, Sparkles, Zap } from "lucide-react";
import { cn } from "../../../../lib/utils";
import { getApiUrl } from "../../../../config/apiConfig";
import { EDIT_TABLE_MAYA_SHORTS_PER_SECOND, editTableMayaCredits } from "../../../../config/vivixVideo";
import { useAppStore } from "../../../../store";
import type { SamBgPresetId } from "./editTableTypes";

export interface MayaEditRequest {
  prompt: string;
  label: string;
  mode: "background" | "camera" | "multi_angle";
  resolution: "720p" | "1080p";
  durationSec: number;
}

export interface MayaJobState {
  active: boolean;
  label?: string;
  statusText: string;
  error?: string | null;
}

export interface HappyEditRequest extends Omit<MayaEditRequest, "mode"> {
  model: "happywan-prime" | "happywan-standard";
}

const BACKDROP_COLORS: Array<{ id: SamBgPresetId; label: string }> = [
  { id: "none", label: "Full Frame (None)" },
  { id: "midnight_slate", label: "Midnight Slate" },
  { id: "warm_espresso", label: "Warm Espresso" },
  { id: "deep_emerald", label: "Deep Emerald" },
  { id: "royal_indigo", label: "Royal Indigo" },
  { id: "obsidian_lime", label: "Studio Glow" },
  { id: "soft_cream", label: "Warm Cream" },
];

const MAYA_EDIT_PRESETS: Record<
  "background" | "camera" | "multi_angle",
  Array<{ label: string; desc: string; prompt: string }>
> = {
  background: [
    {
      label: "Luxury Studio Loft",
      desc: "Warm architectural loft with soft bokeh windows",
      prompt: "Keep the exact speaker, face, outfit, and natural motion unchanged. Replace only the background with an upscale sunlit modern architectural loft, warm oak shelves, subtle plants, and creamy shallow depth of field.",
    },
    {
      label: "Neon Cyber Studio",
      desc: "Deep obsidian room with lime & cyan rim glow",
      prompt: "Keep the exact speaker, face, outfit, and performance unchanged. Transform the background environment into a sleek dark futuristic studio with soft volumetric neon rim lighting and smooth bokeh highlights.",
    },
    {
      label: "Sunlit Rooftop Terrace",
      desc: "Golden-hour city skyline behind speaker",
      prompt: "Keep the exact speaker, face, and body movement unchanged. Replace the background with a golden-hour city skyline rooftop terrace with warm sunlight rim highlights and cinematic bokeh.",
    },
    {
      label: "Clean Daylight Studio",
      desc: "Crisp textured plaster & soft window key",
      prompt: "Keep the exact speaker, face, and gestures unchanged. Replace the background with a clean bright minimalist cyclorama studio lit by soft diffused north window light.",
    },
  ],
  camera: [
    {
      label: "Smooth 360° Orbit",
      desc: "Slow parallax camera arc around speaker",
      prompt: "Use the selected source clip as the visual reference. Preserve the exact speaker, identity, outfit, performance, lighting, room, and timing. Begin from the source camera's height, distance, and framing, then make one slow, continuous, stabilized 360-degree orbit around the speaker with realistic parallax. Keep the face clearly framed and the speaker's eye-line natural. Do not add cuts, change the room, or alter the performance.",
    },
    {
      label: "Slow Push-In Dolly",
      desc: "Steady cinema dolly forward toward speaker",
      prompt: "Use the selected source clip as the visual reference. Preserve the exact speaker, identity, outfit, performance, lighting, room, and timing. Start at the source camera's height, eye-line, lens perspective, and composition. Make a single, deliberate, ultra-smooth dolly push-in toward the speaker, keeping the face in focus and the original perspective believable. Do not add cuts, orbiting, pans, or a new angle.",
    },
    {
      label: "Pull-Back Reveal",
      desc: "Pulls camera back to reveal the wider room",
      prompt: "Use the selected source clip as the visual reference. Preserve the exact speaker, identity, outfit, performance, lighting, room, and timing. Begin from the original camera height, eye-line, and framing, then smoothly dolly backward in one continuous move to reveal more of the same room. Keep the speaker naturally framed and do not add cuts, orbiting, pans, or a different location.",
    },
    {
      label: "Handheld Cinema",
      desc: "Natural organic documentary breathing motion",
      prompt: "Use the selected source clip as the visual reference. Preserve the exact speaker, identity, outfit, performance, lighting, room, and timing. Keep the source camera height, eye-line, lens perspective, and composition. Add only restrained handheld camera drift, with gentle organic movement and crisp focus; keep the subject stable in frame and avoid shake, reframing, cuts, or added zooms.",
    },
  ],
  multi_angle: [
    {
      label: "45° Side Angle",
      desc: "B-cam three-quarter profile alternate shot",
      prompt: "Use the selected source clip as the visual reference for the exact same speaker, outfit, performance, location, lighting, and timing. Re-stage the camera at a clear 45-degree three-quarter side position at eye level, keeping a similar camera distance and shot size. Preserve natural facial proportions and depth of field. This is one coherent alternate B-camera view, with no scene or identity changes.",
    },
    {
      label: "Tight Close-Up",
      desc: "Intimate 85mm shallow-focus reaction frame",
      prompt: "Use the selected source clip as the visual reference for the exact same speaker, outfit, performance, location, lighting, and timing. Reframe from the source camera position to an eye-level 85mm-feel tight medium close-up, retaining natural facial proportions, realistic headroom, crisp eyes, and soft background separation. Keep the same scene and do not invent a new action.",
    },
    {
      label: "Wide Master Shot",
      desc: "Environmental wide angle showing full studio",
      prompt: "Use the selected source clip as the visual reference for the exact same speaker, outfit, performance, location, lighting, and timing. Reframe as an eye-level 24mm-feel wide master that reveals more of the same room while keeping the speaker recognizable and naturally proportioned. Preserve the original scene and do not add people, props, or actions.",
    },
    {
      label: "Low-Angle Hero",
      desc: "Bold slightly low-angle upward framing",
      prompt: "Use the selected source clip as the visual reference for the exact same speaker, outfit, performance, location, lighting, and timing. Reframe from a subtle camera position just below eye level, tilted slightly upward for a confident hero composition. Keep the speaker's face and proportions natural, with the same room and no new action or cuts.",
    },
  ],
};

interface EditTableMayaPanelProps {
  hasMedia: boolean;
  activeBgPreset: SamBgPresetId;
  onApplySamBgPreset: (preset: SamBgPresetId, imageUrl?: string) => void;
  onRunMayaVideoEdit?: (req: MayaEditRequest) => void;
  mayaJob?: MayaJobState | null;
  onRunHappyVideoEdit?: (req: HappyEditRequest) => void;
  happyJob?: MayaJobState | null;
  sourceVideoUrl?: string | null;
  inputVideoDuration?: number;
  playheadSec: number;
}

export default function EditTableMayaPanel({
  hasMedia,
  activeBgPreset,
  onApplySamBgPreset,
  onRunMayaVideoEdit,
  mayaJob = null,
  onRunHappyVideoEdit,
  happyJob = null,
  sourceVideoUrl = null,
  inputVideoDuration = 0,
  playheadSec,
}: EditTableMayaPanelProps) {
  const userProfile = useAppStore((s: any) => s.userProfile);
  const shotsBalance = useAppStore((s: any) => Number(s.userShorts) || 0);
  const fetchBalance = useAppStore((s: any) => s.fetchBalance);
  const isAdmin = useAppStore((s: any) => Boolean(s.isAdmin))
    || userProfile?.role === "admin"
    || userProfile?.email === "premspaw@gmail.com";
  const [provider, setProvider] = React.useState<"maya" | "happy">("maya");
  const [mayaMode, setMayaMode] = React.useState<"background" | "camera" | "multi_angle">("background");
  const [mayaPrompt, setMayaPrompt] = React.useState("");
  const [mayaRes, setMayaRes] = React.useState<"720p" | "1080p">("720p");
  const [mayaDur, setMayaDur] = React.useState<number>(5);
  const [happyQuote, setHappyQuote] = React.useState<number | null>(null);
  const [happyQuoteLoading, setHappyQuoteLoading] = React.useState(false);
  const [balanceLoading, setBalanceLoading] = React.useState(false);

  React.useEffect(() => {
    if (!userProfile?.id || typeof fetchBalance !== "function") return;
    let active = true;
    setBalanceLoading(true);
    void fetchBalance(userProfile.id).finally(() => {
      if (active) setBalanceLoading(false);
    });
    return () => { active = false; };
  }, [userProfile?.id, fetchBalance]);

  React.useEffect(() => {
    if (provider !== "happy" || !sourceVideoUrl || !hasMedia) {
      setHappyQuote(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setHappyQuoteLoading(true);
      try {
        const response = await fetch(getApiUrl("/api/magi2/quote"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            model: "happywan-prime",
            duration: mayaDur,
            resolution: mayaRes,
            videos: [sourceVideoUrl],
            inputVideoDuration: Math.max(inputVideoDuration, mayaDur),
            purpose: "edit_table",
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok) setHappyQuote(Number(data?.quote?.credits) || null);
        else setHappyQuote(null);
      } catch {
        if (!controller.signal.aborted) setHappyQuote(null);
      } finally {
        if (!controller.signal.aborted) setHappyQuoteLoading(false);
      }
    }, 260);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [provider, sourceVideoUrl, hasMedia, mayaDur, mayaRes, inputVideoDuration]);

  const activeJob = provider === "happy" ? happyJob : mayaJob;
  const rangeEnd = Math.min(inputVideoDuration, playheadSec + mayaDur);
  const mayaRate = EDIT_TABLE_MAYA_SHORTS_PER_SECOND[mayaRes];
  const mayaQuote = editTableMayaCredits(mayaRes, mayaDur);
  const currentQuote = provider === "maya" ? mayaQuote : happyQuote;
  const insufficientMayaBalance = provider === "maya"
    && Boolean(userProfile?.id)
    && !isAdmin
    && !balanceLoading
    && shotsBalance < mayaQuote;
  const formatShorts = (amount: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(amount);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#D5FF40]/30 bg-gradient-to-b from-[#171C2A] to-[#10131C] p-3 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Camera className="size-3.5 text-[#D5FF40]" />
            <span className="text-[11.5px] font-extrabold text-white">
              AI Video Edit
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#0B0D14] p-1 border border-white/[0.07]">
          {([['maya', 'Maya AI'], ['happy', 'Happy AI']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setProvider(id)} className={cn("py-1.5 rounded-lg text-[10px] font-extrabold transition cursor-pointer inline-flex items-center justify-center gap-1.5", provider === id ? "bg-[#D5FF40] text-[#0A0B0E]" : "text-[#9BA1B2] hover:text-white")}>
              {id === "happy" ? <Zap className="size-3" /> : <Camera className="size-3" />} {label}
            </button>
          ))}
        </div>
        <p className="text-[10.5px] text-[#9EA3B5] leading-snug">
          {provider === "happy" ? "Happy AI re-creates the selected video slice with cinematic motion while preserving the source performance." : "Maya AI re-shoots the active slice with a new background, cinema camera motion, or alternate angle."}
        </p>

        {hasMedia && (
          <div className="rounded-lg border border-[#D5FF40]/20 bg-[#D5FF40]/[0.06] px-2.5 py-2 text-[10px] leading-snug text-[#BEC4D3]">
            Both engines use the playhead as the start: <strong className="text-[#D5FF40]">{playheadSec.toFixed(1)}s–{rangeEnd.toFixed(1)}s</strong> ({Math.max(0, rangeEnd - playheadSec).toFixed(1)}s).
          </div>
        )}

        <div className={cn("grid grid-cols-3 gap-1 rounded-xl bg-[#0B0D14] p-1 border border-white/[0.07]", provider === "happy" && "opacity-70")}>
          {(
            [
              { id: "background", label: "Background" },
              { id: "camera", label: "Camera" },
              { id: "multi_angle", label: "Angles" },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setMayaMode(cat.id)}
              disabled={provider === "happy"}
              className={cn(
                "py-1 rounded-lg text-[10px] font-bold transition cursor-pointer",
                mayaMode === cat.id
                  ? "bg-[#D5FF40] text-[#0A0B0E]"
                  : "text-[#9BA1B2] hover:text-white"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Quality + Smooth 4s-15s Duration Scrubber */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0B0D14] p-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#131724] p-0.5">
              {(["720p", "1080p"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setMayaRes(r)}
                  className={cn(
                    "px-2 py-0.5 rounded-md mono text-[9.5px] font-bold transition cursor-pointer",
                    mayaRes === r ? "bg-white text-[#0A0B0E]" : "text-[#8E93A4] hover:text-white"
                  )}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1">
              <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#131724] p-0.5">
                {[5, 10, 15].map((presetSec) => (
                  <button
                    key={presetSec}
                    type="button"
                    onClick={() => setMayaDur(presetSec)}
                    className={cn(
                      "px-1.5 py-0.5 rounded-md mono text-[9px] font-bold transition cursor-pointer",
                      mayaDur === presetSec
                        ? "bg-[#00FF87] text-[#0A0B0E]"
                        : "text-[#8E93A4] hover:text-white"
                    )}
                  >
                    {presetSec}s
                  </button>
                ))}
              </div>
              <span className="rounded-md border border-[#D5FF40]/40 bg-[#D5FF40]/15 px-1.5 py-0.5 mono tabular-nums text-[9.5px] font-extrabold text-[#D5FF40]">
                {mayaDur}s
              </span>
            </div>
          </div>

          <input
            type="range"
            min={5}
            max={15}
            step={1}
            aria-label="Maya AI clip duration in seconds"
            value={mayaDur}
            onChange={(e) => setMayaDur(Number(e.target.value))}
            className="w-full accent-[#D5FF40] cursor-pointer"
          />

          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-0.5">
          {[5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((sec) => {
              const active = mayaDur === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setMayaDur(sec)}
                  className={cn(
                    "shrink-0 min-w-[26px] py-0.5 rounded-md mono tabular-nums text-[9.5px] font-bold transition cursor-pointer",
                    active
                      ? "bg-[#D5FF40] text-[#0A0B0E] shadow-[0_0_10px_rgba(213,255,64,0.3)]"
                      : "bg-[#151926] text-[#8E93A4] hover:text-white border border-white/[0.06]"
                  )}
                >
                  {sec}s
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#D5FF40]/20 bg-[#D5FF40]/[0.05] px-2.5 py-2 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className="font-bold uppercase tracking-wide text-[#AEB4C3]">Main Shorts balance</span>
            <span className="mono tabular-nums font-extrabold text-[#D5FF40]">
              {balanceLoading ? "Refreshing..." : `${formatShorts(shotsBalance)} ⚡`}
            </span>
          </div>
          {provider === "maya" ? (
            <>
              <div className="flex items-center justify-between gap-2 text-[9.5px] text-[#BEC4D3]">
                <span>Maya {mayaRes} · {mayaRate} ⚡/sec · {mayaDur}s shot</span>
                <span className="mono shrink-0 font-bold text-white">{mayaQuote} ⚡</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[9px] text-[#858B9C]">
                <span>About {Math.floor(shotsBalance / mayaRate)}s available at {mayaRes}</span>
                <span className="shrink-0">After shot: {formatShorts(Math.max(0, shotsBalance - mayaQuote))} ⚡</span>
              </div>
              {insufficientMayaBalance && (
                <div className="text-[9.5px] font-semibold text-[#FF8A9E]">
                  Need {mayaQuote} ⚡ for this shot; your balance is {formatShorts(shotsBalance)} ⚡.
                </div>
              )}
            </>
          ) : (
            <div className="text-[9.5px] text-[#BEC4D3]">
              {happyQuoteLoading
                ? "Calculating Happy AI shot cost..."
                : happyQuote !== null
                  ? `Happy AI estimate: ${happyQuote} ⚡ · after this shot: ${formatShorts(Math.max(0, shotsBalance - happyQuote))} ⚡`
                  : "Sign in and upload media to calculate the Happy AI shot cost."}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <textarea
            rows={2}
            value={mayaPrompt}
            onChange={(e) => setMayaPrompt(e.target.value)}
            placeholder="Describe custom background, camera move, or angle..."
            className="w-full rounded-xl border border-white/[0.1] bg-[#0B0D14] px-2.5 py-2 text-[11px] text-white placeholder:text-[#666B7A] focus:border-[#D5FF40] focus:outline-none resize-none"
          />
          <button
            type="button"
            disabled={!hasMedia || !mayaPrompt.trim() || Boolean(activeJob?.active) || (provider === "happy" ? !onRunHappyVideoEdit : !onRunMayaVideoEdit || balanceLoading || insufficientMayaBalance)}
            onClick={() =>
              provider === "happy"
                ? onRunHappyVideoEdit?.({ model: "happywan-prime", prompt: mayaPrompt.trim(), label: mayaPrompt.trim().slice(0, 20), resolution: mayaRes, durationSec: mayaDur })
                : onRunMayaVideoEdit?.({ prompt: mayaPrompt.trim(), label: mayaPrompt.trim().slice(0, 20), mode: mayaMode, resolution: mayaRes, durationSec: mayaDur })
            }
            className="w-full py-2 rounded-xl border border-[#F0FF9E]/75 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] text-[#0A0B0E] text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_0_#597505] hover:brightness-105 disabled:opacity-40 cursor-pointer"
          >
            {activeJob?.active ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>{activeJob.statusText}</span>
              </>
            ) : (
              <>
                <Sparkles className="size-3.5" />
                <span>Generate with {provider === "happy" ? "Happy AI" : "Maya AI"} ({mayaDur}s){currentQuote !== null && ` · ${currentQuote} ⚡`}</span>
              </>
            )}
          </button>
          <p className="text-[9.5px] text-[#777D8E] text-center">
            {provider === "happy"
              ? happyQuoteLoading
                ? "Calculating Happy AI credits for this source…"
                : happyQuote
                ? `Happy AI estimate: ${happyQuote} credits · charged when generation starts`
                : "Sign in and upload media to calculate Happy AI credits"
              : `Maya ${mayaRes} is ${mayaRate} ⚡ per second · ${mayaQuote} ⚡ total · charged from the main balance when generation starts`}
          </p>
        </div>

        {activeJob?.error && (
          <div className="rounded-xl border border-[#FF3B5C]/40 bg-[#FF3B5C]/10 px-2.5 py-1.5 text-[10.5px] text-[#FF8A9E]">
            {activeJob.error}
          </div>
        )}

        <div className="space-y-1.5 pt-1">
          {MAYA_EDIT_PRESETS[mayaMode].map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={provider === "happy" || !hasMedia || Boolean(activeJob?.active) || !onRunMayaVideoEdit || balanceLoading || insufficientMayaBalance}
              onClick={() =>
                onRunMayaVideoEdit?.({
                  prompt: preset.prompt,
                  label: preset.label,
                  mode: mayaMode,
                  resolution: mayaRes,
                  durationSec: mayaDur,
                })
              }
              className="w-full rounded-xl border border-white/[0.08] bg-[#151924] hover:border-[#D5FF40]/60 p-2.5 text-left disabled:opacity-40 transition cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-white group-hover:text-[#D5FF40] truncate">
                  {preset.label}
                </span>
                <span className="mono text-[9.5px] font-bold text-[#00FF87] shrink-0">
                  Run · {mayaQuote} ⚡
                </span>
              </div>
              <p className="text-[10px] text-[#8E93A4] leading-snug mt-0.5">
                {preset.desc}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
        <label
          htmlFor="edit-table-frame-backdrop"
          className="block text-[10.5px] font-bold text-[#9EA3B5]"
        >
          Frame Backdrop Color (Optional)
        </label>
        <select
          id="edit-table-frame-backdrop"
          disabled={!hasMedia}
          value={activeBgPreset}
          onChange={(e) => onApplySamBgPreset(e.target.value as SamBgPresetId)}
          className="w-full h-9 rounded-xl border border-white/[0.1] bg-[#141824] px-2.5 text-xs font-semibold text-white focus:border-[#D5FF40] focus:outline-none disabled:opacity-40 cursor-pointer"
        >
          {BACKDROP_COLORS.map((bg) => (
            <option key={bg.id} value={bg.id} className="bg-[#12151E] text-white">
              {bg.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
