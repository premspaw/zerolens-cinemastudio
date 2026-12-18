import { usesSceneKeyframes } from './filmWorkflow.js';
import React, { useEffect, useState } from 'react';
import { AlertCircle, Bot, Check, FilePlus2, Film, FolderOpen, Loader2, MapPin, Plus, Square, Trash2 } from 'lucide-react';
import {
  Icon3DCamera,
  Icon3DClapper,
  Icon3DPlay,
  Icon3DScissors,
  Icon3DScript,
  Icon3DSoundWave,
  Icon3DSparkles,
  Icon3DSwap,
  Icon3DUpload,
  Icon3DUser,
} from '../ZeroEdits/components/SketchDirectorIcons';
import './PipelineCStoryboard.css';
import {
  isMagi2Engine,
  isHappyWanVideoModel,
  isMayaEngine,
  videoEngineDisplayName,
  videoRatePerSecondShorts,
} from './stylesHelpers';

const TABS = [
  ['Workflow', Icon3DSparkles, 'border-violet-400/35 bg-violet-500/15 text-violet-200'],
  ['Script', Icon3DScript, 'border-amber-400/35 bg-amber-500/15 text-amber-200'],
  ['Cast', Icon3DUser, 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'],
  ['Scenes', Icon3DClapper, 'border-sky-400/35 bg-sky-500/15 text-sky-200'],
  ['Cuts', Icon3DScissors, 'border-rose-400/35 bg-rose-500/15 text-rose-200'],
  ['Audio', Icon3DSoundWave, 'border-teal-400/35 bg-teal-500/15 text-teal-200'],
];
const STAGES = [
  ['planning', 'Story plan', Icon3DSparkles],
  ['character', 'Cast & places', Icon3DUser],
  ['keyframes', 'Scene images', Icon3DCamera],
  ['motion', 'Create video', Icon3DClapper],
  ['voice', 'Final edit', Icon3DPlay],
];

export default function PipelineCStoryboard({
  workspace,
  beats,
  assets,
  characters,
  selectedTemplate,
  selected,
  setSelected,
  boardTab,
  setBoardTab,
  continuityLocked,
  toggleContinuity,
  busy,
  onStop,
  canResume,
  onResume,
  onNewStory,
  startingNewStory = false,
  onDeleteStory,
  deletingStoryId = '',
  recreatingBeatId,
  onRecreateBeat,
  recreatingCharacterId,
  onRecreateCharacter,
  recreatingLocationId,
  onRecreateLocation,
  onAddLocation,
  onUpdateLocation,
  onToggleLocationScene,
  onToggleReusableCharacter,
  sceneEditFor,
  updateSceneEdit,
  applyStoryboardCuts,
  storageSyncStatus = 'idle',
  storageSyncError = '',
  onRetryStorageSync,
  savedStories = [],
  savedStoriesLoading = false,
  savedStoriesError = '',
  openingStoryId = '',
  onOpenStory,
  onOpenMobilePreview,
  hasPreviewReady = false,
}) {
  const [showSavedToast, setShowSavedToast] = useState(false);
  const currentTemplateId = workspace.templateId !== undefined ? workspace.templateId : selectedTemplate;
  const adStrategy = currentTemplateId === 'productAd' ? workspace.plan?.adStrategy : null;
  const adConcepts = currentTemplateId === 'productAd' && Array.isArray(workspace.plan?.adConcepts) ? workspace.plan.adConcepts : [];
  const adEvaluation = currentTemplateId === 'productAd' ? workspace.plan?.adEvaluation : null;
  const agentTrace = Array.isArray(workspace.agentTrace) ? workspace.agentTrace : [];
  const agentClips = Array.isArray(workspace.plan?.clips) ? workspace.plan.clips.filter((clip) => Boolean(clip?.omniFlashPrompt)) : [];
  const showAgentBrain = Boolean(workspace.agentMode || workspace.agentBrief || agentTrace.length > 0 || agentClips.length > 0);
  const activeTemplate = workspace.templateName || (currentTemplateId === 'microDrama' ? 'Micro Drama' : currentTemplateId === 'productAd' ? 'Product Ad' : currentTemplateId === 'collageBroll' ? 'Collage B-Roll' : currentTemplateId === 'zack3d' ? 'Zack D 3D' : 'No Template');
  const locations = Array.isArray(workspace.plan?.locations) && workspace.plan.locations.length
    ? workspace.plan.locations
    : [{ locationId: 'location-1', name: 'Primary location', description: workspace.locationBible || 'Describe this location’s layout, materials, lighting, and defining landmarks.' }];
  const usesKeyframes = usesSceneKeyframes(currentTemplateId, workspace.agentMode);
  const activeStages = currentTemplateId === 'collageBroll'
    ? STAGES.filter(([key]) => key !== 'character')
    : !usesKeyframes
      ? STAGES.filter(([key]) => key !== 'keyframes')
      : STAGES;
  const stageKey = workspace.pipelineStage || workspace.status;
  const matchingStageIndex = activeStages.findIndex(([key]) => key === stageKey);
  const stageIndex = matchingStageIndex < 0 && busy ? 0 : matchingStageIndex;
  const isComplete = workspace.status === 'complete';
  const errorMessage = workspace.error || (workspace.status === 'error' ? workspace.stageMessage : '');
  const currentStoryIsSaved = savedStories.some((story) => story.storyId === workspace.activeStoryId);
  const showStorageNotice = storageSyncStatus === 'saving' || storageSyncStatus === 'error' || (storageSyncStatus === 'saved' && showSavedToast);
  const readableStorageError = /r2|cloudflare|bucket|s3|endpoint|http \d+/i.test(storageSyncError)
    ? 'Your story could not be saved to your account. Please retry.'
    : storageSyncError || 'Please retry.';
  const readableSavedStoriesError = /r2|cloudflare|bucket|s3|endpoint|http \d+|api server|vertex ai|gemini|nano banana|omni flash|ffmpeg/i.test(savedStoriesError)
    ? 'Could not load or open a saved story. Check your connection and retry.'
    : savedStoriesError;

  useEffect(() => {
    if (storageSyncStatus !== 'saved') {
      setShowSavedToast(false);
      return undefined;
    }
    setShowSavedToast(true);
    const timeout = window.setTimeout(() => setShowSavedToast(false), 3200);
  return () => window.clearTimeout(timeout);
  }, [storageSyncStatus, workspace.activeStoryId]);

  const activeStoryAssets = workspace.activeStoryId
    ? (assets || []).filter((a) => a.storyId === workspace.activeStoryId)
    : [];
  const generatedImagesCount = activeStoryAssets.filter((a) => a.kind === 'Images' && a.badge !== 'UPLOADED').length;
  const omniSegmentVideos = activeStoryAssets.filter((a) => a.kind === 'Videos' && a.assetRole === 'omni-segment');
  const fallbackNonFinalVideos = activeStoryAssets.filter((a) => a.kind === 'Videos' && !String(a.badge || '').startsWith('FINAL CUT') && a.assetRole !== 'final-cut');
  const allStoryVideos = activeStoryAssets.filter((a) => a.kind === 'Videos');
  const countedVideos = omniSegmentVideos.length > 0
    ? omniSegmentVideos
    : fallbackNonFinalVideos.length > 0
      ? fallbackNonFinalVideos
      : allStoryVideos.slice(0, 1);
  const generatedVideoSeconds = countedVideos.reduce((sum, a) => sum + Math.max(0, Number(a.duration) || 0), 0);
  const planTokens = workspace.planTokenUsage || null;
  const planShorts = Number(workspace.planCostBreakdown?.shortsDeducted || 0);
  const imageShorts = generatedImagesCount * 1;
  const isMaya = isMayaEngine(workspace.videoEngine);
  const isMagi = isMagi2Engine(workspace.videoEngine);
  const isHappyWan = isHappyWanVideoModel(workspace.videoEngine);
  const videoRatePerSec = videoRatePerSecondShorts(workspace.videoEngine, workspace.resolution);
  const videoShorts = countedVideos.reduce(
    (sum, a) => sum + (Number(a.creditsCharged) > 0 ? Number(a.creditsCharged) : Math.ceil(videoRatePerSec * Math.max(0, Number(a.duration) || 0))),
    0
  );
  const totalPipelineCShorts = planShorts + imageShorts + videoShorts;

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-white/[.08] bg-[#101113]/95 shadow-[0_18px_60px_rgba(0,0,0,.25)]">
      <header className="shrink-0 border-b border-white/[.08] bg-[#101218]/90 px-3 py-1.5 sm:px-4 sm:py-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-violet-400/25 bg-violet-500/15">
              <Icon3DClapper className="size-3.5" />
            </span>
            <h1 className="truncate text-xs sm:text-[13px] font-semibold tracking-tight text-white">AI Storyboard</h1>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className={"hidden xl:flex max-w-[200px] min-w-0 items-center gap-1.5 text-right text-[12px] leading-snug " + (busy ? "text-[#d2ff58]" : workspace.status === "error" ? "text-rose-200" : "text-white/45")}>
              {busy && <Loader2 size={11} className="shrink-0 animate-spin" />}
              <span className="truncate">{workspace.status === "error" ? "Paused, see details below" : workspace.stageMessage || (workspace.topic ? "Story ready" : "Ready")}</span>
            </div>
            {busy && onStop && (
              <button
                type="button"
                onClick={onStop}
                title="Stop current generation"
                className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 text-[11px] font-bold text-rose-200 transition hover:bg-rose-500/30 hover:text-white active:scale-95 cursor-pointer"
              >
                <Square size={10} className="fill-current" />
                <span>Stop</span>
              </button>
            )}
            {onOpenMobilePreview && (
              <button
                type="button"
                onClick={onOpenMobilePreview}
                aria-label="Open Preview and Gallery"
                className="lg:hidden inline-flex h-7 shrink-0 items-center gap-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] px-3 text-[11px] font-extrabold tracking-tight text-[#08090C] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer"
              >
                <Film size={12} className="stroke-[2.4]" />
                <span>Preview</span>
                {hasPreviewReady && <span className="size-1.5 rounded-full bg-emerald-600 animate-pulse" />}
              </button>
            )}
          </div>
        </div>
        {busy && workspace.stageMessage && (
          <div className="mt-1.5 flex sm:hidden items-center gap-1.5 text-[11px] font-medium text-[#d2ff58]">
            <Loader2 size={11} className="shrink-0 animate-spin" />
            <span className="truncate">{workspace.stageMessage}</span>
          </div>
        )}
        {workspace.activeStoryId && showStorageNotice && <div role={storageSyncStatus === 'error' ? 'alert' : 'status'} aria-live="polite" className={"mt-1.5 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1 text-[12px] " + (storageSyncStatus === 'error' ? 'border-rose-300/20 bg-rose-400/[.06] text-rose-100/80' : storageSyncStatus === 'saving' ? 'border-sky-300/15 bg-sky-300/[.04] text-sky-100/75' : 'border-emerald-300/15 bg-emerald-300/[.035] text-emerald-100/70')}><span>{storageSyncStatus === 'error' ? readableStorageError : storageSyncStatus === 'saving' ? 'Saving this story to your account...' : 'Saved to your account.'}</span>{storageSyncStatus === 'error' && <button type="button" onClick={onRetryStorageSync} className="shrink-0 rounded-md border border-rose-200/20 px-2 py-1 text-rose-100 hover:bg-rose-200/10">Retry save</button>}</div>}

        {(workspace.status === 'error' || workspace.status === 'interrupted') && canResume && !busy && (
          <div role="alert" className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-rose-500/[.08] px-3 py-2 text-[11px]">
            <div className="min-w-0 flex-1 text-rose-100/90">
              <span className="font-semibold text-rose-200">Stopped at {activeStages[Math.max(0, stageIndex)]?.[1] || 'current step'}:</span>{' '}
              <span>{errorMessage || 'Completed scenes and references are saved.'}</span>
            </div>
            <button
              type="button"
              onClick={onResume}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#d2ff58] px-3 py-1.5 text-[11px] font-bold text-[#101113] shadow-[0_0_16px_rgba(210,255,88,.25)] transition hover:brightness-110 active:scale-95 cursor-pointer"
            >
              <Icon3DPlay className="w-3 h-3" />
              <span>Continue from here</span>
            </button>
          </div>
        )}

        <div className="relative isolate mt-1.5 sm:mt-2 px-0.5 sm:px-1 pb-0.5">
          <div className={"relative z-10 grid gap-1 " + (activeStages.length === 3 ? "grid-cols-3" : activeStages.length === 4 ? "grid-cols-4" : "grid-cols-5")}>
            {activeStages.map(([key, label, Icon], index) => {
              const active = busy && stageIndex === index;
              const failed = workspace.status === "error" && stageIndex === index;
              const reached = isComplete || stageIndex > index || (workspace.status === "draft" && index === 0);
              const nextReached = isComplete || stageIndex > index;
              const segmentActive = busy && stageIndex === index;
              const nodeStyle = failed
                ? "border-rose-400 bg-gradient-to-br from-rose-500 to-rose-700 text-white shadow-[0_0_20px_rgba(244,63,94,.55)]"
                : active
                  ? "border-[#d5ff40] bg-gradient-to-br from-[#232b12] via-[#131d24] to-[#111318] text-[#d5ff40] shadow-[0_0_22px_rgba(213,255,64,.48)]"
                  : reached
                    ? "border-[#eaff99] bg-gradient-to-br from-[#d5ff40] via-[#b8f528] to-[#10b981] text-[#090d05] shadow-[0_0_18px_rgba(213,255,64,.42)]"
                    : "border-white/15 bg-[#14161c] text-white/35";
              const labelStyle = failed
                ? "font-semibold text-rose-300"
                : active
                  ? "font-bold text-[#d5ff40] drop-shadow-[0_0_8px_rgba(213,255,64,.35)]"
                  : reached
                    ? "font-semibold text-[#d5ff40]"
                    : "text-white/40";
              return (
                <div key={key} aria-current={active || failed ? "step" : undefined} className="relative flex min-w-0 flex-col items-center text-center">
                  {index < activeStages.length - 1 && (
                    <div
                      aria-hidden="true"
                      className={`pipeline-c-stage-segment pointer-events-none absolute top-[12.5px] sm:top-[14.5px] left-[calc(50%+15px)] right-[calc(-50%+15px)] sm:left-[calc(50%+22px)] sm:right-[calc(-50%+22px)] z-0 h-[3px] rounded-full bg-white/[.09] ${
                        segmentActive ? "is-active" : nextReached ? "is-filled" : ""
                      }`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${
                          nextReached
                            ? "w-full bg-gradient-to-r from-[#d5ff40] via-[#2dd4bf] to-[#38bdf8] shadow-[0_0_10px_rgba(213,255,64,.55)]"
                            : segmentActive
                              ? "w-1/2 bg-gradient-to-r from-[#d5ff40] to-[#38bdf8] shadow-[0_0_10px_rgba(213,255,64,.5)]"
                              : "w-0"
                        }`}
                      />
                    </div>
                  )}
                  <span className={"relative z-20 grid h-7 w-7 sm:h-8 sm:w-8 place-items-center rounded-full border ring-4 ring-[#101113] transition-all duration-500 " + nodeStyle}>
                    {active && <span aria-hidden="true" className="pointer-events-none absolute -inset-[4px] sm:-inset-[5px] z-30 animate-spin rounded-full border-2 border-transparent border-t-[#d5ff40] border-r-[#38bdf8]" style={{ animationDuration: "2.2s" }} />}
                    {failed ? <AlertCircle size={13} /> : reached ? <Check size={13} strokeWidth={3} /> : <Icon className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${active ? "animate-pulse" : ""}`} />}
                  </span>
                  <span className={"mt-1 max-w-full truncate text-[11px] leading-tight transition-colors duration-300 " + labelStyle}>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </header>

      <nav aria-label="AI storyboard tabs" className="shrink-0 border-b border-white/[.08] px-2 py-1.5 sm:px-3 flex flex-col gap-1.5 md:flex-row md:items-center md:justify-between">
        <div className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto">
          {TABS.map(([tab, Icon, activeCls]) => <button key={tab} type="button" onClick={() => setBoardTab(tab)} aria-pressed={boardTab === tab} className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition cursor-pointer ${boardTab === tab ? activeCls : 'border-transparent text-white/50 hover:bg-white/[.05] hover:text-white/85'}`}><Icon className="w-3.5 h-3.5 shrink-0"/>{tab}{tab === 'Scenes' || tab === 'Cuts' ? <span className="text-[11px] opacity-65">{beats.length}</span> : null}</button>)}
        </div>
        {(planTokens || generatedImagesCount > 0 || generatedVideoSeconds > 0) && (
          <div className="flex shrink-0 items-center justify-between md:justify-end gap-2 rounded-lg border border-white/10 bg-black/35 px-2.5 py-1 text-[12px] text-white/80">
            <div className="flex items-center gap-2 min-w-0 truncate">
              {planTokens && (
                <span className="hidden sm:inline">
                  {workspace.agentMode ? 'Agent Tokens:' : 'Tokens:'}{' '}
                  <strong className="text-white">{Number(planTokens.inputTokens || 0).toLocaleString()}</strong> in +{' '}
                  <strong className="text-white">{Number(planTokens.outputTokens || 0).toLocaleString()}</strong> out ={' '}
                  <strong className="text-[#d2ff58]">{Number(planTokens.totalTokens || 0).toLocaleString()}</strong>
                  {workspace.planCostBreakdown?.marginPct === 0 && (
                    <span className="ml-1 text-white/55">({planShorts}⚡)</span>
                  )}
                </span>
              )}
              <span>Images: <strong className="text-white">{generatedImagesCount}</strong></span>
              <span>
                · Video: <strong className="text-white">{generatedVideoSeconds}s</strong>
                {videoShorts > 0 && <span className="ml-1 text-[#d2ff58]">({videoShorts}⚡)</span>}
              </span>
            </div>
            <span className="shrink-0 rounded-full bg-[#d2ff58]/15 px-2 py-0.5 font-mono font-bold text-[#d2ff58]">
              {totalPipelineCShorts}⚡
            </span>
          </div>
        )}
      </nav>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5 sm:p-3.5">
        {boardTab === 'Workflow' && <div className="grid gap-2.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <section className="hidden lg:block min-w-0 overflow-hidden rounded-xl border border-white/[.08] bg-white/[.025] p-3">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white/90 shrink-0"><FolderOpen size={13} className="text-sky-300"/>Your stories</div>
              {currentStoryIsSaved && <span className="truncate rounded-full border border-emerald-300/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-200/90">Saved</span>}
            </div>
            <div className="custom-scrollbar mt-2 max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
              {savedStoriesLoading && !savedStories.length ? (
                <div className="flex items-center gap-2 px-2 py-2.5 text-[11px] text-white/45"><Loader2 size={12} className="animate-spin"/>Loading your stories…</div>
              ) : savedStories.length ? (
                savedStories.map((story) => (
                  <div key={story.storyId} className={`flex w-full min-w-0 items-center gap-1.5 rounded-lg border p-2 transition ${story.storyId === workspace.activeStoryId ? 'border-sky-400/35 bg-sky-500/10' : 'border-white/[.06] bg-black/15 hover:border-white/15 hover:bg-white/[.035]'}`}>
                    <button type="button" disabled={busy || Boolean(openingStoryId) || Boolean(deletingStoryId)} onClick={() => onOpenStory(story.storyId)} className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-left disabled:opacity-50 cursor-pointer">
                      {story.previewUrl ? <img src={story.previewUrl} alt="" className="h-9 w-7 shrink-0 rounded object-cover"/> : <span className="grid h-9 w-7 shrink-0 place-items-center rounded bg-white/[.05]"><Icon3DScript className="w-3.5 h-3.5"/></span>}
                      <span className="min-w-0 flex-1 overflow-hidden">
                        <span className="block truncate text-[11px] font-semibold text-white/85">{story.topic || 'Untitled story'}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-white/45">{story.templateName} · {story.totalDuration ? `${story.totalDuration}s` : 'Draft'}{story.storyId === workspace.activeStoryId ? ' · Current' : ''}</span>
                      </span>
                      {openingStoryId === story.storyId ? <Loader2 size={12} className="shrink-0 animate-spin text-sky-300"/> : <span className="shrink-0 text-[11px] text-white/40">{story.status === 'complete' ? 'Ready' : 'Saved'}</span>}
                    </button>
                    {onDeleteStory && (
                      <button type="button" disabled={Boolean(deletingStoryId)} onClick={() => onDeleteStory(story.storyId)} title="Delete saved story" aria-label={`Delete ${story.topic || 'saved story'}`} className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-white/40 transition hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer disabled:opacity-40">
                        {deletingStoryId === story.storyId ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <div className="rounded-lg border border-dashed border-white/[.08] px-3 py-3 text-center text-[11px] text-white/40">Your saved stories will appear here.</div>
              )}
            </div>
            {readableSavedStoriesError && <div role="alert" className="mt-1.5 rounded-lg border border-rose-300/15 bg-rose-300/[.05] px-2.5 py-1.5 text-[12px] text-rose-100/80">{readableSavedStoriesError}</div>}
            {workspace.activeStoryId && (
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                <div className="min-w-0 rounded-lg border border-white/[.06] bg-black/20 px-2.5 py-1.5"><div className="text-[11px] uppercase tracking-wider text-white/40">Template</div><div className="mt-0.5 truncate text-[11px] font-semibold text-sky-200">{activeTemplate}</div></div>
                <div className="min-w-0 rounded-lg border border-white/[.06] bg-black/20 px-2.5 py-1.5"><div className="text-[11px] uppercase tracking-wider text-white/40">Engine</div><div className="mt-0.5 truncate text-[11px] font-semibold text-[#d2ff58]">{videoEngineDisplayName(workspace.videoEngine)}</div></div>
                <div className="min-w-0 rounded-lg border border-white/[.06] bg-black/20 px-2.5 py-1.5"><div className="text-[11px] uppercase tracking-wider text-white/40">Length</div><div className="mt-0.5 truncate text-[11px] font-semibold text-amber-200">{workspace.totalDuration || 0}s</div></div>
              </div>
            )}
          </section>
          <section className="min-w-0 overflow-hidden rounded-xl border border-white/[.08] bg-white/[.025] p-3"><div className="flex items-center gap-1.5 text-xs font-semibold text-white/85"><Icon3DSparkles className="w-3.5 h-3.5"/><span>Production Updates</span></div><div className="mt-2 max-h-48 space-y-2 overflow-y-auto custom-scrollbar">{(workspace.history || []).length ? workspace.history.map((item, index) => <div key={index} className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[92%] break-words rounded-xl px-3 py-2 text-xs leading-relaxed ${item.role === 'user' ? 'bg-violet-500/15 border border-violet-400/25 text-white/95' : 'bg-white/[.045] text-white/80'}`}>{item.text}</div></div>) : <p className="text-xs text-white/45">Your prompt, keyframe status, and video updates appear here.</p>}</div></section>
          {showAgentBrain && (() => {
            const subAgentLabel = currentTemplateId === 'microDrama'
              ? 'Micro Drama Agent'
              : currentTemplateId === 'productAd'
                ? 'Product Ad Agent'
                : currentTemplateId === 'collageBroll'
                  ? 'Collage B-Roll Agent'
                  : currentTemplateId === 'zack3d'
                    ? 'Zack D 3D Agent'
                    : 'Custom Director Agent';
            const cleanAgentName = (rawName) => {
              const s = String(rawName || '').trim();
              if (/showrunner/i.test(s)) return 'ZeroLens AI Showrunner';
              if (/micro.?drama/i.test(s)) return 'Micro Drama Agent';
              if (/product.?ad/i.test(s)) return 'Product Ad Agent';
              if (/collage/i.test(s)) return 'Collage B-Roll Agent';
              if (/zack|3d/i.test(s)) return 'Zack D 3D Agent';
              if (/creative.?director|formatter|omni/i.test(s)) return subAgentLabel;
              return s.replace(/\s*\((?:Cloud Agent Engine|Local Fallback)\)/gi, '').trim() || subAgentLabel;
            };
            const cleanSummary = (raw) => String(raw || '')
              .replace(/Omni Flash 1\.2/gi, 'video')
              .replace(/Omni 1\.2/gi, 'video')
              .replace(/gemini-[a-z0-9.-]+/gi, 'AI')
              .trim();
            return (
            <section className="rounded-xl border border-[#d2ff58]/25 bg-[#d2ff58]/[.04] p-3.5 md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#d2ff58]">
                  <Bot size={13} />
                  <span>ZeroLens AI Showrunner · {subAgentLabel}</span>
                </div>
                <span className="rounded-full border border-[#d2ff58]/30 bg-black/30 px-2.5 py-0.5 font-mono text-[11px] text-[#d2ff58]">
                  {agentTrace.length >= 2
                    ? `${subAgentLabel} · Done`
                    : agentTrace.length === 1
                    ? `${subAgentLabel} Running…`
                    : busy ? 'Showrunner Agent Running…' : 'Agent Ready'}
                </span>
              </div>
              {agentTrace.length > 0 && (
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {agentTrace.map((entry) => (
                    <div key={`${entry.step}-${entry.agent}`} className="rounded-lg border border-white/[.08] bg-black/25 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white/90">
                          {entry.step}. {cleanAgentName(entry.agent)}
                        </span>
                        <span className="rounded bg-[#d2ff58]/15 px-2 py-0.5 font-mono text-[11px] text-[#d2ff58]">
                          {entry.status === 'completed' ? 'Done' : 'Running'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-white/75">{cleanSummary(entry.summary)}</p>
                      {(entry.searchGrounded || Number(entry.imageCount) > 0) && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[11px] text-sky-200/85">
                          {entry.searchGrounded && <span className="rounded border border-sky-400/25 bg-sky-500/10 px-1.5 py-0.5">Live Research</span>}
                          {Number(entry.imageCount) > 0 && <span className="rounded border border-emerald-400/25 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-200">{entry.imageCount} Reference(s)</span>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {workspace.agentBrief && (
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-white/45">Product Knowledge</div>
                    <p className="mt-1 text-xs leading-relaxed text-white/85">{workspace.agentBrief.productSummary}</p>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-white/45">Brand Identity</div>
                    <p className="mt-1 text-xs leading-relaxed text-white/85">{workspace.agentBrief.brandIdentity}</p>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-white/45">Story Framework</div>
                    <p className="mt-1 text-xs leading-relaxed text-white/85">{workspace.agentBrief.storyFramework}</p>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-white/45">Visual &amp; Location Continuity</div>
                    <p className="mt-1 text-xs leading-relaxed text-white/85">{workspace.agentBrief.visualStyleDirection || workspace.agentBrief.continuityRules}</p>
                  </div>
                </div>
              )}
              {agentClips.length > 0 && (
                <details className="mt-2.5 rounded-lg border border-white/[.08] bg-black/30 p-2.5">
                  <summary className="cursor-pointer select-none font-mono text-[11px] font-semibold text-[#d2ff58]">
                    View {agentClips.length} Directed Scene Plan{agentClips.length > 1 ? 's' : ''} ({subAgentLabel})
                  </summary>
                  <div className="mt-2 max-h-60 space-y-2 overflow-y-auto custom-scrollbar">
                    {agentClips.map((clip) => (
                      <div key={clip.clipIndex} className="rounded-md border border-white/[.06] bg-black/40 p-2.5">
                        <div className="font-mono text-[11px] font-bold text-sky-200">
                          Segment {clip.clipIndex} ({clip.durationSec}s)
                        </div>
                        <pre className="mt-1 whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-white/80">
                          {clip.omniFlashPrompt}
                        </pre>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </section>
            );
          })()}
          {workspace.storyArc && <section className="rounded-xl border border-violet-400/20 bg-violet-500/[.05] p-3.5 md:col-span-2"><div className="text-[12px] font-semibold uppercase tracking-wider text-violet-300">Story arc</div><p className="mt-1 text-xs leading-relaxed text-white/80">{workspace.storyArc}</p></section>}
          {!workspace.topic && <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-white/45 md:col-span-2">Pick a template on the left, choose Auto / Manual / Agent, and describe your video — or upload a voiceover audio file to generate directly from audio.</div>}
        </div>}

        {boardTab === 'Script' && <div className="space-y-2.5">
          {adStrategy && <section className="rounded-xl border border-[#d2ff58]/15 bg-[#d2ff58]/[.035] p-3.5"><div className="flex flex-wrap items-center justify-between gap-2"><div className="text-[11px] font-semibold uppercase tracking-wider text-[#d2ff58]">Product ad strategy</div>{adEvaluation && <div className="rounded-full border border-[#d2ff58]/20 px-2.5 py-0.5 text-[12px] font-semibold text-[#d2ff58]">{Math.round(adEvaluation.overallScore)}/100 · {String(adEvaluation.verdict || '').replaceAll('_', ' ')}</div>}</div><div className="mt-2.5 grid gap-2.5 sm:grid-cols-2"><div><div className="text-[11px] uppercase tracking-wider text-white/45">Audience insight</div><p className="mt-1 text-xs leading-relaxed text-white/80">{adStrategy.audienceInsight}</p></div><div><div className="text-[11px] uppercase tracking-wider text-white/45">Advertising angle</div><p className="mt-1 text-xs leading-relaxed text-white/80">{adStrategy.advertisingAngle}</p></div><div><div className="text-[11px] uppercase tracking-wider text-white/45">Core message</div><p className="mt-1 text-xs leading-relaxed text-white/80">{adStrategy.centralMessage}</p></div><div><div className="text-[11px] uppercase tracking-wider text-white/45">CTA</div><p className="mt-1 text-xs leading-relaxed text-white/80">{adStrategy.ctaStrategy?.message} · {adStrategy.ctaStrategy?.action}</p></div></div></section>}
          {adConcepts.length > 0 && <section className="rounded-xl border border-white/[.08] bg-white/[.025] p-3.5"><div className="mb-2 text-xs font-semibold text-white/85">Concept routes</div><div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">{adConcepts.map((concept) => { const selected = concept.conceptId === adStrategy?.selectedConceptId; return <article key={concept.conceptId} className={`rounded-lg border p-3 ${selected ? 'border-[#d2ff58]/25 bg-[#d2ff58]/[.045]' : 'border-white/[.07] bg-black/10'}`}><div className="flex items-center justify-between gap-2"><div className="truncate text-xs font-semibold text-white/90">{concept.title}</div>{selected && <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-[#d2ff58]">Selected</span>}</div><p className="mt-1 text-[11px] leading-relaxed text-white/65">{concept.description}</p><p className="mt-1.5 text-[11px] leading-relaxed text-white/80">Hook: {concept.hook}</p></article>; })}</div></section>}
          {adEvaluation && <section className="rounded-xl border border-white/[.08] bg-white/[.025] p-3.5"><div className="text-xs font-semibold text-white/85">Ad quality review</div><div className="mt-2 grid gap-x-3 gap-y-1 sm:grid-cols-2">{adEvaluation.categories?.map((category) => <div key={category.id} className="flex items-start justify-between gap-2 border-b border-white/[.04] py-1"><span className="text-[11px] text-white/60">{String(category.id).replaceAll('_', ' ')}</span><span className="shrink-0 text-[11px] font-semibold text-[#d2ff58]">{category.rawScore}/10</span></div>)}</div>{adEvaluation.weaknesses?.filter((item) => item.priority === 'high').map((item, index) => <p key={`${item.category}-${index}`} className="mt-2 text-[11px] leading-relaxed text-amber-100/80">Revision note · {item.recommendation}</p>)}</section>}
          <section className="rounded-xl border border-white/[.08] bg-white/[.025] p-3.5"><div className="flex items-center justify-between text-xs font-semibold text-white/85"><span>{currentTemplateId === 'productAd' ? 'Advertisement script and dialogue' : currentTemplateId === 'microDrama' ? 'Drama script and dialogue' : 'Voiceover narration'}</span><span className="text-[#d2ff58]">Story plan</span></div>{workspace.storyArc && <p className="mt-2 text-xs leading-relaxed text-white/60">{workspace.storyArc}</p>}{workspace.script && <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-white/90">{workspace.script}</p>}{!beats.length && <p className="mt-2 text-xs text-white/45">Your script appears after the story is planned.</p>}</section>
          {beats.map((beat) => <article key={beat.id} className="rounded-xl border border-white/[.08] bg-white/[.025] p-3"><div className="flex justify-between text-[11px] font-semibold text-[#d2ff58]"><span>{['microDrama', 'productAd'].includes(currentTemplateId) ? `Scene ${beat.sceneNumber} · ` : ''}{beat.label}</span><span>{beat.duration}s</span></div>{beat.text && <p className="mt-1 text-xs leading-relaxed text-white/70">{beat.text}</p>}{beat.narration && <p className="mt-1 text-xs leading-relaxed text-white/90">{beat.narration}</p>}{beat.dialogue && <p className="mt-1 text-xs italic leading-relaxed text-white/80">{beat.dialogue}</p>}</article>)}
        </div>}

        {boardTab === 'Cast' && <div className="space-y-2.5">
          <div className="flex items-center justify-between rounded-xl border border-white/[.08] bg-white/[.025] p-3.5"><div><div className="text-xs font-semibold text-white/90">Cast &amp; location continuity</div><div className="mt-0.5 text-[11px] text-white/45">These references lock character identity and set geography across scenes</div></div><button type="button" onClick={toggleContinuity} aria-pressed={continuityLocked} className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${continuityLocked ? 'border-[#d2ff58]/35 bg-[#d2ff58]/[.09] text-[#d2ff58]' : 'border-white/10 text-white/50'}`}>{continuityLocked ? 'Locked' : 'Unlocked'}</button></div>
          {characters.length ? characters.map((character) => {
            const reference = assets.find((asset) => asset.characterId === character.id && asset.assetRole === 'character-sheet') || assets.find((asset) => asset.title === 'Character + visual bible');
            const isRecreating = recreatingCharacterId === character.id;
            const isReusable = (workspace.reusableCharacters || []).some((item) => item.characterId === character.id || item.character?.name === character.name);
            return <article key={character.id} className="grid gap-3 rounded-xl border border-white/[.08] bg-white/[.025] p-3.5 sm:grid-cols-[minmax(0,1fr)_180px]">
              <div className="min-w-0"><div className="text-xs font-semibold text-white/90">{character.name}</div><p className="mt-1 text-[11px] leading-relaxed text-white/60">{character.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button type="button" disabled={busy || isRecreating} onClick={() => onRecreateCharacter(character)} className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200 disabled:opacity-40 cursor-pointer">{isRecreating ? <Loader2 size={11} className="animate-spin"/> : <Icon3DSwap className="w-3 h-3"/>} {isRecreating ? 'Rebuilding...' : 'Recreate character'}</button>
                  <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white/70 hover:border-white/25 hover:text-white ${busy || isRecreating ? 'pointer-events-none opacity-40' : ''}`}><Icon3DUpload className="w-3 h-3"/> Upload &amp; rebuild<input type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onRecreateCharacter(character, file); }}/></label>
                  <button type="button" disabled={busy || isRecreating} onClick={() => onToggleReusableCharacter(character)} className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-40 ${isReusable ? 'border-sky-300/25 bg-sky-300/[.06] text-sky-100/85' : 'border-white/10 text-white/55 hover:text-white/85'}`}>{isReusable ? 'Saved for new projects' : 'Save for new projects'}</button>
                </div>
              </div>
              {reference && <img src={reference.url} alt={`${character.name} visual reference`} className="max-h-36 w-full rounded-lg bg-black object-contain"/>}
            </article>;
          }) : <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-white/45">Character reference sheets appear as production progresses.</div>}
          <section className="space-y-2.5 rounded-xl border border-white/[.08] bg-white/[.025] p-3.5">
            <div className="flex items-center justify-between gap-2"><div><div className="text-xs font-semibold text-white/85">Location bible</div><p className="mt-0.5 text-[11px] text-white/45">Edit a place, assign it to scenes, or upload a photo to rebuild its reference.</p></div><button type="button" disabled={busy} onClick={onAddLocation} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#d2ff58]/30 px-2.5 py-1.5 text-[11px] font-semibold text-[#d2ff58] cursor-pointer disabled:opacity-40"><Plus size={12}/>Add location</button></div>
            {locations.map((location) => {
              const locationId = String(location.locationId || 'location-1');
              const reference = assets.find((asset) => String(asset.locationId) === locationId && asset.assetRole === 'location-reference');
              const isRecreating = String(recreatingLocationId) === locationId;
              return <article key={locationId} className="grid gap-3 rounded-xl border border-white/[.08] bg-black/25 p-3.5 sm:grid-cols-[minmax(0,1fr)_180px] items-start">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-white/85"><MapPin size={12} className="text-[#d2ff58]"/>{location.name || locationId}</div>
                  <input key={`${locationId}-name-${location.name || ''}`} defaultValue={location.name || ''} disabled={busy || isRecreating} onBlur={(event) => onUpdateLocation(locationId, { name: event.currentTarget.value.trim() || locationId })} placeholder="Location name" className="mt-2 w-full rounded-lg border border-white/10 bg-[#090a0c] px-2.5 py-1.5 text-xs text-white/80 outline-none focus:border-[#d2ff58]/40 disabled:opacity-50"/>
                  <textarea key={`${locationId}-${location.description || ''}`} defaultValue={location.description || ''} rows={3} disabled={busy || isRecreating} onBlur={(event) => onUpdateLocation(locationId, event.currentTarget.value)} placeholder="Describe architecture, layout, lighting, and landmarks..." className="mt-2 w-full resize-y rounded-lg border border-white/10 bg-[#090a0c] p-2.5 text-xs leading-relaxed text-white/80 outline-none focus:border-[#d2ff58]/40 disabled:opacity-50"/>
                  {beats.length > 0 && <div className="mt-2"><div className="mb-1 text-[12px] text-white/45">Use this location in</div><div className="flex flex-wrap gap-1.5">{beats.map((beat) => <label key={beat.id} className="inline-flex items-center gap-1 rounded-md border border-white/[.08] px-2 py-1 text-[12px] text-white/65"><input type="checkbox" checked={(beat.locationIds || []).some((id) => String(id) === locationId)} disabled={busy || isRecreating} onChange={(event) => onToggleLocationScene(locationId, beat.id, event.target.checked)} className="accent-[#d2ff58]"/>Scene {beat.sceneNumber || beat.id}</label>)}</div></div>}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <button type="button" disabled={busy || isRecreating} onClick={() => onRecreateLocation(location)} className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200 cursor-pointer disabled:opacity-40">{isRecreating ? <Loader2 size={11} className="animate-spin"/> : <Icon3DSwap className="w-3 h-3"/>} {isRecreating ? 'Rebuilding...' : 'Recreate location'}</button>
                    <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white/70 hover:text-white ${busy || isRecreating ? 'pointer-events-none opacity-40' : ''}`}><Icon3DUpload className="w-3 h-3"/>Upload &amp; rebuild<input type="file" accept="image/*" className="hidden" disabled={busy || isRecreating} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onRecreateLocation(location, file); }}/></label>
                  </div>
                </div>
                {reference ? (
                  <button type="button" onClick={() => setSelected(reference)} className="group relative overflow-hidden rounded-lg border border-white/10 bg-black cursor-pointer">
                    <img src={reference.url} alt={`${location.name || locationId} reference`} className="max-h-40 w-full rounded-lg bg-black object-contain transition group-hover:scale-[1.02]"/>
                  </button>
                ) : (
                  <div className="flex h-32 w-full flex-col items-center justify-center rounded-lg border border-dashed border-white/10 bg-black/30 px-2 text-center text-[11px] text-white/40">
                    <MapPin size={16} className="mb-1 text-[#d2ff58]/50"/>
                    <span>Location reference appears here</span>
                  </div>
                )}
              </article>;
            })}
          </section>
        </div>}

        {boardTab === 'Scenes' && <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">{beats.length ? beats.map((beat) => { const keyframe = assets.find((asset) => asset.kind === 'Images' && asset.beatId === beat.id); const clip = assets.find((asset) => asset.kind === 'Videos' && (asset.beatIds || [asset.beatId]).includes(beat.id)); const sceneBusy = recreatingBeatId === beat.id; return <article key={beat.id} className="overflow-hidden rounded-xl border border-white/[.08] bg-white/[.025] flex flex-col"><div className="flex items-center justify-between px-3 py-2.5"><div><div className="text-[11px] font-semibold text-sky-300">{['microDrama', 'productAd'].includes(currentTemplateId) || !usesKeyframes ? `Scene ${beat.sceneNumber} · ` : ''}{String(beat.id).padStart(2, '0')} · {beat.label}</div><div className="mt-0.5 text-[11px] text-white/45">{beat.duration}s · {clip ? 'Video ready' : keyframe ? 'Keyframe ready' : !usesKeyframes ? 'Location continuity ready' : 'Waiting'}</div></div><button type="button" onClick={() => setBoardTab('Cuts')} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[12px] text-white/65 hover:border-rose-400/35 hover:text-rose-200 cursor-pointer"><Icon3DScissors className="w-3 h-3"/>Trim</button></div>{keyframe && <button type="button" onClick={() => setSelected(keyframe)} className="block aspect-[9/10] w-full bg-black cursor-pointer"><img src={keyframe.url} alt={`${beat.label} scene image`} className="h-full w-full object-contain"/></button>}<div className="p-3 flex-1 flex flex-col justify-between"><div><p className="text-xs leading-relaxed text-white/75">{beat.text}</p>{beat.narration && <p className="mt-1.5 text-[11px] italic leading-relaxed text-white/55">{beat.narration}</p>}{beat.dialogue && <p className="mt-1.5 text-[11px] italic leading-relaxed text-white/55">{beat.dialogue}</p>}</div><button type="button" disabled={busy || sceneBusy || (!keyframe && usesKeyframes)} onClick={() => onRecreateBeat(beat)} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/15 px-2.5 py-2 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/25 cursor-pointer disabled:opacity-40">{sceneBusy ? <Loader2 size={12} className="animate-spin"/> : <Icon3DSparkles className="w-3.5 h-3.5"/>} {sceneBusy ? 'Recreating scene…' : 'Recreate this scene'}</button></div></article>; }) : <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-white/45 sm:col-span-2 xl:col-span-3">Your generated keyframes and scene videos appear here.</div>}</div>}

        {boardTab === 'Cuts' && <div className="space-y-2.5">
          <div className="rounded-xl border border-rose-400/25 bg-rose-500/[.06] p-3.5"><div className="flex items-center gap-1.5 text-xs font-semibold text-rose-200"><Icon3DScissors className="w-3.5 h-3.5"/><span>Scene cut editor</span></div><p className="mt-1 text-[11px] leading-relaxed text-white/55">Set scene start and end points or uncheck a scene to remove it. Video and audio stay synchronized.</p></div>
          {beats.length ? beats.map((beat) => { const edit = sceneEditFor(beat); const sourceDuration = Number(beat.sourceDuration || beat.duration) || 0; const invalid = !(edit.end > edit.start); return <article key={beat.id} className={`rounded-xl border bg-white/[.025] p-3.5 ${edit.include ? 'border-white/[.08]' : 'border-white/[.04] opacity-55'}`}><div className="flex items-start gap-2.5"><div className="min-w-0 flex-1"><div className="text-xs font-semibold text-[#d2ff58]">{['microDrama', 'productAd'].includes(currentTemplateId) ? `Scene ${beat.sceneNumber} · ` : ''}{String(beat.id).padStart(2, '0')} · {beat.label}</div><p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-white/55">{beat.text}</p></div><label className="flex shrink-0 items-center gap-1.5 text-xs text-white/70 cursor-pointer"><input type="checkbox" checked={edit.include} onChange={(event) => updateSceneEdit(beat.id, { include: event.target.checked })} className="accent-[#d2ff58]"/>Keep</label></div><div className="mt-2.5 grid grid-cols-2 gap-2.5"><label className="text-[11px] text-white/55">In (seconds)<input aria-label={`Scene ${beat.id} in point`} type="number" min="0" max={sourceDuration} step="0.1" value={edit.start} onChange={(event) => updateSceneEdit(beat.id, { start: event.target.value === '' ? 0 : Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-white/10 bg-[#111215] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#d2ff58]/40"/></label><label className="text-[11px] text-white/55">Out (seconds)<input aria-label={`Scene ${beat.id} out point`} type="number" min="0" max={sourceDuration} step="0.1" value={edit.end} onChange={(event) => updateSceneEdit(beat.id, { end: event.target.value === '' ? 0 : Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-white/10 bg-[#111215] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#d2ff58]/40"/></label></div>{invalid && <p className="mt-1.5 text-[11px] text-rose-300">Out point must be after the in point.</p>}</article>; }) : <div className="rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-white/45">Scene cut controls appear when the storyboard has scenes.</div>}
          {beats.length > 0 && <button type="button" disabled={busy || beats.every((beat) => !sceneEditFor(beat).include) || beats.some((beat) => sceneEditFor(beat).include && !(sceneEditFor(beat).end > sceneEditFor(beat).start))} onClick={applyStoryboardCuts} className="sticky bottom-0 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 px-3.5 py-2.5 text-xs font-bold text-white shadow-lg cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"><Icon3DScissors className="w-3.5 h-3.5"/>{busy ? 'Preparing final edit…' : 'Apply cuts & update final video'}</button>}
        </div>}

        {boardTab === 'Audio' && <div className="space-y-2.5"><div className="rounded-xl border border-teal-400/25 bg-teal-500/[.06] p-3.5"><div className="flex items-center gap-1.5 text-xs font-semibold text-teal-200"><Icon3DSoundWave className="w-3.5 h-3.5"/><span>Voice &amp; Sound Continuity</span></div><p className="mt-1 text-[11px] leading-relaxed text-white/65">{isHappyWan ? `HappyWan generates sound in the video. ${workspace.voiceReferenceUrl ? `A voiceover is attached (${workspace.voiceReferenceFileName || 'Audio'}).` : 'Upload a voiceover to use your own recording.'}` : isMagi ? (workspace.voiceReferenceUrl ? `Magic synced to uploaded voiceover (${workspace.voiceReferenceFileName || 'Audio'})` : 'Magic scene sound effects (upload audio to use a custom voice track)') : isMaya ? `MAYA · Native synchronized speech, dialogue & scene foley · ${workspace.voiceEnabled === false ? 'Speech OFF' : 'Speech ON'}` : `Google Omni Flash · Voice: ${workspace.voice || 'GEMINI-KORE'} (${workspace.voiceMode === 'tts' ? 'Google TTS Single-Track Lock' : 'Omni Voice + Tempo & Seed Lock'}) · ${workspace.voiceEnabled === false ? 'Speech OFF' : 'Speech ON'}`}</p></div>{beats.map((beat) => <div key={beat.id} className="rounded-xl border border-white/[.08] bg-white/[.025] p-3"><div className="text-xs font-semibold text-teal-300">{beat.label}</div>{beat.narration && <p className="mt-1 text-xs leading-relaxed text-white/75">{beat.narration}</p>}{beat.dialogue && <p className="mt-1 text-xs leading-relaxed text-white/75">{beat.dialogue}</p>}<div className="mt-1 text-[11px] leading-relaxed text-white/45">{beat.audio || 'Scene-matched ambience and effects are included with the video.'}</div></div>)}</div>}
      </div>
    </section>
  );
}
