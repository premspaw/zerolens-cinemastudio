"use client";

import React from "react";
import { MessageSquare, Film } from "lucide-react";
import AppleDockNav from "./components/AppleDockNav";
import ZeeView from "./views/ZeeView";
import YouView from "./views/YouView";
import PostView from "./views/PostView";
import ScriptRoom from "./views/ScriptRoom";
import DirectorView from "./views/DirectorView";
import EditTableView from "./views/EditTableView";
import NewStudioReelModal from "./components/NewStudioReelModal";
import VideoExportModal from "./components/VideoExportModal";
import StudioMobileDrawer from "./components/StudioMobileDrawer";
import StudioHistorySidebar from "./components/StudioHistorySidebar";
import StudioChatStream from "./components/StudioChatStream";
import StudioInputConsole from "./components/StudioInputConsole";
import StudioPreviewSidebar from "./components/StudioPreviewSidebar";
import StudioMobilePreviewGalleryTab from "./components/StudioMobilePreviewGalleryTab";
import StudioCodeModal from "./components/StudioCodeModal";
import StudioDownloadNotification from "./components/StudioDownloadNotification";
import StudioCreditNotification from "./components/StudioCreditNotification";
import TemplateHouseModal from "./components/TemplateHouseModal";
import CapsuleMotionLabModal from "./components/CapsuleMotionLabModal";
import { useZeroEditsStudio } from "./hooks/useZeroEditsStudio";
import { PROMPT_SUGGESTIONS, TEMPLATES, type FormatType } from "./types";
import { useZeeBrain } from "./lib/zee-brain";
import { useAppStore } from "../../store";
import { getApiUrl } from "../../config/apiConfig";
import { loadPhoneTakeFromCache, deletePhoneTakeFromCache } from "./lib/phoneTakeCache";

export interface ZeroEditsPageProps {
  isPageVisible?: boolean;
}

export default function ZeroEditsPage({ isPageVisible = true }: ZeroEditsPageProps = {}) {
  const { recordPageActivity } = useZeeBrain();
  const studio = useZeroEditsStudio();
  const storeIsAdmin = useAppStore((s: any) => s.isAdmin);
  const storeIsMobileKeyboardOpen = useAppStore((s: any) => Boolean(s.isMobileKeyboardOpen));
  const userProfile = useAppStore((s: any) => s.userProfile);
  const userShorts = useAppStore((s: any) => s.userShorts);
  const [creditsHydrated, setCreditsHydrated] = React.useState(false);
  const isAdmin = Boolean(
    storeIsAdmin ||
      userProfile?.role === "admin" ||
      userProfile?.email === "premspaw@gmail.com"
  );
  React.useEffect(() => {
    const hasLoadedBalance =
      isAdmin ||
      Number(userShorts) > 0 ||
      (Boolean(userProfile?.id) &&
        (userProfile?.shorts_balance !== undefined || userProfile?.credits !== undefined));
    if (hasLoadedBalance) {
      setCreditsHydrated(true);
      return undefined;
    }
    const t = window.setTimeout(() => setCreditsHydrated(true), 2800);
    return () => window.clearTimeout(t);
  }, [isAdmin, userShorts, userProfile?.id, userProfile?.shorts_balance, userProfile?.credits]);

  React.useEffect(() => {
    if (!isAdmin && (studio.activeHeaderTab === "u" || studio.activeHeaderTab === "script")) {
      studio.setActiveHeaderTab("director");
    }
  }, [isAdmin, studio.activeHeaderTab, studio.setActiveHeaderTab]);

  const [phoneError, setPhoneError] = React.useState("");
  const [isImportingPhoneTake, setIsImportingPhoneTake] = React.useState(false);
  const [phoneImportBackground, setPhoneImportBackground] = React.useState(false);
  const [phoneImportProgress, setPhoneImportProgress] = React.useState<{
    loaded: number;
    total: number | null;
  } | null>(null);
  const [mobileEditTab, setMobileEditTab] = React.useState<"chat" | "preview">("chat");
  const [hasOpenedMobilePreview, setHasOpenedMobilePreview] = React.useState(false);
  const [isTemplateHouseOpen, setIsTemplateHouseOpen] = React.useState(false);
  const [isCapsuleLabOpen, setIsCapsuleLabOpen] = React.useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = React.useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true
  );
  const [mobileKeyboardViewport, setMobileKeyboardViewport] = React.useState<{
    open: boolean;
    top: number;
    height: number;
  }>({ open: false, top: 0, height: 0 });

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const syncViewport = () => setIsDesktopViewport(mq.matches);
    syncViewport();
    mq.addEventListener("change", syncViewport);
    return () => mq.removeEventListener("change", syncViewport);
  }, []);

  // Keep mobile prompt & script boxes cleanly above the on-screen virtual keyboard (iOS Safari + Android Chrome)
  React.useEffect(() => {
    if (typeof window === "undefined" || isDesktopViewport || !isPageVisible) {
      setMobileKeyboardViewport({ open: false, top: 0, height: 0 });
      return;
    }
    const vv = window.visualViewport;
    if (!vv) return;

    let baselineHeight = Math.max(window.innerHeight, vv.height);
    let wasOpen = false;
    let timers: number[] = [];

    const clearTimers = () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers = [];
    };

    const update = () => {
      const visibleHeight = Math.round(vv.height);
      const offsetTop = Math.max(0, Math.round(vv.offsetTop));
      const activeEl = document.activeElement;
      const isTextInputFocused =
        activeEl instanceof HTMLElement &&
        activeEl.matches(
          'textarea, input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), [contenteditable="true"]'
        );

      if (!isTextInputFocused || visibleHeight > baselineHeight) {
        baselineHeight = Math.max(window.innerHeight, visibleHeight);
      }

      const heightLoss = Math.max(0, baselineHeight - visibleHeight);
      const isOpen =
        isTextInputFocused &&
        (heightLoss > 90 || vv.height < window.innerHeight - 70);

      if (wasOpen && !isOpen) {
        wasOpen = false;
        setMobileKeyboardViewport({ open: false, top: 0, height: 0 });
        if (window.scrollY > 0 || offsetTop > 0) {
          window.scrollTo(0, 0);
        }
        return;
      }

      wasOpen = isOpen;

      setMobileKeyboardViewport((prev) => {
        if (!isOpen && !prev.open) return prev;
        if (prev.open === isOpen && prev.top === offsetTop && prev.height === visibleHeight) {
          return prev;
        }
        return isOpen
          ? { open: true, top: offsetTop, height: Math.max(240, visibleHeight) }
          : { open: false, top: 0, height: 0 };
      });
    };

    const handleFocusIn = () => {
      clearTimers();
      update();
      timers = [
        window.setTimeout(update, 140),
        window.setTimeout(update, 320),
      ];
    };
    const handleFocusOut = () => {
      clearTimers();
      timers = [
        window.setTimeout(update, 140),
        window.setTimeout(update, 300),
        window.setTimeout(update, 500),
      ];
    };

    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);
    update();

    return () => {
      clearTimers();
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, [isDesktopViewport, isPageVisible]);

  // Notify the user when a background animation/edit finishes while they are viewing another tab,
  // and guard against accidental browser reload while a generation is actively running.
  const wasGeneratingRef = React.useRef(false);
  const isBusyGenerating = Boolean(studio.isGenerating || studio.isGeneratingCode);

  React.useEffect(() => {
    useAppStore.setState({ isEditsBusyGenerating: isBusyGenerating });
    return () => {
      useAppStore.setState({ isEditsBusyGenerating: false });
    };
  }, [isBusyGenerating]);

  React.useEffect(() => {
    if (wasGeneratingRef.current && !isBusyGenerating && !isPageVisible) {
      useAppStore.getState().showToast?.(
        "Your animation is ready in AI Reel Editor!",
        "success"
      );
    }
    wasGeneratingRef.current = isBusyGenerating;
  }, [isBusyGenerating, isPageVisible]);

  React.useEffect(() => {
    if (!isBusyGenerating || typeof window === "undefined") return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isBusyGenerating]);

  React.useEffect(() => {
    if (mobileEditTab === "preview") {
      setHasOpenedMobilePreview(true);
    }
  }, [mobileEditTab]);

  // When a storyboard/chat action triggers mobile preview open, switch straight to the Preview & Gallery tab
  React.useEffect(() => {
    if (studio.isMobilePreviewOpen && studio.activeHeaderTab === "edit") {
      setHasOpenedMobilePreview(true);
      setMobileEditTab("preview");
      studio.setIsMobilePreviewOpen(false);
    }
  }, [studio.isMobilePreviewOpen, studio.activeHeaderTab, studio.setIsMobilePreviewOpen]);

  const normalizeEditPace = (val?: string | null): "fast" | "normal" | "slow" | undefined => {
    if (val === "fast" || val === "normal" || val === "slow") return val;
    return undefined;
  };
  const normalizeEditTemplate = (
    val?: string | null
  ): import("./types").AutoEditTemplateId | undefined => {
    if (
      val === "storyExplainer" ||
      val === "motion3d" ||
      val === "imageStory" ||
      val === "auto"
    ) {
      return val;
    }
    return undefined;
  };

  const applySessionMetadata = (
    fullScriptText: string,
    title: string,
    duration = 28,
    preferences?: { cuttingPace?: "fast" | "normal" | "slow"; templateId?: string }
  ) => {
    let storedPace: string | null = null;
    let storedTemplate: string | null = null;
    try {
      storedPace = sessionStorage.getItem("zeroLens.phoneTakePace");
      storedTemplate = sessionStorage.getItem("zeroLens.phoneTakeTemplate");
    } catch {}
    const resolvedPace = normalizeEditPace(preferences?.cuttingPace) || normalizeEditPace(storedPace) || "fast";
    const resolvedTemplate =
      normalizeEditTemplate(preferences?.templateId) ||
      normalizeEditTemplate(storedTemplate) ||
      "storyExplainer";

    studio.setEditVideoDuration(duration);
    studio.setEditScript(fullScriptText);
    studio.setShowEditScript(false);
    studio.setStudioMode("autoEdit");
    studio.setCuttingPace(resolvedPace);
    studio.setAutoEditTemplate(resolvedTemplate);
    studio.setInput(title);
    studio.setActiveHeaderTab("edit");
  };

  const openRecordedTake = (
    videoFile: File,
    fullScriptText: string,
    title: string,
    duration = 28,
    preferences?: { cuttingPace?: "fast" | "normal" | "slow"; templateId?: string; autoStart?: boolean }
  ) => {
    studio.phoneSourceRef.current = null;
    studio.editVideoFileRef.current = videoFile;
    studio.setEditVideoName(videoFile.name);
    applySessionMetadata(fullScriptText, title, duration, preferences);
    if (preferences?.autoStart !== false) {
      let storedPace: string | null = null;
      let storedTemplate: string | null = null;
      try {
        storedPace = sessionStorage.getItem("zeroLens.phoneTakePace");
        storedTemplate = sessionStorage.getItem("zeroLens.phoneTakeTemplate");
      } catch {}
      const resolvedPace =
        normalizeEditPace(preferences?.cuttingPace) || normalizeEditPace(storedPace) || "fast";
      const resolvedTemplate =
        normalizeEditTemplate(preferences?.templateId) ||
        normalizeEditTemplate(storedTemplate) ||
        "storyExplainer";
      const desktopKey = `desktop-phone-${Date.now()}`;
      try {
        sessionStorage.setItem("zeroLens.startPhoneEdit", desktopKey);
        sessionStorage.setItem("zeroLens.phoneTakeAutoStart", "1");
        sessionStorage.setItem("zeroLens.phoneTakePace", resolvedPace);
        sessionStorage.setItem("zeroLens.phoneTakeTemplate", resolvedTemplate);
      } catch {}
      setPendingAutoEdit({
        key: desktopKey,
        cuttingPace: resolvedPace,
        templateId: resolvedTemplate,
      });
    }
    recordPageActivity(
      "edit",
      "Edit • Video Studio",
      `Received recorded take "${videoFile.name}" from Teleprompter & Mobile Loop`,
      title
    );
  };
  const receive = React.useRef(openRecordedTake);
  receive.current = openRecordedTake;
  const [pendingAutoEdit, setPendingAutoEdit] = React.useState<{
    key: string;
    cuttingPace?: "fast" | "normal" | "slow";
    templateId?: import("./types").AutoEditTemplateId;
  } | null>(null);
  const applyMetaRef = React.useRef(applySessionMetadata);
  applyMetaRef.current = applySessionMetadata;

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("phoneTake") || sessionStorage.getItem("zeroLens.phoneTake");
    if (!id) return;
    const urlPace = params.get("pace");
    const urlTemplate = params.get("template");
    const urlAutoStart = params.get("autoStart");
    if (urlPace === "fast" || urlPace === "normal" || urlPace === "slow") {
      try { sessionStorage.setItem("zeroLens.phoneTakePace", urlPace); } catch {}
    }
    if (urlTemplate) {
      try { sessionStorage.setItem("zeroLens.phoneTakeTemplate", urlTemplate); } catch {}
    }
    if (urlAutoStart === "1") {
      try {
        sessionStorage.setItem("zeroLens.phoneTakeAutoStart", "1");
        sessionStorage.setItem("zeroLens.startPhoneEdit", id);
      } catch {}
    }
    if (params.has("phoneTake") && params.get("stored") !== "1") {
      window.history.replaceState({}, "", "/edits");
    }
    setIsImportingPhoneTake(true);
    setPhoneImportBackground(false);
    setPhoneImportProgress(null);
    setPhoneError("");
    studio.setActiveHeaderTab("edit");

    const controller = new AbortController();

    async function fetchWithTimeout(input: string, timeoutMs: number) {
      const timer = window.setTimeout(() => controller.abort(new Error("timeout")), timeoutMs);
      try {
        return await fetch(input, { signal: controller.signal, cache: "no-store" });
      } finally {
        window.clearTimeout(timer);
      }
    }

    async function readBlobWithProgress(res: Response): Promise<Blob> {
      const contentLengthHeader = res.headers.get("content-length");
      const total = contentLengthHeader ? Number(contentLengthHeader) : null;
      const validTotal = total && Number.isFinite(total) && total > 0 ? total : null;

      if (!res.body || typeof res.body.getReader !== "function") {
        return res.blob();
      }

      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let loaded = 0;
      setPhoneImportProgress({ loaded: 0, total: validTotal });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          loaded += value.byteLength;
          if (!controller.signal.aborted) {
            setPhoneImportProgress({ loaded, total: validTotal });
          }
        }
      }

      return new Blob(chunks as BlobPart[], {
        type: res.headers.get("content-type") || "video/webm",
      });
    }

    async function restore() {
      // Fast path: same-device IndexedDB handoff avoids re-downloading the video.
      const cached = params.get("stored") === "1" ? null : await loadPhoneTakeFromCache(id!);
      if (controller.signal.aborted) return;
      if (cached && cached.blob?.size) {
        const cachedFile = new File([cached.blob], cached.fileName || "phone-take.webm", {
          type: cached.mimeType || cached.blob.type || "video/webm",
        });
        const resolvedPace =
          normalizeEditPace(urlPace) || normalizeEditPace(cached.cuttingPace) || "fast";
        const resolvedTemplate =
          normalizeEditTemplate(urlTemplate) ||
          normalizeEditTemplate(cached.templateId) ||
          "storyExplainer";
        receive.current(
          cachedFile,
          cached.script,
          cached.title || "Live Reel Take",
          cached.duration || 28,
          { cuttingPace: resolvedPace, templateId: resolvedTemplate, autoStart: true }
        );
        sessionStorage.removeItem("zeroLens.phoneTake");
        void deletePhoneTakeFromCache(id!);
        if (window.location.search.includes("phoneTake=")) {
          window.history.replaceState({}, "", "/edits");
        }
        return;
      }

      const metaUrl = getApiUrl(`/api/script-session?sessionId=${encodeURIComponent(id!)}`);
      const metadataRes = await fetchWithTimeout(metaUrl, 15000);
      if (metadataRes.status === 404 || metadataRes.status === 410) {
        sessionStorage.removeItem("zeroLens.phoneTake");
        throw new Error("This teleprompter session expired or could not be found.");
      }
      if (!metadataRes.ok) {
        throw new Error("Could not load the phone take. Refresh to retry.");
      }

      const { session } = await metadataRes.json();
      if (controller.signal.aborted) return;

      const scriptText = (session?.beats || [])
        .map((b: { spokenLine: string }) => b.spokenLine)
        .join("\n");
      const takeTitle = session?.title || "Live Reel Take";
      const takeDuration = session?.takeSeconds || 28;
      const resolvedSessionPace =
        normalizeEditPace(urlPace) ||
        normalizeEditPace(session?.cuttingPace) ||
        normalizeEditPace(sessionStorage.getItem("zeroLens.phoneTakePace")) ||
        "fast";
      const resolvedSessionTemplate =
        normalizeEditTemplate(urlTemplate) ||
        normalizeEditTemplate(session?.templateId) ||
        normalizeEditTemplate(sessionStorage.getItem("zeroLens.phoneTakeTemplate")) ||
        "storyExplainer";
      const sessionPrefs = {
        cuttingPace: resolvedSessionPace,
        templateId: resolvedSessionTemplate,
      };
      try {
        sessionStorage.setItem("zeroLens.phoneTakePace", resolvedSessionPace);
        sessionStorage.setItem("zeroLens.phoneTakeTemplate", resolvedSessionTemplate);
      } catch {}

      // Sync script & studio state immediately while video streams in.
      applyMetaRef.current(scriptText, takeTitle, takeDuration, sessionPrefs);

      if (!session?.hasVideo) {
        sessionStorage.removeItem("zeroLens.phoneTake");
        return;
      }

      if (session.takeStorage === "r2") {
        const safeFileName = session.videoFileName || "phone-take.webm";
        studio.editVideoFileRef.current = null;
        studio.phoneSourceRef.current = { sessionId: id!, fileName: safeFileName };
        studio.setEditVideoName(safeFileName);
        setPendingAutoEdit({
          key: id!,
          cuttingPace: resolvedSessionPace,
          templateId: resolvedSessionTemplate,
        });
        sessionStorage.removeItem("zeroLens.phoneTake");
        void deletePhoneTakeFromCache(id!);
        if (window.location.search.includes("phoneTake=")) {
          window.history.replaceState({}, "", "/edits");
        }
        return;
      }
      if (cached) {
        const file = new File([cached.blob], cached.fileName || "phone-take.webm", { type: cached.mimeType || "video/webm" });
        receive.current(file, scriptText, takeTitle, takeDuration, { ...sessionPrefs, autoStart: true });
        sessionStorage.removeItem("zeroLens.phoneTake");
        void deletePhoneTakeFromCache(id!);
        return;
      }
      const mediaUrl = getApiUrl(`/api/script-session?sessionId=${encodeURIComponent(id!)}&media=1`);
      const mediaRes = await fetchWithTimeout(mediaUrl, 90000);
      if (!mediaRes.ok) {
        throw new Error("Could not download the recorded video. Refresh to retry.");
      }

      const blob = await readBlobWithProgress(mediaRes);
      if (controller.signal.aborted) return;

      const file = new File([blob], session.videoFileName || "phone-take.webm", {
        type: blob.type || session.videoType || "video/webm",
      });
      receive.current(file, scriptText, takeTitle, takeDuration, { ...sessionPrefs, autoStart: true });
      sessionStorage.removeItem("zeroLens.phoneTake");
    }

    restore()
      .catch((e) => {
        if (controller.signal.aborted) {
          if ((controller.signal.reason as Error | undefined)?.message === "timeout") {
            setPhoneError("Sync timed out while downloading the take. Please retry.");
          }
          return;
        }
        setPhoneError(e instanceof Error ? e.message : "Could not load the phone take.");
      })
      .finally(() => {
        if (!controller.signal.aborted || controller.signal.reason?.message === "timeout") {
          setIsImportingPhoneTake(false);
          setPhoneImportBackground(false);
          setPhoneImportProgress(null);
        }
      });

    return () => controller.abort();
  }, []);

  React.useEffect(() => {
    if (!pendingAutoEdit || studio.studioMode !== "autoEdit" || !studio.editVideoName) return;
    if (!creditsHydrated) return;
    if (studio.isGenerating || studio.isGeneratingCode) return;
    if (!studio.editVideoFileRef.current && !studio.phoneSourceRef.current) return;

    const chosenPace =
      pendingAutoEdit.cuttingPace ||
      normalizeEditPace(sessionStorage.getItem("zeroLens.phoneTakePace")) ||
      "fast";
    const chosenTemplate =
      pendingAutoEdit.templateId ||
      normalizeEditTemplate(sessionStorage.getItem("zeroLens.phoneTakeTemplate")) ||
      "storyExplainer";

    try {
      sessionStorage.removeItem("zeroLens.startPhoneEdit");
      sessionStorage.removeItem("zeroLens.phoneTakeAutoStart");
      sessionStorage.removeItem("zeroLens.phoneTakePace");
      sessionStorage.removeItem("zeroLens.phoneTakeTemplate");
    } catch {}
    setPendingAutoEdit(null);
    setPhoneError("");

    studio.setCuttingPace(chosenPace);
    studio.setAutoEditTemplate(chosenTemplate);
    void studio.handleSend(undefined, undefined, {
      cuttingPace: chosenPace,
      autoEditTemplate: chosenTemplate,
    });
  }, [
    pendingAutoEdit,
    creditsHydrated,
    studio.studioMode,
    studio.editVideoName,
    studio.isGenerating,
    studio.isGeneratingCode,
    studio.handleSend,
    studio.setCuttingPace,
    studio.setAutoEditTemplate,
    studio.editVideoFileRef,
    studio.phoneSourceRef,
  ]);

  const importPercent =
    phoneImportProgress?.total && phoneImportProgress.total > 0
      ? Math.min(100, Math.round((phoneImportProgress.loaded / phoneImportProgress.total) * 100))
      : null;

  const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

  const isFixedMobileStudio =
    studio.activeHeaderTab === "edit" ||
    studio.activeHeaderTab === "director" ||
    studio.activeHeaderTab === "table";

  return (
    <div
      suppressHydrationWarning
      className={`edits-studio-root w-full bg-[#0A0B0E] studio-ambient text-white antialiased overflow-x-clip selection:bg-[rgba(213,255,64,0.15)] selection:text-[#D5FF40] ${
        isFixedMobileStudio
          ? `fixed inset-x-0 top-0 ${
              mobileKeyboardViewport.open
                ? "bottom-auto"
                : storeIsMobileKeyboardOpen
                  ? "bottom-0"
                  : "bottom-[calc(58px+env(safe-area-inset-bottom,0px))]"
            } md:static md:h-[100dvh] overflow-hidden flex flex-col`
          : "min-h-dvh pb-[env(safe-area-inset-bottom)]"
      }`}
      style={
        isFixedMobileStudio && !isDesktopViewport && mobileKeyboardViewport.open
          ? {
              paddingTop: 0,
              top: `${mobileKeyboardViewport.top}px`,
              height: `${mobileKeyboardViewport.height}px`,
              bottom: "auto",
            }
          : { paddingTop: 0 }
      }
    >
      {phoneError && (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+76px)] inset-x-0 sm:left-auto sm:right-4 z-[100012] flex justify-center sm:justify-end px-3 sm:px-0 pointer-events-none">
          <div
            role="alert"
            className="pointer-events-auto inline-flex items-center gap-2 max-w-[min(92vw,330px)] rounded-full border border-rose-500/45 bg-[#120E14]/95 px-3 py-1.5 text-[11px] text-rose-100 shadow-[0_8px_24px_rgba(0,0,0,0.75)] backdrop-blur-xl"
          >
            <span className="mono rounded-full border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase text-rose-300 shrink-0">
              SYNC
            </span>
            <span className="truncate">{phoneError}</span>
            <button
              type="button"
              onClick={() => setPhoneError("")}
              className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-white/20 shrink-0 cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
      )}
      {isImportingPhoneTake && !phoneImportBackground && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[9998] flex items-center justify-center bg-[#0A0B0E]/80 backdrop-blur-md px-4"
        >
          <div className="w-full max-w-sm rounded-3xl border border-[#D5FF40]/35 bg-[#12141C] p-6 text-center shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D5FF40]/30 bg-[#D5FF40]/10">
              <Film className="h-7 w-7 animate-pulse text-[#D5FF40]" />
            </div>
            <h3 className="text-base font-bold text-white">
              Your video is on the way...
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#C0C2B8]">
              {importPercent !== null && phoneImportProgress?.total
                ? `Downloading take (${importPercent}% • ${formatMb(phoneImportProgress.loaded)} / ${formatMb(phoneImportProgress.total)})`
                : phoneImportProgress
                  ? `Downloading take (${formatMb(phoneImportProgress.loaded)})...`
                  : "Syncing your teleprompter take and script into ZeroEdits Studio."}
            </p>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              {importPercent !== null ? (
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#D5FF40] to-[#00FF87] transition-all duration-150"
                  style={{ width: `${importPercent}%` }}
                />
              ) : (
                <div className="h-full w-1/2 animate-[pulse_1.2s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-[#D5FF40] to-[#00FF87]" />
              )}
            </div>
            <button
              type="button"
              onClick={() => setPhoneImportBackground(true)}
              className="mt-4 inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white transition"
            >
              Continue in background
            </button>
          </div>
        </div>
      )}
      {isImportingPhoneTake && phoneImportBackground && (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+76px)] inset-x-0 sm:left-auto sm:right-4 z-[100012] flex justify-center sm:justify-end px-3 sm:px-0 pointer-events-none">
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto inline-flex items-center gap-2 max-w-[min(92vw,300px)] rounded-full border border-[#D5FF40]/40 bg-[#0E1119]/95 px-3 py-1.5 text-[11px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.75)] backdrop-blur-xl"
          >
            <Film className="h-3.5 w-3.5 animate-pulse text-[#D5FF40] shrink-0" />
            <span className="truncate">
              {importPercent !== null
                ? `Syncing take · ${importPercent}%`
                : phoneImportProgress
                  ? `Syncing · ${formatMb(phoneImportProgress.loaded)}`
                  : "Syncing take…"}
            </span>
          </div>
        </div>
      )}
      {/* Mobile Drawer */}
      <StudioMobileDrawer
        isOpen={studio.isMobileDrawerOpen}
        onClose={() => studio.setIsMobileDrawerOpen(false)}
        activeHeaderTab={studio.activeHeaderTab}
        onSelectTab={studio.setActiveHeaderTab}
        onNewReel={studio.handleNewReel}
        messages={studio.messages}
        activeMessage={studio.activeMessage || null}
        onSelectHistoryItem={studio.handleSelectHistoryItem}
        isAdmin={isAdmin}
      />

      {studio.activeHeaderTab !== "table" && (
        <div className="lg:fixed lg:inset-x-0 lg:top-[env(safe-area-inset-top,0px)] z-[9999] lg:flex lg:justify-center pointer-events-none">
          <AppleDockNav activeTab={studio.activeHeaderTab} onTabChange={studio.setActiveHeaderTab} isAdmin={isAdmin} />
        </div>
      )}

      {/* Main Viewport: Z vs U vs Script vs Edit vs Post */}
      {studio.activeHeaderTab === "z" ? (
        <div className="pt-14 lg:pt-12">
          <ZeeView
            isAdmin={isAdmin}
            onSwitchToTab={(tab) => {
              studio.setActiveHeaderTab(tab);
              recordPageActivity(
                tab,
                `Switched to ${tab.toUpperCase()}`,
                `Opened ${tab.toUpperCase()} stage from Zee Brain`
              );
            }}
            onNewReel={studio.handleNewReel}
            recentTopic={
              studio.activeMessage?.topic ||
              studio.activeMessage?.text ||
              studio.input
            }
            totalReelsCount={
              studio.messages.filter(
                (m) => m.role === "assistant" && (m.topic || m.beats)
              ).length
            }
          />
        </div>
      ) : isAdmin && studio.activeHeaderTab === "u" ? (
        <div className="pt-12">
          <YouView
            onSwitchToTab={(tab) => {
              studio.setActiveHeaderTab(tab);
              recordPageActivity(
                tab,
                `Switched to ${tab.toUpperCase()}`,
                `Navigated from You Memory Bank to ${tab.toUpperCase()}`
              );
            }}
            onSelectTopicForScript={(hookIdea, matchedFormat) => {
              studio.setInput(hookIdea);
              if (matchedFormat) {
                studio.setFormat(matchedFormat as FormatType);
              }
              recordPageActivity(
                "script",
                "Script • Story Bank",
                `Loaded personal memory hook: "${hookIdea.slice(0, 48)}..."`,
                hookIdea
              );
              studio.setActiveHeaderTab("script");
            }}
          />
        </div>
      ) : isAdmin && studio.activeHeaderTab === "script" ? (
        <div className="w-full max-w-[1600px] mx-auto px-0 pt-0 pb-0">
          <ScriptRoom
            initialTopicFromYou={studio.input}
            onSwitchToStudio={(fullScriptText, title) => {
              if (fullScriptText) {
                studio.setEditScript(fullScriptText);
                studio.setShowEditScript(true);
                studio.setInput(fullScriptText);
              }
              if (title) {
                recordPageActivity(
                  "script",
                  "Script • Story Bank",
                  `Locked script for "${title}"`,
                  title
                );
              }
              studio.setActiveHeaderTab("edit");
            }}
            onCompleteRecordingToStudio={openRecordedTake}
          />
        </div>
      ) : studio.activeHeaderTab === "director" ? (
        <div className="pt-0 w-full flex-1 min-h-0 overflow-hidden flex flex-col">
          <DirectorView
            initialScript={studio.editScript || studio.input}
            onCompleteRecordingToStudio={openRecordedTake}
            onSwitchToTab={studio.setActiveHeaderTab}
          />
        </div>
      ) : studio.activeHeaderTab === "table" ? (
        <EditTableView
          recentPipelineBRunId={
            studio.activeMessage?.pipelineBRunId ||
            studio.activeMessage?.editPlan?.runId ||
            studio.activeMessage?.videoUrl?.match(/\/api\/pipeline-b\/media\/([^/?#]+)/)?.[1] ||
            null
          }
          onTriggerDownload={studio.triggerUserDownload}
          onBackToStudio={() => studio.setActiveHeaderTab("edit")}
        />
      ) : studio.activeHeaderTab === "capsule" ? (
        <CapsuleMotionLabModal
          embeddedAsTab
          currentEditorVideoFile={studio.editVideoFileRef.current}
        />
      ) : studio.activeHeaderTab === "post" && !isAdmin ? (
        <div className="flex min-h-[calc(100dvh-2rem)] w-full items-center justify-center px-4 pt-16 pb-10">
          <div className="w-full max-w-lg rounded-[28px] border border-[#2A2E3D] bg-[#14161D]/95 p-8 text-center shadow-[0_24px_70px_rgba(0,0,0,0.55)]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5FF40]/35 bg-[#D5FF40]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[#D5FF40]">
              Coming Soon
            </span>
            <h2 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-white">
              Post &amp; Publish Hub
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#C0C2B8]">
              Direct multi-platform publishing, scheduled drops, and automated export presets are currently being polished and will be available soon.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => studio.setActiveHeaderTab("director")}
                className="rounded-xl bg-[#D5FF40] px-4 py-2.5 text-xs font-bold text-[#0A0B0E] transition hover:brightness-110"
              >
                Open Teleprompter
              </button>
              <button
                type="button"
                onClick={() => studio.setActiveHeaderTab("edit")}
                className="rounded-xl border border-[#2A2E3D] bg-[#191E2C] px-4 py-2.5 text-xs font-semibold text-white transition hover:border-[#D5FF40]/50"
              >
                Open Edit Studio
              </button>
            </div>
          </div>
        </div>
      ) : studio.activeHeaderTab === "post" ? (
        <div className="pt-12">
          <PostView
            onSwitchToTab={studio.setActiveHeaderTab}
            activeTopic={
              studio.activeMessage?.topic ||
              studio.activeMessage?.text ||
              studio.input
            }
            activeVideoUrl={
              studio.activeMessage?.audioStory?.finalVideoUrl ||
              studio.activeMessage?.videoUrl ||
              studio.activeMessage?.finalDownloadUrl
            }
            duration={
              studio.activeMessage?.audioStory?.duration ||
              studio.activeMessage?.editPlan?.cleanDuration ||
              33.5
            }
            onDownloadMp4={() => {
              if (studio.activeMessage?.audioStory) {
                if (studio.activeMessage.audioStory.finalVideoUrl) {
                  const baseUrl = studio.activeMessage.audioStory.finalVideoUrl;
                  const dlUrl = baseUrl.includes("?") ? `${baseUrl}&download=1` : `${baseUrl}?download=1`;
                  studio.triggerUserDownload(
                    dlUrl,
                    `${(
                      studio.activeMessage.audioStory.title || "Story_Reel"
                    ).replace(/[^a-zA-Z0-9_-]/g, "_")}.mp4`,
                    studio.activeMessage.audioStory.title
                  );
                } else {
                  studio.setActiveHeaderTab("edit");
                  setTimeout(() => {
                    window.dispatchEvent(
                      new CustomEvent("export-audio-story-mp4")
                    );
                  }, 300);
                }
              } else if (
                studio.activeMessage?.videoUrl ||
                studio.activeMessage?.finalDownloadUrl ||
                studio.activeMessage?.pipelineBRunId
              ) {
                window.dispatchEvent(
                  new CustomEvent("export-pipeline-b-mp4")
                );
              } else {
                studio.setIsExportModalOpen(true);
              }
            }}
          />
        </div>
      ) : (
        <>
          {/* Hidden Gallery File & Folder Inputs */}
          <input
            ref={studio.galleryFolderInputRef}
            type="file"
            multiple
            {...({ webkitdirectory: "", directory: "" } as any)}
            className="hidden"
            onChange={(e) => {
              studio.handleConnectGalleryFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={studio.galleryFilesInputRef}
            type="file"
            multiple
            accept="video/*,image/*"
            className="hidden"
            onChange={(e) => {
              studio.handleConnectGalleryFiles(e.target.files);
              e.target.value = "";
            }}
          />

          {/* Main Studio Viewport (Edit) */}
          <div className="mx-auto max-w-[1600px] w-full flex-1 min-h-0 h-full flex flex-col lg:flex-row overflow-hidden">
            {/* Left History Sidebar — mounted only on lg+ desktop viewports to avoid hidden mobile DOM/thumbnail overhead */}
            {isDesktopViewport && (
              <div className="hidden lg:block w-full shrink-0 lg:w-[180px] xl:w-[204px] h-full">
                <StudioHistorySidebar
                  onNewReel={studio.handleNewReel}
                  activeProject={studio.activeProject}
                  onNextSeriesEpisode={studio.handleNextSeriesEpisode}
                  onOpenNewReelModal={() => studio.setIsNewReelModalOpen(true)}
                  onClearProject={() => studio.setActiveProject(null)}
                  messages={studio.messages}
                  activeMessage={studio.activeMessage || null}
                  onSelectHistoryItem={studio.handleSelectHistoryItem}
                  onDeleteHistoryItem={studio.handleDeleteHistoryItem}
                  onOpenSampleReel={studio.handleOpenFullReel}
                  onSelectPrompt={studio.handleSelectPrompt}
                  promptSuggestions={PROMPT_SUGGESTIONS}
                  studioMode={studio.studioMode}
                  autoEditTemplate={studio.autoEditTemplate}
                  galleryClips={studio.galleryClips}
                  setGalleryClips={studio.setGalleryClips}
                  galleryFolderName={studio.galleryFolderName || ""}
                  galleryFolderInputRef={studio.galleryFolderInputRef}
                  galleryFilesInputRef={studio.galleryFilesInputRef}
                  editFileInputRef={studio.editFileInputRef}
                  onSetStudioMode={studio.setStudioMode}
                  onSetAutoEditTemplate={studio.setAutoEditTemplate}
                />
              </div>
            )}

            {/* MOBILE ONLY (< lg): Tab 2 — Preview Area + Scene Controls + Download + Gallery */}
            {!isDesktopViewport && mobileEditTab === "preview" && (
              <div className="lg:hidden flex-1 min-h-0 flex flex-col">
                <StudioMobilePreviewGalleryTab
                  activeMessage={studio.activeMessage || null}
                  messages={studio.messages}
                  aspectRatio={studio.aspectRatio}
                  currentBeats={studio.currentBeats}
                  activeBeat={studio.activeBeat}
                  setActiveBeat={studio.setActiveBeat}
                  isPlaying={
                    studio.isPlaying &&
                    isPageVisible &&
                    mobileEditTab === "preview" &&
                    !studio.isCodeModalOpen &&
                    !studio.isExportModalOpen
                  }
                  setIsPlaying={studio.setIsPlaying}
                  format={studio.format}
                  voice={studio.voice}
                  timing={studio.timing}
                  currentTheme={studio.currentTheme || TEMPLATES.procedural}
                  isGenerating={studio.isGenerating}
                  isGeneratingCode={studio.isGeneratingCode}
                  generatingStep={studio.generatingStep}
                  currentSparkCode={studio.currentSparkCode}
                  currentStoryboard={studio.currentStoryboard}
                  input={studio.input}
                  sparkError={studio.sparkError}
                  handleRetrySpark={studio.handleRetrySpark}
                  handlePreviewReady={studio.handlePreviewReady}
                  handlePreviewError={studio.handlePreviewError}
                  setIsExportModalOpen={studio.setIsExportModalOpen}
                  triggerUserDownload={studio.triggerUserDownload}
                  galleryClips={studio.galleryClips}
                  setGalleryClips={studio.setGalleryClips}
                  galleryFolderName={studio.galleryFolderName || ""}
                  galleryFolderInputRef={studio.galleryFolderInputRef}
                  galleryFilesInputRef={studio.galleryFilesInputRef}
                  editFileInputRef={studio.editFileInputRef}
                  studioMode={studio.studioMode}
                  autoEditTemplate={studio.autoEditTemplate}
                  onSetStudioMode={studio.setStudioMode}
                  onSetAutoEditTemplate={studio.setAutoEditTemplate}
                  onSelectHistoryItem={studio.handleSelectHistoryItem}
                  onDeleteHistoryItem={studio.handleDeleteHistoryItem}
                  onNewReel={studio.handleNewReel}
                  onSwitchToChatTab={() => setMobileEditTab("chat")}
                  handleApproveCuts={studio.handleApproveCuts}
                  handleRecreateSingleScene={studio.handleRecreateSingleScene}
                  soundEffectsEnabled={studio.soundEffectsEnabled}
                  onVideoFinalized={(url) => {
                    if (studio.activeMessage) {
                      studio.updateMessage(studio.activeMessage.id, {
                        renderedVideoUrl: url,
                        generationStatus: "ready",
                      });
                    }
                  }}
                  onSoundTrackGenerated={(track) => {
                    if (studio.activeMessage) {
                      studio.updateMessage(studio.activeMessage.id, {
                        soundEffectsTrack: track,
                        renderedVideoUrl: undefined,
                      });
                    }
                  }}
                />
              </div>
            )}

            {/* Center Chat View — clean solid dark background */}
            <main
              className={`${
                mobileEditTab === "preview" ? "hidden lg:flex" : "flex"
              } flex-[1_1_0%] flex-col min-w-0 min-h-0 h-full relative overflow-hidden bg-[#0B0C0E]`}
            >
              {/* Compact Floating Sturdy 3D Mobile Preview Button (zero vertical header waste) */}
              <button
                type="button"
                onClick={() => setMobileEditTab("preview")}
                aria-label="Open Preview and Gallery"
                className="lg:hidden absolute top-2.5 right-3 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11px] font-extrabold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer"
              >
                <Film size={13} className="stroke-[2.4]" />
                <span>Preview</span>
                {(studio.hasBeats ||
                  studio.activeMessage?.sparkCode ||
                  studio.activeMessage?.proceduralStory ||
                  studio.activeMessage?.videoUrl ||
                  studio.activeMessage?.finalDownloadUrl ||
                  studio.activeMessage?.audioStory) && (
                  <span className="size-1.5 rounded-full bg-emerald-600 animate-pulse" />
                )}
              </button>
              <StudioChatStream
                chatContainerRef={studio.chatContainerRef}
                latestMessageRef={studio.latestMessageRef}
                messages={studio.messages}
                activeMessage={studio.activeMessage || null}
                activeProject={studio.activeProject}
                isGenerating={studio.isGenerating}
                isGeneratingCode={studio.isGeneratingCode}
                generatingStep={studio.generatingStep}
                studioMode={studio.studioMode}
                editVideoName={studio.editVideoName}
                input={studio.input}
                setInput={studio.setInput}
                textareaRef={studio.textareaRef}
                expandedPromptIds={studio.expandedPromptIds}
                togglePrompt={studio.togglePrompt}
                currentBeats={studio.currentBeats}
                activeBeat={studio.activeBeat}
                hasBeats={studio.hasBeats}
                isMobilePreviewOpen={studio.isMobilePreviewOpen}
                setIsMobilePreviewOpen={studio.setIsMobilePreviewOpen}
                handleOpenFullReel={studio.handleOpenFullReel}
                handleApproveCuts={studio.handleApproveCuts}
                handleRecreateSingleScene={studio.handleRecreateSingleScene}
                setSelectedMessageId={studio.setSelectedMessageId}
                updateMessage={studio.updateMessage}
                setIsNewReelModalOpen={studio.setIsNewReelModalOpen}
                setIsExportModalOpen={studio.setIsExportModalOpen}
                triggerUserDownload={studio.triggerUserDownload}
              />

              {/* Bottom Capsule Input Console */}
              <StudioInputConsole
                activePopover={studio.activePopover}
                onOpenTemplateHouse={() => setIsTemplateHouseOpen(true)}
                onOpenCapsuleLab={() => setIsCapsuleLabOpen(true)}
                setActivePopover={studio.setActivePopover}
                studioMode={studio.studioMode}
                setStudioMode={studio.setStudioMode}
                autoEditTemplate={studio.autoEditTemplate}
                setAutoEditTemplate={studio.setAutoEditTemplate}
                cuttingPace={studio.cuttingPace}
                setCuttingPace={studio.setCuttingPace}
                thinkingEffort={studio.thinkingEffort}
                setThinkingEffort={studio.setThinkingEffort}
                engine={studio.engine}
                setEngine={studio.setEngine}
                format={studio.format}
                setFormat={studio.setFormat}
                currentFormat={studio.currentFormat}
                timing={studio.timing}
                setTiming={studio.setTiming}
                voice={studio.voice}
                setVoice={studio.setVoice}
                voiceEnabled={studio.voiceEnabled}
                setVoiceEnabled={studio.setVoiceEnabled}
                soundEffectsEnabled={studio.soundEffectsEnabled}
                setSoundEffectsEnabled={studio.setSoundEffectsEnabled}
                aspectRatio={studio.aspectRatio}
                setAspectRatio={studio.setAspectRatio}
                audioVoiceoverName={studio.audioVoiceoverName}
                audioVoiceoverUrl={studio.audioVoiceoverUrl}
                audioVoiceoverDuration={studio.audioVoiceoverDuration || 0}
                audioVoiceoverPlaying={studio.audioVoiceoverPlaying}
                audioVoiceoverOverLimit={studio.audioVoiceoverOverLimit}
                toggleAudioVoiceoverPreview={studio.toggleAudioVoiceoverPreview}
                handleClearAudioVoiceover={studio.handleClearAudioVoiceover}
                handleAudioVoiceoverFile={studio.handleAudioVoiceoverFile}
                audioPreviewAudioRef={studio.audioPreviewAudioRef}
                audioFileInputRef={studio.audioFileInputRef}
                referenceImageName={studio.referenceImageName}
                referenceImageUrl={studio.referenceImageUrl}
                handleClearReferenceImage={studio.handleClearReferenceImage}
                handleReferenceImageFile={studio.handleReferenceImageFile}
                referenceImageInputRef={studio.referenceImageInputRef}
                showEditScript={studio.showEditScript}
                setShowEditScript={studio.setShowEditScript}
                editScript={studio.editScript}
                setEditScript={studio.setEditScript}
                setActiveHeaderTab={studio.setActiveHeaderTab}
                editVideoName={studio.editVideoName}
                editVideoDuration={studio.editVideoDuration || 0}
                editFileInputRef={studio.editFileInputRef}
                editVideoFileRef={studio.editVideoFileRef}
                handleEditVideoFile={studio.handleEditVideoFile}
                input={studio.input}
                setInput={studio.setInput}
                textareaRef={studio.textareaRef}
                handleSend={studio.handleSend}
                isGenerating={studio.isGenerating}
                isGeneratingCode={studio.isGeneratingCode}
                generatingStep={studio.generatingStep}
                isInternetEnabled={studio.isInternetEnabled}
                setIsInternetEnabled={studio.setIsInternetEnabled}
                audioStyle={studio.audioStyle}
              />
            </main>

            {/* Right Desktop Preview Sidebar (mounted only on lg+ viewports to avoid duplicate iframe/Babel work on mobile) */}
            {isDesktopViewport && (
              <StudioPreviewSidebar
                activeMessage={studio.activeMessage || null}
                aspectRatio={studio.aspectRatio}
                currentBeats={studio.currentBeats}
                activeBeat={studio.activeBeat}
                setActiveBeat={studio.setActiveBeat}
                isPlaying={
                  studio.isPlaying &&
                  isPageVisible &&
                  !studio.isCodeModalOpen &&
                  !studio.isExportModalOpen &&
                  !studio.isMobilePreviewOpen &&
                  mobileEditTab !== "preview"
                }
                setIsPlaying={studio.setIsPlaying}
                format={studio.format}
                voice={studio.voice}
                timing={studio.timing}
                currentTheme={studio.currentTheme || TEMPLATES.procedural}
                isGenerating={studio.isGenerating}
                isGeneratingCode={studio.isGeneratingCode}
                generatingStep={studio.generatingStep}
                currentSparkCode={studio.currentSparkCode}
                currentStoryboard={studio.currentStoryboard}
                input={studio.input}
                sparkError={studio.sparkError}
                handleRetrySpark={studio.handleRetrySpark}
                handlePreviewReady={studio.handlePreviewReady}
                handlePreviewError={studio.handlePreviewError}
                setIsExportModalOpen={studio.setIsExportModalOpen}
                galleryClips={studio.galleryClips}
                soundEffectsEnabled={studio.soundEffectsEnabled}
                onVideoFinalized={(url) => {
                  if (studio.activeMessage) {
                    studio.updateMessage(studio.activeMessage.id, {
                      renderedVideoUrl: url,
                      generationStatus: "ready",
                    });
                  }
                }}
                onSoundTrackGenerated={(track) => {
                  if (studio.activeMessage) {
                    studio.updateMessage(studio.activeMessage.id, {
                      soundEffectsTrack: track,
                      renderedVideoUrl: undefined,
                    });
                  }
                }}
                handleRecreateSingleScene={studio.handleRecreateSingleScene}
              />
            )}
          </div>
        </>
      )}

      {/* Spark 1.3 Live Animation & Code Modal */}
      <StudioCodeModal
        isOpen={studio.isCodeModalOpen}
        onClose={() => studio.setIsCodeModalOpen(false)}
        isFullReelMode={studio.isFullReelMode}
        codeModalBeat={studio.codeModalBeat}
        timing={studio.timing}
        currentBeats={studio.currentBeats}
        modalTab={studio.modalTab}
        setModalTab={studio.setModalTab}
        isGeneratingCode={studio.isGeneratingCode}
        codeModalContent={studio.codeModalContent}
        isCodeCopied={studio.isCodeCopied}
        handleCopyCode={studio.handleCopyCode}
        handleDownloadCode={studio.handleDownloadCode}
        replayKey={studio.replayKey}
        setReplayKey={studio.setReplayKey}
        activeMessage={studio.activeMessage || null}
        aspectRatio={studio.aspectRatio}
        currentStoryboard={studio.currentStoryboard}
        currentSparkCode={studio.currentSparkCode}
        currentTheme={studio.currentTheme || TEMPLATES.procedural}
        sparkError={studio.sparkError}
        handleRetrySpark={studio.handleRetrySpark}
        handlePreviewReady={studio.handlePreviewReady}
        handlePreviewError={studio.handlePreviewError}
        setIsExportModalOpen={studio.setIsExportModalOpen}
        input={studio.input}
        regeneratedSceneCode={studio.regeneratedSceneCode}
        regeneratedSceneDuration={studio.regeneratedSceneDuration}
        galleryClips={studio.galleryClips}
        handleRecreateSingleScene={studio.handleRecreateSingleScene}
        modalActiveBeatIndex={studio.modalActiveBeatIndex}
        setModalActiveBeatIndex={studio.setModalActiveBeatIndex}
        modalElapsed={studio.modalElapsed}
        setModalElapsed={studio.setModalElapsed}
        isModalPlaying={studio.isModalPlaying}
        setIsModalPlaying={studio.setIsModalPlaying}
        soundEffectsEnabled={studio.soundEffectsEnabled}
        triggerUserDownload={studio.triggerUserDownload}
      />

      {/* New Studio Reel / Project Launch & Memory Lock Modal */}
      <NewStudioReelModal
        isOpen={studio.isNewReelModalOpen}
        onClose={() => studio.setIsNewReelModalOpen(false)}
        onProjectCreated={studio.handleProjectCreated}
        activeProject={studio.activeProject}
      />

      {/* On-Demand Video Export Modal */}
      <VideoExportModal
        isOpen={studio.isExportModalOpen}
        onClose={() => studio.setIsExportModalOpen(false)}
        aspectRatio={
          studio.activeMessage?.audioStory || studio.activeMessage?.videoUrl
            ? studio.activeMessage?.aspectRatio || studio.aspectRatio
            : studio.aspectRatio
        }
        pipelineBRunId={
          studio.activeMessage?.pipelineBRunId ||
          studio.activeMessage?.editPlan?.runId ||
          studio.activeMessage?.editPlan?.planId ||
          studio.activeMessage?.videoUrl?.match(/\/api\/pipeline-b\/media\/([^/?#]+)/)?.[1]
        }
        beats={
          studio.currentBeats.length > 0
            ? studio.currentBeats
            : studio.activeMessage?.storyboard?.beats || []
        }
        duration={
          Number((studio.activeMessage?.timing || studio.timing).replace("s", "")) || 15
        }
        timing={studio.activeMessage?.timing || studio.timing}
        theme={studio.currentTheme || TEMPLATES.procedural}
        topic={
          studio.activeMessage?.topic ||
          studio.activeMessage?.text ||
          studio.input ||
          "Zeroedits Reel"
        }
        format={studio.activeMessage?.format || studio.format}
        storyboard={studio.currentStoryboard || studio.activeMessage?.storyboard}
        sparkCode={
          studio.currentSparkCode ||
          studio.activeMessage?.sparkCode ||
          ""
        }
        renderedVideoUrl={studio.activeMessage?.renderedVideoUrl}
        onVideoFinalized={(url) => {
          if (studio.activeMessage) {
            studio.updateMessage(studio.activeMessage.id, {
              renderedVideoUrl: url,
              generationStatus: "ready",
            });
          }
        }}
        voiceTracks={studio.activeMessage?.voiceTracks}
        soundEffectsUrl={studio.soundEffectsEnabled ? studio.activeMessage?.soundEffectsTrack?.url : undefined}
        soundEffectsEnabled={studio.soundEffectsEnabled}
        regeneratedSceneCode={studio.regeneratedSceneCode}
        regeneratedSceneDuration={studio.regeneratedSceneDuration}
        regeneratedSceneStart={studio.regeneratedSceneStart}
        regeneratedSceneCameraPacing={studio.regeneratedSceneCameraPacing}
        galleryBrollSegments={
          studio.activeMessage?.editPlan?.templateId === "gallery"
            ? studio.activeMessage?.editPlan?.visualSegments || []
            : []
        }
        pipelineBVideoUrl={studio.activeMessage?.finalDownloadUrl || studio.activeMessage?.videoUrl}
        editPlan={studio.activeMessage?.editPlan}
      />

      {/* Floating Credits Notification (Desktop & Mobile) */}
      <StudioCreditNotification
        notification={studio.creditNotification}
        onClose={() => studio.setCreditNotification(null)}
      />

      {/* Floating Download Manager Notification */}
      <StudioDownloadNotification
        notification={studio.activeDownloadNotification}
        onClose={() => studio.setActiveDownloadNotification(null)}
      />

      {/* Template House · 6s Visual Demo Browser (Z Animator only; Z Editor uses its own templates) */}
      <TemplateHouseModal
        isOpen={isTemplateHouseOpen && studio.studioMode !== "autoEdit"}
        onClose={() => setIsTemplateHouseOpen(false)}
        selectedFormat={studio.format}
        onSelectTemplate={(id) => {
          studio.setStudioMode("create");
          studio.setFormat(id);
          setTimeout(() => {
            studio.textareaRef.current?.focus();
          }, 60);
        }}
      />

      {/* Isolated CapsuleMotion Sandbox Test Modal (Zero impact on Pipeline B) */}
      <CapsuleMotionLabModal
        isOpen={isCapsuleLabOpen}
        onClose={() => setIsCapsuleLabOpen(false)}
        currentEditorVideoFile={studio.editVideoFileRef.current}
      />
    </div>
  );
}
