import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useShorts } from "@/hooks/useShorts";
import { useZeeBrain } from "../lib/zee-brain";
import type { StudioProject } from "../lib/studio-projects";
import type { HeaderTab } from "../components/AppleDockNav";
import {
  extractGalleryTagsFromName,
  type GalleryClipItem,
} from "../lib/pipeline-b/explainer-canvas-renderer";
import { validateSceneScript } from "../lib/procedural-engine";
import {
  type EngineType,
  type FormatType,
  type TimingType,
  type VoiceType,
  type VoiceTrack,
  type VideoAspectRatio,
  type Beat,
  type ChatMessageItem,
  ENGINE_OPTIONS,
  TEMPLATES,
  FORMAT_OPTIONS,
  AUTO_EDIT_TEMPLATE_OPTIONS,
  MAX_AUDIO_STORY_DURATION_SEC,
} from "../types";
import { SHOWCASE_REELS, REMOVED_SHOWCASE_IDS } from "../constants";
import { fetchGenerationWithPolling, addTokenUsage } from "../lib/studio-generators";
import { calcReelShorts, calcAutoEditUpfrontShorts, calcActualReelShortsFromTokens } from "../lib/pricing";
import { spliceSparkCodeBeats } from "../utils/spliceSparkCodeBeats";
import { useAppStore } from "../../../store";
import { ensureSignedInOrRedirect } from "../../../utils/authRedirect";
import { getApiUrl } from "../../../config/apiConfig";
import { SHORTS_COST } from "../../../config/shortsConfig";
import { canShareVideoFiles, getMobilePlatformInfo } from "../utils/mobileGallerySave";
import type { CreditNotificationState } from "../components/StudioCreditNotification";

export type StudioMode = "create" | "autoEdit";

// Strip fields that are huge / re-derivable before persisting a reel, and cap
// how many reels are kept in a stored library (newest last).
function slimReelsForStorage(list: ChatMessageItem[]): ChatMessageItem[] {
  return (list || []).slice(-30).map((m: any) => {
    if (!m || typeof m !== "object") return m;
    const next: any = { ...m };
    if (next.editPlan?.samBox?.frameMasks) {
      next.editPlan = {
        ...next.editPlan,
        samBox: { ...next.editPlan.samBox, frameMasks: undefined },
      };
    }
    // Strip multi-MB base64 data: audio URIs so localStorage never hits QuotaExceededError
    // while keeping /api/sfx/... URLs and sparkCode 100% intact.
    if (
      typeof next.soundEffectsTrack?.url === "string" &&
      next.soundEffectsTrack.url.startsWith("data:") &&
      next.soundEffectsTrack.url.length > 65536
    ) {
      next.soundEffectsTrack = {
        ...next.soundEffectsTrack,
        url: undefined,
      };
    }
    if (Array.isArray(next.voiceTracks)) {
      next.voiceTracks = next.voiceTracks.map((vt: any) =>
        typeof vt?.url === "string" && vt.url.startsWith("data:") && vt.url.length > 65536
          ? { ...vt, url: "" }
          : vt
      );
    }
    if (next.audioStory && typeof next.audioStory === "object") {
      next.audioStory = {
        ...next.audioStory,
        audioDataUrl: undefined,
        waveform: undefined,
      };
    }
    if (next.activeJob?.codeRequestMeta && typeof next.activeJob.codeRequestMeta === "object") {
      const meta = { ...next.activeJob.codeRequestMeta };
      if (typeof meta.referenceImage === "string" && meta.referenceImage.length > 65536) {
        meta.referenceImage = undefined;
      }
      if (Array.isArray(meta.referenceFrames)) {
        meta.referenceFrames = undefined;
      }
      next.activeJob = { ...next.activeJob, codeRequestMeta: meta };
    }
    return next;
  });
}

function hasResumableActiveJob(m: any): boolean {
  const j = m?.activeJob;
  if (!j?.jobId) return false;
  const age = Date.now() - (Number(j.startedAt) || 0);
  return age >= -60_000 && age < 40 * 60 * 1000;
}

const REFUNDED_REELS_STORAGE_KEY = "zeroedits_refunded_reels_v1";
function hasRefundedChargeKey(key?: string | null): boolean {
  if (!key || typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(REFUNDED_REELS_STORAGE_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) && list.includes(key);
  } catch {
    return false;
  }
}
function markRefundedChargeKey(key?: string | null): void {
  if (!key || typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(REFUNDED_REELS_STORAGE_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    const next = Array.from(new Set([...(Array.isArray(list) ? list : []).slice(-120), key]));
    localStorage.setItem(REFUNDED_REELS_STORAGE_KEY, JSON.stringify(next));
  } catch {}
}

// Only real, user-generated reels belong in the durable library — not the
// bundled showcase placeholders.
const SHOWCASE_IDS = new Set([
  ...SHOWCASE_REELS.map((r) => r.id),
  ...Array.from(REMOVED_SHOWCASE_IDS),
]);
function isRemovedShowcaseReel(m: any): boolean {
  return Boolean(m?.id && REMOVED_SHOWCASE_IDS.has(m.id) && !m?.sparkCode);
}
function isRealReel(m: any): boolean {
  if (!m?.id) return false;
  // If it's a showcase reel but has user-generated sparkCode or edits, it IS a real reel and MUST be saved!
  if (SHOWCASE_IDS.has(m.id) && !m?.sparkCode) return false;
  return Boolean(
    m?.generationStatus || m?.sparkCode || m?.renderedVideoUrl || m?.videoUrl || m?.pipelineBRunId || m?.audioStory || m?.proceduralStory
  );
}

export function buildBeatsFromEditPlan(editPlan: any): Beat[] {
  if (!editPlan) return [];
  const visualSegments = editPlan.visualSegments || [];
  const keepSegments = editPlan.keepSegments || editPlan.cuts || editPlan.edlSegments || [];
  const scenes = editPlan.scenes || [];
  const rawSegments = visualSegments.length > 0 ? visualSegments : keepSegments;

  if (rawSegments.length === 0 && scenes.length > 0) {
    return scenes.map((sc: any, idx: number) => {
      const dur = 5;
      return {
        id: idx + 1,
        label: `Scene ${idx + 1} • ${sc.title || "Scene"}`,
        duration: `${dur}s`,
        durNum: dur,
        start: idx * dur,
        end: (idx + 1) * dur,
        script: sc.subtitle || sc.title || `Scene ${idx + 1}`,
        headline: sc.title || `Scene ${idx + 1}`,
        visualDesc: sc.subtitle || "Visual story beat",
        motion: "Synchronized animated sticker & kinetic punch",
        camera: "Static Wide Angle",
        transition: "Cut",
      };
    });
  }

  return rawSegments.map((seg: any, idx: number) => {
    const matchedScene = scenes[idx];
    const segStart =
      typeof seg?.start === "number" ? seg.start : Number(seg?.editStart ?? seg?.rawStart ?? seg?.inSec ?? 0);
    const segEnd =
      typeof seg?.end === "number" ? seg.end : Number(seg?.editEnd ?? seg?.rawEnd ?? seg?.outSec ?? segStart + 1);
    const segDur = Math.max(0.1, +(segEnd - segStart).toFixed(2));
    const zoom =
      typeof seg?.cameraZoom === "number"
        ? seg.cameraZoom
        : typeof seg?.zoomScale === "number"
        ? seg.zoomScale
        : typeof seg?.zoom === "number"
        ? seg.zoom
        : 1.0;
    const techniqueLabel = seg?.template || (seg?.technique ? String(seg.technique).replace(/_/g, " ").toUpperCase() : "");
    const layoutLabel = seg?.layoutType ? String(seg.layoutType).replace(/_/g, " ") : (seg?.layout ? String(seg.layout).replace(/_/g, " ") : "");
    const headline = seg?.headlineText || matchedScene?.title || (techniqueLabel || (zoom > 1 ? `Punch-in ${zoom.toFixed(2)}x` : "Wide Shot"));
    const script = seg?.spokenReference || matchedScene?.subtitle || `Scene ${idx + 1} (${zoom > 1 ? `${zoom.toFixed(2)}x Punch-in` : "Wide Shot"})`;

    return {
      id: idx + 1,
      label: `Scene ${idx + 1}${techniqueLabel ? ` • ${techniqueLabel}` : ""}`,
      duration: `${segDur.toFixed(1)}s`,
      durNum: segDur,
      start: +segStart.toFixed(2),
      end: +segEnd.toFixed(2),
      script,
      headline,
      visualDesc: seg?.motionIntent
        ? `${techniqueLabel} (${layoutLabel}) — ${seg.motionIntent}`
        : `Retained speech segment from ${segStart.toFixed(1)}s to ${segEnd.toFixed(1)}s`,
      motion: seg?.motionIntent || "Synchronized animated sticker & kinetic punch",
      camera: zoom > 1 ? `Dynamic ${zoom.toFixed(2)}x Zoom Punch-in` : "Static Wide Angle",
      transition: seg?.transitionDirection
        ? `${String(seg.transitionDirection).replace(/_/g, " ")} entrance`
        : "Cut",
    };
  });
}

export function useZeroEditsStudio() {
  const shortsData = useShorts();
  const spend = shortsData?.spend || (async () => ({ success: true }));
  const refund = shortsData?.refund || (async () => {});
  const canAfford = shortsData?.canAfford || (() => true);
  const { recordPageActivity, lockStudioProject, brain } = useZeeBrain();
  // App-wide logged-in user (same source every other studio uses). Reels are
  // saved per user in R2 under users/<userId>/ — see the sync effects below.
  const userId =
    (useAppStore((state: any) => state.userProfile?.id) as string | undefined) || null;

  const [activeProject, setActiveProject] = useState<StudioProject | null>(null);
  const [isNewReelModalOpen, setIsNewReelModalOpen] = useState(false);

  useEffect(() => {
    if (brain?.activeProject && !activeProject) {
      setActiveProject(brain.activeProject);
    }
  }, [brain?.activeProject]);

  const [format, setFormat] = useState<FormatType>("auto");
  const [engine, setEngine] = useState<EngineType>("gemini"); // Default to Gemini 4 Argon ("Very Smart")
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>("9:16");
  const [autoEditTemplate, setAutoEditTemplate] = useState<
    import("../types").AutoEditTemplateId
  >("storyExplainer");
  const [cuttingPace, setCuttingPace] = useState<"fast" | "normal" | "slow">("fast");
  const [thinkingEffort, setThinkingEffort] = useState<"low" | "medium" | "high">("low");
  const [timing, setTiming] = useState<TimingType>("15s");
  const [voice, setVoice] = useState<VoiceType>("EN-IN");
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [soundEffectsEnabled, setSoundEffectsEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("zeroedits_sfx_enabled");
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });
  const soundEffectsEnabledRef = useRef<boolean>(soundEffectsEnabled);
  soundEffectsEnabledRef.current = soundEffectsEnabled;

  const toggleSoundEffects = useCallback(() => {
    setSoundEffectsEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("zeroedits_sfx_enabled", String(next));
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("zeroedits_sfx_enabled", String(soundEffectsEnabled));
    } catch {}
  }, [soundEffectsEnabled]);
  const [activeHeaderTab, setActiveHeaderTab] = useState<HeaderTab>("animator");
  const [studioMode, setStudioMode] = useState<StudioMode>("create");
  const [editScript, setEditScript] = useState("");
  const [showEditScript, setShowEditScript] = useState(false);
  const [editVideoName, setEditVideoName] = useState<string | null>(null);
  const [editVideoDuration, setEditVideoDuration] = useState<number | null>(null);
  const autoEditInFlight = useRef(false);
  const phoneSourceRef = useRef<{ sessionId: string; fileName: string } | null>(null);
  const editVideoFileRef = useRef<File | null>(null);
  const editFileInputRef = useRef<HTMLInputElement | null>(null);
  const [audioVoiceoverName, setAudioVoiceoverName] = useState<string | null>(null);
  const [audioVoiceoverDuration, setAudioVoiceoverDuration] = useState<number | null>(null);
  const [audioVoiceoverOverLimit, setAudioVoiceoverOverLimit] = useState(false);
  const [audioVoiceoverUrl, setAudioVoiceoverUrl] = useState<string | null>(null);
  const [audioVoiceoverPlaying, setAudioVoiceoverPlaying] = useState(false);
  const [audioStyle, setAudioStyle] = useState<"auto" | "anime" | "cinematic" | "storybook" | "noir">("anime");
  const audioVoiceoverFileRef = useRef<File | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const audioPreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [referenceImageName, setReferenceImageName] = useState<string | null>(null);
  const [referenceImageUrl, setReferenceImageUrl] = useState<string | null>(null);
  const referenceImageFileRef = useRef<File | null>(null);
  const referenceImageInputRef = useRef<HTMLInputElement | null>(null);
  const [galleryClips, setGalleryClips] = useState<GalleryClipItem[]>([]);
  const galleryFilesByIdRef = useRef<Map<string, File>>(new Map());
  const [galleryFolderName, setGalleryFolderName] = useState<string | null>(null);
  const galleryFolderInputRef = useRef<HTMLInputElement | null>(null);
  const galleryFilesInputRef = useRef<HTMLInputElement | null>(null);

  const handleConnectGalleryFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const items: GalleryClipItem[] = [];
      let detectedFolder: string | null = null;

      Array.from(fileList).forEach((file, idx) => {
        const relPath = (file as any).webkitRelativePath || "";
        if (relPath && !detectedFolder) {
          const parts = relPath.split("/");
          if (parts.length > 1) detectedFolder = parts[0];
        }
        const isVideo =
          file.type.startsWith("video/") || /\.(mp4|mov|webm|m4v)$/i.test(file.name);
        const isImage =
          file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|avif)$/i.test(file.name);
        if (!isVideo && !isImage) return;

        const subFolder = relPath ? relPath.split("/").slice(0, -1).join(" ") : "";
        const tags = extractGalleryTagsFromName(file.name, subFolder);
        const rawUrl = URL.createObjectURL(file);
        const id = `gal-${Date.now()}-${idx}-${file.name.replace(/[^a-zA-Z0-9]/g, "")}`;
        galleryFilesByIdRef.current.set(id, file);
        items.push({
          id,
          name: file.name,
          folderName: detectedFolder || undefined,
          url: isVideo ? `${rawUrl}#gallery-video` : rawUrl,
          kind: isVideo ? "video" : "image",
          tags,
        });
      });

      if (items.length > 0) {
        setGalleryClips((prev) => [...prev, ...items]);
        if (detectedFolder) {
          setGalleryFolderName(detectedFolder);
        } else if (!galleryFolderName) {
          setGalleryFolderName("Personal Gallery");
        }
      }
    },
    [galleryFolderName]
  );

  const [input, setInput] = useState("");
  const [isInternetEnabled, setIsInternetEnabled] = useState(false);
  const [reviewCutsFirst, setReviewCutsFirst] = useState(false);

  const [messages, setMessages] = useState<ChatMessageItem[]>(SHOWCASE_REELS);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>("reel-1");
  const hasHydratedHistoryRef = useRef(false);
  const skipNextMessageScrollRef = useRef(false);
  const restoreChatScrollRef = useRef<number | null>(null);
  const cloudHydratedRef = useRef(false);
  const userScrolledChatRef = useRef(false);
  const didInitialStoryboardScrollRef = useRef(false);
  const skipSelectedPersistRef = useRef(true);
  const autoUpgradedHistoryIdsRef = useRef<Set<string>>(new Set());
  const inFlightMsgIdsRef = useRef<Set<string>>(new Set());
  const messagesRef = useRef<ChatMessageItem[]>(messages);
  messagesRef.current = messages;
  const selectedMessageIdRef = useRef<string | null>(selectedMessageId);
  selectedMessageIdRef.current = selectedMessageId;

  const isDeadLegacyMediaUrl = (u?: unknown) =>
    typeof u === "string" &&
    !u.startsWith("https://") &&
    /\/api\/(?:pipeline-b\/media\/run-b-2026-11-(?:15|16T0[0-8])|audio-story\/media\/story-2026-11-15)/i.test(u);

  const filterValidHydratedReel = (m: any) => {
    if (!m || typeof m !== "object") return false;
    // Never discard an active or interrupted user generation — only skip transient empty chat typing bubbles
    if (
      m?.typing &&
      !m?.generationStatus &&
      !m?.activeJob &&
      !m?.pipelineBRunId &&
      !m?.shortsCharged &&
      !m?.topic
    ) {
      return false;
    }
    if (typeof m?.proceduralStory?.sceneScript === "string") return false;
    if (typeof m?.sparkCode === "string" && m.sparkCode.includes("Most people get")) return false;
    if (typeof m?.sparkCode === "string" && m.sparkCode.includes("const SCENE_SCRIPT =")) return false;
    const rawVideo = m?.videoUrl || m?.editPlan?.cleanVideoUrl;
    const hasHttpsVideo = typeof rawVideo === "string" && rawVideo.startsWith("https://");
    if (!hasHttpsVideo) {
      if (
        isDeadLegacyMediaUrl(m?.videoUrl) ||
        isDeadLegacyMediaUrl(m?.finalDownloadUrl) ||
        isDeadLegacyMediaUrl(m?.soundEffectsTrack?.url) ||
        isDeadLegacyMediaUrl(m?.editPlan?.cleanVideoUrl) ||
        (m?.pipeline === "pipeline-b" &&
          !m?.videoUrl &&
          /^run-b-2026-11-(?:15|16T0[0-8])/i.test(String(m?.pipelineBRunId || "")))
      ) {
        return false;
      }
    }
    if (
      isDeadLegacyMediaUrl(m?.audioStory?.finalVideoUrl) ||
      isDeadLegacyMediaUrl(m?.audioStory?.scenes?.[0]?.assetUrl)
    ) {
      return false;
    }
    return true;
  };

  // Strict per-user isolation: NEVER fall back to a shared "default-creator" or "anon" bucket.
  const effectiveUserId = useMemo(() => {
    const raw = String(userId || "").trim();
    if (!raw) return null;
    const lower = raw.toLowerCase();
    if (
      lower === "anon" ||
      lower === "anonymous" ||
      lower === "default" ||
      lower === "default-creator" ||
      lower === "default_creator" ||
      lower === "guest" ||
      lower === "public"
    ) {
      return null;
    }
    return raw;
  }, [userId]);
  const reelsStorageKey = effectiveUserId ? `paper_studio_reels_v5_${effectiveUserId}` : null;
  const selectedStorageKey = effectiveUserId
    ? `paper_studio_selected_reel_v2_${effectiveUserId}`
    : null;
  const activeUserIdRef = useRef<string | null>(effectiveUserId);
  activeUserIdRef.current = effectiveUserId;
  const cloudHydratedForRef = useRef<string | null>(null);
  const cloudReelsJsonRef = useRef<string>("");
  const cloudSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // One-time mount setup (tab query param, pageshow guard, clear legacy unscoped global cache)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const requestedTab = params.get("tab") || window.location.hash.slice(1);
      const targetTab = requestedTab === "table" ? "edit" : requestedTab;
      if (
        targetTab &&
        (targetTab === "z" ||
          targetTab === "u" ||
          targetTab === "script" ||
          targetTab === "director" ||
          targetTab === "edit" ||
          targetTab === "animator" ||
          targetTab === "capsule")
      ) {
        setActiveHeaderTab(targetTab);
      }
    }
    try {
      // Purge legacy unscoped localStorage keys so reels from a previous account on this browser can never leak
      ["paper_studio_reels_v1", "paper_studio_reels_v2", "paper_studio_reels_v3", "paper_studio_reels_v4", "paper_studio_selected_reel_v1"].forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch {}
      });
      const rawSavedScroll = sessionStorage.getItem("paper_studio_chat_scroll_v1");
      const savedScroll = rawSavedScroll !== null ? Number(rawSavedScroll) : NaN;
      restoreChatScrollRef.current =
        Number.isFinite(savedScroll) && savedScroll >= 0 ? savedScroll : null;
    } catch {}
    hasHydratedHistoryRef.current = true;
  }, []);

  useEffect(() => {
    if (skipSelectedPersistRef.current) {
      skipSelectedPersistRef.current = false;
      return;
    }
    if (selectedMessageId && selectedStorageKey) {
      try {
        localStorage.setItem(selectedStorageKey, selectedMessageId);
      } catch {}
    }
  }, [selectedMessageId, selectedStorageKey]);

  const flushReelsToLocalStorage = useCallback(
    (list: ChatMessageItem[], selId?: string | null) => {
      if (!effectiveUserId || !reelsStorageKey) return;
      try {
        const ownedMessages = (list || []).filter(
          (m: any) => !isRealReel(m) || !m?.ownerUserId || m.ownerUserId === effectiveUserId
        );
        localStorage.setItem(reelsStorageKey, JSON.stringify(slimReelsForStorage(ownedMessages)));
        if (selId && selectedStorageKey) {
          localStorage.setItem(selectedStorageKey, selId);
        }
      } catch {
        try {
          const ultraSlim = slimReelsForStorage((list || []).slice(-6)).map((m: any) => ({
            ...m,
            audioStory: m?.audioStory
              ? { ...m.audioStory, audioDataUrl: undefined, waveform: undefined }
              : undefined,
          }));
          localStorage.setItem(reelsStorageKey, JSON.stringify(ultraSlim));
          if (selId && selectedStorageKey) {
            localStorage.setItem(selectedStorageKey, selId);
          }
        } catch {
          // Browser storage full — R2 copy remains the durable store
        }
      }
    },
    [effectiveUserId, reelsStorageKey, selectedStorageKey]
  );

  // Save history to per-user localStorage cache immediately during active generation, or debounced otherwise
  useEffect(() => {
    if (!hasHydratedHistoryRef.current) return;
    if (!effectiveUserId || !reelsStorageKey) return;
    if (!messages || messages.length === 0) return;
    const hasActiveOrOwnedReel = messages.some(
      (m: any) =>
        isRealReel(m) &&
        (m.ownerUserId === effectiveUserId ||
          m.generationStatus === "storyboarding" ||
          m.generationStatus === "rendering" ||
          Boolean(m.activeJob?.jobId))
    );
    if (cloudHydratedForRef.current !== effectiveUserId && !hasActiveOrOwnedReel) return;

    const isActivelyGeneratingNow = messages.some(
      (m: any) =>
        m?.typing ||
        m?.generationStatus === "storyboarding" ||
        m?.generationStatus === "rendering" ||
        Boolean(m?.activeJob?.jobId)
    );
    if (isActivelyGeneratingNow) {
      flushReelsToLocalStorage(messages, selectedMessageId);
      return;
    }
    const timer = setTimeout(() => {
      flushReelsToLocalStorage(messages, selectedMessageId);
    }, 450);
    return () => clearTimeout(timer);
  }, [messages, selectedMessageId, effectiveUserId, reelsStorageKey, flushReelsToLocalStorage]);

  // Flush synchronously whenever the user switches browser tabs / apps on mobile or closes the tab
  useEffect(() => {
    if (typeof window === "undefined" || !effectiveUserId || !reelsStorageKey) return;
    const handleHide = () => {
      if (messagesRef.current && messagesRef.current.length > 0) {
        flushReelsToLocalStorage(messagesRef.current, selectedMessageIdRef.current);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") handleHide();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handleHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handleHide);
    };
  }, [effectiveUserId, reelsStorageKey, flushReelsToLocalStorage]);

  // ── Per-user reel library in R2 + server disk: users/<userId>/zeroedits-reels.json ──
  // Reset state cleanly whenever the signed-in user changes so Admin/User A videos
  // can NEVER bleed into User B or logged-out visitors.
  useEffect(() => {
    if (cloudSaveTimerRef.current) {
      clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = null;
    }
    cloudHydratedRef.current = false;
    cloudHydratedForRef.current = null;
    cloudReelsJsonRef.current = "";

    if (!effectiveUserId || !reelsStorageKey) {
      // Signed out or auth not resolved yet: show only public showcase templates, never another user's videos
      skipNextMessageScrollRef.current = true;
      setMessages(SHOWCASE_REELS);
      setSelectedMessageId("reel-1");
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    // 1. Hydrate instant per-user localStorage cache (strictly scoped to effectiveUserId)
    let localInitial: ChatMessageItem[] = SHOWCASE_REELS;
    let preferredSelectedId: string | null = "reel-1";
    try {
      const saved = localStorage.getItem(reelsStorageKey);
      const savedSelectedId = selectedStorageKey ? localStorage.getItem(selectedStorageKey) : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const cleaned = parsed
            .filter(filterValidHydratedReel)
            .filter((m: any) => !isRemovedShowcaseReel(m))
            .filter((m: any) => !isRealReel(m) || !m?.ownerUserId || m.ownerUserId === effectiveUserId);
          const repaired = cleaned.map((m: any) => {
            const cleanedText =
              typeof m?.text === "string"
                ? m.text.replace(/Paper Studio/gi, "Zeroedits")
                : m?.text;
            const strippedProcedural =
              m?.id === "reel-procedural-dusk" || m?.proceduralStory
                ? { ...m, proceduralStory: undefined }
                : m;
            const resumable =
              hasResumableActiveJob(strippedProcedural) ||
              Boolean(strippedProcedural?.pipelineBRunId) ||
              inFlightMsgIdsRef.current.has(String(strippedProcedural?.id || ""));
            const stuck =
              !resumable &&
              (strippedProcedural?.generationStatus === "storyboarding" ||
                strippedProcedural?.generationStatus === "rendering") &&
              !strippedProcedural?.sparkCode &&
              !strippedProcedural?.videoUrl &&
              !strippedProcedural?.audioStory &&
              !strippedProcedural?.proceduralStory;
            const hasStoryboard =
              (Array.isArray(strippedProcedural?.beats) && strippedProcedural.beats.length > 0) ||
              Boolean(strippedProcedural?.storyboard);
            return stuck
              ? {
                  ...strippedProcedural,
                  typing: false,
                  activeJob: undefined,
                  generationStatus: "error",
                  text: hasStoryboard
                    ? "Your storyboard is saved. Press Retry to generate the animation."
                    : `⚠️ Generation was interrupted before starting on the server${
                        strippedProcedural?.shortsCharged && strippedProcedural?.creditChargeKey
                          ? ` — ${strippedProcedural.shortsCharged}⚡ Shorts refunded`
                          : ""
                      }. Press Generate to try again.`,
                  generationError: hasStoryboard
                    ? "Animation generation was interrupted. Your storyboard is saved — press Retry to finish the video."
                    : "Interrupted before scenes were sent to the server. Your other reels are untouched.",
                }
              : { ...strippedProcedural, text: cleanedText };
          });
          if (repaired.length > 0) {
            localInitial = repaired;
            const activeInFlight = [...repaired]
              .reverse()
              .find(
                (m: any) =>
                  m?.generationStatus === "storyboarding" ||
                  m?.generationStatus === "rendering" ||
                  hasResumableActiveJob(m)
              );
            const lastRealReel = [...repaired].reverse().find(isRealReel);
            const fallbackId =
              activeInFlight?.id || lastRealReel?.id || repaired[repaired.length - 1]?.id || "reel-1";
            preferredSelectedId =
              activeInFlight?.id ||
              (savedSelectedId && repaired.some((m: any) => m?.id === savedSelectedId)
                ? savedSelectedId
                : fallbackId);
          }
        }
      }
    } catch (e) {
      console.warn("Could not load per-user reels from localStorage", e);
    }

    skipNextMessageScrollRef.current = true;
    setMessages(localInitial);
    setSelectedMessageId(preferredSelectedId);

    // Auto-recover any of THIS user's Pipeline B messages whose run completed on disk
    localInitial.forEach((m: any) => {
      if (
        m?.pipelineBRunId &&
        (!m?.videoUrl ||
          m?.generationStatus === "error" ||
          m?.generationStatus === "rendering" ||
          m?.generationStatus === "storyboarding" ||
          !Array.isArray(m?.beats) ||
          m?.beats.length === 0)
      ) {
        fetch(`/api/pipeline-b/status/${m.pipelineBRunId}`, {
          headers: { "x-user-id": effectiveUserId },
          signal: controller.signal,
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (cancelled || activeUserIdRef.current !== effectiveUserId) return;
            const st = data?.state || data?.result;
            const isDone =
              data?.status === "COMPLETED" ||
              st?.status === "completed" ||
              st?.currentStage === "PREVIEW_READY";
            if (st && isDone && (st.editPlan || st.manifest)) {
              const unwrappedSt =
                st?.editPlan && typeof st.editPlan === "object" && st.editPlan.editPlan
                  ? { ...st, ...st.editPlan }
                  : st;
              const editPlan = unwrappedSt?.editPlan || unwrappedSt;
              if (editPlan.samBox) {
                delete editPlan.samBox.frameMasks;
              }
              const beats = buildBeatsFromEditPlan(editPlan);
              const rId = st.runId || m.pipelineBRunId;
              const bust = Date.now();
              const resolvedCleanUrl =
                data?.cleanVideoUrl ||
                st?.cleanVideoUrl ||
                editPlan?.cleanVideoUrl ||
                `/api/pipeline-b/media/${rId}/clean?t=${bust}`;
              const resolvedSfx =
                data?.soundEffectsUrl || st?.soundEffectsUrl || editPlan?.soundEffectsUrl;
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === m.id
                    ? {
                        ...msg,
                        ownerUserId: effectiveUserId,
                        generationStatus: "ready",
                        generationError: undefined,
                        pipeline: "pipeline-b",
                        pipelineBRunId: rId,
                        videoUrl: resolvedCleanUrl,
                        finalDownloadUrl:
                          data?.finalVideoUrl ||
                          st?.finalVideoUrl ||
                          `/api/pipeline-b/media/${rId}/final?t=${bust}`,
                        sparkCode:
                          data?.sparkCode ||
                          data?.motionCode ||
                          st?.sparkCode ||
                          st?.motionCode ||
                          st?.editPlan?.sparkCode ||
                          st?.editPlan?.motionCode ||
                          editPlan?.sparkCode ||
                          editPlan?.motionCode ||
                          msg.sparkCode ||
                          "",
                        soundEffectsTrack:
                          data?.soundEffectsTrack ||
                          st?.soundEffectsTrack ||
                          editPlan?.soundEffectsTrack ||
                          msg.soundEffectsTrack ||
                          (resolvedSfx ? { url: resolvedSfx } : undefined),
                        editPlan,
                        beats: beats.length > 0 ? beats : msg.beats,
                        text:
                          msg.text && !msg.text.includes("interrupted")
                            ? msg.text
                            : "✨ Zee is done! Your edited reel is ready in the preview area.",
                      }
                    : msg
                )
              );
            } else if (
              m.generationStatus === "rendering" ||
              m.generationStatus === "storyboarding"
            ) {
              const isFailed =
                !data ||
                data?.status === "FAILED" ||
                data?.status === "ERROR" ||
                st?.status === "failed" ||
                st?.status === "error" ||
                st?.currentStage === "FAILED";
              if (isFailed) {
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === m.id
                      ? {
                          ...msg,
                          typing: false,
                          generationStatus: "error",
                          generationError:
                            st?.error ||
                            data?.error ||
                            "This video edit was interrupted or failed on the server. Please retry.",
                        }
                      : msg
                  )
                );
              }
            }
          })
          .catch(() => {});
      }
    });

    // 2. Load THIS user's saved reels from server disk / R2
    fetch(`/api/zeroedits/reels?userId=${encodeURIComponent(effectiveUserId)}`, {
      headers: { "x-user-id": effectiveUserId },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || activeUserIdRef.current !== effectiveUserId) return;
        if (!json?.success) return;
        const deletedIds = (() => {
          try {
            const raw = localStorage.getItem(`zeroedits_deleted_reels_v1_${effectiveUserId}`);
            return new Set<string>(raw ? JSON.parse(raw) : []);
          } catch {
            return new Set<string>();
          }
        })();
        const cloud: any[] = Array.isArray(json.data) ? json.data : [];
        const cleaned = cloud
          .filter(filterValidHydratedReel)
          .filter((cm: any) => !isRemovedShowcaseReel(cm))
          .filter((cm: any) => !deletedIds.has(String(cm?.id || "")))
          .filter((cm: any) => !cm?.ownerUserId || cm.ownerUserId === effectiveUserId)
          .map((cm: any) => ({ ...cm, ownerUserId: effectiveUserId }));
        cloudReelsJsonRef.current = JSON.stringify(
          slimReelsForStorage(cleaned.filter(isRealReel))
        );
        if (cleaned.length > 0) {
          skipNextMessageScrollRef.current = true;
          setMessages((prev) => {
            const mergedMap = new Map<string, any>();
            // Start only with showcase items + this user's own local messages
            (prev || []).forEach((m: any) => {
              if (!m?.id) return;
              if (isRealReel(m) && m.ownerUserId && m.ownerUserId !== effectiveUserId) return;
              mergedMap.set(m.id, m);
            });
            // Merge cloud messages, keeping live in-flight jobs untouched and preserving the richest version of sparkCode / beats
            cleaned.forEach((cm: any) => {
              const existing = mergedMap.get(cm.id);
              if (existing && inFlightMsgIdsRef.current.has(String(cm.id))) {
                return;
              }
              if (!existing) {
                const resumable = hasResumableActiveJob(cm) || Boolean(cm?.pipelineBRunId);
                const cloudStuck =
                  !resumable &&
                  (cm?.generationStatus === "storyboarding" ||
                    cm?.generationStatus === "rendering") &&
                  !cm?.sparkCode &&
                  !cm?.renderedVideoUrl &&
                  !cm?.videoUrl &&
                  !cm?.audioStory &&
                  !cm?.proceduralStory;
                mergedMap.set(
                  cm.id,
                  cloudStuck
                    ? {
                        ...cm,
                        typing: false,
                        activeJob: undefined,
                        generationStatus: "error",
                        generationError:
                          cm.generationError ||
                          "Animation generation was interrupted. Your storyboard is saved — press Retry to finish the video.",
                      }
                    : cm
                );
              } else {
                const hasCode = Boolean(cm.sparkCode || existing.sparkCode || cm.renderedVideoUrl || existing.renderedVideoUrl);
                const mergedActiveJob = existing.activeJob || cm.activeJob;
                const resumable =
                  hasResumableActiveJob({ activeJob: mergedActiveJob }) ||
                  Boolean(cm.pipelineBRunId || existing.pipelineBRunId);
                const mergedStatus = hasCode
                  ? "ready"
                  : existing.generationStatus === "ready" || cm.generationStatus === "ready"
                  ? "ready"
                  : existing.generationStatus || cm.generationStatus;
                const mergedStuck =
                  !resumable &&
                  (mergedStatus === "storyboarding" || mergedStatus === "rendering") &&
                  !hasCode &&
                  !cm.videoUrl &&
                  !existing.videoUrl &&
                  !cm.audioStory &&
                  !existing.audioStory &&
                  !cm.proceduralStory &&
                  !existing.proceduralStory;
                mergedMap.set(cm.id, {
                  ...existing,
                  ...cm,
                  ownerUserId: effectiveUserId,
                  activeJob: hasCode || mergedStuck ? undefined : mergedActiveJob,
                  creditChargeKey: existing.creditChargeKey || cm.creditChargeKey,
                  sparkCode: cm.sparkCode || existing.sparkCode || "",
                  renderedVideoUrl: cm.renderedVideoUrl || existing.renderedVideoUrl,
                  storyboard: cm.storyboard || existing.storyboard,
                  beats:
                    Array.isArray(cm.beats) && cm.beats.length > 0
                      ? cm.beats
                      : existing.beats,
                  generationStatus: mergedStuck ? "error" : mergedStatus,
                  ...(mergedStuck
                    ? {
                        typing: false,
                        generationError:
                          cm.generationError ||
                          existing.generationError ||
                          "Animation generation was interrupted. Your storyboard is saved — press Retry to finish the video.",
                      }
                    : {}),
                });
              }
            });
            return Array.from(mergedMap.values());
          });
          const lastCloudReal = [...cleaned].reverse().find(isRealReel);
          const fallbackCloudId = lastCloudReal?.id || cleaned[cleaned.length - 1]?.id;
          setSelectedMessageId((prev) => {
            if (!prev || prev === "reel-1") return fallbackCloudId || prev;
            return prev;
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (cancelled || activeUserIdRef.current !== effectiveUserId) return;
        cloudHydratedForRef.current = effectiveUserId;
        cloudHydratedRef.current = true;
        if (restoreChatScrollRef.current !== null && !userScrolledChatRef.current && chatContainerRef.current) {
          const targetTop = restoreChatScrollRef.current;
          requestAnimationFrame(() => {
            if (chatContainerRef.current && !userScrolledChatRef.current) {
              chatContainerRef.current.scrollTop = targetTop;
            }
            restoreChatScrollRef.current = null;
          });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [effectiveUserId, reelsStorageKey, selectedStorageKey]);

  // Save THIS user's library to server disk + R2 whenever reels change (ONLY after hydration for this exact user).
  useEffect(() => {
    if (!effectiveUserId) return;
    if (cloudHydratedForRef.current !== effectiveUserId) return;
    if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    const isActivelyGenerating = messages.some(
      (m: any) =>
        m?.typing ||
        m?.generationStatus === "storyboarding" ||
        m?.generationStatus === "rendering"
    );
    const hasReadyReel = messages.some(
      (m: any) => isRealReel(m) && (m.generationStatus === "ready" || m.sparkCode)
    );
    const delayMs = isActivelyGenerating ? 1500 : hasReadyReel ? 400 : 800;

    cloudSaveTimerRef.current = setTimeout(() => {
      if (activeUserIdRef.current !== effectiveUserId) return;
      // Send only this user's own reels (stamped with ownerUserId) so R2 never cross-writes accounts.
      const reels = messages
        .filter(isRealReel)
        .filter((m: any) => !m?.ownerUserId || m.ownerUserId === effectiveUserId)
        .map((m: any) => ({ ...m, ownerUserId: effectiveUserId }));
      const payload = JSON.stringify(slimReelsForStorage(reels));
      if (payload === cloudReelsJsonRef.current) return;

      const deletedIdsList: string[] = (() => {
        try {
          const raw = localStorage.getItem(`zeroedits_deleted_reels_v1_${effectiveUserId}`);
          return raw ? JSON.parse(raw) : [];
        } catch {
          return [];
        }
      })();
      fetch("/api/zeroedits/reels", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-user-id": effectiveUserId },
        body: JSON.stringify({ userId: effectiveUserId, reels, deletedIds: deletedIdsList }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (activeUserIdRef.current !== effectiveUserId) return;
          if (json?.success) {
            cloudReelsJsonRef.current = payload;
            if (Array.isArray(json.reels) && json.reels.length > 0) {
              const byId = new Map<string, any>(json.reels.map((item: any) => [item.id, item]));
              setMessages((prev) => {
                let changed = false;
                const next = prev.map((m) => {
                  const saved = byId.get(m.id);
                  if (!saved) return m;
                  const hadDataVoice = Array.isArray(m.voiceTracks) && m.voiceTracks.some((vt: any) => typeof vt?.url === "string" && vt.url.startsWith("data:"));
                  const hadDataSfx = typeof m.soundEffectsTrack?.url === "string" && m.soundEffectsTrack.url.startsWith("data:");
                  if (!hadDataVoice && !hadDataSfx) return m;
                  changed = true;
                  return {
                    ...m,
                    voiceTracks: saved.voiceTracks || m.voiceTracks,
                    soundEffectsTrack: saved.soundEffectsTrack || m.soundEffectsTrack,
                  };
                });
                return changed ? next : prev;
              });
            }
          }
        })
        .catch(() => {});
    }, delayMs);
    return () => {
      if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    };
  }, [messages, effectiveUserId]);

  const [activePopover, setActivePopover] = useState<
    "format" | "engine" | "timing" | "voice" | null
  >(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeBeat, setActiveBeat] = useState(0);
  const [isMobilePreviewOpen, setIsMobilePreviewOpen] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingStep, setGeneratingStep] = useState("");

  const [isCodeModalOpen, setIsCodeModalOpen] = useState(false);
  const [codeModalContent, setCodeModalContent] = useState("");
  const [regeneratedSceneCode, setRegeneratedSceneCode] = useState("");
  const [regeneratedSceneDuration, setRegeneratedSceneDuration] = useState(0);
  const [regeneratedSceneStart, setRegeneratedSceneStart] = useState(0);
  const [regeneratedSceneCameraPacing, setRegeneratedSceneCameraPacing] = useState<
    Array<{ time: number; zoom: number }>
  >([]);
  const [codeModalBeat, setCodeModalBeat] = useState<Beat | null>(null);
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [isCodeCopied, setIsCodeCopied] = useState(false);
  const [modalTab, setModalTab] = useState<"preview" | "code">("preview");
  const [isFullReelMode, setIsFullReelMode] = useState(true);
  const [replayKey, setReplayKey] = useState(0);
  const [modalActiveBeatIndex, setModalActiveBeatIndex] = useState(0);
  const [modalElapsed, setModalElapsed] = useState(0);
  const [isModalPlaying, setIsModalPlaying] = useState(true);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [activeDownloadNotification, setActiveDownloadNotification] = useState<{
    isOpen: boolean;
    status: "downloading" | "ready" | "error";
    filename: string;
    downloadUrl: string;
    blob?: Blob | null;
    message?: string;
  } | null>(null);
  const [creditNotification, setCreditNotification] = useState<CreditNotificationState | null>(null);
  const creditNotifyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notifyCredits = useCallback(
    (params: {
      type: "spent" | "refunded" | "error";
      amount: number;
      reason: string;
      message?: string;
    }) => {
      if (creditNotifyTimerRef.current) {
        clearTimeout(creditNotifyTimerRef.current);
      }
      const latestBalance = (useAppStore.getState() as any)?.userShorts;
      setCreditNotification({
        id: Date.now(),
        isOpen: true,
        type: params.type,
        amount: params.amount,
        balance: typeof latestBalance === "number" ? latestBalance : shortsData?.shorts,
        reason: params.reason,
        message: params.message,
      });
      creditNotifyTimerRef.current = setTimeout(() => {
        setCreditNotification((prev) => (prev ? { ...prev, isOpen: false } : null));
      }, params.type === "error" ? 3200 : 2200);
    },
    [shortsData?.shorts]
  );

  useEffect(() => {
    return () => {
      if (creditNotifyTimerRef.current) clearTimeout(creditNotifyTimerRef.current);
    };
  }, []);

  const triggerUserDownload = useCallback((url: string, filename: string, title?: string, blob?: Blob | null) => {
    // Older Edit Table exports passed signed R2 URLs to getApiUrl in localhost
    // mode, producing paths like `/https://...`; Vite then returned index.html.
    // Repair that saved URL so a completed export can still be downloaded without
    // rendering it again.
    const normalizedInputUrl = String(url || "").trim().replace(/^\/(?=https?:\/\/)/i, "");
    const resolvedBaseUrl = normalizedInputUrl.startsWith("/api/")
      ? getApiUrl(normalizedInputUrl)
      : normalizedInputUrl;
    const isMediaStream = !resolvedBaseUrl.startsWith("blob:") && !resolvedBaseUrl.startsWith("data:");
    const isAbsoluteHttpUrl = /^https?:\/\//i.test(resolvedBaseUrl);
    const initialDownloadUrl = isMediaStream && !isAbsoluteHttpUrl
      ? (resolvedBaseUrl.includes("?")
          ? (!resolvedBaseUrl.includes("download=") ? `${resolvedBaseUrl}&download=1` : resolvedBaseUrl)
          : `${resolvedBaseUrl}?download=1`)
      : resolvedBaseUrl;

    setActiveDownloadNotification({
      isOpen: true,
      status: blob ? "ready" : "downloading",
      filename,
      downloadUrl: initialDownloadUrl,
      blob: blob || null,
      message: blob
        ? 'Ready! Tap "Save to Gallery" to save directly to your Photos / Gallery.'
        : title
        ? `Preparing ${title}...`
        : "Preparing media for gallery...",
    });

    (async () => {
      try {
        const isMobileBrowser =
          getMobilePlatformInfo().isMobile ||
          (typeof navigator !== "undefined" &&
            /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent));

        // 1. If it's already a blob: or data: URL, auto-download on desktop only; on mobile keep ready for Save to Gallery
        if (!isMediaStream || blob) {
          if (!isMobileBrowser) {
            const a = document.createElement("a");
            a.href = initialDownloadUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              try { document.body.removeChild(a); } catch {}
            }, 1000);
          }

          setActiveDownloadNotification((prev) =>
            prev
              ? {
                  ...prev,
                  status: "ready",
                  blob: blob || prev.blob || null,
                  message: isMobileBrowser
                    ? 'Ready! Tap "Save to Gallery" to save directly to your Photos / Gallery.'
                    : "Download started! If not saved automatically, click below to save:",
                }
              : null
          );
          return;
        }

        // 2. Validate media endpoint and choose mobile Gallery Save vs desktop blob download
        const downloadUrl = initialDownloadUrl;
        const isSameOriginApi =
          normalizedInputUrl.startsWith("/api/") ||
          downloadUrl.startsWith("/") ||
          (typeof window !== "undefined" && downloadUrl.startsWith(window.location.origin));

        if (isMobileBrowser) {
          // Verify headers on same-origin endpoints so we never trigger a corrupt ~KB HTML/JSON save on mobile.
          // Skip cross-origin HEAD for signed R2 URLs whose bucket CORS may block fetch probes.
          if (!isAbsoluteHttpUrl) {
            const probe = await fetch(downloadUrl, { method: "HEAD", redirect: "manual", cache: "no-store" });
            const isRedirect = probe.type === "opaqueredirect" || (probe.status >= 300 && probe.status < 400);
            if (!isRedirect) {
              const ctype = (probe.headers.get("content-type") || "").toLowerCase();
              const clen = Number(probe.headers.get("content-length") || 0);
              if (!probe.ok || ctype.includes("text/html") || ctype.includes("application/json") || (clen > 0 && clen < 4096)) {
                throw new Error(`Video unavailable (${probe.status}, ${ctype || "unknown"}, ${clen} bytes)`);
              }
            }
          }
          // Never auto-dump into Files on mobile — show the Save to Gallery card instead
          setActiveDownloadNotification((prev) =>
            prev
              ? {
                  ...prev,
                  status: "ready",
                  downloadUrl,
                  message: 'Ready! Tap "Save to Gallery" to save directly to your Photos / Gallery.',
                }
              : null
          );
          return;
        }

        // A signed R2 MP4 URL already carries Content-Disposition: attachment.
        // Navigate to it directly: fetching it into a Blob is blocked by bucket
        // CORS and can otherwise turn a completed export into a false download error.
        if (/\.mp4(?:$|[?#])/i.test(filename) && isAbsoluteHttpUrl) {
          const a = document.createElement("a");
          a.href = downloadUrl;
          a.download = filename;
          a.rel = "noopener";
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            try { document.body.removeChild(a); } catch {}
          }, 1000);
          setActiveDownloadNotification((prev) =>
            prev
              ? {
                  ...prev,
                  status: "ready",
                  downloadUrl,
                  message: "Download started. If it did not save automatically, click MP4 below.",
                }
              : null
          );
          return;
        }

        if (isSameOriginApi || /^https?:\/\//i.test(downloadUrl)) {
          // If a same-origin /api/... MP4 endpoint redirects (302) to signed R2 storage,
          // navigate directly so the browser handles the download without cross-origin CORS
          // or buffering a large MP4 into RAM.
          if (isSameOriginApi && /\.mp4(?:$|[?#])/i.test(filename)) {
            const headProbe = await fetch(downloadUrl, { method: "HEAD", redirect: "manual", cache: "no-store" }).catch(() => null);
            const isRedirect = Boolean(
              headProbe && (headProbe.type === "opaqueredirect" || (headProbe.status >= 300 && headProbe.status < 400))
            );
            if (isRedirect) {
              const a = document.createElement("a");
              a.href = downloadUrl;
              a.download = filename;
              a.rel = "noopener";
              document.body.appendChild(a);
              a.click();
              setTimeout(() => {
                try { document.body.removeChild(a); } catch {}
              }, 1000);
              setActiveDownloadNotification((prev) =>
                prev
                  ? {
                      ...prev,
                      status: "ready",
                      downloadUrl,
                      message: "Download started. If it did not save automatically, click MP4 below.",
                    }
                  : null
              );
              return;
            }
          }
          const res = await fetch(downloadUrl, { cache: "no-store" });
          const ctype = (res.headers.get("content-type") || "").toLowerCase();
          if (!res.ok || ctype.includes("text/html") || ctype.includes("application/json")) {
            throw new Error(`Invalid media response (HTTP ${res.status}, ${ctype || "unknown"})`);
          }
          const blob = await res.blob();
          if (!blob || blob.size < 4096) {
            throw new Error(`Downloaded file was too small or corrupt (${blob?.size ?? 0} bytes).`);
          }
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = blobUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            try { document.body.removeChild(a); } catch {}
            // Revoke after 60s so user can also click Save in notification card if needed
            setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch {} }, 60000);
          }, 1000);

          setActiveDownloadNotification((prev) =>
            prev
              ? {
                  ...prev,
                  status: "ready",
                  downloadUrl: blobUrl,
                  message: "Download ready! If not saved automatically, click below to save:",
                }
              : null
          );
          return;
        }

        throw new Error("Unsupported download URL.");
      } catch (err: any) {
        console.error("[triggerUserDownload] download failed:", err);
        setActiveDownloadNotification((prev) =>
          prev
            ? {
                ...prev,
                status: "error",
                message: err?.message || "Download failed. Please re-render or try again.",
              }
            : null
        );
      }
    })();
  }, []);

  // Catch rendered media from Procedural / Cinematic / Image stages on mobile so they open "Save to Gallery" instead of dumping to Files
  useEffect(() => {
    const onMediaReady = (evt: Event) => {
      const detail = (evt as CustomEvent<{ url?: string; blob?: Blob | null; filename?: string; title?: string }>).detail;
      if (!detail?.url && !detail?.blob) return;
      const url = detail.url || (detail.blob ? URL.createObjectURL(detail.blob) : "");
      if (!url) return;
      triggerUserDownload(url, detail.filename || "ZeroEdits_Reel.mp4", detail.title, detail.blob || null);
    };
    window.addEventListener("zeroedits-media-ready-for-gallery", onMediaReady);
    return () => window.removeEventListener("zeroedits-media-ready-for-gallery", onMediaReady);
  }, [triggerUserDownload]);

  const [expandedPromptIds, setExpandedPromptIds] = useState<Record<string, boolean>>({});
  const togglePrompt = (id: string) => {
    setExpandedPromptIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelectHistoryItem = (messageId: string) => {
    setSelectedMessageId(messageId);
    const target = messages.find((m) => m.id === messageId);
    if (target) {
      if (target.format && target.format !== "auto") {
        setFormat(target.format as FormatType);
      }
      if (target.timing) {
        setTiming(target.timing as TimingType);
      }
      if (target.voice) {
        setVoice(target.voice as VoiceType);
      }
      setAspectRatio(target.aspectRatio || target.audioStory?.aspectRatio || "9:16");
      setCodeModalContent(target.sparkCode || "");
    }
    setActiveBeat(0);
    setIsPlaying(true);
    setIsMobileDrawerOpen(false);

    setTimeout(() => {
      const el = document.getElementById(`msg-${messageId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 80);
  };

  const handleSelectFormat = useCallback((newFormat: FormatType) => {
    setFormat(newFormat);
    if (newFormat !== "auto") {
      const realMatch = [...messages].reverse().find((m) => isRealReel(m) && m.format === newFormat);
      const showcaseMatch = messages.find((m) => SHOWCASE_IDS.has(m.id) && m.format === newFormat);
      const match = realMatch || showcaseMatch;
      if (match) {
        setSelectedMessageId(match.id);
        setActiveBeat(0);
        setIsPlaying(true);
      }
    }
  }, [messages]);

  const handleProjectCreated = (project: StudioProject, launchPrompt?: string) => {
    setActiveProject(project);
    lockStudioProject(project);
    setAspectRatio(project.lockedMemory.aspectRatio === "16:9" ? "16:9" : "9:16");

    const projTemplate = (project.lockedMemory.template || (project.formatType === "procedural" ? "procedural" : "paperCard")) as FormatType;
    if (projTemplate) {
      setFormat(projTemplate);
    }
    const projVoice = project.lockedMemory.voice as VoiceType;
    if (projVoice) {
      setVoice(projVoice);
    }
    const finalPrompt = (launchPrompt || project.storyPrompt || "").trim();
    if (finalPrompt) {
      setInput(finalPrompt);
      // Auto-launch so the new reel immediately starts generating with the chosen template!
      setTimeout(() => {
        void handleSend(finalPrompt, projTemplate);
      }, 80);
    } else {
      const matchingMsg = [...messages].reverse().find((m) => m.format === projTemplate);
      if (matchingMsg) {
        setSelectedMessageId(matchingMsg.id);
        setActiveBeat(0);
        setIsPlaying(true);
      }
    }

    recordPageActivity(
      "edit",
      "Edit • Studio Project",
      `Activated project "${project.title}" (${project.formatType}) - Voice: ${project.lockedMemory.voice}, Tone: ${project.lockedMemory.tonality}`,
      project.title
    );

    setIsMobileDrawerOpen(false);
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 100);
  };

  const handleNextSeriesEpisode = (project: StudioProject) => {
    const nextEpNum = (project.seriesMeta?.currentEpisode ?? 1) + 1;
    const nextEpTitle = `${project.seriesMeta?.seriesName || project.title} - Episode ${nextEpNum}`;
    const nextPrompt = `Episode ${nextEpNum}: `;
    setInput(nextPrompt);

    const updated: StudioProject = {
      ...project,
      seriesMeta: project.seriesMeta
        ? {
            ...project.seriesMeta,
            currentEpisode: nextEpNum,
            episodes: [
              ...(project.seriesMeta.episodes || []),
              {
                id: `ep-${nextEpNum}-${Date.now()}`,
                episodeNumber: nextEpNum,
                title: nextEpTitle,
                hook: nextPrompt,
                status: "in_progress",
                createdAt: new Date().toISOString(),
              },
            ],
          }
        : undefined,
      activityLog: [
        {
          timestamp: new Date().toLocaleTimeString(),
          action: "Started Next Episode",
          details: `Advanced to Episode ${nextEpNum} with locked tone "${project.lockedMemory.tonality}" and voice "${project.lockedMemory.voice}".`,
        },
        ...(project.activityLog || []),
      ],
    };

    setActiveProject(updated);
    lockStudioProject(updated);

    fetch("/api/studio/project", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
      body: JSON.stringify(updated),
    }).catch(console.error);

    setTimeout(() => {
      textareaRef.current?.focus();
    }, 100);
  };

  const handleNewReel = () => {
    setIsNewReelModalOpen(true);
  };

  const handleDeleteHistoryItem = (messageId: string) => {
    // 1. Persist tombstone locally so cloud hydration or a racing PUT can NEVER resurrect this deleted reel
    if (effectiveUserId) {
      try {
        const key = `zeroedits_deleted_reels_v1_${effectiveUserId}`;
        const existing = new Set<string>(JSON.parse(localStorage.getItem(key) || "[]"));
        existing.add(String(messageId));
        localStorage.setItem(key, JSON.stringify(Array.from(existing).slice(-200)));
      } catch {}
    }
    // 2. Cancel any pending auto-save PUT so it cannot overwrite the DELETE on disk/R2
    if (cloudSaveTimerRef.current) {
      clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = null;
    }
    setMessages((prev) => {
      const filtered = prev.filter((m) => m.id !== messageId);
      const nextList = filtered.length === 0 ? SHOWCASE_REELS : filtered;
      // Keep cloudReelsJsonRef in sync so the auto-save effect doesn't immediately re-PUT stale data
      const remainingReels = nextList
        .filter(isRealReel)
        .filter((m: any) => !m?.ownerUserId || m.ownerUserId === effectiveUserId)
        .map((m: any) => ({ ...m, ownerUserId: effectiveUserId }));
      cloudReelsJsonRef.current = JSON.stringify(slimReelsForStorage(remainingReels));
      return nextList;
    });
    if (selectedMessageId === messageId) {
      setSelectedMessageId(null);
    }
    if (!effectiveUserId) return;
    fetch("/api/zeroedits/reels/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-user-id": effectiveUserId },
      body: JSON.stringify({ userId: effectiveUserId, id: messageId }),
    }).catch(() => {});
  };

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const latestMessageRef = useRef<HTMLDivElement>(null);
  const isInitialMountRef = useRef(true);
  const prevMessagesLengthRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    const markUserScroll = () => {
      userScrolledChatRef.current = true;
      restoreChatScrollRef.current = null;
    };
    el.addEventListener("wheel", markUserScroll, { passive: true });
    el.addEventListener("touchmove", markUserScroll, { passive: true });
    return () => {
      el.removeEventListener("wheel", markUserScroll);
      el.removeEventListener("touchmove", markUserScroll);
    };
  }, [activeHeaderTab]);

  useEffect(() => {
    if (!hasHydratedHistoryRef.current || userScrolledChatRef.current || !chatContainerRef.current) {
      return;
    }
    const savedTop = restoreChatScrollRef.current;
    if (savedTop !== null) {
      const frame = requestAnimationFrame(() => {
        if (chatContainerRef.current && !userScrolledChatRef.current) {
          chatContainerRef.current.scrollTop = savedTop;
        }
        if (cloudHydratedRef.current) {
          restoreChatScrollRef.current = null;
        }
      });
      return () => cancelAnimationFrame(frame);
    }
    if (!didInitialStoryboardScrollRef.current && selectedMessageId && selectedMessageId !== "reel-1") {
      const cardEl = document.getElementById(`msg-${selectedMessageId}`);
      if (cardEl) {
        didInitialStoryboardScrollRef.current = true;
        requestAnimationFrame(() => {
          cardEl.scrollIntoView({ behavior: "auto", block: "start" });
        });
      }
    }
  }, [messages, selectedMessageId]);

  const activeMessage = useMemo(() => {
    if (selectedMessageId) {
      const found = messages.find((message) => message.id === selectedMessageId);
      if (found) return found;
    }
    return [...messages]
      .reverse()
      .find(
        (m) =>
          m.role === "assistant" &&
          (m.beats || m.audioStory || m.proceduralStory || m.videoUrl || m.finalDownloadUrl || m.sparkCode)
      );
  }, [messages, selectedMessageId]);

  const currentSparkCode = activeMessage?.sparkCode || "";
  const currentStoryboard = activeMessage?.storyboard;
  const sparkError = activeMessage?.generationError || undefined;

  const updateMessage = (messageId: string, patch: Partial<ChatMessageItem>) => {
    setMessages((previous) =>
      previous.map((message) => (message.id === messageId ? { ...message, ...patch } : message))
    );
  };

  /** Applies rendered SFX track & folds ElevenLabs usage tokens into storyboard tokenUsage without extra billing. */
  const applySfxResultToMessage = (messageId: string, sfxJson: any) => {
    if (!soundEffectsEnabledRef.current) return;
    if (!sfxJson?.data?.url) return;
    const resolvedSfxUrl = String(sfxJson.data.url).startsWith("/api/")
      ? getApiUrl(sfxJson.data.url)
      : sfxJson.data.url;
    const sfxUsage = sfxJson.data.usage;
    const sfxTokenPatch =
      sfxUsage && Number(sfxUsage.totalTokens) > 0
        ? {
            promptTokens: Number(sfxUsage.promptTokens) || 0,
            completionTokens: Number(sfxUsage.completionTokens) || 0,
            totalTokens: Number(sfxUsage.totalTokens) || 0,
            estimated: true,
          }
        : null;
    setMessages((previous) =>
      previous.map((message) => {
        if (message.id !== messageId) return message;
        return {
          ...message,
          soundEffectsTrack: {
            url: resolvedSfxUrl,
            count: sfxJson.data.count ?? sfxJson.data.cues?.length ?? 0,
            cues: sfxJson.data.cues || [],
          },
          ...(sfxTokenPatch ? { tokenUsage: addTokenUsage(message.tokenUsage, sfxTokenPatch) } : {}),
        };
      })
    );
  };

  // Once a reel is generated, it stays locked in History & R2 without auto-regenerating on click.
  // Users can explicitly retake the full animation from the Preview Panel (handleRetrySpark(true))
  // or recreate an individual scene from the Storyboard.

  const refundInterruptedReelOnce = useCallback(
    async (msg: ChatMessageItem, reasonText = "Interrupted generation — refunded") => {
      const chargeKey = msg.creditChargeKey;
      const amt = Number(msg.shortsCharged) || 0;
      if (!chargeKey || amt <= 0 || hasRefundedChargeKey(chargeKey)) return false;
      const hasStoryboardSaved =
        (Array.isArray(msg.beats) && msg.beats.length > 0) || Boolean(msg.storyboard);
      if (hasStoryboardSaved || msg.sparkCode || msg.videoUrl || msg.audioStory) return false;
      markRefundedChargeKey(chargeKey);
      const refundAction =
        msg.pipeline === "pipeline-b" ? "zeroedits_story_render" : "zeroedits_script_gen";
      try {
        await (refund as any)(refundAction, amt);
        notifyCredits({
          type: "refunded",
          amount: amt,
          reason: reasonText,
        });
        return true;
      } catch {
        return false;
      }
    },
    [refund, notifyCredits]
  );

  // Auto-refund any reel that was interrupted before receiving a server jobId,
  // AND automatically resume polling for any hydrated Z Animator (`activeJob`) or Z Editor (`pipelineBRunId`) run!
  useEffect(() => {
    if (!effectiveUserId || !messages || messages.length === 0) return;

    for (const msg of messages) {
      if (!msg?.id || inFlightMsgIdsRef.current.has(msg.id)) continue;

      // 1. One-time safe refund if a reel landed in error state without storyboard/media after being charged
      if (
        msg.generationStatus === "error" &&
        msg.creditChargeKey &&
        Number(msg.shortsCharged) > 0 &&
        !hasRefundedChargeKey(msg.creditChargeKey) &&
        !msg.sparkCode &&
        !msg.videoUrl &&
        !msg.audioStory &&
        !(Array.isArray(msg.beats) && msg.beats.length > 0)
      ) {
        void refundInterruptedReelOnce(msg);
        continue;
      }

      const isActiveStatus =
        msg.generationStatus === "storyboarding" || msg.generationStatus === "rendering";
      if (!isActiveStatus) continue;

      // 2. Resume Z Animator async job (/api/edits/jobs/:jobId) across reloads or tab switches
      if (hasResumableActiveJob(msg) && msg.activeJob?.jobId) {
        const jobMeta = msg.activeJob;
        inFlightMsgIdsRef.current.add(msg.id);
        setSelectedMessageId(msg.id);
        setIsGenerating(true);
        setGeneratingStep("Resuming your animation in progress...");

        void (async () => {
          try {
            const pollUrl = jobMeta.pollBaseUrl || "/api/edits/jobs";
            const res: any = await fetchGenerationWithPolling(
              "/api/generate",
              {
                method: "POST",
                headers: effectiveUserId ? { "x-user-id": effectiveUserId } : {},
              },
              "Zee",
              pollUrl,
              ({ progressText, elapsedMs }) => {
                if (progressText) {
                  const mins =
                    elapsedMs && elapsedMs >= 60000
                      ? `${Math.floor(elapsedMs / 60000)}m ${Math.floor((elapsedMs % 60000) / 1000)}s`
                      : "";
                  setGeneratingStep(mins ? `${progressText} (${mins})` : progressText);
                }
              },
              { resumeJobId: jobMeta.jobId }
            );

            if (jobMeta.kind === "storyBeatReel") {
              const payload = res?.data;
              if (!res?.success || !payload) throw new Error(res?.error || "Image Story failed");
              updateMessage(msg.id, {
                typing: false,
                activeJob: undefined,
                generationStatus: "ready",
                generationError: undefined,
                format: "storyBeatReel",
                timing: payload.timing || msg.timing || "20s",
                text: `Your Image Story reel is ready (${payload.beats?.length || 0} illustrated beats with audio).`,
                beats: payload.beats || [],
                ...(payload.tokenUsage ? { tokenUsage: payload.tokenUsage } : {}),
                audioStory: payload.audioStory,
              });
              return;
            }

            if (jobMeta.kind === "imageStory" || jobMeta.kind === "imageStory2") {
              if (!res?.success) throw new Error(res?.error || "Storyteller failed");
              const isS2 = jobMeta.kind === "imageStory2";
              updateMessage(msg.id, {
                typing: false,
                activeJob: undefined,
                generationStatus: "ready",
                generationError: undefined,
                format: isS2 ? "imageStory2" : "imageStory",
                beats: res.beats || [],
                text: `✨ Illustrated ${res.scenes?.length || 4} scenes (${Math.round(res.duration || 15)}s) with AI voiceover.`,
                audioStory: {
                  runId: res.runId,
                  audioUrl: res.audioUrl,
                  finalVideoUrl: res.finalVideoUrl,
                  referenceImageUrl: res.referenceImageUrl,
                  characterAndWorldBible: res.characterAndWorldBible,
                  scenes: (res.scenes || []).map((sc: any) => ({
                    ...sc,
                    assetUrl: sc.imageUrl || sc.assetUrl || sc.imageDataUri,
                  })),
                  words: res.transcriptWords,
                  duration: res.duration,
                  aspectRatio: res.aspectRatio || msg.aspectRatio || "9:16",
                  title: res.title,
                  style: res.style || "cinematic",
                },
              });
              return;
            }

            if (jobMeta.kind === "code") {
              if (!res?.success || !res?.data?.code) {
                throw new Error(res?.error || "Animation synthesis did not return code.");
              }
              updateMessage(msg.id, {
                typing: false,
                activeJob: undefined,
                sparkCode: res.data.code,
                modelUsed: res.data.model,
                storyboard: res.data.storyboard || msg.storyboard,
                timeline: res.data.timeline || res.data.storyboard?.timeline,
                cueSheet: res.data.cueSheet || res.data.storyboard?.cueSheet,
                captionsSrt: res.data.captionsSrt || res.data.storyboard?.captionsSrt,
                generationStatus: "ready",
                generationError: undefined,
                text: `✨ Synthesized your continuous **${msg.format || "animated"}** video reel! Watch it in the preview or inspect each scene below.`,
              });
              return;
            }

            // kind === "chainedGenerate" or "generate"
            if (!res?.success || !res?.data) {
              throw new Error(res?.error || "Storyboard generation failed.");
            }
            const lockedFormat = (res.data.format || msg.format || "paperCard") as FormatType;
            const generatedBeats: Beat[] = res.data.beats || [];
            const totalReelDuration =
              Number(res.data.storyboard?.duration) ||
              Number(String(res.data.timing || msg.timing || "15s").replace(/\D/g, "")) ||
              15;
            const storyboardObj = {
              ...(res.data.storyboard || {}),
              duration: totalReelDuration,
              beats: generatedBeats,
              format: lockedFormat,
              theme: res.data.theme,
              characterBible: res.data.characterBible || res.data.storyboard?.characterBible || null,
            };

            if (res.animationResult?.success && res.animationResult?.data?.code) {
              updateMessage(msg.id, {
                typing: false,
                activeJob: undefined,
                beats: generatedBeats,
                storyboard: res.animationResult.data.storyboard || storyboardObj,
                sparkCode: res.animationResult.data.code,
                format: lockedFormat,
                theme: res.data.theme,
                generationStatus: "ready",
                generationError: undefined,
                text: `✨ Synthesized your continuous **${lockedFormat}** video reel! Watch it in the preview or inspect each scene below.`,
              });
              return;
            }

            // Storyboard finished while tab was away — chain seamlessly into /api/code!
            updateMessage(msg.id, {
              typing: false,
              generationStatus: "rendering",
              format: lockedFormat,
              theme: res.data.theme,
              beats: generatedBeats,
              storyboard: storyboardObj,
              text: `✨ Directed ${generatedBeats.length} **${lockedFormat}** scenes. Synthesizing your high-definition animation...`,
            });
            setGeneratingStep(`Coding 60fps ${lockedFormat} animations...`);

            const meta = jobMeta.codeRequestMeta || {};
            const codeJson: any = await fetchGenerationWithPolling(
              "/api/code",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  ...(effectiveUserId ? { "x-user-id": effectiveUserId } : {}),
                },
                body: JSON.stringify({
                  storyboard: storyboardObj,
                  beats: generatedBeats,
                  duration: totalReelDuration,
                  timing: `${Math.round(totalReelDuration)}s`,
                  format: lockedFormat,
                  customStyleMode: Boolean(meta.customStyleMode),
                  customStyle: meta.customStyle || storyboardObj.customStyle || undefined,
                  engine: msg.engine || meta.engine || "gemini",
                  theme: res.data.theme,
                  topic: meta.topic || msg.topic || "",
                  userScript: meta.userScript || undefined,
                  hasUploadedAudio: Boolean(meta.hasUploadedAudio),
                }),
              },
              "Zee",
              "/api/edits/jobs",
              ({ progressText }) => {
                if (progressText) setGeneratingStep(progressText);
              },
              {
                onJobCreated: (codeJobId) => {
                  updateMessage(msg.id, {
                    activeJob: {
                      jobId: codeJobId,
                      kind: "code",
                      pollBaseUrl: "/api/edits/jobs",
                      startedAt: Date.now(),
                    },
                  });
                },
              }
            );

            if (codeJson?.success && codeJson?.data?.code) {
              updateMessage(msg.id, {
                typing: false,
                activeJob: undefined,
                sparkCode: codeJson.data.code,
                format: lockedFormat,
                modelUsed: codeJson.data.model,
                storyboard: codeJson.data.storyboard || storyboardObj,
                timeline: codeJson.data.timeline || codeJson.data.storyboard?.timeline,
                cueSheet: codeJson.data.cueSheet || codeJson.data.storyboard?.cueSheet,
                captionsSrt: codeJson.data.captionsSrt || codeJson.data.storyboard?.captionsSrt,
                generationStatus: "ready",
                generationError: undefined,
                text: `✨ Synthesized your continuous **${lockedFormat}** video reel! Watch it in the preview or inspect each scene below.`,
              });
            } else {
              throw new Error(codeJson?.error || "Animation synthesis did not return code.");
            }
          } catch (resumeErr: any) {
            const latestMsg = messagesRef.current.find((x) => x.id === msg.id) || msg;
            const hasSavedBeats =
              (Array.isArray(latestMsg.beats) && latestMsg.beats.length > 0) ||
              Boolean(latestMsg.storyboard);
            const refunded = hasSavedBeats ? false : await refundInterruptedReelOnce(latestMsg);
            const errText = resumeErr?.message || "Generation could not finish.";
            updateMessage(msg.id, {
              typing: false,
              activeJob: undefined,
              generationStatus: "error",
              generationError: errText,
              text: hasSavedBeats
                ? "Your storyboard is saved. Press Retry to finish rendering the animation."
                : `⚠️ ${errText}${
                    refunded && latestMsg.shortsCharged
                      ? ` (${latestMsg.shortsCharged}⚡ Shorts refunded)`
                      : ""
                  }`,
            });
          } finally {
            inFlightMsgIdsRef.current.delete(msg.id);
            setIsGenerating(false);
            setGeneratingStep("");
          }
        })();
        continue;
      }

      // 3. Continuously poll active Z Editor Pipeline B runs (`pipelineBRunId`) across reloads / tab switches
      if (msg.pipelineBRunId && msg.generationStatus === "rendering") {
        inFlightMsgIdsRef.current.add(msg.id);
        setSelectedMessageId(msg.id);
        setIsGenerating(true);
        setGeneratingStep("Resuming your Auto-Edit video in progress...");

        void (async () => {
          const runId = msg.pipelineBRunId!;
          const started = Date.now();
          let notFoundCount = 0;
          try {
            while (Date.now() - started < 20 * 60 * 1000) {
              await new Promise((r) => setTimeout(r, 2500));
              const resp = await fetch(getApiUrl(`/api/pipeline-b/status/${encodeURIComponent(runId)}`), {
                headers: { "x-user-id": effectiveUserId },
                cache: "no-store",
              }).catch(() => null);
              if (!resp) continue;
              if (resp.status === 404) {
                notFoundCount += 1;
                if (notFoundCount >= 4) {
                  throw new Error("Auto-Edit job expired on server. Please retry.");
                }
                continue;
              }
              notFoundCount = 0;
              const data = await resp.json().catch(() => null);
              const st = data?.state || data?.result;
              const isDone =
                data?.status === "COMPLETED" ||
                st?.status === "completed" ||
                st?.currentStage === "PREVIEW_READY";
              if (st && isDone && (st.editPlan || st.manifest)) {
                const unwrappedSt =
                  st?.editPlan && typeof st.editPlan === "object" && st.editPlan.editPlan
                    ? { ...st, ...st.editPlan }
                    : st;
                const editPlan = unwrappedSt?.editPlan || unwrappedSt;
                if (editPlan?.samBox) delete editPlan.samBox.frameMasks;
                const beats = buildBeatsFromEditPlan(editPlan);
                const rId = st.runId || runId;
                const bust = Date.now();
                const resolvedCleanUrl =
                  data?.cleanVideoUrl ||
                  st?.cleanVideoUrl ||
                  editPlan?.cleanVideoUrl ||
                  `/api/pipeline-b/media/${rId}/clean?t=${bust}`;
                const resolvedSfx =
                  data?.soundEffectsUrl || st?.soundEffectsUrl || editPlan?.soundEffectsUrl;
                updateMessage(msg.id, {
                  ownerUserId: effectiveUserId,
                  typing: false,
                  generationStatus: "ready",
                  generationError: undefined,
                  pipeline: "pipeline-b",
                  pipelineBRunId: rId,
                  videoUrl: resolvedCleanUrl,
                  finalDownloadUrl:
                    data?.finalVideoUrl ||
                    st?.finalVideoUrl ||
                    `/api/pipeline-b/media/${rId}/final?t=${bust}`,
                  sparkCode:
                    data?.sparkCode ||
                    data?.motionCode ||
                    st?.sparkCode ||
                    st?.motionCode ||
                    editPlan?.sparkCode ||
                    editPlan?.motionCode ||
                    msg.sparkCode ||
                    "",
                  soundEffectsTrack:
                    data?.soundEffectsTrack ||
                    st?.soundEffectsTrack ||
                    editPlan?.soundEffectsTrack ||
                    msg.soundEffectsTrack ||
                    (resolvedSfx ? { url: resolvedSfx } : undefined),
                  editPlan,
                  beats: beats.length > 0 ? beats : msg.beats,
                  text: "✨ Zee is done! Your edited reel is ready in the preview area.",
                });
                return;
              }
              const isFailed =
                data?.status === "FAILED" ||
                data?.status === "ERROR" ||
                st?.status === "failed" ||
                st?.status === "error" ||
                st?.currentStage === "FAILED";
              if (isFailed) {
                throw new Error(st?.error || data?.error || "Auto-Edit failed on server.");
              }
              if (st?.currentStage) {
                setGeneratingStep(`Editing video (${String(st.currentStage).replace(/_/g, " ").toLowerCase()})...`);
              }
            }
          } catch (pbErr: any) {
            const latestMsg = messagesRef.current.find((x) => x.id === msg.id) || msg;
            const refunded = await refundInterruptedReelOnce(latestMsg, "Auto-Edit failed — refunded");
            updateMessage(msg.id, {
              typing: false,
              generationStatus: "error",
              generationError: pbErr?.message || "Auto-Edit failed",
              text: `❌ ${pbErr?.message || "Auto-Edit was interrupted."}${
                refunded && latestMsg.shortsCharged
                  ? ` (${latestMsg.shortsCharged}⚡ Shorts refunded)`
                  : ""
              }`,
            });
          } finally {
            inFlightMsgIdsRef.current.delete(msg.id);
            setIsGenerating(false);
            setGeneratingStep("");
          }
        })();
      }
    }
  }, [messages, effectiveUserId, refundInterruptedReelOnce]);

  const handlePreviewReady = () => {
    if (activeMessage?.generationStatus !== "rendering" || !activeMessage.sparkCode) return;
    updateMessage(activeMessage.id, {
      generationStatus: "ready",
      generationError: undefined,
      text: "Your video is ready. Watch it here, or explore Zee’s scene-by-scene direction below.",
    });
  };

  const handlePreviewError = (message: string) => {
    if (!activeMessage || activeMessage.generationError === message) return;
    // If the message already has valid sparkCode or videoUrl, do NOT corrupt its status to "error"
    if (activeMessage.sparkCode || activeMessage.videoUrl || activeMessage.finalDownloadUrl) {
      console.warn("[ZeroEdits preview runtime notice]:", message);
      return;
    }
    updateMessage(activeMessage.id, {
      generationStatus: "error",
      generationError: message,
      text: "Your storyboard is saved. Zee needs another try to finish the preview.",
    });
  };

  const currentBeats = useMemo(() => {
    return activeMessage?.beats || [];
  }, [activeMessage]);

  const currentTheme =
    activeMessage?.theme ||
    (activeMessage?.format && activeMessage.format !== "auto" && TEMPLATES[activeMessage.format]
      ? TEMPLATES[activeMessage.format]
      : format !== "auto"
      ? TEMPLATES[format]
      : TEMPLATES.paperCard);

  const hasBeats =
    currentBeats.length > 0 ||
    Boolean(activeMessage?.audioStory) ||
    Boolean(activeMessage?.proceduralStory) ||
    Boolean(activeMessage?.videoUrl) ||
    Boolean(activeMessage?.finalDownloadUrl) ||
    Boolean(activeMessage?.sparkCode);

  // Autoplay ticker synced to each beat's real duration — ONLY for static paperCard slides when no Spark animation or video is active
  useEffect(() => {
    if (
      activeMessage?.sparkCode ||
      currentSparkCode ||
      activeMessage?.videoUrl ||
      activeMessage?.finalDownloadUrl ||
      activeMessage?.proceduralStory
    ) {
      return;
    }
    if (!isPlaying || currentBeats.length === 0 || isGenerating) return;
    const currentDur = currentBeats[activeBeat]?.durNum || 2.5;
    const timer = setTimeout(() => {
      setActiveBeat((prev) => (prev + 1) % currentBeats.length);
    }, currentDur * 1000);
    return () => clearTimeout(timer);
  }, [
    isPlaying,
    currentBeats,
    activeBeat,
    isGenerating,
    activeMessage?.sparkCode,
    currentSparkCode,
    activeMessage?.videoUrl,
    activeMessage?.finalDownloadUrl,
    activeMessage?.proceduralStory,
  ]);

  // Modal continuous playback timer cycling all beats
  useEffect(() => {
    if (!isCodeModalOpen || !isModalPlaying || currentBeats.length === 0) return;
    const totalSec = Number(timing.replace("s", "")) || 15;
    const interval = setInterval(() => {
      setModalElapsed((prev) => {
        const next = +(prev + 0.1).toFixed(1);
        if (next >= totalSec) {
          setModalActiveBeatIndex(0);
          return 0;
        }
        const matchingIdx = currentBeats.findIndex((b) => {
          const bStart = typeof b.start === "number" ? b.start : 0;
          const bEnd = typeof b.end === "number" ? b.end : totalSec;
          return next >= bStart && next < bEnd;
        });
        if (matchingIdx !== -1) {
          setModalActiveBeatIndex(matchingIdx);
        }
        return next;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isCodeModalOpen, isModalPlaying, currentBeats, timing]);

  // Smooth scroll on brand new message
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      prevMessagesLengthRef.current = messages.length;
      return;
    }
    if (messages.length > prevMessagesLengthRef.current) {
      prevMessagesLengthRef.current = messages.length;
      if (skipNextMessageScrollRef.current) {
        skipNextMessageScrollRef.current = false;
        return;
      }
      latestMessageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [messages.length]);

  const handleRetrySpark = async (forceRegenerate = false) => {
    const targetMessage = activeMessage;
    const sb = targetMessage?.storyboard;
    if (
      !targetMessage ||
      isGenerating ||
      isGeneratingCode ||
      targetMessage.pipeline === "pipeline-b" ||
      targetMessage.videoUrl ||
      targetMessage.editPlan
    ) return;

    const isExplicitRetake = forceRegenerate === true;
    // If we already have a finalized video or valid sparkCode and this is NOT an explicit retake, NEVER re-call /api/code!
    if (!isExplicitRetake && (targetMessage.renderedVideoUrl || (targetMessage.sparkCode && targetMessage.sparkCode.length > 50))) {
      updateMessage(targetMessage.id, {
        generationStatus: "ready",
        generationError: undefined,
      });
      setReplayKey((k) => k + 1);
      return;
    }

    if (!sb) return handleOpenFullReel({ ...targetMessage, sparkCode: targetMessage.sparkCode || "" }, 0, { allowCodeGen: isExplicitRetake });
    const durationNum =
      sb.duration || Number((targetMessage.timing || timing).replace("s", "")) || 10;
    const retakeEngine = targetMessage.engine || engine;
    const shouldChargeRetake = isExplicitRetake && Boolean(targetMessage.sparkCode);
    const retakeShorts = shouldChargeRetake
      ? calcReelShorts(retakeEngine, durationNum, false)
      : 0;
    let chargedRetake = false;
    if (shouldChargeRetake && retakeShorts > 0) {
      if (canAfford && !(canAfford as any)("zeroedits_script_gen", retakeShorts)) {
        updateMessage(targetMessage.id, {
          generationError: `Not enough Shorts credits (${retakeShorts}⚡ required to retake).`,
        });
        return;
      }
      if (spend) {
        const spendRes = await (spend as any)("zeroedits_script_gen", retakeShorts);
        if (!spendRes?.success) {
          notifyCredits({
            type: "error",
            amount: retakeShorts,
            reason: "Retake animation",
            message: "Top up Shorts to continue",
          });
          updateMessage(targetMessage.id, {
            generationError: spendRes?.error || "Could not deduct Shorts credits for retake.",
          });
          return;
        }
        chargedRetake = true;
        notifyCredits({
          type: "spent",
          amount: retakeShorts,
          reason: "Retake animation",
        });
      }
    }

    setIsGeneratingCode(true);
    updateMessage(targetMessage.id, {
      generationStatus: "rendering",
      generationError: undefined,
    });
    try {
      const codeJson = await fetchGenerationWithPolling(
        "/api/code",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
          body: JSON.stringify({
            storyboard: sb,
            topic: targetMessage.topic || targetMessage.text,
            duration: durationNum,
            timing: targetMessage.timing,
            format: targetMessage.format,
            engine: retakeEngine,
          }),
        },
        "Zee"
      );
      if (codeJson.success && codeJson.data?.code) {
        updateMessage(targetMessage.id, {
          sparkCode: codeJson.data.code,
          renderedVideoUrl: undefined,
          generationStatus: "ready",
          generationError: undefined,
          tokenUsage: addTokenUsage(targetMessage.tokenUsage, codeJson.data.tokenUsage),
        });
        setCodeModalContent(codeJson.data.code);
        setReplayKey((k) => k + 1);
      } else {
        throw new Error(codeJson.error || "Zee animation creation failed");
      }
    } catch (err: any) {
      if (chargedRetake && refund) {
        try {
          await (refund as any)("zeroedits_script_gen", retakeShorts);
          notifyCredits({
            type: "refunded",
            amount: retakeShorts,
            reason: "Retake failed — refunded",
          });
        } catch {}
      }
      const msg = err.message || "Network error connecting to Zee";
      updateMessage(targetMessage.id, {
        generationStatus: targetMessage.sparkCode ? "ready" : "error",
        generationError: msg,
      });
    } finally {
      setIsGeneratingCode(false);
    }
  };

  const handleEditVideoFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("video/") && !/\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(file.name))
      return;
    phoneSourceRef.current = null;
    editVideoFileRef.current = file;
    setEditVideoName(file.name.length > 28 ? `${file.name.slice(0, 25)}...` : file.name);
    setEditVideoDuration(null);
    try {
      const url = URL.createObjectURL(file);
      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.onloadedmetadata = () => {
        if (Number.isFinite(probe.duration)) setEditVideoDuration(probe.duration);
        URL.revokeObjectURL(url);
      };
      probe.onerror = () => URL.revokeObjectURL(url);
      probe.src = url;
    } catch {}
  };

  const handleAudioVoiceoverFile = (file: File | undefined) => {
    if (!file) return;
    const isAudio =
      file.type.startsWith("audio/") ||
      /\.(mp3|wav|m4a|aac|ogg|webm|flac)$/i.test(file.name);
    const isVideo =
      file.type.startsWith("video/") ||
      /\.(mp4|mov|m4v|mkv|avi)$/i.test(file.name);
    if (!isAudio && !isVideo) return;

    const MAX_UPLOAD_BYTES = 40 * 1024 * 1024; // 40 MB Z Animator upload limit
    if (file.size > MAX_UPLOAD_BYTES) {
      setAudioVoiceoverName(`${file.name.slice(0, 20)}... (Max 40 MB)`);
      setAudioVoiceoverDuration(null);
      setAudioVoiceoverOverLimit(true);
      audioVoiceoverFileRef.current = null;
      return;
    }

    audioVoiceoverFileRef.current = file;
    setAudioVoiceoverName(file.name.length > 28 ? `${file.name.slice(0, 25)}...` : file.name);
    setAudioVoiceoverDuration(null);
    setAudioVoiceoverOverLimit(false);
    try {
      const url = URL.createObjectURL(file);
      setAudioVoiceoverUrl(url);
      const probe = isVideo ? document.createElement("video") : new Audio();
      probe.preload = "metadata";
      probe.onloadedmetadata = () => {
        if (Number.isFinite(probe.duration)) {
          setAudioVoiceoverDuration(probe.duration);
          const isOverDuration = probe.duration > MAX_AUDIO_STORY_DURATION_SEC + 0.5;
          setAudioVoiceoverOverLimit(isOverDuration);
        }
      };
      probe.src = url;
    } catch {}
  };

  const handleClearAudioVoiceover = () => {
    if (audioPreviewAudioRef.current) {
      audioPreviewAudioRef.current.pause();
    }
    audioVoiceoverFileRef.current = null;
    setAudioVoiceoverName(null);
    setAudioVoiceoverDuration(null);
    setAudioVoiceoverOverLimit(false);
    setAudioVoiceoverUrl(null);
    setAudioVoiceoverPlaying(false);
  };

  const toggleAudioVoiceoverPreview = () => {
    const audio = audioPreviewAudioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(console.warn);
      setAudioVoiceoverPlaying(true);
    } else {
      audio.pause();
      setAudioVoiceoverPlaying(false);
    }
  };

  const handleReferenceImageFile = (file: File | undefined) => {
    if (!file) return;
    const isImg = file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(file.name);
    const isVid = file.type.startsWith("video/") || /\.(mp4|mov|webm|m4v|mkv)$/i.test(file.name);
    if (!isImg && !isVid) return;
    const maxBytes = isVid ? 80 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      notifyCredits({
        type: "error",
        amount: 0,
        reason: isVid ? "Reference video too large" : "Reference image too large",
        message: isVid ? "Max 80 MB allowed for reference videos" : "Max 10 MB allowed for reference images",
      });
      return;
    }
    referenceImageFileRef.current = file;
    setReferenceImageName(file.name.length > 24 ? `${file.name.slice(0, 21)}...` : file.name);
    try {
      const url = URL.createObjectURL(file);
      setReferenceImageUrl(url);
    } catch {}
  };

  const handleClearReferenceImage = () => {
    if (referenceImageUrl) {
      try {
        URL.revokeObjectURL(referenceImageUrl);
      } catch {}
    }
    referenceImageFileRef.current = null;
    setReferenceImageName(null);
    setReferenceImageUrl(null);
  };

  const handleApproveCuts = async (message: ChatMessageItem) => {
    if (!message.pipelineBRunId || isGenerating || isGeneratingCode) return;
    const runId = message.pipelineBRunId;
    setIsGenerating(true);
    setGeneratingStep("Applying your cuts");

    updateMessage(message.id, {
      generationStatus: "rendering",
    });

    let pollTimer: NodeJS.Timeout | null = null;
    let pollInFlight = false;
    pollTimer = setInterval(async () => {
      if (pollInFlight) return;
      pollInFlight = true;
      try {
        const statusRes = await fetch(`/api/pipeline-b/status/${runId}`);
        if (statusRes.ok) {
          const statusData = await statusRes.json();
          const curStage = statusData?.state?.currentStage;
          if (curStage === "CLEAN_VIDEO_CREATED") {
            setGeneratingStep("Finishing your video");
          } else if (curStage === "VISUAL_PLAN_CREATED") {
            setGeneratingStep("Planning your scenes");
          } else if (curStage === "MOTION_GENERATED") {
            setGeneratingStep("Adding motion to your video");
          } else if (curStage === "PREVIEW_READY") {
            setGeneratingStep("Your video is ready!");
          }
        }
      } catch {
        // Ignore transient polling failures
      } finally {
        pollInFlight = false;
      }
    }, 800);

    try {
      const data = await fetchGenerationWithPolling(
        "/api/pipeline-b/resume",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
          body: JSON.stringify({ runId }),
        },
        "Zee Editor",
        "/api/pipeline-b/jobs"
      );
      if (pollTimer) clearInterval(pollTimer);

      const state = data.state || {};
      const bust = Date.now();
      const cleanVideoUrl = data.cleanVideoUrl || state.cleanVideoUrl || state.editPlan?.cleanVideoUrl || `/api/pipeline-b/media/${runId}/clean?t=${bust}`;
      const finalVideoUrl = data.finalVideoUrl || state.finalVideoUrl || `/api/pipeline-b/media/${runId}/final?t=${bust}`;
      const resolvedSfx = data.soundEffectsUrl || state.soundEffectsUrl || state.editPlan?.soundEffectsUrl;
      const beats = buildBeatsFromEditPlan(state.editPlan || state);

      const resolvedSparkCode =
        data.sparkCode ||
        data.motionCode ||
        state.sparkCode ||
        state.motionCode ||
        state.editPlan?.sparkCode ||
        state.editPlan?.motionCode ||
        message.sparkCode ||
        "";

      updateMessage(message.id, {
        generationStatus: "ready",
        generationError: undefined,
        pipeline: "pipeline-b",
        pipelineBRunId: runId,
        videoUrl: cleanVideoUrl,
        finalDownloadUrl: finalVideoUrl,
        sparkCode: resolvedSparkCode,
        soundEffectsTrack: data.soundEffectsTrack || state.soundEffectsTrack || state.editPlan?.soundEffectsTrack || message.soundEffectsTrack || (resolvedSfx ? { url: resolvedSfx } : undefined),
        beats: beats.length > 0 ? beats : message.beats,
        editPlan: state.editPlan,
        text: `✨ Zee finished your reel! Trimmed ${
          state?.editPlan?.cutSilenceDuration || 0
        }s. Clean video composited with 60fps kinetic graphics.`,
      });
    } catch (err: any) {
      if (pollTimer) clearInterval(pollTimer);
      updateMessage(message.id, {
        generationStatus: "error",
        generationError: err.message,
        text: `❌ Error cutting video: ${err.message}`,
      });
    } finally {
      if (pollTimer) clearInterval(pollTimer);
      setIsGenerating(false);
      setGeneratingStep("");
    }
  };

  const handleRecreateSingleScene = async (
    targetMessage: ChatMessageItem,
    sceneIndex: number,
    instruction: string,
    customStart?: number,
    customEnd?: number,
    visualStyle = "auto"
  ) => {
    if (!targetMessage) return;
    setSelectedMessageId(targetMessage.id);
    setActiveBeat(sceneIndex);
    setIsGenerating(true);
    setGeneratingStep(`Recreating Scene ${sceneIndex + 1} for you...`);

    try {
      const segFallback = targetMessage.editPlan?.visualSegments?.[sceneIndex];
      const edlFallback = targetMessage.editPlan?.edlSegments?.[sceneIndex];
      const currentBeat =
        targetMessage.beats?.[sceneIndex] ||
        (segFallback
          ? {
              id: sceneIndex + 1,
              label: segFallback.headlineText || `Scene ${sceneIndex + 1}`,
              start: segFallback.start,
              end: segFallback.end,
              headline: segFallback.headlineText,
              script: segFallback.spokenReference,
              motion: segFallback.motionIntent,
            }
          : edlFallback
          ? {
              id: sceneIndex + 1,
              label: `Scene ${sceneIndex + 1}`,
              start: edlFallback.editStart,
              end: edlFallback.editEnd,
            }
          : undefined);
      const data = await fetchGenerationWithPolling(
        "/api/recreate-scene",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
          body: JSON.stringify({
            mode: targetMessage.audioStory
              ? "imageStory"
              : targetMessage.pipeline === "pipeline-b" || targetMessage.editPlan
              ? "pipeline-b"
              : "pipeline-a",
            runId:
              targetMessage.audioStory?.runId ||
              targetMessage.pipelineBRunId ||
              targetMessage.editPlan?.runId,
            sceneIndex,
            userInstruction: instruction,
            visualStyle,
            customStart: customStart ?? currentBeat?.start,
            customEnd: customEnd ?? currentBeat?.end,
            currentBeat,
            storyboard: targetMessage.storyboard,
            beats: targetMessage.beats || [],
            editPlan: targetMessage.editPlan,
            audioStory: targetMessage.audioStory,
            currentSparkCode: targetMessage.sparkCode || currentSparkCode || "",
            format: targetMessage.format || format,
            timing: targetMessage.timing || timing,
            theme: targetMessage.theme || currentTheme,
            topic: targetMessage.topic || targetMessage.text || input || "",
            soundEffectsEnabled: Boolean(soundEffectsEnabled),
          }),
        },
        `Scene ${sceneIndex + 1} Edit`,
        "/api/edits/jobs",
        ({ progressText }) => {
          if (progressText) setGeneratingStep(progressText);
        }
      );
      if (!data?.success) {
        throw new Error(data?.error || `Failed to recreate Scene ${sceneIndex + 1}`);
      }

      const nextBeats = (targetMessage.beats || []).map((b, i) =>
        i === sceneIndex ? { ...b, ...data.updatedBeat } : b
      );

      if (data.mode === "imageStory" && targetMessage.audioStory) {
        const nextScenes = (targetMessage.audioStory.scenes || []).map((sc: any, i: number) =>
          i === sceneIndex ? data.updatedScene : sc
        );
        updateMessage(targetMessage.id, {
          beats: nextBeats,
          audioStory: {
            ...targetMessage.audioStory,
            scenes: nextScenes,
          },
          text: `✨ Recreated Scene ${sceneIndex + 1} (${data.updatedScene.start}s–${data.updatedScene.end}s) with Zee! All other scenes were preserved untouched.`,
        });
      } else if (data.mode === "pipeline-b") {
        const mergedUpdatedSeg = {
          ...(data.updatedVisualSegment || {}),
          ...(data.updatedMotionCode ? { sparkCode: data.updatedMotionCode } : {}),
        };
        const prevSegs = Array.isArray(targetMessage.editPlan?.visualSegments)
          ? [...targetMessage.editPlan.visualSegments]
          : [];
        const matchIdx =
          typeof data.matchedSegIdx === "number" && data.matchedSegIdx >= 0 && data.matchedSegIdx < prevSegs.length
            ? data.matchedSegIdx
            : prevSegs.findIndex(
                (seg: any) =>
                  typeof seg?.start === "number" &&
                  typeof mergedUpdatedSeg?.start === "number" &&
                  Math.abs(seg.start - mergedUpdatedSeg.start) < 0.35
              );
        if (matchIdx >= 0) {
          prevSegs[matchIdx] = mergedUpdatedSeg;
        } else if (sceneIndex < prevSegs.length) {
          prevSegs[sceneIndex] = mergedUpdatedSeg;
        } else {
          prevSegs.push(mergedUpdatedSeg);
        }
        prevSegs.sort((a: any, b: any) => Number(a?.start || 0) - Number(b?.start || 0));

        updateMessage(targetMessage.id, {
          beats: nextBeats,
          sparkCode: targetMessage.sparkCode,
          editPlan: targetMessage.editPlan
            ? {
                ...targetMessage.editPlan,
                visualSegments: prevSegs,
              }
            : data.updatedEditPlan || targetMessage.editPlan,
          text: `✨ Recreated Scene ${sceneIndex + 1} animation (${mergedUpdatedSeg.start}s–${mergedUpdatedSeg.end}s) cleanly in the preview!`,
        });
        if (data.updatedMotionCode) {
          setCodeModalContent(data.updatedMotionCode);
          setRegeneratedSceneCode(data.updatedMotionCode);
          setRegeneratedSceneDuration(
            Math.max(0.5, Number(mergedUpdatedSeg.end || 3) - Number(mergedUpdatedSeg.start || 0))
          );
          setRegeneratedSceneStart(Math.max(0, Number(mergedUpdatedSeg.start || 0)));
          setRegeneratedSceneCameraPacing(
            Array.isArray(mergedUpdatedSeg.cameraPacing)
              ? mergedUpdatedSeg.cameraPacing
              : []
          );
          setIsFullReelMode(false);
          setCodeModalBeat(nextBeats[sceneIndex]);
        }
        return data;
      } else {
        const nextStoryboard = targetMessage.storyboard
          ? {
              ...targetMessage.storyboard,
              beats: (targetMessage.storyboard.beats || []).map((sb: any, i: number) =>
                i === sceneIndex ? data.updatedStoryboardBeat : sb
              ),
            }
          : targetMessage.storyboard;

        const baseCode = targetMessage.sparkCode || currentSparkCode || "";
        const finalBeats =
          Array.isArray(data.nextBeats) && data.nextBeats.length === nextBeats.length
            ? data.nextBeats
            : nextBeats;

        const updatedCode =
          data.updatedSparkCode || spliceSparkCodeBeats(baseCode, finalBeats);

        const updatedMsg: ChatMessageItem = {
          ...targetMessage,
          beats: finalBeats,
          storyboard: nextStoryboard,
          sparkCode: updatedCode,
          renderedVideoUrl: undefined,
          generationStatus: "ready",
          generationError: undefined,
          text: `✨ Recreated Scene ${sceneIndex + 1} (${data.updatedBeat.start}s–${data.updatedBeat.end}s)! The Hook and all other scenes were preserved untouched.`,
        };
        updateMessage(targetMessage.id, updatedMsg);

        if (updatedCode) {
          setCodeModalContent(updatedCode);
        }
        setActiveBeat(sceneIndex);
        setModalActiveBeatIndex(sceneIndex);
        const targetStart =
          typeof data.updatedBeat?.start === "number" ? data.updatedBeat.start : 0;
        setModalElapsed(targetStart);
        setReplayKey((k) => k + 1);

        if (soundEffectsEnabled && finalBeats.length > 0) {
          const totalDur = Math.max(
            ...finalBeats.map((b: any) => (typeof b.end === "number" ? b.end : 0)),
            5
          );
          void fetch(getApiUrl("/api/create-sound-effects"), {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
            body: JSON.stringify({
              duration: totalDur,
              beats: finalBeats,
              format: targetMessage.format || format,
              topic: targetMessage.topic || targetMessage.text || "",
              voiceEnabled: Boolean(targetMessage.voiceEnabled || targetMessage.voiceTracks?.length),
              force: true,
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((sfxJson) => applySfxResultToMessage(targetMessage.id, sfxJson))
            .catch(() => {});
        }
        return data;
      }
    } catch (err: any) {
      console.error("Failed to recreate single scene:", err);
      return { error: err?.message || "Failed to recreate this scene." };
    } finally {
      setIsGenerating(false);
      setGeneratingStep("");
    }
  };

  const handleSend = async (
    overridePrompt?: string | any,
    overrideFormat?: FormatType,
    autoEditOverrides?: {
      cuttingPace?: "fast" | "normal" | "slow";
      autoEditTemplate?: import("../types").AutoEditTemplateId;
    }
  ) => {
    // Shorts depend on engine + actual video/uploaded-audio length + voice + optional style ref (see PRICING.md)
    const hasUploadedAudio = Boolean(audioVoiceoverFileRef.current);
    const stagedRefFile = referenceImageFileRef.current;
    const styleReferenceKind: "image" | "video" | false = stagedRefFile
      ? stagedRefFile.type.startsWith("video/") || /\.(mp4|mov|webm|m4v|mkv)$/i.test(stagedRefFile.name)
        ? "video"
        : "image"
      : false;
    const reelSeconds =
      hasUploadedAudio && audioVoiceoverDuration && audioVoiceoverDuration > 0
        ? Math.max(5, Math.min(MAX_AUDIO_STORY_DURATION_SEC, Math.ceil(audioVoiceoverDuration)))
        : Number(String(timing).replace("s", "")) || 15;
    const reelShorts = calcReelShorts(
      engine,
      reelSeconds,
      Boolean(voiceEnabled),
      hasUploadedAudio,
      styleReferenceKind
    );
    const isSceneRecreateCmd =
      typeof (typeof overridePrompt === "string" ? overridePrompt : input) === "string" &&
      /^\s*Recreate\s+(?:scene|beat)\s+\d+/i.test(typeof overridePrompt === "string" ? overridePrompt : input);
    if (studioMode === "create") {
      if (!isSceneRecreateCmd && canAfford && !(canAfford as any)("zeroedits_script_gen", reelShorts)) {
        notifyCredits({
          type: "error",
          amount: reelShorts,
          reason: "Insufficient Shorts balance",
          message: "Please top up Shorts",
        });
        return;
      }
      if (isGenerating || isGeneratingCode) return;
      const audioFile = audioVoiceoverFileRef.current;
      const refImgFile = referenceImageFileRef.current;
      const activeFormat: FormatType =
        typeof overrideFormat === "string" && overrideFormat ? overrideFormat : format;
      const rawPromptInput =
        typeof overridePrompt === "string" ? overridePrompt : input;
      const userNote = rawPromptInput.trim();

      // Scene recreation intent: route directly to handleRecreateSingleScene so we ONLY recreate that beat
      const recreateMatch = userNote.match(/^Recreate\s+(?:scene|beat)\s+(\d+)\s*(?::\s*(.*))?$/i);
      if (recreateMatch && activeMessage) {
        const sceneNum = parseInt(recreateMatch[1], 10);
        const sceneIdx = Math.max(0, sceneNum - 1);
        const instruction = recreateMatch[2]?.trim() || "Make it punchier with high-contrast motion";
        setInput("");
        return handleRecreateSingleScene(activeMessage, sceneIdx, instruction);
      }

      const explicitScript = editScript.trim();
      const hasEmbeddedDialogue =
        /(?:^|\n)\s*[A-Z][a-zA-Z0-9 _-]{1,22}\s*:\s*\S+/.test(userNote) ||
        /\b(dialogue|dialog|voiceover|narrat|says?|speaks?)\b/i.test(userNote) ||
        /["“][^"”]{8,}["”]/.test(userNote);
      const customScript =
        explicitScript ||
        (userNote.length > 160 || userNote.split("\n").filter(Boolean).length >= 2 || hasEmbeddedDialogue
          ? userNote
          : "");

      if (!audioFile && !userNote && !customScript && !refImgFile) return;

      if (
        audioFile &&
        (audioVoiceoverOverLimit ||
          (audioVoiceoverDuration !== null &&
            audioVoiceoverDuration > MAX_AUDIO_STORY_DURATION_SEC + 0.5))
      ) {
        setAudioVoiceoverOverLimit(true);
        return;
      }

      // Immediately stage the new user & assistant messages and switch selectedMessageId
      // so the UI NEVER stays stuck showing an old reel while AI Decides or credits run.
      const nowTs = Date.now();
      const userMsgId = `user-${nowTs}-${Math.random().toString(36).slice(2, 6)}`;
      const botMsgId = `bot-${nowTs + 1}-${Math.random().toString(36).slice(2, 6)}`;
      const trimmedPrompt = userNote || customScript || "Visual Story";

      const selectedEngineObj =
        ENGINE_OPTIONS.find((e) => e.id === engine) || ENGINE_OPTIONS[0];
      const engineBadgeText = `${selectedEngineObj.label} ${selectedEngineObj.subLabel}`;

      const initialUserMsg: ChatMessageItem = {
        id: userMsgId,
        ownerUserId: effectiveUserId || undefined,
        role: "user",
        engine,
        text: `${activeFormat === "auto" ? "✨ AI Decides" : `🎨 ${activeFormat}`} (${engineBadgeText})${
          audioFile ? ` • Voiceover: ${audioFile.name}` : ""
        }${refImgFile ? ` • Ref Image: ${refImgFile.name}` : ""}: ${trimmedPrompt}`,
      };

      const initialBotMsg: ChatMessageItem = {
        id: botMsgId,
        ownerUserId: effectiveUserId || undefined,
        role: "assistant",
        text:
          activeFormat === "auto"
            ? `✨ AI Decides (${engineBadgeText}) is analyzing your prompt & reference to select the optimal template...`
            : `Directing your **${activeFormat}** reel with **${engineBadgeText}**...`,
        typing: true,
        generationStatus: "storyboarding",
        topic: trimmedPrompt,
        format: activeFormat,
        engine,
        timing,
        voice,
        voiceEnabled,
        aspectRatio,
        shortsCharged: reelShorts,
      };

      inFlightMsgIdsRef.current.add(botMsgId);
      setMessages((prev) => [...prev, initialUserMsg, initialBotMsg]);
      setSelectedMessageId(botMsgId);
      setActiveBeat(0);
      setInput("");
      setIsGenerating(true);
      setGeneratingStep(
        activeFormat === "auto"
          ? refImgFile
            ? "AI Decides: Analyzing your reference photo & prompt..."
            : "AI Decides: Choosing the best visual template..."
          : `Directing ${activeFormat} storyboard...`
      );

      // Check sign-in before credit checks so guests are routed to Sign In / Sign Up first
      if (!ensureSignedInOrRedirect({ returnTab: "edits" })) {
        inFlightMsgIdsRef.current.delete(botMsgId);
        setIsGenerating(false);
        return;
      }

      // Check affordability & deduct Shorts credits before running the AI pipeline
      if (!(canAfford as (action: string, customCost?: number | null) => boolean)("zeroedits_script_gen", reelShorts)) {
        inFlightMsgIdsRef.current.delete(botMsgId);
        notifyCredits({
          type: "error",
          amount: reelShorts,
          reason: "Insufficient Shorts balance",
          message: "Top up Shorts to generate",
        });
        updateMessage(botMsgId, {
          typing: false,
          generationStatus: "error",
          text: `⚠️ Insufficient Shorts credits (${reelShorts}⚡ required). Please top up Shorts to generate this reel.`,
        });
        setSelectedMessageId(botMsgId);
        setIsGenerating(false);
        return;
      }

      const generationChargeKey = `zgen-${botMsgId}`;
      const spendResult = await (spend as any)("zeroedits_script_gen", reelShorts, generationChargeKey);
      if (!spendResult?.success) {
        inFlightMsgIdsRef.current.delete(botMsgId);
        notifyCredits({
          type: "error",
          amount: reelShorts,
          reason: "Could not deduct Shorts",
          message: "Sign in or top up balance",
        });
        updateMessage(botMsgId, {
          typing: false,
          generationStatus: "error",
          text: "⚠️ Could not deduct Shorts credits. Please sign in or top up your balance.",
        });
        setSelectedMessageId(botMsgId);
        setIsGenerating(false);
        return;
      }
      updateMessage(botMsgId, { creditChargeKey: generationChargeKey });
      notifyCredits({
        type: "spent",
        amount: reelShorts,
        reason: `${reelSeconds}s reel generation`,
      });

      // Convert optional reference IMAGE to Data URI (videos are sent directly to CapsuleMotion Style Cloner)
      const isRefVideoFile = Boolean(
        refImgFile &&
          (refImgFile.type.startsWith("video/") || /\.(mp4|mov|webm|m4v|mkv)$/i.test(refImgFile.name))
      );
      let refImageDataUri: string | null = null;
      if (refImgFile && !isRefVideoFile) {
        try {
          refImageDataUri = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("Failed to read reference image"));
            reader.readAsDataURL(refImgFile);
          });
        } catch {
          refImageDataUri = null;
        }
      }

      // 1. If audio is uploaded, ALWAYS transcribe & probe its exact duration FIRST!
      //    - Gives AI Decides the full spoken story transcript alongside any short style/character prompt.
      //    - Enforces the Duration Priority Law: when audio is uploaded, ignore chat-bar timing completely
      //      and drive reel duration + multi-beat pacing strictly from the uploaded audio!
      const isNoTemplateSelected = activeFormat === "auto";
      let effectiveFormat: FormatType = activeFormat;
      let aiDecisionNote = "";
      let aiVisualDirection = "";
      let aiReferenceAnalysis = "";
      let aiCustomStyle: any = null;
      let aiIsCustomStyle = false;
      let clonedReferenceFrames: string[] = [];
      let decidedProceduralStyle = "auto";
      let decidedImageStoryStyle = "auto";

      let preUploadedTranscript = customScript;
      let preUploadedAudioSegments: Array<{ start: number; end: number; text: string }> = [];
      let preUploadedAudioWords: Array<{ word: string; start: number; end: number }> = [];
      let preResolvedTrackUrl = audioVoiceoverUrl || "";
      let preProbedAudioDur = audioVoiceoverDuration && audioVoiceoverDuration > 0 ? audioVoiceoverDuration : 0;

      if (audioFile) {
        setGeneratingStep("Listening to & transcribing your uploaded audio...");
        try {
          const tForm = new FormData();
          tForm.append("audio", audioFile);
          const tJson: any = await fetchGenerationWithPolling(
            "/api/transcribe-audio",
            {
              method: "POST",
              headers: userId ? { "x-user-id": userId } : {},
              body: tForm,
            },
            "Audio Transcription",
            "/api/edits/jobs",
            ({ progressText }) => {
              if (progressText) setGeneratingStep(progressText);
            }
          );
          if (tJson?.transcript) {
            preUploadedTranscript = tJson.englishSummary
              ? `${tJson.transcript}\n\n[Meaning: ${tJson.englishSummary}]`
              : tJson.transcript;
          }
          if (Array.isArray(tJson?.segments) && tJson.segments.length > 0) {
            preUploadedAudioSegments = tJson.segments;
          }
          if (Array.isArray(tJson?.words) && tJson.words.length > 0) {
            preUploadedAudioWords = tJson.words;
          }
          if (tJson?.audioUrl) {
            preResolvedTrackUrl = tJson.audioUrl;
          } else if (tJson?.extractedAudioDataUrl) {
            preResolvedTrackUrl = tJson.extractedAudioDataUrl;
          }
          if (typeof tJson?.duration === "number" && tJson.duration > 0) {
            preProbedAudioDur = tJson.duration;
          }
        } catch (transcribeErr: any) {
          const errMsg = String(transcribeErr?.message || "");
          // Never silently swallow explicit limit/validation errors (e.g. >60s or >40MB)
          if (/supports up to|max limit|exceeds the/i.test(errMsg) || (!userNote && !customScript)) {
            await (refund as any)("zeroedits_script_gen", reelShorts);
            notifyCredits({
              type: "refunded",
              amount: reelShorts,
              reason: "Audio check failed — refunded",
            });
            updateMessage(botMsgId, {
              typing: false,
              generationStatus: "error",
              generationError: errMsg || "Could not process uploaded audio",
              text: `⚠️ ${errMsg || "Could not transcribe uploaded audio. Please retry or add a short prompt."}`,
            });
            setIsGenerating(false);
            setGeneratingStep("");
            return;
          }
          console.warn("[Z Animator] Audio transcription warning (continuing with audio duration + prompt):", errMsg);
        }
      }

      if (isNoTemplateSelected && refImgFile) {
        try {
          setGeneratingStep(
            isRefVideoFile
              ? "CapsuleMotion: Cloning style & pacing from your reference video..."
              : "Extracting visual style blueprint from your reference image..."
          );
          const cloneForm = new FormData();
          cloneForm.append("media", refImgFile);
          cloneForm.append("prompt", [userNote, preUploadedTranscript].filter(Boolean).join("\n"));
          const cloneRes = await fetch(getApiUrl("/api/capsule-motion/clone-style"), {
            method: "POST",
            headers: userId ? { "x-user-id": userId } : {},
            body: cloneForm,
          });
          const cloneData = await cloneRes.json().catch(() => null);
          if (cloneRes.ok && cloneData?.success && cloneData?.customStyle) {
            aiCustomStyle = cloneData.customStyle;
            aiIsCustomStyle = true;
            if (Array.isArray(cloneData.keyframeDataUris) && cloneData.keyframeDataUris.length > 0) {
              clonedReferenceFrames = cloneData.keyframeDataUris.slice(0, 4);
            }
            aiReferenceAnalysis = String(cloneData.referenceAnalysis || cloneData.customStyle.artDirection || "");
            aiVisualDirection = [
              cloneData.customStyle.artDirection,
              cloneData.customStyle.motionPhysics,
              Array.isArray(cloneData.customStyle.shotGrammar) && cloneData.customStyle.shotGrammar.length
                ? `Cloned Shot Sequence: ${cloneData.customStyle.shotGrammar.join(" -> ")}`
                : "",
            ]
              .filter(Boolean)
              .join(" ");
            aiDecisionNote = `Cloned ${isRefVideoFile ? `video style (${cloneData.keyframesAnalyzed || 6} CapsuleMotion keyframes)` : "image style"}: ${cloneData.customStyle.name}`;
            effectiveFormat =
              cloneData.customStyle.renderEngine === "threejs"
                ? "motion3d"
                : cloneData.customStyle.decorativePolicy === "none"
                ? "newsroom"
                : "paperCard";
          }
        } catch (cloneErr) {
          console.warn("[CapsuleMotion Style Cloner] fallback to AI Decides:", cloneErr);
        }
      }

      if (isNoTemplateSelected && !aiCustomStyle) {
        try {
          setGeneratingStep("AI Decides: Matching your context & audio to the best style...");
          const decideRes = await fetch("/api/ai-decide", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
            body: JSON.stringify({
              prompt: userNote,
              userScript: preUploadedTranscript,
              referenceImage: refImageDataUri,
              hasAudioVoiceover: Boolean(audioFile),
              internetSearch: Boolean(isInternetEnabled),
            }),
          });
          const decideData = await decideRes.json().catch(() => null);
          if (decideRes.ok && decideData?.chosenFormat) {
            effectiveFormat = decideData.chosenFormat as FormatType;
            aiDecisionNote = decideData.reason || "";
            if (decideData.visualDirection) aiVisualDirection = String(decideData.visualDirection);
            if (decideData.referenceAnalysis) aiReferenceAnalysis = String(decideData.referenceAnalysis);
            if (decideData.isCustomStyle) aiIsCustomStyle = true;
            if (decideData.customStyle && typeof decideData.customStyle === "object") {
              aiCustomStyle = decideData.customStyle;
              aiIsCustomStyle = true;
            }
            if (decideData.proceduralStyle) decidedProceduralStyle = decideData.proceduralStyle;
            if (decideData.imageStoryStyle) decidedImageStoryStyle = decideData.imageStoryStyle;
          }
        } catch (decideErr) {
          console.warn("[AI Decides] fallback to client format:", decideErr);
        }
      }

      // 2a. Route: Image Story (fast beat-synced Nano Banana Lite illustrated story reel)
      if (effectiveFormat === "storyBeatReel") {
        const clientRunId = `sbr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        updateMessage(userMsgId, {
          text: audioFile
            ? `Image Story • Audio uploaded (${Math.round(audioVoiceoverDuration || 0)}s)${userNote ? ` • ${userNote}` : ""}`
            : `Image Story: ${trimmedPrompt}`,
        });
        updateMessage(botMsgId, {
          text: "Creating your fast-beat illustrated Image Story...",
          typing: true,
          generationStatus: "storyboarding",
          topic: trimmedPrompt,
          format: "storyBeatReel",
          aspectRatio: "9:16",
        });
        setGeneratingStep("Directing story beats & illustrating frames...");

        try {
          const formData = new FormData();
          if (audioFile) {
            formData.append("audio", audioFile);
            const effDur = preProbedAudioDur || audioVoiceoverDuration;
            if (effDur && effDur > 0) {
              formData.append("audioDuration", String(effDur));
            }
            if (preUploadedTranscript) {
              formData.append("preTranscribedText", preUploadedTranscript);
            }
            if (preUploadedAudioWords.length > 0) {
              formData.append("preTranscribedWords", JSON.stringify(preUploadedAudioWords));
            }
          }
          formData.append("prompt", userNote);
          formData.append("userScript", preUploadedTranscript || customScript);
          formData.append("timing", audioFile && preProbedAudioDur > 0 ? `${Math.round(preProbedAudioDur)}s` : timing);
          formData.append("voice", voice);
          formData.append("engine", engine);
          formData.append("soundEffectsEnabled", String(Boolean(soundEffectsEnabled)));
          formData.append("runId", clientRunId);
          if (refImgFile) formData.append("referenceImage", refImgFile);

          const res = await fetchGenerationWithPolling(
            "/api/story-beat-reel",
            {
              method: "POST",
              body: formData,
            },
            "Image Story",
            "/api/edits/jobs",
            ({ progressText, elapsedMs }) => {
              if (progressText) {
                const mins = elapsedMs && elapsedMs >= 60000
                  ? `${Math.floor(elapsedMs / 60000)}m ${Math.floor((elapsedMs % 60000) / 1000)}s`
                  : "";
                setGeneratingStep(mins ? `${progressText} (${mins})` : progressText);
              }
            },
            {
              onJobCreated: (jid) => {
                updateMessage(botMsgId, {
                  activeJob: {
                    jobId: jid,
                    kind: "storyBeatReel",
                    pollBaseUrl: "/api/edits/jobs",
                    startedAt: Date.now(),
                  },
                });
              },
            }
          );
          if (!res?.success || !res?.data) {
            throw new Error(res?.error || "Failed to generate Image Story reel");
          }
          const payload = res.data;
          updateMessage(botMsgId, {
            typing: false,
            activeJob: undefined,
            generationStatus: "ready",
            generationError: undefined,
            format: "storyBeatReel",
            aspectRatio: "9:16",
            timing: payload.timing || "20s",
            text: `Your Image Story reel is ready (${payload.beats?.length || 0} illustrated beats with audio).`,
            beats: payload.beats || [],
            ...(payload.tokenUsage ? { tokenUsage: payload.tokenUsage } : {}),
            ...(payload.shortsCharged !== undefined ? { shortsCharged: payload.shortsCharged } : {}),
            audioStory: payload.audioStory,
          });
          setIsMobilePreviewOpen(true);
        } catch (err: any) {
          markRefundedChargeKey(generationChargeKey);
          await (refund as any)("zeroedits_script_gen", reelShorts);
          notifyCredits({
            type: "refunded",
            amount: reelShorts,
            reason: "Generation failed — refunded",
          });
          updateMessage(botMsgId, {
            typing: false,
            activeJob: undefined,
            generationStatus: "error",
            generationError: err?.message || "Failed to generate Image Story reel",
            text: `Image Story error: ${err?.message || "Generation failed"}`,
          });
        } finally {
          inFlightMsgIdsRef.current.delete(botMsgId);
          setIsGenerating(false);
          setGeneratingStep("");
        }
        return;
      }

      // 2. Route: Image Storyteller / Image Storyteller 2 (explicitly chosen OR selected by AI Decides)
      if (effectiveFormat === "imageStory" || effectiveFormat === "imageStory2") {
        const isStory2 = effectiveFormat === "imageStory2";
        const storyLabel = isStory2 ? "Image Storyteller 2" : "Image Storyteller";
        const modePrefix =
          format === "auto" ? `✨ AI Decides → 🖼️ ${storyLabel}` : `🖼️ ${storyLabel}`;

        updateMessage(userMsgId, {
          text: audioFile
            ? `${modePrefix} • Voiceover: ${audioFile.name} (${Math.round(
                audioVoiceoverDuration || 0
              )}s)${refImgFile ? ` • Ref Image: ${refImgFile.name}` : ""}${
                userNote ? ` • Prompt: ${userNote}` : ""
              }`
            : `${modePrefix} (${timing})${
                refImgFile ? ` • Ref Image: ${refImgFile.name}` : ""
              }: ${trimmedPrompt}`,
        });

        const clientRunId = `story-${new Date()
          .toISOString()
          .replace(/[:.]/g, "-")}-${Math.random().toString(36).slice(2, 7)}`;

        updateMessage(botMsgId, {
          text: `✨ ${
            aiDecisionNote ? `${aiDecisionNote} — ` : ""
          }Directing and illustrating your story scenes...`,
          typing: true,
          generationStatus: "storyboarding",
          topic: trimmedPrompt,
          format: isStory2 ? "imageStory2" : "imageStory",
          aspectRatio,
        });

        setGeneratingStep(
          audioFile
            ? "Listening to your voiceover..."
            : isStory2
              ? "Directing 5 cinematic story frames..."
              : "Generating scene artwork..."
        );

        try {
          const formData = new FormData();
          if (audioFile) {
            formData.append("audio", audioFile);
            const effDur = preProbedAudioDur || audioVoiceoverDuration;
            if (effDur && effDur > 0) {
              formData.append("audioDuration", String(effDur));
            }
            if (preUploadedTranscript) {
              formData.append("preTranscribedText", preUploadedTranscript);
            }
            if (preUploadedAudioSegments.length > 0) {
              formData.append("preTranscribedSegments", JSON.stringify(preUploadedAudioSegments));
            }
          }
          formData.append("style", decidedImageStoryStyle);
          formData.append("prompt", userNote);
          formData.append("userScript", preUploadedTranscript || customScript);
          formData.append("timing", audioFile && preProbedAudioDur > 0 ? `${Math.round(preProbedAudioDur)}s` : timing);
          formData.append("voice", voice);
          formData.append("aspectRatio", aspectRatio);
          formData.append("engine", engine);
          formData.append("soundEffectsEnabled", String(Boolean(soundEffectsEnabled)));
          formData.append("runId", clientRunId);
          if (isInternetEnabled) formData.append("internetSearch", "true");
          if (isStory2) formData.append("pipeline", "imageStory2");
          if (refImgFile) {
            formData.append("referenceImage", refImgFile);
          }

          // Storyteller 1 & 2 run through async job polling (?async=1) so long
          // uploaded-audio stories (2–5+ min for transcription, image generation &
          // FFmpeg rendering) never hit Cloudflare's 100s HTTP 524 origin timeout.
          const data = await fetchGenerationWithPolling(
            "/api/audio-story",
            {
              method: "POST",
              headers: userId ? { "x-user-id": userId } : {},
              body: formData,
            },
            storyLabel,
            "/api/edits/jobs",
            ({ progressText }) => {
              if (progressText) setGeneratingStep(progressText);
            },
            {
              onJobCreated: (jid) => {
                updateMessage(botMsgId, {
                  activeJob: {
                    jobId: jid,
                    kind: isStory2 ? "imageStory2" : "imageStory",
                    pollBaseUrl: "/api/edits/jobs",
                    startedAt: Date.now(),
                  },
                });
              },
            }
          );
          if (!data?.success) {
            throw new Error(data?.error || "Failed to direct image storytelling animation");
          }

          const beats: Beat[] = (data.beats || []).map((b: any) => ({
            id: b.id,
            label: b.label,
            start: b.start,
            end: b.end,
            durNum: b.durNum,
            duration: b.duration,
            script: b.script,
            words: Array.isArray(b.words) ? b.words : undefined,
            headline: b.headline,
            visualDesc: b.visualDesc,
            motion: b.motion,
            camera: b.camera,
            tone: data.style || "cinematic",
            sound: b.sound,
            sfxCues: b.sfxCues,
          }));

          updateMessage(botMsgId, {
            typing: false,
            activeJob: undefined,
            generationStatus: "ready",
            generationError: undefined,
            format: isStory2 ? "imageStory2" : "imageStory",
            aspectRatio: data.aspectRatio || aspectRatio,
            text: `✨ ${
              format === "auto" ? `AI Decides → ${storyLabel}: ` : ""
            }Illustrated ${data.scenes?.length || 4} character-consistent ${
              data.aspectRatio || aspectRatio
            } scenes (${Math.round(
              data.duration || 15
            )}s) with ${
              isStory2
                ? "story-driven timing, per-scene cinematic camera & parallax"
                : "2.5D Ken Burns camera"
            } and AI voiceover.`,
            beats,
            ...(data.tokenUsage ? { tokenUsage: data.tokenUsage } : {}),
            ...(data.shortsCharged !== undefined ? { shortsCharged: data.shortsCharged } : {}),
            modelUsed: data.imageModel || "gemini-4-argon",
            audioStory: {
              runId: data.runId,
              audioUrl: data.audioUrl,
              finalVideoUrl: data.finalVideoUrl,
              referenceImageUrl: data.referenceImageUrl,
              characterAndWorldBible: data.characterAndWorldBible,
              scenes: (data.scenes || []).map((sc: any) => ({
                ...sc,
                assetUrl: sc.imageUrl || sc.assetUrl || sc.imageDataUri,
              })),
              words: data.transcriptWords,
              duration: data.duration,
              aspectRatio: data.aspectRatio || aspectRatio,
              title: data.title,
              style: data.style || "cinematic",
            },
          });

          if (soundEffectsEnabled) {
            void fetch(getApiUrl("/api/create-sound-effects"), {
              method: "POST",
              headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
              body: JSON.stringify({
                duration: data.duration || Number(timing.replace("s", "")) || 15,
                beats,
                format: isStory2 ? "imageStory2" : "imageStory",
                topic: trimmedPrompt,
                voiceEnabled: Boolean(voiceEnabled),
              }),
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((sfxJson) => applySfxResultToMessage(botMsgId, sfxJson))
              .catch(() => {});
          }
        } catch (err: any) {
          markRefundedChargeKey(generationChargeKey);
          await (refund as any)("zeroedits_script_gen", reelShorts);
          notifyCredits({
            type: "refunded",
            amount: reelShorts,
            reason: "Generation failed — refunded",
          });
          updateMessage(botMsgId, {
            typing: false,
            activeJob: undefined,
            generationStatus: "error",
            generationError: err.message,
            text: `❌ ${storyLabel} error: ${err.message}`,
          });
        } finally {
          inFlightMsgIdsRef.current.delete(botMsgId);
          setIsGenerating(false);
          setGeneratingStep("");
        }
        return;
      }

      // 3. Route: Template-Driven Wonder + Spark 1.3 / Gemini 4 Argon Code Pipeline
      //    (procedural, clay3d, anime, paperCut, paperCard, blackNeon, minimal, glass, cutout)
      const trimmed = trimmedPrompt;
      setGeneratingStep(`Directing ${effectiveFormat} storyboard...`);

      updateMessage(userMsgId, {
        text:
          activeFormat === "auto"
            ? `✨ AI Decides → ${effectiveFormat}${
                refImgFile ? ` • Ref Image: ${refImgFile.name}` : ""
              }: ${trimmed}`
            : `${trimmed}${refImgFile ? ` (Ref Image: ${refImgFile.name})` : ""}`,
      });

      updateMessage(botMsgId, {
        text: aiDecisionNote
          ? `✨ AI Decides chose **${effectiveFormat}**: ${aiDecisionNote}`
          : `Directing your **${effectiveFormat}** reel...`,
        typing: true,
        generationStatus: "storyboarding",
        topic: trimmed,
        format: effectiveFormat,
        timing,
        voice,
        voiceEnabled,
      });

      const typingMessage = { id: botMsgId };

      let stepTimer1: ReturnType<typeof setTimeout> | null = null;
      let stepTimer2: ReturnType<typeof setTimeout> | null = null;

      try {
        // Reuse the already-completed audio transcription & exact duration probe from Step 1
        const uploadedTranscript = preUploadedTranscript;
        const uploadedAudioSegments = preUploadedAudioSegments;
        const uploadedAudioWords = preUploadedAudioWords;
        let uploadedVoiceTracks: VoiceTrack[] | undefined = undefined;
        let resolvedAudioDur = preProbedAudioDur || audioVoiceoverDuration || 0;

        if (audioFile) {
          if (!uploadedTranscript && !userNote && !customScript) {
            throw new Error(
              "Could not detect clear speech in the uploaded audio. Add a short visual prompt or script so Z Animator knows what to recreate."
            );
          }
          resolvedAudioDur = Math.min(
            MAX_AUDIO_STORY_DURATION_SEC,
            resolvedAudioDur > 0 ? resolvedAudioDur : 15
          );
          const resolvedTrackUrl = preResolvedTrackUrl || audioVoiceoverUrl || "";
          if (resolvedTrackUrl) {
            uploadedVoiceTracks = [
              {
                id: `upload-${Date.now()}`,
                url: resolvedTrackUrl,
                file: audioFile.name || "uploaded-voiceover.mp3",
                start: 0,
                end: resolvedAudioDur,
                duration: resolvedAudioDur,
                hasAudio: true,
              },
            ];
          }
        }

        // Preserve BOTH the user's style/character prompt AND the spoken audio story context!
        const storySummaryFromTranscript = uploadedTranscript
          ? uploadedTranscript.split(/[\n.!?]/).map((s) => s.trim()).find(Boolean)?.slice(0, 140) || ""
          : "";
        const effectiveTopic =
          userNote && storySummaryFromTranscript && userNote.length < 90
            ? `${userNote} — Story context: ${storySummaryFromTranscript}`
            : userNote || storySummaryFromTranscript || trimmed;

        // STRICT DURATION PRIORITY LAW:
        // - Audio uploaded -> ignore chat-bar `timing` completely; use `resolvedAudioDur`!
        // - No audio uploaded -> strictly honor chat-bar `timing`!
        const requestedChatTimingSec = Number(String(timing).replace(/\D/g, "")) || 15;
        const effectiveTiming =
          audioFile && resolvedAudioDur > 0
            ? `${Math.max(4, Math.min(MAX_AUDIO_STORY_DURATION_SEC, Math.round(resolvedAudioDur)))}s`
            : timing;

        setGeneratingStep(`Directing ${effectiveFormat} storyboard (${effectiveTiming})...`);
        stepTimer1 = setTimeout(() => {
          setGeneratingStep("Writing the scenes & visual elements...");
        }, 2500);
        stepTimer2 = setTimeout(() => {
          setGeneratingStep("Directing camera & motion choreography...");
        }, 5000);

        const isChainedSilent = !soundEffectsEnabled && !voiceEnabled && !audioFile;
        const json = await fetchGenerationWithPolling(
          "/api/generate",
          {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
            body: JSON.stringify({
              prompt: effectiveTopic,
              userScript: uploadedTranscript,
              hasUploadedAudio: Boolean(audioFile),
              audioDuration: audioFile && resolvedAudioDur > 0 ? +resolvedAudioDur.toFixed(2) : undefined,
              audioSegments: uploadedAudioSegments.length > 0 ? uploadedAudioSegments : undefined,
              audioWords: uploadedAudioWords.length > 0 ? uploadedAudioWords : undefined,
              format: effectiveFormat,
              customStyleMode: Boolean(isNoTemplateSelected && aiIsCustomStyle),
              customStyle: aiCustomStyle || undefined,
              engine,
              reasoningEffort: thinkingEffort,
              timing: effectiveTiming,
              voice,
              voiceEnabled: Boolean(voiceEnabled || audioFile),
              voiceoverEnabled: Boolean(voiceEnabled || audioFile),
              soundEffectsEnabled: Boolean(soundEffectsEnabled),
              chainSilentAnimation: isChainedSilent,
              referenceImage: refImageDataUri,
              referenceFrames: clonedReferenceFrames.length > 0 ? clonedReferenceFrames : undefined,
              aiVisualDirection: aiVisualDirection || undefined,
              aiReferenceAnalysis: aiReferenceAnalysis || undefined,
              aspectRatio,
              internetSearch: Boolean(isInternetEnabled),
            }),
          },
          "Zee",
          "/api/edits/jobs",
          ({ progressText }) => {
            if (progressText) {
              if (stepTimer1) { clearTimeout(stepTimer1); stepTimer1 = null; }
              if (stepTimer2) { clearTimeout(stepTimer2); stepTimer2 = null; }
              setGeneratingStep(progressText);
            }
          },
          {
            onJobCreated: (jid) => {
              updateMessage(typingMessage.id, {
                activeJob: {
                  jobId: jid,
                  kind: isChainedSilent ? "chainedGenerate" : "generate",
                  pollBaseUrl: "/api/edits/jobs",
                  startedAt: Date.now(),
                  codeRequestMeta: {
                    customStyleMode: Boolean(isNoTemplateSelected && aiIsCustomStyle),
                    customStyle: aiCustomStyle || undefined,
                    engine,
                    topic: effectiveTopic,
                    userScript: uploadedTranscript || undefined,
                    hasUploadedAudio: Boolean(audioFile),
                  },
                },
              });
            },
          }
        );
        if (stepTimer1) { clearTimeout(stepTimer1); stepTimer1 = null; }
        if (stepTimer2) { clearTimeout(stepTimer2); stepTimer2 = null; }

        if (json.success && json.data) {
          const lockedFormat = (json.data.format || effectiveFormat) as FormatType;
          let generatedBeats: Beat[] = (json.data.beats || []).map((b: any) => ({
            ...b,
            id: b.id,
            label: b.label,
            start: b.start,
            end: b.end,
            durNum: b.durNum,
            duration: b.duration,
            script: b.script,
            words: Array.isArray(b.words) ? b.words : undefined,
            headline: b.headline,
            visualDesc: b.visualDesc,
            motion: b.motion,
            camera: b.camera,
            tone: b.tone || "tension",
            sound: b.sound,
            sfxCues: b.sfxCues,
            motionBeats: Array.isArray(b.motionBeats) ? b.motionBeats : Array.isArray(b.motion_beats) ? b.motion_beats : undefined,
            heroKey: b.heroKey,
            world: b.world,
            props: b.props,
            elements: b.elements,
            animationCues: b.animationCues,
            action: b.action,
          }));

          let activeVoiceTracks: VoiceTrack[] | undefined =
            uploadedVoiceTracks || json.data.voiceTracks;
          let totalReelDuration =
            audioFile && resolvedAudioDur > 0
              ? +resolvedAudioDur.toFixed(2)
              : Number(json.data.storyboard?.duration) ||
                Number((json.data.timing || effectiveTiming).replace("s", "")) ||
                requestedChatTimingSec;

          const groundingSources = (json.data.grounding?.groundingChunks || [])
            .map((chunk: any) => chunk?.web)
            .filter((web: any) => typeof web?.uri === "string" && /^https?:\/\//i.test(web.uri))
            .filter((web: any, index: number, all: any[]) => all.findIndex((item) => item.uri === web.uri) === index)
            .slice(0, 8);
          const groundingNote = groundingSources.length
            ? `\n\nResearch sources: ${groundingSources.map((web: any) => `${web.title || web.uri} (${web.uri})`).join("; ")}`
            : "";

          // Immediately display Aragon's storyboard output before TTS, SFX, and Hydrogen run
          updateMessage(typingMessage.id, {
            typing: false,
            generationStatus: "rendering",
            topic: trimmed,
            format: lockedFormat,
            theme: json.data.theme,
            timing: `${Math.round(totalReelDuration)}s` as TimingType,
            voice: json.data.voice || voice,
            voiceEnabled: Boolean(voiceEnabled || activeVoiceTracks?.length),
            voiceTracks: activeVoiceTracks,
            beats: generatedBeats,
            tokenUsage: json.data.tokenUsage || undefined,
            storyboard: {
              ...(json.data.storyboard || {}),
              duration: totalReelDuration,
              beats: generatedBeats,
              theme: json.data.theme,
              characterBible: json.data.characterBible || json.data.storyboard?.characterBible || null,
              grounding: json.data.grounding || null,
              urlContext: json.data.urlContext || null,
            },
            text: `✨ Directed ${generatedBeats.length} **${lockedFormat}** scenes. Synthesizing ${
              voiceEnabled && soundEffectsEnabled
                ? "voiceover, sound & animation"
                : voiceEnabled
                ? "voiceover & animation"
                : soundEffectsEnabled
                ? "sound & animation"
                : "your animation"
            }...${groundingNote}`,
          });

          // Synthesize per-beat TTS voiceover if voiceEnabled and no uploaded audio
          if (voiceEnabled && !uploadedVoiceTracks && generatedBeats.length > 0) {
            try {
              setGeneratingStep("Synthesizing natural voiceover audio...");
              const voRes = await fetch("/api/voiceover", {
                method: "POST",
                headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
                body: JSON.stringify({
                  beats: generatedBeats,
                  voice,
                }),
              });
              const voJson = await voRes.json().catch(() => null);
              if (voRes.ok && voJson?.success && Array.isArray(voJson.data?.tracks)) {
                const tracks: VoiceTrack[] = voJson.data.tracks;
                activeVoiceTracks = tracks;
                const hasRealVo = tracks.some((t: any) => t.hasAudio && t.duration > 0);
                if (hasRealVo) {
                  let cursor = 0;
                  generatedBeats = generatedBeats.map((b, idx) => {
                    const tr = tracks[idx];
                    const fallbackDur = typeof b.durNum === "number" ? b.durNum : 3.5;
                    const dur = Math.max(
                      2.0,
                      tr && Number(tr.duration) > 0
                        ? +(Number(tr.duration) + 0.25).toFixed(2)
                        : fallbackDur
                    );
                    const start = +cursor.toFixed(2);
                    const end = +(start + dur).toFixed(2);
                    cursor = end;
                    const scaleRatio = b.durNum ? dur / b.durNum : 1;
                    const scaledMotionBeats = Array.isArray(b.motionBeats)
                      ? b.motionBeats.map((mb) => ({
                          ...mb,
                          startSec: +(Math.min(dur - 0.2, (mb.startSec || 0) * scaleRatio)).toFixed(2),
                        }))
                      : b.motionBeats;
                    return {
                      ...b,
                      start,
                      end,
                      durNum: dur,
                      duration: `${dur}s`,
                      motionBeats: scaledMotionBeats,
                    };
                  });
                  // Honor the chat-bar timing floor when no audio was uploaded: if TTS finishes shorter
                  // than the requested timing, pad beat windows proportionally so a 15s request stays 15s!
                  if (!audioFile && cursor > 0 && cursor < requestedChatTimingSec) {
                    const padRatio = requestedChatTimingSec / cursor;
                    let padCursor = 0;
                    generatedBeats = generatedBeats.map((b, idx) => {
                      const start = +padCursor.toFixed(2);
                      const dur =
                        idx === generatedBeats.length - 1
                          ? +(requestedChatTimingSec - start).toFixed(2)
                          : +((b.durNum || 3) * padRatio).toFixed(2);
                      const end = +(start + dur).toFixed(2);
                      padCursor = end;
                      return {
                        ...b,
                        start,
                        end,
                        durNum: dur,
                        duration: `${dur}s`,
                      };
                    });
                    // Align per-beat TTS track start offsets to the padded beat starts so voice matches each scene cut
                    activeVoiceTracks = tracks.map((tr, idx) => {
                      const b = generatedBeats[idx];
                      const st: number = typeof b?.start === "number" ? b.start : Number(tr.start || 0);
                      const d: number = Number(tr.duration) || (typeof b?.durNum === "number" ? b.durNum : 0);
                      return {
                        ...tr,
                        start: st,
                        end: +(st + d).toFixed(2),
                      };
                    });
                    totalReelDuration = requestedChatTimingSec;
                  } else {
                    totalReelDuration = +cursor.toFixed(2);
                  }
                }
              }
            } catch (voErr) {
              console.warn("Voiceover synthesis warning:", voErr);
            }
          }

          // Launch optional SFX synthesis in parallel with /api/code so it never blocks animation codegen
          const sfxUrl: string | undefined = soundEffectsEnabled ? json.data.soundEffectsTrack?.url : undefined;
          const sfxTrack: ChatMessageItem["soundEffectsTrack"] = soundEffectsEnabled ? json.data.soundEffectsTrack : undefined;
          if (soundEffectsEnabled) {
            void fetch(getApiUrl("/api/create-sound-effects"), {
              method: "POST",
              headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
              body: JSON.stringify({
                duration: totalReelDuration,
                beats: generatedBeats,
                format: lockedFormat,
                topic: trimmed,
                voiceEnabled: Boolean(voiceEnabled || activeVoiceTracks?.length),
              }),
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((sfxJson) => applySfxResultToMessage(typingMessage.id, sfxJson))
              .catch(() => {});
          }

          updateMessage(typingMessage.id, {
            typing: false,
            generationStatus: "rendering",
            topic: trimmed,
            format: lockedFormat,
            theme: json.data.theme,
            timing: `${Math.round(totalReelDuration)}s` as TimingType,
            voice: json.data.voice || voice,
            voiceEnabled: Boolean(voiceEnabled || activeVoiceTracks?.length),
            voiceTracks: activeVoiceTracks,
            ...(sfxTrack || sfxUrl ? { soundEffectsTrack: sfxTrack || { url: sfxUrl! } } : {}),
            beats: generatedBeats,
            tokenUsage: json.data.tokenUsage || undefined,
            storyboard: {
              ...(json.data.storyboard || {}),
              duration: totalReelDuration,
              beats: generatedBeats,
              theme: json.data.theme,
              characterBible: json.data.characterBible || json.data.storyboard?.characterBible || null,
              grounding: json.data.grounding || null,
              urlContext: json.data.urlContext || null,
            },
            text: `✨ Directed ${generatedBeats.length} **${lockedFormat}** scenes. Synthesizing your high-definition animation...${groundingNote}`,
          });

          setGeneratingStep(`Coding 60fps ${lockedFormat} animations...`);

          try {
            const codeJson = json.animationResult ?? await fetchGenerationWithPolling(
              "/api/code",
              {
                method: "POST",
                headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
                body: JSON.stringify({
                  storyboard: {
                    ...(json.data.storyboard || {}),
                    duration: totalReelDuration,
                    beats: generatedBeats,
                    format: lockedFormat,
                    theme: json.data.theme,
                    characterBible: json.data.characterBible || json.data.storyboard?.characterBible || null,
                  },
                  beats: generatedBeats,
                  duration: totalReelDuration,
                  timing: `${Math.round(totalReelDuration)}s`,
                  format: lockedFormat,
                  customStyleMode: Boolean(isNoTemplateSelected && aiIsCustomStyle),
                  customStyle: aiCustomStyle || json.data.storyboard?.customStyle || undefined,
                  engine,
                  reasoningEffort: thinkingEffort,
                  theme: json.data.theme,
                  topic: effectiveTopic,
                  userScript: uploadedTranscript || undefined,
                  hasUploadedAudio: Boolean(audioFile),
                  audioWords: uploadedAudioWords.length > 0 ? uploadedAudioWords : undefined,
                  referenceImage: refImageDataUri || undefined,
                  referenceFrames: clonedReferenceFrames.length > 0 ? clonedReferenceFrames : undefined,
                }),
              },
              "Zee",
              "/api/edits/jobs",
              ({ progressText, elapsedMs }) => {
                if (progressText) {
                  const mins = elapsedMs && elapsedMs >= 60000 ? `${Math.floor(elapsedMs / 60000)}m ${Math.floor((elapsedMs % 60000) / 1000)}s` : "";
                  setGeneratingStep(mins ? `${progressText} (${mins})` : progressText);
                }
              },
              {
                onJobCreated: (jid) => {
                  updateMessage(typingMessage.id, {
                    activeJob: {
                      jobId: jid,
                      kind: "code",
                      pollBaseUrl: "/api/edits/jobs",
                      startedAt: Date.now(),
                    },
                  });
                },
              }
            );
            if (codeJson.success && codeJson.data?.code) {
              const mergedUsage = addTokenUsage(json.data.tokenUsage, codeJson.data.tokenUsage);
              // Reconcile upfront Shorts estimate (`reelShorts`) against exact tokens billed across Stage 1 + Stage 2
              let settledShorts = reelShorts;
              if (mergedUsage && (mergedUsage.promptTokens > 0 || mergedUsage.completionTokens > 0)) {
                const rawActualShorts = calcActualReelShortsFromTokens({
                  stage1Usage: json.data.tokenUsage || null,
                  stage1Model: String(json.data.modelUsed || engine || ""),
                  stage2Usage: codeJson.data.tokenUsage || null,
                  stage2Model: String(codeJson.data.model || codeJson.data.modelUsed || engine || ""),
                  engine,
                  seconds: totalReelDuration,
                  voiceEnabled: Boolean(voiceEnabled),
                  hasUploadedAudio: Boolean(audioFile),
                  voiceTracks: activeVoiceTracks,
                  styleReferenceKind,
                });
                // Fair settlement ceiling: never surprise-bill >1.6x upfront estimate due to internal AI retry loops
                const maxFairShorts = Math.max(reelShorts + 8, Math.ceil(reelShorts * 1.6));
                const actualShorts = Math.min(rawActualShorts, maxFairShorts);
                const delta = Math.round((actualShorts - reelShorts) * 10) / 10;
                if (delta > 0) {
                  const extraRes = await (spend as any)(
                    "zeroedits_token_settle",
                    delta,
                    `${generationChargeKey}-tokens`
                  ).catch(() => null);
                  if (extraRes?.success) {
                    settledShorts = actualShorts;
                    notifyCredits({
                      type: "spent",
                      amount: delta,
                      reason: `Token settlement (${codeJson.data.model || engine})`,
                    });
                  }
                } else if (delta < 0) {
                  const refundAmt = Math.abs(delta);
                  await (refund as any)("zeroedits_token_settle", refundAmt).catch(() => null);
                  settledShorts = actualShorts;
                  notifyCredits({
                    type: "refunded",
                    amount: refundAmt,
                    reason: `Saved via ${codeJson.data.model || engine} token efficiency`,
                  });
                }
              }

              updateMessage(typingMessage.id, {
                activeJob: undefined,
                sparkCode: codeJson.data.code,
                format: lockedFormat,
                engine,
                modelUsed: codeJson.data.model,
                shortsCharged: settledShorts,
                // Pipeline A A10 delivery bundle: the server-normalized
                // storyboard (ONE timeline + cue sheet + captions SRT).
                storyboard: codeJson.data.storyboard || undefined,
                timeline: codeJson.data.timeline || codeJson.data.storyboard?.timeline,
                cueSheet: codeJson.data.cueSheet || codeJson.data.storyboard?.cueSheet,
                captionsSrt: codeJson.data.captionsSrt || codeJson.data.storyboard?.captionsSrt,
                tokenUsage: mergedUsage,
                theme: json.data.theme,
                generationStatus: "ready",
                generationError: undefined,
                qualityNote: codeJson.data.qualityNote || undefined,
                text: `✨ ${
                  format === "auto" ? `AI Decides → **${lockedFormat}**: ` : ""
                }Synthesized your continuous **${lockedFormat}** video reel! Watch it in the preview or inspect each scene below.${codeJson.data.qualityNote ? `\n\n⚠️ ${codeJson.data.qualityNote}` : ""}`,
              });
              setCodeModalContent(codeJson.data.code);
              setIsMobilePreviewOpen(true);
            } else {
              throw new Error(codeJson.error || "Animation synthesis did not return code.");
            }
          } catch (codeErr: any) {
            console.warn("Animation code synthesis error:", codeErr);
            updateMessage(typingMessage.id, {
              activeJob: undefined,
              generationStatus: "error",
              text: "Your storyboard is saved. Zee needs another try to finish the preview.",
              generationError:
                codeErr.message ||
                "Animation engine could not be reached. Your storyboard is saved below; retry the video.",
            });
          }
        } else {
          throw new Error(json.error || "Failed to generate beats");
        }
      } catch (err: any) {
        markRefundedChargeKey(generationChargeKey);
        await (refund as any)("zeroedits_script_gen", reelShorts);
        notifyCredits({
          type: "refunded",
          amount: reelShorts,
          reason: "Generation failed — refunded",
        });
        const message =
          err.message || "Zee could not create the storyboard. Shorts credits refunded.";
        updateMessage(typingMessage.id, {
          typing: false,
          activeJob: undefined,
          text: message,
          generationStatus: "error",
          generationError: message,
        });
        setInput(trimmed);
      } finally {
        inFlightMsgIdsRef.current.delete(typingMessage.id);
        if (stepTimer1) clearTimeout(stepTimer1);
        if (stepTimer2) clearTimeout(stepTimer2);
        setIsGenerating(false);
        setGeneratingStep("");
        setIsPlaying(true);
      }
      return;
    }

    if (studioMode === "autoEdit") {
      if (isGenerating || isGeneratingCode || autoEditInFlight.current) return;
      const videoFile = editVideoFileRef.current;
      const phoneSource = videoFile ? null : phoneSourceRef.current;
      if (!videoFile && !phoneSource) {
        editFileInputRef.current?.click();
        return;
      }

      if (editVideoDuration && editVideoDuration > 180.5) {
        notifyCredits({
          type: "error",
          amount: 0,
          reason: "Video exceeds 3-minute limit",
          message: `Uploaded video is ${Math.round(editVideoDuration)}s — max raw input is 3 minutes (180s).`,
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `bot-${Date.now()}`,
            role: "assistant",
            text: `⚠️ Uploaded video is ${Math.round(editVideoDuration)}s long. Pipeline B raw input is currently limited to **3 minutes (180s)** — please trim it to 3 minutes or less and try again.`,
            generationStatus: "error",
          },
        ]);
        return;
      }

      if (!ensureSignedInOrRedirect({ returnTab: "edits" })) {
        return;
      }

      const selectedAutoEditEngine =
        ENGINE_OPTIONS.find((e) => e.id === engine) || ENGINE_OPTIONS[0];
      const autoEditEngineBadge = `${selectedAutoEditEngine.label} (${selectedAutoEditEngine.subLabel})`;
      const autoEditShortsCost = calcAutoEditUpfrontShorts(
        engine,
        editVideoDuration || 30
      );
      if (!(canAfford as (action: string, customCost?: number | null) => boolean)("zeroedits_story_render", autoEditShortsCost)) {
        notifyCredits({
          type: "error",
          amount: autoEditShortsCost,
          reason: "Insufficient Shorts for Auto-Edit",
          message: "Please top up Shorts",
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `bot-${Date.now()}`,
            role: "assistant",
            text: `⚠️ Insufficient Shorts credits (${autoEditShortsCost}⚡ required for Auto-Edit). Please top up Shorts to continue.`,
            generationStatus: "error",
          },
        ]);
        return;
      }

      const userMsgId = Date.now().toString();
      const botMsgId = (Date.now() + 1).toString();
      const autoEditChargeKey = `zedit-${botMsgId}`;

      autoEditInFlight.current = true;
      const autoEditSpend = await Promise.resolve()
        .then(() => (spend as any)("zeroedits_story_render", autoEditShortsCost, autoEditChargeKey))
        .catch(() => null);
      if (!autoEditSpend?.success) {
        autoEditInFlight.current = false;
        notifyCredits({
          type: "error",
          amount: autoEditShortsCost,
          reason: "Could not deduct Shorts",
          message: "Sign in or top up balance",
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `bot-${Date.now()}`,
            role: "assistant",
            text: "⚠️ Could not deduct Shorts credits. Please sign in or top up your balance.",
            generationStatus: "error",
          },
        ]);
        return;
      }
      notifyCredits({
        type: "spent",
        amount: autoEditShortsCost,
        reason: `Auto-Edit (${selectedAutoEditEngine.userLabel || selectedAutoEditEngine.label})`,
      });

      setIsGenerating(true);
      setGeneratingStep("Analyzing your video...");

      const effectiveTemplate = autoEditOverrides?.autoEditTemplate || autoEditTemplate;
      const effectivePace = autoEditOverrides?.cuttingPace || cuttingPace;
      const sourceName = videoFile?.name || phoneSource!.fileName;
      const userNote = input.trim();
      const userScriptContent = editScript.trim();

      const stagedUser: ChatMessageItem = {
        id: userMsgId,
        ownerUserId: effectiveUserId || undefined,
        role: "user",
        engine,
        text: `🎬 Auto-Edit (${autoEditEngineBadge}): ${sourceName} (${Math.round(
          editVideoDuration || 0
        )}s)${userScriptContent ? " • Script provided" : ""}${
          userNote ? ` • Note: ${userNote}` : ""
        }`,
      };

      const clientRunId = `run-b-${new Date()
        .toISOString()
        .replace(/[:.]/g, "-")}-${Math.random().toString(36).substring(2, 7)}`;
      const stagedReply: ChatMessageItem = {
        id: botMsgId,
        ownerUserId: effectiveUserId || undefined,
        role: "assistant",
        engine,
        text: `Hey, I’m Zee! Analyzing your talking-head video & script with **${autoEditEngineBadge}** to craft your best clean cut...`,
        topic: userNote || userScriptContent || sourceName,
        generationStatus: "rendering",
        pipeline: "pipeline-b",
        pipelineBRunId: clientRunId,
        shortsCharged: autoEditShortsCost,
        creditChargeKey: autoEditChargeKey,
        aspectRatio,
      };

      inFlightMsgIdsRef.current.add(botMsgId);
      setMessages((prev) => [...prev, stagedUser, stagedReply]);
      setSelectedMessageId(botMsgId);
      setInput("");

      let pollTimer: NodeJS.Timeout | null = null;

      try {
        let r2Key: string | null = null;

        if (videoFile && videoFile.size > 4 * 1024 * 1024) {
          try {
            setGeneratingStep("Uploading video to Cloudflare R2 CDN...");
            const r2Init = await fetch(getApiUrl("/api/r2"), {
              method: "POST",
              headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
              body: JSON.stringify({
                filename: videoFile.name,
                contentType: videoFile.type || "video/mp4",
              }),
            });
            if (r2Init.ok) {
              const r2Data = await r2Init.json();
              if (r2Data.uploadUrl && r2Data.key) {
                const putRes = await fetch(r2Data.uploadUrl, {
                  method: "PUT",
                  headers: { "Content-Type": videoFile.type || "video/mp4" },
                  body: videoFile,
                });
                if (putRes.ok) {
                  r2Key = r2Data.key;
                }
              }
            }
          } catch (r2Err) {
            console.warn("Direct R2 upload bypassed or failed, falling back to standard upload:", r2Err);
          }
        }

        const formData = new FormData();
        if (phoneSource) {
          formData.append("phoneSession", phoneSource.sessionId);
        } else if (r2Key) {
          formData.append("r2Key", r2Key);
        } else if (videoFile) {
          formData.append("video", videoFile);
        }
        formData.append("runId", clientRunId);
        formData.append("aspectRatio", aspectRatio);
        if (userScriptContent && userNote) {
          formData.append(
            "userScript",
            `[Target Script]:\n${userScriptContent}\n\n[Director Instructions]:\n${userNote}`
          );
        } else if (userScriptContent) {
          formData.append("userScript", userScriptContent);
        }
        if (reviewCutsFirst) {
          formData.append("stopAtStage", "EDIT_PLANNED");
        }
        formData.append("templateId", effectiveTemplate);
        formData.append("cuttingPace", effectivePace);
        formData.append("engine", engine);
        formData.append("soundEffectsEnabled", String(Boolean(soundEffectsEnabled)));
        if (effectiveTemplate === "gallery") {
          for (const clip of galleryClips) {
            const file = galleryFilesByIdRef.current.get(clip.id);
            if (file) formData.append("galleryAsset", file, file.name);
          }
        }

        setGeneratingStep("Uploading video for AI analysis...");

        const response = await fetch(getApiUrl("/api/pipeline-b/upload"), {
          method: "POST",
          headers: effectiveUserId ? { "x-user-id": effectiveUserId } : undefined,
          body: formData,
        });

        const data = await response.json().catch(() => null);

        if (!response.ok || !data?.success) {
          await Promise.resolve().then(() => (refund as any)("zeroedits_story_render", autoEditShortsCost)).catch(() => {});
          const errMsg =
            data?.error ||
            (response.status === 413
              ? "The upload was rejected as too large by the server (HTTP 413)."
              : `Failed to process video in Pipeline B (HTTP ${response.status})`);
          updateMessage(botMsgId, {
            generationStatus: "error",
            generationError: errMsg,
            text: `❌ Pipeline B error: ${errMsg}`,
          });
          return;
        }

        const runId = data.runId || clientRunId;
        updateMessage(botMsgId, { pipelineBRunId: runId });
        setGeneratingStep("Analyzing speech boundaries & candidate cuts...");

        // Poll Pipeline B status until completed or error
        const { st, rId, pausedForReview, statusData } = await new Promise<{
          st: any;
          rId: string;
          pausedForReview?: boolean;
          statusData?: any;
        }>((resolve, reject) => {
          let activePollAttempts = 0;
          let queuePollAttempts = 0;
          let consecutiveErrors = 0;
          let consecutiveNotFound = 0;
          let pollInFlight = false;
          let earlyCleanDispatched = false;
          pollTimer = setInterval(async () => {
            if (pollInFlight) return;
            pollInFlight = true;
            try {
              const statusRes = await fetch(getApiUrl(`/api/pipeline-b/status/${runId}`), {
                cache: "no-store",
                headers: effectiveUserId ? { "x-user-id": effectiveUserId } : undefined,
              });
              if (!statusRes.ok) {
                consecutiveErrors++;
                if (consecutiveErrors >= 20) {
                  if (pollTimer) clearInterval(pollTimer);
                  reject(new Error(`Lost connection to video editor job (HTTP ${statusRes.status}). Please retry.`));
                }
                return;
              }
              consecutiveErrors = 0;
              const statusData = await statusRes.json();
              const curStage = statusData?.state?.currentStage || statusData?.currentStage;
              const st = statusData?.state || statusData?.result;
              const isDone =
                statusData?.status === "COMPLETED" ||
                st?.status === "completed" ||
                curStage === "PREVIEW_READY";

              if (statusData?.status === "NOT_FOUND") {
                consecutiveNotFound++;
                if (consecutiveNotFound >= 12) {
                  if (pollTimer) clearInterval(pollTimer);
                  reject(new Error("Video editing job was not found on the server. Please retry."));
                }
                return;
              }
              consecutiveNotFound = 0;

              if (statusData?.status === "FAILED" || st?.status === "error" || statusData?.error) {
                if (pollTimer) clearInterval(pollTimer);
                reject(new Error(statusData?.error || st?.error || "Pipeline B execution failed"));
                return;
              }

              const isQueued =
                statusData?.status === "QUEUED" ||
                curStage === "QUEUED" ||
                curStage === "WAITING_IN_QUEUE";

              if (isQueued) {
                queuePollAttempts++;
                const pos = statusData?.queuePosition;
                setGeneratingStep(pos ? `Queued (#${pos} in line)...` : "Queued for processing...");
              } else {
                activePollAttempts++;
                if (curStage === "RESUMING_ON_NEW_SERVER") {
                  setGeneratingStep("Server updated — seamlessly resuming your video edit...");
                } else if (curStage === "MEDIA_PROBING") {
                  setGeneratingStep("Checking media metadata & audio tracks...");
                } else if (curStage === "ARGON_ANALYZING") {
                  setGeneratingStep("Analyzing speech boundaries & story structure...");
                } else if (curStage === "CUTTING_CLEAN_VIDEO") {
                  setGeneratingStep("Frame-accurate cutting clean video & removing stumbles...");
                } else if (curStage === "QA_AUDITING") {
                  setGeneratingStep("Auditing 1:1 timeline duration & QA gates...");
                } else if (curStage === "CLEAN_CUT_READY" || curStage === "GENERATING_MOTION_AND_SFX") {
                  setGeneratingStep(
                    statusData?.cleanCutReady
                      ? "Clean cut ready — generating motion overlays & SFX in parallel..."
                      : "Generating motion overlays & sound effects in parallel..."
                  );
                  if (statusData?.cleanVideoUrl && !earlyCleanDispatched) {
                    earlyCleanDispatched = true;
                    const earlyUrl = statusData.cleanVideoUrl.startsWith("/api/")
                      ? getApiUrl(statusData.cleanVideoUrl)
                      : statusData.cleanVideoUrl;
                    updateMessage(botMsgId, { videoUrl: earlyUrl });
                  }
                } else if (curStage === "EDIT_PLANNED" || st?.status === "paused") {
                  if (st?.editPlan || st?.manifest) {
                    if (pollTimer) clearInterval(pollTimer);
                    resolve({ st, rId: st?.runId || runId, pausedForReview: true, statusData });
                  }
                } else if (curStage === "PREVIEW_READY" || isDone) {
                  if (isDone && (st?.editPlan || st?.manifest)) {
                    if (pollTimer) clearInterval(pollTimer);
                    resolve({ st, rId: st?.runId || runId, pausedForReview: false, statusData });
                  } else {
                    setGeneratingStep("Finalizing your video preview...");
                  }
                }
              }
            } catch {
              // network glitch, continue polling
            } finally {
              pollInFlight = false;
            }
            // Queue-aware timeout: up to 30m in busy multi-user queue, 15m of active processing
            if (queuePollAttempts > 2250 || activePollAttempts > 1125) {
              if (pollTimer) clearInterval(pollTimer);
              reject(
                new Error(
                  queuePollAttempts > 2250
                    ? "Video editing queue is busy and timed out waiting after 30 minutes."
                    : "Video editing timed out after 15 minutes."
                )
              );
            }
          }, 800);
        });

        const unwrappedSt =
          st?.editPlan && typeof st.editPlan === "object" && st.editPlan.editPlan
            ? { ...st, ...st.editPlan }
            : st;
        const editPlan = unwrappedSt?.editPlan || unwrappedSt;
        if (editPlan?.samBox) {
          delete editPlan.samBox.frameMasks;
        }
        if (!editPlan.templateId) {
          editPlan.templateId =
            effectiveTemplate === "auto" ? "storyExplainer" : effectiveTemplate;
        }

        if (Array.isArray(st?.galleryAssets) && st.galleryAssets.length) {
          setGalleryClips(
            st.galleryAssets.map((asset: any) => ({
              ...asset,
              folderName: galleryFolderName || "Connected Gallery",
            }))
          );
        }

        const beats = buildBeatsFromEditPlan(editPlan);
        const bust = Date.now();

        const resolvedSparkCode =
          statusData?.sparkCode ||
          statusData?.motionCode ||
          unwrappedSt?.sparkCode ||
          unwrappedSt?.motionCode ||
          st?.sparkCode ||
          st?.motionCode ||
          st?.editPlan?.sparkCode ||
          st?.editPlan?.motionCode ||
          editPlan?.sparkCode ||
          editPlan?.motionCode ||
          "";


        const resolvedCleanUrl =
          statusData?.cleanVideoUrl ||
          st?.cleanVideoUrl ||
          editPlan?.cleanVideoUrl ||
          `/api/pipeline-b/media/${rId}/clean?t=${bust}`;

        const resolvedFinalUrl =
          statusData?.finalVideoUrl ||
          st?.finalVideoUrl ||
          `/api/pipeline-b/media/${rId}/final?t=${bust}`;

        const resolvedSfxUrl =
          statusData?.soundEffectsUrl ||
          st?.soundEffectsUrl ||
          st?.soundEffectsTrack?.url ||
          editPlan?.soundEffectsUrl ||
          editPlan?.soundEffectsTrack?.url;

        const resolvedSfxTrack =
          statusData?.soundEffectsTrack ||
          st?.soundEffectsTrack ||
          editPlan?.soundEffectsTrack ||
          (resolvedSfxUrl ? { url: resolvedSfxUrl } : undefined);

        const resolvedTokenUsage =
          statusData?.tokenUsage ||
          st?.tokenUsage ||
          editPlan?.tokenUsage ||
          undefined;
        const resolvedShortsCharged =
          statusData?.shortsCharged ??
          st?.shortsCharged ??
          editPlan?.shortsCharged ??
          statusData?.costBreakdown?.shortsDeducted ??
          editPlan?.costBreakdown?.shortsDeducted ??
          undefined;
        const resolvedModelUsed =
          editPlan?.modelUsed ||
          st?.manifest?.modelUsed ||
          selectedAutoEditEngine.modelTag;

        // Reconcile upfront Z-Editor Shorts estimate against exact post-run per-stage Gemini 4 token usage
        let settledAutoEditShorts = autoEditShortsCost;
        if (!pausedForReview && typeof resolvedShortsCharged === "number" && resolvedShortsCharged > 0) {
          const delta = Math.round((resolvedShortsCharged - autoEditShortsCost) * 10) / 10;
          if (delta > 0) {
            const extraRes = await (spend as any)(
              "zeroedits_token_settle",
              delta,
              `${autoEditChargeKey}-tokens`
            ).catch(() => null);
            if (extraRes?.success) {
              settledAutoEditShorts = resolvedShortsCharged;
              notifyCredits({
                type: "spent",
                amount: delta,
                reason: `Token settlement (${resolvedModelUsed})`,
              });
            }
          } else if (delta < 0) {
            const refundAmt = Math.abs(delta);
            await (refund as any)("zeroedits_token_settle", refundAmt).catch(() => null);
            settledAutoEditShorts = resolvedShortsCharged;
            notifyCredits({
              type: "refunded",
              amount: refundAmt,
              reason: `Saved via ${resolvedModelUsed} token efficiency`,
            });
          } else {
            settledAutoEditShorts = resolvedShortsCharged;
          }
        }

        const storeState = (useAppStore as any).getState?.() || {};
        const isAdminUser = Boolean(
          storeState.isAdmin ||
            storeState.userProfile?.role === "admin" ||
            storeState.userProfile?.email === "premspaw@gmail.com"
        );
        const audit = editPlan?.executionAudit;
        const fallbackNotes: string[] = [];
        if (audit?.asrMode === "fallback") {
          fallbackNotes.push(
            `ASR/Captions fallback${isAdminUser && audit.asrError ? `: ${audit.asrError}` : " (Whisper transcription unavailable)"}`
          );
        }
        if (audit?.argonMode === "fallback") {
          fallbackNotes.push(
            `Director fallback${isAdminUser && audit.argonError ? `: ${audit.argonError}` : " (used default cut/caption plan)"}`
          );
        }
        if (audit?.motionOverlayError || !resolvedSparkCode || resolvedSparkCode.trim().length <= 30) {
          fallbackNotes.push(
            `Motion overlay missing${isAdminUser && audit?.motionOverlayError ? `: ${audit.motionOverlayError}` : ""}`
          );
        } else if (audit?.hydrogenFallbacks > 0) {
          const detail =
            isAdminUser && Array.isArray(audit.hydrogenErrors) && audit.hydrogenErrors.length > 0
              ? `: ${audit.hydrogenErrors.map((e: any) => `Scene ${e.scene ?? "?"} (${e.event}): ${e.error}`).join("; ")}`
              : "";
          fallbackNotes.push(`Motion overlay fell back to simplified visuals on ${audit.hydrogenFallbacks} beat(s)${detail}`);
        }
        if (isAdminUser && audit?.framingMode === "fallback" && audit?.framingError) {
          fallbackNotes.push(`Framing fallback: ${audit.framingError}`);
        }
        if (audit?.ffmpegFallback) {
          fallbackNotes.push(
            `Video cut fallback${isAdminUser && audit.ffmpegError ? `: ${audit.ffmpegError}` : ""}`
          );
        }
        const completionText =
          fallbackNotes.length > 0
            ? `⚠️ Zee finished your reel with fallback(s):\n• ${fallbackNotes.join("\n• ")}`
            : `✨ Zee finished your reel!`;

        if (pausedForReview) {
          updateMessage(botMsgId, {
            generationStatus: "storyboarding",
            generationError: undefined,
            pipeline: "pipeline-b",
            pipelineBRunId: rId,
            aspectRatio: st.aspectRatio || aspectRatio,
            videoUrl: resolvedCleanUrl,
            finalDownloadUrl: resolvedFinalUrl,
            sparkCode: resolvedSparkCode,
            soundEffectsTrack: resolvedSfxTrack,
            beats,
            editPlan,
            ...(resolvedTokenUsage ? { tokenUsage: resolvedTokenUsage } : {}),
            shortsCharged: settledAutoEditShorts,
            modelUsed: resolvedModelUsed,
            text:
              fallbackNotes.length > 0
                ? `✂️ Zee analyzed your cuts, with fallback notice:\n• ${fallbackNotes.join("\n• ")}\n\nReview candidate cuts in the storyboard above and click "Apply Cuts & Generate Reel".`
                : `✂️ Zee analyzed your cuts! Review candidate cuts in the storyboard above and click "Apply Cuts & Generate Reel".`,
          });
        } else {
          updateMessage(botMsgId, {
            generationStatus: "ready",
            generationError: undefined,
            pipeline: "pipeline-b",
            pipelineBRunId: rId,
            aspectRatio: st.aspectRatio || aspectRatio,
            videoUrl: resolvedCleanUrl,
            finalDownloadUrl: resolvedFinalUrl,
            sparkCode: resolvedSparkCode,
            soundEffectsTrack: resolvedSfxTrack,
            beats,
            editPlan,
            ...(resolvedTokenUsage ? { tokenUsage: resolvedTokenUsage } : {}),
            shortsCharged: settledAutoEditShorts,
            modelUsed: resolvedModelUsed,
            text: completionText,
          });
        }

        setActiveBeat(0);
        setIsMobilePreviewOpen(true);
      } catch (err: any) {
        if (pollTimer) clearInterval(pollTimer);
        markRefundedChargeKey(autoEditChargeKey);
        await Promise.resolve().then(() => (refund as any)("zeroedits_story_render", autoEditShortsCost)).catch(() => {});
        updateMessage(botMsgId, {
          generationStatus: "error",
          generationError: err.message,
          videoUrl: undefined,
          finalDownloadUrl: undefined,
          text: `❌ Pipeline B error: ${err.message}`,
        });
      } finally {
        inFlightMsgIdsRef.current.delete(botMsgId);
        if (pollTimer) clearInterval(pollTimer);
        autoEditInFlight.current = false;
        setIsGenerating(false);
        setGeneratingStep("");
      }
      return;
    }
  };

  const handleExport = () => {
    const payload = JSON.stringify(
      {
        format,
        timing,
        voice,
        beats: currentBeats,
      },
      null,
      2
    );

    if (typeof navigator !== "undefined" && navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(payload);
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = payload;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
    }

    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 1800);
  };

  const handleSelectPrompt = (prompt: string) => {
    setInput(prompt);
    const lower = prompt.toLowerCase();
    if (
      lower.includes("edit reels with ai") ||
      lower.includes("auto-edit") ||
      lower.includes("talking-head")
    ) {
      setActiveHeaderTab("edit");
    } else if (lower.includes("anime")) {
      setStudioMode("create");
      setFormat("anime");
    } else if (lower.includes("stickman") || lower.includes("stick figure") || lower.includes("demic")) {
      setStudioMode("create");
      setFormat("stickman");
    } else if (lower.includes("clay")) {
      setStudioMode("create");
      setFormat("clay3d");
    } else if (lower.includes("paper")) {
      setStudioMode("create");
      setFormat("paperCard");
    }
    const matchingShowcase = messages.find(
      (m) => m.role === "assistant" && (m.topic || "").toLowerCase() === lower
    );
    if (matchingShowcase) {
      setSelectedMessageId(matchingShowcase.id);
      setActiveBeat(0);
      setIsPlaying(true);
    }
    setIsMobileDrawerOpen(false);
    textareaRef.current?.focus();
  };

  const handleOpenFullReel = async (
    message?: ChatMessageItem,
    targetBeatIndex: number = 0,
    options?: { allowCodeGen?: boolean }
  ) => {
    const targetMessage = message || activeMessage;
    if (!targetMessage || isGenerating || isGeneratingCode) return;
    setSelectedMessageId(targetMessage.id);

    if (
      targetMessage.pipeline === "pipeline-b" ||
      targetMessage.videoUrl ||
      targetMessage.finalDownloadUrl
    ) {
      setIsMobilePreviewOpen(true);
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("restart-pipeline-b"));
      }, 60);
      return;
    }

    // If this animation is already finalized as a saved MP4 video, open preview directly —
    // never re-run code or consume tokens!
    if (targetMessage.renderedVideoUrl && !options?.allowCodeGen) {
      setIsMobilePreviewOpen(true);
      setIsPlaying(true);
      return;
    }

    setIsFullReelMode(true);
    setModalActiveBeatIndex(targetBeatIndex);
    const totalSec = Number((targetMessage.timing || timing).replace("s", "")) || 15;
    const initialElapsed = targetMessage.beats?.[targetBeatIndex]?.start ?? 0;
    setModalElapsed(initialElapsed);
    setIsModalPlaying(true);
    setIsCodeModalOpen(true);
    setModalTab("preview");
    setReplayKey((k) => k + 1);

    if (targetMessage.audioStory) {
      setIsGeneratingCode(false);
      return;
    }

    if (!targetMessage.beats || targetMessage.beats.length === 0) return;

    if (targetMessage.sparkCode) {
      setCodeModalContent(targetMessage.sparkCode);
      setIsGeneratingCode(false);
      return;
    }

    // NEVER silently auto-call /api/code and burn tokens when viewing/revisiting an older storyboard!
    // Code generation only runs when the user explicitly taps Retry / Retake (allowCodeGen: true).
    if (!options?.allowCodeGen) {
      setIsGeneratingCode(false);
      return;
    }

    setIsGeneratingCode(true);
    updateMessage(targetMessage.id, {
      generationStatus: "rendering",
      generationError: undefined,
    });

    setCodeModalContent(
      "// Creating your video...\n// Getting all " +
        targetMessage.beats.length +
        " scenes ready for your " +
        (targetMessage.timing || timing) +
        " video..."
    );

    try {
      const activeTheme =
        targetMessage.theme || (format !== "auto" ? TEMPLATES[format] : null);
      const durationNum =
        Number((targetMessage.timing || timing).replace("s", "")) || 15;

      const data = await fetchGenerationWithPolling(
        "/api/code",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(userId ? { "x-user-id": userId } : {}) },
          body: JSON.stringify({
            storyboard: targetMessage.storyboard,
            beats: targetMessage.beats,
            duration: durationNum,
            timing: targetMessage.timing || timing,
            theme: activeTheme,
            format: targetMessage.format || format,
            engine: targetMessage.engine || engine,
            topic: targetMessage.topic || targetMessage.text || input || "Paper Reel",
          }),
        },
        "Zee"
      );
      if (data.success && data.data?.code) {
        setCodeModalContent(data.data.code);
        updateMessage(targetMessage.id, {
          sparkCode: data.data.code,
          generationStatus: "ready",
          generationError: undefined,
          tokenUsage: addTokenUsage(targetMessage.tokenUsage, data.data.tokenUsage),
        });
      } else {
        const errMsg =
          data.error || "Zee couldn’t create the animation. Please try again.";
        updateMessage(targetMessage.id, {
          generationStatus: "error",
          generationError: errMsg,
        });
        setCodeModalContent("");
      }
    } catch (err: any) {
      const errMsg = err.message || "Network error connecting to Zee.";
      updateMessage(targetMessage.id, {
        generationStatus: "error",
        generationError: errMsg,
      });
      setCodeModalContent("");
    } finally {
      setIsGeneratingCode(false);
    }
  };

  const handleOpenCodeForBeat = (beat: Beat) => {
    const targetIdx = currentBeats.findIndex((b) => b.id === beat.id);
    handleOpenFullReel(activeMessage, targetIdx !== -1 ? targetIdx : 0);
  };

  const handleCopyCode = () => {
    if (
      !codeModalContent ||
      isGeneratingCode ||
      codeModalContent.startsWith("// Connecting")
    )
      return;
    if (typeof navigator !== "undefined" && navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(codeModalContent);
    }
    setIsCodeCopied(true);
    setTimeout(() => setIsCodeCopied(false), 2000);
  };

  const handleDownloadCode = () => {
    if (
      !codeModalContent ||
      isGeneratingCode ||
      codeModalContent.startsWith("// Connecting")
    )
      return;
    const blob = new Blob([codeModalContent], {
      type: "text/typescript;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = isFullReelMode
      ? `FullReel_${timing}.tsx`
      : `Beat_${codeModalBeat?.id ?? 1}.tsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentFormat =
    studioMode === "autoEdit"
      ? AUTO_EDIT_TEMPLATE_OPTIONS.find((t) => t.id === autoEditTemplate) ||
        AUTO_EDIT_TEMPLATE_OPTIONS[0]
      : FORMAT_OPTIONS.find((f) => f.id === format) || FORMAT_OPTIONS[0];

  return {
    activeProject,
    setActiveProject,
    isNewReelModalOpen,
    setIsNewReelModalOpen,
    engine,
    setEngine,
    format,
    setFormat: handleSelectFormat,
    aspectRatio,
    setAspectRatio,
    autoEditTemplate,
    setAutoEditTemplate,
    cuttingPace,
    setCuttingPace,
    thinkingEffort,
    setThinkingEffort,
    timing,
    setTiming,
    voice,
    setVoice,
    voiceEnabled,
    setVoiceEnabled,
    soundEffectsEnabled,
    setSoundEffectsEnabled,
    toggleSoundEffects,
    activeHeaderTab,
    setActiveHeaderTab,
    studioMode,
    setStudioMode,
    editScript,
    setEditScript,
    showEditScript,
    setShowEditScript,
    editVideoName,
    setEditVideoName,
    editVideoDuration,
    setEditVideoDuration,
    editVideoFileRef,
    phoneSourceRef,
    editFileInputRef,
    audioVoiceoverName,
    audioVoiceoverDuration,
    audioVoiceoverOverLimit,
    audioVoiceoverUrl,
    audioVoiceoverPlaying,
    audioStyle,
    audioVoiceoverFileRef,
    audioFileInputRef,
    audioPreviewAudioRef,
    referenceImageName,
    referenceImageUrl,
    referenceImageFileRef,
    referenceImageInputRef,
    galleryClips,
    setGalleryClips,
    galleryFolderName,
    galleryFolderInputRef,
    galleryFilesInputRef,
    handleConnectGalleryFiles,
    input,
    setInput,
    isInternetEnabled,
    setIsInternetEnabled,
    messages,
    setMessages,
    selectedMessageId,
    setSelectedMessageId,
    activePopover,
    setActivePopover,
    isPlaying,
    setIsPlaying,
    activeBeat,
    setActiveBeat,
    isMobilePreviewOpen,
    setIsMobilePreviewOpen,
    isMobileDrawerOpen,
    setIsMobileDrawerOpen,
    isCopied,
    isGenerating,
    isGeneratingCode,
    generatingStep,
    isCodeModalOpen,
    setIsCodeModalOpen,
    codeModalContent,
    regeneratedSceneCode,
    regeneratedSceneDuration,
    regeneratedSceneStart,
    regeneratedSceneCameraPacing,
    codeModalBeat,
    isCodeCopied,
    modalTab,
    setModalTab,
    isFullReelMode,
    replayKey,
    setReplayKey,
    modalActiveBeatIndex,
    setModalActiveBeatIndex,
    modalElapsed,
    setModalElapsed,
    isModalPlaying,
    setIsModalPlaying,
    isExportModalOpen,
    setIsExportModalOpen,
    activeDownloadNotification,
    setActiveDownloadNotification,
    creditNotification,
    setCreditNotification,
    expandedPromptIds,
    chatContainerRef,
    latestMessageRef,
    textareaRef,
    activeMessage,
    currentSparkCode,
    currentStoryboard,
    sparkError,
    currentBeats,
    currentTheme,
    hasBeats,
    currentFormat,
    triggerUserDownload,
    togglePrompt,
    handleSelectHistoryItem,
    handleProjectCreated,
    handleNextSeriesEpisode,
    handleNewReel,
    handleDeleteHistoryItem,
    updateMessage,
    handlePreviewReady,
    handlePreviewError,
    handleRetrySpark,
    handleEditVideoFile,
    handleAudioVoiceoverFile,
    handleClearAudioVoiceover,
    toggleAudioVoiceoverPreview,
    handleReferenceImageFile,
    handleClearReferenceImage,
    handleApproveCuts,
    handleRecreateSingleScene,
    handleSend,
    handleExport,
    handleSelectPrompt,
    handleOpenFullReel,
    handleOpenCodeForBeat,
    handleCopyCode,
    handleDownloadCode,
  };
}

