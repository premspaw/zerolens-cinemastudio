"use client";

import React, { useEffect, useMemo, useState } from "react";
import { GraduationCap } from "lucide-react";
import Pip from "@zeroedits/components/Pip";
import {
  type AgentTemplate,
  type FilmDeliverable,
  type FilmDelivery,
  type FilmFormat,
  type ScriptDraft,
  type ScriptHook,
  type ScriptLength,
  type SeriesProject,
  draftText,
} from "../types";
import ScriptEditorHeader from "./ScriptEditorHeader";
import ScriptEditorControls from "./ScriptEditorControls";
import ScriptEditorDictationBanner from "./ScriptEditorDictationBanner";
import ScriptEditorStoryQuestions from "./ScriptEditorStoryQuestions";
import ScriptEditorBeatsList from "./ScriptEditorBeatsList";
import ScriptEditorActionBar from "./ScriptEditorActionBar";
import ScriptEditorSoundDesign from "./ScriptEditorSoundDesign";
import {
  SOUND_LABELS,
  nextSoundKind,
  planSceneSoundDesign,
  playSceneSound,
  type SceneSoundCue,
  type SceneSoundKind,
} from "../lib/sceneSoundDesign";
import { FilmStorytellerDeck, FilmWriterToolbar } from "./FilmStorytellerDeck";

interface ScriptEditorProps {
  activeDraft: ScriptDraft | null;
  activeMemory: any;
  storyMode: "memory" | "direct";
  standaloneStory: string;
  lastDictation: string;
  message: string;
  loadingScript: boolean;
  chatLoading: boolean;
  scriptError: string;
  zIsWorking: boolean;
  workingSeconds: number;
  dictationActive: boolean;
  voiceCapturing: boolean;
  voiceTranscribing: boolean;
  pendingTranscript: string;
  liveTranscript: string;
  draftView: "storyboard" | "complete" | "film";
  scriptLength: ScriptLength;
  suggestedScriptLength: ScriptLength | null;
  estimateWords: number;
  estimateSeconds: number;
  scriptWordCount: number;
  formatDuration: string;
  hookOptions: ScriptHook[];
  activeCtas: string[];
  scriptLocked: boolean;
  copied: boolean;
  // Film Writer (film-storyteller skill) props
  agentTemplate?: AgentTemplate;
  onSetAgentTemplate?: (t: AgentTemplate) => void;
  filmFormat?: FilmFormat;
  onSetFilmFormat?: (f: FilmFormat) => void;
  filmDelivery?: FilmDelivery;
  onSetFilmDelivery?: (d: FilmDelivery) => void;
  filmDeliverable?: FilmDeliverable;
  onSetFilmDeliverable?: (d: FilmDeliverable) => void;
  filmLanguage?: string;
  onSetFilmLanguage?: (l: string) => void;
  filmGenre?: string;
  onSetFilmGenre?: (g: string) => void;
  episodeNumber?: number;
  onSetEpisodeNumber?: (n: number) => void;
  seriesTitle?: string;
  onSetSeriesTitle?: (s: string) => void;
  seriesEngine?: string;
  onSetSeriesEngine?: (s: string) => void;
  seriesList?: SeriesProject[];
  activeSeries?: SeriesProject | null;
  onSelectSeries?: (s: SeriesProject | null) => void;
  onSelectSeriesEpisode?: (s: SeriesProject, ep: number) => void;
  // Handlers
  onGenerateScript: () => void;
  onSetDraftView: (view: "storyboard" | "complete" | "film") => void;
  onSetScriptLength: (len: ScriptLength) => void;
  onCompleteRewrite: () => void;
  onToggleVoiceInput: () => void;
  onCancelVoiceInput: () => void;
  onUseVoiceTranscript: () => void;
  onPendingTranscriptChange: (val: string) => void;
  onCancelScriptRequest: () => void;
  onSendToZ: (instruction: string) => void;
  onCopyScript: () => void;
  onToggleScriptLock: () => void;
  onOpenRecording: () => void;
  onSwitchToStudio?: (fullScriptText?: string, title?: string) => void;
  onTeachFromEditedScript?: (editedText: string) => void;
  onOpenTrainPanel?: () => void;
  trainingCount?: number;
}

export function ScriptEditor({
  activeDraft,
  activeMemory,
  storyMode,
  standaloneStory,
  lastDictation,
  message,
  loadingScript,
  chatLoading,
  scriptError,
  zIsWorking,
  workingSeconds,
  dictationActive,
  voiceCapturing,
  voiceTranscribing,
  pendingTranscript,
  liveTranscript,
  draftView,
  scriptLength,
  suggestedScriptLength,
  estimateWords,
  estimateSeconds,
  scriptWordCount,
  formatDuration,
  hookOptions,
  activeCtas,
  scriptLocked,
  copied,
  agentTemplate = "creator-voice",
  onSetAgentTemplate,
  filmFormat = "film",
  onSetFilmFormat,
  filmDelivery = "standalone",
  onSetFilmDelivery,
  filmDeliverable = "full_script",
  onSetFilmDeliverable,
  filmLanguage = "English",
  onSetFilmLanguage,
  filmGenre = "Drama",
  onSetFilmGenre,
  episodeNumber = 1,
  onSetEpisodeNumber,
  seriesTitle = "",
  onSetSeriesTitle,
  seriesEngine = "",
  onSetSeriesEngine,
  seriesList = [],
  activeSeries = null,
  onSelectSeries,
  onSelectSeriesEpisode,
  onGenerateScript,
  onSetDraftView,
  onSetScriptLength,
  onCompleteRewrite,
  onToggleVoiceInput,
  onCancelVoiceInput,
  onUseVoiceTranscript,
  onPendingTranscriptChange,
  onCancelScriptRequest,
  onSendToZ,
  onCopyScript,
  onToggleScriptLock,
  onOpenRecording,
  onSwitchToStudio,
  onTeachFromEditedScript,
  onOpenTrainPanel,
  trainingCount = 0,
}: ScriptEditorProps) {
  const [editedScript, setEditedScript] = useState("");
  useEffect(() => { setEditedScript(activeDraft ? draftText(activeDraft) : ""); }, [activeDraft]);
  const scriptChanged = Boolean(activeDraft) && editedScript.trim() !== draftText(activeDraft).trim();

  // Sound Design: one story-demanded cue per scene. Auto-planned from the
  // draft; the creator can swap/mute individual scenes while editing.
  const [soundKindOverrides, setSoundKindOverrides] = useState<Record<number, SceneSoundKind>>({});
  const [mutedSoundIndexes, setMutedSoundIndexes] = useState<Set<number>>(new Set());
  useEffect(() => { setSoundKindOverrides({}); setMutedSoundIndexes(new Set()); }, [activeDraft]);
  const soundCues = useMemo<SceneSoundCue[]>(() => {
    if (!activeDraft) return [];
    return planSceneSoundDesign(activeDraft).map((cue) => {
      const override = soundKindOverrides[cue.beatIndex];
      return override && override !== cue.kind
        ? { ...cue, kind: override, label: SOUND_LABELS[override], description: `${SOUND_LABELS[override]} — scene ${cue.beatIndex + 1} (creator swapped)` }
        : cue;
    });
  }, [activeDraft, soundKindOverrides]);
  return (
    <section className="oks-zone-stage relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[#2A2E3D] bg-[#14161D] p-3.5 shadow-2xl font-['Poppins',sans-serif]">
      {/* Top Header */}
      <ScriptEditorHeader
        storyMode={storyMode}
        activeMemory={activeMemory}
        activeDraft={activeDraft}
        standaloneStory={standaloneStory}
        loadingScript={loadingScript}
        chatLoading={chatLoading}
        onGenerateScript={onGenerateScript}
        onOpenTrainPanel={onOpenTrainPanel}
        trainingCount={trainingCount}
      />

      {/* Agent Template / Film Writer Skill Toolbar */}
      {onSetAgentTemplate &&
        onSetFilmFormat &&
        onSetFilmDelivery &&
        onSetFilmDeliverable &&
        onSetFilmLanguage &&
        onSetFilmGenre &&
        onSetEpisodeNumber &&
        onSetSeriesTitle &&
        onSetSeriesEngine &&
        onSelectSeries &&
        onSelectSeriesEpisode && (
          <FilmWriterToolbar
            agentTemplate={agentTemplate}
            onSetAgentTemplate={onSetAgentTemplate}
            filmFormat={filmFormat}
            onSetFilmFormat={onSetFilmFormat}
            filmDelivery={filmDelivery}
            onSetFilmDelivery={onSetFilmDelivery}
            filmDeliverable={filmDeliverable}
            onSetFilmDeliverable={onSetFilmDeliverable}
            filmLanguage={filmLanguage}
            onSetFilmLanguage={onSetFilmLanguage}
            filmGenre={filmGenre}
            onSetFilmGenre={onSetFilmGenre}
            episodeNumber={episodeNumber}
            onSetEpisodeNumber={onSetEpisodeNumber}
            seriesTitle={seriesTitle}
            onSetSeriesTitle={onSetSeriesTitle}
            seriesEngine={seriesEngine}
            onSetSeriesEngine={onSetSeriesEngine}
            seriesList={seriesList}
            activeSeries={activeSeries}
            onSelectSeries={onSelectSeries}
            onSelectSeriesEpisode={onSelectSeriesEpisode}
          />
        )}

      {/* Controls: Film Deck vs Storyboard vs Complete Script Tabs & Length Selector */}
      <ScriptEditorControls
        draftView={draftView}
        onSetDraftView={onSetDraftView}
        scriptLength={scriptLength}
        onSetScriptLength={onSetScriptLength}
        suggestedScriptLength={suggestedScriptLength}
        estimateWords={estimateWords}
        estimateSeconds={estimateSeconds}
        onCompleteRewrite={onCompleteRewrite}
        activeDraft={activeDraft}
        chatLoading={chatLoading}
        loadingScript={loadingScript}
        agentTemplate={agentTemplate}
      />

      {/* Editor Body (Animated Dotted Matrix + Ambient Phosphor Nodes) */}
      <div className="oks-dotted-canvas relative mt-2.5 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[18px] border border-[#2E3448] px-3.5 py-3 shadow-[inset_0_0_45px_rgba(0,0,0,0.65)]">
        {/* Subtle animated corner registration marks & ambient glow */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-16 left-1/2 h-36 w-80 -translate-x-1/2 rounded-full bg-[#D5FF40]/[0.06] blur-3xl" />
          <div className="absolute -bottom-16 right-10 h-32 w-64 rounded-full bg-[#00FF87]/[0.05] blur-3xl" />
          <span className="absolute left-2.5 top-2.5 h-2 w-2 border-l border-t border-[#D5FF40]/40" />
          <span className="absolute right-2.5 top-2.5 h-2 w-2 border-r border-t border-[#00FF87]/40" />
          <span className="absolute bottom-2.5 left-2.5 h-2 w-2 border-b border-l border-[#00FF87]/40" />
          <span className="absolute bottom-2.5 right-2.5 h-2 w-2 border-b border-r border-[#D5FF40]/40" />
        </div>
        {/* Dictation Banner */}
        {dictationActive && (
          <ScriptEditorDictationBanner
            voiceCapturing={voiceCapturing}
            voiceTranscribing={voiceTranscribing}
            pendingTranscript={pendingTranscript}
            liveTranscript={liveTranscript}
            lastDictation={lastDictation}
            chatLoading={chatLoading}
            onToggleVoiceInput={onToggleVoiceInput}
            onCancelVoiceInput={onCancelVoiceInput}
            onUseVoiceTranscript={onUseVoiceTranscript}
            onPendingTranscriptChange={onPendingTranscriptChange}
          />
        )}

        {/* Z Working Banner */}
        {zIsWorking && (
          <div
            className="mb-2.5 flex shrink-0 items-center justify-between gap-3 rounded-[16px] border border-[#2A2E3D] bg-[#14161D] p-3"
            aria-live="polite"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#0A0B0E] border border-[#2A2E3D]">
                <Pip mood="thinking" size={26} interactive={false} className="!m-0" />
              </span>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold text-white">
                  {storyMode === "direct" ? "Z is shaping your story" : "Z is building from memory"}
                </p>
                <p className="mt-0.5 truncate text-[8.5px] text-[#C0C2B8]">
                  {workingSeconds}s ·{" "}
                  {storyMode === "direct"
                    ? standaloneStory || lastDictation || message
                    : activeMemory?.title}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelScriptRequest}
              className="shrink-0 rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-3 py-1 text-[8.5px] font-bold text-[#C0C2B8] hover:text-white transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Empty state */}
        {!activeDraft && !zIsWorking && !dictationActive && (
          <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
            {scriptError ? (
              <span className="text-sm font-semibold text-red-400">{scriptError}</span>
            ) : (
              <>
                {/* Animated Kinetic Constellation Ring */}
                <div className="relative grid h-20 w-20 place-items-center">
                  <span className="memory-brain-pulse absolute inset-0 rounded-full border border-[#D5FF40]/35" />
                  <span className="absolute inset-1.5 rounded-full border border-dashed border-[#00FF87]/40 animate-[spin_18s_linear_infinite]" />
                  <div className="relative grid h-12 w-12 place-items-center rounded-2xl border border-[#D5FF40]/50 bg-[#141824]/90 shadow-[0_0_24px_rgba(213,255,64,0.22)]">
                    <Pip mood="listening" size={32} interactive={false} className="!m-0" />
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="inline-block rounded-full border border-[#D5FF40]/30 bg-[#D5FF40]/10 px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-[#D5FF40]">
                    Storyboard Stage Ready
                  </span>
                  <p className="max-w-md text-[14.5px] font-medium leading-relaxed text-zinc-200">
                    {storyMode === "direct"
                      ? "Tell Z what happened today in the highlighted dock below, or use the mic to dictate."
                      : "Pick a memory card on the left and Z will craft the first draft in your voice."}
                  </p>
                </div>
                <button type="button" onClick={onOpenTrainPanel} className="inline-flex items-center gap-2 rounded-full border border-[#D5FF40]/50 bg-[#D5FF40]/10 px-4 py-2 text-xs font-black text-[#D5FF40] shadow-[0_0_16px_rgba(213,255,64,0.14)] transition hover:bg-[#D5FF40] hover:text-black cursor-pointer">
                  <GraduationCap size={14} />
                  {trainingCount ? `Z is trained on ${trainingCount} of your scripts/docs` : "Train Z on your own scripts first — it will sound like you"}
                </button>
              </>
            )}
          </div>
        )}

        {/* Content view: Film Storyteller Deck, Complete Script, or Storyboard */}
        {activeDraft && draftView === "film" ? (
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            <FilmStorytellerDeck
              activeDraft={activeDraft}
              onSendToZ={onSendToZ}
              chatLoading={chatLoading}
              episodeNumber={episodeNumber}
              onAdvanceEpisode={onSetEpisodeNumber}
            />
          </div>
        ) : activeDraft && draftView === "complete" ? (
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E3D] pb-2">
              <div>
                <p className="text-[8.5px] font-black uppercase tracking-[.14em] text-[#D5FF40]">
                  Word-for-Word Spoken Script
                </p>
                <p className="mt-0.5 text-[9px] text-[#C0C2B8]">
                  {scriptWordCount} words · Target {activeDraft.targetDurationSec || scriptLength}s ·{" "}
                  {formatDuration}
                </p>
              </div>
              <span className="rounded-full border border-[#2A2E3D] bg-[#14161D] px-2.5 py-1 text-[8px] font-bold text-[#D5FF40]">
                Reviewed by Z · Full Draft
              </span>
            </div>
            <textarea
              value={editedScript}
              onChange={(e) => setEditedScript(e.target.value)}
              aria-label="Edit your complete script"
              spellCheck={false}
              className="min-h-[280px] w-full flex-1 resize-none bg-transparent font-sans text-[16px] leading-[1.75] text-white outline-none selection:bg-[#D5FF40] selection:text-[#0A0B0E]"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2A2E3D] pt-3">
              <p className="text-[11px] leading-relaxed text-zinc-400">{scriptChanged ? "You edited this — save it and Z learns how you actually write." : "Edit any line directly. Your version becomes the teacher."}</p>
              <button type="button" disabled={!scriptChanged} onClick={() => onTeachFromEditedScript?.(editedScript)} className="inline-flex items-center gap-2 rounded-full bg-[#D5FF40] px-4 py-2 text-xs font-black text-black transition hover:bg-[#c3ef35] disabled:opacity-35">
                <GraduationCap size={14} /> Save my edits & teach Z
              </button>
            </div>
          </div>
        ) : activeDraft ? (
          <div className="min-h-0 flex-1 overflow-y-auto pr-1 space-y-2.5">
            {/* Hooks & Questions */}
            <ScriptEditorStoryQuestions
              activeDraft={activeDraft}
              hookOptions={hookOptions}
              activeCtas={activeCtas}
              chatLoading={chatLoading}
              onSendToZ={onSendToZ}
            />

            {/* Sound Design — cues generated from each scene's story */}
            <ScriptEditorSoundDesign
              activeDraft={activeDraft}
              cues={soundCues}
              mutedIndexes={mutedSoundIndexes}
            />

            {/* Beats List */}
            <ScriptEditorBeatsList
              activeDraft={activeDraft}
              activeMemory={activeMemory}
              scriptLength={scriptLength}
              scriptWordCount={scriptWordCount}
              soundCues={soundCues}
              mutedSoundIndexes={mutedSoundIndexes}
              onPlaySoundCue={(cue) => playSceneSound(cue.kind, cue.intensity)}
              onSwapSoundCue={(cue) => {
                const next = nextSoundKind(cue.kind, cue.beatIndex);
                setSoundKindOverrides((prev) => ({ ...prev, [cue.beatIndex]: next }));
                playSceneSound(next, cue.intensity);
              }}
              onToggleSoundCue={(cue) =>
                setMutedSoundIndexes((prev) => {
                  const nextSet = new Set(prev);
                  if (nextSet.has(cue.beatIndex)) nextSet.delete(cue.beatIndex);
                  else nextSet.add(cue.beatIndex);
                  return nextSet;
                })
              }
            />
          </div>
        ) : null}

        {scriptError && activeDraft && (
          <p className="mt-2 rounded-xl border border-red-500/30 bg-red-500/10 p-2 text-[9px] text-red-400">
            {scriptError}
          </p>
        )}

        {/* Action Bar */}
        {activeDraft && (
          <ScriptEditorActionBar
            activeDraft={activeDraft}
            copied={copied}
            onCopyScript={onCopyScript}
            scriptLocked={scriptLocked}
            onToggleScriptLock={onToggleScriptLock}
            onOpenRecording={onOpenRecording}
            onSwitchToStudio={onSwitchToStudio}
          />
        )}
      </div>
    </section>
  );
}

export default ScriptEditor;
