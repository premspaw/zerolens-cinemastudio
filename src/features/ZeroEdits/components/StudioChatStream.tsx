import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Lock,
  Play,
  RefreshCw,
  Loader2,
  Scissors,
} from "lucide-react";
import Pip, {
  inferPipMoodFromContext,
  cleanZeeDialogue,
} from "./Pip";
import WonderStoryboard from "../stages/WonderStoryboard";
import { ENGINE_OPTIONS } from "../types";
import { estimateReelCost, SHORTS_PER_REEL } from "../lib/pricing";
import type { StudioProject } from "../lib/studio-projects";
import type { ChatMessageItem, Beat } from "../types";

const EMPTY_BEATS: any[] = [];

const CREATE_HERO_PHRASES = [
  "60fps motion reels.",
  "audio-synced stories.",
  "clay 3D explainers.",
  "Vox editorial charts.",
  "stickman breakdowns.",
];

const AUTO_EDIT_HERO_PHRASES = [
  "stumble-free cuts.",
  "animated overlays.",
  "viral talking heads.",
  "word-synced reels.",
  "clean studio shorts.",
];

function getReadableStoryboardTitle(message: ChatMessageItem): string {
  const raw = String(
    message.storyboard?.title ||
      message.audioStory?.title ||
      message.proceduralStory?.title ||
      message.topic ||
      message.text ||
      "Untitled Video"
  )
    .replace(/\*\*/g, "")
    .replace(/^✨\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
  return raw || "Untitled Video";
}

export interface StudioChatStreamProps {
  chatContainerRef: React.RefObject<HTMLDivElement | null>;
  latestMessageRef: React.RefObject<HTMLDivElement | null>;
  messages: ChatMessageItem[];
  activeMessage: ChatMessageItem | null;
  activeProject: StudioProject | null;
  isGenerating: boolean;
  isGeneratingCode: boolean;
  generatingStep: string;
  studioMode: "create" | "autoEdit";
  editVideoName: string | null;
  input: string;
  setInput: (v: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  expandedPromptIds: Record<string, boolean>;
  togglePrompt: (id: string) => void;
  currentBeats: Beat[];
  activeBeat: number;
  hasBeats: boolean;
  isMobilePreviewOpen: boolean;
  setIsMobilePreviewOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleOpenFullReel: (msg: any, beatIdx?: number, options?: { allowCodeGen?: boolean }) => void;
  handleApproveCuts: (msg: any) => void;
  handleRecreateSingleScene: (
    msg: any,
    sceneIdx: number,
    instruction: string,
    customStart?: number,
    customEnd?: number,
    visualStyle?: string
  ) => Promise<void>;
  setSelectedMessageId: (id: string) => void;
  updateMessage: (id: string, patch: Partial<ChatMessageItem>) => void;
  setIsNewReelModalOpen: (open: boolean) => void;
  setIsExportModalOpen: (open: boolean) => void;
  triggerUserDownload: (url: string, filename: string, title?: string) => void;
}

export default function StudioChatStream({
  chatContainerRef,
  latestMessageRef,
  messages,
  activeMessage,
  activeProject,
  isGenerating,
  isGeneratingCode,
  generatingStep,
  studioMode,
  editVideoName,
  input,
  setInput,
  textareaRef,
  expandedPromptIds,
  togglePrompt,
  currentBeats,
  activeBeat,
  hasBeats,
  isMobilePreviewOpen,
  setIsMobilePreviewOpen,
  handleOpenFullReel,
  handleApproveCuts,
  handleRecreateSingleScene,
  setSelectedMessageId,
  updateMessage,
  setIsNewReelModalOpen,
  setIsExportModalOpen,
  triggerUserDownload,
}: StudioChatStreamProps) {
  const assistantMessages = React.useMemo(
    () => messages.filter((m) => m.role === "assistant"),
    [messages]
  );

  const visibleMessages = React.useMemo(() => {
    const latest = assistantMessages[assistantMessages.length - 1] || null;
    if (!latest && !activeMessage) return [];
    const current =
      isGenerating && latest?.typing
        ? latest
        : activeMessage && activeMessage.role === "assistant"
        ? activeMessage
        : latest;
    return current ? [current] : [];
  }, [assistantMessages, activeMessage, isGenerating]);

  const [heroPhraseIdx, setHeroPhraseIdx] = React.useState(0);
  const heroPhrases =
    studioMode === "autoEdit" ? AUTO_EDIT_HERO_PHRASES : CREATE_HERO_PHRASES;
  const hasAssistantReel = messages.some((m) => m.role === "assistant");

  React.useEffect(() => {
    setHeroPhraseIdx(0);
  }, [studioMode]);

  React.useEffect(() => {
    if (hasAssistantReel) return undefined;
    const timer = window.setInterval(() => {
      setHeroPhraseIdx((prev) => (prev + 1) % heroPhrases.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [hasAssistantReel, heroPhrases.length]);

  return (
    <div
      ref={chatContainerRef as React.RefObject<HTMLDivElement>}
      onScroll={(event) => {
        try {
          sessionStorage.setItem(
            "paper_studio_chat_scroll_v1",
            String(event.currentTarget.scrollTop)
          );
        } catch {}
      }}
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2.5 lg:px-4 pt-3 lg:pt-5 flex flex-col space-y-3 lg:space-y-4 pb-3 lg:pb-6"
    >
      {/* Active Locked Project / Series Identity Banner (desktop only for clean mobile chat) */}
      {activeProject && (
        <div className="hidden lg:flex w-full max-w-[780px] mx-auto rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#171B26] to-[#0E1119] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_28px_rgba(0,0,0,0.5)] flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#D5FF40] text-[#0A0B0E] grid place-items-center shrink-0">
              <Lock size={13} />
            </div>
            <div className="truncate">
              <div className="flex items-center gap-1.5">
                <span className="text-[12px] font-extrabold text-white truncate">
                  {activeProject.formatType === "series"
                    ? "Series Identity Locked:"
                    : "Project Identity Locked:"}{" "}
                  {activeProject.title}
                </span>
                {activeProject.formatType === "series" && activeProject.seriesMeta && (
                  <span className="px-1.5 py-0.2 rounded bg-[#D5FF40] text-[#0A0B0E] mono text-[8.5px] font-bold">
                    Ep {activeProject.seriesMeta.currentEpisode} /{" "}
                    {activeProject.seriesMeta.totalPlannedEpisodes}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mono text-[9.5px] text-[#C0C2B8] mt-0.5">
                <span>🔒 Tone: {activeProject.lockedMemory.tonality}</span>
                <span>•</span>
                <span>🔒 Voice: {activeProject.lockedMemory.voice}</span>
                <span>•</span>
                <span>🔒 Template: {activeProject.lockedMemory.template}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="mono text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
              DB FILE SAVED
            </span>
            <button
              type="button"
              onClick={() => setIsNewReelModalOpen(true)}
              className="mono text-[9.5px] text-[#D5FF40] font-bold hover:underline"
            >
              Manage
            </button>
          </div>
        </div>
      )}

      {/* AI Video-Style Clean Hero H1 Empty State */}
      {!hasAssistantReel && (
        <div className="relative flex flex-1 min-h-[280px] sm:min-h-[380px] flex-col items-center justify-center px-3 sm:px-6 py-8 sm:py-12 text-center">
          <div className="flex w-full max-w-2xl flex-col items-center">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="mb-4 sm:mb-5 inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-3.5 py-1"
            >
              <span className="size-1.5 rounded-full bg-[#D5FF40]" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-300">
                {studioMode === "autoEdit" ? "ZeroLens Z-Editor" : "ZeroLens Z-Animator"}
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
              className="text-[2rem] leading-[1.08] sm:text-5xl md:text-[3.35rem] font-black tracking-[-0.035em] text-balance"
            >
              <span className="block bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text text-transparent">
                {studioMode === "autoEdit" ? "Drop your raw video." : "Describe any idea."}
              </span>
              <span className="mt-1 sm:mt-1.5 flex min-h-[1.25em] flex-wrap items-center justify-center gap-x-2 sm:gap-x-3">
                <span className="text-neutral-300">
                  {studioMode === "autoEdit" ? "Edit" : "Animate"}
                </span>
                <span className="relative inline-flex overflow-hidden align-bottom pb-0.5">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={heroPhrases[heroPhraseIdx]}
                      initial={{ opacity: 0, y: 22 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -22 }}
                      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                      className="inline-block text-[#D5FF40]"
                    >
                      {heroPhrases[heroPhraseIdx]}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="mt-3 sm:mt-4 max-w-md sm:max-w-lg px-2 text-[13px] sm:text-[15px] font-medium leading-relaxed text-neutral-400 text-pretty"
            >
              {studioMode === "autoEdit"
                ? editVideoName
                  ? `"${editVideoName}" loaded — tap Auto-Edit below to cut retakes, add motion overlays & sync captions.`
                  : "Upload a talking-head video below to trim retakes, cut dead air, and animate motion overlays automatically."
                : "Type a topic, paste a script, or upload voiceover audio below to direct and animate beat-by-beat reels."}
            </motion.p>
          </div>
        </div>
      )}

      {visibleMessages.map((message, messageIndex) => {
        const isSelectedReel = activeMessage?.id === message.id;
        const isPipelineB = message.pipeline === "pipeline-b" || Boolean(message.editPlan);
        const title = getReadableStoryboardTitle(message);
        const beatCount = message.beats?.length || 0;
        const cleanDuration = Number(message.editPlan?.cleanDuration || 0);
        const cutDuration = Number(message.editPlan?.cutDuration || 0);
        const cost =
          message.tokenUsage?.totalTokens || message.shortsCharged !== undefined
            ? estimateReelCost(message)
            : null;
        const hasTokens = Boolean(message.tokenUsage?.totalTokens);
        const isBusy =
          Boolean(message.typing) ||
          message.generationStatus === "rendering" ||
          (message.generationStatus === "storyboarding" && !isPipelineB);
        const isAwaitingCutApproval =
          isPipelineB && message.generationStatus === "storyboarding";

        return (
          <div
            key={message.id}
            id={`msg-${message.id}`}
            ref={
              messageIndex === visibleMessages.length - 1
                ? (latestMessageRef as React.RefObject<HTMLDivElement>)
                : undefined
            }
            className="flex w-full max-w-[780px] mx-auto scroll-mt-24 transition-all duration-200 justify-start"
          >
            <div className="w-full flex flex-col gap-2">
              <div
                className={`rounded-2xl bg-[#14161D] border transition-colors duration-200 overflow-hidden ${
                  isSelectedReel
                    ? "border-[#D5FF40]/55 shadow-[0_12px_32px_-16px_rgba(213,255,64,0.22)]"
                    : "border-[#2A2E3D]"
                }`}
              >
                {/* Compact Single-Row Storyboard Header */}
                <div className="flex items-center justify-between gap-2.5 px-3 sm:px-4 py-2.5 border-b border-[#2A2E3D]/70 bg-[#12141C]">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMessageId(message.id);
                      setIsMobilePreviewOpen(true);
                    }}
                    className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] rounded-lg"
                    title={title}
                  >
                    <h3 className="text-[13px] sm:text-[14px] font-semibold text-white truncate leading-snug text-balance">
                      {title}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mono text-[10px] text-[#9CA3AF] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <span
                          className={`size-1.5 rounded-full shrink-0 ${
                            message.generationStatus === "error"
                              ? "bg-[#FF3B5C]"
                              : isBusy
                              ? "bg-[#D5FF40] animate-pulse"
                              : isAwaitingCutApproval
                              ? "bg-amber-400"
                              : "bg-[#00FF87]"
                          }`}
                        />
                        <span
                          className={
                            message.generationStatus === "error"
                              ? "text-[#FF3B5C] font-semibold"
                              : isBusy
                              ? "text-[#D5FF40] font-semibold"
                              : isAwaitingCutApproval
                              ? "text-amber-300 font-semibold"
                              : "text-[#00FF87] font-semibold"
                          }
                        >
                          {message.generationStatus === "error"
                            ? "Failed"
                            : message.generationStatus === "rendering"
                            ? "Creating"
                            : message.generationStatus === "storyboarding"
                            ? isPipelineB
                              ? "Review Cuts"
                              : "Planning"
                            : "Ready"}
                        </span>
                      </span>

                      {isPipelineB && cleanDuration > 0 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{cleanDuration.toFixed(1)}s</span>
                          {cutDuration > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-rose-300">
                                -{cutDuration.toFixed(1)}s trimmed
                              </span>
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          {message.timing && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{message.timing}</span>
                            </>
                          )}
                          {beatCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {beatCount} {beatCount === 1 ? "scene" : "scenes"}
                              </span>
                            </>
                          )}
                        </>
                      )}

                      {cost && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className="inline-flex items-center rounded-full border border-[#D5FF40]/45 bg-[#D5FF40]/15 px-2 py-[1px] text-[11px] font-extrabold tracking-tight text-[#D5FF40] shadow-[0_0_10px_rgba(213,255,64,0.16)]"
                            title={`Shorts used: ${cost.shorts}${
                              cost.shorts > SHORTS_PER_REEL ? " (includes edits)" : ""
                            }`}
                          >
                            {cost.shorts} Shorts
                          </span>
                        </>
                      )}

                      {hasTokens && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className="text-[8.5px] text-[#7E828E] opacity-85"
                            title={`${
                              ENGINE_OPTIONS.find((e) => e.id === message.engine)?.label || "Smart"
                            } (${message.tokenUsage!.promptTokens.toLocaleString()} in + ${message.tokenUsage!.completionTokens.toLocaleString()} out)`}
                          >
                            {(message.tokenUsage!.totalTokens || 0).toLocaleString()} tok
                          </span>
                        </>
                      )}
                    </div>
                  </button>

                  {/* Single Clear Primary Action */}
                  <div className="shrink-0">
                    {isBusy ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-2.5 py-1 text-[11px] font-semibold text-[#D5FF40]">
                        <Loader2 size={12} className="animate-spin shrink-0" />
                        <span>
                          {message.generationStatus === "rendering" ? "Creating" : "Planning"}
                        </span>
                      </span>
                    ) : isAwaitingCutApproval ? (
                      <button
                        type="button"
                        disabled={isGenerating || isGeneratingCode}
                        onClick={() => handleApproveCuts(message)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] px-3 py-1.5 text-[11.5px] font-bold text-[#0A0B0E] transition cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                      >
                        <Scissors size={12} />
                        <span>Apply Cuts</span>
                      </button>
                    ) : message.generationStatus === "error" ? (
                      <button
                        type="button"
                        disabled={isGenerating || isGeneratingCode}
                        onClick={() =>
                          handleOpenFullReel(
                            message.sparkCode ? message : { ...message, sparkCode: "" },
                            0,
                            { allowCodeGen: true }
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 hover:bg-rose-500/25 px-3 py-1.5 text-[11.5px] font-bold text-rose-200 transition cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw size={11} />
                        <span>Retry</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMessageId(message.id);
                          setIsMobilePreviewOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] px-3.5 py-1.5 text-[11.5px] font-bold text-[#0A0B0E] shadow-xs transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <Play size={11} className="fill-current" />
                        <span>Watch</span>
                      </button>
                    )}
                  </div>
                </div>

                {message.typing ? (
                  <div className="px-3.5 py-3">
                    <Pip
                      mood={inferPipMoodFromContext(generatingStep, "thinking")}
                      size={38}
                      orientation="horizontal"
                      userInstruction={message.topic || message.text}
                      isAutoEdit={message.pipeline === "pipeline-b"}
                      question={cleanZeeDialogue(
                        generatingStep || "Planning your storyboard",
                        "thinking",
                        message.pipeline === "pipeline-b"
                      )}
                      interactive={true}
                    />
                  </div>
                ) : (message.beats || message.editPlan) ? (
                    <WonderStoryboard
                      key={message.id}
                      beats={message.beats ?? EMPTY_BEATS}
                      storyboard={message.storyboard}
                      editPlan={message.editPlan}
                      pipeline={message.pipeline}
                      pipelineBRunId={message.pipelineBRunId}
                      status={message.generationStatus}
                      error={message.generationError}
                      timing={message.timing}
                      tokenUsage={message.tokenUsage}
                      modelUsed={message.modelUsed}
                      engine={message.engine}
                      shortsCharged={message.shortsCharged}
                      voiceEnabled={message.voiceEnabled}
                      voiceTracks={message.voiceTracks}
                      format={message.format}
                      activeBeat={activeBeat}
                      isGenerating={isGenerating || isGeneratingCode}
                      generatingStep={generatingStep}
                      soundEffectsTrack={message.soundEffectsTrack}
                      onSoundTrackGenerated={(track) =>
                        updateMessage(message.id, { soundEffectsTrack: track, renderedVideoUrl: undefined })
                      }
                      onEdit={(scene) => {
                        setSelectedMessageId(message.id);
                        setInput(`Recreate scene ${scene}: `);
                        textareaRef.current?.focus();
                      }}
                      onRecreateScene={(
                        sceneIdx,
                        instruction,
                        customStart,
                        customEnd,
                        visualStyle
                      ) =>
                        handleRecreateSingleScene(
                          message,
                          sceneIdx,
                          instruction,
                          customStart,
                          customEnd,
                          visualStyle || "auto"
                        )
                      }
                      disabled={isGenerating || isGeneratingCode}
                      onPlay={() => {
                        setSelectedMessageId(message.id);
                        setIsMobilePreviewOpen(true);
                      }}
                      onRetry={() =>
                        handleOpenFullReel(
                          message.sparkCode ? message : { ...message, sparkCode: "" },
                          0,
                          { allowCodeGen: true }
                        )
                      }
                      onApproveCuts={() => handleApproveCuts(message)}
                      onRebuildCuts={(_customCuts, updatedState) => {
                        const bust = Date.now();
                        const rid = message.pipelineBRunId;
                        const rebuiltClean =
                          updatedState?.cleanVideoUrl ||
                          updatedState?.editPlan?.cleanVideoUrl ||
                          (rid ? `/api/pipeline-b/media/${rid}/clean?t=${bust}` : message.videoUrl);
                        updateMessage(message.id, {
                          generationStatus: "ready",
                          videoUrl: rebuiltClean,
                          finalDownloadUrl: rid
                            ? `/api/pipeline-b/media/${rid}/final?t=${bust}`
                            : message.finalDownloadUrl,
                          editPlan: updatedState?.editPlan || message.editPlan,
                          storyboard: updatedState?.manifest
                            ? { ...(message.storyboard || {}), ...updatedState.manifest }
                            : message.storyboard,
                          sparkCode:
                            updatedState?.motionCode ||
                            updatedState?.sparkCode ||
                            message.sparkCode,
                        });
                      }}
                      unifiedMode={true}
                    />
                ) : message.generationStatus === "error" ? (
                  <div className="px-3.5 py-3 text-[12px] text-rose-200 bg-rose-500/10 border-t border-rose-500/20 leading-relaxed">
                    {message.generationError || message.text || "Generation failed. Please retry."}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

