"use client";

import React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { STUDIO_COLOR_PALETTES, type ScriptRoomProps } from "./script-room/types";
import { useScriptRoom } from "./script-room/useScriptRoom";
import { MemoryGalleryRail } from "./script-room/components/MemoryGalleryRail";
import { InspirationRail } from "./script-room/components/InspirationRail";
import { ScriptEditor } from "./script-room/components/ScriptEditor";
import { ScriptChatBar } from "./script-room/components/ScriptChatBar";
import { ScriptTeleprompterModal } from "./script-room/components/ScriptTeleprompterModal";
import { InstagramPlanModal } from "./script-room/components/InstagramPlanModal";
import TrainMyAgentPanel from "./script-room/components/TrainMyAgentPanel";

export default function ScriptRoom(props: ScriptRoomProps) {
  const room = useScriptRoom(props);
  const activePalette = STUDIO_COLOR_PALETTES[0]!;

  React.useEffect(() => {
    if (!room.toast) return;
    const timer = setTimeout(() => {
      room.setToast("");
    }, 2400);
    return () => clearTimeout(timer);
  }, [room.toast, room.setToast]);

  return (
    <div className="script-room-theme oks-dotted-stage relative h-dvh min-h-[620px] overflow-hidden bg-[#0A0B0E] text-white">
      {/* Multi-color ambient background glow accents based on active Color Theory Palette */}
      <motion.div
        className="pointer-events-none absolute -left-28 top-10 h-80 w-80 rounded-full blur-3xl"
        style={{ backgroundColor: activePalette.ambientLeft }}
        animate={{ x: [0, 20, 0], y: [0, 15, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="pointer-events-none absolute -right-24 top-24 h-80 w-80 rounded-full blur-3xl"
        style={{ backgroundColor: activePalette.ambientRight }}
        animate={{ x: [0, -18, 0], y: [0, -12, 0] }}
        transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="pointer-events-none absolute left-1/3 bottom-12 h-72 w-96 rounded-full blur-3xl"
        style={{ backgroundColor: activePalette.ambientCenter }}
        animate={{ x: [0, 14, -10, 0], y: [0, -14, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />

      <div className="relative mx-auto flex h-full max-w-[1560px] flex-col px-2.5 pb-0 pt-14 sm:px-3.5 lg:px-4 lg:pt-[68px]">
        {/* 3-Column Studio Grid Layout (Full Height — No Top Header) */}
        <div className={`grid min-h-0 flex-1 grid-cols-1 items-stretch gap-3 pb-2 ${room.railLayoutClass}`}>
          {/* Left: Memory Gallery & Tell Story (2 Tabs) */}
          <MemoryGalleryRail
            isOpen={room.memoryRailOpen}
            onToggle={room.setMemoryRailOpen}
            memories={room.memories}
            topPicks={room.topPicks}
            activeMemoryId={room.activeMemory?.id}
            onSelectMemory={room.selectMemory}
            hydrated={room.hydrated}
            brainFeedCount={room.brainFeedCount}
          />

          {/* Center Main Stage (Full Height Script Board / Storyboard) */}
          <main className="oks-zone-stage-wrap relative mx-auto flex min-h-0 min-w-0 w-full max-w-[900px] flex-col gap-2 p-2 pb-[102px]">
            {/* Script Editor Canvas */}
            <ScriptEditor
              activeDraft={room.activeDraft}
              activeMemory={room.activeMemory}
              storyMode={room.storyMode}
              standaloneStory={room.standaloneStory}
              lastDictation={room.lastDictation}
              message={room.message}
              loadingScript={room.loadingScript}
              chatLoading={room.chatLoading}
              scriptError={room.scriptError}
              zIsWorking={room.zIsWorking}
              workingSeconds={room.workingSeconds}
              dictationActive={room.dictationActive}
              voiceCapturing={room.voiceCapturing}
              voiceTranscribing={room.voiceTranscribing}
              pendingTranscript={room.pendingTranscript}
              liveTranscript={room.liveTranscript}
              draftView={room.draftView}
              scriptLength={room.scriptLength}
              suggestedScriptLength={room.suggestedScriptLength}
              estimateWords={room.estimateWords}
              estimateSeconds={room.estimateSeconds}
              scriptWordCount={room.scriptWordCount}
              formatDuration={room.formatDuration}
              hookOptions={room.hookOptions}
              activeCtas={room.activeCtas}
              scriptLocked={room.scriptLocked}
              copied={room.copied}
              onGenerateScript={room.generateScript}
              onSetDraftView={room.setDraftView}
              onSetScriptLength={room.setScriptLength}
              onCompleteRewrite={room.completeRewrite}
              onToggleVoiceInput={room.toggleVoiceInput}
              onCancelVoiceInput={room.cancelVoiceInput}
              onUseVoiceTranscript={room.useVoiceTranscript}
              onPendingTranscriptChange={room.setPendingTranscript}
              onCancelScriptRequest={room.cancelScriptRequest}
              onSendToZ={room.sendToZ}
              onCopyScript={room.copyScript}
              onToggleScriptLock={room.toggleScriptLock}
              onOpenRecording={room.openRecording}
              onSwitchToStudio={props.onSwitchToStudio}
              onTeachFromEditedScript={room.teachFromEditedScript}
              onOpenTrainPanel={() => room.setTrainPanelOpen(true)}
              trainingCount={room.trainingCount}
              agentTemplate={room.agentTemplate}
              onSetAgentTemplate={room.setAgentTemplate}
              filmFormat={room.filmFormat}
              onSetFilmFormat={room.setFilmFormat}
              filmDelivery={room.filmDelivery}
              onSetFilmDelivery={room.setFilmDelivery}
              filmDeliverable={room.filmDeliverable}
              onSetFilmDeliverable={room.setFilmDeliverable}
              filmLanguage={room.filmLanguage}
              onSetFilmLanguage={room.setFilmLanguage}
              filmGenre={room.filmGenre}
              onSetFilmGenre={room.setFilmGenre}
              episodeNumber={room.episodeNumber}
              onSetEpisodeNumber={room.setEpisodeNumber}
              seriesTitle={room.seriesTitle}
              onSetSeriesTitle={room.setSeriesTitle}
              seriesEngine={room.seriesEngine}
              onSetSeriesEngine={room.setSeriesEngine}
              seriesList={room.seriesList}
              activeSeries={room.activeSeries}
              onSelectSeries={room.selectSeries}
              onSelectSeriesEpisode={room.selectSeriesEpisode}
            />

            {/* Floating Chat Input Bar */}
            <ScriptChatBar
              storyMode={room.storyMode}
              onSetStoryMode={room.setStoryMode}
              memoriesCount={room.memories.length}
              chat={room.chat}
              message={room.message}
              onMessageChange={room.setMessage}
              onSend={() => void room.sendToZ()}
              chatLoading={room.chatLoading}
              voiceCapturing={room.voiceCapturing}
              voiceTranscribing={room.voiceTranscribing}
              onToggleVoice={() => void room.toggleVoiceInput()}
              activeDraft={room.activeDraft}
              activeMemory={room.activeMemory}
              loadingScript={room.loadingScript}
              recalledScripts={room.recalledScripts}
              onToggleTagScript={room.toggleTagScript}
            />
          </main>

          {/* Right: Saved Scripts, Series Episode Planner (1–10 Eps) & Recall Vault */}
          <InspirationRail
            isOpen={room.inspirationRailOpen}
            onToggle={room.setInspirationRailOpen}
            savedReels={room.savedReels}
            activeMemory={room.activeMemory}
            activeDraft={room.activeDraft}
            chatLoading={room.chatLoading}
            onReuseReelFormat={room.reuseReelFormat as any}
            onOpenInstagramPlan={() => room.setInstagramPlanOpen(true)}
            savedScripts={room.savedScripts}
            taggedScriptIds={room.taggedScriptIds}
            episodeNumber={room.episodeNumber}
            totalPlannedEpisodes={room.totalPlannedEpisodes}
            seriesList={room.seriesList}
            activeSeries={room.activeSeries}
            onSetTotalPlannedEpisodes={room.setTotalPlannedEpisodes}
            onSaveActiveScript={room.saveActiveScriptToVault}
            onToggleTagScript={room.toggleTagScript}
            onLoadSavedScript={room.loadSavedScript}
            onDeleteSavedScript={room.deleteSavedScript}
            onPlanNextEpisode={room.planNextEpisode}
          />
        </div>
      </div>

      {/* Modals & Overlays */}
      <AnimatePresence>
        {room.instagramPlanOpen && (
          <InstagramPlanModal
            isOpen={room.instagramPlanOpen}
            onClose={() => room.setInstagramPlanOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {room.recordingOpen && room.activeDraft && (
          <ScriptTeleprompterModal
            isOpen={room.recordingOpen}
            activeDraft={room.activeDraft}
            videoRef={room.videoRef}
            teleprompterScrollRef={room.teleprompterScrollRef}
            cameraReady={room.cameraReady}
            recording={room.recording}
            recordingSeconds={room.recordingSeconds}
            mobileRecordUrl={room.mobileRecordUrl}
            mobileStatus={room.mobileStatus}
            teleprompterAutoScroll={room.teleprompterAutoScroll}
            teleprompterSpeed={room.teleprompterSpeed}
            onEnableCamera={room.enableCamera}
            onStartRecording={room.startRecording}
            onStopRecording={room.stopRecording}
            onToggleAutoScroll={() => room.setTeleprompterAutoScroll((scrolling) => !scrolling)}
            onSetTeleprompterSpeed={room.setTeleprompterSpeed}
            onCopyScript={room.copyScript}
            onClose={() => {
              if (room.recording) room.stopRecording();
              else {
                room.stopCamera();
                room.setRecordingOpen(false);
              }
            }}
          />
        )}
      </AnimatePresence>

      <TrainMyAgentPanel
        isOpen={room.trainPanelOpen}
        onClose={() => room.setTrainPanelOpen(false)}
        activeTemplate={room.agentTemplate}
        onSelectTemplate={room.setAgentTemplate}
      />

      {/* Toast Notification */}
      {(() => {
        const toastOverlay = (
          <div className="fixed top-[calc(env(safe-area-inset-top,0px)+12px)] inset-x-0 z-[100016] flex justify-center px-3 pointer-events-none">
            <AnimatePresence>
              {room.toast && (
                <motion.div
                  role="status"
                  aria-live="polite"
                  initial={{ opacity: 0, y: -12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.96, transition: { duration: 0.16 } }}
                  className="pointer-events-auto inline-flex items-center gap-2 max-w-[min(92vw,340px)] rounded-full border border-[#D5FF40]/45 bg-[#0E1119]/95 px-3 py-1.5 text-[11px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                >
                  <span className="font-mono text-[8.5px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-full border border-[#D5FF40]/40 bg-[#D5FF40]/15 text-[#D5FF40] shrink-0 leading-none">
                    SCRIPT
                  </span>
                  <span className="truncate">{room.toast}</span>
                  <button
                    type="button"
                    onClick={() => room.setToast("")}
                    aria-label="Dismiss notification"
                    className="w-4 h-4 rounded-full hover:bg-white/10 grid place-items-center text-white/50 hover:text-white shrink-0 cursor-pointer"
                  >
                    <X size={10} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
        if (typeof document !== "undefined" && document.body) {
          return createPortal(toastOverlay, document.body);
        }
        return toastOverlay;
      })()}
    </div>
  );
}
