import React from 'react';
import { createPortal } from 'react-dom';
import { Bot, Check, ChevronDown, ChevronUp, ClipboardPaste, Clock, Download, FilePlus2, Film, FolderOpen, ImageDown, ImagePlus, Loader2, Maximize2, MessageSquare, Pause, Play, Plus, RotateCcw, RotateCw, Square, Trash2, X } from 'lucide-react';
import {
  Icon3DClapper,
  Icon3DMute,
  Icon3DPlay,
  Icon3DScript,
  Icon3DSoundWave,
  Icon3DUpload,
} from '../ZeroEdits/components/SketchDirectorIcons';
import StudioInputConsole from '../ZeroEdits/components/StudioInputConsole';
import CaptionLayerOverlay from '../ZeroEdits/components/CaptionLayerOverlay';
import { TalkingHeadSubtitleDrawer } from '../ZeroEdits/stages/talkinghead/components/TalkingHeadSubtitleDrawer';
import PipelineCStoryboard from './PipelineCStoryboard';
import {
  FILTERS,
  TEMPLATES,
  getTemplateById,
  estimateScriptDurationSec,
  beatDurationsFor,
  userFacingAssetBadge,
  formatClock,
  formatSavedStoryDate,
  savedStoryStatusLabel,
} from './stylesHelpers';
import { useStylesPageState } from './hooks/useStylesPageState';
import { useGalleryShareFile } from '../ZeroEdits/utils/mobileGallerySave';

export default function StylesPage({ layoutMode = 'styles' } = {}) {
  const {
    shorts, workspace, selectedTemplate, autoMode, agentMode, filter, setFilter, selected, setSelected,
    duration, setDuration, videoResolution, setVideoResolution, videoAspectRatio, setVideoAspectRatio,
    prompt, setPrompt, z3dInput, setZ3dInput, manualScriptOpen, setManualScriptOpen, manualScriptText, setManualScriptText,
    manualScriptFileName, setManualScriptFileName, z3dVoiceoverFile, z3dVoiceoverName, z3dVoiceoverUrl, z3dVoiceoverDuration,
    z3dVoiceoverPlaying, setZ3dVoiceoverPlaying, productPhotoFile, productPhotoName, productPhotoUrl,
    soundEffectsEnabled, setSoundEffectsEnabled, boardTab, setBoardTab, recreatingBeatId, pendingRecreateBeat, setPendingRecreateBeat,
    recreateInstructions, setRecreateInstructions, manualReferenceKind, setManualReferenceKind,
    manualReferenceTarget, setManualReferenceTarget, error, setError, activePopover, setActivePopover,
    z3dEngine, setZ3dEngine, z3dVoice, setZ3dVoice, z3dVoiceEnabled, setZ3dVoiceEnabled, voiceMode, setVoiceMode,
    isPreviewPlaying, setIsPreviewPlaying, previewTime, setPreviewTime, previewDuration, setPreviewDuration,
    previewMuted, setPreviewMuted, showCCStudio, setShowCCStudio,
    savedStories, savedStoriesLoading, savedStoriesError, savedStoriesMenuOpen, setSavedStoriesMenuOpen,
    templateMenuOpen, setTemplateMenuOpen, ratioMenuOpen, setRatioMenuOpen, resMenuOpen, setResMenuOpen,
    modeMenuOpen, setModeMenuOpen,
    mobileHistoryOpen, setMobileHistoryOpen, templateMenuRef, chatTextareaRef, manualScriptTextareaRef,
    startingNewStory, mobileScriptViewport, openingStoryId, deletingStoryId, r2SyncStatus, r2SyncError,
    recreatingCharacterId, recreatingLocationId, isUploadingReference, busyRef, previewVideoRef, audioFileInputRef,
    productPhotoInputRef, audioPreviewAudioRef, savedStoriesMenuRef, embedded, assets, galleryAssets, visibleAssets, beats,
    characters, continuityLocked, busy, activePreviewItem, aiStudioCaptionWords, ccStudioAdapter,
    captionStyleId, captionSizeScale, captionYPercent, hideCaptions,
    handlePasteManualScript, updateWorkspace, retryR2ProjectSave, chooseTemplate, sceneEditFor, updateSceneEdit,
    applyStoryboardCuts, stopProduction, deleteStory, startNewStory, openSavedStory, openSavedStories,
    addReference, handleZ3DVoiceoverFile, clearProductPhoto, handleProductPhotoFile, clearZ3DVoiceover,
    toggleVoiceoverPreview, runProduction, handleManualScriptFile, startManualScriptPlan, resumeProduction,
    openRecreateDialog, confirmRecreateBeat, recreateBeat, recreateCharacter, recreateLocation, addStoryLocation,
    updateStoryLocation, toggleLocationScene, toggleReusableCharacter, changeAutoMode, changeAgentMode, updateManualDraftScript,
    applyManualHookSuggestion, updateManualVisualNotes, reviseManualDraft,
    manualDraft, isManualProductAd, manualHookSuggestions, manualScriptChanged, manualAction, manualActionLabel, manualUploadedReferences,
    mobileAiTab, setMobileAiTab, handleMobileDownload, isDownloading,
    downloadFeedback, hasReadyBurnedShare, hasBurnableCC,
  } = useStylesPageState({ layoutMode });

  const DURATION_OPTIONS = ['10 sec', '15 sec', '20 sec', '30 sec', '35 sec', '40 sec', '45 sec', '55 sec', '60 sec'];
  const [durationMenuOpen, setDurationMenuOpen] = React.useState(false);
  const [durationMenuPos, setDurationMenuPos] = React.useState({ left: 12, bottom: 80 });
  const [mobileKeyboardOpen, setMobileKeyboardOpen] = React.useState(false);
  const durationBtnRef = React.useRef(null);

  React.useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const syncKeyboardState = () => {
      if (window.innerWidth >= 1024) {
        setMobileKeyboardOpen(false);
        return;
      }
      setMobileKeyboardOpen(document.documentElement.getAttribute('data-mobile-keyboard') === 'open');
    };
    syncKeyboardState();
    const observer = new MutationObserver(syncKeyboardState);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mobile-keyboard'] });
    window.addEventListener('resize', syncKeyboardState, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', syncKeyboardState);
    };
  }, []);

  const mobilePreviewMediaKind = activePreviewItem?.kind === 'Images' ? 'image' : 'video';
  const mobilePreviewFilename = activePreviewItem?.url
    ? `${String(activePreviewItem.title || workspace.topic || 'ZeroLens_Reel').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)}.${mobilePreviewMediaKind === 'image' ? 'png' : 'mp4'}`
    : undefined;
  const mobileGalleryShare = useGalleryShareFile(
    activePreviewItem?.url,
    mobilePreviewFilename,
    Boolean(activePreviewItem?.url && mobileAiTab === 'preview' && !hasBurnableCC),
    activePreviewItem?.title || workspace.topic || 'ZeroLens Reel',
    mobilePreviewMediaKind
  );

  const dismissMobileKeyboard = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  React.useEffect(() => {
    if (activePopover) {
      setTemplateMenuOpen(false);
      setRatioMenuOpen(false);
      setResMenuOpen(false);
      setModeMenuOpen(false);
      setDurationMenuOpen(false);
      setSavedStoriesMenuOpen(false);
    }
  }, [activePopover, setTemplateMenuOpen, setRatioMenuOpen, setResMenuOpen, setModeMenuOpen, setSavedStoriesMenuOpen]);

  React.useEffect(() => {
    if (templateMenuOpen || ratioMenuOpen || resMenuOpen || modeMenuOpen || savedStoriesMenuOpen) {
      setDurationMenuOpen(false);
      setActivePopover(null);
    }
  }, [templateMenuOpen, ratioMenuOpen, resMenuOpen, modeMenuOpen, savedStoriesMenuOpen, setActivePopover]);

  React.useEffect(() => {
    if (!durationMenuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setDurationMenuOpen(false); };
    const onResize = () => setDurationMenuOpen(false);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [durationMenuOpen]);

  const toggleDurationMenu = () => {
    if (!durationMenuOpen && durationBtnRef.current) {
      dismissMobileKeyboard();
      const rect = durationBtnRef.current.getBoundingClientRect();
      const menuW = 148;
      const vpWidth = window.visualViewport?.width || window.innerWidth;
      const vpHeight = window.visualViewport?.height || window.innerHeight;
      const left = Math.max(8, Math.min(rect.left, vpWidth - menuW - 8));
      const bottom = Math.max(12, vpHeight - rect.top + 8);
      setDurationMenuPos({ left, bottom });
      setActivePopover(null);
      setTemplateMenuOpen(false);
      setRatioMenuOpen(false);
      setResMenuOpen(false);
      setModeMenuOpen(false);
    }
    setDurationMenuOpen((prev) => !prev);
  };

  const activeStudioMode = agentMode ? 'agent' : autoMode ? 'auto' : 'manual';
  const STUDIO_MODE_OPTIONS = [
    { id: 'agent', label: 'Agent', desc: 'AI Showrunner autonomous pipeline' },
    { id: 'auto', label: 'Auto', desc: 'Full template pipeline end-to-end' },
    { id: 'manual', label: 'Manual', desc: 'Review script & sheets before video' },
  ];
  const selectStudioMode = (modeId) => {
    if (modeId === 'agent') changeAgentMode(true);
    else if (modeId === 'auto') changeAutoMode(true);
    else changeAutoMode(false);
    setModeMenuOpen(false);
  };

  const workspaceView = (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#0a0b0e] text-white lg:flex-row">
      {/* MOBILE ONLY (< lg): Top 2-Tab Switcher (hidden while soft keyboard is open so prompt & chat dock have full space) */}
      {!mobileKeyboardOpen && (
      <div className="lg:hidden shrink-0 pt-2 pb-1.5 px-2.5 bg-[#0A0B0E] border-b border-[#222736] z-30 flex items-center gap-2">
        <div className="grid h-[38px] flex-1 grid-cols-2 gap-1 rounded-xl border border-[#242938] bg-[#12141C] p-1">
          <button
            type="button"
            onClick={() => setMobileAiTab('chat')}
            aria-pressed={mobileAiTab === 'chat'}
            className={`h-full rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              mobileAiTab === 'chat'
                ? 'bg-[#D5FF40] text-[#0A0B0E] shadow-xs'
                : 'text-[#949EBA] hover:text-white'
            }`}
          >
            <MessageSquare size={12} />
            <span>Chat &amp; Edit</span>
            {beats.length > 0 && (
              <span
                className={`mono text-[9px] px-1.5 py-0.2 rounded-full ${
                  mobileAiTab === 'chat'
                    ? 'bg-[#0A0B0E]/15 text-[#0A0B0E]'
                    : 'bg-[#1C1F2B] text-[#D5FF40]'
                }`}
              >
                {beats.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileAiTab('preview');
              if (!savedStories.length && !savedStoriesLoading) {
                void openSavedStories();
              }
            }}
            aria-pressed={mobileAiTab === 'preview'}
            className={`h-full rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              mobileAiTab === 'preview'
                ? 'bg-[#D5FF40] text-[#0A0B0E] shadow-xs'
                : 'text-[#949EBA] hover:text-white'
            }`}
          >
            <Film size={12} />
            <span>Preview &amp; Gallery</span>
            {activePreviewItem && (
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  mobileAiTab === 'preview'
                    ? 'bg-[#0A0B0E]'
                    : 'bg-[#00FF87] animate-pulse'
                }`}
              />
            )}
          </button>
        </div>
        <span
          className="shrink-0 h-[38px] inline-flex items-center rounded-xl border border-white/10 bg-[#12141C] px-2.5 font-mono text-[11px] font-bold text-[#d2ff58]"
          title="Available Shorts Credits"
        >
          {shorts}⚡
        </span>
      </div>
      )}

      {/* DESKTOP ONLY (lg+): Left Assets & Templates Sidebar */}
      <aside className="hidden lg:flex w-full shrink-0 flex-col border-b border-white/[.08] bg-[#0e0f11] lg:max-h-none lg:w-[250px] lg:border-b-0 lg:border-r xl:w-[285px]">
        <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-white/[.08] px-4"><div><div className="text-[11px] font-semibold">Assets</div><div className="mt-0.5 text-[9px] text-white/35">Your saved story assets</div></div><div className="flex items-center gap-2"><span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-bold text-[#d2ff58]" title="Available Shorts Credits">{shorts}⚡</span><label className={`grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/55 hover:text-white ${isUploadingReference ? 'cursor-wait opacity-50' : 'cursor-pointer'}`} title={isUploadingReference ? 'Saving reference...' : 'Upload asset'}><ImagePlus size={14}/><input type="file" accept="image/*,audio/*" multiple className="hidden" disabled={isUploadingReference} onChange={addReference}/></label></div></div>
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/[.06] px-3 py-2">{FILTERS.map((item) => <button key={item} onClick={() => setFilter(item)} className={`shrink-0 rounded-lg px-2 py-1.5 text-[8px] ${filter === item ? 'bg-white/[.09] text-white' : 'text-white/35 hover:text-white/70'}`}>{item}{item === 'All assets' && <span className="ml-1 text-white/35">{galleryAssets.length}</span>}</button>)}</div>
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-3">{visibleAssets.length ? <div className="grid grid-cols-2 gap-2">{visibleAssets.map((asset) => <button key={asset.id} onClick={() => setSelected(asset)} className="group overflow-hidden rounded-xl border border-white/[.08] bg-[#151619] text-left hover:border-white/20"><div className="relative aspect-[4/5] overflow-hidden bg-black">{asset.kind === 'Videos' ? <video src={asset.url} className="h-full w-full object-cover" muted/> : asset.kind === 'Audio' ? <div className="flex h-full items-center justify-center"><Icon3DSoundWave className="w-7 h-7"/></div> : <img src={asset.url} alt={asset.title} className="h-full w-full object-cover"/>}<span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-1 text-[6px] font-bold text-white/80">{userFacingAssetBadge(asset.badge)}</span></div><div className="truncate px-2 py-1.5 text-[8px] text-white/65">{asset.title}</div></button>)}</div> : <div className="grid h-full min-h-[120px] place-items-center rounded-xl border border-dashed border-white/[.09] text-center text-[9px] text-white/35">Your images, scenes, and audio will appear here.</div>}</div>
        <div className="shrink-0 border-t border-white/[.07] px-3 py-3"><div className="mb-2 text-[8px] uppercase tracking-[.16em] text-white/35">Choose a video template</div><div className="space-y-1.5">{TEMPLATES.map((template) => { const active = selectedTemplate === template.id; return <button key={template.id ?? 'none'} type="button" aria-pressed={active} onClick={() => chooseTemplate(template.id)} className={`flex w-full items-center gap-2 rounded-xl border p-2.5 text-left transition ${active ? 'border-[#d2ff58]/50 bg-[#d2ff58]/[.08] text-white shadow-[inset_2px_0_0_#d2ff58]' : 'border-white/[.08] bg-white/[.02] text-white/55 hover:border-white/20 hover:text-white/80'}`}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${active ? 'bg-[#d2ff58]/15 text-[#d2ff58]' : 'bg-white/[.05] text-white/45'}`}>{template.icon}</span><span className="min-w-0 flex-1"><span className="block text-[9px] font-semibold">{template.name}</span><span className="mt-0.5 block text-[7px] text-white/35">{template.subtitle}</span></span>{active && <Check size={13} className="shrink-0 text-[#d2ff58]"/>}</button>; })}</div><div className="mt-2 text-[7px] text-white/30">Pick a preset template or choose No Template to define your own style, script &amp; timestamps in the prompt.</div></div>
      </aside>

      {/* MOBILE ONLY (< lg): Tab 2 — Video + Download + History Drop-up */}
      {mobileAiTab === 'preview' && (
        <div className="lg:hidden flex-1 min-h-0 flex flex-col bg-[#08090D] overflow-hidden px-3 pt-2.5 pb-3 gap-2.5 relative">
          {/* 1. VIDEO PREVIEW STAGE */}
          <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#222736] bg-[#0B0D13] p-2.5 shadow-[0_16px_40px_rgba(0,0,0,0.65)]">
            <div className="relative w-full mx-auto flex-1 min-h-0 rounded-xl overflow-hidden border border-[#1E2330] bg-[#050608] flex items-center justify-center">
              {activePreviewItem?.kind === 'Videos' ? (
                <>
                  <video
                    ref={previewVideoRef}
                    key={activePreviewItem.id}
                    src={activePreviewItem.url}
                    playsInline
                    muted={previewMuted}
                    className="h-full w-full object-contain"
                    onPlay={() => setIsPreviewPlaying(true)}
                    onPause={() => setIsPreviewPlaying(false)}
                    onTimeUpdate={(event) => setPreviewTime(event.currentTarget.currentTime)}
                    onLoadedMetadata={(event) => {
                      setPreviewDuration(event.currentTarget.duration || Number(activePreviewItem.duration) || 0);
                      setPreviewTime(0);
                    }}
                    onEnded={() => setIsPreviewPlaying(false)}
                  />
                  <CaptionLayerOverlay
                    words={aiStudioCaptionWords}
                    currentTime={previewTime}
                    styleId={captionStyleId}
                    sizeScale={captionSizeScale}
                    captionYPercent={captionYPercent}
                    hideCaptions={hideCaptions}
                  />
                </>
              ) : activePreviewItem?.kind === 'Images' ? (
                <img
                  src={activePreviewItem.url}
                  alt={activePreviewItem.title || 'Selected visual'}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center px-4 py-8">
                  <div className="w-11 h-11 rounded-2xl bg-[#14161D] border border-[#2A2E3D] flex items-center justify-center mb-2.5 text-[#D5FF40]">
                    <Film size={20} />
                  </div>
                  <p className="text-xs font-bold text-white">No video selected</p>
                  <button
                    type="button"
                    onClick={() => setMobileAiTab('chat')}
                    className="mt-3 px-4 py-1.5 rounded-full bg-[#D5FF40] text-[#0A0B0E] text-[11px] font-bold cursor-pointer"
                  >
                    Create in Chat
                  </button>
                </div>
              )}
            </div>

            {/* 2. SAVE TO GALLERY + FILES BAR */}
            {activePreviewItem && (
              <div className="mt-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  {activePreviewItem.kind === 'Videos' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const video = previewVideoRef.current;
                          if (!video) return;
                          if (video.paused) video.play().catch(() => {});
                          else video.pause();
                        }}
                        className="h-10 px-3.5 rounded-xl bg-[#141722] border border-[#262B3D] text-white text-xs font-bold inline-flex items-center gap-1.5 active:scale-95 transition cursor-pointer shrink-0"
                      >
                        {isPreviewPlaying ? (
                          <Pause size={13} />
                        ) : (
                          <Play size={13} className="fill-current" />
                        )}
                        <span>{isPreviewPlaying ? 'Pause' : 'Play'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCCStudio((prev) => !prev)}
                        className={`h-10 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 active:scale-95 transition cursor-pointer shrink-0 ${
                          showCCStudio
                            ? 'bg-[#D5FF40] text-[#0A0B0E] border-[#D5FF40]'
                            : 'bg-[#141722] border-[#262B3D] text-[#D5FF40]'
                        }`}
                        title="Open CC Subtitle Studio"
                      >
                        <MessageSquare size={13} />
                        <span>CC</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={isDownloading || mobileGalleryShare.isSharing}
                    onClick={() => {
                      if (hasBurnableCC) {
                        void handleMobileDownload(activePreviewItem);
                      } else if (mobileGalleryShare.isMobile && mobileGalleryShare.canShareFiles) {
                        void mobileGalleryShare.saveToGallery();
                      } else {
                        void handleMobileDownload(activePreviewItem);
                      }
                    }}
                    className="h-10 flex-1 rounded-xl bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(213,255,64,0.28)] active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
                  >
                    {isDownloading || mobileGalleryShare.isSharing || (!hasBurnableCC && mobileGalleryShare.isPreparing && !mobileGalleryShare.isPrepared) ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <ImageDown size={14} />
                    )}
                    <span>
                      {isDownloading
                        ? (hasBurnableCC ? 'Burning CC…' : 'Saving…')
                        : mobileGalleryShare.isSharing
                        ? 'Opening Gallery…'
                        : !hasBurnableCC && mobileGalleryShare.isPreparing && !mobileGalleryShare.isPrepared
                        ? 'Preparing…'
                        : hasReadyBurnedShare
                        ? 'Tap to Save to Gallery'
                        : 'Save to Gallery'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() => void handleMobileDownload(activePreviewItem, { forceFiles: true })}
                    title="Save to Files"
                    aria-label="Save to Files"
                    className="h-10 w-10 rounded-xl bg-[#141722] border border-[#262B3D] text-white/80 hover:text-white inline-flex items-center justify-center active:scale-95 transition cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {isDownloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                  </button>
                </div>
                {(downloadFeedback || mobileGalleryShare.feedback) && (
                  <p className="text-[10.5px] text-center text-[#D5FF40]/90 leading-snug px-1">
                    {downloadFeedback || mobileGalleryShare.feedback}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 3. HISTORY DROP-UP */}
          {mobileHistoryOpen && (
            <>
              <div
                className="fixed inset-0 z-20 bg-black/40"
                onClick={() => setMobileHistoryOpen(false)}
              />
              <div className="absolute inset-x-3 bottom-[56px] z-30 max-h-[55vh] overflow-y-auto custom-scrollbar rounded-2xl border border-[#262B3D] bg-[#0B0D13]/95 backdrop-blur-xl p-3 shadow-[0_-16px_40px_rgba(0,0,0,0.75)]">
                {savedStoriesLoading && savedStories.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-4 text-[11px] text-[#8E97B0]">
                    <Loader2 size={13} className="animate-spin text-[#D5FF40]" />
                    <span>Loading history…</span>
                  </div>
                ) : savedStories.length > 0 ? (
                  <div className="space-y-1.5">
                    {savedStories.map((story) => {
                      const isCurrent = story.storyId === workspace.activeStoryId;
                      const isOpening = openingStoryId === story.storyId;
                      return (
                        <div
                          key={story.storyId}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition ${
                            isCurrent
                              ? 'bg-[#D5FF40]/12 border-[#D5FF40]'
                              : 'bg-[#12151F] border-[#1F2433]'
                          }`}
                        >
                          <button
                            type="button"
                            disabled={busy || Boolean(openingStoryId) || Boolean(deletingStoryId)}
                            onClick={() => {
                              setMobileHistoryOpen(false);
                              void openSavedStory(story.storyId);
                            }}
                            className="flex items-center justify-between gap-2.5 min-w-0 flex-1 text-left cursor-pointer disabled:opacity-50"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg grid place-items-center shrink-0 ${
                                  isCurrent
                                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                                    : 'bg-[#0A0B0E] text-[#C0C2B8] border border-[#262B3D]'
                                }`}
                              >
                                {isOpening ? (
                                  <Loader2 size={11} className="animate-spin" />
                                ) : (
                                  <Play size={11} className="fill-current ml-0.5" />
                                )}
                              </span>
                              <span
                                className={`text-xs font-semibold truncate ${
                                  isCurrent ? 'text-[#D5FF40]' : 'text-white'
                                }`}
                              >
                                {story.topic || 'Untitled story'}
                              </span>
                            </div>
                            <span className="mono text-[9.5px] text-[#8E97B0] shrink-0">
                              {Number(story.totalDuration) > 0 ? `${story.totalDuration}s` : 'Saved'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(deletingStoryId)}
                            onClick={() => void deleteStory(story.storyId)}
                            title="Delete story"
                            aria-label={`Delete ${story.topic || 'saved story'}`}
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white/40 hover:bg-rose-500/20 hover:text-rose-200 transition cursor-pointer disabled:opacity-40"
                          >
                            {deletingStoryId === story.storyId ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : galleryAssets.filter((a) => a.kind === 'Videos').length > 0 ? (
                  <div className="space-y-1.5">
                    {galleryAssets
                      .filter((a) => a.kind === 'Videos')
                      .map((videoAsset) => {
                        const isCurrent = activePreviewItem?.id === videoAsset.id;
                        return (
                          <button
                            key={videoAsset.id}
                            type="button"
                            onClick={() => {
                              setSelected(videoAsset);
                              setMobileHistoryOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                              isCurrent
                                ? 'bg-[#D5FF40]/12 border-[#D5FF40]'
                                : 'bg-[#12151F] border-[#1F2433]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg grid place-items-center shrink-0 ${
                                  isCurrent
                                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                                    : 'bg-[#0A0B0E] text-[#C0C2B8] border border-[#262B3D]'
                                }`}
                              >
                                <Play size={11} className="fill-current ml-0.5" />
                              </span>
                              <span
                                className={`text-xs font-semibold truncate ${
                                  isCurrent ? 'text-[#D5FF40]' : 'text-white'
                                }`}
                              >
                                {videoAsset.title || 'Generated Video'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#647087] py-4 text-center">
                    No stories in history yet.
                  </p>
                )}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileHistoryOpen((prev) => !prev)}
            aria-expanded={mobileHistoryOpen}
            className="shrink-0 relative z-30 flex items-center justify-between rounded-2xl border border-[#222736] bg-[#0B0D13] px-3.5 py-2.5 text-left transition hover:border-[#2E354B] cursor-pointer"
          >
            <div className="flex items-center gap-2 text-[#949EBA]">
              <Clock size={13} className="text-[#D5FF40]" />
              <span className="mono text-[10px] font-bold uppercase tracking-wider text-white">
                History
              </span>
              {savedStories.length > 0 && (
                <span className="mono text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.06] text-[#8E97B0]">
                  {savedStories.length}
                </span>
              )}
            </div>
            <ChevronUp
              size={15}
              className={`text-[#8E97B0] transition-transform duration-200 ${
                mobileHistoryOpen ? 'rotate-180 text-[#D5FF40]' : ''
              }`}
            />
          </button>
        </div>
      )}

      <main className={`${mobileAiTab === 'preview' ? 'hidden lg:flex' : 'flex'} relative min-h-0 min-w-0 flex-1 flex-col`} style={{backgroundImage:'radial-gradient(ellipse 62% 280px at 50% 100%, rgba(213,255,64,0.10), transparent 72%), linear-gradient(rgba(148,158,186,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(148,158,186,0.035) 1px, transparent 1px)',backgroundSize:'100% 280px, 20px 20px, 20px 20px'}}>
        <div className="min-h-0 flex-1 overflow-hidden p-1.5 sm:p-3">
          {manualScriptOpen && !busy ? (
            <section
              style={
                mobileScriptViewport
                  ? { top: `${mobileScriptViewport.top}px`, height: `${mobileScriptViewport.height}px` }
                  : undefined
              }
              className="fixed inset-x-0 top-0 bottom-0 z-[130] lg:static lg:inset-auto lg:z-auto mx-auto flex h-full w-full max-w-4xl min-h-0 flex-col overflow-hidden bg-[#101114] lg:rounded-2xl lg:border lg:border-white/[.09] lg:bg-[#101114]/95 shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[.08] px-3.5 py-2.5 sm:px-5 sm:py-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[9px] sm:text-[8px] font-semibold uppercase tracking-[.18em] text-amber-300">
                    <Icon3DScript className="w-3.5 h-3.5 shrink-0" />
                    <span>Manual script input</span>
                  </div>
                  <h2 className="mt-0.5 text-sm sm:text-base font-semibold truncate">Bring your own script</h2>
                  <p className="mt-0.5 hidden sm:block text-[9px] text-white/45">
                    {getTemplateById(selectedTemplate).name} · Auto-timed {manualScriptText.trim() ? `(~${estimateScriptDurationSec(manualScriptText)}s from words + tail buffer)` : 'from your script word count'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setManualScriptOpen(false)}
                  className="shrink-0 rounded-lg border border-white/15 bg-white/[.04] px-3 py-1.5 text-[11px] sm:text-[9px] font-semibold text-white/75 transition hover:border-white/30 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="custom-scrollbar min-h-0 flex-1 flex flex-col gap-3 overflow-y-auto p-3.5 sm:p-5">
                <div className="hidden sm:block shrink-0 rounded-xl border border-sky-300/10 bg-sky-300/[.04] p-3 text-[9px] leading-relaxed text-white/65">
                  Paste the full script, including character dialogue, scene headings, and action directions, or upload a <span className="text-sky-100">.txt, .md, or .fountain</span> file. The planner will keep the dialogue in order, fit the scenes to your selected length, and identify the characters, places, and props for the selected style.
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                  <div className="text-[10px] sm:text-[9px] text-white/50">
                    Tips: <span className="text-white/75">MAYA: We have to leave.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handlePasteManualScript()}
                      className="flex h-8 sm:h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#d2ff58]/30 bg-[#d2ff58]/10 px-2.5 sm:px-3 text-[10px] sm:text-[9px] font-semibold text-[#d2ff58] transition hover:bg-[#d2ff58]/20 active:scale-95"
                    >
                      <ClipboardPaste size={13} />
                      <span>Paste</span>
                    </button>
                    <label className="flex h-8 sm:h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-500/10 px-2.5 sm:px-3 text-[10px] sm:text-[9px] font-semibold text-sky-200 transition hover:bg-sky-500/20">
                      <Icon3DUpload className="w-3.5 h-3.5" />
                      <span>Upload</span>
                      <input type="file" accept=".txt,.md,.fountain,text/plain,text/markdown" className="hidden" onChange={handleManualScriptFile} />
                    </label>
                  </div>
                </div>
                {manualScriptFileName && (
                  <div className="shrink-0 text-[9px] text-white/45">
                    Loaded: <span className="text-white/75">{manualScriptFileName}</span>
                  </div>
                )}
                <label className="flex min-h-0 flex-1 flex-col">
                  <span className="mb-1.5 block shrink-0 text-[10px] sm:text-[9px] font-semibold text-white/70">
                    Script and dialogue <span className="font-normal text-white/40">· tap or paste below</span>
                  </span>
                  <textarea
                    ref={manualScriptTextareaRef}
                    value={manualScriptText}
                    onChange={(event) => {
                      setManualScriptText(event.target.value);
                      if (manualScriptFileName) setManualScriptFileName('');
                    }}
                    rows={10}
                    maxLength={60000}
                    className="custom-scrollbar min-h-[130px] sm:min-h-[260px] w-full flex-1 resize-y rounded-xl border border-white/[.14] bg-[#090a0c] p-3 sm:p-4 font-mono text-[16px] sm:text-[12px] leading-6 text-white/90 outline-none transition focus:border-[#d2ff58]/55 select-text touch-manipulation"
                    placeholder={'INT. KITCHEN - NIGHT\n\nMAYA: Did you hear that?\n\nA glass rolls to the edge of the counter...'}
                  />
                </label>
                <div className="flex shrink-0 items-center justify-between text-[9px] sm:text-[8px] text-white/40">
                  <span className="truncate pr-2">Dialogue stays in order during planning.</span>
                  <span className="shrink-0">{manualScriptText.length.toLocaleString()} / 60,000</span>
                </div>
                {error && <div role="alert" className="shrink-0 rounded-lg border border-rose-300/20 bg-rose-300/[.06] px-3 py-2 text-[10px] text-rose-100/80">{error}</div>}
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/[.08] px-3.5 py-2.5 sm:px-5 sm:py-3 pb-[calc(10px+env(safe-area-inset-bottom,0px))] sm:pb-3">
                <span className="hidden sm:inline text-[8px] text-white/40">Attach to pair with your style &amp; timestamp prompt, or analyze directly.</span>
                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || !manualScriptText.trim()}
                    onClick={() => {
                      setManualScriptOpen(false);
                      window.setTimeout(() => chatTextareaRef.current?.focus(), 60);
                    }}
                    className="flex h-10 items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3.5 text-[11px] sm:text-[9px] font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <Check size={13} />
                    Attach &amp; write prompt
                  </button>
                  <button
                    type="button"
                    disabled={busy || !manualScriptText.trim()}
                    onClick={startManualScriptPlan}
                    className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#d2ff58] to-[#b7ed48] px-4 text-[11px] sm:text-[9px] font-bold text-[#15180b] shadow-[0_0_20px_rgba(210,255,88,.12)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <Icon3DScript className="w-3.5 h-3.5" />
                    Analyze script &amp; plan
                  </button>
                </div>
              </div>
            </section>
          ) : manualDraft && !busy && workspace.status !== 'error' && workspace.status !== 'interrupted' ? <section className="mx-auto flex h-full w-full max-w-4xl min-h-0 flex-col overflow-hidden rounded-2xl border border-white/[.09] bg-[#101114]/95 shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[.08] px-3 py-2 sm:px-5 sm:py-3.5"><div className="min-w-0"><div className="text-[10px] sm:text-[8px] font-semibold uppercase tracking-[.16em] text-[#d2ff58]">Script review</div><h2 className="mt-0.5 truncate text-sm sm:text-base font-semibold">{manualDraft.stage === 'references_ready' ? 'Review your cast and script' : 'Edit script before visuals'}</h2><p className="mt-0.5 truncate text-[10px] sm:text-[9px] text-white/45">{manualDraft.topic} · {manualDraft.totalDuration}s · {TEMPLATES.find((item) => item.id === manualDraft.templateId)?.name}</p></div><div className="flex shrink-0 items-center gap-1.5"><span className="hidden sm:inline-flex rounded-full border border-white/10 px-3 py-1 text-[8px] text-white/55">Manual review</span><button type="button" disabled={busy || startingNewStory} onClick={startNewStory} title="Start a new story" className="inline-flex lg:hidden h-7 items-center gap-1 rounded-lg border border-white/15 bg-white/[.05] px-2 text-[10px] font-semibold text-white/75 hover:text-white cursor-pointer disabled:opacity-40"><FilePlus2 size={11} /><span>New</span></button></div></div>
            <div className="custom-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 sm:p-5">
              {manualDraft.storyArc && <div className="rounded-xl border border-sky-300/10 bg-sky-300/[.04] p-2.5 sm:p-3"><div className="text-[10px] sm:text-[8px] font-semibold uppercase tracking-wider text-sky-200/75">Story direction</div><p className="mt-1 text-xs sm:text-[10px] leading-relaxed text-white/75">{manualDraft.storyArc}</p></div>}
              {manualDraft.inputType === 'verbatim_script' && <div className="rounded-xl border border-[#d2ff58]/15 bg-[#d2ff58]/[.035] p-2.5 sm:p-3"><div className="text-[11px] sm:text-[9px] font-semibold text-white/80">Cast and world extracted from your script</div><div className="mt-2 grid gap-2.5 sm:grid-cols-3"><div><div className="text-[9px] sm:text-[7px] uppercase tracking-wider text-white/40">Characters</div><div className="mt-1 space-y-1 text-[11px] sm:text-[9px] text-white/75">{(manualDraft.plan?.characters || []).length ? manualDraft.plan.characters.map((character) => <div key={character.characterId || character.name}>{character.name}</div>) : <div className="text-white/35">None identified</div>}</div></div><div><div className="text-[9px] sm:text-[7px] uppercase tracking-wider text-white/40">Locations</div><div className="mt-1 space-y-1 text-[11px] sm:text-[9px] text-white/75">{(manualDraft.plan?.locations || []).length ? manualDraft.plan.locations.map((location) => <div key={location.locationId}>{location.name || location.locationId}</div>) : <div className="text-white/35">None identified</div>}</div></div><div><div className="text-[9px] sm:text-[7px] uppercase tracking-wider text-white/40">Story props</div><div className="mt-1 space-y-1 text-[11px] sm:text-[9px] text-white/75">{(manualDraft.plan?.props || []).length ? manualDraft.plan.props.map((prop) => <div key={prop.propId}>{prop.name || prop.propId}</div>) : <div className="text-white/35">None identified</div>}</div></div></div></div>}
              {manualHookSuggestions.length > 0 && <section className="rounded-xl border border-[#d2ff58]/15 bg-[#d2ff58]/[.035] p-2.5 sm:p-3"><div className="mb-2 text-[11px] sm:text-[9px] font-semibold text-white/80">Hook suggestions <span className="font-normal text-white/45">· tap to replace opening line</span></div><div className="grid gap-1.5">{manualHookSuggestions.slice(0, 3).map((hook, index) => <button key={`${index}-${hook}`} type="button" onClick={() => applyManualHookSuggestion(hook)} className="flex items-start justify-between gap-2.5 rounded-lg border border-white/[.08] bg-black/25 px-2.5 py-2 text-left transition hover:border-[#d2ff58]/35 cursor-pointer"><span className="text-[11px] sm:text-[9px] leading-relaxed text-white/80">{hook}</span><span className="shrink-0 pt-0.5 text-[10px] sm:text-[7px] font-semibold uppercase tracking-wide text-[#d2ff58]">Use</span></button>)}</div></section>}
              <label className="block"><span className="mb-1.5 block text-[11px] sm:text-[9px] font-semibold text-white/75">{manualDraft.inputType === 'verbatim_script' ? 'Original script and dialogue' : 'Voiceover and dialogue script'} <span className="font-normal text-white/40">· edit freely</span></span><textarea value={manualDraft.script} onChange={(event) => updateManualDraftScript(event.target.value)} rows={Math.max(6, Math.min(14, manualDraft.script.split('\n').length + 2))} className="custom-scrollbar min-h-[120px] sm:min-h-[200px] w-full resize-y rounded-xl border border-white/[.12] bg-[#090a0c] p-3 sm:p-4 text-[16px] sm:text-[12px] leading-6 text-white/90 outline-none transition focus:border-[#d2ff58]/45 select-text touch-manipulation" placeholder="Your script appears here for review." /></label>
              <label className="block"><span className="mb-1.5 block text-[11px] sm:text-[9px] font-semibold text-white/75">Character and location notes <span className="font-normal text-white/40">· optional</span></span><textarea value={manualDraft.visualNotes || ''} onChange={(event) => updateManualVisualNotes(event.target.value)} rows={2} className="w-full resize-y rounded-xl border border-white/[.12] bg-[#090a0c] p-2.5 sm:p-3 text-[16px] sm:text-[10px] leading-relaxed text-white/85 outline-none transition focus:border-[#d2ff58]/45 select-text touch-manipulation" placeholder="Example: Use my uploaded portrait for Kera; keep the short curly hair and denim jacket." /></label>
              <div className="rounded-xl border border-white/[.08] bg-white/[.025] p-2.5 sm:p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><div className="text-[11px] sm:text-[9px] font-semibold text-white/80">Cast, location{isManualProductAd ? ', and product' : ''} references</div><div className="mt-0.5 text-[10px] sm:text-[8px] text-white/45">Upload reference images to lock visual continuity.</div></div><label className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#d2ff58]/25 bg-[#d2ff58]/[.07] px-3 text-[10px] sm:text-[8px] font-semibold text-[#d2ff58] hover:bg-[#d2ff58]/[.12] ${isUploadingReference ? 'cursor-wait opacity-50' : 'cursor-pointer'}`}><ImagePlus size={12}/> {isUploadingReference ? 'Saving...' : `Add ${manualReferenceKind}`}<input type="file" accept="image/*" multiple className="hidden" disabled={isUploadingReference} onChange={(event) => addReference(event, { referenceType: manualReferenceKind, referenceTarget: manualReferenceTarget })}/></label></div>
                <div className="mt-2.5 grid grid-cols-2 gap-2"><label className="text-[10px] sm:text-[8px] text-white/50">Reference type<select value={manualReferenceKind} onChange={(event) => { setManualReferenceKind(event.target.value); setManualReferenceTarget('auto'); }} className="mt-1 block w-full rounded-lg border border-white/10 bg-[#090a0c] px-2.5 py-2 text-[11px] sm:text-[9px] text-white/85 outline-none focus:border-[#d2ff58]/40"><option value="character">Character</option><option value="location">Location</option>{isManualProductAd && <option value="product">Product</option>}</select></label><label className="text-[10px] sm:text-[8px] text-white/50">Apply to<select value={manualReferenceTarget} onChange={(event) => setManualReferenceTarget(event.target.value)} className="mt-1 block w-full rounded-lg border border-white/10 bg-[#090a0c] px-2.5 py-2 text-[11px] sm:text-[9px] text-white/85 outline-none focus:border-[#d2ff58]/40"><option value="auto">{manualReferenceKind === 'character' ? 'Lead character' : manualReferenceKind === 'product' ? 'All product shots' : 'All locations'}</option>{manualReferenceKind === 'character' ? (manualDraft.plan?.characters || []).map((character) => <option key={character.characterId} value={character.characterId}>{character.name}</option>) : manualReferenceKind === 'product' ? null : (manualDraft.plan?.locations || []).map((location) => <option key={location.locationId} value={location.locationId}>{location.name || location.locationId}</option>)}</select></label></div>
                {manualUploadedReferences.length > 0 && <div className="mt-2.5 flex flex-wrap gap-2">{manualUploadedReferences.map((asset) => <div key={asset.id} className="flex items-center gap-2 rounded-lg border border-white/[.08] bg-black/20 p-1.5"><img src={asset.url} alt={asset.title} className="h-9 w-8 rounded object-cover"/><span className="max-w-36 truncate text-[10px] sm:text-[8px] text-white/70">{asset.title}</span></div>)}</div>}
              </div>
              {manualDraft.stage === 'references_ready' && <div className="rounded-xl border border-[#d2ff58]/15 bg-[#d2ff58]/[.04] p-2.5 sm:p-3 text-[11px] sm:text-[9px] leading-relaxed text-white/70">Character and location sheets are ready. {manualScriptChanged ? 'Your script has changed, so rebuild the sheets to match it.' : 'Review them, then continue when you are ready.'}</div>}
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/[.08] px-3 py-2 sm:px-5 sm:py-3"><span className="hidden sm:inline text-[8px] text-white/40">Chat messages revise the script; use notes for character or location changes.</span><button type="button" disabled={busy || !manualDraft.script.trim()} onClick={manualAction} className="w-full sm:w-auto sm:ml-auto flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d2ff58] to-[#b7ed48] px-4 text-xs sm:text-[9px] font-bold text-[#15180b] shadow-[0_0_20px_rgba(210,255,88,.12)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"><Icon3DPlay className="w-3.5 h-3.5"/>{manualActionLabel}</button></div>
          </section> : <PipelineCStoryboard
            workspace={workspace}
            storageSyncStatus={r2SyncStatus}
            storageSyncError={r2SyncError}
            onRetryStorageSync={retryR2ProjectSave}
            savedStories={savedStories}
            savedStoriesLoading={savedStoriesLoading}
            savedStoriesError={savedStoriesError}
            openingStoryId={openingStoryId}
            onOpenStory={openSavedStory}
            beats={beats}
            assets={assets}
            characters={characters}
            selectedTemplate={selectedTemplate}
            selected={selected}
            setSelected={setSelected}
            boardTab={boardTab}
            setBoardTab={setBoardTab}
            continuityLocked={continuityLocked}
            toggleContinuity={() => updateWorkspace({ continuityLocked: !continuityLocked })}
            busy={busy}
            onStop={stopProduction}
            canResume={Boolean(workspace.pendingProduction || workspace.plan || workspace.topic)}
            onResume={resumeProduction}
            onNewStory={startNewStory}
            startingNewStory={startingNewStory}
            onDeleteStory={deleteStory}
            deletingStoryId={deletingStoryId}
            recreatingBeatId={recreatingBeatId}
            onRecreateBeat={openRecreateDialog}
             recreatingCharacterId={recreatingCharacterId}
             onRecreateCharacter={recreateCharacter}
             recreatingLocationId={recreatingLocationId}
             onRecreateLocation={recreateLocation}
             onAddLocation={addStoryLocation}
             onUpdateLocation={updateStoryLocation}
             onToggleLocationScene={toggleLocationScene}
             onToggleReusableCharacter={toggleReusableCharacter}
            sceneEditFor={sceneEditFor}
            updateSceneEdit={updateSceneEdit}
            applyStoryboardCuts={applyStoryboardCuts}
          />}
        </div>
        <div className="shrink-0 border-t border-white/[.08] bg-[#0b0c0e]/95 px-2 sm:px-3 pt-1.5 pb-1.5">
          {/* MOBILE ONLY (< lg): Clean pixel-aligned Template + Script + Ratio + Res + Auto row */}
          {!manualDraft && (
          <div className="flex lg:hidden items-center justify-between gap-1.5 px-0.5 pb-1.5">
            <div className="relative shrink-0 flex items-center" ref={templateMenuRef}>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={templateMenuOpen}
                onClick={() => {
                  dismissMobileKeyboard();
                  setRatioMenuOpen(false);
                  setResMenuOpen(false);
                  setModeMenuOpen(false);
                  setDurationMenuOpen(false);
                  setActivePopover(null);
                  setTemplateMenuOpen((prev) => !prev);
                }}
                className="h-8 px-2 rounded-lg border border-white/[0.1] bg-[#14161D] text-white text-[11px] font-semibold leading-none inline-flex items-center gap-1 cursor-pointer hover:border-[#d2ff58]/40 transition-colors"
              >
                <span className="text-[#d2ff58] shrink-0">
                  {getTemplateById(selectedTemplate).icon}
                </span>
                <span className="truncate max-w-[84px] sm:max-w-[125px]">
                  {getTemplateById(selectedTemplate).name}
                </span>
                <ChevronDown
                  size={11}
                  className={`text-white/55 transition-transform ${templateMenuOpen ? 'rotate-0' : 'rotate-180'}`}
                />
              </button>

              {templateMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Choose video template"
                  className="absolute bottom-full left-0 mb-2 z-[90] w-60 rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-2xl ring-1 ring-white/[0.04]"
                >
                  <div className="px-2 pt-1 pb-1.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white/40">
                    Video Style
                  </div>
                  <div className="space-y-0.5">
                    {TEMPLATES.map((template) => {
                      const active = selectedTemplate === template.id;
                      return (
                        <button
                          key={template.id ?? 'none'}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            chooseTemplate(template.id);
                            setTemplateMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                            active
                              ? 'bg-[#D5FF40] text-[#0A0B0E] font-bold'
                              : 'text-white/80 hover:bg-white/[0.06] hover:text-white'
                          }`}
                        >
                          <span className="shrink-0">{template.icon}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[11px] font-bold truncate">{template.name}</span>
                            <span className={`block text-[9.5px] truncate ${active ? 'text-[#0A0B0E]/70' : 'text-white/45'}`}>{template.subtitle}</span>
                          </span>
                          {active && <Check size={13} className="shrink-0 text-[#0A0B0E]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                disabled={busy}
                title={voiceMode === 'tts' ? 'Voice Mode: Single-synthesis TTS (deterministic voice & timing across clips). Click for Native Omni speech.' : 'Voice Mode: Native Omni speech (expressive, per-clip). Click for Single-synthesis TTS.'}
                onClick={() => setVoiceMode(voiceMode === 'tts' ? 'native' : 'tts')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[9px] font-bold transition cursor-pointer disabled:opacity-40 ${
                  voiceMode === 'tts'
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:border-emerald-400/70'
                    : 'border-white/15 bg-[#14161D] text-white/75 hover:border-white/30 hover:text-white'
                }`}
              >
                <span>{voiceMode === 'tts' ? 'Voice: TTS' : 'Voice: Native'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                title="Paste or upload your own script"
                onClick={() => { setError(''); setManualScriptOpen(true); }}
                className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/12 px-2 text-[10px] font-bold leading-none text-amber-200 transition hover:border-amber-400/55 hover:bg-amber-500/20 cursor-pointer disabled:opacity-40"
              >
                <Icon3DScript className="w-3 h-3 shrink-0" />
                <span>Script</span>
              </button>

              <div className="relative shrink-0 flex items-center" data-dropup-menu="ratio">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={ratioMenuOpen}
                  aria-label="Video aspect ratio"
                  onClick={() => { dismissMobileKeyboard(); setTemplateMenuOpen(false); setResMenuOpen(false); setModeMenuOpen(false); setDurationMenuOpen(false); setActivePopover(null); setRatioMenuOpen((prev) => !prev); }}
                  className="inline-flex h-8 items-center justify-center gap-0.5 rounded-lg border border-sky-400/25 bg-[#14161D] px-1.5 text-[10px] font-bold leading-none text-sky-200 transition hover:border-sky-400/50 cursor-pointer disabled:opacity-40"
                >
                  <span>{videoAspectRatio}</span>
                  <ChevronUp size={10} className={`text-white/55 transition-transform ${ratioMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {ratioMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Video aspect ratio"
                    className="absolute bottom-full right-0 mb-2 z-[90] w-36 rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-2xl ring-1 ring-white/[0.04]"
                  >
                    <div className="px-2 pt-0.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-white/40">
                      Aspect Ratio
                    </div>
                    <div className="space-y-0.5">
                      {[{ id: '9:16', label: '9:16 Vertical' }, { id: '16:9', label: '16:9 Wide' }].map((ratio) => {
                        const active = videoAspectRatio === ratio.id;
                        return (
                          <button
                            key={ratio.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setVideoAspectRatio(ratio.id);
                              updateWorkspace({ aspectRatio: ratio.id });
                              setRatioMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-[11px] font-bold transition cursor-pointer ${
                              active ? 'bg-[#D5FF40] text-[#0A0B0E]' : 'text-white/80 hover:bg-white/[0.06] hover:text-white'
                            }`}
                          >
                            <span>{ratio.label}</span>
                            {active && <Check size={12} className="text-[#0A0B0E]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative shrink-0 flex items-center" data-dropup-menu="res">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={resMenuOpen}
                  aria-label="Video output resolution"
                  onClick={() => { dismissMobileKeyboard(); setTemplateMenuOpen(false); setRatioMenuOpen(false); setModeMenuOpen(false); setDurationMenuOpen(false); setActivePopover(null); setResMenuOpen((prev) => !prev); }}
                  className="inline-flex h-8 items-center justify-center gap-0.5 rounded-lg border border-violet-400/25 bg-[#14161D] px-1.5 text-[10px] font-bold leading-none text-violet-200 transition hover:border-violet-400/50 cursor-pointer disabled:opacity-40"
                >
                  <span>{videoResolution}</span>
                  <ChevronUp size={10} className={`text-white/55 transition-transform ${resMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {resMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Video output resolution"
                    className="absolute bottom-full right-0 mb-2 z-[90] w-36 rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-2xl ring-1 ring-white/[0.04]"
                  >
                    <div className="px-2 pt-0.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-white/40">
                      Resolution
                    </div>
                    <div className="space-y-0.5">
                      {[{ id: '720p', label: '720p HD' }, { id: '1080p', label: '1080p FHD' }].map((res) => {
                        const active = videoResolution === res.id;
                        return (
                          <button
                            key={res.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setVideoResolution(res.id);
                              updateWorkspace({ resolution: res.id });
                              setResMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-[11px] font-bold transition cursor-pointer ${
                              active ? 'bg-[#D5FF40] text-[#0A0B0E]' : 'text-white/80 hover:bg-white/[0.06] hover:text-white'
                            }`}
                          >
                            <span>{res.label}</span>
                            {active && <Check size={12} className="text-[#0A0B0E]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative shrink-0 flex items-center" data-dropup-menu="mode">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={modeMenuOpen}
                  aria-label="Production mode"
                  onClick={() => {
                    dismissMobileKeyboard();
                    setTemplateMenuOpen(false);
                    setRatioMenuOpen(false);
                    setResMenuOpen(false);
                    setDurationMenuOpen(false);
                    setActivePopover(null);
                    setModeMenuOpen((prev) => !prev);
                  }}
                  className={`inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg border px-2 text-[10px] font-bold leading-none transition cursor-pointer disabled:opacity-40 ${
                    activeStudioMode === 'manual'
                      ? 'border-amber-400/50 bg-[#261D0D] text-amber-300'
                      : 'border-[#d2ff58]/50 bg-[#1B230E] text-[#d2ff58]'
                  }`}
                >
                  {activeStudioMode === 'agent' && <Bot size={11} className="shrink-0" />}
                  <span>{activeStudioMode === 'agent' ? 'Agent' : activeStudioMode === 'auto' ? 'Auto' : 'Manual'}</span>
                  <ChevronUp size={10} className={`opacity-70 transition-transform ${modeMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {modeMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Choose production mode"
                    className="absolute bottom-full right-0 mb-2 z-[95] w-56 rounded-2xl border border-white/[0.16] bg-[#10121A] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.92)] ring-1 ring-white/[0.06]"
                  >
                    <div className="px-2 pt-0.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-white/45">
                      Director Mode
                    </div>
                    <div className="space-y-0.5">
                      {STUDIO_MODE_OPTIONS.map((opt) => {
                        const active = activeStudioMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => selectStudioMode(opt.id)}
                            className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                              active
                                ? opt.id === 'manual'
                                  ? 'bg-amber-400 text-[#0A0B0E]'
                                  : 'bg-[#D5FF40] text-[#0A0B0E]'
                                : 'text-white/85 hover:bg-white/[0.07] hover:text-white'
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="flex items-center gap-1 text-[11px] font-bold leading-tight">
                                {opt.id === 'agent' && <Bot size={11} className="shrink-0" />}
                                <span>{opt.label}</span>
                              </span>
                              <span className={`block text-[9.5px] leading-snug mt-0.5 ${active ? 'text-[#0A0B0E]/75' : 'text-white/45'}`}>
                                {opt.desc}
                              </span>
                            </span>
                            {active && <Check size={13} className="shrink-0 text-[#0A0B0E]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          )}

          <div className="hidden lg:flex flex-wrap items-center justify-end gap-2 px-3 pb-2 pt-1">
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                disabled={busy}
                title={voiceMode === 'tts' ? 'Voice Mode: Single-synthesis TTS (deterministic voice & timing across clips). Click for Native Omni speech.' : 'Voice Mode: Native Omni speech (expressive, per-clip). Click for Single-synthesis TTS.'}
                onClick={() => setVoiceMode(voiceMode === 'tts' ? 'native' : 'tts')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[9px] font-bold transition cursor-pointer disabled:opacity-40 ${
                  voiceMode === 'tts'
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:border-emerald-400/70'
                    : 'border-white/15 bg-[#14161D] text-white/75 hover:border-white/30 hover:text-white'
                }`}
              >
                <span>{voiceMode === 'tts' ? 'Voice: TTS' : 'Voice: Native'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                title="Paste or upload your own script"
                onClick={() => { setError(''); setManualScriptOpen(true); }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 text-[9px] font-bold text-amber-200 transition hover:border-amber-400/55 hover:bg-amber-500/20 cursor-pointer disabled:opacity-40"
              >
                <Icon3DScript className="w-3 h-3" />
                <span>Script</span>
              </button>
              <div className="relative" data-dropup-menu="ratio">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={ratioMenuOpen}
                  aria-label="Video aspect ratio"
                  onClick={() => { dismissMobileKeyboard(); setTemplateMenuOpen(false); setResMenuOpen(false); setModeMenuOpen(false); setDurationMenuOpen(false); setActivePopover(null); setRatioMenuOpen((prev) => !prev); }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-sky-400/25 bg-[#14161D] px-2.5 text-[9px] font-bold text-sky-200 transition hover:border-sky-400/50 cursor-pointer disabled:opacity-40"
                >
                  <span>{videoAspectRatio}</span>
                  <ChevronUp size={10} className={`text-white/50 transition-transform ${ratioMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {ratioMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Video aspect ratio"
                    className="absolute bottom-full left-0 mb-2 z-[90] w-36 rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-2xl ring-1 ring-white/[0.04]"
                  >
                    <div className="px-2 pt-0.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-white/40">
                      Aspect Ratio
                    </div>
                    <div className="space-y-0.5">
                      {[{ id: '9:16', label: '9:16 Vertical' }, { id: '16:9', label: '16:9 Wide' }].map((ratio) => {
                        const active = videoAspectRatio === ratio.id;
                        return (
                          <button
                            key={ratio.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setVideoAspectRatio(ratio.id);
                              updateWorkspace({ aspectRatio: ratio.id });
                              setRatioMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-[10px] font-bold transition cursor-pointer ${
                              active ? 'bg-[#D5FF40] text-[#0A0B0E]' : 'text-white/80 hover:bg-white/[0.06] hover:text-white'
                            }`}
                          >
                            <span>{ratio.label}</span>
                            {active && <Check size={11} className="text-[#0A0B0E]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative" data-dropup-menu="res">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={resMenuOpen}
                  aria-label="Video output resolution"
                  onClick={() => { dismissMobileKeyboard(); setTemplateMenuOpen(false); setRatioMenuOpen(false); setModeMenuOpen(false); setDurationMenuOpen(false); setActivePopover(null); setResMenuOpen((prev) => !prev); }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-violet-400/25 bg-[#14161D] px-2.5 text-[9px] font-bold text-violet-200 transition hover:border-violet-400/50 cursor-pointer disabled:opacity-40"
                >
                  <span>{videoResolution}</span>
                  <ChevronUp size={10} className={`text-white/50 transition-transform ${resMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {resMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Video output resolution"
                    className="absolute bottom-full left-0 mb-2 z-[90] w-36 rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-2xl ring-1 ring-white/[0.04]"
                  >
                    <div className="px-2 pt-0.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-white/40">
                      Resolution
                    </div>
                    <div className="space-y-0.5">
                      {[{ id: '720p', label: '720p HD' }, { id: '1080p', label: '1080p FHD' }].map((res) => {
                        const active = videoResolution === res.id;
                        return (
                          <button
                            key={res.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setVideoResolution(res.id);
                              updateWorkspace({ resolution: res.id });
                              setResMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-[10px] font-bold transition cursor-pointer ${
                              active ? 'bg-[#D5FF40] text-[#0A0B0E]' : 'text-white/80 hover:bg-white/[0.06] hover:text-white'
                            }`}
                          >
                            <span>{res.label}</span>
                            {active && <Check size={11} className="text-[#0A0B0E]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative" ref={savedStoriesMenuRef}>
                <button type="button" disabled={busy || Boolean(openingStoryId)} title="Choose a saved story to reopen" aria-haspopup="dialog" aria-expanded={savedStoriesMenuOpen} aria-controls="saved-stories-menu" onClick={() => {
                  const shouldOpen = !savedStoriesMenuOpen;
                  setSavedStoriesMenuOpen(shouldOpen);
                  if (shouldOpen && !savedStoriesLoading) void openSavedStories();
                }} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[.035] px-2.5 text-[8px] font-medium text-white/70 transition hover:border-sky-300/30 hover:bg-sky-300/[.06] hover:text-white disabled:opacity-40">{savedStoriesLoading ? <Loader2 size={11} className="animate-spin"/> : <FolderOpen size={11} className="text-sky-200"/>}<span>Saved stories</span>{savedStories.length > 0 && <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[7px] text-white/60">{savedStories.length}</span>}<ChevronDown size={10} className={`text-white/40 transition-transform ${savedStoriesMenuOpen ? 'rotate-180' : ''}`}/></button>
                {savedStoriesMenuOpen && <section id="saved-stories-menu" role="dialog" aria-label="Saved stories" className="absolute bottom-full right-0 z-[100] mb-2 flex max-h-[min(60vh,26rem)] w-[22rem] max-w-[calc(100vw_-_1.5rem)] flex-col overflow-hidden rounded-2xl border border-white/[.12] bg-[#111317]/[.98] shadow-[0_20px_70px_rgba(0,0,0,.65)] backdrop-blur-xl">
                  <header className="flex shrink-0 items-center justify-between border-b border-white/[.08] px-3.5 py-3">
                    <div><div className="text-[10px] font-semibold text-white/90">Saved stories <span className="ml-1 text-white/40">{savedStories.length}</span></div><p className="mt-0.5 text-[8px] text-white/40">Choose a story to reopen or delete.</p></div>
                    <button type="button" onClick={() => setSavedStoriesMenuOpen(false)} aria-label="Close saved stories" className="rounded-md px-2 py-1 text-[8px] text-white/45 transition hover:bg-white/[.07] hover:text-white">Close</button>
                  </header>
                  {savedStoriesError && <p role="alert" className="mx-3 mt-3 rounded-lg border border-rose-300/15 bg-rose-300/[.05] px-2.5 py-2 text-[8px] text-rose-100/80">{savedStoriesError}</p>}
                  <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
                    {savedStoriesLoading && savedStories.length === 0 ? <div className="flex items-center gap-2 px-3 py-5 text-[9px] text-white/45"><Loader2 size={13} className="animate-spin text-sky-200"/>Loading saved stories…</div>
                      : savedStories.length === 0 ? <div className="px-3 py-5 text-[9px] leading-relaxed text-white/45">No saved stories yet. Once a story is saved, it will appear here so you can reopen it later.</div>
                        : <div className="space-y-1">{savedStories.map((story) => {
                          const isCurrentStory = story.storyId === workspace.activeStoryId;
                          const isOpening = openingStoryId === story.storyId;
                          return <div key={story.storyId} className={`flex items-center gap-1.5 rounded-xl border px-2 py-2 transition ${isCurrentStory ? 'border-[#d2ff58]/25 bg-[#d2ff58]/[.06]' : 'border-white/[.06] bg-white/[.025] hover:border-sky-300/25 hover:bg-sky-300/[.045]'}`}>
                            <button type="button" disabled={busy || Boolean(openingStoryId) || Boolean(deletingStoryId)} onClick={() => void openSavedStory(story.storyId)} className="block min-w-0 flex-1 px-1 py-0.5 text-left disabled:cursor-wait disabled:opacity-55 cursor-pointer">
                              <span className="flex items-start justify-between gap-3"><span className="min-w-0 truncate text-[9px] font-semibold text-white/85">{story.topic || 'Untitled story'}</span>{isOpening ? <Loader2 size={11} className="shrink-0 animate-spin text-sky-200"/> : isCurrentStory ? <span className="shrink-0 rounded-full bg-[#d2ff58]/10 px-1.5 py-0.5 text-[7px] font-medium text-[#d2ff58]">Open now</span> : null}</span>
                              <span className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[7px] text-white/45"><span>{story.templateName || 'Zack D 3D'}</span><span aria-hidden="true">·</span><span>{Number(story.totalDuration) > 0 ? `${story.totalDuration}s` : 'Duration not set'}</span><span aria-hidden="true">·</span><span>{savedStoryStatusLabel(story.status)}</span></span>
                              <span className="mt-1 block text-[7px] text-white/30">Saved {formatSavedStoryDate(story.updatedAt)}</span>
                            </button>
                            <button type="button" disabled={Boolean(deletingStoryId)} onClick={() => void deleteStory(story.storyId)} title="Delete saved story" aria-label={`Delete ${story.topic || 'saved story'}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white/40 transition hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer disabled:opacity-40">{deletingStoryId === story.storyId ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}</button>
                          </div>;
                        })}</div>}
                  </div>
                </section>}
              </div>
              {busy && (
                <button type="button" onClick={stopProduction} title="Stop current generation" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 text-[8px] font-bold text-rose-200 transition hover:bg-rose-500/30 hover:text-white cursor-pointer">
                  <Square size={9} className="fill-current" />
                  <span>Stop</span>
                </button>
              )}
              <button type="button" disabled={busy || startingNewStory} onClick={startNewStory} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d2ff58]/30 bg-[#d2ff58]/[.06] px-2.5 text-[8px] font-semibold text-[#d2ff58] transition hover:border-sky-300/40 hover:bg-[#d2ff58]/[.1] disabled:opacity-40"><span className="grid h-5 w-5 place-items-center rounded-md bg-gradient-to-br from-[#e2ff79] via-[#b7ee48] to-sky-300 text-[#14170b] shadow-[0_0_9px_rgba(210,255,88,.2)]">{startingNewStory ? <Loader2 size={11} className="animate-spin"/> : <Plus size={12}/>}</span>New story</button>
              <div className="relative" data-dropup-menu="mode">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={modeMenuOpen}
                  aria-label="Production mode"
                  onClick={() => {
                    dismissMobileKeyboard();
                    setTemplateMenuOpen(false);
                    setRatioMenuOpen(false);
                    setResMenuOpen(false);
                    setDurationMenuOpen(false);
                    setActivePopover(null);
                    setModeMenuOpen((prev) => !prev);
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[9.5px] font-bold transition cursor-pointer disabled:opacity-40 ${
                    activeStudioMode === 'manual'
                      ? 'border-amber-400/50 bg-[#261D0D] text-amber-300'
                      : 'border-[#d2ff58]/50 bg-[#1B230E] text-[#d2ff58]'
                  }`}
                >
                  {activeStudioMode === 'agent' && <Bot size={11} className="shrink-0" />}
                  <span>{activeStudioMode === 'agent' ? 'Agent' : activeStudioMode === 'auto' ? 'Auto' : 'Manual'}</span>
                  <ChevronUp size={10} className={`opacity-70 transition-transform ${modeMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {modeMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Choose production mode"
                    className="absolute bottom-full right-0 mb-2 z-[95] w-56 rounded-2xl border border-white/[0.16] bg-[#10121A] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.92)] ring-1 ring-white/[0.06]"
                  >
                    <div className="px-2 pt-0.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-white/45">
                      Director Mode
                    </div>
                    <div className="space-y-0.5">
                      {STUDIO_MODE_OPTIONS.map((opt) => {
                        const active = activeStudioMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => selectStudioMode(opt.id)}
                            className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                              active
                                ? opt.id === 'manual'
                                  ? 'bg-amber-400 text-[#0A0B0E]'
                                  : 'bg-[#D5FF40] text-[#0A0B0E]'
                                : 'text-white/85 hover:bg-white/[0.07] hover:text-white'
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="flex items-center gap-1 text-[10.5px] font-bold leading-tight">
                                {opt.id === 'agent' && <Bot size={11} className="shrink-0" />}
                                <span>{opt.label}</span>
                              </span>
                              <span className={`block text-[9px] leading-snug mt-0.5 ${active ? 'text-[#0A0B0E]/75' : 'text-white/45'}`}>
                                {opt.desc}
                              </span>
                            </span>
                            {active && <Check size={12} className="shrink-0 text-[#0A0B0E]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <audio ref={audioPreviewAudioRef} className="hidden" onEnded={() => setZ3dVoiceoverPlaying(false)} />
          <input ref={productPhotoInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => handleProductPhotoFile(event.target.files?.[0])} />
          <StudioInputConsole
            compactContainer
            hidePip
            hideStorytellerBanner
            stackedToolbar
            hideScriptPill
            inputAccessory={
              (manualScriptText.trim() || agentMode || selectedTemplate === 'productAd' || selectedTemplate === null || productPhotoUrl) ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  {manualScriptText.trim() && (
                    <div className="relative flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-amber-400/55 bg-amber-500/15 pl-2 pr-1.5">
                      <button
                        type="button"
                        onClick={() => setManualScriptOpen(true)}
                        title="Edit attached script"
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-200 hover:text-amber-100 cursor-pointer"
                      >
                        <Icon3DScript className="h-3 w-3 shrink-0" />
                        <span className="max-w-[92px] truncate">
                          {manualScriptFileName || `Script ~${estimateScriptDurationSec(manualScriptText)}s`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setManualScriptText(''); setManualScriptFileName(''); }}
                        title="Remove attached script"
                        aria-label="Remove attached script"
                        className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#0A0B0E] text-white/80 hover:bg-rose-500 hover:text-white transition cursor-pointer"
                      >
                        <X size={9} />
                      </button>
                    </div>
                  )}
                  {(agentMode || selectedTemplate === 'productAd' || selectedTemplate === null || productPhotoUrl) && (
                    productPhotoUrl ? (
                      <div className="relative flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[#D5FF40]/55 bg-[#1B2410] pl-1.5 pr-1.5">
                        <img src={productPhotoUrl} alt={productPhotoName || 'Product photo'} className="h-5 w-5 rounded-md object-cover border border-white/20" />
                        <span className="max-w-[68px] truncate text-[10px] font-bold text-[#D5FF40]">
                          {productPhotoName || 'Product'}
                        </span>
                        <button type="button" onClick={clearProductPhoto} title="Remove product photo" aria-label="Remove product photo" className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#0A0B0E] text-white/80 hover:bg-rose-500 hover:text-white transition cursor-pointer">
                          <X size={9} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => productPhotoInputRef.current?.click()}
                        title="Upload product or style reference image"
                        className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-xl border border-emerald-400/50 bg-[#10241D] px-2.5 text-[10px] font-bold leading-none text-emerald-200 transition hover:border-[#D5FF40]/75 hover:bg-[#153328] cursor-pointer"
                      >
                        <Plus className="h-3 w-3 text-[#D5FF40] shrink-0" />
                        <span>{selectedTemplate === 'productAd' ? 'Product' : 'Image'}</span>
                      </button>
                    )
                  )}
                </div>
              ) : null
            }
            inputPlaceholder={workspace.manualDraft ? 'Ask the planner to revise the script or describe cast, product, or location changes...' : manualScriptText.trim() ? 'Script attached — describe the visual style, mood, camera look, and optional timestamps (e.g. 0-3s...)...' : selectedTemplate === null ? 'No template selected — describe your story, visual style, and optional timestamps (e.g. 0-3s wide shot...)...' : agentMode ? 'Agent Mode ON: Upload a product image, paste a brand URL, or describe your ad/story — Showrunner Agent handles everything...' : selectedTemplate === 'productAd' ? 'Upload a product photo or describe your product ad...' : selectedTemplate === 'microDrama' ? 'Describe your micro drama story...' : 'Describe your Zack D 3D explainer...'}
            hideModeSwitch
            hideTimingPill
            hideFormatPill
            hideEnginePill
            hideSfxPill
            hideSelectedTemplateBadge
            seamlessToolbar
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            studioMode="create"
            setStudioMode={() => {}}
            autoEditTemplate="auto"
            setAutoEditTemplate={() => {}}
            engine={z3dEngine}
            setEngine={setZ3dEngine}
            format="clay3d"
            setFormat={() => {}}
            currentFormat={{label:getTemplateById(selectedTemplate).name,shortLabel:selectedTemplate === 'microDrama' ? 'DRAMA' : selectedTemplate === 'productAd' ? 'AD' : selectedTemplate === 'zack3d' ? 'Z3D' : 'CUSTOM',swatch:"#D2FF58"}}
            timing="auto"
            setTiming={() => {}}
            voice={z3dVoice}
            setVoice={setZ3dVoice}
            voiceEnabled={z3dVoiceEnabled}
            setVoiceEnabled={setZ3dVoiceEnabled}
            soundEffectsEnabled={soundEffectsEnabled}
            setSoundEffectsEnabled={setSoundEffectsEnabled}
            aspectRatio={videoAspectRatio}
            setAspectRatio={(ratio) => { setVideoAspectRatio(ratio); updateWorkspace({ aspectRatio: ratio }); }}
            audioVoiceoverName={z3dVoiceoverName}
            audioVoiceoverUrl={z3dVoiceoverUrl}
            audioVoiceoverDuration={z3dVoiceoverDuration}
            audioVoiceoverPlaying={z3dVoiceoverPlaying}
            audioVoiceoverOverLimit={false}
            toggleAudioVoiceoverPreview={toggleVoiceoverPreview}
            handleClearAudioVoiceover={clearZ3DVoiceover}
            handleAudioVoiceoverFile={handleZ3DVoiceoverFile}
            audioPreviewAudioRef={audioPreviewAudioRef}
            audioFileInputRef={audioFileInputRef}
            referenceImageName={productPhotoName}
            referenceImageUrl={productPhotoUrl}
            handleClearReferenceImage={clearProductPhoto}
            handleReferenceImageFile={handleProductPhotoFile}
            referenceImageInputRef={productPhotoInputRef}
            showEditScript={false}
            setShowEditScript={() => {}}
            editScript=""
            setEditScript={() => {}}
            setActiveHeaderTab={() => {}}
            editVideoName={null}
            editVideoDuration={0}
            editFileInputRef={null}
            editVideoFileRef={null}
            handleEditVideoFile={() => {}}
            composerAccessory={
              <>
                <button
                  ref={durationBtnRef}
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={durationMenuOpen}
                  aria-label="Output video length"
                  title="Output video length"
                  onClick={toggleDurationMenu}
                  className={`flex h-7 shrink-0 items-center gap-1 rounded-full border px-2 sm:px-2.5 font-mono text-[10px] font-bold leading-none transition active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    durationMenuOpen
                      ? 'border-[#D5FF40] bg-[#1B2410] text-[#D5FF40]'
                      : 'border-[#2C3347] bg-[#161B26] text-white hover:border-[#D5FF40]/50'
                  }`}
                >
                  <Clock size={11} className={durationMenuOpen ? 'text-[#D5FF40]' : 'text-sky-300'} />
                  <span>{String(duration || '10 sec').replace(' sec', 's')}</span>
                  <ChevronUp
                    size={10}
                    className={`opacity-65 transition-transform duration-150 ${durationMenuOpen ? 'rotate-180 text-[#D5FF40]' : ''}`}
                  />
                </button>
                {durationMenuOpen &&
                  createPortal(
                    <>
                      <div
                        className="fixed inset-0 z-[9998]"
                        onClick={() => setDurationMenuOpen(false)}
                      />
                      <div
                        role="listbox"
                        aria-label="Select video duration"
                        style={{
                          position: 'fixed',
                          left: `${durationMenuPos.left}px`,
                          bottom: `${durationMenuPos.bottom}px`,
                          width: '148px',
                        }}
                        className="z-[9999] rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-2xl ring-1 ring-white/[0.04]"
                      >
                        <div className="px-2 pt-0.5 pb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-white/40">
                          Duration
                        </div>
                        <div className="max-h-56 overflow-y-auto overscroll-contain custom-scrollbar space-y-0.5">
                          {DURATION_OPTIONS.map((item) => {
                            const active = duration === item;
                            return (
                              <button
                                key={item}
                                type="button"
                                role="option"
                                aria-selected={active}
                                onClick={() => {
                                  setDuration(item);
                                  setDurationMenuOpen(false);
                                }}
                                className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 font-mono text-[11px] font-bold transition cursor-pointer touch-manipulation ${
                                  active
                                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                                    : 'text-white/80 hover:bg-white/[0.06] hover:text-white'
                                }`}
                              >
                                <span>{item}</span>
                                {active && <Check size={12} className="text-[#0A0B0E]" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>,
                    document.body
                  )}
              </>
            }
            input={embedded ? z3dInput : prompt}
            setInput={embedded ? setZ3dInput : setPrompt}
            textareaRef={chatTextareaRef}
            handleSend={() => {
              const rawText = (embedded ? z3dInput : prompt).trim();
              const attachedScript = manualScriptText.trim();
              const topic = rawText || (attachedScript ? (manualScriptFileName.replace(/\.(txt|md|fountain)$/i, '').replace(/[_-]+/g, ' ').trim() || 'User supplied script') : '') || (productPhotoFile ? 'Analyze the attached product photo and create a high-craft crazy commercial ad showcasing this product.' : '');
              if (!topic || busyRef.current) return;
              const attachedPhoto = productPhotoFile;
              if (embedded) setZ3dInput(""); else setPrompt("");
              if (attachedPhoto) clearProductPhoto();
              if (attachedScript) {
                const scriptDuration = estimateScriptDurationSec(attachedScript);
                const selectedSec = parseInt(duration, 10) || scriptDuration;
                const resolvedDuration = Math.max(scriptDuration, Math.min(60, selectedSec));
                setDuration(`${resolvedDuration} sec`);
                runProduction(topic, {
                  topic,
                  plannerInput: attachedScript,
                  inputType: 'verbatim_script',
                  contentSource: 'script',
                  styleSource: rawText ? 'text' : undefined,
                  styleText: rawText,
                  totalDuration: resolvedDuration,
                  durations: beatDurationsFor(resolvedDuration),
                  templateId: selectedTemplate,
                  voice: z3dVoice,
                  voiceEnabled: z3dVoiceEnabled,
                  voiceMode,
                  voiceoverFile: z3dVoiceoverFile,
                  productPhotoFile: attachedPhoto,
                  resolution: videoResolution,
                  aspectRatio: videoAspectRatio,
                  soundEffectsEnabled,
                  agentMode,
                  userOverrides: {
                    sourceTopic: topic,
                    directionPrompt: rawText,
                    style: rawText,
                    userApprovedScript: true,
                    source: 'script_plus_prompt',
                  },
                });
                return;
              }
              runProduction(topic, {
                topic,
                templateId: selectedTemplate,
                ...(selectedTemplate === null ? { styleSource: rawText ? 'text' : 'none', styleText: rawText, userOverrides: { directionPrompt: rawText } } : {}),
                voice: z3dVoice,
                voiceEnabled: z3dVoiceEnabled,
                voiceMode,
                voiceoverFile: z3dVoiceoverFile,
                productPhotoFile: attachedPhoto,
                resolution: videoResolution,
                aspectRatio: videoAspectRatio,
                soundEffectsEnabled,
                agentMode,
              });
            }}
            isGenerating={busy}
            isGeneratingCode={false}
            generatingStep={workspace.stageMessage||"Ready"}
            isInternetEnabled={agentMode}
            audioStyle=""
          />
        </div>
      </main>
      <aside className="hidden lg:flex relative h-full w-[390px] shrink-0 flex-col overflow-hidden border-l border-white/[.08] bg-[#0e0f11] xl:w-[420px]">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-sky-400/[.08] blur-[80px]"/><div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#d2ff58]/[.07] blur-[80px]"/>
        <div className="relative flex h-[58px] shrink-0 items-center justify-between border-b border-white/[.08] px-4"><div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-xl border border-sky-400/25 bg-gradient-to-br from-sky-500/15 to-violet-500/10"><Icon3DPlay className="w-3.5 h-3.5"/></span><div><div className="text-[11px] font-semibold">Final video preview</div><div className="mt-0.5 max-w-[180px] truncate text-[8px] text-white/40">{workspace.topic || 'Your finished story will appear here'}</div></div></div><div className="flex items-center gap-1.5">{activePreviewItem?.url && <button type="button" disabled={isDownloading} onClick={() => void handleMobileDownload(activePreviewItem)} title={activePreviewItem.kind === 'Images' ? 'Download Image' : 'Download Video MP4 (with CC subtitles if enabled)'} className="inline-flex items-center gap-1 rounded-lg border border-[#d5ff40]/40 bg-[#d5ff40]/15 px-2.5 py-1 text-[9px] font-bold text-[#d5ff40] transition hover:bg-[#d5ff40] hover:text-[#0a0b0e] cursor-pointer disabled:opacity-60">{isDownloading ? <Loader2 size={11} className="animate-spin"/> : <Download size={11}/>}<span>{isDownloading ? (!hideCaptions && aiStudioCaptionWords.length > 0 && activePreviewItem.kind === 'Videos' ? 'Burning CC…' : 'Downloading…') : 'Download'}</span></button>}<button type="button" onClick={() => setShowCCStudio((prev) => !prev)} title="CC Subtitles: Change Style, Size & Position" className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[9px] font-bold transition cursor-pointer ${showCCStudio ? 'border-[#d5ff40] bg-[#d5ff40] text-[#0a0b0e] shadow-[0_0_12px_rgba(213,255,64,.35)]' : 'border-amber-400/35 bg-amber-400/10 text-amber-200 hover:border-amber-400/60 hover:bg-amber-400/20'}`}><MessageSquare size={11}/><span>CC</span></button><span className="rounded-lg border border-sky-300/15 bg-sky-300/[.04] px-2 py-1 text-[8px] font-medium text-sky-100/60">{videoAspectRatio} · {videoResolution}</span></div></div>
        <div className="custom-scrollbar relative min-h-0 flex-1 overflow-y-auto p-2 sm:p-3">
          {(() => { const item = selected || assets.find((asset) => asset.kind === 'Videos' && String(asset.badge || '').startsWith('FINAL CUT')) || assets.find((asset) => asset.kind === 'Videos') || assets.find((asset) => asset.kind === 'Images'); return <>
            <div className={`relative mx-auto w-full ${videoAspectRatio === '16:9' ? 'max-w-full' : 'max-w-[360px]'} rounded-[26px] bg-gradient-to-br from-[#d2ff58]/50 via-sky-300/25 to-violet-400/35 p-px shadow-[0_0_36px_rgba(210,255,88,.09),0_20px_70px_rgba(0,0,0,.45)]`}>
              <div className={`relative ${videoAspectRatio === '16:9' ? 'aspect-[16/9]' : 'aspect-[9/16]'} overflow-hidden rounded-[25px] bg-black`}>
                {item?.kind === 'Videos' ? <video ref={previewVideoRef} key={item.id} src={item.url} playsInline muted={previewMuted} onClick={() => { const video = previewVideoRef.current; if (!video) return; if (video.paused) video.play().catch(() => {}); else video.pause(); }} className="h-full w-full cursor-pointer object-contain" onPlay={() => setIsPreviewPlaying(true)} onPause={() => setIsPreviewPlaying(false)} onTimeUpdate={(event) => setPreviewTime(event.currentTarget.currentTime)} onLoadedMetadata={(event) => { setPreviewDuration(event.currentTarget.duration || Number(item.duration) || 0); setPreviewTime(0); }} onEnded={() => setIsPreviewPlaying(false)} /> : item?.kind === 'Images' ? <img src={item.url} alt={item.title || 'Selected visual'} className="h-full w-full object-contain" /> : <div className="flex h-full flex-col items-center justify-center text-center text-[9px] text-white/35"><span className="grid h-12 w-12 place-items-center rounded-2xl border border-sky-400/25 bg-sky-500/10"><Icon3DClapper className="w-6 h-6"/></span><span className="mt-3">Your final video appears here</span><span className="mt-1 text-[7px] text-white/25">Generate a story to preview it</span></div>}
                {item?.kind === 'Videos' && <>
                  <CaptionLayerOverlay
                    words={aiStudioCaptionWords}
                    currentTime={previewTime}
                    styleId={captionStyleId}
                    sizeScale={captionSizeScale}
                    captionYPercent={captionYPercent}
                    hideCaptions={hideCaptions}
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/85 via-black/45 to-transparent"/>
                  <div className="absolute inset-x-2.5 bottom-2.5 z-10 rounded-2xl border border-white/[.14] bg-[#0b0d12]/80 px-3 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,.6)] backdrop-blur-md">
                    <div className="flex items-center gap-2 text-[8px] text-white/65"><span className="tabular-nums">{formatClock(previewTime)}</span><input aria-label="Seek video" type="range" min="0" max={previewDuration || 0} step="0.05" value={Math.min(previewTime, previewDuration || 0)} onChange={(event) => { const value = Number(event.target.value); setPreviewTime(value); if (previewVideoRef.current) previewVideoRef.current.currentTime = value; }} className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full accent-[#d2ff58]" style={{background:`linear-gradient(to right,#d2ff58 ${previewDuration ? (previewTime / previewDuration) * 100 : 0}%,rgba(255,255,255,.2) 0)`}}/><span className="tabular-nums">{formatClock(previewDuration)}</span></div>
                    <div className="mt-1.5 flex items-center justify-between"><div className="flex items-center gap-1"><button type="button" title="Back 5 seconds" onClick={() => { const video = previewVideoRef.current; if (video) video.currentTime = Math.max(0, video.currentTime - 5); }} className="grid h-7 w-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white"><RotateCcw size={13}/></button><button type="button" title="Play or pause" onClick={() => { const video = previewVideoRef.current; if (!video) return; if (video.paused) video.play().catch(() => {}); else video.pause(); }} className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-[#d2ff58] to-[#10b981] text-[#090d05] shadow-[0_0_16px_rgba(210,255,88,.35)] transition hover:brightness-110">{isPreviewPlaying ? <Pause size={14} fill="currentColor"/> : <Icon3DPlay className="w-3.5 h-3.5"/>}</button><button type="button" title="Forward 5 seconds" onClick={() => { const video = previewVideoRef.current; if (video) video.currentTime = Math.min(previewDuration || video.duration, video.currentTime + 5); }} className="grid h-7 w-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white"><RotateCw size={13}/></button></div><span className="min-w-0 flex-1 truncate px-2 text-center text-[8px] font-medium text-white/65">{item.title}</span><div className="flex items-center gap-1"><button type="button" title="CC Subtitles Studio" onClick={() => setShowCCStudio((prev) => !prev)} className={`flex h-7 items-center gap-1 rounded-xl border px-2 text-[9px] font-extrabold transition cursor-pointer ${showCCStudio ? 'border-[#d5ff40] bg-[#d5ff40] text-[#090d05]' : 'border-white/15 bg-white/[.08] text-[#d5ff40] hover:bg-white/[.15]'}`}><span>CC</span></button><button type="button" title="Download video" onClick={() => void handleMobileDownload(item)} className="grid h-7 w-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-[#d5ff40] cursor-pointer"><Download size={13}/></button><button type="button" title={previewMuted ? 'Unmute' : 'Mute'} onClick={() => setPreviewMuted((muted) => !muted)} className="grid h-7 w-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white">{previewMuted ? <Icon3DMute className="w-3.5 h-3.5"/> : <Icon3DSoundWave className="w-3.5 h-3.5"/>}</button><button type="button" title="Fullscreen" onClick={() => { const video = previewVideoRef.current; if (video?.requestFullscreen) video.requestFullscreen().catch(() => {}); }} className="grid h-7 w-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white"><Maximize2 size={13}/></button></div></div>
                  </div>
                </>}
              </div>
            </div>
            {workspace.stageMessage && <p className="mx-auto mt-3 max-w-[360px] text-[8px] leading-relaxed text-white/40">{workspace.stageMessage}</p>}
          </>; })()}
        </div>
      </aside>
      <TalkingHeadSubtitleDrawer studio={ccStudioAdapter} />
      {pendingRecreateBeat && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-labelledby="recreate-scene-title" className="w-full max-w-lg rounded-2xl border border-white/[.12] bg-[#111215] p-5 shadow-[0_24px_100px_rgba(0,0,0,.7)]"><div className="text-[8px] font-semibold uppercase tracking-[.18em] text-[#d2ff58]">Regenerate one scene</div><h2 id="recreate-scene-title" className="mt-2 text-base font-semibold">What should change?</h2><p className="mt-1 text-[9px] leading-relaxed text-white/45">Only scene {pendingRecreateBeat.id} · {pendingRecreateBeat.duration}s will be regenerated, then the updated scene will be stitched back into the full video.</p><textarea autoFocus value={recreateInstructions} onChange={(event) => setRecreateInstructions(event.target.value)} rows={4} placeholder="Example: Make her look worried, pause before speaking, and keep the camera still." className="mt-4 w-full resize-y rounded-xl border border-white/10 bg-black/30 p-3 text-[10px] leading-relaxed text-white/85 outline-none focus:border-[#d2ff58]/45"/><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setPendingRecreateBeat(null)} className="rounded-lg border border-white/10 px-3 py-2 text-[8px] text-white/60 hover:text-white">Cancel</button><button type="button" disabled={!recreateInstructions.trim() || busy} onClick={confirmRecreateBeat} className="rounded-lg bg-[#d2ff58] px-3 py-2 text-[8px] font-bold text-[#15180b] disabled:opacity-40">Regenerate scene</button></div></section></div>}
    </div>
  );
  if (embedded) return workspaceView;
  return <div className="h-full min-h-0 w-full overflow-hidden bg-[#0b0c0e] text-white">{workspaceView}</div>;
}
