"use client";

import { phoneLink } from "../../mobile-director/phoneLink";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useZeeBrain, type MemoryBankItem } from "@zeroedits/lib/zee-brain";
import { useAppStore } from "@/store";
import { useShorts } from "../../../../hooks/useShorts";
import { ensureSignedInOrRedirect } from "../../../../utils/authRedirect";
import { supabase } from "../../../../lib/supabase";
import { getApiUrl } from "../../../../config/apiConfig";
import {
  type AgentTemplate,
  type FilmDeliverable,
  type FilmDelivery,
  type FilmFormat,
  type FilmOperation,
  type SavedScriptItem,
  type SeriesProject,
  type ScriptBeat,
  type ScriptDraft,
  type ScriptFormatInfluence,
  type ScriptHook,
  type ScriptLength,
  type ScriptRoomProps,
  type ChatLine,
  scriptLengthOptions,
  hookAngles,
  ctaAngles,
  draftText,
  readDraft,
  finalizedScriptKey,
} from "./types";

export function useScriptRoom({
  onSwitchToStudio,
  onCompleteRecordingToStudio,
  initialTopicFromYou = "",
}: ScriptRoomProps) {
  const { canAfford, spend, refund } = useShorts();
  const { brain, hydrated, addSpokenOrTypedMemory } = useZeeBrain();
  // Logged-in Supabase user ID — never fall back to a shared "anon" workspace
  const rawUserId =
    (useAppStore((state: any) => state.userProfile?.id) as string | undefined) || "";
  const userId =
    rawUserId && !["anon", "anonymous", "default", "default-creator", "guest"].includes(rawUserId.toLowerCase())
      ? rawUserId
      : "";

  const [selectedId, setSelectedId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, ScriptDraft>>({});
  const [storyMode, setStoryMode] = useState<"memory" | "direct">("memory");
  const [standaloneDraft, setStandaloneDraft] = useState<ScriptDraft | null>(null);
  const [standaloneStory, setStandaloneStory] = useState("");
  const [standaloneLocked, setStandaloneLocked] = useState(false);
  const [lockedDrafts, setLockedDrafts] = useState<Record<string, boolean>>({});
  const [locksReady, setLocksReady] = useState(false);
  const [draftsReady, setDraftsReady] = useState(false);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [loadingScript, setLoadingScript] = useState(false);
  const [scriptError, setScriptError] = useState("");
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [message, setMessage] = useState("");
  // Default duration is always 45s per user preference
  const [scriptLength, setScriptLength] = useState<ScriptLength>(45);
  const [draftView, setDraftView] = useState<"storyboard" | "complete" | "film">("storyboard");

  // Saved Scripts & Episode Recall Vault (Right Rail)
  const [savedScripts, setSavedScripts] = useState<SavedScriptItem[]>([]);
  const [taggedScriptIds, setTaggedScriptIds] = useState<string[]>([]);

  // Film Writer (film-storyteller skill) & Series / Documentary state
  const [agentTemplate, setAgentTemplateState] = useState<AgentTemplate>("creator-voice");
  const [filmFormat, setFilmFormat] = useState<FilmFormat>("film");
  const [filmDelivery, setFilmDelivery] = useState<FilmDelivery>("standalone");
  const [filmDeliverable, setFilmDeliverable] = useState<FilmDeliverable>("full_script");
  const [filmOperation, setFilmOperation] = useState<FilmOperation>("draft");
  const [filmLanguage, setFilmLanguage] = useState<string>("English");
  const [filmGenre, setFilmGenre] = useState<string>("Drama");
  const [episodeNumber, setEpisodeNumber] = useState<number>(1);
  const [totalPlannedEpisodes, setTotalPlannedEpisodes] = useState<number>(6);
  const [seriesTitle, setSeriesTitle] = useState<string>("");
  const [seriesEngine, setSeriesEngine] = useState<string>("");
  const [seriesList, setSeriesList] = useState<SeriesProject[]>([]);
  const [activeSeriesId, setActiveSeriesId] = useState<string | null>(null);

  const setAgentTemplate = useCallback(
    (next: AgentTemplate) => {
      setAgentTemplateState(next);
      if (next === "film-writer") {
        setDraftView("storyboard");
      } else {
        setDraftView((prev) => (prev === "film" ? "storyboard" : prev));
      }
      // Persist active skill/template choice to per-user R2 training store
      void fetch(`/api/script-training/settings?userId=${encodeURIComponent(userId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-id": userId },
        body: JSON.stringify({
          activeTemplate: next,
          activeSkills: ["film-storyteller", "creator-voice"],
        }),
      }).catch(() => {});
    },
    [userId]
  );
  const [memoryRailOpen, setMemoryRailOpen] = useState(true);
  const [inspirationRailOpen, setInspirationRailOpen] = useState(true);
  const [voiceCapturing, setVoiceCapturing] = useState(false);
  const [voiceTranscribing, setVoiceTranscribing] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [lastDictation, setLastDictation] = useState("");
  const [pendingTranscript, setPendingTranscript] = useState("");
  const [livePreviewSupported, setLivePreviewSupported] = useState(false);
  const [transcriptExpanded, setTranscriptExpanded] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [workingSeconds, setWorkingSeconds] = useState(0);
  const [copied, setCopied] = useState(false);
  const [recordingOpen, setRecordingOpen] = useState(false);
  const [mobileSessionId, setMobileSessionId] = useState("");
  const [mobileLanIp, setMobileLanIp] = useState("");
  const [mobileStatus, setMobileStatus] = useState<
    "waiting_for_mobile" | "mobile_connected" | "recording" | "completed"
  >("waiting_for_mobile");
  const [instagramPlanOpen, setInstagramPlanOpen] = useState(false);
  const [trainPanelOpen, setTrainPanelOpen] = useState(false);
  const [trainingCount, setTrainingCount] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [teleprompterAutoScroll, setTeleprompterAutoScroll] = useState(false);
  const [teleprompterSpeed, setTeleprompterSpeed] = useState(24);
  const [toast, setToast] = useState("");
  const [brainFeedCount, setBrainFeedCount] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const teleprompterScrollRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const speechRecognitionRef = useRef<any>(null);
  const liveTranscriptRef = useRef("");
  const voiceTakeIdRef = useRef(0);
  const transcribeAbortRef = useRef<AbortController | null>(null);
  const scriptAbortRef = useRef<AbortController | null>(null);
  const pendingMemoryDraftsRef = useRef(new Map<string, Promise<ScriptDraft>>());
  const mobileUploadHandledRef = useRef(false);

  const memories = brain.memories;
  const defaultMemory =
    memories.find((item) => item.category === "insight") ||
    memories.find((item) => item.category === "travel") ||
    memories.find((item) => item.category === "personal") ||
    memories[0] ||
    null;
  const activeMemory = memories.find((item) => item.id === selectedId) || defaultMemory;
  const activeDraft =
    storyMode === "direct"
      ? standaloneDraft
      : activeMemory
      ? drafts[activeMemory.id] || null
      : null;

  const mobileRecordUrl = useMemo(() => mobileSessionId ? phoneLink(mobileSessionId) : "", [mobileSessionId]);

  const scriptWordCount = draftText(activeDraft).trim().split(/\s+/).filter(Boolean).length;
  const estimateText = activeDraft
    ? draftText(activeDraft)
    : lastDictation ||
      message ||
      (storyMode === "direct" ? standaloneStory : activeMemory?.story || "");
  const estimateWords = estimateText.trim().split(/\s+/).filter(Boolean).length;
  const estimateSeconds = estimateWords
    ? Math.max(1, Math.ceil((estimateWords / 145) * 60 * 1.12))
    : 0;
  const suggestedScriptLength =
    estimateSeconds > 0 && estimateSeconds <= 120
      ? scriptLengthOptions.find((seconds) => seconds >= estimateSeconds) || 120
      : null;
  const savedReels = brain.likedReels;
  const scriptLocked =
    storyMode === "direct" ? standaloneLocked : Boolean(activeMemory && lockedDrafts[activeMemory.id]);
  const zIsWorking = loadingScript || chatLoading;
  const dictationActive = voiceCapturing || voiceTranscribing || Boolean(pendingTranscript);

  const topPicks = useMemo(() => {
    const preferredOrder = ["insight", "travel", "personal", "work", "family", "relationships"];
    return [...memories]
      .sort((a, b) => {
        const aRank = preferredOrder.indexOf(a.category);
        const bRank = preferredOrder.indexOf(b.category);
        return (aRank < 0 ? preferredOrder.length : aRank) - (bRank < 0 ? preferredOrder.length : bRank);
      })
      .slice(0, 3);
  }, [memories]);

  const activeHooks = activeMemory
    ? hookAngles[activeMemory.category] || hookAngles.personal
    : hookAngles.personal;
  const hookOptions: ScriptHook[] = activeDraft?.hooks?.length
    ? activeDraft.hooks
    : activeHooks.map((hook) => ({ hookText: hook }));
  const activeCtas = activeMemory
    ? ctaAngles[activeMemory.category] || ctaAngles.personal
    : ctaAngles.personal;

  const railLayoutClass = memoryRailOpen
    ? inspirationRailOpen
      ? "md:grid-cols-[160px_minmax(0,1fr)_220px] xl:grid-cols-[230px_minmax(0,1fr)_300px]"
      : "md:grid-cols-[160px_minmax(0,1fr)_38px] xl:grid-cols-[230px_minmax(0,1fr)_38px]"
    : inspirationRailOpen
    ? "md:grid-cols-[38px_minmax(0,1fr)_220px] xl:grid-cols-[38px_minmax(0,1fr)_300px]"
    : "md:grid-cols-[38px_minmax(0,1fr)_38px]";

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("paper-studio-script-drafts-v2");
      if (saved) setDrafts(JSON.parse(saved));
      const directSaved = window.localStorage.getItem("paper-studio-direct-story-v1");
      if (directSaved) {
        const parsed = JSON.parse(directSaved);
        if (parsed?.draft) setStandaloneDraft(readDraft(parsed.draft, "A story from today"));
        if (typeof parsed?.source === "string") setStandaloneStory(parsed.source);
      }
      const savedLocks = window.localStorage.getItem("paper-studio-script-locks-v1");
      if (savedLocks) setLockedDrafts(JSON.parse(savedLocks));
      const savedVault = window.localStorage.getItem("paper-studio-saved-scripts-v1");
      if (savedVault) {
        const parsedVault = JSON.parse(savedVault);
        if (Array.isArray(parsedVault)) setSavedScripts(parsedVault);
      }
      const savedTags = window.localStorage.getItem("paper-studio-tagged-scripts-v1");
      if (savedTags) {
        const parsedTags = JSON.parse(savedTags);
        if (Array.isArray(parsedTags)) setTaggedScriptIds(parsedTags);
      }
    } catch {
      // malformed draft handled
    } finally {
      setLocksReady(true);
      setDraftsReady(true);
    }
  }, []);

  // Hydrate per-user Script Room workspace from Cloudflare R2 + Server Disk (/api/zeroedits/scripts)
  useEffect(() => {
    if (!userId) {
      setCloudHydrated(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const r = await fetch(`/api/zeroedits/scripts?userId=${encodeURIComponent(userId)}`, {
          cache: "no-store",
          headers: { "x-user-id": userId },
        });
        const j = await r.json();
        if (cancelled || !j?.success || !j.data) return;
        const ws = j.data;
        if (ws.drafts && typeof ws.drafts === "object" && Object.keys(ws.drafts).length > 0) {
          setDrafts((prev) => ({ ...ws.drafts, ...prev }));
        }
        if (ws.standaloneDraft && !standaloneDraft) {
          const parsed = readDraft(ws.standaloneDraft, "A story from today");
          if (parsed) setStandaloneDraft(parsed);
        }
        if (typeof ws.standaloneStory === "string" && ws.standaloneStory) {
          setStandaloneStory((prev) => prev || ws.standaloneStory);
        }
        if (ws.lockedDrafts && typeof ws.lockedDrafts === "object") {
          setLockedDrafts((prev) => ({ ...ws.lockedDrafts, ...prev }));
        }
        if (Array.isArray(ws.savedScripts) && ws.savedScripts.length > 0) {
          setSavedScripts((prev) => {
            const byId = new Map<string, SavedScriptItem>();
            [...ws.savedScripts, ...prev].forEach((item: SavedScriptItem) => {
              if (item?.id) byId.set(item.id, item);
            });
            return Array.from(byId.values());
          });
        }
        if (Array.isArray(ws.taggedScriptIds) && ws.taggedScriptIds.length > 0) {
          setTaggedScriptIds((prev) => (prev.length > 0 ? prev : ws.taggedScriptIds));
        }
        if (ws.settings && typeof ws.settings === "object") {
          const s = ws.settings;
          if (s.agentTemplate === "film-writer" || s.agentTemplate === "creator-voice") {
            setAgentTemplateState(s.agentTemplate);
            if (s.agentTemplate === "film-writer") setDraftView("storyboard");
          }
          if (s.filmFormat) setFilmFormat(s.filmFormat);
          if (s.filmDelivery) setFilmDelivery(s.filmDelivery);
          if (s.filmDeliverable) setFilmDeliverable(s.filmDeliverable);
          if (s.filmLanguage) setFilmLanguage(s.filmLanguage);
          if (s.filmGenre) setFilmGenre(s.filmGenre);
          if (Number(s.scriptLength) > 0 && scriptLengthOptions.includes(Number(s.scriptLength) as ScriptLength)) {
            setScriptLength(Number(s.scriptLength) as ScriptLength);
          }
          if (Number(s.episodeNumber) >= 1) setEpisodeNumber(Number(s.episodeNumber));
          if (Number(s.totalPlannedEpisodes) >= 1) setTotalPlannedEpisodes(Number(s.totalPlannedEpisodes));
          if (typeof s.seriesTitle === "string") setSeriesTitle(s.seriesTitle);
          if (typeof s.seriesEngine === "string") setSeriesEngine(s.seriesEngine);
          if (s.activeSeriesId) setActiveSeriesId(s.activeSeriesId);
        }
      } catch {
        // Offline fallback uses localStorage
      } finally {
        if (!cancelled) setCloudHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!draftsReady) return;
    try {
      window.localStorage.setItem(
        "paper-studio-direct-story-v1",
        JSON.stringify({ draft: standaloneDraft, source: standaloneStory })
      );
    } catch {
      setToast("This browser could not save the standalone story locally.");
    }
  }, [draftsReady, standaloneDraft, standaloneStory]);

  useEffect(() => {
    if (!locksReady) return;
    try {
      window.localStorage.setItem("paper-studio-script-locks-v1", JSON.stringify(lockedDrafts));
    } catch {
      // Lock state persistence handled
    }
  }, [lockedDrafts, locksReady]);

  useEffect(() => {
    if (!draftsReady) return;
    try {
      window.localStorage.setItem("paper-studio-script-drafts-v2", JSON.stringify(drafts));
    } catch {
      setToast("This browser could not save the script draft locally.");
    }
  }, [drafts, draftsReady]);

  useEffect(() => {
    if (!draftsReady) return;
    try {
      window.localStorage.setItem("paper-studio-saved-scripts-v1", JSON.stringify(savedScripts));
      window.localStorage.setItem("paper-studio-tagged-scripts-v1", JSON.stringify(taggedScriptIds));
    } catch {
      // Local vault cache handled
    }
  }, [draftsReady, savedScripts, taggedScriptIds]);

  // Debounced per-user sync to Cloudflare R2 + Server Disk (/api/zeroedits/scripts)
  useEffect(() => {
    if (!draftsReady || !cloudHydrated || !userId) return;
    const timer = setTimeout(() => {
      void fetch(`/api/zeroedits/scripts?userId=${encodeURIComponent(userId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-user-id": userId },
        body: JSON.stringify({
          userId,
          workspace: {
            drafts,
            standaloneDraft,
            standaloneStory,
            lockedDrafts,
            savedScripts,
            taggedScriptIds,
            settings: {
              agentTemplate,
              skill: agentTemplate === "film-writer" ? "film-storyteller" : "creator-voice",
              filmFormat,
              filmDelivery,
              filmDeliverable,
              filmLanguage,
              filmGenre,
              scriptLength,
              episodeNumber,
              totalPlannedEpisodes,
              seriesTitle,
              seriesEngine,
              activeSeriesId,
            },
          },
        }),
      }).catch(() => {});
    }, 650);
    return () => clearTimeout(timer);
  }, [
    draftsReady,
    cloudHydrated,
    userId,
    drafts,
    standaloneDraft,
    standaloneStory,
    lockedDrafts,
    savedScripts,
    taggedScriptIds,
    agentTemplate,
    filmFormat,
    filmDelivery,
    filmDeliverable,
    filmLanguage,
    filmGenre,
    scriptLength,
    episodeNumber,
    totalPlannedEpisodes,
    seriesTitle,
    seriesEngine,
    activeSeriesId,
  ]);

  useEffect(() => {
    if (!zIsWorking) {
      setWorkingSeconds(0);
      return;
    }
    setWorkingSeconds(0);
    const timer = setInterval(() => setWorkingSeconds((seconds) => seconds + 1), 1000);
    return () => clearInterval(timer);
  }, [zIsWorking]);

  useEffect(() => {
    if (!hydrated || !memories.length) return;
    if (!selectedId || !memories.some((memory) => memory.id === selectedId)) {
      const firstPick =
        memories.find((memory) => memory.category === "insight") ||
        memories.find((memory) => memory.category === "travel") ||
        memories.find((memory) => memory.category === "personal") ||
        memories[0];
      setSelectedId(firstPick.id);
    }
  }, [hydrated, memories, selectedId]);

  const activeSeries = useMemo(
    () => seriesList.find((s) => s.id === activeSeriesId) || null,
    [seriesList, activeSeriesId]
  );

  const refreshSeries = useCallback(async () => {
    try {
      const r = await fetch(`/api/script-series?userId=${encodeURIComponent(userId)}`, {
        headers: { "x-user-id": userId },
      });
      const j = await r.json();
      if (j.success && Array.isArray(j.series)) {
        setSeriesList(j.series);
      }
    } catch {
      /* offline */
    }
  }, [userId]);

  useEffect(() => {
    void refreshSeries();
  }, [refreshSeries]);

  // Upsert a script or episode into the Right Rail Saved Scripts & Episode Recall Vault
  const upsertSavedScript = useCallback(
    (
      draft: ScriptDraft,
      opts?: {
        id?: string;
        episodeNumber?: number;
        seriesId?: string | null;
        seriesTitle?: string;
        format?: string;
        delivery?: string;
      }
    ): SavedScriptItem => {
      const fullText = draftText(draft);
      const isSeriesEp = (opts?.delivery || filmDelivery) === "series" || Boolean(opts?.episodeNumber);
      const epNum = isSeriesEp ? (opts?.episodeNumber ?? episodeNumber) : undefined;
      const serId = opts?.seriesId ?? activeSeriesId;
      const serTitle = opts?.seriesTitle || seriesTitle || activeSeries?.title || "";
      const itemId =
        opts?.id ||
        (isSeriesEp && serId
          ? `ep-${serId}-${epNum}`
          : isSeriesEp
          ? `ep-local-${epNum}-${(serTitle || draft.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}`
          : `saved-${(draft.title || "script").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}`);
      const now = new Date().toISOString();
      const entry: SavedScriptItem = {
        id: itemId,
        title: draft.title || (epNum ? `Episode ${epNum}` : "Saved Script"),
        episodeNumber: epNum,
        seriesId: serId,
        seriesTitle: serTitle,
        format: opts?.format || draft.format || filmFormat,
        delivery: opts?.delivery || draft.delivery || filmDelivery,
        targetDurationSec: draft.targetDurationSec || scriptLength,
        summary:
          draft.story?.logline_or_question ||
          draft.directorNote ||
          draft.beats?.[0]?.spokenLine ||
          fullText.slice(0, 160),
        scriptText: fullText,
        draft,
        continuity: draft.continuity,
        createdAt: now,
        updatedAt: now,
      };
      setSavedScripts((prev) => {
        const filtered = prev.filter((item) => item.id !== entry.id);
        return [entry, ...filtered].slice(0, 100);
      });
      return entry;
    },
    [activeSeries?.title, activeSeriesId, episodeNumber, filmDelivery, filmFormat, scriptLength, seriesTitle]
  );

  // Recalled scripts computed from taggedScriptIds (including series episodes)
  const recalledScripts = useMemo(() => {
    const byId = new Map<string, SavedScriptItem>();
    savedScripts.forEach((s) => byId.set(s.id, s));
    seriesList.forEach((ser) => {
      (ser.episodes || []).forEach((ep) => {
        const epId = `ep-${ser.id}-${ep.episodeNumber}`;
        if (!byId.has(epId) && ep.draft) {
          byId.set(epId, {
            id: epId,
            title: ep.title || `Episode ${ep.episodeNumber}`,
            episodeNumber: ep.episodeNumber,
            seriesId: ser.id,
            seriesTitle: ser.title,
            format: ser.format,
            delivery: "series",
            targetDurationSec: ep.draft.targetDurationSec || 45,
            summary: ep.summary || ep.payoff || "",
            scriptText: draftText(ep.draft),
            draft: ep.draft,
            continuity: ep.draft.continuity || ser.continuity,
            createdAt: ep.updatedAt,
            updatedAt: ep.updatedAt,
          });
        }
      });
    });
    return taggedScriptIds.map((id) => byId.get(id)).filter((x): x is SavedScriptItem => Boolean(x));
  }, [savedScripts, seriesList, taggedScriptIds]);

  const toggleTagScript = useCallback((id: string, label?: string) => {
    setTaggedScriptIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      setToast(
        exists
          ? `Removed ${label || "script"} from active recall.`
          : `Tagged ${label || "script"} — Z will recall this script & continuity in your next draft.`
      );
      setTimeout(() => setToast(""), 2800);
      return next;
    });
  }, []);

  const saveActiveScriptToVault = useCallback(() => {
    if (!activeDraft) return;
    const saved = upsertSavedScript(activeDraft);
    setTaggedScriptIds((prev) => (prev.includes(saved.id) ? prev : [...prev, saved.id]));
    setToast(
      saved.episodeNumber
        ? `Saved Episode ${saved.episodeNumber} ("${saved.title}") & tagged for recall.`
        : `Saved "${saved.title}" to Right Vault & tagged for recall.`
    );
    setTimeout(() => setToast(""), 2800);
  }, [activeDraft, upsertSavedScript]);

  const loadSavedScript = useCallback(
    (item: SavedScriptItem) => {
      const parsed = readDraft(item.draft, item.title, item.targetDurationSec || scriptLength);
      if (!parsed) return;
      setStoryMode("direct");
      setStandaloneDraft(parsed);
      if (item.episodeNumber) {
        setEpisodeNumber(item.episodeNumber);
        setFilmDelivery("series");
      }
      if (item.seriesId) setActiveSeriesId(item.seriesId);
      if (item.seriesTitle) setSeriesTitle(item.seriesTitle);
      if (parsed.scenes?.length) setDraftView("storyboard");
      setToast(`Loaded "${item.title}" into the Script Board.`);
      setTimeout(() => setToast(""), 2400);
    },
    [scriptLength]
  );

  const deleteSavedScript = useCallback((id: string) => {
    setSavedScripts((prev) => prev.filter((s) => s.id !== id));
    setTaggedScriptIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const planNextEpisode = useCallback(
    (targetEpNumber?: number) => {
      const nextEp = targetEpNumber ?? episodeNumber + 1;
      if (activeDraft) {
        const savedCurrent = upsertSavedScript(activeDraft, {
          episodeNumber,
          delivery: "series",
        });
        setTaggedScriptIds((prev) => (prev.includes(savedCurrent.id) ? prev : [...prev, savedCurrent.id]));
      }
      setAgentTemplateState("film-writer");
      setFilmDelivery("series");
      setEpisodeNumber(nextEp);
      if (nextEp > totalPlannedEpisodes) {
        setTotalPlannedEpisodes(nextEp);
      }
      setStoryMode("direct");
      setToast(
        `Planning Episode ${nextEp} of ${Math.max(totalPlannedEpisodes, nextEp)} — Episode ${episodeNumber} is tagged so Z recalls its canon & script.`
      );
      setTimeout(() => setToast(""), 3400);
    },
    [activeDraft, episodeNumber, totalPlannedEpisodes, upsertSavedScript]
  );

  const selectSeries = useCallback((series: SeriesProject | null) => {
    if (!series) {
      setActiveSeriesId(null);
      return;
    }
    setActiveSeriesId(series.id);
    setSeriesTitle(series.title);
    setFilmFormat(series.format || "film");
    setFilmDelivery("series");
    setFilmGenre(series.genre || "Drama");
    setSeriesEngine(series.storyEngine || "");
    if (series.totalPlannedEpisodes) setTotalPlannedEpisodes(series.totalPlannedEpisodes);
    const nextEpNum = (series.episodes?.length || 0) + 1;
    setEpisodeNumber(nextEpNum);
  }, []);

  const selectSeriesEpisode = useCallback((series: SeriesProject, epNum: number) => {
    setActiveSeriesId(series.id);
    setSeriesTitle(series.title);
    setFilmFormat(series.format || "film");
    setFilmDelivery("series");
    if (series.totalPlannedEpisodes) setTotalPlannedEpisodes(series.totalPlannedEpisodes);
    setEpisodeNumber(epNum);
    const ep = series.episodes?.find((e) => Number(e.episodeNumber) === Number(epNum));
    if (ep?.draft) {
      const parsed = readDraft(ep.draft, ep.title, ep.draft.targetDurationSec || scriptLength);
      if (parsed) {
        setStoryMode("direct");
        setStandaloneDraft(parsed);
        setDraftView("film");
      }
    }
  }, [scriptLength]);

  const requestScript = useCallback(
    async (
      memory: MemoryBankItem | null,
      instruction = "",
      existing?: ScriptDraft | null,
      directStory = ""
    ) => {
      setScriptError("");
      if (!ensureSignedInOrRedirect({ returnTab: "edits" })) {
        throw new Error("Please sign in to generate a script.");
      }
      if (!canAfford("script_brain_gen")) {
        const msg = "Insufficient Shorts credits (1⚡ required to generate a script).";
        setScriptError(msg);
        throw new Error(msg);
      }
      const spendRes = await spend("script_brain_gen");
      if (!spendRes?.success) {
        const msg = "Could not deduct Shorts credits. Please sign in or top up.";
        setScriptError(msg);
        throw new Error(msg);
      }

      const controller = new AbortController();
      scriptAbortRef.current = controller;
      let timedOut = false;
      const timeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 140_000);
      let response: Response;
      try {
        const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
        const authHeaders: Record<string, string> = session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : {};
        response = await fetch(getApiUrl(`/api/script-brain?userId=${encodeURIComponent(userId)}`), {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-user-id": userId, ...authHeaders },
          signal: controller.signal,
          body: JSON.stringify({
            userId,
            userName: brain.virtualYou.userName,
            targetSeconds: scriptLength,
            target_duration_seconds: scriptLength,
            template: agentTemplate,
            agentTemplate,
            skill: agentTemplate === "film-writer" ? "film-storyteller" : "creator-voice",
            format: agentTemplate === "film-writer" ? filmFormat : undefined,
            delivery: agentTemplate === "film-writer" ? filmDelivery : undefined,
            deliverable: agentTemplate === "film-writer" ? filmDeliverable : undefined,
            operation: agentTemplate === "film-writer" ? filmOperation : undefined,
            language: agentTemplate === "film-writer" ? filmLanguage : undefined,
            genre: agentTemplate === "film-writer" ? filmGenre : undefined,
            episodeNumber:
              (agentTemplate === "film-writer" && filmDelivery === "series") || filmDelivery === "series"
                ? episodeNumber
                : undefined,
            totalPlannedEpisodes,
            seriesId: agentTemplate === "film-writer" && filmDelivery === "series" ? activeSeriesId : undefined,
            seriesTitle: agentTemplate === "film-writer" && filmDelivery === "series" ? seriesTitle : undefined,
            storyEngine: agentTemplate === "film-writer" && filmDelivery === "series" ? seriesEngine : undefined,
            continuity: agentTemplate === "film-writer" && filmDelivery === "series" ? activeSeries?.continuity : undefined,
            recalledScripts: recalledScripts.map((rs) => ({
              id: rs.id,
              title: rs.title,
              episodeNumber: rs.episodeNumber,
              seriesTitle: rs.seriesTitle,
              summary: rs.summary,
              scriptText: rs.scriptText,
              continuity: rs.continuity,
            })),
            storyMode: memory ? "memory" : "direct",
            storyIdea: memory
              ? [memory.title, memory.story, memory.reelHookIdea].filter(Boolean).join("\n\n")
              : directStory,
            memoriesSummary: memory
              ? memories.map((item) => `${item.title}: ${item.story}`).join("\n\n")
              : "",
            instagramTaste: savedReels
              .map((reel) =>
                [reel.detectedFormat, reel.hookPattern, reel.inputUrlOrNote]
                  .filter(Boolean)
                  .join(" — ")
              )
              .join("\n"),
            creatorVoice: {
              voiceCadence: brain.virtualYou.voiceCadence,
              thinkingStyle: brain.virtualYou.thinkingStyle,
              signaturePhrases: brain.virtualYou.signaturePhrases,
              preferredFormat: brain.virtualYou.preferredFormat,
              brandIdentity: brain.brandProfile,
              emotion: memory?.emotionTone,
            },
            userInstruction: instruction,
            currentScript: existing
              ? {
                  title: existing.title,
                  beats: existing.beats,
                  scenes: existing.scenes,
                  characters: existing.characters,
                  structure: existing.structure,
                  continuity: existing.continuity,
                  claims: existing.claims,
                  targetDurationSec: existing.targetDurationSec,
                  formatInfluence: existing.formatInfluence,
                }
              : undefined,
          }),
        });
      } catch (error: any) {
        await refund("script_brain_gen");
        if (controller.signal.aborted)
          throw new Error(
            timedOut
              ? "Z took too long to finish this draft. Your story is still saved; please retry."
              : "Script writing was cancelled."
          );
        throw error;
      } finally {
        clearTimeout(timeout);
        if (scriptAbortRef.current === controller) scriptAbortRef.current = null;
      }
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success) {
        await refund("script_brain_gen");
        throw new Error(
          payload?.error || "Z could not create the script. Check the model API setup and retry."
        );
      }
      if (payload.series) {
        setActiveSeriesId(payload.series.id);
        setSeriesList((prev) => {
          const filtered = prev.filter((s) => s.id !== payload.series.id);
          return [payload.series, ...filtered];
        });
      }
      const next = readDraft(payload.data, memory?.title || seriesTitle || "A story from today", scriptLength);
      if (!next) throw new Error("Z returned an empty script. Try generating again.");
      if (agentTemplate === "film-writer" && next.scenes?.length) {
        setDraftView("storyboard");
      }
      // Auto-save generated episode/script to the Right Rail Vault so it is immediately available for recall
      upsertSavedScript(next, {
        seriesId: payload.series?.id || activeSeriesId,
        seriesTitle: payload.series?.title || seriesTitle,
        episodeNumber: filmDelivery === "series" ? episodeNumber : undefined,
        delivery: filmDelivery,
        format: filmFormat,
      });
      if (memory) {
        setDrafts((previous) => ({ ...previous, [memory.id]: next }));
        setLockedDrafts((previous) => ({ ...previous, [memory.id]: false }));
      } else {
        setStandaloneDraft(next);
        setStandaloneLocked(false);
      }
      return next;
    },
    [
      userId,
      brain.virtualYou,
      brain.brandProfile,
      memories,
      savedReels,
      scriptLength,
      agentTemplate,
      filmFormat,
      filmDelivery,
      filmDeliverable,
      filmOperation,
      filmLanguage,
      filmGenre,
      episodeNumber,
      totalPlannedEpisodes,
      activeSeriesId,
      seriesTitle,
      seriesEngine,
      activeSeries,
      recalledScripts,
      upsertSavedScript,
    ]
  );

  const requestMemoryDraftOnce = useCallback(
    (memory: MemoryBankItem, instruction = "") => {
      const pending = pendingMemoryDraftsRef.current.get(memory.id);
      if (pending) return pending;
      const draftRequest = requestScript(memory, instruction).finally(() => {
        pendingMemoryDraftsRef.current.delete(memory.id);
      });
      pendingMemoryDraftsRef.current.set(memory.id, draftRequest);
      return draftRequest;
    },
    [requestScript]
  );

  const generateScript = useCallback(async () => {
    const directTopic = standaloneStory.trim() || message.trim() || seriesTitle.trim() || seriesEngine.trim();
    if (
      loadingScript ||
      (storyMode === "memory" && !activeMemory) ||
      (storyMode === "direct" && !directTopic)
    )
      return;
    setLoadingScript(true);
    try {
      const instruction =
        agentTemplate === "film-writer"
          ? `Develop and write a ${filmDeliverable} for a ${filmDelivery} ${filmFormat}${filmDelivery === "series" ? ` (Episode ${episodeNumber}${seriesTitle ? ` of "${seriesTitle}"` : ""})` : ""} near ${scriptLength} seconds in ${filmLanguage}. Follow the film-storyteller skill contract.`
          : `Write a fresh complete spoken storytelling script near ${scriptLength} seconds. Keep every personal detail grounded in the supplied source.`;
      const next = await requestScript(
        storyMode === "memory" ? activeMemory : null,
        instruction,
        storyMode === "direct" ? standaloneDraft : undefined,
        storyMode === "direct" ? directTopic : ""
      );
      setChat([
        {
          role: "z",
          text:
            next.directorNote ||
            (storyMode === "memory"
              ? `I shaped “${activeMemory?.title}” into a spoken script from your saved memory. Tell me what to change, and I’ll revise it here.`
              : "I shaped your spoken account into a story. Tell me what still needs to sound more like you."),
        },
      ]);
    } catch (error: any) {
      setScriptError(error?.message || "Could not create the script.");
    } finally {
      setLoadingScript(false);
    }
  }, [
    activeMemory,
    agentTemplate,
    episodeNumber,
    filmDeliverable,
    filmDelivery,
    filmFormat,
    filmLanguage,
    loadingScript,
    message,
    requestScript,
    scriptLength,
    seriesEngine,
    seriesTitle,
    storyMode,
    standaloneStory,
    standaloneDraft,
  ]);

  useEffect(() => {
    if (!draftsReady || storyMode !== "memory" || !activeMemory) return;
    if (drafts[activeMemory.id]) {
      setLoadingScript(false);
      setChat([
        {
          role: "z",
          text: `Your saved draft for “${activeMemory.title}” is ready. Tell me what you want to reshape.`,
        },
      ]);
      return;
    }
    let cancelled = false;
    setLoadingScript(true);
    requestMemoryDraftOnce(
      activeMemory,
      initialTopicFromYou ? `Use this as the creative focus: ${initialTopicFromYou}` : ""
    )
      .then((next) => {
        if (!cancelled) {
          setChat([
            {
              role: "z",
              text:
                next.directorNote ||
                `I’ve started with “${activeMemory.title}”. This draft stays grounded in the memory you saved.`,
            },
          ]);
        }
      })
      .catch((error: any) => {
        if (!cancelled) setScriptError(error?.message || "Could not create the script.");
      })
      .finally(() => {
        if (!cancelled) setLoadingScript(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    activeMemory?.id,
    activeMemory?.title,
    draftsReady,
    initialTopicFromYou,
    requestMemoryDraftOnce,
    storyMode,
  ]);

  const selectMemory = (memory: MemoryBankItem) => {
    setStoryMode("memory");
    setSelectedId(memory.id);
    if (
      drafts[memory.id]?.targetDurationSec &&
      scriptLengthOptions.includes(drafts[memory.id].targetDurationSec as ScriptLength)
    )
      setScriptLength(drafts[memory.id].targetDurationSec as ScriptLength);
    setDraftView("storyboard");
    setScriptError("");
    setChat([]);
    if (drafts[memory.id]) {
      setChat([
        {
          role: "z",
          text: `We’re back with “${memory.title}”. The saved draft is ready; tell me what you want to reshape.`,
        },
      ]);
    } else if (pendingMemoryDraftsRef.current.has(memory.id)) {
      setChat([
        {
          role: "z",
          text: `Z is already shaping “${memory.title}”. This first draft will be saved to that memory so you can reopen it without another model call.`,
        },
      ]);
    }
  };

  const sendToZ = async (instruction = message, formatInfluence?: ScriptFormatInfluence) => {
    const clean = instruction.trim();
    if (
      !clean ||
      chatLoading ||
      (storyMode === "memory" && (!activeMemory || loadingScript || !activeDraft))
    )
      return;
    setMessage("");
    if (storyMode === "memory" && activeMemory)
      setLockedDrafts((previous) => ({ ...previous, [activeMemory.id]: false }));
    else setStandaloneLocked(false);
    setChat((items) => [...items, { role: "you", text: clean }]);
    setChatLoading(true);
    try {
      if (storyMode === "direct") {
        const current = standaloneDraft;
        const source = current ? standaloneStory || clean : clean;
        if (!current) setStandaloneStory(clean);
        const promptInstruction = current
          ? clean
          : `Turn this rough spoken account into a complete, emotionally honest storytelling script. Keep the creator's real details and natural voice. Spoken account: ${clean}`;
        const next = await requestScript(null, promptInstruction, current, source);
        setChat((items) => [
          ...items,
          {
            role: "z",
            text:
              next.directorNote ||
              (current
                ? "I reshaped the story with your direction. Tell me what still feels unlike you."
                : "I turned what you just told me into a story-led script. Read it and tell me what to adjust."),
          },
        ]);
      } else if (activeMemory) {
        const current = activeDraft;
        if (!current)
          throw new Error("Z is still preparing this memory’s first draft. Try again once it appears.");
        const drafted = await requestScript(activeMemory, clean, current);
        const next = {
          ...drafted,
          formatInfluence: formatInfluence || drafted.formatInfluence || current.formatInfluence,
        };
        setDrafts((previous) => ({ ...previous, [activeMemory.id]: next }));
        setChat((items) => [
          ...items,
          {
            role: "z",
            text:
              next.directorNote ||
              "I revised the script using your direction. Read it through and tell me if a line still doesn’t sound like you.",
          },
        ]);
      }
    } catch (error: any) {
      setChat((items) => [
        ...items,
        { role: "z", text: error?.message || "I couldn’t update the script just now." },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const toggleVoiceInput = async () => {
    const recorder = voiceRecorderRef.current;
    if (recorder && recorder.state === "recording") {
      recorder.stop();
      try {
        speechRecognitionRef.current?.stop();
      } catch {
        // Stop handled
      }
      setVoiceCapturing(false);
      return;
    }
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setToast("Voice input needs a browser with microphone recording support.");
      setTimeout(() => setToast(""), 3200);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const voiceTakeId = ++voiceTakeIdRef.current;
      voiceStreamRef.current = stream;
      voiceChunksRef.current = [];
      setLiveTranscript("");
      liveTranscriptRef.current = "";
      setLastDictation("");
      setPendingTranscript("");
      setTranscriptExpanded(true);
      const speechWindow = window as typeof window & {
        SpeechRecognition?: new () => any;
        webkitSpeechRecognition?: new () => any;
      };
      const SpeechRecognition =
        speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
      setLivePreviewSupported(Boolean(SpeechRecognition));
      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognition.lang = "en-IN";
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.onresult = (event: any) => {
            const words = Array.from(event.results as ArrayLike<any>)
              .map((result: any) => result?.[0]?.transcript || "")
              .filter(Boolean)
              .join(" ")
              .trim();
            if (words) {
              liveTranscriptRef.current = words;
              setLiveTranscript(words);
            }
          };
          recognition.onerror = () => {
            // Whisper endpoint fallback
          };
          recognition.start();
          speechRecognitionRef.current = recognition;
        } catch {
          speechRecognitionRef.current = null;
          setLivePreviewSupported(false);
        }
      }
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) =>
        MediaRecorder.isTypeSupported(type)
      );
      const voiceRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      voiceRecorderRef.current = voiceRecorder;
      voiceRecorder.ondataavailable = (event) => {
        if (event.data.size) voiceChunksRef.current.push(event.data);
      };
      voiceRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        voiceStreamRef.current = null;
        if (voiceRecorderRef.current === voiceRecorder) voiceRecorderRef.current = null;
        setVoiceCapturing(false);
        if (voiceTakeIdRef.current !== voiceTakeId) return;
        const audioBlob = new Blob(voiceChunksRef.current, {
          type: voiceRecorder.mimeType || "audio/webm",
        });
        if (!audioBlob.size) return;
        setVoiceTranscribing(true);
        const abortController = new AbortController();
        transcribeAbortRef.current = abortController;
        try {
          const form = new FormData();
          const audioExtension = audioBlob.type.includes("mp4")
            ? "mp4"
            : audioBlob.type.includes("ogg")
            ? "ogg"
            : "webm";
          form.append(
            "audio",
            new File([audioBlob], `script-voice.${audioExtension}`, { type: audioBlob.type })
          );
          const response = await fetch("/api/script-brain/transcribe", {
            method: "POST",
            body: form,
            signal: abortController.signal,
          });
          if (voiceTakeIdRef.current !== voiceTakeId) return;
          const result = await response.json().catch(() => null);
          if (!response.ok || !result?.success || !result.transcript)
            throw new Error(result?.error || "Voice transcription failed.");
          const transcript = String(result.transcript).trim();
          liveTranscriptRef.current = transcript;
          setLastDictation(transcript);
          setPendingTranscript(transcript);
          setLiveTranscript(transcript);
          setTranscriptExpanded(false);
        } catch (error: any) {
          if (abortController.signal.aborted || voiceTakeIdRef.current !== voiceTakeId) return;
          const browserTranscript = liveTranscriptRef.current.trim();
          if (browserTranscript) {
            setLastDictation(browserTranscript);
            setPendingTranscript(browserTranscript);
            setLiveTranscript(browserTranscript);
            setTranscriptExpanded(false);
            setToast("Final voice check failed. Review the live transcript before using it.");
          } else {
            setToast(error?.message || "Voice transcription failed. You can type your direction instead.");
          }
        } finally {
          if (transcribeAbortRef.current === abortController) transcribeAbortRef.current = null;
          if (voiceTakeIdRef.current === voiceTakeId) setVoiceTranscribing(false);
          setTimeout(() => setToast(""), 3600);
        }
      };
      voiceRecorder.start();
      setVoiceCapturing(true);
    } catch {
      setToast("Allow microphone access to speak a story or script change.");
      setTimeout(() => setToast(""), 3200);
    }
  };

  const cancelVoiceInput = () => {
    voiceTakeIdRef.current += 1;
    transcribeAbortRef.current?.abort();
    transcribeAbortRef.current = null;
    if (voiceRecorderRef.current?.state === "recording") voiceRecorderRef.current.stop();
    try {
      speechRecognitionRef.current?.stop();
    } catch {
      // Stopped
    }
    voiceStreamRef.current?.getTracks().forEach((track) => track.stop());
    voiceStreamRef.current = null;
    voiceRecorderRef.current = null;
    voiceChunksRef.current = [];
    liveTranscriptRef.current = "";
    setVoiceCapturing(false);
    setVoiceTranscribing(false);
    setLiveTranscript("");
    setLastDictation("");
    setPendingTranscript("");
    setTranscriptExpanded(false);
    setToast("Voice note discarded.");
    setTimeout(() => setToast(""), 2400);
  };

  const useVoiceTranscript = () => {
    const transcript = pendingTranscript.trim();
    if (!transcript || chatLoading) return;
    setPendingTranscript("");
    setToast("");
    void sendToZ(transcript);
  };

  const cancelScriptRequest = () => {
    scriptAbortRef.current?.abort();
    scriptAbortRef.current = null;
    setLoadingScript(false);
    setChatLoading(false);
  };

  const completeRewrite = () => {
    void sendToZ(
      `Completely rewrite the whole script from beginning to end. Keep the selected target length of ${scriptLength} seconds. Use my selected memory, voice, and any saved format structure. Replace the wording and arc rather than making small edits. Sound like a person speaking naturally; do not repeat generic slogans.`
    );
  };

  const reuseReelFormat = (reel: (typeof savedReels)[number]) => {
    if (!activeMemory) return;
    if (storyMode !== "memory") {
      setStoryMode("memory");
      setToast("Select a memory to adapt this saved format to.");
      setTimeout(() => setToast(""), 3000);
      return;
    }
    void sendToZ(
      `Use the structure of this saved Reel reference for my selected memory, ${activeMemory.title}: creator style ${reel.creatorStyle}; format ${reel.detectedFormat}; hook pattern ${reel.hookPattern}; pacing ${reel.pacingBpm}. Write a fresh version grounded only in my memory and voice. Borrow the structure, never the creator's wording or personal details. Do not say this reference is viral unless its performance evidence is supplied.`,
      {
        creatorStyle: reel.creatorStyle,
        detectedFormat: reel.detectedFormat,
        hookPattern: reel.hookPattern,
        pacingBpm: reel.pacingBpm,
        source: reel.inputUrlOrNote,
      }
    );
  };

  // Training: how many of the creator's own scripts Z has learned from (per-user in R2).
  const refreshTrainingCount = useCallback(async () => {
    try {
      const r = await fetch(`/api/script-training?userId=${encodeURIComponent(userId)}`, {
        headers: { "x-user-id": userId },
      });
      const j = await r.json();
      if (j.success) setTrainingCount((j.examples?.length || 0) + (j.docs?.length || 0));
    } catch { /* server offline */ }
  }, [userId]);
  useEffect(() => { void refreshTrainingCount(); }, [refreshTrainingCount, trainPanelOpen]);

  // The creator hand-edited the script: save the edit as a lesson, keep their version.
  const teachFromEditedScript = useCallback(async (editedText: string) => {
    const draft = storyMode === "direct" ? standaloneDraft : activeDraft;
    if (!draft) return;
    const before = draftText(draft);
    const after = editedText.trim();
    if (!after || after === before.trim()) return;
    const paragraphs = after.split(/\n{2,}|\n/).map(s => s.trim()).filter(Boolean);
    const total = draft.targetDurationSec || scriptLength;
    const per = Math.max(2, Math.round(total / Math.max(1, paragraphs.length)));
    const beats = paragraphs.map((spokenLine, i) => ({
      phase: draft.beats[i]?.phase || (i === 0 ? "Hook" : i === paragraphs.length - 1 ? "Your move" : `Beat ${i + 1}`),
      spokenLine,
      deliveryCue: draft.beats[i]?.deliveryCue || "",
      visualCutaway: draft.beats[i]?.visualCutaway || "",
      durationSec: draft.beats[i]?.durationSec || per,
    }));
    const next = { ...draft, beats };
    if (storyMode === "direct") setStandaloneDraft(next);
    else if (activeMemory) setDrafts(prev => ({ ...prev, [activeMemory.id]: next }));
    upsertSavedScript(next);
    try {
      await fetch(`/api/script-training/lessons?userId=${encodeURIComponent(userId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-id": userId },
        body: JSON.stringify({ userId, before, after }),
      });
      await fetch(`/api/script-training/examples?userId=${encodeURIComponent(userId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-id": userId },
        body: JSON.stringify({ userId, title: `${draft.title} (my approved edit)`, script: after }),
      });
      void refreshTrainingCount();
      setToast("Saved. Z learned from your edit — next scripts will sound more like this.");
    } catch {
      setToast("Your edit is saved here. Z could not sync the lesson (server offline).");
    }
    setTimeout(() => setToast(""), 3400);
  }, [activeDraft, activeMemory, scriptLength, standaloneDraft, storyMode, refreshTrainingCount, upsertSavedScript, userId]);

  const copyScript = async () => {
    if (!activeDraft) return;
    await navigator.clipboard?.writeText(draftText(activeDraft));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const toggleScriptLock = () => {
    if (!activeDraft) return;
    const nextLocked = !scriptLocked;
    if (nextLocked) {
      const savedItem = upsertSavedScript(activeDraft);
      setTaggedScriptIds((prev) => (prev.includes(savedItem.id) ? prev : [...prev, savedItem.id]));
      const fullScript = draftText(activeDraft);
      const scope = storyMode === "direct" ? "direct" : activeMemory?.id || "memory";
      const finalizedScriptId = finalizedScriptKey(scope, activeDraft.title, fullScript);
      const alreadySaved = brain.memories.some(
        (memory) => memory.finalizedScriptId === finalizedScriptId
      );
      if (!alreadySaved) {
        let elapsed = 0;
        const fallbackBeatLength = Math.max(
          1,
          Math.round((activeDraft.targetDurationSec || scriptLength) / activeDraft.beats.length)
        );
        const scriptBeats = activeDraft.beats.map((beat, index) => {
          const durationSec = beat.durationSec || fallbackBeatLength;
          const start = elapsed;
          elapsed += durationSec;
          return {
            id: index + 1,
            label:
              index === 0 ? "HOOK" : index === activeDraft.beats.length - 1 ? "PAYOFF" : "TRANSFORM",
            range: `${start}-${elapsed}s`,
            text: beat.spokenLine,
            visual: beat.visualCutaway || "",
            motion: "",
            voice: beat.deliveryCue || "",
            coaching: beat.deliveryCue || "",
            durationSec,
          };
        });
        const category = storyMode === "memory" ? activeMemory?.category : undefined;
        addSpokenOrTypedMemory(fullScript, category, "text_chat", {
          finalizedScriptId,
          category,
          title: activeDraft.title,
          story: fullScript,
          zeeAnalysis:
            "Finalized in Script Room and saved to your story brain as the approved spoken version.",
          emotionTone: storyMode === "memory" ? activeMemory?.emotionTone : undefined,
          tags: ["final script", category || "personal"],
          reelHookIdea:
            activeDraft.hooks?.[0]?.hookText ||
            activeDraft.beats[0]?.spokenLine ||
            activeDraft.title,
          scriptBeats,
          durationLabel: `${activeDraft.targetDurationSec || scriptLength}s spoken script`,
        });
        setBrainFeedCount((count) => count + 1);
        setToast("Locked, saved to Right Vault & Story Brain.");
        setTimeout(() => setToast(""), 2800);
      } else {
        setToast("Locked & saved in Right Vault.");
        setTimeout(() => setToast(""), 2400);
      }
    }
    if (storyMode === "direct") setStandaloneLocked(nextLocked);
    else if (activeMemory)
      setLockedDrafts((previous) => ({ ...previous, [activeMemory.id]: nextLocked }));
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraReady(false);
  };

  const openRecording = async () => {
    if (!activeDraft) return;
    const sessionId = `script-${Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("")}`;
    mobileUploadHandledRef.current = false;
    setMobileSessionId(sessionId);
    setMobileLanIp("");
    setMobileStatus("waiting_for_mobile");
    setRecordingOpen(true);
    try {
      const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      const authHeaders: Record<string, string> = session?.access_token
        ? { Authorization: `Bearer ${session.access_token}` }
        : {};
      const response = await fetch(getApiUrl("/api/script-session"), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          sessionId,
          userName: brain.virtualYou.userName,
          title: activeDraft.title,
          beats: activeDraft.beats.map((beat, index) => ({
            id: index + 1,
            phase: beat.phase || `Beat ${index + 1}`,
            spokenLine: beat.spokenLine,
            deliveryCue: beat.deliveryCue || "",
            visualCutaway: beat.visualCutaway || "",
            durationSec: beat.durationSec || 4,
          })),
          status: "waiting_for_mobile",
          activeBeatIndex: 0,
          isPlaying: false,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success)
        throw new Error(payload?.error || "Could not start the phone recording session.");
      if (payload.lanIp) setMobileLanIp(payload.lanIp);
    } catch (error: any) {
      setToast(error?.message || "Could not connect to the phone recording session.");
      setTimeout(() => setToast(""), 3500);
    }
  };

  useEffect(() => {
    if (!recordingOpen || !mobileSessionId) return;
    let active = true;
    let polling = false;
    const syncPhoneTake = async () => {
      if (!active || polling || mobileUploadHandledRef.current) return;
      polling = true;
      try {
        const response = await fetch(
          `/api/script-session?sessionId=${encodeURIComponent(mobileSessionId)}`,
          { cache: "no-store" }
        );
        if (!response.ok) return;
        const payload = await response.json();
        if (payload.lanIp) setMobileLanIp(payload.lanIp);
        const session = payload.session;
        if (!session) return;
        setMobileStatus(session.status);
        if (session.status === "completed" && session.hasVideo) {
          if (session.takeStorage === "r2") {
            const pace = session.cuttingPace || "fast";
            const tmpl = session.templateId || "storyExplainer";
            window.location.assign(
              `/edits?tab=edit&stored=1&phoneTake=${encodeURIComponent(mobileSessionId)}&pace=${encodeURIComponent(pace)}&template=${encodeURIComponent(tmpl)}&autoStart=1`
            );
            return;
          }
          const mediaResponse = await fetch(
            `/api/script-session?sessionId=${encodeURIComponent(mobileSessionId)}&media=1`,
            { cache: "no-store" }
          );
          if (!mediaResponse.ok)
            throw new Error(
              "The phone take was sent, but could not be downloaded to this device."
            );
          const blob = await mediaResponse.blob();
          const file = new File(
            [blob],
            session.videoFileName || `phone-take-${Date.now()}.webm`,
            { type: blob.type || session.videoType || "video/webm" }
          );
          mobileUploadHandledRef.current = true;
          const fullScript = draftText(activeDraft);
          stopCamera();
          setRecordingOpen(false);
          setMobileStatus("completed");
          if (onCompleteRecordingToStudio)
            onCompleteRecordingToStudio(
              file,
              fullScript,
              activeDraft?.title || activeMemory?.title || "Script take",
              session.takeSeconds
            );
          else setToast("Phone take received. It is ready to send to Edit.");
        }
      } catch (error: any) {
        if (active) {
          setToast(error?.message || "Could not receive the phone recording.");
          setTimeout(() => setToast(""), 3500);
        }
      } finally {
        polling = false;
      }
    };
    void syncPhoneTake();
    const timer = setInterval(syncPhoneTake, 900);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [activeDraft, activeMemory?.title, mobileSessionId, onCompleteRecordingToStudio, recordingOpen]);

  const enableCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraReady(true);
    } catch {
      setToast("Allow camera and microphone access to record a take.");
      setTimeout(() => setToast(""), 2800);
    }
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") return;
    const mimeType = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
    ].find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
      const file = new File([blob], `script-take-${Date.now()}.webm`, { type: blob.type });
      const fullScript = draftText(activeDraft);
      stopCamera();
      setRecordingOpen(false);
      onCompleteRecordingToStudio?.(
        file,
        fullScript,
        activeDraft?.title || activeMemory?.title || "Script take"
      );
    };
    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
    setRecordingSeconds(0);
    setTeleprompterAutoScroll(true);
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    setRecording(false);
  };

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setRecordingSeconds((seconds) => seconds + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (!recordingOpen) {
      setTeleprompterAutoScroll(false);
      return;
    }
    if (teleprompterScrollRef.current) teleprompterScrollRef.current.scrollTop = 0;
    setTeleprompterAutoScroll(true);
  }, [recordingOpen, activeDraft?.title]);

  useEffect(() => {
    const scrollArea = teleprompterScrollRef.current;
    if (!recordingOpen || !teleprompterAutoScroll || !scrollArea) return;

    let frameId = 0;
    let previousFrame = 0;
    const scrollFrame = (now: number) => {
      if (!previousFrame) previousFrame = now;
      const elapsedMs = Math.min(now - previousFrame, 64);
      previousFrame = now;
      scrollArea.scrollTop += (teleprompterSpeed * elapsedMs) / 1000;

      if (scrollArea.scrollTop + scrollArea.clientHeight >= scrollArea.scrollHeight - 1) {
        setTeleprompterAutoScroll(false);
        return;
      }
      frameId = window.requestAnimationFrame(scrollFrame);
    };

    frameId = window.requestAnimationFrame(scrollFrame);
    return () => window.cancelAnimationFrame(frameId);
  }, [recordingOpen, teleprompterAutoScroll, teleprompterSpeed, activeDraft]);

  useEffect(() => () => {
    stopCamera();
    voiceTakeIdRef.current += 1;
    transcribeAbortRef.current?.abort();
    if (voiceRecorderRef.current?.state === "recording") voiceRecorderRef.current.stop();
    try {
      speechRecognitionRef.current?.stop();
    } catch {
      // Stopped
    }
    voiceStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const formatDuration = useMemo(() => {
    return scriptWordCount
      ? `~${Math.max(1, Math.ceil((scriptWordCount / 145) * 60 * 1.12))}s spoken`
      : "Natural pace";
  }, [scriptWordCount]);

  return {
    memories,
    activeMemory,
    activeDraft,
    selectedId,
    storyMode,
    standaloneDraft,
    standaloneStory,
    standaloneLocked,
    scriptLocked,
    loadingScript,
    scriptError,
    chat,
    message,
    scriptLength,
    draftView,
    memoryRailOpen,
    inspirationRailOpen,
    voiceCapturing,
    voiceTranscribing,
    liveTranscript,
    lastDictation,
    pendingTranscript,
    livePreviewSupported,
    transcriptExpanded,
    chatLoading,
    workingSeconds,
    copied,
    recordingOpen,
    mobileSessionId,
    mobileLanIp,
    mobileStatus,
    mobileRecordUrl,
    instagramPlanOpen,
    trainPanelOpen,
    trainingCount,
    cameraReady,
    recording,
    recordingSeconds,
    teleprompterAutoScroll,
    teleprompterSpeed,
    toast,
    brainFeedCount,
    videoRef,
    teleprompterScrollRef,
    scriptWordCount,
    estimateWords,
    estimateSeconds,
    suggestedScriptLength,
    savedReels,
    zIsWorking,
    dictationActive,
    topPicks,
    hookOptions,
    activeCtas,
    railLayoutClass,
    formatDuration,
    hydrated,
    // Saved Scripts & Episode Recall Vault (Right Rail + R2 Sync)
    savedScripts,
    taggedScriptIds,
    recalledScripts,
    totalPlannedEpisodes,
    setTotalPlannedEpisodes,
    saveActiveScriptToVault,
    toggleTagScript,
    loadSavedScript,
    deleteSavedScript,
    planNextEpisode,
    // Film Writer (film-storyteller skill) state & actions
    agentTemplate,
    setAgentTemplate,
    filmFormat,
    setFilmFormat,
    filmDelivery,
    setFilmDelivery,
    filmDeliverable,
    setFilmDeliverable,
    filmOperation,
    setFilmOperation,
    filmLanguage,
    setFilmLanguage,
    filmGenre,
    setFilmGenre,
    episodeNumber,
    setEpisodeNumber,
    seriesTitle,
    setSeriesTitle,
    seriesEngine,
    setSeriesEngine,
    seriesList,
    activeSeriesId,
    activeSeries,
    selectSeries,
    selectSeriesEpisode,
    refreshSeries,
    // Actions
    selectMemory,
    setStoryMode,
    setMessage,
    setScriptLength,
    setDraftView,
    setMemoryRailOpen,
    setInspirationRailOpen,
    setInstagramPlanOpen,
    setTrainPanelOpen,
    teachFromEditedScript,
    setRecordingOpen,
    setTeleprompterAutoScroll,
    setTeleprompterSpeed,
    setPendingTranscript,
    setLastDictation,
    setToast,
    generateScript,
    sendToZ,
    toggleVoiceInput,
    cancelVoiceInput,
    useVoiceTranscript,
    cancelScriptRequest,
    completeRewrite,
    reuseReelFormat,
    copyScript,
    toggleScriptLock,
    stopCamera,
    openRecording,
    enableCamera,
    startRecording,
    stopRecording,
  };
}

