import { videoTarget, videoSegments } from "./videoTarget";
"use client";

import React from "react";
import { Camera, ChevronDown, Loader2, Sparkles } from "lucide-react";
import { cn } from "../../../../lib/utils";
import { getApiUrl } from "../../../../config/apiConfig";
import { EDIT_TABLE_MAYA_SHORTS_PER_SECOND, editTableMayaCredits } from "../../../../config/vivixVideo";
import { useAppStore } from "../../../../store";
import type { ComputedTimelineClip, PinpointRange, SamBgPresetId } from "./editTableTypes";
import "./editTableGlass.css";

export interface MayaEditRequest {
  prompt: string;
  label: string;
  mode: "background" | "camera" | "multi_angle";
  resolution: "720p" | "1080p";
  durationSec: number;
  startSec?: number;
  endSec?: number;
}

export interface MayaJobState {
  active: boolean;
  label?: string;
  statusText: string;
  error?: string | null;
}

export interface HappyEditRequest extends Omit<MayaEditRequest, "mode"> {
  model: "magi-2" | "happywan-prime" | "happywan-standard";
  sourceSegments: Array<{ startSec: number; endSec: number; playbackRate: number }>;
  sourceDurationSec: number;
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

function buildMayaPrompt(editInstruction: string) {
  return [
    `EDIT: ${editInstruction.trim()}`,
    "REFERENCE: Use the selected source video. Continue the same shot and performance.",
    "KEEP EXACTLY: Identity, face, hair, skin tone, proportions, wardrobe, expressions, gestures, speech, lip sync, original timing and source audio.",
    "MATCH: Preserve the source foreground, lighting and exposure. Match the requested background to its perspective and light direction.",
    "CAMERA: Lock the source framing, lens and position. Apply only the requested scene change.",
    "AVOID: Identity drift, distorted hands, flicker, extra people, added text or logos, unrequested movement or cuts.",
  ].join("\n");
}

interface EditTableMayaPanelProps {
  hasMedia: boolean;
  activeBgPreset: SamBgPresetId;
  onApplySamBgPreset: (preset: SamBgPresetId, imageUrl?: string) => void;
  onRunMayaVideoEdit?: (req: MayaEditRequest) => void;
  mayaJob?: MayaJobState | null;
  onRunHappyVideoEdit?: (req: HappyEditRequest) => void;
  happyJob?: MayaJobState | null;
  sourceVideoUrl?: string | null;
  selectedClip?: ComputedTimelineClip | null;
  timelineClips?: ComputedTimelineClip[];
  timelineDuration?: number;
  inputVideoDuration?: number;
  playheadSec: number;
  selectedRange?: PinpointRange | null;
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
  selectedClip = null,
  timelineClips = [],
  inputVideoDuration = 0,
  timelineDuration = inputVideoDuration,
  playheadSec,
  selectedRange = null,
}: EditTableMayaPanelProps) {
  const userProfile = useAppStore((s: any) => s.userProfile);
  const shotsBalance = useAppStore((s: any) => Number(s.userShorts) || 0);
  const fetchBalance = useAppStore((s: any) => s.fetchBalance);
  const isAdmin = useAppStore((s: any) => Boolean(s.isAdmin))
    || userProfile?.role === "admin"
    || userProfile?.email === "premspaw@gmail.com";
  const [provider, setProvider] = React.useState<"maya" | "magi-2" | "happywan-standard" | "happywan-prime">("maya");
  const isApiProvider = provider !== "maya";
  const apiModelLabel = provider === "magi-2"
    ? "Magic 2"
    : provider === "happywan-standard" ? "HappyWan Standard" : "HappyWan Prime";
  const [mayaPrompt, setMayaPrompt] = React.useState("");
  const [mayaRes, setMayaRes] = React.useState<"720p" | "1080p">("720p");
  const [mayaDur, setMayaDur] = React.useState<number>(5);
  const [happyQuote, setHappyQuote] = React.useState<number | null>(null);
  const [happyQuoteReferenceSeconds, setHappyQuoteReferenceSeconds] = React.useState(0);
  const [happyQuoteLoading, setHappyQuoteLoading] = React.useState(false);
  const [balanceLoading, setBalanceLoading] = React.useState(false);

  const hasSelectedRange = Boolean(selectedRange && selectedRange.end > selectedRange.start);
  const target = videoTarget(selectedRange, selectedClip, playheadSec, timelineDuration, mayaDur);
  const { start: rangeStart, end: rangeEnd, outputSeconds: effectiveMayaDuration } = target;
  const effectiveHappyDuration = effectiveMayaDuration;
  const happyReferenceSegments = React.useMemo(
    () => videoSegments(timelineClips, rangeStart, rangeEnd),
    [timelineClips, rangeStart, rangeEnd]
  );
  const happyReferenceDuration = happyReferenceSegments.reduce(
    (sum, segment) => sum + (segment.endSec - segment.startSec) / segment.playbackRate,
    0
  );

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
    if (!isApiProvider || !sourceVideoUrl || !hasMedia || happyReferenceSegments.length === 0) {
      setHappyQuote(null);
      setHappyQuoteReferenceSeconds(0);
      return;
    }
    setHappyQuote(null);
    setHappyQuoteReferenceSeconds(0);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setHappyQuoteLoading(true);
      try {
        const response = await fetch(getApiUrl("/api/magi2/quote"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            model: provider,
            duration: effectiveHappyDuration,
            resolution: mayaRes,
            videos: [{ url: sourceVideoUrl, duration: happyReferenceDuration }],
            inputVideoDuration: happyReferenceDuration,
            purpose: "edit_table",
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (controller.signal.aborted) return;
        if (response.ok) {
          setHappyQuote(Number(data?.quote?.credits) || null);
          setHappyQuoteReferenceSeconds(Number(data?.quote?.referenceSeconds) || 0);
        } else {
          setHappyQuote(null);
          setHappyQuoteReferenceSeconds(0);
        }
      } catch {
        if (!controller.signal.aborted) {
          setHappyQuote(null);
          setHappyQuoteReferenceSeconds(0);
        }
      } finally {
        if (!controller.signal.aborted) setHappyQuoteLoading(false);
      }
    }, 260);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [provider, isApiProvider, sourceVideoUrl, hasMedia, effectiveHappyDuration, mayaRes, happyReferenceSegments, happyReferenceDuration]);

  const activeJob = isApiProvider ? happyJob : mayaJob;
  const mayaRate = EDIT_TABLE_MAYA_SHORTS_PER_SECOND[mayaRes];
  const mayaQuote = editTableMayaCredits(mayaRes, effectiveMayaDuration);
  const currentQuote = provider === "maya" ? mayaQuote : happyQuote;
  const insufficientMayaBalance = provider === "maya"
    && Boolean(userProfile?.id)
    && !isAdmin
    && !balanceLoading
    && shotsBalance < mayaQuote;
  const formatShorts = (amount: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(amount);

  return (
    <div className="edit-ai-glass space-y-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Camera className="size-3.5 text-[#D5FF40]" />
            <span className="text-[11.5px] font-extrabold text-white">
              AI Video Edit
            </span>
          </div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="edit-ai-provider" className="text-[10px] font-semibold text-[#C0C2B8]">Video Model</label>
          <div className="relative">
            <select id="edit-ai-provider" value={provider}
              onChange={(event) => setProvider(event.target.value as "maya" | "magi-2" | "happywan-standard" | "happywan-prime")}
              disabled={Boolean(mayaJob?.active || happyJob?.active)}
              className="edit-glass-select w-full appearance-none rounded-xl px-3 py-2.5 pr-9 text-xs font-semibold text-white disabled:opacity-50">
              <option value="maya">Maya AI</option>
              <option value="magi-2">Magic 2</option>
              <option value="happywan-standard">HappyWan Standard</option>
              <option value="happywan-prime">HappyWan Prime</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3 size-3.5 text-[#D5FF40]" />
          </div>
        </div>
        <p className="text-[10.5px] text-[#9EA3B5] leading-snug">
          {isApiProvider ? `${apiModelLabel} re-creates the selected video slice from your prompt.` : "Describe a scene change for the selected range. Use the timeline for camera motion."}
        </p>

        {hasMedia && (
          <div className="rounded-lg border border-[#D5FF40]/20 bg-[#D5FF40]/[0.06] px-2.5 py-2 text-[10px] leading-snug text-[#BEC4D3]">
            <strong className="block truncate text-white">{hasSelectedRange ? "Selected range" : selectedClip?.label || "From playhead"}</strong>
            Replace <strong className="text-[#D5FF40]">{rangeStart.toFixed(2)}s to {rangeEnd.toFixed(2)}s</strong> only. Original audio stays in sync.
            {target.truncated && " Only the first 15 seconds fit. Mark a range for a different section."}
            {rangeEnd - rangeStart < 5 && " The 5-second minimum applies to generation only."}
            {isApiProvider && happyReferenceDuration < 2 && " Select at least 2 seconds for this model."}
          </div>
        )}

        {/* Quality and duration */}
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
              <span className="rounded-md border border-[#D5FF40]/40 bg-[#D5FF40]/15 px-1.5 py-0.5 mono tabular-nums text-[9.5px] font-extrabold text-[#D5FF40]">
                {effectiveMayaDuration}s
              </span>
            </div>
          </div>

          <input
            type="range"
            min={5}
            max={15}
            step={1}
            aria-label="AI video duration in seconds"
            value={effectiveMayaDuration}
            disabled={hasSelectedRange || Boolean(selectedClip)}
            onChange={(e) => setMayaDur(Number(e.target.value))}
            className="w-full accent-[#D5FF40] cursor-pointer"
          />


        </div>

        <div className="rounded-xl border border-[#D5FF40]/20 bg-[#D5FF40]/[0.05] px-2.5 py-2 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className="font-bold uppercase tracking-wide text-[#AEB4C3]">Main Coins balance</span>
            <span className="mono tabular-nums font-extrabold text-[#D5FF40]">
              {balanceLoading ? "Refreshing..." : `${formatShorts(shotsBalance)} ⚡`}
            </span>
          </div>
          {provider === "maya" ? (
            <>
              <div className="flex items-center justify-between gap-2 text-[9.5px] text-[#BEC4D3]">
                <span>Maya {mayaRes} · {mayaRate} ⚡/sec · {effectiveMayaDuration}s shot</span>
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
                ? `Calculating ${apiModelLabel} shot cost...`
                : happyQuote !== null
                  ? `${apiModelLabel} estimate: ${happyQuote} ⚡ · after this shot: ${formatShorts(Math.max(0, shotsBalance - happyQuote))} ⚡`
                  : `Sign in and upload media to calculate the ${apiModelLabel} shot cost.`}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <textarea
            aria-label="Describe the video edit"
            rows={3}
            value={mayaPrompt}
            onChange={(e) => setMayaPrompt(e.target.value)}
            placeholder="Describe the change you want; the source performance and timing are preserved..."
            className="w-full rounded-xl border border-white/[0.1] bg-[#0B0D14] px-2.5 py-2 text-[11px] text-white placeholder:text-[#666B7A] focus:border-[#D5FF40] focus:outline-none resize-none"
          />
          <button data-zl-action="generate"
            type="button"
            disabled={!hasMedia || !happyReferenceSegments.length || (isApiProvider && happyReferenceDuration < 2) || !mayaPrompt.trim() || Boolean(activeJob?.active) || (isApiProvider ? (!onRunHappyVideoEdit || happyReferenceSegments.length === 0) : !onRunMayaVideoEdit || balanceLoading || insufficientMayaBalance)}
            onClick={() => {
              if (isApiProvider) {
                onRunHappyVideoEdit?.({
                  model: provider,
                  prompt: mayaPrompt.trim(),
                  label: mayaPrompt.trim().slice(0, 20),
                  resolution: mayaRes,
                  durationSec: effectiveHappyDuration,
                  startSec: rangeStart, endSec: rangeEnd,
                  sourceSegments: happyReferenceSegments,
                  sourceDurationSec: happyReferenceDuration,
                });
                return;
              }
              onRunMayaVideoEdit?.({
                prompt: buildMayaPrompt(mayaPrompt),
                label: mayaPrompt.trim().slice(0, 20),
                mode: "background",
                resolution: mayaRes,
                durationSec: effectiveMayaDuration,
                startSec: rangeStart, endSec: rangeEnd,
              });
            }}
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
                <span>Generate with {isApiProvider ? apiModelLabel : "Maya AI"} ({effectiveMayaDuration}s){currentQuote !== null && ` · ${currentQuote} credits`}</span>
              </>
            )}
          </button>
          <p className="text-[9.5px] text-[#777D8E] text-center">
            {isApiProvider
              ? happyQuoteLoading
                ? `Calculating ${apiModelLabel} credits for this source…`
                : happyQuote
                ? `${apiModelLabel} estimate: ${happyQuote} credits · charged when generation starts`
                : `Sign in and upload media to calculate ${apiModelLabel} credits`
              : `Maya ${mayaRes} is ${mayaRate} ⚡ per second · ${mayaQuote} ⚡ total · charged from the main balance when generation starts`}
          </p>
          {isApiProvider && happyQuote !== null && (
            <p className="text-[9px] text-[#858B9C] text-center">
              {provider === "magi-2"
                ? mayaRes === "720p"
                  ? `Magic 2 720p: ${effectiveHappyDuration}s output + ${happyQuoteReferenceSeconds}s source (5/3 output minimum); +5% included.`
                  : `Magic 2 1080p: ${effectiveHappyDuration}s output only; +5% included.`
                : `Cinema rate x ${effectiveHappyDuration}s output, plus 5% EditTable increase.`}
            </p>
          )}
        </div>

        {activeJob?.error && (
          <div className="rounded-xl border border-[#FF3B5C]/40 bg-[#FF3B5C]/10 px-2.5 py-1.5 text-[10.5px] text-[#FF8A9E]">
            {activeJob.error}
          </div>
        )}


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
