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
import EditTableArt, { type EditTableArtKind } from "./EditTableArt";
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
  type CapsuleMotionTelemetry,
  type CaptionStyleId,
  type ComputedTimelineClip,
  type EditedCaptionWord,
  type PinpointRange,
  type SamBgPresetId,
  type SourceClipMeta,
  formatTimecode,
} from "./editTableTypes";

export type LeftDrawerTab = "clips" | "captions" | "motion" | "backdrop" | "history";

export type HtmlOverlayTemplateId =
  | "auto"
  | "minimal_edu"
  | "chalkboard_edu"
  | "blackNeon"
  | "minimal"
  | "cutout"
  | "anime"
  | "glass"
  | "clay3d"
  | "paperCut"
  | "stickman"
  | "illustrated_card";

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
  selectedClip: ComputedTimelineClip | null;
  timelineClips: ComputedTimelineClip[];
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
  timelineDuration?: number;
  inputVideoDuration?: number;
  onGenerateHtmlOverlays?: (opts: {
    titleStyle?: "outline" | "solid";
    titleText?: string;
    behindSpeaker?: boolean;
    templateId: HtmlOverlayTemplateId;
    mode: "full" | "beat";
    userInstruction?: string;
  }) => void;
  isGeneratingOverlays?: boolean;
  behindSpeakerEnabled?: boolean;
  isGeneratingCutout?: boolean;
  onToggleBehindSpeaker?: () => void;
  isRemakingVideo?: boolean;
  onRemakeFromReferenceVideo?: (file: File) => void;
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
    id: "auto",
    title: "Auto (AI Picks)",
    badge: "SMART",
    desc: "AI matches the best visual animation style automatically from what you say.",
  },
  {
    id: "minimal_edu",
    title: "Paper Editorial",
    badge: "EDITORIAL",
    desc: "Warm cream editorial cards with animated diagrams, charts & visual callouts.",
  },
  {
    id: "cutout",
    title: "Pop Cutout",
    badge: "POP ART",
    desc: "Bold street-collage stickers, offset shadows, and punchy visual hits.",
  },
  {
    id: "clay3d",
    title: "Clay 3D",
    badge: "3D CLAY",
    desc: "Tactile rounded clay visuals with glossy highlights and bouncy motion.",
  },
  {
    id: "stickman",
    title: "Stickman Story",
    badge: "STORY",
    desc: "Minimalist stick-figure storytelling and visual comparisons on warm parchment.",
  },
  {
    id: "chalkboard_edu",
    title: "Chalkboard Explainer",
    badge: "EXPLAINER",
    desc: "Dark chalkboard animations with glowing curves, vectors & concept diagrams.",
  },
  {
    id: "blackNeon",
    title: "Cyber Neon",
    badge: "TECH / AI",
    desc: "Dark glowing neon graphics, circuit traces, and live visual meters.",
  },
  {
    id: "minimal",
    title: "Clean Minimal",
    badge: "KEYNOTE",
    desc: "Sleek minimal bento visuals, clean geometric icons, and smooth motion.",
  },
  {
    id: "anime",
    title: "Anime Blitz",
    badge: "ACTION",
    desc: "High-impact manga panels, speed lines, and energetic slash visuals.",
  },
  {
    id: "glass",
    title: "Spatial Glass",
    badge: "GLASS",
    desc: "Frosted translucent glass cards with smooth aurora glow and depth.",
  },
  {
    id: "paperCut",
    title: "Paper-Cut Diorama",
    badge: "CRAFT",
    desc: "Layered paper-cut shadowbox visuals with warm depth and craft textures.",
  },
  {
    id: "illustrated_card",
    title: "AI B-Roll Cutaway",
    badge: "VISUAL",
    desc: "Bespoke cinematic scene illustrations framed cleanly over key moments.",
  },
];

const DRAWER_NAV_ITEMS: Array<{
  id: LeftDrawerTab;
  label: string;
  art: EditTableArtKind;
  tone: string;
}> = [
  { id: "clips", label: "Clips", art: "clips", tone: "#d5ff52" },
  { id: "motion", label: "Motion", art: "motion", tone: "#5ce1e6" },
  { id: "captions", label: "Captions", art: "captions", tone: "#ffd074" },
  { id: "backdrop", label: "AI Video", art: "backdrop", tone: "#ff7a90" },
  { id: "history", label: "History", art: "history", tone: "#b39dff" },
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
  selectedClip,
  timelineClips,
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
  timelineDuration = inputVideoDuration,
  onGenerateHtmlOverlays,
  isGeneratingOverlays = false,
  behindSpeakerEnabled = false,
  isGeneratingCutout = false,
  onToggleBehindSpeaker,
  isRemakingVideo = false,
  onRemakeFromReferenceVideo,
}: EditTableLeftDrawerProps) {
  const [selectedEduTemplate, setSelectedEduTemplate] = React.useState<HtmlOverlayTemplateId>("auto");
  const [titleText, setTitleText] = React.useState("");
  const [titleStyle, setTitleStyle] = React.useState<"outline" | "solid">("outline");
  const [titleBehind, setTitleBehind] = React.useState(true);
  const [overlayNote, setOverlayNote] = React.useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const remakeRef = useRef<HTMLInputElement | null>(null);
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

  // COLLAPSED STATE: Slim Icon Rail with pinned glowing Expand button at top + scrollable tool cards below
  if (!isOpen) {
    return (
      <aside
        aria-label="Collapsed Tools Rail"
        className="edit-panel-glass hidden md:flex w-[72px] shrink-0 border-r border-white/[0.08] bg-[#11131B] flex-col items-center py-2.5 px-1.5 gap-2 h-full min-h-0"
      >
        <button
          type="button"
          title="Expand Tools Drawer"
          aria-label="Expand Tools Drawer"
          onClick={() => onToggleOpen(true)}
          className="group relative shrink-0 w-10 h-10 rounded-full border border-[#D5FF40]/60 bg-gradient-to-br from-[#2A3714] via-[#172011] to-[#0E130D] hover:border-[#D5FF40] text-[#D5FF40] shadow-[0_0_14px_rgba(213,255,64,0.28)] hover:shadow-[0_0_20px_rgba(213,255,64,0.5)] grid place-items-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
        >
          <span className="pointer-events-none absolute inset-0 rounded-full border border-[#D5FF40]/35 animate-pulse" />
          <ChevronRight className="size-4.5 stroke-[2.6] transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>

        <div className="w-10 h-px bg-white/[0.1] shrink-0" />

        <div className="flex-1 min-h-0 w-full overflow-y-auto flex flex-col items-center gap-2 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {DRAWER_NAV_ITEMS.map((item) => {
            const isAct = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-pressed={isAct}
                style={{ "--tone": item.tone } as React.CSSProperties}
                onClick={() => {
                  onChangeTab(item.id);
                  onToggleOpen(true);
                }}
                className={cn(
                  "et-art-btn shrink-0 w-[58px] min-h-[56px] py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] font-bold cursor-pointer",
                  isAct ? "text-white" : "text-[#9BA1B2] hover:text-white"
                )}
              >
                <EditTableArt kind={item.art} className="w-9 h-6" />
                <span className={cn("leading-none whitespace-nowrap", isAct ? "text-[var(--tone)]" : "text-[#C5CAD8]")}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Clips, Motion Animations, Caption Studio, and Backdrop"
      className="edit-panel-glass flex w-full lg:w-[276px] xl:w-[292px] shrink-0 border-r border-white/[0.08] bg-gradient-to-b from-[#141722] to-[#0E1017] flex-col h-full min-h-0"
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

      {/* Top Drawer Bar: Scrollable Art Tab Cards (hidden scrollbar) + Slim Animated Collapse Handle */}
      <div className="px-2 py-1.5 border-b border-white/[0.08] bg-[#11131B] flex items-center gap-1.5 shrink-0 min-w-0">
        <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {DRAWER_NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                style={{ "--tone": item.tone } as React.CSSProperties}
                onClick={() => onChangeTab(item.id)}
                className="et-art-btn shrink-0 min-w-[66px] h-[56px] px-2.5 py-1.5 rounded-xl text-[10.5px] font-extrabold flex flex-col items-center justify-center gap-1 cursor-pointer"
              >
                <EditTableArt kind={item.art} className="w-9 h-6 shrink-0" />
                <span className={cn("leading-none whitespace-nowrap", active ? "text-[var(--tone)]" : "text-white/90")}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          title="Collapse Drawer for Wider Timeline"
          aria-label="Collapse Drawer"
          onClick={() => onToggleOpen(false)}
          className="group relative shrink-0 w-9 h-[48px] rounded-full border border-[#D5FF40]/60 bg-gradient-to-b from-[#2A3714] via-[#172011] to-[#0E130D] hover:border-[#D5FF40] text-[#D5FF40] shadow-[0_0_14px_rgba(213,255,64,0.28)] hover:shadow-[0_0_20px_rgba(213,255,64,0.5)] grid place-items-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
        >
          <span className="pointer-events-none absolute inset-0 rounded-full border border-[#D5FF40]/35 animate-pulse" />
          <ChevronLeft className="size-4.5 stroke-[2.6] transition-transform duration-200 group-hover:-translate-x-0.5" />
        </button>
      </div>

      {/* Tab Content */}
      <div key={activeTab} className="edit-panel-enter flex-1 min-w-0 min-h-0 overflow-x-hidden overflow-y-auto p-3 space-y-3">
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
            <div className="rounded-xl border border-[#D5FF40]/25 bg-[#D5FF40]/5 p-3 text-xs leading-relaxed text-white/80 break-words">
              <strong className="block text-[#D5FF40]">Export and download within 10 days</strong>
              Uploads, exports and edit logs are automatically deleted after 10 days.
            </div>
            <section className="space-y-2">
              {localRawClips.length > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[11px] font-bold tracking-tight text-white">
                    Clip Folder ({localRawClips.length}/5)
                  </h3>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={isLibraryUploading || isIngesting || localRawClips.length >= 5}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.12] bg-[#1A1E2B] hover:border-[#D5FF40]/50 px-2 py-1 text-[10px] font-bold text-[#D5FF40] disabled:opacity-50 cursor-pointer"
                  >
                    {isLibraryUploading ? <Loader2 className="size-3 animate-spin" /> : <Plus className="size-3" />}
                    <span>{isLibraryUploading ? "Reading…" : "Add"}</span>
                  </button>
                </div>
              )}
              {isLibraryUploading && <p className="text-[9px] text-[#D5FF40]">{libraryUploadText || "Reading raw clips…"}</p>}
              {localRawClips.length === 0 && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={isLibraryUploading || isIngesting}
                  style={{ "--tone": "#d5ff52" } as React.CSSProperties}
                  className="et-art-card w-full rounded-2xl px-3.5 py-4 text-center flex flex-col items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <EditTableArt kind="folder" className="w-24 h-16" />
                  <span className="text-[11.5px] font-extrabold text-white tracking-tight">
                    Clip Folder (0/5)
                  </span>
                  <span className="text-[9.5px] leading-snug text-[#9EA3B5] max-w-[195px]">
                    Click to add raw clips, then drag onto the stage.
                  </span>
                </button>
              )}
              <div className="space-y-1.5">
                {localRawClips.map((clip) => (
                    <div key={clip.id} draggable={!isIngesting} onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "copy";
                      event.dataTransfer.setData("application/x-zeroedits-raw-clip", clip.id);
                    }} className="rounded-xl border border-white/[0.08] bg-[#11151F] p-2.5 cursor-grab active:cursor-grabbing">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div title={clip.name} className="truncate text-xs font-semibold text-white">{clip.name || "Raw clip"}</div>
                          <div className="mt-0.5 text-[11px] tabular-nums text-[#C0C2B8]">{formatTimecode(clip.duration)}</div>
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
                        <div className="flex flex-wrap items-center gap-x-2">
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
          <div className="space-y-2.5">
            <section className="space-y-2.5 border-b border-white/10 pb-4">
              <h3 className="text-sm font-semibold text-white">Talking Head Text</h3>
              <input aria-label="Title text" value={titleText} maxLength={38}
                onChange={event => setTitleText(event.target.value)}
                placeholder="Use spoken words or type a title"
                className="h-10 w-full rounded-lg border border-white/15 bg-[#0B0D14] px-2.5 text-xs text-white focus:border-[#D5FF40] focus:outline-none" />
              <div className="grid grid-cols-2 gap-2">
                {(["outline", "solid"] as const).map(style => (
                  <button key={style} type="button" aria-pressed={titleStyle === style}
                    onClick={() => setTitleStyle(style)}
                    className="rounded-lg border border-white/15 bg-black/20 py-2 text-xs text-white aria-pressed:border-[#D5FF40]">
                    <span aria-hidden="true" className="block text-2xl font-black"
                      style={style === "outline" ? { WebkitTextStroke: "1px white", color: "transparent" } : undefined}>Aa</span>
                    {style === "outline" ? "Outline" : "Solid"}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-white">
                <input type="checkbox" className="size-4 accent-[#D5FF40]" checked={titleBehind}
                  onChange={event => setTitleBehind(event.target.checked)} />
                Behind Speaker
              </label>
              <p className="text-[11px] leading-4 text-[#B5BDCD]">
                {selectedRange ? "Uses your selected range." : titleText.trim() ? "Starts at the playhead." : "Picks key words across your video."}
                {titleBehind && " The first cutout can take a few minutes."}
              </p>
              <button type="button" disabled={!hasMedia || isGeneratingOverlays || isGeneratingCutout || !onGenerateHtmlOverlays}
                onClick={() => onGenerateHtmlOverlays?.({
                  templateId: "auto", titleStyle, titleText: titleText.trim(), behindSpeaker: titleBehind,
                  mode: selectedRange || titleText.trim() ? "beat" : "full",
                })}
                className="w-full rounded-lg bg-[#D5FF40] py-2.5 text-xs font-bold text-black disabled:opacity-40">
                {isGeneratingCutout ? "Separating Speaker" : isGeneratingOverlays ? "Animating" : "Add Animated Text"}
              </button>
            </section>
            <div className="flex items-center justify-between px-0.5">
              <span className="text-xs font-extrabold tracking-tight text-white">
                Video Animations
              </span>
              <span className="text-[10px] font-semibold text-[#8E93A4]">
                12 Styles
              </span>
            </div>

            {/* All 12 Motion Templates with Live Mini Visual Previews */}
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
              placeholder="Optional note (e.g. flowchart, 3 steps)"
              className="w-full rounded-xl border border-white/[0.1] bg-[#0B0D14] px-2.5 py-2 text-[11px] text-white placeholder:text-[#666B7A] focus:outline-none focus:border-[#D5FF40]"
            />

            {/* Primary Actions */}
            <div className="space-y-1.5 pt-0.5">
              <button data-zl-action="generate"
                type="button"
                disabled={!hasMedia || isGeneratingOverlays || !onGenerateHtmlOverlays}
                onClick={() =>
                  onGenerateHtmlOverlays?.({
                    templateId: selectedEduTemplate,
                    mode: "full",
                    userInstruction: overlayNote.trim(),
                  })
                }
                className="w-full py-2.5 rounded-xl border border-[#F0FF9E]/75 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] text-[#0A0B0E] text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_0_#597505] hover:brightness-105 disabled:opacity-40 cursor-pointer"
              >
                {isGeneratingOverlays ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Building Graphics...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3.5" />
                    <span>Generate Motion Graphics</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!hasMedia || isGeneratingOverlays || !onGenerateHtmlOverlays}
                onClick={() =>
                  onGenerateHtmlOverlays?.({
                    templateId: selectedEduTemplate,
                    mode: "beat",
                    userInstruction: overlayNote.trim(),
                  })
                }
                className="w-full py-2 rounded-xl border border-white/[0.12] bg-[#161B28] hover:border-[#D5FF40]/60 text-[11px] font-bold text-white disabled:opacity-40 transition cursor-pointer"
              >
                + Add at {formatTimecode(playheadSec)}
              </button>

              {/* Behind-Speaker Cutout Layer Toggle */}
              {onToggleBehindSpeaker && (
                <button
                  type="button"
                  disabled={!hasMedia || isGeneratingCutout || isGeneratingOverlays}
                  onClick={onToggleBehindSpeaker}
                  className={cn(
                    "w-full py-2 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40",
                    behindSpeakerEnabled
                      ? "border-[#D5FF40]/65 bg-[#D5FF40]/15 text-[#D5FF40]"
                      : "border-white/[0.12] bg-[#121622] text-[#C0C2B8] hover:text-white hover:border-white/25"
                  )}
                >
                  {isGeneratingCutout ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>Separating Speaker...</span>
                    </>
                  ) : (
                    <span>
                      {behindSpeakerEnabled ? "Behind Speaker: ON" : "Place Animations Behind Speaker"}
                    </span>
                  )}
                </button>
              )}

              {/* Remake Any Video Style */}
              {onRemakeFromReferenceVideo && (
                <>
                  <input
                    ref={remakeRef}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onRemakeFromReferenceVideo(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={!hasMedia || isRemakingVideo}
                    onClick={() => remakeRef.current?.click()}
                    className="w-full py-2 rounded-xl border border-cyan-400/35 bg-cyan-400/10 hover:bg-cyan-400/20 text-[11px] font-bold text-cyan-200 inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40"
                  >
                    {isRemakingVideo ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        <span>Remaking Style...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="size-3.5" />
                        <span>Remake Any Video Style</span>
                      </>
                    )}
                  </button>
                </>
              )}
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
            selectedClip={selectedClip}
            timelineClips={timelineClips}
            timelineDuration={timelineDuration}
            inputVideoDuration={inputVideoDuration}
            playheadSec={playheadSec}
            selectedRange={selectedRange}
          />
        )}
      </div>
    </aside>
  );
}
