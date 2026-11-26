import React from 'react';
import { createPortal } from 'react-dom';
import { Bot, Check, ChevronDown, ChevronUp, Clock, Download, Film, FolderOpen, ImageDown, ImagePlus, LayoutGrid, Loader2, Maximize2, MessageSquare, Monitor, Pause, Play, Plus, RectangleHorizontal, RectangleVertical, RotateCcw, RotateCw, Trash2, Volume2, X } from 'lucide-react';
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
import { StoryboardImportModal, StoryboardStudioReview } from './StoryboardStudioPanel';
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
    prompt, setPrompt, z3dInput, setZ3dInput, manualScriptOpen, setManualScriptOpen, manualImportMode, setManualImportMode,
    manualScriptText, setManualScriptText, manualScriptFileName, setManualScriptFileName,
    storyboardImageFile, storyboardImageName, storyboardImageUrl, handleStoryboardImageFile, clearStoryboardImage, removeUploadedAsset,
    z3dVoiceoverFile, z3dVoiceoverName, z3dVoiceoverUrl, z3dVoiceoverDuration,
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
    updateManualDraftBeat, applyManualHookSuggestion, updateManualVisualNotes, reviseManualDraft, prepareManualReferences, generateManualVideo,
    manualDraft, isManualProductAd, manualHookSuggestions, manualScriptChanged, manualNeedsReferenceRefresh, manualAction, manualActionLabel, manualUploadedReferences,
    mobileAiTab, setMobileAiTab, handleMobileDownload, isDownloading,
    downloadFeedback, hasReadyBurnedShare, hasBurnableCC,
  } = useStylesPageState({ layoutMode });

  const DURATION_OPTIONS = ['10 sec', '15 sec', '20 sec', '30 sec', '35 sec', '40 sec', '45 sec', '55 sec', '60 sec'];
  const RATIO_OPTIONS = [
    { id: '9:16', label: '9:16 Vertical', sub: 'Reels & Shorts' },
    { id: '16:9', label: '16:9 Wide', sub: 'YouTube & Desktop' },
  ];
  const RESOLUTION_OPTIONS = [
    { id: '360p', label: '360p Draft', sub: 'Fastest preview' },
    { id: '720p', label: '720p HD', sub: 'Recommended' },
    { id: '1080p', label: '1080p Full HD', sub: 'Highest detail' },
  ];
  const [durationMenuOpen, setDurationMenuOpen] = React.useState(false);
  const [durationMenuPos, setDurationMenuPos] = React.useState({ left: 12, bottom: 80 });
  const [ratioMenuPos, setRatioMenuPos] = React.useState({ left: 12, bottom: 80 });
  const [resMenuPos, setResMenuPos] = React.useState({ left: 12, bottom: 80 });
  const [mobileKeyboardOpen, setMobileKeyboardOpen] = React.useState(false);
  const durationBtnRef = React.useRef(null);
  const ratioBtnRef = React.useRef(null);
  const resBtnRef = React.useRef(null);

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
    if (!durationMenuOpen && !ratioMenuOpen && !resMenuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setDurationMenuOpen(false);
        setRatioMenuOpen(false);
        setResMenuOpen(false);
      }
    };
    const onResize = () => {
      setDurationMenuOpen(false);
      setRatioMenuOpen(false);
      setResMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [durationMenuOpen, ratioMenuOpen, resMenuOpen, setRatioMenuOpen, setResMenuOpen]);

  const computeDropupPos = (anchorEl, menuW = 160) => {
    if (!anchorEl || typeof window === 'undefined') return { left: 12, bottom: 80 };
    const rect = anchorEl.getBoundingClientRect();
    const vpWidth = window.visualViewport?.width || window.innerWidth;
    const vpHeight = window.visualViewport?.height || window.innerHeight;
    const left = Math.max(8, Math.min(rect.left, vpWidth - menuW - 8));
    const bottom = Math.max(12, vpHeight - rect.top + 8);
    return { left, bottom };
  };

  const toggleDurationMenu = () => {
    if (!durationMenuOpen && durationBtnRef.current) {
      dismissMobileKeyboard();
      setDurationMenuPos(computeDropupPos(durationBtnRef.current, 152));
      setActivePopover(null);
      setTemplateMenuOpen(false);
      setRatioMenuOpen(false);
      setResMenuOpen(false);
      setModeMenuOpen(false);
    }
    setDurationMenuOpen((prev) => !prev);
  };

  const toggleRatioMenu = () => {
    if (!ratioMenuOpen && ratioBtnRef.current) {
      dismissMobileKeyboard();
      setRatioMenuPos(computeDropupPos(ratioBtnRef.current, 176));
      setActivePopover(null);
      setTemplateMenuOpen(false);
      setDurationMenuOpen(false);
      setResMenuOpen(false);
      setModeMenuOpen(false);
    }
    setRatioMenuOpen((prev) => !prev);
  };

  const toggleResMenu = () => {
    if (!resMenuOpen && resBtnRef.current) {
      dismissMobileKeyboard();
      setResMenuPos(computeDropupPos(resBtnRef.current, 176));
      setActivePopover(null);
      setTemplateMenuOpen(false);
      setDurationMenuOpen(false);
      setRatioMenuOpen(false);
      setModeMenuOpen(false);
    }
    setResMenuOpen((prev) => !prev);
  };

  const activeStudioMode = agentMode ? 'agent' : autoMode ? 'auto' : 'manual';
  const STUDIO_MODE_OPTIONS = [
    { id: 'agent', label: 'Agent', desc: 'Autonomous AI Showrunner' },
    { id: 'auto', label: 'Auto', desc: 'One-click prompt to video' },
    { id: 'manual', label: 'Storyboard', desc: 'Plan board, match photos, then render' },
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
      <aside className="hidden lg:flex w-full shrink-0 flex-col border-b border-white/[.08] bg-[#0d0e12] lg:max-h-none lg:w-[232px] lg:border-b-0 lg:border-r xl:w-[260px] 2xl:w-[280px]">
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-white/[.08] px-3.5">
          <div>
            <div className="text-xs font-semibold tracking-tight text-white">Assets</div>
            <div className="mt-0.5 text-[10px] text-white/40">Story references &amp; clips</div>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="rounded-full border border-[#d2ff58]/25 bg-[#d2ff58]/[0.08] px-2 py-0.5 font-mono text-[10.5px] font-bold tabular-nums text-[#d2ff58]"
              title="Available Shorts Credits"
            >
              {shorts}⚡
            </span>
            <label
              aria-label="Upload asset"
              className={`grid size-8 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-white/65 transition hover:border-white/25 hover:text-white ${
                isUploadingReference ? 'cursor-wait opacity-50' : 'cursor-pointer'
              }`}
              title={isUploadingReference ? 'Saving reference' : 'Upload image or audio asset'}
            >
              <ImagePlus size={14} />
              <input
                type="file"
                accept="image/*,audio/*"
                multiple
                className="hidden"
                disabled={isUploadingReference}
                onChange={addReference}
              />
            </label>
          </div>
        </div>

        <div className="flex shrink-0 gap-1 overflow-x-auto no-scrollbar border-b border-white/[.06] px-3 py-2">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-medium transition cursor-pointer ${
                filter === item
                  ? 'bg-white/[.12] text-white'
                  : 'text-white/45 hover:bg-white/[0.04] hover:text-white/80'
              }`}
            >
              {item}
              {item === 'All assets' && (
                <span className="ml-1 font-mono tabular-nums text-white/40">{galleryAssets.length}</span>
              )}
            </button>
          ))}
        </div>

        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-3">
          {visibleAssets.length ? (
            <div className="grid grid-cols-2 gap-2">
              {visibleAssets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setSelected(asset)}
                  className="group overflow-hidden rounded-xl border border-white/[.08] bg-[#14161D] text-left transition hover:border-white/25 cursor-pointer"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-black">
                    {asset.kind === 'Videos' ? (
                      <video src={asset.url} className="h-full w-full object-cover" muted />
                    ) : asset.kind === 'Audio' ? (
                      <div className="flex h-full items-center justify-center">
                        <Icon3DSoundWave className="size-7" />
                      </div>
                    ) : (
                      <img src={asset.url} alt={asset.title} className="h-full w-full object-cover" />
                    )}
                    <span className="absolute left-1.5 top-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wide text-white/85 backdrop-blur-sm">
                      {userFacingAssetBadge(asset.badge)}
                    </span>
                  </div>
                  <div className="truncate px-2 py-1.5 text-[10px] font-medium text-white/75">
                    {asset.title}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid h-full min-h-[120px] place-items-center rounded-xl border border-dashed border-white/[.09] px-3 text-center text-[11px] leading-relaxed text-white/40">
              Your images, scenes, and audio appear here.
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-white/[.08] bg-[#0b0c10] px-3 py-3">
          <div className="mb-2 flex items-center justify-between px-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-[.14em] text-white/45">
              Video Templates
            </span>
          </div>
          <div className="space-y-1.5">
            {TEMPLATES.map((template) => {
              const active = selectedTemplate === template.id;
              return (
                <button
                  key={template.id ?? 'none'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => chooseTemplate(template.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition cursor-pointer ${
                    active
                      ? 'border-[#d2ff58]/50 bg-[#d2ff58]/[.09] text-white shadow-[inset_2px_0_0_#d2ff58]'
                      : 'border-white/[.07] bg-white/[.02] text-white/65 hover:border-white/20 hover:bg-white/[.04] hover:text-white'
                  }`}
                >
                  <span
                    className={`grid size-7 shrink-0 place-items-center rounded-lg ${
                      active ? 'bg-[#d2ff58]/15 text-[#d2ff58]' : 'bg-white/[.05] text-white/55'
                    }`}
                  >
                    {template.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-semibold leading-tight">{template.name}</span>
                    <span className="mt-0.5 block truncate text-[9.5px] text-white/40">{template.subtitle}</span>
                  </span>
                  {active && <Check size={13} className="shrink-0 text-[#d2ff58]" />}
                </button>
              );
            })}
          </div>
        </div>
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
            <StoryboardImportModal
              mode={manualImportMode}
              setMode={setManualImportMode}
              selectedTemplateName={getTemplateById(selectedTemplate).name}
              textValue={manualScriptText}
              setTextValue={setManualScriptText}
              fileName={manualScriptFileName}
              setFileName={setManualScriptFileName}
              storyboardImageUrl={storyboardImageUrl}
              storyboardImageName={storyboardImageName}
              onSelectStoryboardImage={handleStoryboardImageFile}
              onClearStoryboardImage={clearStoryboardImage}
              onFileUpload={handleManualScriptFile}
              onPaste={() => void handlePasteManualScript()}
              onAttachToComposer={() => {
                setManualScriptOpen(false);
                window.setTimeout(() => chatTextareaRef.current?.focus(), 60);
              }}
              onAnalyzeStoryboard={(chosenMode) => startManualScriptPlan(chosenMode)}
              onClose={() => setManualScriptOpen(false)}
              busy={busy}
              error={error}
              estimatedSec={estimateScriptDurationSec(manualScriptText)}
              mobileViewport={mobileScriptViewport}
              textareaRef={manualScriptTextareaRef}
            />
          ) : manualDraft && !busy && workspace.status !== 'error' && workspace.status !== 'interrupted' ? (
            <StoryboardStudioReview
              manualDraft={manualDraft}
              templates={TEMPLATES}
              uploadedReferences={manualUploadedReferences}
              generatedAssets={assets}
              isUploadingReference={isUploadingReference}
              onUploadTargetedReference={addReference}
              onRemoveAsset={removeUploadedAsset}
              onUpdateScript={updateManualDraftScript}
              onUpdateBeat={updateManualDraftBeat}
              onUpdateVisualNotes={updateManualVisualNotes}
              onApplyHook={applyManualHookSuggestion}
              hookSuggestions={manualHookSuggestions}
              onNewStory={startNewStory}
              startingNewStory={startingNewStory}
              onPrepareKeyframes={prepareManualReferences}
              onCreateCompleteVideo={generateManualVideo}
              busy={busy}
              scriptChanged={manualScriptChanged}
              needsReferenceRefresh={manualNeedsReferenceRefresh}
            />
          ) : <PipelineCStoryboard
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
        <div className="shrink-0 border-t border-white/[.08] bg-[#0b0c10]/95 px-2.5 sm:px-3.5 pt-2 pb-2">
          {/* Unified Compact Utility Row above Chat Bar (3 clean pills on mobile, balanced 2+1 on desktop; Ratio/Resolution live inside chat bar) */}
          {!manualDraft && (
            <div className="mx-auto mb-1.5 flex w-full max-w-[840px] items-center justify-between gap-2">
              {/* Left Group: Mobile Template Picker | Desktop Storyboard + Saved Stories */}
              <div className="flex min-w-0 items-center gap-1.5">
                {/* Mobile Template Picker (< lg) */}
                <div className="relative flex lg:hidden shrink-0 items-center" ref={templateMenuRef}>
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
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/[0.11] bg-[#131620] px-2.5 text-[11px] font-semibold text-white transition hover:border-[#d2ff58]/45 cursor-pointer"
                  >
                    <span className="text-[#d2ff58] shrink-0">
                      {getTemplateById(selectedTemplate).icon}
                    </span>
                    <span className="max-w-[112px] sm:max-w-[160px] truncate">
                      {getTemplateById(selectedTemplate).name}
                    </span>
                    <ChevronDown
                      size={12}
                      className={`text-white/50 transition-transform ${templateMenuOpen ? 'rotate-0' : 'rotate-180'}`}
                    />
                  </button>

                  {templateMenuOpen && (
                    <div
                      role="listbox"
                      aria-label="Choose video template"
                      className="absolute bottom-full left-0 mb-2 z-[90] w-64 rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-2xl ring-1 ring-white/[0.04]"
                    >
                      <div className="px-2.5 pt-1 pb-1.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-white/45">
                        Video Template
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

                {/* Import Storyboard (both mobile & desktop, compact label on mobile) */}
                <button
                  type="button"
                  disabled={busy}
                  title="Import Storyboard (ChatGPT, Claude, or Image) or Verbatim Script"
                  onClick={() => { setError(''); setManualImportMode('storyboard'); setManualScriptOpen(true); }}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-[#D5FF40]/30 bg-[#D5FF40]/[0.09] px-2.5 text-[11px] font-semibold text-[#D5FF40] transition hover:border-[#D5FF40]/60 hover:bg-[#D5FF40]/[0.16] cursor-pointer disabled:opacity-40"
                >
                  <LayoutGrid size={12} className="shrink-0" />
                  <span className="hidden sm:inline">Import Storyboard</span>
                  <span className="sm:hidden">Board</span>
                </button>

                {/* Desktop Saved Stories (mobile already has History drawer in Preview tab) */}
                <div className="relative hidden lg:block" ref={savedStoriesMenuRef}>
                  <button
                    type="button"
                    disabled={busy || Boolean(openingStoryId)}
                    title="Choose a saved story to reopen"
                    aria-haspopup="dialog"
                    aria-expanded={savedStoriesMenuOpen}
                    aria-controls="saved-stories-menu"
                    onClick={() => {
                      const shouldOpen = !savedStoriesMenuOpen;
                      setSavedStoriesMenuOpen(shouldOpen);
                      if (shouldOpen && !savedStoriesLoading) void openSavedStories();
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-2.5 text-[11px] font-medium text-white/75 transition hover:border-sky-300/35 hover:bg-sky-300/[0.07] hover:text-white cursor-pointer disabled:opacity-40"
                  >
                    {savedStoriesLoading ? <Loader2 size={12} className="animate-spin text-sky-300" /> : <FolderOpen size={12} className="text-sky-300" />}
                    <span>Saved Stories</span>
                    {savedStories.length > 0 && (
                      <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[9.5px] tabular-nums text-white/70">
                        {savedStories.length}
                      </span>
                    )}
                    <ChevronDown size={11} className={`text-white/45 transition-transform ${savedStoriesMenuOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {savedStoriesMenuOpen && (
                    <section
                      id="saved-stories-menu"
                      role="dialog"
                      aria-label="Saved stories"
                      className="absolute bottom-full left-0 z-[100] mb-2 flex max-h-[min(60vh,26rem)] w-[22rem] max-w-[calc(100vw_-_1.5rem)] flex-col overflow-hidden rounded-2xl border border-white/[.12] bg-[#111317]/[.98] shadow-[0_20px_70px_rgba(0,0,0,.65)] backdrop-blur-xl"
                    >
                      <header className="flex shrink-0 items-center justify-between border-b border-white/[.08] px-3.5 py-3">
                        <div>
                          <div className="text-xs font-semibold text-white/95">
                            Saved Stories <span className="ml-1 font-mono text-[10.5px] text-white/45">{savedStories.length}</span>
                          </div>
                          <p className="mt-0.5 text-[10px] text-white/45">Reopen or remove a saved project.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSavedStoriesMenuOpen(false)}
                          aria-label="Close saved stories"
                          className="rounded-lg px-2 py-1 text-[10.5px] font-medium text-white/55 transition hover:bg-white/[.08] hover:text-white cursor-pointer"
                        >
                          Close
                        </button>
                      </header>
                      {savedStoriesError && (
                        <p role="alert" className="mx-3 mt-3 rounded-lg border border-rose-300/15 bg-rose-300/[.05] px-2.5 py-2 text-[10.5px] text-rose-100/85">
                          {savedStoriesError}
                        </p>
                      )}
                      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
                        {savedStoriesLoading && savedStories.length === 0 ? (
                          <div className="flex items-center gap-2 px-3 py-5 text-xs text-white/50">
                            <Loader2 size={13} className="animate-spin text-sky-300" />
                            <span>Loading saved stories</span>
                          </div>
                        ) : savedStories.length === 0 ? (
                          <div className="px-3 py-5 text-[11px] leading-relaxed text-white/45">
                            No saved stories yet. Finished stories appear here automatically.
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {savedStories.map((story) => {
                              const isCurrentStory = story.storyId === workspace.activeStoryId;
                              const isOpening = openingStoryId === story.storyId;
                              return (
                                <div
                                  key={story.storyId}
                                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 transition ${
                                    isCurrentStory
                                      ? 'border-[#d2ff58]/30 bg-[#d2ff58]/[.07]'
                                      : 'border-white/[.06] bg-white/[.025] hover:border-sky-300/25 hover:bg-sky-300/[.05]'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    disabled={busy || Boolean(openingStoryId) || Boolean(deletingStoryId)}
                                    onClick={() => void openSavedStory(story.storyId)}
                                    className="block min-w-0 flex-1 px-0.5 py-0.5 text-left disabled:cursor-wait disabled:opacity-55 cursor-pointer"
                                  >
                                    <span className="flex items-start justify-between gap-2">
                                      <span className="min-w-0 truncate text-[11px] font-semibold text-white/90">
                                        {story.topic || 'Untitled Story'}
                                      </span>
                                      {isOpening ? (
                                        <Loader2 size={12} className="shrink-0 animate-spin text-sky-300" />
                                      ) : isCurrentStory ? (
                                        <span className="shrink-0 rounded-full bg-[#d2ff58]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#d2ff58]">
                                          Open
                                        </span>
                                      ) : null}
                                    </span>
                                    <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9.5px] text-white/45">
                                      <span>{story.templateName || 'Zack D 3D'}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>{Number(story.totalDuration) > 0 ? `${story.totalDuration}s` : 'Auto'}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>{savedStoryStatusLabel(story.status)}</span>
                                    </span>
                                    <span className="mt-0.5 block text-[9px] text-white/30">
                                      Saved {formatSavedStoryDate(story.updatedAt)}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={Boolean(deletingStoryId)}
                                    onClick={() => void deleteStory(story.storyId)}
                                    title="Delete saved story"
                                    aria-label={`Delete ${story.topic || 'saved story'}`}
                                    className="grid size-7 shrink-0 place-items-center rounded-lg text-white/40 transition hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer disabled:opacity-40"
                                  >
                                    {deletingStoryId === story.storyId ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </section>
                  )}
                </div>
              </div>

              {/* Right Group: Director Mode Selector (unified mobile + desktop) */}
              <div className="relative shrink-0" data-dropup-menu="mode">
                <button
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={modeMenuOpen}
                  aria-label="Director mode"
                  onClick={() => {
                    dismissMobileKeyboard();
                    setTemplateMenuOpen(false);
                    setRatioMenuOpen(false);
                    setResMenuOpen(false);
                    setDurationMenuOpen(false);
                    setActivePopover(null);
                    setModeMenuOpen((prev) => !prev);
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-bold transition cursor-pointer disabled:opacity-40 ${
                    activeStudioMode === 'manual'
                      ? 'border-amber-400/50 bg-[#261D0D] text-amber-300'
                      : 'border-[#d2ff58]/45 bg-[#19210D] text-[#d2ff58]'
                  }`}
                >
                  {activeStudioMode === 'agent' && <Bot size={12} className="shrink-0" />}
                  {activeStudioMode === 'manual' && <LayoutGrid size={12} className="shrink-0" />}
                  <span>{activeStudioMode === 'agent' ? 'Agent' : activeStudioMode === 'auto' ? 'Auto' : 'Storyboard'}</span>
                  <ChevronUp size={11} className={`opacity-70 transition-transform ${modeMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {modeMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Choose director mode"
                    className="absolute bottom-full right-0 mb-2 z-[95] w-60 rounded-2xl border border-white/[0.16] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.92)] backdrop-blur-2xl ring-1 ring-white/[0.06]"
                  >
                    <div className="px-2.5 pt-1 pb-1.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-white/45">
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
                              <span className="flex items-center gap-1.5 text-[11px] font-bold leading-tight">
                                {opt.id === 'agent' && <Bot size={12} className="shrink-0" />}
                                <span>{opt.label}</span>
                              </span>
                              <span className={`block text-[10px] leading-snug mt-0.5 ${active ? 'text-[#0A0B0E]/75' : 'text-white/45'}`}>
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
          )}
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
                          {manualScriptFileName || `${manualImportMode === 'script' ? 'Script' : 'Board'} ~${estimateScriptDurationSec(manualScriptText)}s`}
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
            inputPlaceholder={workspace.manualDraft ? 'Ask AI to revise the storyboard, shots, dialogue, or visual vibe...' : manualScriptText.trim() ? `${manualImportMode === 'script' ? 'Script' : 'Storyboard'} attached, describe any extra lighting, lens, or mood notes...` : activeStudioMode === 'manual' ? 'Storyboard Mode: Upload product or character image, or describe your idea to generate a storyboard first...' : selectedTemplate === null ? 'No template selected, describe your story, visual style, and optional timestamps (e.g. 0-3s wide shot)...' : agentMode ? 'Agent Mode ON: Upload a product image, paste a brand URL, or describe your ad or story...' : selectedTemplate === 'productAd' ? 'Upload a product photo or describe your product ad...' : selectedTemplate === 'microDrama' ? 'Describe your micro drama story...' : 'Describe your Zack D 3D explainer...'}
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
                <span aria-hidden="true" className="mx-0.5 h-4 w-px shrink-0 bg-white/[0.1]" />

                {/* Voice Synthesis Mode Toggle (TTS vs Native) inside Chat Bar */}
                <button
                  type="button"
                  disabled={busy}
                  title={
                    voiceMode === 'tts'
                      ? 'Voice Mode: Single-synthesis TTS for consistent voice & timing. Click for Native speech.'
                      : 'Voice Mode: Native expressive per-clip speech. Click for Single-synthesis TTS.'
                  }
                  onClick={() => setVoiceMode(voiceMode === 'tts' ? 'native' : 'tts')}
                  className={`flex h-7 shrink-0 items-center gap-1 rounded-full border px-2 sm:px-2.5 font-mono text-[10px] font-bold leading-none transition active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    voiceMode === 'tts'
                      ? 'border-emerald-400/45 bg-[#10261D] text-emerald-200 hover:border-emerald-400/70'
                      : 'border-[#2C3347] bg-[#161B26] text-white/80 hover:border-white/30 hover:text-white'
                  }`}
                >
                  <Volume2 size={11} className={voiceMode === 'tts' ? 'text-emerald-300' : 'text-white/55'} />
                  <span>{voiceMode === 'tts' ? 'TTS' : 'Native'}</span>
                </button>

                {/* Output Duration Pill (Portal Drop-up) inside Chat Bar */}
                <button
                  ref={durationBtnRef}
                  type="button"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={durationMenuOpen}
                  aria-label="Output video length"
                  title="Output video length"
                  onClick={toggleDurationMenu}
                  className={`flex h-7 shrink-0 items-center gap-1 rounded-full border px-2 sm:px-2.5 font-mono text-[10px] font-bold tabular-nums leading-none transition active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-40 ${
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

                {/* Aspect Ratio Pill (Portal Drop-up) inside Chat Bar — Desktop & Mobile */}
                <button
                  ref={ratioBtnRef}
                  type="button"
                  data-dropup-menu="ratio"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={ratioMenuOpen}
                  aria-label="Video aspect ratio"
                  title="Video aspect ratio"
                  onClick={toggleRatioMenu}
                  className={`flex h-7 shrink-0 items-center gap-1 rounded-full border px-2 sm:px-2.5 font-mono text-[10px] font-bold tabular-nums leading-none transition active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    ratioMenuOpen
                      ? 'border-sky-400 bg-[#0F2436] text-sky-200'
                      : 'border-sky-400/30 bg-[#141A26] text-sky-200 hover:border-sky-400/60'
                  }`}
                >
                  {videoAspectRatio === '16:9' ? (
                    <RectangleHorizontal size={12} className="shrink-0 text-sky-300" />
                  ) : (
                    <RectangleVertical size={12} className="shrink-0 text-sky-300" />
                  )}
                  <span>{videoAspectRatio}</span>
                  <ChevronUp
                    size={10}
                    className={`opacity-65 transition-transform duration-150 ${ratioMenuOpen ? 'rotate-180 text-sky-300' : ''}`}
                  />
                </button>

                {/* Resolution Pill (Portal Drop-up) inside Chat Bar — Desktop & Mobile */}
                <button
                  ref={resBtnRef}
                  type="button"
                  data-dropup-menu="res"
                  disabled={busy}
                  aria-haspopup="listbox"
                  aria-expanded={resMenuOpen}
                  aria-label="Video output resolution"
                  title="Video output resolution"
                  onClick={toggleResMenu}
                  className={`flex h-7 shrink-0 items-center gap-1 rounded-full border px-2 sm:px-2.5 font-mono text-[10px] font-bold tabular-nums leading-none transition active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    resMenuOpen
                      ? 'border-violet-400 bg-[#221738] text-violet-200'
                      : 'border-violet-400/30 bg-[#191628] text-violet-200 hover:border-violet-400/60'
                  }`}
                >
                  <Monitor size={11} className="shrink-0 text-violet-300" />
                  <span>{videoResolution}</span>
                  <ChevronUp
                    size={10}
                    className={`opacity-65 transition-transform duration-150 ${resMenuOpen ? 'rotate-180 text-violet-300' : ''}`}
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
                          width: '152px',
                        }}
                        className="z-[9999] rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-2xl ring-1 ring-white/[0.04]"
                      >
                        <div className="px-2.5 pt-0.5 pb-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-white/45">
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

                {ratioMenuOpen &&
                  createPortal(
                    <>
                      <div
                        className="fixed inset-0 z-[9998]"
                        onClick={() => setRatioMenuOpen(false)}
                      />
                      <div
                        data-dropup-menu="ratio"
                        role="listbox"
                        aria-label="Select video aspect ratio"
                        style={{
                          position: 'fixed',
                          left: `${ratioMenuPos.left}px`,
                          bottom: `${ratioMenuPos.bottom}px`,
                          width: '176px',
                        }}
                        className="z-[9999] rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-2xl ring-1 ring-white/[0.04]"
                      >
                        <div className="px-2.5 pt-0.5 pb-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-white/45">
                          Aspect Ratio
                        </div>
                        <div className="space-y-0.5">
                          {RATIO_OPTIONS.map((ratio) => {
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
                                className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer touch-manipulation ${
                                  active
                                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                                    : 'text-white/85 hover:bg-white/[0.06] hover:text-white'
                                }`}
                              >
                                <span className="min-w-0">
                                  <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold leading-tight">
                                    {ratio.id === '16:9' ? <RectangleHorizontal size={12} /> : <RectangleVertical size={12} />}
                                    <span>{ratio.label}</span>
                                  </span>
                                  <span className={`block text-[9.5px] mt-0.5 ${active ? 'text-[#0A0B0E]/75' : 'text-white/45'}`}>
                                    {ratio.sub}
                                  </span>
                                </span>
                                {active && <Check size={12} className="shrink-0 text-[#0A0B0E]" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>,
                    document.body
                  )}

                {resMenuOpen &&
                  createPortal(
                    <>
                      <div
                        className="fixed inset-0 z-[9998]"
                        onClick={() => setResMenuOpen(false)}
                      />
                      <div
                        data-dropup-menu="res"
                        role="listbox"
                        aria-label="Select video output resolution"
                        style={{
                          position: 'fixed',
                          left: `${resMenuPos.left}px`,
                          bottom: `${resMenuPos.bottom}px`,
                          width: '176px',
                        }}
                        className="z-[9999] rounded-2xl border border-white/[0.14] bg-[#10121A]/[.98] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-2xl ring-1 ring-white/[0.04]"
                      >
                        <div className="px-2.5 pt-0.5 pb-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-white/45">
                          Resolution
                        </div>
                        <div className="space-y-0.5">
                          {RESOLUTION_OPTIONS.map((res) => {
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
                                className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer touch-manipulation ${
                                  active
                                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                                    : 'text-white/85 hover:bg-white/[0.06] hover:text-white'
                                }`}
                              >
                                <span className="min-w-0">
                                  <span className="block font-mono text-[11px] font-bold leading-tight">{res.label}</span>
                                  <span className={`block text-[9.5px] mt-0.5 ${active ? 'text-[#0A0B0E]/75' : 'text-white/45'}`}>
                                    {res.sub}
                                  </span>
                                </span>
                                {active && <Check size={12} className="shrink-0 text-[#0A0B0E]" />}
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
                const isScriptMode = manualImportMode === 'script';
                const scriptDuration = estimateScriptDurationSec(attachedScript);
                const selectedSec = parseInt(duration, 10) || scriptDuration;
                const resolvedDuration = Math.max(scriptDuration, Math.min(60, selectedSec));
                setDuration(`${resolvedDuration} sec`);
                const attachedBoardImg = !isScriptMode ? storyboardImageFile : null;
                if (attachedBoardImg) clearStoryboardImage();
                runProduction(topic, {
                  topic,
                  plannerInput: attachedScript,
                  inputType: isScriptMode ? 'verbatim_script' : 'storyboard_import',
                  contentSource: isScriptMode ? 'script' : 'storyboard',
                  styleSource: attachedBoardImg ? 'reference_images' : rawText ? 'text' : undefined,
                  styleText: rawText,
                  storyboardImageFile: attachedBoardImg || undefined,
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
                  agentMode: isScriptMode ? agentMode : false,
                  planOnly: !isScriptMode || activeStudioMode === 'manual' ? true : undefined,
                  userOverrides: {
                    sourceTopic: topic,
                    directionPrompt: rawText,
                    style: rawText,
                    userApprovedScript: isScriptMode,
                    source: isScriptMode ? 'script_plus_prompt' : 'imported_storyboard',
                  },
                });
                return;
              }
              runProduction(topic, {
                topic,
                templateId: selectedTemplate,
                ...(selectedTemplate === null ? { styleSource: rawText ? 'text' : 'none', styleText: rawText } : {}),
                userOverrides: {
                  ...(selectedTemplate === null ? { directionPrompt: rawText } : {}),
                  ...(activeStudioMode === 'manual' ? { storyboardMode: true } : {}),
                },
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
      <aside className="hidden lg:flex relative h-full w-[320px] shrink-0 flex-col overflow-hidden border-l border-white/[.08] bg-[#0d0e12] xl:w-[372px] 2xl:w-[412px]">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-sky-400/[.07] blur-[80px]" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#d2ff58]/[.06] blur-[80px]" />
        <div className="relative flex h-[54px] shrink-0 items-center justify-between gap-2 border-b border-white/[.08] px-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-sky-400/25 bg-gradient-to-br from-sky-500/15 to-violet-500/10">
              <Icon3DPlay className="size-3.5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold tracking-tight text-white">Final Preview</div>
              <div className="mt-0.5 truncate text-[10px] text-white/45">
                {workspace.topic || 'Finished video appears here'}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {activePreviewItem?.url && (
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => void handleMobileDownload(activePreviewItem)}
                title={activePreviewItem.kind === 'Images' ? 'Download Image' : 'Download Video MP4'}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#d5ff40]/40 bg-[#d5ff40]/15 px-2.5 text-[10.5px] font-bold text-[#d5ff40] transition hover:bg-[#d5ff40] hover:text-[#0a0b0e] cursor-pointer disabled:opacity-60"
              >
                {isDownloading ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                <span>{isDownloading ? (!hideCaptions && aiStudioCaptionWords.length > 0 && activePreviewItem.kind === 'Videos' ? 'Burning CC' : 'Saving') : 'Export'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCCStudio((prev) => !prev)}
              title="CC Subtitles Studio"
              className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10.5px] font-bold transition cursor-pointer ${
                showCCStudio
                  ? 'border-[#d5ff40] bg-[#d5ff40] text-[#0a0b0e] shadow-[0_0_12px_rgba(213,255,64,.35)]'
                  : 'border-amber-400/35 bg-amber-400/10 text-amber-200 hover:border-amber-400/60 hover:bg-amber-400/20'
              }`}
            >
              <MessageSquare size={11} />
              <span>CC</span>
            </button>
            <span className="hidden xl:inline-flex h-7 items-center rounded-lg border border-white/[0.1] bg-white/[0.04] px-2 font-mono text-[10px] font-semibold tabular-nums text-sky-200/80">
              {videoAspectRatio} · {videoResolution}
            </span>
          </div>
        </div>
        <div className="custom-scrollbar relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-3">
          {(() => { const item = selected || assets.find((asset) => asset.kind === 'Videos' && String(asset.badge || '').startsWith('FINAL CUT')) || assets.find((asset) => asset.kind === 'Videos') || assets.find((asset) => asset.kind === 'Images'); return <>
            <div className={`relative mx-auto w-full ${videoAspectRatio === '16:9' ? 'max-w-full' : 'max-w-[330px]'} rounded-[24px] bg-gradient-to-br from-[#d2ff58]/45 via-sky-300/20 to-violet-400/30 p-px shadow-[0_0_36px_rgba(210,255,88,.08),0_20px_60px_rgba(0,0,0,.48)]`}>
              <div className={`relative ${videoAspectRatio === '16:9' ? 'aspect-[16/9]' : 'aspect-[9/16] max-h-[calc(100dvh-165px)]'} w-full overflow-hidden rounded-[23px] bg-black`}>
                {item?.kind === 'Videos' ? <video ref={previewVideoRef} key={item.id} src={item.url} playsInline muted={previewMuted} onClick={() => { const video = previewVideoRef.current; if (!video) return; if (video.paused) video.play().catch(() => {}); else video.pause(); }} className="h-full w-full cursor-pointer object-contain" onPlay={() => setIsPreviewPlaying(true)} onPause={() => setIsPreviewPlaying(false)} onTimeUpdate={(event) => setPreviewTime(event.currentTarget.currentTime)} onLoadedMetadata={(event) => { setPreviewDuration(event.currentTarget.duration || Number(item.duration) || 0); setPreviewTime(0); }} onEnded={() => setIsPreviewPlaying(false)} /> : item?.kind === 'Images' ? <img src={item.url} alt={item.title || 'Selected visual'} className="h-full w-full object-contain" /> : <div className="flex h-full flex-col items-center justify-center px-5 text-center"><span className="grid size-12 place-items-center rounded-2xl border border-sky-400/25 bg-sky-500/10"><Icon3DClapper className="size-6"/></span><span className="mt-3 text-xs font-semibold text-white/75">Final video preview</span><span className="mt-1 text-[10.5px] text-white/40">Enter a prompt to start generating</span><span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] tabular-nums text-white/55">{videoAspectRatio} · {videoResolution}</span></div>}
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
                  <div className="absolute inset-x-2.5 bottom-2.5 z-10 rounded-2xl border border-white/[.14] bg-[#0b0d12]/85 px-3 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,.6)] backdrop-blur-md">
                    <div className="flex items-center gap-2 font-mono text-[10px] text-white/70"><span className="tabular-nums">{formatClock(previewTime)}</span><input aria-label="Seek video" type="range" min="0" max={previewDuration || 0} step="0.05" value={Math.min(previewTime, previewDuration || 0)} onChange={(event) => { const value = Number(event.target.value); setPreviewTime(value); if (previewVideoRef.current) previewVideoRef.current.currentTime = value; }} className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full accent-[#d2ff58]" style={{background:`linear-gradient(to right,#d2ff58 ${previewDuration ? (previewTime / previewDuration) * 100 : 0}%,rgba(255,255,255,.2) 0)`}}/><span className="tabular-nums">{formatClock(previewDuration)}</span></div>
                    <div className="mt-1.5 flex items-center justify-between"><div className="flex items-center gap-1"><button type="button" title="Back 5 seconds" aria-label="Back 5 seconds" onClick={() => { const video = previewVideoRef.current; if (video) video.currentTime = Math.max(0, video.currentTime - 5); }} className="grid size-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white cursor-pointer"><RotateCcw size={13}/></button><button type="button" title="Play or pause" aria-label="Play or pause" onClick={() => { const video = previewVideoRef.current; if (!video) return; if (video.paused) video.play().catch(() => {}); else video.pause(); }} className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-[#d2ff58] to-[#10b981] text-[#090d05] shadow-[0_0_16px_rgba(210,255,88,.35)] transition hover:brightness-110 cursor-pointer">{isPreviewPlaying ? <Pause size={14} fill="currentColor"/> : <Icon3DPlay className="size-3.5"/>}</button><button type="button" title="Forward 5 seconds" aria-label="Forward 5 seconds" onClick={() => { const video = previewVideoRef.current; if (video) video.currentTime = Math.min(previewDuration || video.duration, video.currentTime + 5); }} className="grid size-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white cursor-pointer"><RotateCw size={13}/></button></div><span className="min-w-0 flex-1 truncate px-2 text-center text-[10px] font-medium text-white/70">{item.title}</span><div className="flex items-center gap-1"><button type="button" title="CC Subtitles Studio" onClick={() => setShowCCStudio((prev) => !prev)} className={`flex h-7 items-center gap-1 rounded-xl border px-2 text-[10px] font-extrabold transition cursor-pointer ${showCCStudio ? 'border-[#d5ff40] bg-[#d5ff40] text-[#090d05]' : 'border-white/15 bg-white/[.08] text-[#d5ff40] hover:bg-white/[.15]'}`}><span>CC</span></button><button type="button" title="Download video" aria-label="Download video" onClick={() => void handleMobileDownload(item)} className="grid size-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-[#d5ff40] cursor-pointer"><Download size={13}/></button><button type="button" title={previewMuted ? 'Unmute' : 'Mute'} aria-label={previewMuted ? 'Unmute' : 'Mute'} onClick={() => setPreviewMuted((muted) => !muted)} className="grid size-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white cursor-pointer">{previewMuted ? <Icon3DMute className="size-3.5"/> : <Icon3DSoundWave className="size-3.5"/>}</button><button type="button" title="Fullscreen" aria-label="Fullscreen" onClick={() => { const video = previewVideoRef.current; if (video?.requestFullscreen) video.requestFullscreen().catch(() => {}); }} className="grid size-7 place-items-center rounded-xl text-white/70 transition hover:bg-white/[.12] hover:text-white cursor-pointer"><Maximize2 size={13}/></button></div></div>
                  </div>
                </>}
              </div>
            </div>
            {workspace.stageMessage && <p className="mx-auto mt-3 max-w-[330px] text-center text-[10.5px] leading-relaxed text-white/45">{workspace.stageMessage}</p>}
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
