"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Download,
  Film,
  Loader2,
  MessageSquare,
  Sparkles,
  X,
} from "lucide-react";
import { STYLE_RECIPES, buildRecipeSnapshot, requestOverlayOperations, trimDetectedCut, type AppliedRecipe, type EditTimelineSummary, type RecordingImport, type RecipeId } from "./edit-table/editTableRecipes";
import { getApiUrl } from "../../../config/apiConfig";
import { useAppStore } from "../../../store";
import { cn } from "../../../lib/utils";
import { Icon3DScissors } from "../components/SketchDirectorIcons";
import EditorModeSwitch from "../components/EditorModeSwitch";
import EditTableAnimationModal from "./edit-table/EditTableAnimationModal";
import EditTableLeftDrawer, {
  type HtmlOverlayTemplateId,
  type LeftDrawerTab,
  type MayaEditRequest,
  type MayaJobState,
  type HappyEditRequest,
} from "./edit-table/EditTableLeftDrawer";
import EditTableStageCanvas from "./edit-table/EditTableStageCanvas";
import EditTableTimeline from "./edit-table/EditTableTimeline";
import EditTableHydrogenChat, {
  type AssistantEffortId,
  type AssistantEngineId,
  type EditTableBillingSummary,
} from "./edit-table/EditTableHydrogenChat";
import { buildMotionSuggestions, buildSpokenHeadlineAt, type MotionSuggestion } from "./edit-table/editTableMotionMatcher";
import {
  pollEditTableJob,
  uploadEditTableClips,
} from "./edit-table/editTableUploadClient";
import { probeLocalVideoMetadata } from "./edit-table/browserAudioExtractor";
import {
  type AnimationTemplateId,
  type CameraStylePresetId,
  type CapsuleMotionTelemetry,
  type CaptionStyleId,
  type EditTableSnapshot,
  type HydrogenChatMessage,
  type HydrogenOperation,
  type PinpointRange,
  type SamBgPresetId,
  type SilenceInterval,
  type SourceClipMeta,
  applyCameraMotionPreset,
  applyHydrogenOperations,
  applyMayaVideoClip,
  applyPinpointSplit,
  applySliceMutation,
  computeTimelineLayout,
  editTimeToRawTime,
  formatTimecode,
  mapWordsToEditedTimeline,
  nextTableId,
} from "./edit-table/editTableTypes";

export interface EditTableViewProps {
  recordingImport?: RecordingImport | null;
  onImportComplete?: () => void;
  recentPipelineBRunId?: string | null;
  onTriggerDownload?: (url: string, filename: string, label?: string) => void;
  onBackToStudio?: () => void;
  /** Reports the recipe baked into the timeline so other workspaces can show it. */
  onTimelineChange?: (summary: EditTimelineSummary | null) => void;
  /**
   * False while another workspace (Animator) is on screen. The page keeps this
   * component mounted so the timeline/undo stack/playhead survive the switch,
   * so playback and the global editing shortcuts must be silenced explicitly.
   */
  isActive?: boolean;
}

const PREFS_STORAGE_KEY = "zeroedits_edit_table_prefs_v2";

function loadSavedPrefs(): Partial<Pick<EditTableSnapshot, "captionStyle" | "captionSizeScale" | "captionYPercent">> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return {
      ...(parsed?.captionStyle ? { captionStyle: parsed.captionStyle } : {}),
      ...(typeof parsed?.captionSizeScale === "number" ? { captionSizeScale: parsed.captionSizeScale } : {}),
      ...(typeof parsed?.captionYPercent === "number" ? { captionYPercent: parsed.captionYPercent } : {}),
    };
  } catch {
    return {};
  }
}

const INITIAL_SNAPSHOT: EditTableSnapshot = {
  clips: [],
  animations: [],
  backgrounds: [],
  sfxCues: [],
  rawWords: [],
  captionsEnabled: true,
  captionStyle: "hormozi",
  captionSizeScale: 0.5,
  captionYPercent: 80,
  colorGrade: "none",
};

function nowClockLabel(): string {
  const d = new Date();
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

async function analyzeEditTableSpeech(
  runId: string,
  userId: string,
  force = false,
  onProgress?: (step: string) => void
) {
  const res = await fetch(getApiUrl("/api/edit-table/sync-audio-captions"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ runId, userId, force }),
  });
  const response = await res.json().catch(() => ({}));
  if (!res.ok || !response?.success) {
    throw new Error(response?.error || "Could not sync captions.");
  }
  const data = response.jobId
    ? await pollEditTableJob(response.jobId, onProgress)
    : response;
  const words = (Array.isArray(data.words) ? data.words : [])
    .map((word: any) => ({
      word: String(word.word || word.text || "").trim(),
      start: Number(word.start ?? 0),
      end: Number(word.end ?? 0),
    }))
    .filter((word: any) => word.word && Number.isFinite(word.start));
  return {
    words,
    cuts: Array.isArray(data.editorialCuts) ? data.editorialCuts : [],
    silences: Array.isArray(data.silences) ? data.silences : [],
  };
}

export default function EditTableView({
  recordingImport,
  onImportComplete,
  recentPipelineBRunId = null,
  onTriggerDownload,
  onBackToStudio,
  onTimelineChange,
  isActive = true,
}: EditTableViewProps) {
  const userProfile = useAppStore((s: any) => s.userProfile);
  const currentUserId = String(userProfile?.id || "guest");
  const [runId, setRunId] = useState<string | null>(null);
  const currentRunIdRef = React.useRef(runId);
  const latestRawWordsRef = React.useRef<EditTableSnapshot["rawWords"]>([]);
  currentRunIdRef.current = runId;
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");
  const [sourceClips, setSourceClips] = useState<SourceClipMeta[]>([]);
  const [silences, setSilences] = useState<SilenceInterval[]>([]);
  const [pendingEditorialCuts, setPendingEditorialCuts] = useState<
    Array<{ start: number; end: number; type?: string; reason?: string }>
  >([]);
  const [capsuleMotion, setCapsuleMotion] = useState<CapsuleMotionTelemetry | null>(null);

  const [snapshot, setSnapshot] = useState<EditTableSnapshot>(() => ({
    ...INITIAL_SNAPSHOT,
    ...loadSavedPrefs(),
  }));

  // Persist creator's Caption Studio preferences across sessions (project memory)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          captionStyle: snapshot.captionStyle,
          captionSizeScale: snapshot.captionSizeScale,
          captionYPercent: snapshot.captionYPercent,
        })
      );
    } catch {}
  }, [snapshot.captionStyle, snapshot.captionSizeScale, snapshot.captionYPercent]);
  const [undoStack, setUndoStack] = useState<EditTableSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<EditTableSnapshot[]>([]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedRange, setSelectedRange] = useState<PinpointRange | null>(null);

  // Keep-alive: this component stays mounted behind the Animator, but nothing may
  // keep playing sound while it is off screen. Pausing here also re-syncs the
  // stage videos to the playhead via EditTableStageCanvas' !isPlaying branch.
  useEffect(() => {
    if (!isActive) setIsPlaying(false);
  }, [isActive]);

  const originalProject = React.useRef<{ snapshot: EditTableSnapshot; cuts: typeof pendingEditorialCuts } | null>(null);
  // Tracks which style recipe is currently baked into the timeline so the picker
  // can show the real selection. null = no pristine original to re-style from.
  const [appliedRecipe, setAppliedRecipe] = useState<AppliedRecipe | null>(null);
  const importVersion = React.useRef(0);
  const lastRecording = React.useRef<RecordingImport | null>(null);
  const currentSnapshot = React.useRef(snapshot);
  currentSnapshot.current = snapshot;
  const [isApplyingRecipe, setIsApplyingRecipe] = useState(false);
  const [isIngesting, setIsIngesting] = useState(false);
  const [isLibraryUploading, setIsLibraryUploading] = useState(false);
  const [libraryUploadText, setLibraryUploadText] = useState("");
  const [libraryRefreshKey, setLibraryRefreshKey] = useState(0);
  const [localRawClips, setLocalRawClips] = useState<Array<{ id: string; file: File; name: string; duration: number }>>([]);
  const localRawClipsRef = React.useRef(localRawClips);
  localRawClipsRef.current = localRawClips;
  const [audioSyncComplete, setAudioSyncComplete] = useState(false);
  const [isSyncingAudio, setIsSyncingAudio] = useState(false);
  const audioSyncPromiseRef = React.useRef<{
    runId: string;
    token: symbol;
    promise: Promise<Array<{ start: number; end: number; type?: string; reason?: string }> | null>;
  } | null>(null);
  const autoCutInFlightRef = React.useRef(false);
  const [isApplyingAutoCuts, setIsApplyingAutoCuts] = useState(false);
  const [isPolishingReel, setIsPolishingReel] = useState(false);
  const [audioSyncStatus, setAudioSyncStatus] = useState("");
  const [ingestStepText, setIngestStepText] = useState("");
  const [isAssistantThinking, setIsAssistantThinking] = useState(false);
  const [assistantEngine, setAssistantEngine] = useState<AssistantEngineId>("codex");
  const [assistantEffort, setAssistantEffort] = useState<AssistantEffortId>("medium");
  const [chatBilling, setChatBilling] = useState<EditTableBillingSummary | null>(null);

  const recordEditTableBilling = useCallback((b: any) => {
    if (!b || !Number(b.totalTokens)) return;
    const inp = Number(b.inputTokens) || 0;
    const out = Number(b.outputTokens) || 0;
    const tot = Number(b.totalTokens) || inp + out;
    const shorts = Number(b.shortsBilled) || 0;
    setChatBilling((prev) => ({
      lastInputTokens: inp,
      lastOutputTokens: out,
      lastTotalTokens: tot,
      lastShortsBilled: shorts,
      sessionTotalTokens: (prev?.sessionTotalTokens || 0) + tot,
      sessionShortsBilled: (prev?.sessionShortsBilled || 0) + shorts,
    }));
    if (shorts > 0) {
      void (useAppStore.getState() as any).fetchUserShorts?.();
    }
  }, []);
  const [isRenderingMp4, setIsRenderingMp4] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [burnSubtitlesOnExport, setBurnSubtitlesOnExport] = useState(true);
  const [renderedDownloadUrl, setRenderedDownloadUrl] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [mobilePane, setMobilePane] = useState<"editor" | "chat" | "tools">("editor");
  const [isLeftDrawerOpen, setIsLeftDrawerOpen] = useState<boolean>(true);
  const [leftDrawerTab, setLeftDrawerTab] = useState<LeftDrawerTab>("clips");
  const [isAnimModalOpen, setIsAnimModalOpen] = useState<boolean>(false);
  const [isGeneratingOverlays, setIsGeneratingOverlays] = useState<boolean>(false);
  const [speakerCutoutUrl, setSpeakerCutoutUrl] = useState<string | null>(null);
  const [behindSpeakerEnabled, setBehindSpeakerEnabled] = useState(false);
  const [isGeneratingCutout, setIsGeneratingCutout] = useState(false);
  const [isRemakingVideo, setIsRemakingVideo] = useState(false);
  const [showWorkflowStrip, setShowWorkflowStrip] = useState(false);
  const [mayaJob, setMayaJob] = useState<MayaJobState | null>(null);
  const [happyJob, setHappyJob] = useState<MayaJobState | null>(null);
  const [autoEditFx, setAutoEditFx] = useState<{
    active: boolean;
    currentIndex: number;
    total: number;
    currentLabel: string;
    currentEditSec: number;
    snipFlashKey: number;
  } | null>(null);

  // Auto-dismiss idle status banners after 5 seconds (keep visible while active jobs run)
  useEffect(() => {
    if (
      !statusBanner ||
      isIngesting ||
      isRenderingMp4 ||
      isApplyingAutoCuts ||
      isPolishingReel ||
      isGeneratingOverlays ||
      isSyncingAudio
    ) {
      return;
    }
    const timer = window.setTimeout(() => setStatusBanner(null), 5000);
    return () => window.clearTimeout(timer);
  }, [
    statusBanner,
    isIngesting,
    isRenderingMp4,
    isApplyingAutoCuts,
    isPolishingReel,
    isGeneratingOverlays,
    isSyncingAudio,
  ]);

  // Show the 3-step guided workflow strip briefly when media loads, then auto-dismiss after 5 seconds
  useEffect(() => {
    if (snapshot.clips.length === 0 || isIngesting) {
      setShowWorkflowStrip(false);
      return;
    }
    setShowWorkflowStrip(true);
  }, [snapshot.clips.length, isIngesting, runId]);

  useEffect(() => {
    if (
      !showWorkflowStrip ||
      isRenderingMp4 ||
      isPolishingReel ||
      isGeneratingOverlays ||
      isSyncingAudio
    ) {
      return;
    }
    const timer = window.setTimeout(() => setShowWorkflowStrip(false), 5000);
    return () => window.clearTimeout(timer);
  }, [
    showWorkflowStrip,
    isRenderingMp4,
    isPolishingReel,
    isGeneratingOverlays,
    isSyncingAudio,
  ]);

  const [chatMessages, setChatMessages] = useState<HydrogenChatMessage[]>([]);

  const hasMedia = Boolean(videoUrl && snapshot.clips.length > 0);

  const layout = useMemo(() => computeTimelineLayout(snapshot.clips), [snapshot.clips]);
  // Publish the timeline summary upward (single source of truth) so the Animator workspace
  // header shows the same recipe and cut count the Edit Table is actually holding.
  // Declared after `layout` because the dependency array is evaluated during render.
  const onTimelineChangeRef = React.useRef(onTimelineChange);
  onTimelineChangeRef.current = onTimelineChange;
  const timelineCutCount = layout.activeClips.length;
  const timelineDurationSec = layout.totalEditDuration;
  useEffect(() => {
    onTimelineChangeRef.current?.(
      appliedRecipe === null && timelineCutCount === 0
        ? null
        : { recipe: appliedRecipe, cutCount: timelineCutCount, durationSec: timelineDurationSec }
    );
  }, [appliedRecipe, timelineCutCount, timelineDurationSec]);
  const editedWords = useMemo(
    () => mapWordsToEditedTimeline(snapshot.rawWords, layout.activeClips),
    [snapshot.rawWords, layout.activeClips]
  );
  const motionSuggestions = useMemo(
    () => buildMotionSuggestions(editedWords, layout.totalEditDuration),
    [editedWords, layout.totalEditDuration]
  );

  const activeBgPreset: SamBgPresetId = useMemo(() => {
    const found = snapshot.backgrounds.find(
      (b) => playheadSec >= b.startSec && playheadSec <= b.endSec
    );
    return found?.preset || snapshot.backgrounds[0]?.preset || "none";
  }, [snapshot.backgrounds, playheadSec]);

  const commitSnapshot = useCallback(
    (updater: (prev: EditTableSnapshot) => EditTableSnapshot) => {
      setSnapshot((prev) => {
        const next = updater(prev);
        setUndoStack((u) => [...u.slice(-24), prev]);
        setRedoStack([]);
        setRenderedDownloadUrl(null);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setSnapshot((curr) => {
        setRedoStack((r) => [...r, curr]);
        return previous;
      });
      setRenderedDownloadUrl(null);
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const restored = r[r.length - 1];
      setSnapshot((curr) => {
        setUndoStack((u) => [...u, curr]);
        return restored;
      });
      setRenderedDownloadUrl(null);
      return r.slice(0, -1);
    });
  }, []);

  // Delete / Clear all uploaded videos cleanly
  const handleClearAllMedia = useCallback(() => {
    ++importVersion.current;
    originalProject.current = null;
    setAppliedRecipe(null);
    setIsPlaying(false);
    setVideoUrl((prev) => {
      if (prev && prev.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(prev);
        } catch {}
      }
      return null;
    });
    setRunId(null);
    setChatMessages([]);
    setSourceClips([]);
    setSilences([]);
    setPendingEditorialCuts([]);
    setCapsuleMotion(null);
    setAudioSyncComplete(false);
    setAudioSyncStatus("");
    setSnapshot(INITIAL_SNAPSHOT);
    setUndoStack([]);
    setRedoStack([]);
    setPlayheadSec(0);
    setSelectedClipId(null);
    setSelectedRange(null);
    setRenderedDownloadUrl(null);
    setStatusBanner(null);
  }, []);

  // Delete a single uploaded clip from the project
  const handleDeleteSourceClip = useCallback(
    (sourceId: string) => {
      const remainingSources = sourceClips.filter((s) => s.id !== sourceId);
      if (remainingSources.length === 0) {
        handleClearAllMedia();
        return;
      }
      setSourceClips(remainingSources);
      commitSnapshot((prev) => {
        const nextClips = prev.clips.filter((c) => c.sourceId !== sourceId);
        return {
          ...prev,
          clips: nextClips,
        };
      });
      setPlayheadSec(0);
    },
    [sourceClips, handleClearAllMedia, commitSnapshot]
  );

  // Hydrate an existing Studio Reel in 1 click
  const handleLoadExistingRun = useCallback(async (targetRunId: string, sourceClipId?: string) => {
    const addingToCurrentRun = Boolean(sourceClipId && runId === targetRunId);
    setIsIngesting(true);
    setIngestStepText(addingToCurrentRun ? "Adding your selected raw clip to the timeline" : sourceClipId ? "Opening your saved clip on the timeline" : "Loading your project onto the timeline");
    try {
      const res = sourceClipId
        ? await fetch(getApiUrl("/api/edit-table/library-clip/open"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ runId: targetRunId, sourceClipId, userId: currentUserId }),
          })
        : await fetch(getApiUrl(`/api/edit-table/from-run/${encodeURIComponent(targetRunId)}?userId=${encodeURIComponent(currentUserId)}`));
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Could not load project");
      }
      if (data.editTableState) {
        const editState = data.editTableState;
        const loadedSources = Array.isArray(editState.sourceClips) ? editState.sourceClips : [];
        const selectedSource = sourceClipId
          ? loadedSources.find((clip: SourceClipMeta) => clip.id === sourceClipId)
          : null;
        if (sourceClipId && !selectedSource) throw new Error("That raw clip is no longer available in this project.");
        const allClips = Array.isArray(editState.clips) ? editState.clips : [];
        let loadedClips = sourceClipId
          ? allClips.filter((clip: any) => clip.sourceId === sourceClipId)
          : allClips;
        if (sourceClipId && loadedClips.length === 0 && selectedSource) {
          loadedClips = [{
            id: `clip-${selectedSource.id}`,
            sourceId: selectedSource.id,
            label: selectedSource.name || "Raw clip",
            rawStart: Number(selectedSource.rawStart) || 0,
            rawEnd: Number(selectedSource.rawEnd) || Number(selectedSource.duration) || 1,
            playbackRate: 1,
            zoom: 1,
            enabled: true,
          }];
        }
        const words = (Array.isArray(editState.words) ? editState.words : []).map((word: any) => ({
          word: String(word.word || word.text || "").trim(),
          start: Number(word.start ?? 0),
          end: Number(word.end ?? 0),
        })).filter((word: any) => word.word && Number.isFinite(word.start));

        if (sourceClipId && runId === targetRunId && currentSnapshot.current.clips.some((clip) => clip.sourceId === sourceClipId)) {
          setStatusBanner("That raw clip is already on the timeline.");
          return;
        }
        if (sourceClipId && runId === targetRunId) {
          commitSnapshot((prev) => ({ ...prev, clips: [...prev.clips, ...loadedClips] }));
          setStatusBanner(`Added ${selectedSource?.name || "raw clip"} to the timeline.`);
          return;
        }

        const nextSnapshot = { ...INITIAL_SNAPSHOT, clips: loadedClips, rawWords: words };
        const detected = Array.isArray(editState.editorialCuts) ? editState.editorialCuts : [];
        originalProject.current = { snapshot: nextSnapshot, cuts: detected };
        setAppliedRecipe("original");
        setPendingEditorialCuts(detected);
        const timelineRunId = String(data.runId || targetRunId);
        setChatMessages([]);
        setRunId(timelineRunId);
        const rawVideoUrl = typeof data.rawVideoUrl === "string" && /^https?:\/\//i.test(data.rawVideoUrl)
          ? data.rawVideoUrl
          : getApiUrl(data.rawVideoUrl);
        setVideoUrl(rawVideoUrl);
        setAspectRatio((Number(editState.metadata?.width) || 1080) > (Number(editState.metadata?.height) || 1920) ? "16:9" : "9:16");
        setSourceClips(loadedSources);
        setSilences(Array.isArray(editState.silences) ? editState.silences : []);
        setAudioSyncComplete(editState.audioSyncComplete === true || words.length > 0);
        setAudioSyncStatus("");
        setCapsuleMotion(editState.capsuleMotion || null);
        setSnapshot(nextSnapshot);
        setUndoStack([]);
        setRedoStack([]);
        setPlayheadSec(0);
        setSelectedClipId(loadedClips[0]?.id || null);
        setSelectedRange(null);
        setRenderedDownloadUrl(null);
        if (sourceClipId) setLibraryRefreshKey((key) => key + 1);
        setStatusBanner(sourceClipId
          ? addingToCurrentRun
            ? `Added ${selectedSource?.name || "raw clip"} to the timeline.`
            : `Opened ${selectedSource?.name || "raw clip"} on the timeline.`
          : "Loaded saved Edit Table footage.");
        return;
      }
      const st = data.state || {};
      const dur = Number(st?.metadata?.duration || st?.editPlan?.cleanDuration || 30);
      const edl = Array.isArray(st?.editPlan?.edlSegments) ? st.editPlan.edlSegments : [];

      const loadedClips =
        edl.length > 0
          ? edl.map((seg: any, idx: number) => ({
              id: `clip-${idx + 1}`,
              sourceId: "src-1",
              label: `Clip ${idx + 1}`,
              rawStart: Number(seg.rawStart ?? 0),
              rawEnd: Number(seg.rawEnd ?? dur),
              playbackRate: 1.0,
              zoom: Number(seg.zoom || 1.0),
              enabled: true,
            }))
          : [
              {
                id: "clip-1",
                sourceId: "src-1",
                label: "Main Clip",
                rawStart: 0,
                rawEnd: dur,
                playbackRate: 1.0,
                zoom: 1.0,
                enabled: true,
              },
            ];

      const words = Array.isArray(data.words)
        ? data.words.map((w: any) => ({
            word: String(w.word || w.text || ""),
            start: Number(w.sourceStart ?? w.start ?? 0),
            end: Number(w.sourceEnd ?? w.end ?? 0),
          }))
        : [];

      originalProject.current = null;
      setAppliedRecipe(null);
      setPendingEditorialCuts([]);
      setChatMessages([]);
      setRunId(targetRunId);
      setVideoUrl(getApiUrl(data.rawVideoUrl || `/api/pipeline-b/media/${targetRunId}/raw`));
      setSourceClips([
        {
          id: "src-1",
          name: `Project_${targetRunId.slice(0, 8)}.mp4`,
          duration: dur,
          rawStart: 0,
          rawEnd: dur,
          sizeBytes: 0,
          hasAudio: true,
        },
      ]);
      setAudioSyncComplete(words.length > 0);
      setAudioSyncStatus("");
      setSnapshot({
        ...INITIAL_SNAPSHOT,
        clips: loadedClips,
        rawWords: words,
      });
      setRenderedDownloadUrl(null);
      setUndoStack([]);
      setRedoStack([]);
      setPlayheadSec(0);
    } catch (err: any) {
      setStatusBanner(err?.message || "Could not load project");
    } finally {
      setIsIngesting(false);
      setIngestStepText("");
    }
  }, [currentUserId, runId, commitSnapshot]);

  // Sidebar clips are local media references. Only placing one on the stage
  // uploads it and creates a timeline project.
  const handleUploadToClipLibrary = useCallback(async (files: File[]) => {
    const available = Math.max(0, 5 - localRawClipsRef.current.length);
    const chosen = files.filter((file) => file.type.startsWith("video/")).slice(0, available);
    if (!chosen.length) return;
    setIsLibraryUploading(true);
    setLibraryUploadText(`Reading ${chosen.length} local clip${chosen.length === 1 ? "" : "s"}...`);
    try {
      const entries = await Promise.all(chosen.map(async (file) => ({
        id: nextTableId("local-raw"), file, name: file.name,
        duration: (await probeLocalVideoMetadata(file)).duration,
      })));
      setLocalRawClips((previous) => [...previous, ...entries].slice(0, 5));
      setStatusBanner(`Added ${entries.length} local clip${entries.length === 1 ? "" : "s"}. Drag one onto the stage to add it to the timeline.`);
    } catch (err: any) {
      setStatusBanner(err?.message || "Could not read the local clip.");
    } finally {
      setIsLibraryUploading(false);
      setLibraryUploadText("");
    }
  }, []);

  const handleDiscardLibraryClip = useCallback((sourceClipId: string) => {
    setLocalRawClips((previous) => previous.filter((clip) => clip.id !== sourceClipId));
  }, []);

  // Multi-clip Drop / Select Ingest Handler (1..5 clips, up to 5 minutes)
  const handleIngestFiles = useCallback(async (files: File[], recording?: RecordingImport) => {
    if (!files.length && !recording?.sessionId) return;
    const version = ++importVersion.current;
    const chosen = files.slice(0, 5);
    setIsIngesting(true);
    setIsPlaying(false);
    setIngestStepText(
      `Adding ${chosen.length} raw clip${chosen.length > 1 ? "s" : ""} to the timeline`
    );

    try {
      let data;
      if (recording?.sessionId) {
        const res = await fetch(getApiUrl("/api/edit-table/ingest-recording"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: recording.sessionId, userId: currentUserId }),
        });
        const job = await res.json();
        if (!res.ok || !job.jobId) throw new Error(job.error || "Could not open this recording.");
        data = await pollEditTableJob(job.jobId, setIngestStepText);
      } else {
        data = await uploadEditTableClips({
        files: chosen,
        userId: currentUserId,
        onProgressText: setIngestStepText,
        });
      }
      if (version !== importVersion.current) return;
      setLibraryRefreshKey((key) => key + 1);

      const isHorizontal = (data.metadata?.width || 1080) > (data.metadata?.height || 1920);
      setAspectRatio(isHorizontal ? "16:9" : "9:16");
      setRunId(data.runId);
      const remoteRawUrl =
        typeof data.rawVideoUrl === "string" && /^https?:\/\//i.test(data.rawVideoUrl)
          ? data.rawVideoUrl
          : getApiUrl(data.rawVideoUrl);
      const localUrl = chosen.length === 1 ? URL.createObjectURL(chosen[0]) : remoteRawUrl;
      setVideoUrl(localUrl);
      setSourceClips(data.sourceClips || []);
      setCapsuleMotion(data.capsuleMotion || null);

      let words = Array.isArray(data.words)
        ? data.words
            .map((w: any) => ({
              word: String(w.word || w.text || "").trim(),
              start: Number(w.start ?? 0),
              end: Number(w.end ?? 0),
            }))
            .filter((w: any) => w.word && Number.isFinite(w.start))
        : [];
      let detected = Array.isArray(data.editorialCuts) ? data.editorialCuts : [];
      let syncedSilences = Array.isArray(data.silences) ? data.silences : [];
      const shouldAnalyzeYapping = recording?.recipe === "storyExplainer" && words.length === 0;
      let speechSyncAttempted = false;
      let speechSyncError: string | null = null;
      if (shouldAnalyzeYapping) {
        speechSyncAttempted = true;
        setIngestStepText("Analyzing the spoken words for Yapping animations...");
        try {
          const analysis = await analyzeEditTableSpeech(data.runId, currentUserId, false, setIngestStepText);
          if (version !== importVersion.current) return;
          words = analysis.words;
          detected = analysis.cuts;
          syncedSilences = analysis.silences;
        } catch (err: any) {
          speechSyncError = err?.message || "Speech analysis failed.";
        }
      }
      setSilences(syncedSilences);
      setPendingEditorialCuts(detected);
      setAudioSyncComplete((speechSyncAttempted && !speechSyncError) || data.audioSyncComplete === true || words.length > 0);
      setAudioSyncStatus(
        speechSyncError || (speechSyncAttempted
          ? words.length ? `Synced ${words.length} spoken words.` : "Sync complete. No spoken words found."
          : "")
      );

      const original = { ...INITIAL_SNAPSHOT, ...loadSavedPrefs(), clips: data.clips || [], rawWords: words };
      originalProject.current = { snapshot: original, cuts: detected };
      let styled = original;
      let styledRecipe: AppliedRecipe = "original";
      let message = "";
      if (recording) {
        try {
          if (speechSyncError) throw new Error(`Yapping speech analysis failed: ${speechSyncError}`);
          if (recording.recipe === "storyExplainer" && words.length === 0) {
            throw new Error("No spoken words were found, so Yapping animations could not be matched to this clip.");
          }
          setIngestStepText("Applying recording style...");
          styled = await buildRecipeSnapshot(original, detected, recording.recipe, data.runId, isHorizontal ? "16:9" : "9:16");
          styledRecipe = recording.recipe;
          message = `Applied ${STYLE_RECIPES[recording.recipe]}.`;
        } catch (err) {
          message = err instanceof Error ? err.message : "Style could not be applied. Your original is ready.";
        }
      }
      if (version !== importVersion.current) return;
      setSnapshot(styled);
      setAppliedRecipe(styledRecipe);
      setStatusBanner(message || null);
      setUndoStack(styled === original ? [] : [original]);
      setRedoStack([]);
      setPlayheadSec(0);
      setSelectedClipId(data.clips?.[0]?.id || null);
      setSelectedRange(null);
      setRenderedDownloadUrl(null);

      setChatMessages([
        {
          id: nextTableId("msg"),
          role: "assistant",
          text: recording ? `Your recording is ready. ${message}` : `Loaded ${chosen.length} clip${chosen.length > 1 ? "s" : ""} (${formatTimecode(
            data.metadata?.duration || 0
          )}) untouched.${
            detected.length > 0
              ? ` Found ${detected.length} moments ready to clean.`
              : " Speech sync runs automatically when needed."
          }`,
          timestamp: nowClockLabel(),
        },
      ]);
      if (recording) onImportComplete?.();
    } catch (err: any) {
      if (version === importVersion.current) setStatusBanner(err?.message || "Upload failed. Please retry.");
    } finally {
      if (version === importVersion.current) {
        setIsIngesting(false);
        setIngestStepText("");
      }
    }
  }, [currentUserId, onImportComplete]);

  const handleAppendFiles = useCallback(async (files: File[]) => {
    if (!runId || isIngesting || isSyncingAudio) return;
    const chosen = files.filter((file) => file.type.startsWith("video/")).slice(0, Math.max(0, 5 - sourceClips.length));
    if (!chosen.length) {
      setStatusBanner("This timeline already has five raw source clips.");
      return;
    }
    setIsIngesting(true);
    setIsPlaying(false);
    setIngestStepText(`Uploading ${chosen.length} raw clip${chosen.length === 1 ? "" : "s"} to add to this timeline...`);
    try {
      const form = new FormData();
      chosen.forEach((file) => form.append("videos", file));
      form.append("runId", runId);
      form.append("userId", currentUserId);
      const response = await fetch(getApiUrl("/api/edit-table/append"), { method: "POST", body: form });
      const job = await response.json().catch(() => ({}));
      if (!response.ok || !job?.jobId) throw new Error(job?.error || "Could not add raw clips to this timeline.");
      const data = await pollEditTableJob(job.jobId, setIngestStepText);
      if (currentRunIdRef.current !== runId) return;
      setSpeakerCutoutUrl(null);
      setBehindSpeakerEnabled(false);
      commitSnapshot(previous => ({
        ...previous, clips: [...previous.clips, ...(data.addedClips || [])],
        animations: previous.animations.map(anim => anim.behindSpeaker ? { ...anim, behindSpeaker: false } : anim),
      }));
      setSourceClips(Array.isArray(data.sourceClips) ? data.sourceClips : sourceClips);
      const rawUrl = getApiUrl(data.rawVideoUrl);
      setVideoUrl(`${rawUrl}${rawUrl.includes("?") ? "&" : "?"}v=${Date.now()}`);
      setAspectRatio((Number(data.metadata?.width) || 1080) > (Number(data.metadata?.height) || 1920) ? "16:9" : "9:16");
      setAudioSyncComplete(false);
      setAudioSyncStatus("");
      setPendingEditorialCuts([]);
      originalProject.current = null;
      setAppliedRecipe(null);
      setLibraryRefreshKey((key) => key + 1);
      setStatusBanner(`Added ${chosen.length} raw clip${chosen.length === 1 ? "" : "s"} to the timeline. Sync captions when needed.`);
    } catch (err: any) {
      setStatusBanner(err?.message || "Could not add raw clips to the timeline.");
    } finally {
      setIsIngesting(false);
      setIngestStepText("");
    }
  }, [runId, isIngesting, isSyncingAudio, sourceClips, currentUserId, commitSnapshot]);

  const handlePlaceLocalClip = useCallback((clipId: string) => {
    const clip = localRawClipsRef.current.find((item) => item.id === clipId);
    if (clip) {
      if (hasMedia) void handleAppendFiles([clip.file]);
      else void handleIngestFiles([clip.file]);
    }
  }, [hasMedia, handleAppendFiles, handleIngestFiles]);

  useEffect(() => {
    if (!recordingImport || lastRecording.current === recordingImport) return;
    lastRecording.current = recordingImport;
    void handleIngestFiles(recordingImport.file ? [recordingImport.file] : [], recordingImport);
  }, [recordingImport, handleIngestFiles]);

  const applyRecipe = async (recipe: RecipeId) => {
    const original = originalProject.current;
    if (!original || !runId || isApplyingRecipe || isSyncingAudio) return;
    let before = snapshot;
    let recipeSource = original;
    const previousRecipe = appliedRecipe;
    setIsApplyingRecipe(true);
    setAppliedRecipe(recipe);
    setIsPlaying(false);
    try {
      if (recipe === "storyExplainer" && recipeSource.snapshot.rawWords.length === 0) {
        setStatusBanner("Analyzing speech before building Yapping animations...");
        const syncedCuts = await handleSyncAudioCaptions();
        if (syncedCuts === null) {
          setAppliedRecipe(previousRecipe);
          return;
        }
        recipeSource = originalProject.current || original;
        if (recipeSource.snapshot.rawWords.length === 0) {
          setAppliedRecipe(previousRecipe);
          setStatusBanner("No spoken words were found, so Yapping animations could not be matched to this clip.");
          return;
        }
      }

      const styled = await buildRecipeSnapshot(recipeSource.snapshot, recipeSource.cuts, recipe, runId, aspectRatio);
      const timelineChangedDuringApply = Object.keys(before).some(
        (key) => key !== "rawWords" && (currentSnapshot.current as any)[key] !== (before as any)[key]
      );
      if (recipeSource !== originalProject.current || timelineChangedDuringApply) {
        setAppliedRecipe(previousRecipe);
        setStatusBanner("The timeline changed while preparing the style. Select the recipe again to apply it.");
        return;
      }
      commitSnapshot(() => styled);
      setPlayheadSec(0);
      setSelectedRange(null);
      setStatusBanner(`Applied ${STYLE_RECIPES[recipe]}. Undo restores your previous edit.`);
    } catch (err) {
      setAppliedRecipe(previousRecipe);
      setStatusBanner(err instanceof Error ? err.message : "Could not apply style.");
    } finally {
      setIsApplyingRecipe(false);
    }
  };

  const handleSplitAt = useCallback(
    (editSec: number) => {
      commitSnapshot((prev) => ({
        ...prev,
        clips: applyPinpointSplit(prev.clips, editSec),
      }));
    },
    [commitSnapshot]
  );

  const handlePinpointCutRange = useCallback(
    (startSec: number, endSec: number, reason = "Pinpoint Scissor") => {
      commitSnapshot((prev) =>
        applyHydrogenOperations(
          prev,
          [{ tool: "pinpoint_cut", startSec, endSec, reason }],
          silences
        )
      );
      setSelectedRange(null);
    },
    [commitSnapshot, silences]
  );

  const handleCutClipOrRange = useCallback(() => {
    if (selectedRange) {
      handlePinpointCutRange(selectedRange.start, selectedRange.end, "Range Cut");
      return;
    }
    if (selectedClipId) {
      commitSnapshot((prev) => {
        const activeCount = prev.clips.filter((c) => c.enabled).length;
        if (activeCount <= 1) {
          // Deleting the last remaining clip clears the stage cleanly
          window.setTimeout(() => handleClearAllMedia(), 0);
          return prev;
        }
        return {
          ...prev,
          clips: prev.clips.map((c) =>
            c.id === selectedClipId ? { ...c, enabled: false, cutReason: "Removed Clip" } : c
          ),
        };
      });
      setSelectedClipId(null);
    }
  }, [selectedRange, selectedClipId, handlePinpointCutRange, commitSnapshot, handleClearAllMedia]);

  const handleTrimClipRawEdge = useCallback(
    (clipId: string, edge: "left" | "right", deltaSec: number) => {
      const maxSourceEnd = sourceClips.reduce(
        (max, sc) => Math.max(max, (Number(sc.rawStart) || 0) + (Number(sc.duration) || 0)),
        0
      );
      setSnapshot((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => {
          if (c.id !== clipId) return c;
          const speed = c.playbackRate || 1.0;
          const rawDelta = deltaSec * speed;
          if (edge === "left") {
            const nextStart = Math.max(
              0,
              Math.min(c.rawEnd - 0.15, +(c.rawStart + rawDelta).toFixed(2))
            );
            return { ...c, rawStart: nextStart };
          }
          const rawLimit = maxSourceEnd > 0 ? maxSourceEnd : c.rawEnd + 60;
          const nextEnd = Math.min(
            rawLimit,
            Math.max(c.rawStart + 0.15, +(c.rawEnd + rawDelta).toFixed(2))
          );
          return { ...c, rawEnd: nextEnd };
        }),
      }));
      setRenderedDownloadUrl(null);
    },
    [sourceClips]
  );

  const handleSetSpeed = useCallback(
    (rate: number) => {
      if (selectedRange) {
        commitSnapshot((prev) => ({
          ...prev,
          clips: applySliceMutation(prev.clips, selectedRange.start, selectedRange.end, (s) => ({
            ...s,
            playbackRate: rate,
          })),
        }));
        return;
      }
      const targetId =
        selectedClipId ||
        layout.activeClips.find((c) => playheadSec >= c.editStart && playheadSec <= c.editEnd)?.id;
      if (!targetId) return;
      commitSnapshot((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => (c.id === targetId ? { ...c, playbackRate: rate } : c)),
      }));
    },
    [selectedRange, selectedClipId, layout.activeClips, playheadSec, commitSnapshot]
  );

  const handleToggleZoomPunch = useCallback(() => {
    if (selectedRange) {
      commitSnapshot((prev) => ({
        ...prev,
        clips: applySliceMutation(prev.clips, selectedRange.start, selectedRange.end, (s) => ({
          ...s,
          zoom: s.zoom > 1.05 ? 1.0 : 1.18,
        })),
      }));
      return;
    }
    const targetId =
      selectedClipId ||
      layout.activeClips.find((c) => playheadSec >= c.editStart && playheadSec <= c.editEnd)?.id;
    if (!targetId) return;
    commitSnapshot((prev) => ({
      ...prev,
      clips: prev.clips.map((c) =>
        c.id === targetId ? { ...c, zoom: c.zoom > 1.05 ? 1.0 : 1.18 } : c
      ),
    }));
  }, [selectedRange, selectedClipId, layout.activeClips, playheadSec, commitSnapshot]);

  // Play crisp Web Audio scissor-snip & completion chime during autonomous editing animation
  const playEditFxTone = useCallback((kind: "snip" | "done") => {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      if (kind === "snip") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(1180, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.065);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.075);
      } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.35);
      }
      setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 450);
    } catch {}
  }, []);

  const handleSyncAudioCaptions = useCallback((force = false): Promise<Array<{ start: number; end: number; type?: string; reason?: string }> | null> => {
    if (!runId) return Promise.resolve(null);
    const activeSync = audioSyncPromiseRef.current;
    if (activeSync?.runId === runId) return activeSync.promise;

    const token = Symbol("audio-sync");
    setIsSyncingAudio(true);
    setAudioSyncStatus("Starting speech and pause analysis...");
    const promise = (async () => {
      try {
        const analysis = await analyzeEditTableSpeech(
          runId,
          currentUserId,
          force,
          (step) => setAudioSyncStatus(step)
        );
        if (runId !== currentRunIdRef.current) return null;
        const { words, cuts } = analysis;
        latestRawWordsRef.current = words;
        setSnapshot((previous) => ({ ...previous, rawWords: words }));
        setRenderedDownloadUrl(null);
        setSilences(analysis.silences);
        setPendingEditorialCuts(cuts);
        setAudioSyncComplete(true);
        setAudioSyncStatus(words.length ? `Synced ${words.length} spoken words.` : "Sync complete. No spoken words found.");
        if (originalProject.current) {
          originalProject.current = {
            snapshot: { ...originalProject.current.snapshot, rawWords: words },
            cuts,
          };
        }
        return cuts;
      } catch (err: any) {
        setAudioSyncStatus(err?.message || "Audio sync failed.");
        setStatusBanner(err?.message || "Audio sync failed.");
        return null;
      } finally {
        if (audioSyncPromiseRef.current?.token === token) {
          audioSyncPromiseRef.current = null;
          setIsSyncingAudio(false);
        }
      }
    })();
    audioSyncPromiseRef.current = { runId, token, promise };
    return promise;
  }, [runId, currentUserId]);

  // Manual Trigger: Autonomous live-editing movie animation that glides to each mistake and snips it out one by one!
  const handleApplyDetectedCuts = useCallback(async () => {
    if (autoCutInFlightRef.current || autoEditFx?.active) return;
    autoCutInFlightRef.current = true;
    setIsApplyingAutoCuts(true);
    try {
      const availableCuts = audioSyncComplete
        ? pendingEditorialCuts
        : await handleSyncAudioCaptions();
      if (availableCuts === null) return;
      if (availableCuts.length === 0) {
        setStatusBanner("No pending fillers, double words, or pauses left to clean.");
        return;
      }

    setIsPlaying(false);
    const sorted = [...availableCuts].sort((a, b) => a.start - b.start);
    const stepDelayMs = Math.max(220, Math.min(460, Math.round(2800 / Math.max(1, sorted.length))));

    // Save one clean Undo checkpoint before the autonomous pass begins
    setUndoStack((u) => [...u.slice(-24), snapshot]);
    setRedoStack([]);
    setRenderedDownloadUrl(null);
    setPendingEditorialCuts([]);

    let workingClips = [...snapshot.clips];

    for (let i = 0; i < sorted.length; i++) {
      const cut = sorted[i];
      // Locate where this raw cut sits on the current shrinking edited timeline
      const currentLayout = computeTimelineLayout(workingClips);
      const host = currentLayout.activeClips.find(
        (c) => cut.start >= c.rawStart - 0.1 && cut.start <= c.rawEnd + 0.1
      );
      const targetEditSec = host
        ? +(host.editStart + Math.max(0, cut.start - host.rawStart) / (host.playbackRate || 1)).toFixed(2)
        : 0;

      // Step A: Glide playhead & animated scissors right onto this mistake
      setPlayheadSec(targetEditSec);
      setAutoEditFx({
        active: true,
        currentIndex: i + 1,
        total: sorted.length,
        currentLabel: cut.reason || "Dead Pause",
        currentEditSec: targetEditSec,
        snipFlashKey: i + 1,
      });

      await new Promise((r) => setTimeout(r, Math.round(stepDelayMs * 0.58)));

      // Step B: Snip! Fire scissor sound and physically collapse this slice out of Track 3
      playEditFxTone("snip");
      workingClips = trimDetectedCut(workingClips, cut);
      setSnapshot((prev) => ({ ...prev, clips: workingClips }));

      await new Promise((r) => setTimeout(r, Math.round(stepDelayMs * 0.42)));
    }

    // Finale: subtle chime, clear FX, rewind to 00:00 ready to play!
    playEditFxTone("done");
    setAutoEditFx(null);
    setPlayheadSec(0);

    const beforeDur = computeTimelineLayout(snapshot.clips).totalEditDuration;
    const afterDur = computeTimelineLayout(workingClips).totalEditDuration;
    const savedSec = Math.max(0, +(beforeDur - afterDur).toFixed(1));
    const savedPct = beforeDur > 0.1 ? Math.round((savedSec / beforeDur) * 100) : 0;
    const removedLabel =
      savedSec >= 60
        ? `${Math.floor(savedSec / 60)}m ${(savedSec % 60).toFixed(1)}s`
        : `${savedSec.toFixed(1)}s`;

    const summary = sorted
      .slice(0, 4)
      .map((c) => `${c.reason || "Pause"} (${c.start.toFixed(1)}s)`)
      .join(", ");

    setStatusBanner(
      `Cleaned ${sorted.length} cuts — removed ${removedLabel} (${formatTimecode(beforeDur)} → ${formatTimecode(afterDur)}).`
    );

    setChatMessages((prev) => [
      ...prev,
      {
        id: nextTableId("a"),
        role: "assistant",
        text: `Cleaned ${sorted.length} moments — removed ${removedLabel} of dead air, fillers & retakes (saved ${savedPct}% · ${formatTimecode(beforeDur)} → ${formatTimecode(afterDur)}). Trimmed: ${summary}${sorted.length > 4 ? ` +${sorted.length - 4} more` : ""}.`,
        timestamp: nowClockLabel(),
        operations: sorted.map((c) => ({
          tool: "pinpoint_cut" as const,
          startSec: c.start,
          endSec: c.end,
          reason: c.reason,
        })),
      },
    ]);
    } finally {
      autoCutInFlightRef.current = false;
      setIsApplyingAutoCuts(false);
    }
  }, [pendingEditorialCuts, autoEditFx?.active, snapshot, playEditFxTone, audioSyncComplete, handleSyncAudioCaptions]);

  useEffect(() => {
    setSpeakerCutoutUrl(null);
    setBehindSpeakerEnabled(false);
  }, [runId]);

  const ensureSpeakerCutout = useCallback(async () => {
    if (speakerCutoutUrl) return;
    if (!runId || !hasMedia || isGeneratingCutout) throw new Error("Wait for the speaker cutout to finish.");
    setIsGeneratingCutout(true);
    setStatusBanner("Creating speaker cutout so animations can play behind you...");
    try {
      const res = await fetch(getApiUrl("/api/edit-table/speaker-cutout"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runId, userId: currentUserId, quality: "balanced" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || "Could not create speaker cutout.");
      const finalData = data.jobId
        ? await pollEditTableJob(data.jobId, (step) => setStatusBanner(step), 42 * 60 * 1000)
        : data;
      const url = finalData?.speakerCutoutUrl ? getApiUrl(finalData.speakerCutoutUrl) : null;
      if (!url) throw new Error("Speaker cutout did not return a video.");
      if (runId !== currentRunIdRef.current) return;
      setSpeakerCutoutUrl(`${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`);
    } finally {
      setIsGeneratingCutout(false);
    }
  }, [runId, hasMedia, isGeneratingCutout, speakerCutoutUrl, currentUserId]);

  const handleToggleBehindSpeaker = useCallback(async () => {
    if (!hasMedia || isGeneratingCutout) return;
    const enabled = !behindSpeakerEnabled;
    try {
      if (enabled) await ensureSpeakerCutout();
      if (runId !== currentRunIdRef.current) return;
      setBehindSpeakerEnabled(enabled);
      commitSnapshot(prev => ({
        ...prev,
        animations: prev.animations.map(a => a.htmlOverlay && a.placement !== "fullscreen"
          ? { ...a, behindSpeaker: enabled } : a),
      }));
      setStatusBanner(enabled ? "Speaker cutout ready." : "Animations moved in front.");
    } catch (err: any) {
      setStatusBanner(err?.message || "Could not create the speaker cutout.");
    }
  }, [hasMedia, isGeneratingCutout, behindSpeakerEnabled, ensureSpeakerCutout, runId, commitSnapshot]);

  // AI Beat-Matched Transparent HTML/SVG Overlay Generator (video-use + Z Animator patterns)
  const handleGenerateHtmlOverlays = useCallback(
    async (opts: {
      templateId: HtmlOverlayTemplateId;
      mode: "full" | "beat";
      range?: PinpointRange;
      titleStyle?: "outline" | "solid";
      titleText?: string;
      userInstruction?: string;
      behindSpeaker?: boolean;
    }) => {
      if (!hasMedia || isGeneratingOverlays) return;
      setIsGeneratingOverlays(true);
      setStatusBanner("Analyzing your spoken script and generating beat-matched motion graphics...");
      try {
        let wordsForOverlays = editedWords;
        if (!opts.titleText && wordsForOverlays.length === 0 && runId && !audioSyncComplete) {
          setStatusBanner("Syncing spoken words first to match your exact beats...");
          const synced = await handleSyncAudioCaptions();
          if (currentRunIdRef.current !== runId) return;
          if (synced !== null && latestRawWordsRef.current.length > 0) {
            wordsForOverlays = mapWordsToEditedTimeline(
              latestRawWordsRef.current,
              layout.activeClips
            );
          }
        }

        const range = selectedRange ?? opts.range;
        const targetStartSec = opts.mode === "beat" ? range?.start ?? playheadSec : null;
        const targetEndSec = targetStartSec === null ? null
          : range?.end ?? Math.min(layout.totalEditDuration, targetStartSec + 3.6);

        const wantBehind = opts.behindSpeaker ?? behindSpeakerEnabled;
        if (wantBehind) {
          await ensureSpeakerCutout();
          if (currentRunIdRef.current !== runId) return;
        }
        setStatusBanner("Creating animations matched to your video...");
        const { ops, summary, billing } = await requestOverlayOperations({
          runId, aspectRatio, templateId: opts.templateId, durationSec: layout.totalEditDuration,
          words: wordsForOverlays.map(w => ({ word: w.word, start: w.editStart, end: w.editEnd })),
          targetStartSec, targetEndSec, userInstruction: opts.userInstruction,
          engine: assistantEngine, reasoningEffort: assistantEffort, userId: currentUserId,
          behindSpeaker: wantBehind,
          titleStyle: opts.titleStyle, titleText: opts.titleText,
          captionsEnabled: snapshot.captionsEnabled,
        });
        if (billing) recordEditTableBilling(billing);
        if (currentRunIdRef.current !== runId) return;
        if (ops.length > 0) {
          const taggedOps = ops.map((op) => ({
            ...op,
            behindSpeaker:
              op.placement === "fullscreen"
                ? false
                : typeof op.behindSpeaker === "boolean"
                ? op.behindSpeaker
                : wantBehind,
          }));
          commitSnapshot((prev) => applyHydrogenOperations(prev, taggedOps, silences));
          const firstStart = Number(ops[0].startSec) || 0;
          setPlayheadSec(+Math.min(layout.totalEditDuration, firstStart + Math.min(0.5, (Number(ops[0].endSec) - firstStart) / 2)).toFixed(2));
        }

        setStatusBanner(summary || `Added ${ops.length} animation${ops.length === 1 ? "" : "s"} to your video.`);
        setChatMessages((prev) => [
          ...prev,
          {
            id: nextTableId("ov"),
            role: "assistant",
            text: summary || `Added ${ops.length} animation${ops.length === 1 ? "" : "s"} to your timeline.`,
            timestamp: nowClockLabel(),
            operations: ops,
          },
        ]);
      } catch (err: any) {
        if (currentRunIdRef.current !== runId) return;
        const text = err?.message || "Could not generate animations. Try a different phrase.";
        setStatusBanner(text);
        setChatMessages(prev => [...prev, { id: nextTableId("error"), role: "assistant", text, timestamp: nowClockLabel() }]);
      } finally {
        setIsGeneratingOverlays(false);
      }
    },
    [
      hasMedia,
      isGeneratingOverlays,
      aspectRatio,
      selectedRange,
      playheadSec,
      layout.totalEditDuration,
      layout.activeClips,
      runId,
      editedWords,
      audioSyncComplete,
      handleSyncAudioCaptions,
      commitSnapshot,
      silences,
      assistantEngine,
      assistantEffort,
      currentUserId,
      recordEditTableBilling,
      behindSpeakerEnabled,
      ensureSpeakerCutout,
      snapshot.captionsEnabled,
    ]
  );

  // Remake Any Video Style: measures a reference clip and remakes the current timeline to match
  const handleRemakeFromReferenceVideo = useCallback(
    async (file: File) => {
      if (!runId || !hasMedia || isRemakingVideo) return;
      setIsRemakingVideo(true);
      setStatusBanner(`Analyzing "${file.name}" to match its pacing, look, and animations...`);
      try {
        let wordsForRemake = editedWords;
        if (!audioSyncComplete) {
          const synced = await handleSyncAudioCaptions();
          if (synced !== null) {
            wordsForRemake = mapWordsToEditedTimeline(latestRawWordsRef.current, layout.activeClips);
          }
        }
        const form = new FormData();
        form.append("referenceVideo", file);
        form.append("runId", runId);
        form.append("engine", assistantEngine);
        form.append("durationSec", String(layout.totalEditDuration));
        form.append(
          "words",
          JSON.stringify(wordsForRemake.map((w) => ({ word: w.word, start: w.editStart, end: w.editEnd })))
        );
        const res = await fetch(getApiUrl("/api/edit-table/remake-video"), {
          method: "POST",
          body: form,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) throw new Error(data?.error || "Could not remake video style.");

        const overlayOps: HydrogenOperation[] = (Array.isArray(data.overlays) ? data.overlays : []).map((ov: any) => ({
          tool: "add_animation" as const,
          startSec: Number(ov.startSec) || 0,
          endSec: Number(ov.endSec) || 3.5,
          template: (ov.template || "callout_pill") as AnimationTemplateId,
          headline: String(ov.headline || "Animation"),
          metric: ov.metric ? String(ov.metric) : undefined,
          subtext: ov.subtext ? String(ov.subtext) : undefined,
          placement: ov.placement || "above_head",
          behindSpeaker: Boolean(ov.behindSpeaker),
          htmlOverlay: ov.htmlOverlay,
          imageUrl: ov.imageUrl,
        }));

        if (overlayOps.some(op => op.behindSpeaker)) await ensureSpeakerCutout();
        if (currentRunIdRef.current !== runId) return;
        commitSnapshot((prev) => {
          let next = applyCameraMotionPreset(prev, (data.cameraPreset || "beast_fast") as CameraStylePresetId, null);
          next = {
            ...next,
            colorGrade: (data.colorGrade || next.colorGrade) as any,
            captionStyle: (data.captionStyle || next.captionStyle) as CaptionStyleId,
            captionsEnabled: true,
          };
          if (overlayOps.length > 0) {
            next = applyHydrogenOperations(next, overlayOps, silences);
          }
          return next;
        });

        setStatusBanner(data.summary || "Remade your video style to match the reference clip.");
        setChatMessages((prev) => [
          ...prev,
          {
            id: nextTableId("remake"),
            role: "assistant",
            text: data.summary || "Remade your video pacing, color, captions, and animations to match the reference video.",
            timestamp: nowClockLabel(),
          },
        ]);
      } catch (err: any) {
        setStatusBanner(err?.message || "Could not remake video style.");
      } finally {
        setIsRemakingVideo(false);
      }
    },
    [
      runId,
      hasMedia,
      isRemakingVideo,
      ensureSpeakerCutout,
      editedWords,
      audioSyncComplete,
      handleSyncAudioCaptions,
      layout.activeClips,
      layout.totalEditDuration,
      assistantEngine,
      commitSnapshot,
      silences,
    ]
  );

  // Maya AI (Vivix W1.2) Video-to-Video Generator (Background Swap, Camera Move, Multi-Angle)
  const handleRunMayaVideoEdit = useCallback(
    async (
      req: MayaEditRequest & { startSec?: number; endSec?: number }
    ) => {
      if (!hasMedia) return;
      if (!runId) {
        setMayaJob({
          active: false,
          label: req.label,
          statusText: "Upload required",
          error: "Upload a video while connected to the server to run Maya AI edits.",
        });
        return;
      }

      const requestedStart = Number.isFinite(req.startSec)
        ? Number(req.startSec)
        : selectedRange?.start ?? playheadSec;
      const startEditSec = Math.max(0, Math.min(Math.max(0, layout.totalEditDuration - 0.1), requestedStart));
      const requestedRangeEnd = Number.isFinite(req.endSec) ? Number(req.endSec) : selectedRange?.end;
      const requestedEnd = Number.isFinite(requestedRangeEnd) && Number(requestedRangeEnd) > startEditSec
        ? Number(requestedRangeEnd)
        : null;
      const rangeSpan = requestedEnd === null ? 0 : requestedEnd - startEditSec;
      const hasTargetRange = requestedEnd !== null;
      const requestedSpan = Math.max(5, Math.min(15, Math.ceil(hasTargetRange ? rangeSpan : Number(req.durationSec) || 5)));
      const apiDuration = requestedSpan;
      const targetSpan = hasTargetRange ? Math.min(15, rangeSpan) : requestedSpan;
      const endEditSec = +Math.min(layout.totalEditDuration, startEditSec + targetSpan).toFixed(2);
      const rawStart = editTimeToRawTime(startEditSec, layout.activeClips).rawSec;
      const mappedRawEnd = editTimeToRawTime(endEditSec, layout.activeClips).rawSec;
      const maxRawEnd = sourceClips.reduce((mx, sc) => Math.max(mx, sc.rawEnd), rawStart + apiDuration);
      const rawEnd = Math.min(maxRawEnd, Math.max(rawStart + 1.5, mappedRawEnd));

      setIsPlaying(false);
      setMayaJob({
        active: true,
        label: req.label,
        statusText: "Preparing clip for Maya AI...",
        error: null,
      });

      try {
        const sceneId = `et_${runId.slice(-16)}_${Date.now().toString(36)}`.replace(/[^a-zA-Z0-9_-]/g, "_");
        const startRes = await fetch(getApiUrl("/api/edit-table/vivix/jobs"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sceneId,
            prompt: req.prompt,
            duration: apiDuration,
            aspectRatio,
            resolution: req.resolution || "720p",
            runId,
            rawStart,
            rawEnd,
          }),
        });
        const startJson = await startRes.json().catch(() => ({}));
        if (!startRes.ok || !startJson?.jobId) {
          throw new Error(startJson?.error || `Maya AI failed to start (${startRes.status})`);
        }
        void useAppStore.getState().fetchBalance?.(currentUserId);

        const jobId = String(startJson.jobId);
        let finalUrl = startJson.url || "";
        let status = String(startJson.status || "queued");

        const deadline = Date.now() + 6 * 60 * 1000;
        while (!finalUrl && Date.now() < deadline) {
          setMayaJob({
            active: true,
            label: req.label,
            statusText: status === "processing" ? `Rendering "${req.label}"...` : "Maya AI queued...",
            error: null,
          });
          await new Promise((r) => setTimeout(r, 3200));
          const pollRes = await fetch(getApiUrl(`/api/edit-table/vivix/jobs/${encodeURIComponent(jobId)}`));
          const pollJson = await pollRes.json().catch(() => ({}));
          if (!pollRes.ok) {
            throw new Error(pollJson?.error || "Could not check Maya AI render status.");
          }
          status = String(pollJson.status || "processing");
          if (status === "failed") {
            throw new Error(pollJson?.error || "Maya AI generation failed (credits refunded).");
          }
          if (status === "completed" && pollJson?.url) {
            finalUrl = pollJson.url;
            break;
          }
        }

        if (!finalUrl) {
          throw new Error("Maya AI render timed out. Check your account credits or try a 5s slice.");
        }

        // Cache locally into the run folder for fast playback + free FFmpeg export
        setMayaJob({
          active: true,
          label: req.label,
          statusText: "Syncing onto timeline...",
          error: null,
        });
        let usableUrl = finalUrl;
        try {
          const cacheRes = await fetch(getApiUrl("/api/edit-table/maya-cache"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ runId, videoUrl: finalUrl }),
          });
          const cacheJson = await cacheRes.json().catch(() => null);
          if (cacheRes.ok && cacheJson?.localAssetUrl) {
            usableUrl = getApiUrl(cacheJson.localAssetUrl);
          }
        } catch {}

        commitSnapshot((prev) => {
          const isBgEdit =
            /\b(background|backdrop|studio|loft|rooftop|office|room|scene)\b/i.test(
              `${req.label || ""} ${req.prompt || ""}`
            );
          const bgStart = selectedRange ? selectedRange.start : 0;
          const bgEnd = selectedRange ? selectedRange.end : Math.max(endEditSec, layout.totalEditDuration);
          return {
            ...prev,
            clips: applyMayaVideoClip(prev.clips, startEditSec, endEditSec, usableUrl, req.label),
            backgrounds: isBgEdit
              ? [
                  ...prev.backgrounds.filter((b) => b.endSec <= bgStart || b.startSec >= bgEnd),
                  {
                    id: nextTableId("bg"),
                    startSec: bgStart,
                    endSec: bgEnd,
                    preset: "midnight_slate" as SamBgPresetId,
                    label: `AI BG · ${req.label}`,
                    cutoutMode: "depth_behind_speaker" as const,
                  },
                ]
              : prev.backgrounds,
          };
        });
        setPlayheadSec(+Math.min(layout.totalEditDuration, startEditSec + 0.1).toFixed(2));
        setMayaJob(null);
        setStatusBanner(`Maya AI "${req.label}" applied from ${formatTimecode(startEditSec)} to ${formatTimecode(endEditSec)}.`);
        setChatMessages((prev) => [
          ...prev,
          {
            id: nextTableId("maya"),
            role: "assistant",
            text: `Applied Maya AI (${req.label}) from ${formatTimecode(startEditSec)} to ${formatTimecode(endEditSec)} while keeping your speech in sync.`,
            timestamp: nowClockLabel(),
          },
        ]);
      } catch (err: any) {
        void useAppStore.getState().fetchBalance?.(currentUserId);
        const msg = err?.message || "Maya AI edit failed.";
        setMayaJob({
          active: false,
          label: req.label,
          statusText: "Failed",
          error: msg,
        });
        setStatusBanner(msg);
      }
    },
    [hasMedia, runId, selectedRange, layout.totalEditDuration, layout.activeClips, playheadSec, sourceClips, aspectRatio, commitSnapshot]
  );

  // Happy AI (HappyWan Prime) video-to-video edit. The provider quote and
  // generation endpoints both charge the authenticated user's credits.
  const handleRunHappyVideoEdit = useCallback(
    async (req: HappyEditRequest) => {
      if (!hasMedia || !videoUrl) return;
      if (!runId) {
        setHappyJob({ active: false, label: req.label, statusText: "Upload required", error: "Upload a video while connected to the server to run Happy AI edits." });
        return;
      }
      const startEditSec = Math.max(0, Math.min(Math.max(0, layout.totalEditDuration - 0.1), playheadSec));
      const requestedSpan = Math.max(5, Math.min(15, Number(req.durationSec) || 5));
      const apiDuration = Math.round(requestedSpan);
      const endEditSec = +Math.min(layout.totalEditDuration, startEditSec + requestedSpan).toFixed(2);
      const inputDuration = Math.max(sourceClips.reduce((max, clip) => Math.max(max, Number(clip.rawEnd) || Number(clip.duration) || 0), 0), apiDuration);
      const resolvedHappyModel = req.model === "happywan-standard" ? "happywan-standard" : "happywan-prime";
      const happyTierLabel = resolvedHappyModel === "happywan-standard" ? "HappyWan Standard" : "HappyWan Prime";
      setIsPlaying(false);
      setHappyJob({ active: true, label: req.label, statusText: `Preparing clip for ${happyTierLabel}...`, error: null });
      try {
        const startRes = await fetch(getApiUrl("/api/magi2/generate"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: resolvedHappyModel,
            mode: "multi_reference",
            prompt: req.prompt,
            duration: apiDuration,
            resolution: req.resolution || "720p",
            aspect_ratio: aspectRatio,
            videos: [videoUrl.startsWith("blob:") ? `/api/edit-table/asset/${runId}/raw_video.mp4` : videoUrl],
            inputVideoDuration: inputDuration,
            projectId: runId,
            purpose: "edit_table",
            creditReason: "edit_table_happy_ai",
          }),
        });
        const startJson = await startRes.json().catch(() => ({}));
        if (!startRes.ok || !startJson?.jobId) throw new Error(startJson?.error || `Happy AI failed to start (${startRes.status})`);
        const jobId = String(startJson.jobId);
        let finalUrl = String(startJson.videoUrl || startJson.url || "");
        let status = String(startJson.status || "queued");
        const deadline = Date.now() + 8 * 60 * 1000;
        while (!finalUrl && Date.now() < deadline) {
          setHappyJob({ active: true, label: req.label, statusText: status === "processing" ? `Rendering "${req.label}" (${happyTierLabel})...` : `${happyTierLabel} queued...`, error: null });
          await new Promise((resolve) => setTimeout(resolve, 3200));
          const pollRes = await fetch(getApiUrl(`/api/magi2/status/${encodeURIComponent(jobId)}`));
          const pollJson = await pollRes.json().catch(() => ({}));
          if (!pollRes.ok) throw new Error(pollJson?.error || "Could not check Happy AI render status.");
          status = String(pollJson.status || "processing");
          if (["failed", "error", "cancelled"].includes(status)) throw new Error(pollJson?.error || "Happy AI generation failed (credits refunded).");
          if (status === "completed") finalUrl = String(pollJson.videoUrl || pollJson.url || "");
        }
        if (!finalUrl) throw new Error("Happy AI render timed out. Check your account credits or try a shorter slice.");
        setHappyJob({ active: true, label: req.label, statusText: "Syncing onto timeline...", error: null });
        let usableUrl = finalUrl;
        try {
          const cacheRes = await fetch(getApiUrl("/api/edit-table/maya-cache"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId, videoUrl: finalUrl }) });
          const cacheJson = await cacheRes.json().catch(() => null);
          if (cacheRes.ok && cacheJson?.localAssetUrl) usableUrl = getApiUrl(cacheJson.localAssetUrl);
        } catch {}
        commitSnapshot((prev) => {
          const isBgEdit =
            /\b(background|backdrop|studio|loft|rooftop|office|room|scene)\b/i.test(
              `${req.label || ""} ${req.prompt || ""}`
            );
          const bgStart = selectedRange ? selectedRange.start : 0;
          const bgEnd = selectedRange ? selectedRange.end : Math.max(endEditSec, layout.totalEditDuration);
          return {
            ...prev,
            clips: applyMayaVideoClip(prev.clips, startEditSec, endEditSec, usableUrl, `${happyTierLabel}: ${req.label}`),
            backgrounds: isBgEdit
              ? [
                  ...prev.backgrounds.filter((b) => b.endSec <= bgStart || b.startSec >= bgEnd),
                  {
                    id: nextTableId("bg"),
                    startSec: bgStart,
                    endSec: bgEnd,
                    preset: "midnight_slate" as SamBgPresetId,
                    label: `AI BG · ${req.label}`,
                    cutoutMode: "depth_behind_speaker" as const,
                  },
                ]
              : prev.backgrounds,
          };
        });
        setPlayheadSec(+Math.min(layout.totalEditDuration, startEditSec + 0.1).toFixed(2));
        setHappyJob(null);
        setStatusBanner(`Happy AI "${req.label}" applied from ${formatTimecode(startEditSec)} to ${formatTimecode(endEditSec)}.`);
        setChatMessages((prev) => [...prev, { id: nextTableId("happy"), role: "assistant", text: `Applied Happy AI (${req.label}) from ${formatTimecode(startEditSec)} to ${formatTimecode(endEditSec)} with credits charged by the provider.`, timestamp: nowClockLabel() }]);
      } catch (err: any) {
        const msg = err?.message || "Happy AI edit failed.";
        setHappyJob({ active: false, label: req.label, statusText: "Failed", error: msg });
        setStatusBanner(msg);
      }
    },
    [hasMedia, videoUrl, runId, selectedRange, layout.totalEditDuration, playheadSec, sourceClips, aspectRatio, commitSnapshot]
  );

  const handleEditCaptionPhrase = useCallback(
    (phraseWords: Array<{ word: string; rawStart: number; rawEnd: number }>, nextText: string) => {
      const tokens = nextText.trim().split(/\s+/).filter(Boolean);
      if (tokens.length === 0 || phraseWords.length === 0) return;
      commitSnapshot((prev) => {
        const nextRaw = prev.rawWords.map((w) => ({ ...w }));
        const matchedIndices: number[] = [];
        for (const pw of phraseWords) {
          const idx = nextRaw.findIndex(
            (rw, i) =>
              !matchedIndices.includes(i) &&
              Math.abs(Number(rw.start) - pw.rawStart) < 0.03
          );
          if (idx >= 0) matchedIndices.push(idx);
        }
        if (matchedIndices.length === 0) return prev;
        // Update words in-place; if user shortened or lengthened the phrase, merge extra words cleanly into the last slot
        matchedIndices.forEach((rawIdx, pos) => {
          if (pos < tokens.length - 1) {
            nextRaw[rawIdx] = { ...nextRaw[rawIdx], word: tokens[pos] };
          } else if (pos === matchedIndices.length - 1) {
            nextRaw[rawIdx] = { ...nextRaw[rawIdx], word: tokens.slice(pos).join(" ") };
          } else if (pos < tokens.length) {
            nextRaw[rawIdx] = { ...nextRaw[rawIdx], word: tokens[pos] };
          } else {
            nextRaw[rawIdx] = { ...nextRaw[rawIdx], word: "" };
          }
        });
        return { ...prev, rawWords: nextRaw.filter((w) => w.word.trim().length > 0) };
      });
    },
    [commitSnapshot]
  );

  const handlePolishMyReel = useCallback(async () => {
    if (!hasMedia || isPolishingReel || isApplyingAutoCuts) return;
    setIsPolishingReel(true);
    setStatusBanner("Polishing reel: syncing speech, cleaning pauses, pacing camera & building motion graphics...");
    try {
      // 1. Auto-Clean fillers (uhh/um), double words & dead pauses (auto-runs speech sync if needed)
      await handleApplyDetectedCuts();

      // 2. Apply Beast fast-paced camera motion + enable Captions
      commitSnapshot((prev) => ({
        ...applyCameraMotionPreset(prev, "beast_fast", null),
        captionsEnabled: true,
      }));

      // 3. Generate script-matched visual animations (AI auto-picks best style)
      await handleGenerateHtmlOverlays({
        templateId: "auto",
        mode: "full",
      });

      setStatusBanner("Reel polished: fillers trimmed, camera paced, captions on, and motion graphics added.");
      setChatMessages((prev) => [
        ...prev,
        {
          id: nextTableId("polish"),
          role: "assistant",
          text: "Polished your reel in 1 click:\n• Cleaned fillers (uhh/um) and dead pauses\n• Applied dynamic camera pacing\n• Enabled synced captions\n• Added animations on key moments",
          timestamp: nowClockLabel(),
        },
      ]);
    } catch (err: any) {
      setStatusBanner(err?.message || "Could not finish polishing reel.");
    } finally {
      setIsPolishingReel(false);
    }
  }, [
    hasMedia,
    isPolishingReel,
    isApplyingAutoCuts,
    handleApplyDetectedCuts,
    commitSnapshot,
    handleGenerateHtmlOverlays,
  ]);

  // Free FFmpeg Camera Motion & Beast Fast-Cut Pacing
  const handleApplyCameraPreset = useCallback(
    (preset: CameraStylePresetId) => {
      if (!hasMedia) return;
      commitSnapshot((prev) => {
        // If user highlighted a green range on the timeline, slice at the range edges
        // and apply the camera motion specifically to the clips inside that range.
        if (selectedRange && preset !== "reset") {
          let slicedClips = applyPinpointSplit(prev.clips, selectedRange.start);
          slicedClips = applyPinpointSplit(slicedClips, selectedRange.end);
          const slicedLayout = computeTimelineLayout(slicedClips);
          const inRangeIds = new Set(
            slicedLayout.activeClips
              .filter(
                (c) =>
                  c.editEnd > selectedRange.start + 0.04 &&
                  c.editStart < selectedRange.end - 0.04
              )
              .map((c) => c.id)
          );
          if (inRangeIds.size > 0) {
            if (preset === "beast_fast") {
              // Apply beast_fast only to clips inside the selected range
              const rangeOnly = applyCameraMotionPreset(
                { ...prev, clips: slicedClips.filter((c) => inRangeIds.has(c.id)) },
                "beast_fast"
              ).clips;
              const nextClips: typeof slicedClips = [];
              let inserted = false;
              for (const c of slicedClips) {
                if (inRangeIds.has(c.id)) {
                  if (!inserted) {
                    nextClips.push(...rangeOnly);
                    inserted = true;
                  }
                } else {
                  nextClips.push(c);
                }
              }
              return { ...prev, clips: nextClips };
            }
            let idx = 0;
            return {
              ...prev,
              clips: slicedClips.map((c) => {
                if (!inRangeIds.has(c.id)) return c;
                const motion =
                  preset === "pan_sweep"
                    ? idx++ % 2 === 0
                      ? "pan_right"
                      : "pan_left"
                    : preset;
                return { ...c, cameraMotion: motion };
              }),
            };
          }
        }
        const targetId = preset === "beast_fast" || preset === "reset" ? null : selectedClipId;
        return applyCameraMotionPreset(prev, preset, targetId);
      });
      const label =
        preset === "beast_fast"
          ? "Applied Beast fast-paced cuts and punch-in zooms across your timeline."
          : preset === "zoom_in"
          ? "Added smooth push-in zoom."
          : preset === "zoom_out"
          ? "Added smooth pull-back zoom."
          : preset === "pan_sweep"
          ? "Added smooth horizontal cinema pan."
          : "Reset camera motion and zoom back to 1.0x.";
      setStatusBanner(label);
      setChatMessages([
        {
          id: nextTableId("msg"),
          role: "assistant",
          text: label,
          timestamp: nowClockLabel(),
        },
      ]);
    },
    [hasMedia, selectedClipId, selectedRange, commitSnapshot]
  );

  // On-demand ElevenLabs SFX Director (only runs when user explicitly asks for sound effects)
  const handlePlanElevenLabsSfx = useCallback(
    async (userInstruction = "") => {
      if (!runId) {
        setStatusBanner("Upload a video first to add sound effects.");
        return;
      }
      setIsAssistantThinking(true);
      setStatusBanner("Analyzing script & generating ElevenLabs sound effects...");
      try {
        let wordsForSfx = editedWords;
        if (wordsForSfx.length === 0 && !audioSyncComplete) {
          setStatusBanner("Syncing spoken script first for context-matched SFX...");
          const synced = await handleSyncAudioCaptions();
          if (currentRunIdRef.current !== runId) return;
          if (synced !== null && latestRawWordsRef.current.length > 0) {
            wordsForSfx = mapWordsToEditedTimeline(
              latestRawWordsRef.current,
              layout.activeClips
            );
          }
        }

        setStatusBanner("Generating ElevenLabs sound effects from your script...");
        const res = await fetch(getApiUrl("/api/edit-table/plan-sfx"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            runId,
            words: wordsForSfx,
            animations: snapshot.animations,
            durationSec: Math.max(3, layout.totalEditDuration || 20),
            userInstruction,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || "Could not generate sound effects.");
        }
        const cues = (Array.isArray(data.cues) ? data.cues : []).map((c: any) => ({
          id: String(c.id || nextTableId("sfx")),
          timeSec: Number(c.timeSec) || 0,
          kind: (c.type === "pop" || c.type === "ding" || c.type === "hit" || c.type === "riser" ? c.type : "whoosh") as "whoosh" | "pop" | "ding" | "hit" | "riser",
          label: String(c.label || "SFX"),
          audioUrl: c.audioUrl || undefined,
          filePath: c.filePath || undefined,
          volume: typeof c.volume === "number" ? c.volume : 0.2,
          prompt: c.prompt || undefined,
        }));
        commitSnapshot((prev) => ({
          ...prev,
          sfxCues: cues,
        }));
        const bulletSummary =
          cues.length > 0
            ? `Added ${cues.length} ElevenLabs sound effects from your script:\n` +
              cues.map((c: any) => `• ${formatTimecode(c.timeSec)} — ${c.label}`).join("\n")
            : data.summary || "No sound effects were added.";
        setStatusBanner(data.summary || `Added ${cues.length} ElevenLabs sound effects.`);
        setChatMessages((prev) => [
          ...prev,
          {
            id: nextTableId("msg"),
            role: "assistant",
            text: bulletSummary,
            timestamp: nowClockLabel(),
          },
        ]);
      } catch (err: any) {
        setStatusBanner(err?.message || "Sound effect generation failed.");
      } finally {
        setIsAssistantThinking(false);
      }
    },
    [
      runId,
      editedWords,
      audioSyncComplete,
      handleSyncAudioCaptions,
      layout.activeClips,
      snapshot.animations,
      layout.totalEditDuration,
      commitSnapshot,
    ]
  );

  // Right-Side Edit Assistant Handler (Backend AI first, instant local timeline engine fallback if server unavailable)
  const handleSendAssistantMessage = useCallback(
    async (text: string, mode: "edit" | "ask" = "edit") => {
      const adviceOnly = mode === "ask" || /^(?:how (?:do|can|would|should)|what|where|why|when|which|suggest|recommend|should I|give me ideas|can you (?:suggest|recommend|explain))\b/i.test(text);
      const shortcut = !adviceOnly && !/\b(?:don't|do not|never|without|except|and|then|instead|remove animations?|delete animations?|clear animations?|replace|change|move)\b|\d+:\d+|\d+\s*(?:s\b|seconds?\b|to\b|-)/i.test(text);
      const userMsg: HydrogenChatMessage = {
        id: nextTableId("u"),
        role: "user",
        text,
        timestamp: nowClockLabel(),
      };
      setChatMessages((prev) => [...prev, userMsg]);

      const depth = /\b(?:behind|backside|back side|in the background)\b/i.test(text);
      const kinetic = /\b(?:kinetic (?:energy|text|typography|title)|animated? text|typography|outline[d]? (?:text|title|words?))\b/i.test(text)
        || (depth && /\b(?:text|title|words?|headline)\b/i.test(text));
      const titleText = text.match(/["\u201c]([^"\u201d]{1,38})["\u201d]/)?.[1];
      const titleStyle = /outline|stroke|hollow/i.test(text) ? "outline" : "solid";
      if (shortcut && kinetic && !/\b(?:remove|delete|disable|off|clear|hide|stop|no)\b/i.test(text)) {
        await handleGenerateHtmlOverlays({
          templateId: "auto", titleStyle, titleText, behindSpeaker: depth || behindSpeakerEnabled,
          mode: selectedRange || titleText || /\bhere\b/i.test(text) ? "beat" : "full",
          userInstruction: text,
        });
        return;
      }

      // Direct trigger from chat for Free FFmpeg Camera Motion & Beast Fast Cuts
      if (shortcut && /\b(beast\s*(edit|cut|cuts|zoom|pace)|fast[- ]?paced?\s*cut|punch[- ]?in|zoom[- ]?in|zoom[- ]?out|pull[- ]?back|cinema pan|camera pan|reset camera)\b/i.test(text) && !/\bmaya\b/i.test(text)) {
        const preset: CameraStylePresetId = /reset camera/i.test(text)
          ? "reset"
          : /zoom[- ]?out|pull[- ]?back/i.test(text)
          ? "zoom_out"
          : /pan/i.test(text)
          ? "pan_sweep"
          : /beast|fast[- ]?paced?|punch[- ]?in/i.test(text)
          ? "beast_fast"
          : "zoom_in";
        handleApplyCameraPreset(preset);
        return;
      }

      // Direct trigger from chat for ElevenLabs SFX Director (talking-head sparse mode)
      if (shortcut && /\b(sfx|sound effect|sound effects|elevenlabs|whoosh|foley|audio accent)\b/i.test(text)) {
        void handlePlanElevenLabsSfx(text);
        return;
      }

      // Direct trigger from chat for AI visual animations & motion graphics
      if (
        shortcut &&
        !/\bmaya\b/i.test(text) &&
        /\b(animations?|animate|visuals?|b[- ]?roll|cutaways?|paper card|manim|story art|motion graphic|edu|educational|chalkboard|diagram|illustrated|overlays matched|beat[- ]?matched|clay 3d|stickman|anime|paper cut|spatial glass)\b/i.test(
          text
        ) &&
        !/\b(remove|delete|clear|hide)\s+(the\s+)?(animations?|overlays?|graphics?)\b/i.test(text) &&
        !/\b(cut\s*out|cutout|behind\s+(?:me|speaker|the\s+speaker)|text\s+behind)\b/i.test(text)
      ) {
        const tpl: HtmlOverlayTemplateId = /manim|chalk|blackboard|3blue1brown|3b1b|formula|vector|geometry/i.test(text)
          ? "chalkboard_edu"
          : /story art|illustrat|image|picture|artwork/i.test(text)
          ? "illustrated_card"
          : /clay 3d|clay/i.test(text)
          ? "clay3d"
          : /stickman|stick figure/i.test(text)
          ? "stickman"
          : /anime|manga/i.test(text)
          ? "anime"
          : /glass|spatial/i.test(text)
          ? "glass"
          : /paper cut|diorama/i.test(text)
          ? "paperCut"
          : /paper card|editorial/i.test(text)
          ? "minimal_edu"
          : "auto";
        const isSingle = Boolean(selectedRange) || /\b(here|this beat|at \d|selected)\b/i.test(text);
        void handleGenerateHtmlOverlays({
          templateId: tpl,
          mode: isSingle ? "beat" : "full",
          userInstruction: text,
        });
        return;
      }

      // Direct trigger from chat for filler ("uhh"/"um") / double-word / retake / pause auto-clean
      // Also works before manual speech sync by auto-running sync first inside handleApplyDetectedCuts.
      if (
        shortcut &&
        (pendingEditorialCuts.length > 0 || !audioSyncComplete) &&
        /\b(auto[- ]?clean|clean|trim\s+(uh+|um+|filler|pause|silence)|filler|uh+|um+|double word|repeat|retake|silence|pause|dead air|auto[- ]?edit)\b/i.test(
          text
        )
      ) {
        void handleApplyDetectedCuts();
        return;
      }

      setIsAssistantThinking(true);

      const buildLocalFallback = (): { reply: string; operations: HydrogenOperation[] } => {
        const lower = text.toLowerCase();
        const maxDur = Math.max(1, layout.totalEditDuration);
        const parseTok = (tok: string) => {
          if (tok.includes(":")) {
            const [m, s] = tok.split(":");
            return Number(m) * 60 + Number(s);
          }
          return Number(tok.replace(/s$/i, ""));
        };
        let s = selectedRange ? selectedRange.start : Math.max(0, Math.min(maxDur - 1, playheadSec));
        let e = selectedRange ? selectedRange.end : Math.min(maxDur, s + 3.5);
        const rm = lower.match(/(\d+:\d+(?:\.\d+)?|\d+(?:\.\d+)?s?)\s*(?:to|and|-|until)\s*(\d+:\d+(?:\.\d+)?|\d+(?:\.\d+)?s?)/i);
        if (rm) {
          const ps = parseTok(rm[1]);
          const pe = parseTok(rm[2]);
          if (Number.isFinite(ps) && Number.isFinite(pe) && pe > ps) {
            s = Math.max(0, ps);
            e = Math.min(maxDur, pe);
          }
        }
        if (/\b(restore|undo)\b/.test(lower)) {
          return { reply: "Restored pruned slices back onto your timeline.", operations: [{ tool: "restore_cut", all: true }] };
        }
        if (/\b(silence|pause|dead air)\b/.test(lower)) {
          return { reply: "Trimmed dead-air pauses across your timeline.", operations: [{ tool: "auto_clean_dead_air", aggressiveness: "tight" }] };
        }
        if (/\b(speed|hyperlapse|fast|slow|2x|3x|4x)\b/.test(lower)) {
          const m = lower.match(/(\d+(?:\.\d+)?)\s*x/);
          const rate = m ? Math.max(0.5, Math.min(8, Number(m[1]))) : lower.includes("slow") ? 0.5 : 2;
          return {
            reply: `Set speed to ${rate}x from ${formatTimecode(s)} to ${formatTimecode(e)}.`,
            operations: [{ tool: "set_speed", startSec: s, endSec: e, rate }],
          };
        }
        if (/\b(caption|subtitle|hormozi|beast|neon|pill|editorial|clean|whisper|trailer|pinterest)\b/.test(lower)) {
          const style: CaptionStyleId = lower.includes("beast")
            ? "beast"
            : lower.includes("neon")
            ? "neon"
            : lower.includes("pill")
            ? "pill"
            : lower.includes("editorial")
            ? "editorial"
            : lower.includes("clean")
            ? "clean"
            : lower.includes("whisper")
            ? "whisper"
            : lower.includes("trailer")
            ? "trailer"
            : lower.includes("pinterest")
            ? "pinterest"
            : "hormozi";
          const hide = /\b(hide|off|remove caption)\b/.test(lower);
          return {
            reply: hide ? "Hidden captions on preview." : `Switched Caption Studio to ${style}.`,
            operations: [{ tool: "update_captions", style, enabled: !hide }],
          };
        }
        if (/\b(maya|vivix|multi[- ]?angle|side angle|camera angle|camera movement|orbit|dolly|over[- ]?the[- ]?shoulder|change.*background|replace.*background)\b/.test(lower)) {
          const mode: "background" | "camera" | "multi_angle" = /\b(angle|side|close[- ]?up|over[- ]?the[- ]?shoulder|reframe)\b/.test(lower)
            ? "multi_angle"
            : /\b(orbit|dolly|camera|pan|tilt|handheld|pull[- ]?back|tracking|push[- ]?in)\b/.test(lower)
            ? "camera"
            : "background";
          const mayaEnd = Math.min(maxDur, Math.max(s + 5, Math.min(s + 15, e < s + 4.5 ? s + 5 : e)));
          return {
            reply: `Starting Maya AI ${mode.replace("_", " ")} edit for ${formatTimecode(s)} to ${formatTimecode(mayaEnd)}.`,
            operations: [{
              tool: "maya_video_edit",
              startSec: s,
              endSec: mayaEnd,
              mode,
              prompt: text.replace(/^(please\s+)?(maya(\s+ai)?|vivix)\s*[:,-]?\s*/i, "").trim() || text,
              label: mode === "multi_angle" ? "Multi-Angle" : mode === "camera" ? "Camera Move" : "AI Scene",
            }],
          };
        }
        if (/\b(background|backdrop|bg|color)\b/.test(lower)) {
          const preset: SamBgPresetId = lower.includes("cream")
            ? "soft_cream"
            : lower.includes("emerald") || lower.includes("green")
            ? "deep_emerald"
            : lower.includes("warm") || lower.includes("espresso")
            ? "warm_espresso"
            : lower.includes("indigo") || lower.includes("blue")
            ? "royal_indigo"
            : lower.includes("none") || lower.includes("off")
            ? "none"
            : "midnight_slate";
          return {
            reply: preset === "none" ? "Removed background frame." : `Applied ${preset.replace("_", " ")} backdrop.`,
            operations: [{ tool: "set_background_sam", startSec: 0, endSec: maxDur, preset }],
          };
        }
        if (/\b(zoom|punch)\b/.test(lower)) {
          return {
            reply: `Added 1.18x zoom from ${formatTimecode(s)} to ${formatTimecode(e)}.`,
            operations: [{ tool: "set_zoom", startSec: s, endSec: e, zoom: 1.18 }],
          };
        }
        if (/\b(cut|remove|trim|delete)\b/.test(lower)) {
          return {
            reply: `Trimmed ${formatTimecode(s)} to ${formatTimecode(e)} from your timeline.`,
            operations: [{ tool: "pinpoint_cut", startSec: s, endSec: e, reason: "Pinpoint Cut" }],
          };
        }
        const spokenAtBeat = buildSpokenHeadlineAt(editedWords, s, "KEY HIGHLIGHT");
        const matchedSug = motionSuggestions.find(
          (sug) => Math.abs(sug.startSec - s) < 2.2
        );
        const tpl: AnimationTemplateId =
          lower.includes("gold") || lower.includes("coin") || lower.includes("emblem") || (lower.includes("3d") && lower.includes("badge"))
            ? "three_gold_badge"
            : lower.includes("orbit") || lower.includes("ring") || lower.includes("gyro")
            ? "three_orbit_rings"
            : lower.includes("titanium") || lower.includes("plaque") || (lower.includes("3d") && lower.includes("stat"))
            ? "three_titanium_card"
            : lower.includes("chart") || lower.includes("bar")
            ? "three_3d_bars"
            : matchedSug
            ? matchedSug.template
            : lower.includes("3d") || lower.includes("motion")
            ? "three_titanium_card"
            : "callout_pill";
        const useS = matchedSug && !lower.includes("3d") ? matchedSug.startSec : s;
        const useE = matchedSug && !lower.includes("3d") ? matchedSug.endSec : e;
        const defHeadline = matchedSug ? matchedSug.headline : spokenAtBeat.headline;
        const defMetric = matchedSug ? matchedSug.metric : spokenAtBeat.metric;
        return {
          reply: `Added ${defHeadline} animation at ${formatTimecode(useS)} to ${formatTimecode(useE)}.`,
          operations: [{
            tool: "add_animation",
            startSec: useS,
            endSec: useE,
            template: tpl,
            headline: defHeadline,
            metric: defMetric,
            subtext: "Matched Point",
            placement: "above_head",
          }],
        };
      };

      try {
        let wordsForChat = editedWords;
        let chatSilences = silences;
        if (!audioSyncComplete && runId && hasMedia) {
          if (adviceOnly) {
            // Advice can use speech without turning on captions or invalidating an export.
            const analysis = await analyzeEditTableSpeech(runId, currentUserId).catch(() => null);
            if (analysis) {
              wordsForChat = mapWordsToEditedTimeline(analysis.words, layout.activeClips);
              chatSilences = analysis.silences;
            }
          } else {
            setStatusBanner("Syncing speech automatically before running your edit...");
            const synced = await handleSyncAudioCaptions();
            if (synced !== null) {
              wordsForChat = mapWordsToEditedTimeline(latestRawWordsRef.current, layout.activeClips);
            }
          }
          if (currentRunIdRef.current !== runId) return;
        }
        const res = await fetch(getApiUrl("/api/edit-table/hydrogen-agent"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            runId,
            userId: currentUserId,
            message: text,
            mode: adviceOnly ? "ask" : "edit",
            history: chatMessages.slice(-6).map(({ role, text }) => ({ role, text })),
            engine: assistantEngine,
            reasoningEffort: assistantEffort,
            playheadSec,
            editDuration: layout.totalEditDuration,
            selectedRange,
            clips: snapshot.clips,
            animations: snapshot.animations.map(({ id, template, headline, startSec, endSec }) => ({ id, template, headline, startSec, endSec })),
            backgrounds: snapshot.backgrounds,
            words: wordsForChat.map((w) => ({ word: w.word, start: w.editStart, end: w.editEnd })),
            silences: chatSilences,
            captionsEnabled: snapshot.captionsEnabled,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || `HTTP ${res.status}`);
        }
        if (data.billing) recordEditTableBilling(data.billing);

        if (currentRunIdRef.current !== runId) return;
        const ops: HydrogenOperation[] = !adviceOnly && Array.isArray(data.operations) ? data.operations : [];
        const mayaOp = ops.find((o) => o.tool === "maya_video_edit");
        const overlayOp = ops.find((o) => o.tool === "generate_motion_overlays");
        const cutoutOp = ops.find((o) => o.tool === "enable_speaker_cutout");
        const sfxPlanOp = ops.find((o) => o.tool === "plan_elevenlabs_sfx");
        const standardOps = ops.filter(
          (o) =>
            o.tool !== "maya_video_edit" &&
            o.tool !== "generate_motion_overlays" &&
            o.tool !== "enable_speaker_cutout" &&
            o.tool !== "plan_elevenlabs_sfx"
        );
        if (standardOps.length > 0) {
          commitSnapshot((prev) => applyHydrogenOperations(prev, standardOps, silences));
        }

        setChatMessages((prev) => [
          ...prev,
          {
            id: nextTableId("a"),
            role: "assistant",
            text: data.reply || "Updated your timeline.",
            timestamp: nowClockLabel(),
            operations: ops,
          },
        ]);

        const wantsCutoutOn = cutoutOp?.enabled !== false && Boolean(cutoutOp || overlayOp?.behindSpeaker);
        if (cutoutOp && cutoutOp.enabled === false && behindSpeakerEnabled) {
          void handleToggleBehindSpeaker();
        } else if (!overlayOp && wantsCutoutOn && !behindSpeakerEnabled) {
          void handleToggleBehindSpeaker();
        }
        if (overlayOp) {
          void handleGenerateHtmlOverlays({
            templateId: (overlayOp.overlayTemplate as HtmlOverlayTemplateId) || "auto",
            mode: selectedRange || typeof overlayOp.startSec === "number" ? "beat" : overlayOp.overlayMode || "full",
            range: typeof overlayOp.startSec === "number"
              ? { start: overlayOp.startSec, end: overlayOp.endSec ?? overlayOp.startSec + 3.6 }
              : undefined,
            userInstruction: overlayOp.prompt || text,
            behindSpeaker: cutoutOp?.enabled !== false && Boolean(wantsCutoutOn || depth || behindSpeakerEnabled),
            ...(kinetic ? { titleStyle, titleText } : {}),
          });
        }
        if (sfxPlanOp) {
          void handlePlanElevenLabsSfx(sfxPlanOp.prompt || text);
        }
        if (mayaOp && mayaOp.prompt) {
          const span = Math.max(4, Number(mayaOp.durationSec || (Number(mayaOp.endSec || 5) - Number(mayaOp.startSec || 0)) || 5));
          const dur = Math.max(4, Math.min(15, Math.round(span)));
          void handleRunMayaVideoEdit({
            prompt: mayaOp.prompt,
            label: mayaOp.label || "Maya AI",
            mode: mayaOp.mode || "background",
            resolution: "720p",
            durationSec: dur,
            startSec: mayaOp.startSec,
            endSec: mayaOp.endSec,
          });
        }
      } catch {
        if (currentRunIdRef.current !== runId) return;
        const local = adviceOnly
          ? { reply: "I couldn't get advice right now. Your timeline is unchanged.", operations: [] }
          : buildLocalFallback();
        const mayaOp = local.operations.find((o) => o.tool === "maya_video_edit");
        const standardOps = local.operations.filter((o) => o.tool !== "maya_video_edit");
        if (standardOps.length > 0) {
          commitSnapshot((prev) => applyHydrogenOperations(prev, standardOps, silences));
        }
        setChatMessages((prev) => [
          ...prev,
          {
            id: nextTableId("a"),
            role: "assistant",
            text: local.reply,
            timestamp: nowClockLabel(),
            operations: local.operations,
          },
        ]);
        if (mayaOp && mayaOp.prompt) {
          const span = Math.max(5, Number(mayaOp.endSec || 5) - Number(mayaOp.startSec || 0));
          void handleRunMayaVideoEdit({
            prompt: mayaOp.prompt,
            label: mayaOp.label || "Maya AI",
            mode: mayaOp.mode || "background",
            resolution: "720p",
            durationSec: span > 11 ? 15 : span > 6.5 ? 10 : 5,
            startSec: mayaOp.startSec,
            endSec: mayaOp.endSec,
          });
        }
      } finally {
        setIsAssistantThinking(false);
      }
    },
    [
      runId,
      hasMedia,
      assistantEngine,
      assistantEffort,
      currentUserId,
      recordEditTableBilling,
      audioSyncComplete,
      handleSyncAudioCaptions,
      playheadSec,
      layout.totalEditDuration,
      layout.activeClips,
      selectedRange,
      snapshot,
      editedWords,
      silences,
      chatMessages,
      handleToggleBehindSpeaker,
      behindSpeakerEnabled,
      pendingEditorialCuts.length,
      handleApplyDetectedCuts,
      handleApplyCameraPreset,
      handleGenerateHtmlOverlays,
      handlePlanElevenLabsSfx,
      handleRunMayaVideoEdit,
      commitSnapshot,
    ]
  );

  const handleAddTemplateAnimation = useCallback(
    (template: AnimationTemplateId, headline: string, metric: string) => {
      const s = selectedRange ? selectedRange.start : playheadSec;
      const e = selectedRange
        ? selectedRange.end
        : Math.min(Math.max(3.6, layout.totalEditDuration), s + 3.6);
      commitSnapshot((prev) =>
        applyHydrogenOperations(prev, [
          {
            tool: "add_animation",
            startSec: s,
            endSec: e,
            template,
            headline,
            metric,
            subtext: "Highlight",
            placement: "above_head",
          },
        ])
      );
    },
    [selectedRange, playheadSec, layout.totalEditDuration, commitSnapshot]
  );

  const applyMotionSuggestions = (suggestions: MotionSuggestion[]) => {
    if (!suggestions.length) return;
    const operations = suggestions.map(({ startSec, endSec, template, headline, metric, quote }): HydrogenOperation => ({
      tool: "add_animation",
      startSec,
      endSec,
      template,
      headline,
      metric,
      subtext: template === "checklist" ? quote.split(/\s+/).slice(0, 6).join(" ") : "Matched Point",
    }));
    commitSnapshot((prev) => applyHydrogenOperations(prev, operations));
  };

  const applySuggestion = (suggestion: MotionSuggestion) => {
    applyMotionSuggestions([suggestion]);
    setPlayheadSec(
      +Math.min(Math.max(0, layout.totalEditDuration - 0.1), suggestion.startSec + 0.35).toFixed(2)
    );
  };
  const applyAllSuggestions = () => {
    applyMotionSuggestions(motionSuggestions);
    if (motionSuggestions[0]) {
      setPlayheadSec(
        +Math.min(Math.max(0, layout.totalEditDuration - 0.1), motionSuggestions[0].startSec + 0.35).toFixed(2)
      );
    }
  };

  // Multi-Take Best-Take Assembler (keeps cleanest delivery of each repeated beat)
  const handlePickBestTakes = useCallback(async () => {
    if (!snapshot.rawWords.length) {
      setStatusBanner("Upload talking clips with speech first to pick best takes.");
      return;
    }
    try {
      const res = await fetch(getApiUrl("/api/edit-table/best-takes"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ words: snapshot.rawWords, sourceClips }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || "Could not compare takes");
      const rejected = Array.isArray(data.rejectedCuts) ? data.rejectedCuts : [];
      if (rejected.length === 0) {
        setStatusBanner("No duplicate takes found. Every beat is already unique.");
        return;
      }
      commitSnapshot((prev) =>
        applyHydrogenOperations(
          prev,
          rejected.map((r: any) => ({
            tool: "pinpoint_cut" as const,
            startSec: r.start,
            endSec: r.end,
            reason: r.reason || "Alternate Take",
          })),
          silences
        )
      );
      setStatusBanner(`Kept the cleanest takes and trimmed ${rejected.length} duplicate take${rejected.length > 1 ? "s" : ""}.`);
    } catch (err: any) {
      setStatusBanner(err?.message || "Best-take check failed");
    }
  }, [snapshot.rawWords, sourceClips, commitSnapshot, silences]);

  // Export MP4 (bakes cuts, speed, zoom, backdrop color, callout cards, ElevenLabs SFX, 30ms fades, -14 LUFS & styled captions)
  const handleRenderAndExportMp4 = useCallback(async () => {
    if (!runId) {
      setStatusBanner("Please upload your video with the backend running to export MP4.");
      return;
    }
    setIsRenderingMp4(true);
    setExportProgress(5);
    setStatusBanner("Checking cloud video sync...");
    try {
      const res = await fetch(getApiUrl("/api/edit-table/render-ffmpeg"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runId,
          userId: currentUserId,
          async: true,
          clips: snapshot.clips,
          aspectRatio,
          hasAudio: true,
          grade: snapshot.colorGrade,
          burnSubtitles: burnSubtitlesOnExport && snapshot.captionsEnabled && editedWords.length > 0,
          editedWords,
          loudnorm: true,
          animations: snapshot.animations,
          backgrounds: snapshot.backgrounds,
          sfxCues: snapshot.sfxCues,
          captionStyle: snapshot.captionStyle,
          captionSizeScale: snapshot.captionSizeScale,
          captionYPercent: snapshot.captionYPercent,
        }),
      });
      let data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Video export failed");
      }
      if (data.async && data.jobId) {
        setStatusBanner("Export queued in cloud...");
        data = await pollEditTableJob(data.jobId, (step, progress) => {
          setStatusBanner(step);
          if (progress > 0) setExportProgress((current) => Math.max(current, Math.min(99, progress)));
        }, 22 * 60 * 1000);
      }
      // Keep downloads on the app origin. Fetching signed R2 URLs as blobs is
      // blocked by bucket CORS in local/dev and some production origins.
      const returnedDownloadUrl = String(data.downloadUrl || data.videoUrl || "");
      // getApiUrl accepts API paths. Passing a signed absolute R2 URL through it
      // in local mode rewrites it to /https://... and Vite serves index.html.
      const dlUrl = /^https?:\/\//i.test(returnedDownloadUrl)
        ? returnedDownloadUrl
        : getApiUrl(returnedDownloadUrl);
      setRenderedDownloadUrl(dlUrl);
      setExportProgress(100);
      const qaTag = data?.qa
        ? ` · Audio ${data.qa.integratedLufs} LUFS (${data.qa.passed ? "Verified" : "Check Levels"})`
        : "";
      // `renderProvider` is only present when the Modal T4 worker rendered the cut;
      // its absence means this export ran on the local CPU fallback.
      const engineTag =
        data?.renderProvider === "modal"
          ? data.gpuAccelerated
            ? " · Modal T4 GPU (NVENC)"
            : " · Modal GPU (CPU encode)"
          : " · Local CPU render";
      setStatusBanner(`Video exported (${data.duration}s${engineTag}${qaTag}).`);
      if (onTriggerDownload) {
        onTriggerDownload(dlUrl, `ZeroEdits_${runId}.mp4`, "Edited Video");
      }
    } catch (err: any) {
      setStatusBanner(err?.message || "Video export failed");
    } finally {
      setIsRenderingMp4(false);
    }
  }, [
    runId,
    currentUserId,
    snapshot.clips,
    snapshot.animations,
    snapshot.backgrounds,
    snapshot.sfxCues,
    snapshot.colorGrade,
    snapshot.captionsEnabled,
    snapshot.captionStyle,
    snapshot.captionSizeScale,
    snapshot.captionYPercent,
    burnSubtitlesOnExport,
    editedWords,
    aspectRatio,
    onTriggerDownload,
  ]);

  const handleDownloadRenderedMp4 = useCallback(() => {
    if (!renderedDownloadUrl) return;
    const filename = `ZeroEdits_${runId || "Export"}.mp4`;
    if (onTriggerDownload) {
      onTriggerDownload(renderedDownloadUrl, filename, "Edited Video");
      return;
    }
    const anchor = document.createElement("a");
    anchor.href = renderedDownloadUrl;
    anchor.download = filename;
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    window.setTimeout(() => anchor.remove(), 1000);
  }, [renderedDownloadUrl, runId, onTriggerDownload]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Only the visible workspace owns Space / S / Delete / undo shortcuts.
      if (!isActive || !hasMedia) return;
      const el = document.activeElement;
      if (
        el instanceof HTMLElement &&
        el.matches('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        handleSplitAt(playheadSec);
      } else if (e.key === "Backspace" || e.key === "Delete") {
        if (selectedClipId || selectedRange) {
          e.preventDefault();
          handleCutClipOrRange();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isActive,
    hasMedia,
    playheadSec,
    selectedClipId,
    selectedRange,
    handleSplitAt,
    handleCutClipOrRange,
    handleUndo,
    handleRedo,
  ]);

  return (
    <div className="w-full h-dvh pt-0 bg-[#0A0B0E] text-white flex flex-col overflow-hidden">
      {/* Flush Top Header Bar (Zero Gap at Top) */}
      <header className="relative hidden h-12 px-3.5 sm:px-5 border-b border-white/[0.08] bg-gradient-to-b from-[#161924] to-[#10131B] lg:flex items-center justify-between gap-3 shrink-0 shadow-[0_4px_20px_rgba(0,0,0,0.45)]">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBackToStudio && (
            <EditorModeSwitch
              mode="edit"
              className="absolute left-1/2 -translate-x-1/2"
              disabled={isRenderingMp4}
              onChange={(next) => {
                if (next === "animator") onBackToStudio();
                if (next === "director") {
                  window.dispatchEvent(new CustomEvent("zeroedits-switch-tab", { detail: "director" }));
                }
              }}
            />
          )}

          <div className="flex items-center gap-2 min-w-0">
            <div className="size-7 rounded-xl border border-[#EAFF8A]/45 bg-gradient-to-b from-[#232938] to-[#141822] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] grid place-items-center shrink-0">
              <Icon3DScissors className="size-3.5" />
            </div>
            <h1 className="text-sm font-extrabold tracking-tight text-white truncate">
              Edit Table
            </h1>
            {hasMedia && (
              <span className="hidden sm:inline-flex rounded-lg border border-white/[0.08] bg-[#0B0D13] px-2 py-0.5 mono tabular-nums text-[10px] font-bold text-[#C0C2B8]">
                {sourceClips.length} {sourceClips.length === 1 ? "Clip" : "Clips"} ·{" "}
                {formatTimecode(layout.totalEditDuration)}
              </span>
            )}
          </div>
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePane(mobilePane === "editor" ? "chat" : "editor")}
            className="lg:hidden h-8 px-2.5 rounded-xl border border-white/[0.1] bg-[#181C26] inline-flex items-center gap-1.5 text-xs font-bold text-white cursor-pointer"
          >
            {mobilePane === "editor" ? (
              <>
                <MessageSquare className="size-3.5 text-[#D5FF40]" />
                <span>Assistant</span>
              </>
            ) : (
              <>
                <Film className="size-3.5 text-[#D5FF40]" />
                <span>Timeline</span>
              </>
            )}
          </button>

          {renderedDownloadUrl && (
            <button
              type="button"
              disabled={isRenderingMp4}
              onClick={() => void handleRenderAndExportMp4()}
              title="Render the current timeline again"
              className="h-8 px-2.5 rounded-xl border border-white/[0.1] bg-[#181C26] text-xs font-bold text-white/75 hover:text-white disabled:opacity-40"
            >
              Re-export
            </button>
          )}

          <button
            type="button"
            disabled={!runId || !hasMedia || isIngesting || isApplyingRecipe || isRenderingMp4}
            onClick={() => renderedDownloadUrl ? handleDownloadRenderedMp4() : void handleRenderAndExportMp4()}
            className="h-8 px-4 rounded-xl border border-[#F0FF9E]/80 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] text-[#0A0B0E] inline-flex items-center gap-1.5 text-xs font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_2px_0_#597505] hover:brightness-105 active:translate-y-[1px] disabled:opacity-40 transition cursor-pointer"
          >
            {isRenderingMp4 ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Exporting</span>
              </>
            ) : (
              <>
                <Download className="size-3.5 stroke-[2.4]" />
                <span>{renderedDownloadUrl ? "Download MP4" : "Export Video"}</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Dedicated Mobile Top Bar (non-overlapping, crisp Assistant + Export controls) */}
      <div className="flex lg:hidden min-h-12 flex-wrap py-1 px-2 border-b border-white/[0.08] bg-[#11141E]/95 backdrop-blur-md items-center justify-between gap-2 shrink-0">
        {/* Segmented Editor / Assistant Switch */}
        <div className="inline-flex items-center rounded-xl border border-white/[0.1] bg-[#0B0D14] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePane("editor")}
            aria-pressed={mobilePane === "editor"}
            className={cn(
              "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition cursor-pointer",
              mobilePane === "editor"
                ? "bg-[#1E2434] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                : "text-[#8E93A4] hover:text-white"
            )}
          >
            <Film className={cn("size-3.5", mobilePane === "editor" ? "text-[#D5FF40]" : "text-[#8E93A4]")} />
            <span>Editor</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("chat")}
            aria-pressed={mobilePane === "chat"}
            className={cn(
              "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition cursor-pointer",
              mobilePane === "chat"
                ? "bg-[#1E2434] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                : "text-[#8E93A4] hover:text-white"
            )}
          >
            <MessageSquare className={cn("size-3.5", mobilePane === "chat" ? "text-[#D5FF40]" : "text-[#8E93A4]")} />
            <span>Chat</span>
          </button>
          <button
            type="button"
            aria-pressed={mobilePane === "tools"}
            onClick={() => { setIsLeftDrawerOpen(true); setMobilePane("tools"); }}
            className="h-8 rounded-lg px-2 text-xs font-bold text-[#ABB2C6] aria-pressed:bg-[#1E2434] aria-pressed:text-white"
          >
            Tools
          </button>
        </div>

        {/* Clear Export Action */}
        <div className="flex items-center gap-1.5 shrink-0">
          {renderedDownloadUrl && (
            <button
              type="button"
              disabled={isRenderingMp4}
              onClick={() => void handleRenderAndExportMp4()}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.14] bg-[#181C28] px-2.5 text-[11px] font-bold text-white/85 disabled:opacity-40 cursor-pointer"
            >
              Re-export
            </button>
          )}
          <button
            type="button"
            disabled={!runId || !hasMedia || isIngesting || isApplyingRecipe || isRenderingMp4}
            onClick={() => renderedDownloadUrl ? handleDownloadRenderedMp4() : void handleRenderAndExportMp4()}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#F0FF9E]/80 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] px-3.5 text-xs font-extrabold text-[#0A0B0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_10px_rgba(213,255,64,0.22)] disabled:opacity-40 active:translate-y-[1px] transition cursor-pointer"
          >
            {isRenderingMp4 ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Exporting</span>
              </>
            ) : (
              <>
                <Download className="size-3.5 stroke-[2.4]" />
                <span>{renderedDownloadUrl ? "Download" : "Export"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Streamlined Desktop Upload-to-Polish Guided Workflow Strip (auto-dismisses after 5s) */}
      {hasMedia && !isIngesting && showWorkflowStrip && (
        <div className="hidden lg:flex items-center justify-between gap-2 px-4 py-1.5 bg-[#0F121B] border-b border-white/[0.07] shrink-0">
          <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#161B28] border border-emerald-400/25 px-2 py-0.5 font-semibold text-emerald-300">
              <Check className="size-3" />
              <span>1. Video Ready</span>
            </span>
            <span className="text-white/25">→</span>
            <button
              type="button"
              disabled={isGeneratingOverlays || isPolishingReel || isSyncingAudio}
              onClick={() => setIsAnimModalOpen(true)}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-semibold transition cursor-pointer disabled:opacity-50",
                snapshot.animations.length > 0
                  ? "bg-[#161B28] border-emerald-400/25 text-emerald-300 hover:border-emerald-400/50"
                  : "bg-[#D5FF40]/12 border-[#D5FF40]/45 text-[#D5FF40] hover:bg-[#D5FF40]/20"
              )}
            >
              {isGeneratingOverlays || isSyncingAudio ? (
                <Loader2 className="size-3 animate-spin" />
              ) : snapshot.animations.length > 0 ? (
                <Check className="size-3" />
              ) : null}
              <span>
                {isSyncingAudio
                  ? "Syncing Speech..."
                  : isGeneratingOverlays
                  ? "Adding Animations..."
                  : snapshot.animations.length > 0
                  ? `2. Animations (${snapshot.animations.length})`
                  : "2. Add Animations"}
              </span>
            </button>
            <span className="text-white/25">→</span>
            <button
              type="button"
              disabled={!runId || isRenderingMp4 || isApplyingRecipe}
              onClick={() =>
                renderedDownloadUrl ? handleDownloadRenderedMp4() : void handleRenderAndExportMp4()
              }
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-semibold transition cursor-pointer disabled:opacity-50",
                renderedDownloadUrl
                  ? "bg-[#161B28] border-emerald-400/25 text-emerald-300 hover:border-emerald-400/50"
                  : "bg-[#161B28] border-white/[0.1] text-[#C0C2B8] hover:text-white hover:border-white/25"
              )}
            >
              {isRenderingMp4 ? (
                <Loader2 className="size-3 animate-spin" />
              ) : renderedDownloadUrl ? (
                <Check className="size-3" />
              ) : null}
              <span>
                {isRenderingMp4
                  ? `3. Exporting (${Math.round(exportProgress)}%)`
                  : renderedDownloadUrl
                  ? "3. MP4 Ready"
                  : "3. Export MP4"}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={isPolishingReel || isApplyingAutoCuts || isRenderingMp4 || isSyncingAudio}
              onClick={() => void handlePolishMyReel()}
              title="Auto-sync speech, clean pauses & fillers, apply dynamic camera pacing, enable captions, and add animations in 1 click"
              className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-[#D5FF40]/45 bg-[#D5FF40]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#D5FF40] hover:bg-[#D5FF40]/22 transition cursor-pointer disabled:opacity-45"
            >
              {isPolishingReel ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Sparkles className="size-3" />
              )}
              <span>{isPolishingReel ? "Polishing..." : "1-Click Polish"}</span>
            </button>
            <button
              type="button"
              aria-label="Dismiss workflow bar"
              onClick={() => setShowWorkflowStrip(false)}
              className="size-6 rounded-lg grid place-items-center text-[#8E93A4] hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Clean Status Banner (desktop only so mobile viewport stays uncluttered) */}
      {statusBanner && (
        <div className="hidden lg:flex px-4 py-1.5 bg-[#141722] border-b border-white/[0.08] flex-col gap-1.5 text-xs text-[#D5FF40] shrink-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Sparkles className="size-3.5 shrink-0" />
              <span className="truncate">{statusBanner}</span>
            </span>
            {recordingImport && !isIngesting && (
              <button
                type="button"
                onClick={() => void handleIngestFiles(recordingImport.file ? [recordingImport.file] : [], recordingImport)}
                className="shrink-0 rounded-lg border border-[#D5FF40]/50 bg-[#D5FF40]/15 px-2 py-0.5 text-[10px] font-bold text-[#D5FF40] hover:bg-[#D5FF40]/25 cursor-pointer"
              >
                Retry import
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="mono text-[10px] text-[#C0C2B8] hover:text-white cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
          {isRenderingMp4 && (
            <div className="flex items-center gap-2 pl-5">
              <div
                role="progressbar"
                aria-label="Video export progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(exportProgress)}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"
              >
                <div
                  className="h-full rounded-full bg-[#D5FF40] transition-[width] duration-1000 ease-out"
                  style={{ width: `${Math.max(5, Math.min(100, exportProgress))}%` }}
                />
              </div>
              <span className="mono w-9 shrink-0 text-right text-[10px] tabular-nums text-[#D5FF40]">
                {Math.round(exportProgress)}%
              </span>
            </div>
          )}
        </div>
      )}

      {/* Main 3-Column Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div className={cn("min-h-0 lg:contents", mobilePane === "tools" ? "contents" : "hidden")}>
        <EditTableLeftDrawer
          isOpen={isLeftDrawerOpen}
          onToggleOpen={(open) => {
            setIsLeftDrawerOpen(open);
            if (!open) setMobilePane("editor");
          }}
          activeTab={leftDrawerTab}
          onChangeTab={setLeftDrawerTab}
          hasMedia={hasMedia}
          sourceClips={sourceClips}
          capsuleMotion={capsuleMotion}
          editedWords={editedWords}
          playheadSec={playheadSec}
          selectedRange={selectedRange}
          onSeekTo={setPlayheadSec}
          recipeControl={
            appliedRecipe ? (
              <div className="space-y-1">
                <label
                  htmlFor="edit-table-style-recipe"
                  className="block text-[10.5px] font-bold text-[#9EA3B5]"
                >
                  Style Recipe
                </label>
                <select
                  id="edit-table-style-recipe"
                  className="w-full h-9 rounded-xl border border-white/[0.1] bg-[#141824] px-2.5 text-xs font-semibold text-white focus:border-[#D5FF40] focus:outline-none disabled:opacity-40 cursor-pointer"
                  disabled={isIngesting || isApplyingRecipe || Boolean(autoEditFx)}
                  value={appliedRecipe === "original" ? "" : appliedRecipe}
                  onChange={(e) => void applyRecipe(e.target.value as RecipeId)}
                >
                  <option value="" disabled className="bg-[#12151E] text-white">
                    Original — no style applied
                  </option>
                  {Object.entries(STYLE_RECIPES).map(([id, name]) => (
                    <option key={id} value={id} className="bg-[#12151E] text-white">
                      {name}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] leading-snug text-[#8E93A4]">
                  {isApplyingRecipe && appliedRecipe !== "original"
                    ? `Applying ${STYLE_RECIPES[appliedRecipe]}…`
                    : autoEditFx?.active
                    ? "Auto-Clean is running — re-style once it finishes."
                    : "Re-cuts, captions and motion from your untouched original. Undo restores this edit."}
                </p>
              </div>
            ) : null
          }
          onAddToLibrary={handleUploadToClipLibrary}
          onLoadExistingRun={(id) => void handleLoadExistingRun(id)}
          localRawClips={localRawClips}
          onPlaceLocalClip={handlePlaceLocalClip}
          onDiscardLibraryClip={handleDiscardLibraryClip}
          libraryRefreshKey={libraryRefreshKey}
          isLibraryUploading={isLibraryUploading}
          libraryUploadText={libraryUploadText}
          isIngesting={isIngesting}
          currentUserId={currentUserId}
          currentRunId={runId}
          activeSourceIds={[...new Set(snapshot.clips.map((clip) => clip.sourceId))]}
          onDeleteSourceClip={handleDeleteSourceClip}
          onClearAllMedia={handleClearAllMedia}
          onPickBestTakes={() => void handlePickBestTakes()}
          onPinpointCutRange={handlePinpointCutRange}
          onAddTemplateAnimation={handleAddTemplateAnimation}
          motionSuggestions={motionSuggestions}
          onApplySuggestion={applySuggestion}
          onApplyAllSuggestions={applyAllSuggestions}
          onApplySamBgPreset={(preset: SamBgPresetId) => {
            commitSnapshot((prev) =>
              applyHydrogenOperations(prev, [
                {
                  tool: "set_background_sam",
                  startSec: selectedRange ? selectedRange.start : 0,
                  endSec: selectedRange ? selectedRange.end : layout.totalEditDuration,
                  preset,
                },
              ])
            );
          }}
          activeBgPreset={activeBgPreset}
          captionsEnabled={snapshot.captionsEnabled}
          onSyncAudioCaptions={() => void handleSyncAudioCaptions(audioSyncComplete)}
          audioSyncComplete={audioSyncComplete}
          isSyncingAudio={isSyncingAudio}
          audioSyncStatus={audioSyncStatus}
          onToggleCaptions={() =>
            commitSnapshot((prev) => ({ ...prev, captionsEnabled: !prev.captionsEnabled }))
          }
          captionStyle={snapshot.captionStyle}
          onChangeCaptionStyle={(style: CaptionStyleId) =>
            commitSnapshot((prev) => ({ ...prev, captionStyle: style }))
          }
          captionSizeScale={snapshot.captionSizeScale}
          onChangeCaptionSizeScale={(scale: number) => {
            setRenderedDownloadUrl(null);
            setSnapshot((prev) => ({ ...prev, captionSizeScale: scale }));
          }}
          captionYPercent={snapshot.captionYPercent}
          onChangeCaptionYPercent={(yPct: number) => {
            setRenderedDownloadUrl(null);
            setSnapshot((prev) => ({ ...prev, captionYPercent: yPct }));
          }}
          burnSubtitlesOnExport={burnSubtitlesOnExport}
          onToggleBurnSubtitles={() => {
            setRenderedDownloadUrl(null);
            setBurnSubtitlesOnExport((v) => !v);
          }}
          onRunMayaVideoEdit={(req) => void handleRunMayaVideoEdit(req)}
          mayaJob={mayaJob}
          onRunHappyVideoEdit={(req) => void handleRunHappyVideoEdit(req)}
          happyJob={happyJob}
          sourceVideoUrl={videoUrl}
          timelineDuration={layout.totalEditDuration}
          inputVideoDuration={sourceClips.reduce((max, clip) => Math.max(max, Number(clip.rawEnd) || Number(clip.duration) || 0), 0)}
          onGenerateHtmlOverlays={(opts) => void handleGenerateHtmlOverlays(opts)}
          isGeneratingOverlays={isGeneratingOverlays}
          behindSpeakerEnabled={behindSpeakerEnabled}
          isGeneratingCutout={isGeneratingCutout}
          onToggleBehindSpeaker={() => void handleToggleBehindSpeaker()}
          isRemakingVideo={isRemakingVideo}
          onRemakeFromReferenceVideo={(file) => void handleRemakeFromReferenceVideo(file)}
        />

        </div>

        {/* Center Stage + Timeline */}
        <div
          className={cn(
            "flex-1 min-w-0 min-h-0 flex-col overflow-hidden",
            mobilePane !== "editor" ? "hidden lg:flex" : "flex"
          )}
        >
          <EditTableStageCanvas
            hasMedia={hasMedia}
            videoUrl={videoUrl}
            aspectRatio={aspectRatio}
            onAspectRatioChange={(ratio) => {
              setRenderedDownloadUrl(null);
              setAspectRatio(ratio);
            }}
            isIngesting={isIngesting}
            ingestStepText={ingestStepText}
            onDropFiles={(files) => {
              if (hasMedia) void handleAppendFiles(files);
              else void handleIngestFiles(files);
            }}
            onDropLocalClip={handlePlaceLocalClip}
            onClearAllMedia={handleClearAllMedia}
            onOpenAnimationsShowcase={() => setIsAnimModalOpen(true)}
            recentPipelineBRunId={recentPipelineBRunId}
            onLoadRecentRun={handleLoadExistingRun}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            playheadSec={playheadSec}
            setPlayheadSec={setPlayheadSec}
            totalEditDuration={layout.totalEditDuration}
            activeClips={layout.activeClips}
            animations={snapshot.animations}
            backgrounds={snapshot.backgrounds}
            editedWords={editedWords}
            captionsEnabled={snapshot.captionsEnabled}
            captionStyle={snapshot.captionStyle}
            captionSizeScale={snapshot.captionSizeScale}
            captionYPercent={snapshot.captionYPercent}
            colorGrade={snapshot.colorGrade}
            sfxCues={snapshot.sfxCues}
            speakerCutoutUrl={speakerCutoutUrl}
            onMoveAnimation={(animId, pos) => {
              commitSnapshot((prev) => ({
                ...prev,
                animations: prev.animations.map((a) =>
                  a.id === animId ? { ...a, offsetX: pos.offsetX, offsetY: pos.offsetY } : a
                ),
              }));
            }}
            autoEditFx={autoEditFx}
          />

          <EditTableTimeline
            hasMedia={hasMedia}
            videoUrl={videoUrl}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            playheadSec={playheadSec}
            setPlayheadSec={setPlayheadSec}
            totalEditDuration={layout.totalEditDuration}
            prunedDuration={layout.prunedDuration}
            computedClips={layout.computed}
            activeClips={layout.activeClips}
            selectedClipId={selectedClipId}
            setSelectedClipId={setSelectedClipId}
            selectedRange={selectedRange}
            setSelectedRange={setSelectedRange}
            animations={snapshot.animations}
            backgrounds={snapshot.backgrounds}
            editedWords={editedWords}
            captionsEnabled={snapshot.captionsEnabled}
            onSyncAudioCaptions={() => void handleSyncAudioCaptions(audioSyncComplete)}
            audioSyncComplete={audioSyncComplete}
            isSyncingAudio={isSyncingAudio}
            onToggleCaptions={() =>
              commitSnapshot((prev) => ({ ...prev, captionsEnabled: !prev.captionsEnabled }))
            }
            sfxCues={snapshot.sfxCues}
            capsuleMotion={capsuleMotion}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onSplitAt={handleSplitAt}
            onCutClipOrRange={handleCutClipOrRange}
            pendingAutoCutsCount={pendingEditorialCuts.length}
            onTriggerAutoClean={() => void handleApplyDetectedCuts()}
            isApplyingAutoCuts={isApplyingAutoCuts}
            autoEditFx={autoEditFx}
            onRestoreSingleClip={(clipId) =>
              commitSnapshot((prev) => ({
                ...prev,
                clips: prev.clips.map((c) =>
                  c.id === clipId ? { ...c, enabled: true, cutReason: undefined } : c
                ),
              }))
            }
            onRestoreAllCuts={() =>
              commitSnapshot((prev) => ({
                ...prev,
                clips: prev.clips.map((c) => ({ ...c, enabled: true, cutReason: undefined })),
              }))
            }
            onTrimClipRawEdge={handleTrimClipRawEdge}
            onSetSpeed={handleSetSpeed}
            onToggleZoomPunch={handleToggleZoomPunch}
            onQuickAddAnimation={() => setIsAnimModalOpen(true)}
            onDeleteAnimation={(animId) =>
              commitSnapshot((prev) => ({
                ...prev,
                animations: prev.animations.filter((a) => a.id !== animId),
              }))
            }
            onMoveAnimation={(animId, newStartSec) => {
              setRenderedDownloadUrl(null);
              setSnapshot((prev) => ({
                ...prev,
                animations: prev.animations.map((a) => {
                  if (a.id !== animId) return a;
                  const dur = a.endSec - a.startSec;
                  const clampedStart = Math.max(
                    0,
                    Math.min(layout.totalEditDuration - dur, newStartSec)
                  );
                  return {
                    ...a,
                    startSec: +clampedStart.toFixed(2),
                    endSec: +(clampedStart + dur).toFixed(2),
                  };
                }),
              }));
            }}
            onQuickAddSamBg={() => {
              const s = selectedRange ? selectedRange.start : 0;
              const e = selectedRange ? selectedRange.end : layout.totalEditDuration;
              commitSnapshot((prev) =>
                applyHydrogenOperations(prev, [
                  {
                    tool: "set_background_sam",
                    startSec: s,
                    endSec: e,
                    preset: "midnight_slate",
                  },
                ])
              );
            }}
            onDeleteSamBg={(bgId) =>
              commitSnapshot((prev) => ({
                ...prev,
                backgrounds: prev.backgrounds.filter((b) => b.id !== bgId),
              }))
            }
            onQuickAddSfx={() =>
              commitSnapshot((prev) =>
                applyHydrogenOperations(prev, [
                  {
                    tool: "add_sfx",
                    timeSec: playheadSec,
                    kind: "whoosh",
                    label: "Whoosh",
                  },
                ])
              )
            }
            onDeleteSfx={(sfxId) =>
              commitSnapshot((prev) => ({
                ...prev,
                sfxCues: prev.sfxCues.filter((s) => s.id !== sfxId),
              }))
            }
            onRevertMayaClip={(clipId) =>
              commitSnapshot((prev) => ({
                ...prev,
                clips: prev.clips.map((c) =>
                  c.id === clipId ? { ...c, aiVideoUrl: undefined, aiVideoLabel: undefined } : c
                ),
              }))
            }
            onApplyCameraPreset={handleApplyCameraPreset}
            onPolishMyReel={() => void handlePolishMyReel()}
            isPolishingReel={isPolishingReel}
            onEditCaptionPhrase={handleEditCaptionPhrase}
          />
        </div>

        {/* Right Panel: AI Edit Assistant */}
        <div
          className={cn(
            "h-full min-h-0 shrink-0",
            mobilePane === "chat" ? "flex w-full lg:w-auto" : "hidden lg:flex"
          )}
        >
          <EditTableHydrogenChat
            hasMedia={hasMedia}
            key={runId ?? "empty"}
            messages={chatMessages}
            isThinking={isAssistantThinking || isGeneratingOverlays || isGeneratingCutout}
            onOpenVideo={() => {
              setLeftDrawerTab("backdrop");
              setIsLeftDrawerOpen(true);
              setMobilePane("tools");
            }}
            playheadSec={playheadSec}
            selectedRange={selectedRange}
            onClearSelectedRange={() => setSelectedRange(null)}
            onSeekTo={setPlayheadSec}
            onSendMessage={handleSendAssistantMessage}
            canUndo={undoStack.length > 0}
            onUndo={handleUndo}
            engine={assistantEngine}
            onChangeEngine={setAssistantEngine}
            effort={assistantEffort}
            onChangeEffort={setAssistantEffort}
            billing={chatBilling}
            editorContext={{
              hasCaptions: snapshot.captionsEnabled,
              hasAnimations: snapshot.animations.length > 0,
              hasSfx: snapshot.sfxCues.length > 0,
              hasTranscript: editedWords.length > 0,
              clipCount: snapshot.clips.length,
              totalDurationSec: layout.totalEditDuration,
              activeTab: leftDrawerTab,
            }}
          />
        </div>
      </div>

      {/* Pop-Up AI Beat-Matched HTML Overlays Showcase */}
      <EditTableAnimationModal
        isOpen={isAnimModalOpen}
        onClose={() => setIsAnimModalOpen(false)}
        playheadSec={playheadSec}
        isGenerating={isGeneratingOverlays}
        onGenerateOverlays={(opts) => void handleGenerateHtmlOverlays(opts)}
      />
    </div>
  );
}
