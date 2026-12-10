"use client";

import React, { useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { cn } from "../../../../lib/utils";
import { getApiUrl } from "../../../../config/apiConfig";
import {
  Icon3DBackdrop,
  Icon3DCaptions,
  Icon3DClapper,
  Icon3DMotionCube,
} from "../../components/SketchDirectorIcons";
import { ensureGoogleFontsLoaded } from "../../lib/captions/styles";
import MotionTemplateSampleCard from "./MotionTemplateSampleCard";
import EditTableMotionSuggestions from "./EditTableMotionSuggestions";
import EditTableCaptionsPanel from "./EditTableCaptionsPanel";
import EditTableMayaPanel, {
  type MayaEditRequest,
  type MayaJobState,
  type HappyEditRequest,
} from "./EditTableMayaPanel";
import type { MotionSuggestion } from "./editTableMotionMatcher";
import {
  type AnimationTemplateId,
  type CameraStylePresetId,
  type CapsuleMotionTelemetry,
  type CaptionStyleId,
  type EditedCaptionWord,
  type PinpointRange,
  type SamBgPresetId,
  type SourceClipMeta,
  formatTimecode,
} from "./editTableTypes";

export type LeftDrawerTab = "clips" | "captions" | "motion" | "backdrop" | "history";

export type HtmlOverlayTemplateId = "minimal_edu" | "chalkboard_edu" | "illustrated_card";

export type { MayaEditRequest, MayaJobState, HappyEditRequest };

interface EditTableLeftDrawerProps {
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  activeTab: LeftDrawerTab;
  onChangeTab: (tab: LeftDrawerTab) => void;
  hasMedia: boolean;
  sourceClips: SourceClipMeta[];
  capsuleMotion: CapsuleMotionTelemetry | null;
  editedWords: EditedCaptionWord[];
  playheadSec: number;
  selectedRange: PinpointRange | null;
  onSeekTo: (sec: number) => void;
  recipeControl?: React.ReactNode;
  onAddToLibrary: (files: File[]) => void;
  onLoadExistingRun: (runId: string) => void;
  localRawClips: Array<{ id: string; name: string; duration: number }>;
  onPlaceLocalClip: (clipId: string) => void;
  onDiscardLibraryClip: (sourceClipId: string) => void;
  libraryRefreshKey: number;
  isLibraryUploading: boolean;
  libraryUploadText: string;
  isIngesting: boolean;
  currentUserId: string;
  currentRunId: string | null;
  activeSourceIds: string[];
  onDeleteSourceClip: (sourceId: string) => void;
  onClearAllMedia: () => void;
  onPickBestTakes: () => void;
  onPinpointCutRange: (startSec: number, endSec: number, reason: string) => void;
  onAddTemplateAnimation: (template: AnimationTemplateId, headline: string, metric: string) => void;
  motionSuggestions: MotionSuggestion[];
  onApplySuggestion: (s: MotionSuggestion) => void;
  onApplyAllSuggestions: () => void;
  onApplySamBgPreset: (preset: SamBgPresetId) => void;
  activeBgPreset: SamBgPresetId;
  captionsEnabled: boolean;
  onSyncAudioCaptions: () => void;
  audioSyncComplete: boolean;
  isSyncingAudio: boolean;
  audioSyncStatus: string;
  onToggleCaptions: () => void;
  captionStyle: CaptionStyleId;
  onChangeCaptionStyle: (style: CaptionStyleId) => void;
  captionSizeScale: number;
  onChangeCaptionSizeScale: (scale: number) => void;
  captionYPercent: number;
  onChangeCaptionYPercent: (yPct: number) => void;
  burnSubtitlesOnExport: boolean;
  onToggleBurnSubtitles: () => void;
  onRunMayaVideoEdit?: (req: MayaEditRequest) => void;
  mayaJob?: MayaJobState | null;
  onRunHappyVideoEdit?: (req: HappyEditRequest) => void;
  happyJob?: MayaJobState | null;
  sourceVideoUrl?: string | null;
  inputVideoDuration?: number;
  onGenerateHtmlOverlays?: (opts: {
    templateId: HtmlOverlayTemplateId;
    mode: "full" | "beat";
    userInstruction?: string;
  }) => void;
  isGeneratingOverlays?: boolean;
  onApplyCameraPreset?: (preset: CameraStylePresetId) => void;
}

const THREE_3D_ANIMATIONS: Array<{
  id: AnimationTemplateId;
  title: string;
  desc: string;
  headline: string;
  metric: string;
  badge: string;
}> = [
  {
    id: "three_3d_bars",
    title: "3D Rising Bars",
    desc: "Metallic 3D pillars grow with studio reflections",
    headline: "REVENUE GROWTH",
    metric: "+3.4X",
    badge: "3D CHART",
  },
  {
    id: "three_gold_badge",
    title: "3D Gold Emblem",
    desc: "Spinning beveled gold coin with neon orbit ring",
    headline: "TOP RESULT",
    metric: "#1",
    badge: "3D GOLD",
  },
  {
    id: "three_titanium_card",
    title: "3D Titanium Plaque",
    desc: "Floating brushed-metal 3D stat plaque",
    headline: "RETENTION LIFT",
    metric: "94%",
    badge: "3D CARD",
  },
  {
    id: "three_orbit_rings",
    title: "3D Gyro Orbit",
    desc: "Dual 3D rings with floating light particles",
    headline: "CORE SYSTEM",
    metric: "LIVE",
    badge: "3D ORBIT",
  },
];

const MOTION_2D_CARDS: Array<{
  id: AnimationTemplateId;
  title: string;
  desc: string;
  headline: string;
  metric: string;
}> = [
  { id: "callout_pill", title: "Key Highlight", desc: "Clean floating headline badge", headline: "KEY TAKEAWAY", metric: "NOTE" },
  { id: "growth_chart", title: "2D Bar Graph", desc: "Animated 5-bar progress card", headline: "FAST GROWTH", metric: "+3.4x" },
  { id: "metric_counter", title: "Stat Badge", desc: "Bold number callout card", headline: "TOP RESULT", metric: "94%" },
  { id: "checklist", title: "3-Step Checklist", desc: "Sequential checkmarks reveal", headline: "QUICK STEPS", metric: "3/3" },
];

const Z_ANIMATOR_OVERLAY_TEMPLATES: Array<{
  id: HtmlOverlayTemplateId;
  title: string;
  badge: string;
  desc: string;
}> = [
  {
    id: "minimal_edu",
    title: "Paper Card",
    badge: "EDITORIAL",
    desc: "Warm ivory paper cards with orange highlighter sweeps, live counters, charts & checklists.",
  },
  {
    id: "chalkboard_edu",
    title: "Manim Studio",
    badge: "EXPLAINER",
    desc: "3Blue1Brown-style animated geometry, smooth vector curves, axes & step-by-step diagrams.",
  },
  {
    id: "illustrated_card",
    title: "Story Art",
    badge: "VISUAL",
    desc: "Bespoke illustrated scene cards framed cleanly over your key speaking moments.",
  },
];

const DRAWER_NAV_ITEMS: Array<{ id: LeftDrawerTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "clips", label: "Clips", icon: Icon3DClapper },
  { id: "motion", label: "Motion", icon: Icon3DMotionCube },
  { id: "captions", label: "Captions", icon: Icon3DCaptions },
  { id: "backdrop", label: "Maya AI", icon: Icon3DBackdrop },
  { id: "history", label: "History", icon: Clock3 },
];

export default function EditTableLeftDrawer({
  isOpen,
  onToggleOpen,
  activeTab,
  onChangeTab,
  hasMedia,
  sourceClips,
  capsuleMotion,
  editedWords,
  playheadSec,
  selectedRange,
  onSeekTo,
  recipeControl,
  onAddToLibrary,
  onLoadExistingRun,
  localRawClips,
  onPlaceLocalClip,
  onDiscardLibraryClip,
  libraryRefreshKey,
  isLibraryUploading,
  libraryUploadText,
  isIngesting,
  currentUserId,
  currentRunId,
  activeSourceIds,
  onDeleteSourceClip,
  onClearAllMedia,
  onPickBestTakes,
  onPinpointCutRange,
  onAddTemplateAnimation,
  motionSuggestions,
  onApplySuggestion,
  onApplyAllSuggestions,
  onApplySamBgPreset,
  activeBgPreset,
  captionsEnabled,
  onSyncAudioCaptions,
  audioSyncComplete,
  isSyncingAudio,
  audioSyncStatus,
  onToggleCaptions,
  captionStyle,
  onChangeCaptionStyle,
  captionSizeScale,
  onChangeCaptionSizeScale,
  captionYPercent,
  onChangeCaptionYPercent,
  burnSubtitlesOnExport,
  onToggleBurnSubtitles,
  onRunMayaVideoEdit,
  mayaJob = null,
  onRunHappyVideoEdit,
  happyJob = null,
  sourceVideoUrl = null,
  inputVideoDuration = 0,
  onGenerateHtmlOverlays,
  isGeneratingOverlays = false,
  onApplyCameraPreset,
}: EditTableLeftDrawerProps) {
  const [selectedEduTemplate, setSelectedEduTemplate] = React.useState<HtmlOverlayTemplateId>("minimal_edu");
  const [overlayNote, setOverlayNote] = React.useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [historyRuns, setHistoryRuns] = React.useState<Array<{
    runId: string;
    name: string;
    updatedAt: string;
    duration: number;
  }>>([]);
  const [historyError, setHistoryError] = React.useState("");

  React.useEffect(() => {
    if (activeTab !== "history") return;
    let cancelled = false;
    fetch(getApiUrl(`/api/edit-table/history?userId=${encodeURIComponent(currentUserId)}`), { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Could not load history.");
        if (!cancelled) {
          setHistoryRuns(Array.isArray(data.runs) ? data.runs : []);
          setHistoryError("");
        }
      })
      .catch((err) => { if (!cancelled) setHistoryError(err?.message || "Could not load history."); });
    return () => { cancelled = true; };
  }, [activeTab, libraryRefreshKey, currentUserId]);

  React.useEffect(() => {
    ensureGoogleFontsLoaded();
  }, []);

  // COLLAPSED STATE: Slim 58px 3D Icon Rail so Timeline & Stage expand across full width!
  if (!isOpen) {
    return (
      <aside
        aria-label="Collapsed Tools Rail"
        className="hidden md:flex w-[58px] shrink-0 border-r border-white/[0.08] bg-[#11131B] flex-col items-center py-2.5 gap-2 h-full"
      >
        <button
          type="button"
          title="Expand Tools Drawer"
          aria-label="Expand Tools Drawer"
          onClick={() => onToggleOpen(true)}
          className="size-8 rounded-xl border border-white/[0.1] bg-[#191D29] hover:border-[#D5FF40]/55 text-[#C0C2B8] hover:text-white grid place-items-center transition cursor-pointer"
        >
          <ChevronRight className="size-4" />
        </button>

        <div className="w-7 h-px bg-white/[0.08] my-0.5" />

        {DRAWER_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isAct = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              onClick={() => {
                onChangeTab(item.id);
                onToggleOpen(true);
              }}
              className={cn(
                "w-12 py-2 rounded-xl flex flex-col items-center gap-1 text-[9.5px] font-bold transition cursor-pointer",
                isAct
                  ? "border border-[#D5FF40]/65 bg-gradient-to-b from-[#23293A] to-[#141824] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_0_#090B10]"
                  : "border border-transparent text-[#9BA1B2] hover:text-white hover:bg-white/[0.05]"
              )}
            >
              <Icon className="size-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>
    );
  }

  return (
    <aside
      aria-label="Clips, Motion Animations, Caption Studio, and Backdrop"
      className="hidden md:flex md:w-[276px] xl:w-[292px] shrink-0 border-r border-white/[0.08] bg-gradient-to-b from-[#141722] to-[#0E1017] flex-col h-full min-h-0 transition-all"
    >
      <input
        ref={fileRef}
        type="file"
        accept="video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length > 0) onAddToLibrary(files.slice(0, 5));
          e.target.value = "";
        }}
      />

      {/* Top Drawer Bar: 4 Colored 3D Icon Tabs + Single Collapse Chevron */}
      <div className="p-2 border-b border-white/[0.08] bg-[#11131B] flex items-center gap-1.5 shrink-0 min-w-0">
        <div className="flex-1 min-w-0 flex gap-1 overflow-x-auto scrollbar-none">
          {DRAWER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={cn(
                  "shrink-0 min-w-[52px] py-1.5 px-1 rounded-xl text-[10.5px] font-extrabold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer",
                  active
                    ? "border border-[#D5FF40]/75 bg-gradient-to-b from-[#23293A] to-[#141824] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_0_#090B10]"
                    : "border border-transparent text-[#9BA1B2] hover:text-white hover:bg-white/[0.05]"
                )}
              >
                <Icon className="size-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          title="Collapse Drawer for Wider Timeline"
          aria-label="Collapse Drawer"
          onClick={() => onToggleOpen(false)}
          className="size-8 rounded-xl border border-white/[0.08] bg-[#181C28] hover:border-[#D5FF40]/50 text-[#C0C2B8] hover:text-white grid place-items-center shrink-0 cursor-pointer"
        >
          <ChevronLeft className="size-4" />
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {activeTab === "history" && (
          <section className="space-y-2">
            <div><h3 className="text-xs font-extrabold text-white">Recent footage</h3><p className="mt-1 text-[10px] leading-relaxed text-[#8E93A4]">Click a saved Edit Table run to load its footage and timeline.</p></div>
            {historyError && <p className="rounded-lg border border-red-400/20 bg-red-400/5 p-2 text-[10px] text-red-300">{historyError}</p>}
            {!historyError && historyRuns.length === 0 && <p className="rounded-xl border border-white/[0.08] bg-[#0B0D13] p-3 text-[10px] text-[#8E93A4]">No saved footage found on this server yet.</p>}
            {historyRuns.map((run) => <button key={run.runId} type="button" onClick={() => onLoadExistingRun(run.runId)} className="w-full rounded-xl border border-white/[0.08] bg-[#11151F] p-2.5 text-left hover:border-[#D5FF40]/45"><span className="block truncate text-[11px] font-bold text-white">{run.name || "Edited footage"}</span><span className="mt-1 block text-[9px] text-[#8E93A4]">{run.duration ? `${Math.round(run.duration)} sec` : "Video"} · {new Date(run.updatedAt).toLocaleString()}</span></button>)}
          </section>
        )}
        {activeTab === "clips" && (
          <>
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[11px] font-bold tracking-tight text-white">Local raw clips ({localRawClips.length}/5)</h3>
                  <p className="mt-0.5 text-[9px] leading-snug text-[#8E93A4]">Keep clips here as local references. Drag one onto the stage to put it on the timeline.</p>
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={isLibraryUploading || isIngesting || localRawClips.length >= 5}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.12] bg-[#1A1E2B] hover:border-[#D5FF40]/50 px-2 py-1.5 text-[10px] font-bold text-[#D5FF40] disabled:opacity-50 cursor-pointer"
                >
                  {isLibraryUploading ? <Loader2 className="size-3 animate-spin" /> : <Plus className="size-3" />}
                  <span>{isLibraryUploading ? "Reading…" : "Add clips"}</span>
                </button>
              </div>
              {isLibraryUploading && <p className="text-[9px] text-[#D5FF40]">{libraryUploadText || "Reading raw clips…"}</p>}
              {localRawClips.length === 0 && (
                <div className="rounded-xl border border-dashed border-white/[0.12] bg-[#0B0D13] p-3 text-center text-[10px] leading-relaxed text-[#8E93A4]">
                  Add local raw clips here, or choose a file on the center stage to put it directly on the timeline.
                </div>
              )}
              <div className="space-y-1.5">
                {localRawClips.map((clip) => (
                    <div key={clip.id} draggable={!isIngesting} onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "copy";
                      event.dataTransfer.setData("application/x-zeroedits-raw-clip", clip.id);
                    }} className="rounded-xl border border-white/[0.08] bg-[#11151F] p-2.5 cursor-grab active:cursor-grabbing">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-[10px] font-semibold text-white">{clip.name || "Raw clip"}</div>
                          <div className="mt-0.5 text-[9px] text-[#8E93A4]">{formatTimecode(clip.duration)}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPlaceLocalClip(clip.id)}
                            disabled={isIngesting}
                            title="Add this local clip to the timeline"
                            className="rounded-lg border border-[#D5FF40]/35 bg-[#D5FF40]/10 px-2 py-1.5 text-[9px] font-bold text-[#D5FF40] disabled:cursor-default disabled:opacity-50 cursor-pointer"
                          >
                            Add to timeline
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${clip.name} from raw clip library`}
                            title="Delete this unused raw clip"
                            onClick={() => onDiscardLibraryClip(clip.id)}
                            disabled={isIngesting || isLibraryUploading}
                            className="size-7 rounded-lg border border-[#FF3B5C]/30 bg-[#FF3B5C]/10 text-[#FF3B5C] hover:bg-[#FF3B5C]/20 disabled:opacity-40 grid place-items-center cursor-pointer"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                ))}
              </div>
            </section>

            <section className="space-y-2 border-t border-white/[0.08] pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold tracking-tight text-white">
                  Timeline clips ({activeSourceIds.length}/5)
                </span>
                {activeSourceIds.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearAllMedia}
                    className="rounded-lg border border-[#FF3B5C]/35 bg-[#FF3B5C]/10 hover:bg-[#FF3B5C]/20 px-2 py-1 text-[10px] font-bold text-[#FF3B5C] cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>
              {recipeControl}
              {activeSourceIds.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[#0B0D13] p-4 text-center text-[10px] text-[#8E93A4] leading-relaxed">
                  No clips on the timeline yet. Drop footage onto the center stage or add it from the library above.
                </div>
              ) : (
              <div className="space-y-2">
                {activeSourceIds.length >= 2 && (
                  <button
                    type="button"
                    onClick={onPickBestTakes}
                    className="w-full py-2 rounded-xl border border-[#F0FF9E]/75 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] text-[#0A0B0E] text-[11px] font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_0_#597505] hover:brightness-105 active:translate-y-[1px] transition cursor-pointer"
                  >
                    Auto-Pick Best Takes
                  </button>
                )}
                {sourceClips.filter((clip) => activeSourceIds.includes(clip.id)).map((clip, i) => (
                  <div
                    key={clip.id}
                    className="rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#1A1E2B] to-[#131620] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition hover:border-[#D5FF40]/45"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSeekTo(clip.rawStart)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="mono text-[10px] font-extrabold text-[#D5FF40]">
                            CLIP {i + 1}
                          </span>
                          <span className="mono tabular-nums text-[10px] text-[#C0C2B8]">
                            {formatTimecode(clip.duration)}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs font-semibold text-white truncate">
                          {clip.name}
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={`Delete ${clip.name}`}
                        onClick={() => onDeleteSourceClip(clip.id)}
                        className="size-7 rounded-xl border border-[#FF3B5C]/30 bg-[#FF3B5C]/10 hover:bg-[#FF3B5C] text-[#FF3B5C] hover:text-white grid place-items-center shrink-0 transition cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              )}

            {capsuleMotion && activeSourceIds.length > 0 && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#10131B] p-3 space-y-2">
                <div className="text-[11px] font-bold text-[#00FF87]">
                  Footage Activity
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[#161A25] border border-white/[0.06] p-2">
                    <div className="text-[10px] text-[#8E93A4]">Active Motion</div>
                    <div className="mono tabular-nums text-sm font-extrabold text-white mt-0.5">
                      {capsuleMotion.activeRatioPct}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#161A25] border border-white/[0.06] p-2">
                    <div className="text-[10px] text-[#8E93A4]">Dead Pauses</div>
                    <div className="mono tabular-nums text-sm font-extrabold text-[#D5FF40] mt-0.5">
                      {capsuleMotion.deadAirPruneSec}s
                    </div>
                  </div>
                </div>
              </div>
            )}
            </section>
          </>
        )}

        {activeTab === "motion" && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-[#D5FF40]/30 bg-gradient-to-b from-[#171C2A] to-[#10131C] p-3 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-white">
                  <Icon3DMotionCube className="size-4" />
                  <span>Motion Graphics</span>
                </span>
                <span className="rounded-md bg-[#D5FF40]/15 border border-[#D5FF40]/35 px-1.5 py-0.5 mono text-[9px] font-bold text-[#D5FF40]">
                  BEAT-SYNC
                </span>
              </div>
              <p className="text-[10.5px] text-[#9EA3B5] leading-snug">
                Matches animated graphics to your spoken words — pick a style below.
              </p>

              <EditTableMotionSuggestions
                suggestions={motionSuggestions}
                onApply={onApplySuggestion}
                onApplyAll={onApplyAllSuggestions}
                compact
                emptyMessage={
                  !hasMedia
                    ? "Add a video to see animation ideas for its spoken words."
                    : audioSyncComplete
                    ? "Speech sync is ready, but there are not enough clear spoken words to suggest a visual beat."
                    : "Analyze the clip's speech to find spoken beats and suggest animations that match each one."
                }
              />

              {hasMedia && !audioSyncComplete && (
                <button
                  type="button"
                  disabled={isSyncingAudio}
                  onClick={() => void onSyncAudioCaptions()}
                  className="w-full rounded-xl border border-[#00FF87]/35 bg-[#00FF87]/10 px-3 py-2 text-left text-[10.5px] font-bold text-[#00FF87] hover:bg-[#00FF87]/15 disabled:opacity-50"
                >
                  {isSyncingAudio ? audioSyncStatus || "Analyzing speech..." : "Analyze spoken words"}
                </button>
              )}

              {/* 3 Z Animator Educational & Image Overlay Templates with Live Visual Samples */}
              <div className="space-y-2">
                {Z_ANIMATOR_OVERLAY_TEMPLATES.map((tpl) => (
                  <MotionTemplateSampleCard
                    key={tpl.id}
                    template={tpl}
                    isSelected={selectedEduTemplate === tpl.id}
                    onSelect={() => setSelectedEduTemplate(tpl.id)}
                  />
                ))}
              </div>

              {/* Optional Custom Visual Direction */}
              <input
                type="text"
                value={overlayNote}
                onChange={(e) => setOverlayNote(e.target.value)}
                placeholder="Optional visual note (e.g. diagram of process)"
                className="w-full rounded-xl border border-white/[0.1] bg-[#0B0D14] px-2.5 py-2 text-[11px] text-white placeholder:text-[#666B7A] focus:outline-none focus:border-[#D5FF40]"
              />

              {/* Primary AI Actions */}
              <div className="space-y-1.5 pt-0.5">
                <button
                  type="button"
                  disabled={!hasMedia || editedWords.length === 0 || isGeneratingOverlays || !onGenerateHtmlOverlays}
                  onClick={() =>
                    onGenerateHtmlOverlays?.({
                      templateId: selectedEduTemplate,
                      mode: "full",
                      userInstruction: overlayNote.trim(),
                    })
                  }
                  className="w-full py-2 rounded-xl border border-[#F0FF9E]/75 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] text-[#0A0B0E] text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_0_#597505] hover:brightness-105 disabled:opacity-40 cursor-pointer"
                >
                  {isGeneratingOverlays ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>Analyzing Script &amp; Building...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-3.5" />
                      <span>Auto-Generate Across Video</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!hasMedia || editedWords.length === 0 || isGeneratingOverlays || !onGenerateHtmlOverlays}
                  onClick={() =>
                    onGenerateHtmlOverlays?.({
                      templateId: selectedEduTemplate,
                      mode: "beat",
                      userInstruction: overlayNote.trim(),
                    })
                  }
                  className="w-full py-1.5 rounded-xl border border-white/[0.12] bg-[#161B28] hover:border-[#D5FF40]/60 text-[11px] font-bold text-white disabled:opacity-40 transition cursor-pointer"
                >
                  + Generate for This Beat ({formatTimecode(playheadSec)})
                </button>
              </div>
            </div>

            {/* Free FFmpeg Camera Motion & Beast Fast-Cut Pacing */}
            <div className="rounded-2xl border border-white/[0.09] bg-[#121622] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-white">
                  Camera Motion &amp; Pacing
                </span>
                <span className="rounded-md bg-[#00FF87]/15 border border-[#00FF87]/35 px-1.5 py-0.5 mono text-[8.5px] font-bold text-[#00FF87]">
                  FREE
                </span>
              </div>
              <p className="text-[10px] text-[#8E93A4] leading-snug">
                Add fast-paced punch-in cuts, smooth push-ins, or sweeps directly in export.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "beast_fast", label: "Beast Fast Cuts", highlight: true },
                    { id: "zoom_in", label: "Smooth Zoom-In", highlight: false },
                    { id: "zoom_out", label: "Pull-Back Zoom", highlight: false },
                    { id: "pan_sweep", label: "Cinema Pan", highlight: false },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!hasMedia || !onApplyCameraPreset}
                    onClick={() => onApplyCameraPreset?.(item.id)}
                    className={cn(
                      "py-1.5 px-2 rounded-xl border text-[10.5px] font-bold transition disabled:opacity-40 cursor-pointer",
                      item.highlight
                        ? "border-[#D5FF40]/50 bg-[#D5FF40]/12 text-[#D5FF40] hover:bg-[#D5FF40]/20"
                        : "border-white/[0.09] bg-[#181D2C] text-white hover:border-[#D5FF40]/45"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={!hasMedia || !onApplyCameraPreset}
                onClick={() => onApplyCameraPreset?.("reset")}
                className="w-full py-1 rounded-lg border border-white/[0.07] bg-black/30 hover:text-white text-[10px] font-semibold text-[#8E93A4] disabled:opacity-40 transition cursor-pointer"
              >
                Reset Camera Motion
              </button>
            </div>
          </div>
        )}

        {activeTab === "captions" && (
          <EditTableCaptionsPanel
            hasMedia={hasMedia}
            captionsEnabled={captionsEnabled}
            onSyncAudioCaptions={onSyncAudioCaptions}
            audioSyncComplete={audioSyncComplete}
            isSyncingAudio={isSyncingAudio}
            audioSyncStatus={audioSyncStatus}
            onToggleCaptions={onToggleCaptions}
            captionStyle={captionStyle}
            onChangeCaptionStyle={onChangeCaptionStyle}
            captionSizeScale={captionSizeScale}
            onChangeCaptionSizeScale={onChangeCaptionSizeScale}
            captionYPercent={captionYPercent}
            onChangeCaptionYPercent={onChangeCaptionYPercent}
            burnSubtitlesOnExport={burnSubtitlesOnExport}
            onToggleBurnSubtitles={onToggleBurnSubtitles}
            editedWords={editedWords}
            playheadSec={playheadSec}
            onSeekTo={onSeekTo}
            onPinpointCutRange={onPinpointCutRange}
          />
        )}

        {activeTab === "backdrop" && (
          <EditTableMayaPanel
            hasMedia={hasMedia}
            activeBgPreset={activeBgPreset}
            onApplySamBgPreset={onApplySamBgPreset}
            onRunMayaVideoEdit={onRunMayaVideoEdit}
            mayaJob={mayaJob}
            onRunHappyVideoEdit={onRunHappyVideoEdit}
            happyJob={happyJob}
            sourceVideoUrl={sourceVideoUrl}
            inputVideoDuration={inputVideoDuration}
            playheadSec={playheadSec}
          />
        )}
      </div>
    </aside>
  );
}
