import React from "react";
import {
  Lock,
  Trash2,
  Play,
  X,
  FolderOpen,
  Search,
  Plus,
} from "lucide-react";
import type { StudioProject } from "../lib/studio-projects";
import { TEMPLATES, type ChatMessageItem } from "../types";
import type { GalleryClipItem } from "../lib/pipeline-b/explainer-canvas-renderer";
import {
  Icon3DClapper,
  Icon3DClock,
  Icon3DLayers,
  Icon3DSparkles,
  Icon3DUpload,
} from "./SketchDirectorIcons";

function LazySidebarVideoThumb({
  src,
  onError,
}: {
  src: string;
  onError: () => void;
}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = React.useState(false);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          setIsVisible(true);
        }
      },
      { rootMargin: "120px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="h-full w-full bg-[#0E1118]">
      {isVisible && (
        <video
          src={`${src}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          onError={onError}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}

function formatShortHistoryTitle(message: ChatMessageItem): string {
  const explicitTitle =
    message.storyboard?.title ||
    message.audioStory?.title ||
    message.proceduralStory?.title;
  const raw = String(explicitTitle || message.topic || message.text || "Studio Reel")
    .replace(/\*\*/g, "")
    .replace(/^✨\s*/, "")
    .split(/\r?\n/)[0]
    .trim();
  if (!raw) return "Studio Reel";
  return raw.length > 36 ? `${raw.slice(0, 36).trim()}…` : raw;
}

export interface StudioHistorySidebarProps {
  onNewReel: () => void;
  activeProject: StudioProject | null;
  onNextSeriesEpisode: (project: StudioProject) => void;
  onOpenNewReelModal: () => void;
  onClearProject: () => void;
  messages: ChatMessageItem[];
  activeMessage: ChatMessageItem | null;
  onSelectHistoryItem: (id: string) => void;
  onDeleteHistoryItem: (id: string) => void;
  onOpenSampleReel: (reel: ChatMessageItem) => void;
  onSelectPrompt: (prompt: string) => void;
  promptSuggestions: string[];
  studioMode: "create" | "autoEdit";
  autoEditTemplate: string;
  galleryClips: GalleryClipItem[];
  setGalleryClips: React.Dispatch<React.SetStateAction<GalleryClipItem[]>>;
  galleryFolderName: string;
  galleryFolderInputRef: React.RefObject<HTMLInputElement | null>;
  galleryFilesInputRef: React.RefObject<HTMLInputElement | null>;
  editFileInputRef: React.RefObject<HTMLInputElement | null>;
  onSetStudioMode: (mode: "create" | "autoEdit") => void;
  onSetAutoEditTemplate: (t: any) => void;
}

export default function StudioHistorySidebar({
  onNewReel,
  activeProject,
  onNextSeriesEpisode,
  onOpenNewReelModal,
  onClearProject,
  messages,
  activeMessage,
  onSelectHistoryItem,
  onDeleteHistoryItem,
  onOpenSampleReel: _onOpenSampleReel,
  studioMode,
  autoEditTemplate,
  galleryClips,
  setGalleryClips,
  galleryFolderName,
  galleryFolderInputRef,
  galleryFilesInputRef,
  editFileInputRef,
  onSetStudioMode,
  onSetAutoEditTemplate,
}: StudioHistorySidebarProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [failedThumbUrls, setFailedThumbUrls] = React.useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("zeroedits_dead_thumbs");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const markThumbDead = React.useCallback((url: string) => {
    setFailedThumbUrls((prev) => {
      if (prev[url]) return prev;
      const next = { ...prev, [url]: true };
      try {
        localStorage.setItem("zeroedits_dead_thumbs", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const validMessages = React.useMemo(() => {
    return messages.filter(
      (message) =>
        message.role === "assistant" &&
        (message.topic ||
          message.beats ||
          message.audioStory ||
          message.proceduralStory ||
          message.videoUrl ||
          message.finalDownloadUrl)
    );
  }, [messages]);

  const filteredMessages = React.useMemo(() => {
    if (!searchQuery.trim()) return validMessages;
    const q = searchQuery.toLowerCase().trim();
    return validMessages.filter((msg) => {
      const title = formatShortHistoryTitle(msg).toLowerCase();
      const topic = String(msg.topic || "").toLowerCase();
      const format = String(msg.format || "").toLowerCase();
      const script = String(msg.beats?.[0]?.script || "").toLowerCase();
      const headline = String((msg.beats?.[0] as any)?.headline || "").toLowerCase();
      return (
        title.includes(q) ||
        topic.includes(q) ||
        format.includes(q) ||
        script.includes(q) ||
        headline.includes(q)
      );
    });
  }, [validMessages, searchQuery]);

  return (
    <aside className="hidden lg:flex w-full min-w-0 shrink-0 border-r border-[#222736] bg-[#0A0B0E] flex-col p-[5px] h-full overflow-y-auto scrollbar-thin scrollbar-thumb-[#252A3A] scrollbar-track-transparent">

      {/* Active Project / Series Lock Card */}
      {activeProject && (
        <div className="mb-3.5 p-3 rounded-2xl border border-[#2A2E3D] bg-[#14161D] shadow-[0_4px_16px_rgba(0,0,0,0.5)] flex flex-col gap-1.5 shrink-0 animate-fade-in">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="text-[12px] font-extrabold text-white truncate">
                {activeProject.title}
              </span>
            </div>
            <span className="mono text-[8.5px] px-1.5 py-0.2 rounded bg-[rgba(213,255,64,0.15)] text-[#D5FF40] font-bold uppercase shrink-0">
              {activeProject.formatType}
            </span>
          </div>

          {activeProject.formatType === "series" && activeProject.seriesMeta && (
            <div className="flex items-center justify-between mono text-[10px] text-[#D5FF40] font-bold">
              <span>
                Episode {activeProject.seriesMeta.currentEpisode} of{" "}
                {activeProject.seriesMeta.totalPlannedEpisodes || "Ongoing"}
              </span>
            </div>
          )}

          <div className="flex flex-wrap gap-1 mt-0.5 mono text-[8.5px] text-[#C0C2B8]">
            <span className="px-1.5 py-0.5 rounded bg-[#0A0B0E] border border-[#2A2E3D] flex items-center gap-0.5">
              <Lock size={8} /> Tone: {activeProject.lockedMemory.tonality}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#0A0B0E] border border-[#2A2E3D] flex items-center gap-0.5">
              <Lock size={8} /> Voice: {activeProject.lockedMemory.voice}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#0A0B0E] border border-[#2A2E3D] flex items-center gap-0.5">
              <Lock size={8} /> {activeProject.lockedMemory.template}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-1">
            {activeProject.formatType === "series" && (
              <button
                type="button"
                onClick={() => onNextSeriesEpisode(activeProject)}
                className="flex-1 py-1 px-2 rounded-xl border border-[#2A2E3D] bg-[#0F172A] hover:bg-[#D5FF40] text-[#0A0B0E] mono text-[9.5px] font-bold flex items-center justify-center gap-1 transition active:scale-95"
                title="Advance to next episode with identical locked tone and voiceover"
              >
                <Plus size={10} /> Next Ep
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewReelModal}
              className="py-1 px-2 rounded-xl border border-[#2A2E3D] bg-[#14161D] hover:bg-[#0A0B0E] text-white mono text-[9.5px] font-bold transition"
              title="Switch or change project settings"
            >
              Manage
            </button>
            <button
              type="button"
              onClick={onClearProject}
              className="py-1 px-1.5 rounded-xl border border-[#2A2E3D] hover:border-rose-400 hover:text-rose-500 text-[#C0C2B8] mono text-[9.5px] transition"
              title="Unlock and clear project"
            >
              <X size={10} />
            </button>
          </div>
        </div>
      )}

      {/* Search Input Filter (Studio History & Reel Count Header Removed) */}
      {validMessages.length > 2 && (
        <div className="relative mb-1.5 shrink-0">
          <Search
            size={12}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#647087] pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reels or script"
            className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-[#12141C] border border-[#242938] text-[11px] text-white placeholder-[#5A637A] focus:outline-none focus:border-[#D5FF40]/70 focus:ring-1 focus:ring-[#D5FF40]/30 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#647087] hover:text-white p-0.5 rounded transition cursor-pointer"
              title="Clear search"
            >
              <X size={11} />
            </button>
          )}
        </div>
      )}

      {/* Reel Card List */}
      <div className="space-y-1 flex-1 overflow-y-auto pr-0.5 scrollbar-thin scrollbar-thumb-[#252A3A] scrollbar-track-transparent">
        {filteredMessages.length === 0 ? (
          <div className="py-10 px-3 text-center flex flex-col items-center justify-center">
            <div className="w-10 h-10 rounded-2xl bg-[#12141C] border border-[#222736] flex items-center justify-center mb-2.5 shadow-inner">
              <Icon3DClock className="w-4 h-4" />
            </div>
            <p className="text-[12px] font-bold text-white">
              {searchQuery ? "No reels found" : "No history reels yet"}
            </p>
            <p className="mono text-[10px] text-[#647087] mt-1 max-w-[200px] leading-relaxed">
              {searchQuery
                ? `No reels match "${searchQuery}".`
                : "Generate a new studio reel to see your creations saved here."}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="mt-2.5 mono text-[10px] text-[#D5FF40] hover:underline cursor-pointer"
              >
                Clear search
              </button>
            )}
          </div>
        ) : (
          filteredMessages
            .slice()
            .reverse()
            .map((message) => {
              const isActive = activeMessage?.id === message.id;
              const shortTitle = formatShortHistoryTitle(message);
              const fmt = String(message.format || "paperCard");
              const theme =
                message.theme ||
                (fmt !== "auto" && TEMPLATES[fmt] ? TEMPLATES[fmt] : TEMPLATES.paperCard);
              const thumbVideoUrl =
                message.videoUrl ||
                message.finalDownloadUrl ||
                message.audioStory?.finalVideoUrl;
              const firstSceneImg =
                message.audioStory?.scenes?.[0]?.assetUrl ||
                message.audioStory?.scenes?.[0]?.imageUrl;
              const firstBeat = message.beats?.[0];
              const miniHeadline = String(
                (firstBeat as any)?.headline ||
                  firstBeat?.script ||
                  (message.proceduralStory?.sceneScript as any)?.captions?.[0]?.text ||
                  shortTitle
              )
                .replace(/\*\*/g, "")
                .slice(0, 38);

              const scriptSnippet = String(
                firstBeat?.script ||
                  (firstBeat as any)?.headline ||
                  (message.proceduralStory?.sceneScript as any)?.captions?.[0]?.text ||
                  message.topic ||
                  ""
              )
                .replace(/\*\*/g, "")
                .trim();

              const isClay =
                fmt === "clay3d" || Boolean(theme?.effect?.toLowerCase().includes("clay"));
              const isNeon = fmt === "blackNeon" || theme?.bg === "#0A0A0A";
              const isAnime =
                fmt === "anime" || Boolean(theme?.effect?.toLowerCase().includes("anime"));
              const isPaperCut = fmt === "paperCut";
              const isProcedural = fmt === "procedural";
              const isPaper = fmt === "paperCard";

              const fmtBadgeLabel = isClay
                ? "CLAY"
                : isPaperCut
                ? "CUT"
                : isProcedural
                ? "PROC"
                : isAnime
                ? "ANIME"
                : isNeon
                ? "NEON"
                : fmt === "minimal"
                ? "MIN"
                : fmt === "cutout"
                ? "POP"
                : fmt === "glass"
                ? "GLASS"
                : fmt === "stickman"
                ? "STICK"
                : "PAPER";

              const isReady =
                message.generationStatus === "ready" ||
                Boolean(thumbVideoUrl) ||
                Boolean(firstSceneImg) ||
                Boolean(message.sparkCode) ||
                Boolean(message.beats && message.beats.length > 0) ||
                Boolean(message.audioStory) ||
                Boolean(message.proceduralStory);

              const isSavedPreview =
                Boolean(message.sparkCode) ||
                Boolean(thumbVideoUrl) ||
                Boolean(firstSceneImg) ||
                Boolean(message.audioStory);

              const beatCount =
                message.beats?.length ||
                message.audioStory?.scenes?.length ||
                (message.proceduralStory?.sceneScript as any)?.captions?.length ||
                0;

              const itemDurationSec =
                Number(message.storyboard?.duration) ||
                Number(String(message.timing || "15s").replace("s", "")) ||
                15;

              return (
                <div
                  key={message.id}
                  onClick={() => onSelectHistoryItem(message.id)}
                  title={shortTitle}
                  className={`group relative w-full min-h-[96px] overflow-hidden rounded-[14px] p-2.5 text-left transition-all duration-200 cursor-pointer flex items-center ${
                    isActive
                      ? "bg-gradient-to-r from-[#D5FF40]/14 via-[#161A24] to-[#10121A] border border-[#D5FF40] shadow-[0_4px_24px_rgba(213,255,64,0.14)]"
                      : "bg-[#10121A] border border-[#222736] hover:border-[#D5FF40]/50 hover:bg-[#151822] hover:shadow-[0_4px_20px_rgba(0,0,0,0.4)]"
                  }`}
                >
                  {/* Left Active Indicator Bar */}
                  {isActive && (
                    <div className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#D5FF40] shadow-[0_0_8px_#D5FF40]" />
                  )}

                  <div className="flex items-center gap-3 w-full h-full min-w-0">
                    {/* 9:16 Vertical Video Poster Thumbnail (50px x 82px) */}
                    <div
                      className={`relative h-[82px] w-[50px] shrink-0 overflow-hidden rounded-[8px] border transition-all ${
                        isActive
                          ? "border-[#D5FF40] shadow-[0_0_10px_rgba(213,255,64,0.3)]"
                          : "border-[#262B3B] group-hover:border-[#D5FF40]/60 shadow-sm"
                      }`}
                    >
                      {thumbVideoUrl && !failedThumbUrls[thumbVideoUrl] ? (
                        <LazySidebarVideoThumb
                          src={thumbVideoUrl}
                          onError={() => markThumbDead(thumbVideoUrl)}
                        />
                      ) : firstSceneImg && !failedThumbUrls[firstSceneImg] ? (
                        <img
                          src={firstSceneImg}
                          alt={shortTitle}
                          onError={() => markThumbDead(firstSceneImg)}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        /* Bespoke Format Poster Art */
                        <div
                          className={`relative h-full w-full flex flex-col justify-between p-1 select-none overflow-hidden ${
                            isClay
                              ? "bg-gradient-to-b from-[#3E1F10] via-[#5F2B0E] to-[#1C110A]"
                              : isAnime
                              ? "bg-gradient-to-b from-[#1C0A35] via-[#2F0D59] to-[#0D041A]"
                              : isPaperCut
                              ? "bg-gradient-to-b from-[#E5D5C0] to-[#C9B39B]"
                              : isProcedural
                              ? "bg-gradient-to-b from-[#080E24] via-[#101F44] to-[#050814]"
                              : isNeon
                              ? "bg-gradient-to-b from-[#050608] via-[#0A0D14] to-[#040507]"
                              : isPaper
                              ? "bg-[#F6F2EB]"
                              : "bg-gradient-to-b from-[#181C26] via-[#12151E] to-[#0D0F16]"
                          }`}
                        >
                          {/* Paper Card Jagged Deckle Edges */}
                          {isPaper && (
                            <>
                              <div
                                className="absolute top-0 left-0 right-0 h-[4px] bg-[#FFFFFF] pointer-events-none z-10"
                                style={{
                                  clipPath:
                                    "polygon(0 0, 8% 70%, 18% 20%, 28% 65%, 40% 15%, 52% 60%, 65% 20%, 78% 65%, 90% 25%, 100% 0)",
                                }}
                              />
                              <div
                                className="absolute bottom-0 left-0 right-0 h-[4px] bg-[#FFFFFF] pointer-events-none rotate-180 z-10"
                                style={{
                                  clipPath:
                                    "polygon(0 0, 8% 70%, 18% 20%, 28% 65%, 40% 15%, 52% 60%, 65% 20%, 78% 65%, 90% 25%, 100% 0)",
                                }}
                              />
                            </>
                          )}

                          {/* Anime Diagonal Manga Slashes */}
                          {isAnime && (
                            <div className="absolute inset-0 opacity-30 bg-[repeating-linear-gradient(45deg,transparent,transparent_3px,rgba(236,72,153,0.3)_3px,rgba(236,72,153,0.3)_4px)] pointer-events-none" />
                          )}

                          {/* Top Pill Row */}
                          <div className="flex items-center justify-between w-full z-10">
                            <span
                              className={`mono text-[5.5px] font-black uppercase tracking-wider px-1 py-[0.5px] rounded-[3px] shadow-xs ${
                                isClay
                                  ? "bg-[#F59E0B] text-[#1A1108]"
                                  : isAnime
                                  ? "bg-[#EC4899] text-white"
                                  : isNeon
                                  ? "bg-[#D5FF40] text-[#0A0B0E]"
                                  : isPaperCut
                                  ? "bg-[#8C6D4F] text-white"
                                  : isProcedural
                                  ? "bg-cyan-400 text-[#080E24]"
                                  : isPaper
                                  ? "bg-[#1A1A1A] text-[#D5FF40]"
                                  : "bg-[#D5FF40]/30 text-[#D5FF40]"
                              }`}
                            >
                              {fmtBadgeLabel}
                            </span>
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isActive
                                  ? "bg-[#D5FF40] shadow-[0_0_6px_#D5FF40]"
                                  : "bg-white/40"
                              }`}
                            />
                          </div>

                          {/* Center Visual Art Motif */}
                          <div className="my-auto z-10 text-center px-0.5">
                            {isClay ? (
                              <div className="relative w-6 h-6 mx-auto flex items-center justify-center">
                                <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#FDE68A] via-[#F59E0B] to-[#92400E] shadow-[inset_0_-2px_4px_rgba(0,0,0,0.5),0_2px_6px_rgba(245,158,11,0.4)] border border-[#FDE68A]/60" />
                              </div>
                            ) : isAnime ? (
                              <div className="relative w-6 h-6 mx-auto flex items-center justify-center">
                                <div className="absolute w-6 h-[1.5px] bg-gradient-to-r from-transparent via-[#38BDF8] to-transparent rotate-[-35deg] shadow-[0_0_6px_#38BDF8]" />
                                <div className="w-4 h-4 rounded-xs rotate-45 bg-gradient-to-tr from-[#EC4899] to-[#38BDF8] shadow-[0_0_8px_#EC4899]" />
                              </div>
                            ) : isPaperCut ? (
                              <div className="relative w-6 h-6 mx-auto flex items-center justify-center">
                                <div className="w-5 h-4 rounded bg-[#FAF4ED] shadow-[0_2px_5px_rgba(0,0,0,0.3)] border border-[#E0D0BE] flex items-center justify-center">
                                  <div className="w-2.5 h-2 rounded-xs bg-[#BFA287] opacity-80" />
                                </div>
                              </div>
                            ) : isNeon ? (
                              <div className="relative w-6 h-6 mx-auto flex items-center justify-center">
                                <div className="w-4.5 h-4.5 rounded border border-[#D5FF40] bg-[#D5FF40]/10 shadow-[0_0_10px_rgba(213,255,64,0.6),inset_0_0_6px_rgba(213,255,64,0.3)] flex items-center justify-center">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#D5FF40] shadow-[0_0_6px_#D5FF40]" />
                                </div>
                              </div>
                            ) : isProcedural ? (
                              <div className="relative w-6 h-6 mx-auto flex items-center justify-center">
                                <div className="absolute inset-0 rounded-full border border-cyan-400/40 rotate-12" />
                                <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22D3EE]" />
                              </div>
                            ) : isPaper ? (
                              <div>
                                <p className="serif text-[6.5px] leading-[1.1] text-[#1E2024] font-bold line-clamp-2">
                                  {miniHeadline}
                                </p>
                                <div className="h-[2px] w-5 rounded-full bg-[#D5FF40] mx-auto mt-1" />
                              </div>
                            ) : (
                              <Icon3DSparkles className="w-4 h-4 mx-auto" />
                            )}
                          </div>

                          {/* Beat Progress Pips */}
                          <div className="mb-3.5 flex gap-[1.5px] z-10 px-0.5">
                            {Array.from({
                              length: Math.min(Math.max(beatCount, 1), 5),
                            }).map((_, i) => (
                              <span
                                key={i}
                                className={`h-[1.5px] flex-1 rounded-full ${
                                  i === 0 ? "bg-[#D5FF40]" : "bg-white/30"
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Play Button Overlay on Hover / Active */}
                      <div
                        className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-all duration-200 z-20 ${
                          isActive
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100"
                        }`}
                      >
                        <span className="w-6 h-6 rounded-full bg-[#D5FF40] text-[#0A0B0E] grid place-items-center shadow-[0_0_12px_rgba(213,255,64,0.6)] transform group-hover:scale-105 transition-transform">
                          <Play
                            size={10}
                            className="fill-[#0A0B0E] text-[#0A0B0E] ml-[1px]"
                          />
                        </span>
                      </div>

                      {/* Bottom Duration Badge */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/80 to-transparent py-0.5 text-center mono text-[6.5px] font-bold text-[#D5FF40] tracking-wider z-20">
                        {itemDurationSec}s
                      </div>
                    </div>

                    {/* Story Info Details Column */}
                    <div className="min-w-0 flex-1 flex flex-col justify-between h-[82px] py-0.5">
                      {/* Title & Delete Action */}
                      <div className="flex items-start justify-between gap-1.5 min-w-0">
                        <span className="block truncate text-[12.5px] font-bold leading-tight text-white group-hover:text-[#D5FF40] transition-colors">
                          {shortTitle}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteHistoryItem(message.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-[#647087] hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all shrink-0 cursor-pointer"
                          title="Delete reel"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>

                      {/* Script / Dialogue Preview (2 lines) */}
                      <p className="text-[10.5px] text-[#8E97B0] group-hover:text-[#A7B2CD] leading-snug line-clamp-2 my-1 transition-colors">
                        {scriptSnippet ||
                          (beatCount > 0
                            ? `${beatCount} scenes • Ready to play`
                            : "Ready to play preview")}
                      </p>

                      {/* Metadata Footer Row */}
                      <div className="flex items-center justify-between gap-1.5 mono text-[9px] mt-auto pt-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded-[5px] bg-[#0A0B0E] text-[#8E97B0] border border-[#242938] uppercase font-semibold tracking-wider text-[8.5px] truncate max-w-[80px]">
                            {fmtBadgeLabel}
                          </span>
                          {beatCount > 0 && (
                            <span className="text-[#647087] font-medium flex items-center gap-1">
                              <Icon3DLayers className="w-2.5 h-2.5 shrink-0" />
                              <span>{beatCount}</span>
                            </span>
                          )}
                        </div>
                        <span
                          className={`font-semibold flex items-center gap-1 shrink-0 ${
                            isReady ? "text-[#00FF87]" : "text-[#647087]"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isReady
                                ? "bg-[#00FF87] shadow-[0_0_6px_rgba(0,255,135,0.8)]"
                                : "bg-[#454D60]"
                            }`}
                          />
                          {isSavedPreview ? "Saved" : isReady ? "Ready" : "Draft"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
        )}
      </div>

      {/* Connect Gallery Footer — only while the gallery template is in use */}
      {(studioMode === "autoEdit" && autoEditTemplate === "gallery") ||
      galleryClips.length > 0 ? (
        <div className="mt-3.5 pt-3 border-t border-[#242938] space-y-3 shrink-0">
          {/* Connect Gallery Card */}
          <div className="p-2.5 rounded-2xl bg-[#0A0B0E] border border-[#2A2E3D]">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 mono text-[10px] font-bold text-white uppercase tracking-wider">
                <Icon3DClapper className="size-3.5" />
                <span>Connect Gallery</span>
              </div>
              {galleryClips.length > 0 && (
                <span className="mono text-[9px] px-1.5 py-0.2 rounded-full bg-[rgba(213,255,64,0.15)] text-[#D5FF40] font-bold">
                  {galleryClips.length} clips
                </span>
              )}
            </div>

            {studioMode === "autoEdit" && autoEditTemplate === "gallery" ? (
              <>
                <p className="mono text-[9.5px] text-[#C0C2B8] mt-1.5 leading-[1.35]">
                  {galleryClips.length > 0
                    ? `${galleryFolderName || "Gallery"} (${galleryClips.length} clips) connected. Upload your video below to match B-roll.`
                    : "Gallery template selected! Connect your folder or clips below, then upload your talking video."}
                </p>

                {galleryClips.length > 0 && (
                  <div className="mt-2 max-h-[76px] overflow-y-auto space-y-1 pr-0.5">
                    {galleryClips.map((clip) => (
                      <div
                        key={clip.id}
                        className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-[#14161D] border border-[#2A2E3D] text-[10px]"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Icon3DClapper className="w-3 h-3 shrink-0" />
                          <span className="font-semibold text-white truncate">
                            {clip.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {clip.tags[0] && (
                            <span className="px-1 py-0.2 rounded bg-[rgba(213,255,64,0.15)] text-[#D5FF40] mono text-[8px] font-bold uppercase">
                              #{clip.tags[0]}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setGalleryClips((prev) =>
                                prev.filter((c) => c.id !== clip.id)
                              )
                            }
                            className="text-[#C0C2B8] hover:text-rose-500 p-0.5"
                            title="Remove clip"
                          >
                            <X size={9} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => galleryFolderInputRef.current?.click()}
                    className="flex-1 py-1.5 px-2 rounded-xl border border-[#2A2E3D] bg-[#14161D] hover:bg-[#1C1F2B] text-white mono text-[9.5px] font-bold flex items-center justify-center gap-1 transition active:scale-95"
                  >
                    <FolderOpen size={11} className="text-[#D5FF40]" />
                    <span>
                      {galleryClips.length > 0 ? "Folder" : "Connect Folder"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryFilesInputRef.current?.click()}
                    className="py-1.5 px-2 rounded-xl border border-[#2A2E3D] bg-[rgba(213,255,64,0.15)] hover:bg-[#D5FF40] hover:text-[#0A0B0E] text-white mono text-[9.5px] font-bold flex items-center justify-center gap-1 transition active:scale-95"
                  >
                    <Plus size={11} />
                    <span>Clips</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => editFileInputRef.current?.click()}
                    className="py-1.5 px-2 rounded-xl bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] mono text-[9.5px] font-bold flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer"
                    title="Upload talking-head video to edit with this gallery"
                  >
                    <Icon3DUpload className="size-3" />
                    <span>Video</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mono text-[9.5px] text-[#C0C2B8] mt-1.5 leading-[1.35]">
                  AI samples connected gallery clips, matches relevant footage to
                  the spoken scenes, and keeps the speaker's audio under each
                  cutaway.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onSetStudioMode("autoEdit");
                    onSetAutoEditTemplate("gallery");
                  }}
                  className="mt-2 w-full py-1.5 px-2.5 rounded-xl border border-[#2A2E3D] bg-[#14161D] hover:bg-[#D5FF40] hover:text-[#0A0B0E] text-[#D5FF40] mono text-[10px] font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <FolderOpen size={11} className="text-[#D5FF40]" />
                  <span>Use Connect Gallery Template</span>
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </aside>
  );
}
