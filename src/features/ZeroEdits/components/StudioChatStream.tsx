import React from "react";
import {
  Lock,
  Scissors,
  Play,
  Download,
  Sparkles,
  RefreshCw,
  ChevronDown,
} from "lucide-react";
import Pip, {
  type PipMood,
  type PipAction,
  inferPipMoodFromContext,
  cleanZeeDialogue,
} from "./Pip";
import WonderStoryboard from "../stages/WonderStoryboard";
import { ENGINE_OPTIONS } from "../types";
import { estimateReelCost, USD_TO_INR, SHORTS_PER_REEL } from "../lib/pricing";
import type { StudioProject } from "../lib/studio-projects";
import type { ChatMessageItem, Beat } from "../types";

const EMPTY_BEATS: any[] = [];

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
  handleOpenFullReel: (msg: any, beatIdx?: number) => void;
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
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2 lg:px-2.5 pt-2 lg:pt-14 space-y-2.5 lg:space-y-5 pb-2 lg:pb-6"
    >
      {/* Active Locked Project / Series Identity Banner (desktop only for clean mobile chat) */}
      {activeProject && (
        <div className="hidden lg:flex w-full max-w-[780px] mx-auto rounded-[20px] border border-[#2A2E3D] bg-gradient-to-r from-[#14161D] via-[#181B24] to-[#14161D] p-2.5 lg:p-3 shadow-[0_4px_16px_rgba(0,0,0,0.5)] flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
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

      {/* Zee Welcome Banner (only shown before any storyboard/reel exists so it never duplicates the Storyboard status box) */}
      <div
        className={`w-full max-w-[780px] mx-auto rounded-[20px] border border-[#2A2E3D] bg-gradient-to-r from-[#14161D] via-[#181B24] to-[#14161D] p-3 sm:p-4 shadow-[0_4px_18px_rgba(0,0,0,0.5)] ${
          messages.some((m) => m.role === "assistant") ? "hidden" : ""
        }`}
      >
        <Pip
          mood={
            isGenerating || isGeneratingCode
              ? inferPipMoodFromContext(generatingStep, "thinking")
              : studioMode === "autoEdit" && editVideoName
              ? "listening"
              : input.trim().length > 0
              ? "listening"
              : "happy"
          }
          size={48}
          spin={false}
          orientation="horizontal"
          interactive={true}
          userInstruction={input.trim() || activeMessage?.topic || activeMessage?.text}
          isAutoEdit={studioMode === "autoEdit"}
          question={
            isGenerating || isGeneratingCode
              ? cleanZeeDialogue(generatingStep, "thinking", studioMode === "autoEdit")
              : studioMode === "autoEdit"
              ? editVideoName
                ? `"${editVideoName}" loaded. Tap Auto-Edit to trim & build your video!`
                : "Upload your video — I’ll trim retakes, cut dead air & animate it for you."
              : input.trim().length > 0
              ? `Ready to make your video: "${input.trim().slice(0, 48)}${input.trim().length > 48 ? "…" : ""}".`
              : "Tell me your idea or paste a script. Let’s make something good!"
          }
        />
      </div>

      {visibleMessages.map((message, messageIndex) => {
        const isSelectedReel = activeMessage?.id === message.id;
        return (
          <div
            key={message.id}
            id={`msg-${message.id}`}
            ref={
              messageIndex === visibleMessages.length - 1
                ? (latestMessageRef as React.RefObject<HTMLDivElement>)
                : undefined
            }
            className="flex w-full max-w-[780px] mx-auto scroll-mt-24 transition-all duration-300 justify-start"
          >
            <div className="w-full flex flex-col gap-2">
                <div
                  className={`rounded-[20px] bg-[#14161D] border transition-all duration-300 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.5)] overflow-hidden ${
                    isSelectedReel
                      ? "border-[#D5FF40] ring-4 ring-[#D5FF40]/10 shadow-[0_16px_40px_-16px_rgba(213,255,64,0.2)]"
                      : "border-[#2A2E3D]"
                  }`}
                >
                  {/* Single Unified Header (Desktop & Mobile) showing tokens, ₹ amount, and Shorts credits */}
                  <div className="flex flex-wrap lg:flex-nowrap px-3 lg:px-4 py-2 lg:py-2.5 items-center justify-between gap-2 border-b border-[#2A2E3D]/60 bg-[#0A0B0E]/50">
                    <div className="flex items-center gap-2 lg:gap-2.5 min-w-0">
                      <div className="shrink-0 flex items-center justify-center">
                        <Pip
                          mood={
                            message.generationStatus === "error"
                              ? "concerned"
                              : message.typing ||
                                (isGenerating && messageIndex === messages.length - 1)
                              ? "thinking"
                              : message.generationStatus === "storyboarding"
                              ? message.pipeline === "pipeline-b"
                                ? "idea"
                                : "thinking"
                              : message.generationStatus === "rendering"
                              ? "writing"
                              : message.pipeline === "pipeline-b" && message.videoUrl
                              ? "excited"
                              : isSelectedReel && currentBeats[activeBeat]
                              ? "happy"
                              : "idle"
                          }
                          size={26}
                          interactive={false}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="mono text-[10.5px] lg:text-[11px] font-bold tracking-[0.08em] text-white flex items-center gap-1.5 flex-wrap">
                          <span>ZEE • ZEROEDITS</span>
                          {isSelectedReel && (
                            <span className="px-1.5 py-0.2 rounded-full bg-[rgba(213,255,64,0.15)] text-[#D5FF40] text-[8px] lg:text-[8.5px] uppercase font-semibold">
                              Active In Preview
                            </span>
                          )}
                        </div>
                        <div className="mono text-[9px] lg:text-[9.5px] text-[#C0C2B8] flex flex-wrap items-center gap-x-1 gap-y-0.5 mt-0.5">
                          <span className="capitalize">{message.format || "paperCard"}</span>
                          <span>•</span>
                          <span>{message.timing || "15s"}</span>
                          <span>•</span>
                          <span>{message.voice || "EN-IN"}</span>
                          {message.beats && (
                            <>
                              <span>•</span>
                              <span className="font-semibold text-[#D5FF40]">
                                {message.beats.length} scenes
                              </span>
                            </>
                          )}
                          {(message.tokenUsage?.totalTokens || message.shortsCharged !== undefined) ? (
                            (() => {
                              const cost = estimateReelCost(message);
                              const hasTokens = Boolean(message.tokenUsage?.totalTokens);
                              return (
                                <>
                                  {hasTokens && (
                                    <>
                                      <span>•</span>
                                      <span
                                        className="font-semibold text-white"
                                        title={`Zee • ${
                                          ENGINE_OPTIONS.find((e) => e.id === message.engine)?.label ||
                                          "Smart"
                                        } — ${message.tokenUsage!.promptTokens.toLocaleString()} in + ${message.tokenUsage!.completionTokens.toLocaleString()} out${
                                          message.tokenUsage!.estimated ? " (estimated)" : ""
                                        }\nAI cost ₹${(cost.llmUsd * USD_TO_INR).toFixed(2)}${
                                          message.voiceEnabled
                                            ? ` + voice ₹${cost.voiceInr.toFixed(2)}`
                                            : ""
                                        } @ ₹${USD_TO_INR}/USD`}
                                      >
                                        {(message.tokenUsage!.totalTokens || 0).toLocaleString()} tokens
                                        {message.tokenUsage!.estimated ? " ~" : ""}
                                      </span>
                                      <span>•</span>
                                      <span
                                        className="font-semibold text-emerald-300"
                                        title={`Estimated AI${message.voiceEnabled && cost.voiceInr > 0 ? " + voiceover" : ""} cost: $${cost.totalUsd.toFixed(4)} USD (₹${cost.totalInr.toFixed(2)})`}
                                      >
                                        ₹{cost.totalInr.toFixed(2)}
                                      </span>
                                    </>
                                  )}
                                  <span>•</span>
                                  <span
                                    className="font-semibold text-[#D5FF40]"
                                    title={`Shorts deducted: ${cost.shorts} Shorts${
                                      cost.shorts > SHORTS_PER_REEL
                                        ? ` (includes scene recreations)`
                                        : ""
                                    }`}
                                  >
                                    {cost.shorts} Shorts
                                  </span>
                                </>
                              );
                            })()
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`shrink-0 flex items-center gap-1.5 px-2 lg:px-2.5 py-0.5 rounded-full border mono text-[8.5px] lg:text-[9.5px] font-semibold ${
                        message.generationStatus === "ready"
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                          : message.generationStatus === "storyboarding"
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                          : message.generationStatus === "rendering"
                          ? "bg-sky-500/10 border-sky-500/30 text-sky-400"
                          : message.generationStatus === "error"
                          ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                          : "bg-[#0A0B0E] border-[#2A2E3D] text-[#C0C2B8]"
                      }`}
                    >
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${
                          message.generationStatus === "ready"
                            ? "bg-emerald-500 animate-pulse shadow-sm shadow-emerald-500/50"
                            : message.generationStatus === "storyboarding"
                            ? "bg-amber-500 animate-ping"
                            : message.generationStatus === "rendering"
                            ? "bg-sky-500 animate-pulse"
                            : message.generationStatus === "error"
                            ? "bg-rose-500"
                            : "bg-emerald-500"
                        }`}
                      />
                      <span>
                        {message.generationStatus === "storyboarding"
                          ? "ZEE IS PLANNING"
                          : message.generationStatus === "rendering"
                          ? `ZEE IS CREATING • ${(
                              ENGINE_OPTIONS.find((e) => e.id === message.engine)?.label ||
                              "Smart"
                            ).toUpperCase()}`
                          : message.generationStatus === "error"
                          ? "NEEDS A RETRY"
                          : message.generationStatus === "ready"
                          ? "VIDEO READY"
                          : "STORYBOARD READY"}
                      </span>
                    </div>
                  </div>

                  {message.typing ? (
                    <div className="px-4.5 pb-4 pt-3">
                      <Pip
                        mood={inferPipMoodFromContext(generatingStep, "thinking")}
                        size={42}
                        orientation="horizontal"
                        userInstruction={message.topic || message.text}
                        isAutoEdit={message.pipeline === "pipeline-b"}
                        question={cleanZeeDialogue(
                          generatingStep || "Thinking a story for you...",
                          "thinking",
                          message.pipeline === "pipeline-b"
                        )}
                        interactive={true}
                      />
                    </div>
                  ) : (
                    <>
                      {/* Compact 1-Line Prompt Reflection & Direct Preview Trigger */}
                      <div
                        onClick={() => {
                          setSelectedMessageId(message.id);
                          setIsMobilePreviewOpen(true);
                        }}
                        className="px-4 py-2 border-b border-[#2A2E3D]/40 bg-[#0A0B0E]/20 cursor-pointer hover:bg-[#0A0B0E]/40 transition"
                      >
                        <div className="w-full flex items-center justify-between gap-3 text-left">
                          <div className="min-w-0 flex-1 flex items-baseline gap-2 overflow-hidden">
                            <span className="mono text-[9px] uppercase tracking-wider font-bold text-[#D5FF40] shrink-0">
                              PROMPT
                            </span>
                            <span
                              title={message.topic || message.text}
                              className="text-[#C0C2B8] text-[12.5px] truncate block font-sans"
                            >
                              {String(message.topic || message.text || "")
                                .replace(/\s+/g, " ")
                                .trim()}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedMessageId(message.id);
                              setIsMobilePreviewOpen(true);
                            }}
                            className={`shrink-0 flex items-center gap-1.5 mono text-[9.5px] uppercase font-bold transition rounded-full px-2.5 py-1 cursor-pointer ${
                              isSelectedReel
                                ? "bg-[#D5FF40] text-[#0A0B0E] shadow-xs"
                                : "bg-[#0A0B0E] border border-[#2A2E3D] text-[#C0C2B8] hover:border-[#D5FF40] hover:text-[#D5FF40]"
                            }`}
                          >
                            <Play size={10} className="fill-current" />
                            <span>{isSelectedReel ? "Playing Preview" : "Play Preview"}</span>
                          </button>
                        </div>
                      </div>

                      {(message.beats || message.editPlan) && (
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
                            updateMessage(message.id, { soundEffectsTrack: track })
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
                            handleOpenFullReel(message);
                          }}
                          onRetry={() =>
                            handleOpenFullReel(
                              message.sparkCode ? message : { ...message, sparkCode: "" }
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
                              sparkCode: updatedState?.motionCode || updatedState?.sparkCode || message.sparkCode,
                            });
                          }}
                          unifiedMode={true}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
          </div>
        );
      })}
    </div>
  );
}

