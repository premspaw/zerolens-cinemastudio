import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Film, Menu, MonitorPlay, PanelLeftClose, PanelLeftOpen, PanelRight } from 'lucide-react';
import { getApiUrl } from '../../config/apiConfig';
import { TalkingHeadSubtitleDrawer } from '../ZeroEdits/stages/talkinghead/components/TalkingHeadSubtitleDrawer';
import { StoryboardImportModal } from './StoryboardStudioPanel';
import ChatList from './components/ChatList';
import ChatThread from './components/ChatThread';
import Composer from './components/Composer';
import SettingsSheet from './components/SettingsSheet';
import ProjectPanel from './components/ProjectPanel';
import PreviewPanel from './components/PreviewPanel';
import BottomSheet from './components/BottomSheet';
import {
  beatDurationsFor,
  estimateProjectShortsCost,
  estimateScriptDurationSec,
  getTemplateById,
  TEMPLATES,
  videoEngineDisplayName,
  videoResolutionDisplayLabel,
} from './stylesHelpers';
import { useStylesPageState } from './hooks/useStylesPageState';
import {
  buildInitialUnderstoodSummary,
  parseBeatEditIntent,
} from './hooks/useStudioProject';

export default function StylesPage({ layoutMode = 'styles' } = {}) {
  const {
    shorts,
    workspace,
    selectedTemplate,
    selected,
    setSelected,
    videoEngine,
    changeVideoEngine,
    duration,
    setDuration,
    videoResolution,
    setVideoResolution,
    videoAspectRatio,
    setVideoAspectRatio,
    prompt,
    setPrompt,
    z3dInput,
    setZ3dInput,
    manualScriptOpen,
    setManualScriptOpen,
    manualImportMode,
    setManualImportMode,
    manualScriptText,
    setManualScriptText,
    manualScriptFileName,
    setManualScriptFileName,
    storyboardImageFile,
    storyboardImageName,
    storyboardImageUrl,
    handleStoryboardImageFile,
    clearStoryboardImage,
    removeUploadedAsset,
    z3dVoiceoverFile,
    z3dVoiceoverName,
    z3dVoiceoverDuration,
    z3dVoiceoverPlaying,
    setZ3dVoiceoverPlaying,
    productPhotoFile,
    productPhotoName,
    productPhotoUrl,
    soundEffectsEnabled,
    setSoundEffectsEnabled,
    recreatingBeatId,
    pendingRecreateBeat,
    setPendingRecreateBeat,
    recreateInstructions,
    setRecreateInstructions,
    error,
    setError,
    z3dVoice,
    setZ3dVoice,
    z3dVoiceEnabled,
    setZ3dVoiceEnabled,
    voiceMode,
    setVoiceMode,
    isPreviewPlaying,
    setIsPreviewPlaying,
    previewTime,
    setPreviewTime,
    previewDuration,
    setPreviewDuration,
    previewMuted,
    setPreviewMuted,
    showCCStudio,
    setShowCCStudio,
    savedStories,
    savedStoriesLoading,
    savedStoriesError,
    chatTextareaRef,
    manualScriptTextareaRef,
    startingNewStory,
    mobileScriptViewport,
    openingStoryId,
    deletingStoryId,
    r2SyncStatus,
    recreatingCharacterId,
    recreatingLocationId,
    isUploadingReference,
    busyRef,
    previewVideoRef,
    audioPreviewAudioRef,
    embedded,
    assets,
    beats,
    continuityLocked,
    busy,
    activePreviewItem,
    aiStudioCaptionWords,
    ccStudioAdapter,
    captionStyleId,
    captionSizeScale,
    captionYPercent,
    hideCaptions,
    handlePasteManualScript,
    updateWorkspace,
    chooseTemplate,
    sceneEditFor,
    updateSceneEdit,
    applyStoryboardCuts,
    stopProduction,
    deleteStory,
    startNewStory,
    openSavedStory,
    openSavedStories,
    addReference,
    handleZ3DVoiceoverFile,
    clearProductPhoto,
    handleProductPhotoFile,
    clearZ3DVoiceover,
    toggleVoiceoverPreview,
    runProduction,
    handleManualScriptFile,
    startManualScriptPlan,
    resumeProduction,
    openRecreateDialog,
    confirmRecreateBeat,
    recreateBeat,
    recreateCharacter,
    recreateLocation,
    changeAutoMode,
    changeAgentMode,
    updateManualDraftScript,
    updateManualDraftBeat,
    reviseManualDraft,
    prepareManualReferences,
    generateManualVideo,
    manualDraft,
    handleMobileDownload,
    isDownloading,
    studioProject,
    activeStudioMode,
    branchStoryForSettingsChange,
  } = useStylesPageState({ layoutMode });

  const {
    project,
    activeStage,
    openPanelAtStage,
    panelOpen,
    setPanelOpen,
    mobileSheetSnap,
    setMobileSheetSnap,
    chatsDrawerOpen,
    setChatsDrawerOpen,
    settingsSheetOpen,
    setSettingsSheetOpen,
    skipConfirmUnder30,
    setSkipConfirmUnder30,
    appendChatMessage,
    upsertAssistantCard,
    updateCardById,
    undoBeatEdit,
    selectVideoVersion,
    enqueueEdit,
    cancelQueuedEdit,
  } = studioProject;

  const isMagiSelected = videoEngine === 'magi-2';
  const composerText = embedded ? z3dInput : prompt;
  const setComposerText = embedded ? setZ3dInput : setPrompt;
  const pendingLaunchesRef = useRef(new Map());
  const voiceFileInputBridgeRef = useRef(null);
  const settingsBtnRef = useRef(null);
  const [mobileKeyboardOpen, setMobileKeyboardOpen] = React.useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = React.useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktopViewport(mq.matches);
    sync();
    if (mq.addEventListener) {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);
  const [desktopChatsOpen, setDesktopChatsOpen] = React.useState(() => {
    try {
      return localStorage.getItem('zerolens.pipeline-c.desktop-chats-open.v1') !== 'false';
    } catch {
      return true;
    }
  });
  const [previewOpen, setPreviewOpen] = React.useState(() => {
    try {
      return localStorage.getItem('zerolens.pipeline-c.desktop-preview-open.v1') !== 'false';
    } catch {
      return true;
    }
  });

  const toggleDesktopChats = useCallback((nextVal) => {
    setDesktopChatsOpen((prev) => {
      const resolved = typeof nextVal === 'boolean' ? nextVal : !prev;
      try {
        localStorage.setItem('zerolens.pipeline-c.desktop-chats-open.v1', String(resolved));
      } catch {
        // ignore storage quota errors
      }
      return resolved;
    });
  }, []);

  const toggleDesktopPreview = useCallback((nextVal) => {
    setPreviewOpen((prev) => {
      const resolved = typeof nextVal === 'boolean' ? nextVal : !prev;
      try {
        localStorage.setItem('zerolens.pipeline-c.desktop-preview-open.v1', String(resolved));
      } catch {
        // ignore storage quota errors
      }
      return resolved;
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const syncKeyboardState = () => {
      if (window.innerWidth >= 1024) {
        setMobileKeyboardOpen(false);
        return;
      }
      setMobileKeyboardOpen(
        document.documentElement.getAttribute('data-mobile-keyboard') === 'open'
      );
    };
    syncKeyboardState();
    const observer = new MutationObserver(syncKeyboardState);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mobile-keyboard'],
    });
    window.addEventListener('resize', syncKeyboardState, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', syncKeyboardState);
    };
  }, []);

  const selectStudioMode = useCallback(
    (modeId) => {
      if (modeId === 'agent') changeAgentMode(true);
      else if (modeId === 'auto') changeAutoMode(true);
      else changeAutoMode(false);
      updateWorkspace({ studioMode: modeId, agentMode: modeId === 'agent' });
    },
    [changeAgentMode, changeAutoMode, updateWorkspace]
  );

  // Uploaded reference images attached to the current story
  const uploadedRefImages = useMemo(
    () =>
      (assets || []).filter(
        (a) =>
          a.badge === 'UPLOADED' &&
          a.kind === 'Images' &&
          (!workspace.activeStoryId || !a.storyId || a.storyId === workspace.activeStoryId)
      ),
    [assets, workspace.activeStoryId]
  );

  // Header settings summary chip: "Auto · MAYA · 9:16 · Product Ad"
  const settingsSummaryLabel = useMemo(() => {
    const modeName =
      activeStudioMode === 'agent'
        ? 'Agent'
        : activeStudioMode === 'manual'
          ? 'Manual'
          : 'Auto';
    const engName = videoEngineDisplayName(videoEngine);
    const tplName = selectedTemplate === null ? 'No Template' : (getTemplateById(selectedTemplate)?.name || 'No Template');
    return `${modeName} · ${engName} · ${videoAspectRatio} · ${tplName}`;
  }, [activeStudioMode, videoEngine, videoAspectRatio, selectedTemplate]);

  const estimatedComposerShorts = useMemo(
    () =>
      estimateProjectShortsCost({
        durationSec:
          z3dVoiceoverDuration > 0
            ? Math.round(z3dVoiceoverDuration)
            : manualScriptText.trim()
              ? estimateScriptDurationSec(manualScriptText)
              : parseInt(duration, 10) || 10,
        mode: activeStudioMode,
        engine: videoEngine,
        resolution: videoResolution,
        templateId: selectedTemplate,
      }),
    [
      z3dVoiceoverDuration,
      manualScriptText,
      duration,
      activeStudioMode,
      videoEngine,
      videoResolution,
      selectedTemplate,
    ]
  );

  const isBeatEditTyped = useMemo(
    () => Boolean(parseBeatEditIntent(composerText, (project?.beats || []).length)),
    [composerText, project?.beats]
  );

  // Execute a staged launch payload from an "Understood as" card
  const executeUnderstoodLaunch = useCallback(
    (card) => {
      updateCardById(card.id, { launched: true, paused: false });
      const staged = pendingLaunchesRef.current.get(card.id) || card.launchMeta || {};
      pendingLaunchesRef.current.delete(card.id);

      const summary = card.summary || {};
      const rawText = staged.rawText ?? '';
      const attachedScript = staged.attachedScript ?? '';
      const hasUploadedVoice = Boolean(staged.voiceoverFile || staged.persistedVoiceUrl);
      const audioRole = summary.audioRole || workspace.audioRoleOverride || (hasUploadedVoice ? 'voice' : 'none');
      const contentKind = summary.contentKind || 'topic';
      const resolvedDuration = Math.max(
        4,
        Math.min(60, Number(summary.resolvedDurationSec) || parseInt(duration, 10) || 10)
      );
      setDuration(`${resolvedDuration} sec`);

      const currentMode = summary.studioMode || activeStudioMode;
      const isManualMode = currentMode === 'manual';
      const isAgent = currentMode === 'agent';

      const fallbackTopic =
        rawText ||
        (attachedScript
          ? staged.scriptFileName?.replace(/\.(txt|md|fountain)$/i, '').replace(/[_-]+/g, ' ').trim() ||
            'Script video'
          : '') ||
        (staged.productPhotoFile
          ? 'Analyze the attached product photo and create a high-craft commercial ad showcasing this product.'
          : '') ||
        (hasUploadedVoice
          ? (staged.voiceName || 'Voiceover B-Roll')
              .replace(/\.[a-z0-9]{1,8}$/i, '')
              .replace(/[_-]+/g, ' ')
              .trim() || 'Voiceover B-Roll'
          : 'Custom AI Video');

      if (contentKind === 'storyboard' || (attachedScript && contentKind === 'script')) {
        const isScriptMode = contentKind !== 'storyboard';
        const scriptBody = attachedScript || rawText;
        runProduction(fallbackTopic, {
          storyId: workspace.activeStoryId || undefined,
          topic: fallbackTopic,
          plannerInput: scriptBody,
          inputType: isScriptMode ? 'verbatim_script' : 'storyboard_import',
          contentSource: isScriptMode ? 'script' : 'storyboard',
          styleSource: staged.storyboardImageFile ? 'reference_images' : rawText ? 'text' : undefined,
          styleText: attachedScript ? rawText : '',
          storyboardImageFile: staged.storyboardImageFile || undefined,
          totalDuration: resolvedDuration,
          durations: beatDurationsFor(resolvedDuration),
          templateId: selectedTemplate,
          videoEngine,
          voice: z3dVoice,
          voiceEnabled: isMagiSelected ? hasUploadedVoice : z3dVoiceEnabled,
          voiceMode,
          voiceoverFile: audioRole === 'voice' ? staged.voiceoverFile : undefined,
          audio:
            hasUploadedVoice && audioRole !== 'voice'
              ? { role: audioRole, url: staged.persistedVoiceUrl || '' }
              : undefined,
          audioDurationSec: staged.voiceoverDuration,
          productPhotoFile: staged.productPhotoFile,
          resolution: videoResolution,
          aspectRatio: videoAspectRatio,
          soundEffectsEnabled,
          agentMode: isScriptMode ? isAgent : false,
          planOnly: !isScriptMode && isManualMode ? true : undefined,
          stopAfterReferences: isScriptMode && isManualMode ? true : undefined,
          userOverrides: {
            sourceTopic: fallbackTopic,
            directionPrompt: attachedScript ? rawText : '',
            style: attachedScript ? rawText : '',
            userApprovedScript: isScriptMode,
            source: isScriptMode ? 'script_plus_prompt' : 'imported_storyboard',
          },
        });
        return;
      }

      const isVerbatimTyped = contentKind === 'script' && Boolean(rawText);
      const isAudioOnly = !rawText && !attachedScript && !staged.productPhotoFile && hasUploadedVoice;

      runProduction(fallbackTopic, {
        storyId: workspace.activeStoryId || undefined,
        topic: fallbackTopic,
        ...(isVerbatimTyped
          ? {
              plannerInput: rawText,
              inputType: 'verbatim_script',
              contentSource: 'script',
            }
          : {}),
        templateId: selectedTemplate,
        videoEngine,
        totalDuration: resolvedDuration,
        durations: beatDurationsFor(resolvedDuration),
        ...(hasUploadedVoice && audioRole === 'voice'
          ? { contentSource: 'audio', audioDurationSec: staged.voiceoverDuration }
          : {}),
        ...(hasUploadedVoice && audioRole !== 'voice'
          ? { audio: { role: audioRole, url: staged.persistedVoiceUrl || '' } }
          : {}),
        ...(selectedTemplate === null ? { styleSource: rawText ? 'text' : 'none', styleText: rawText } : {}),
        userOverrides: {
          ...(selectedTemplate === null ? { directionPrompt: rawText } : {}),
          ...(isAudioOnly ? { audioOnlyUpload: true } : {}),
          ...(summary.imageRole ? { referenceRoleOverride: summary.imageRole } : {}),
        },
        voice: z3dVoice,
        voiceEnabled: isMagiSelected ? hasUploadedVoice && audioRole === 'voice' : z3dVoiceEnabled,
        voiceMode,
        voiceoverFile: audioRole === 'voice' ? staged.voiceoverFile : undefined,
        voiceReferenceUrl: audioRole === 'voice' ? staged.persistedVoiceUrl : null,
        productPhotoFile: staged.productPhotoFile,
        resolution: videoResolution,
        aspectRatio: videoAspectRatio,
        soundEffectsEnabled,
        agentMode: isAgent,
        stopAfterReferences: isManualMode ? true : undefined,
      });
    },
    [
      activeStudioMode,
      duration,
      isMagiSelected,
      runProduction,
      selectedTemplate,
      setDuration,
      soundEffectsEnabled,
      updateCardById,
      videoAspectRatio,
      videoEngine,
      videoResolution,
      voiceMode,
      workspace.activeStoryId,
      workspace.audioRoleOverride,
      z3dVoice,
      z3dVoiceEnabled,
    ]
  );

  // Launch Product Ad shoot when user picks option 1, 2, or 3 from ProductAdConceptsCard
  const handleSelectProductAdConcept = useCallback(
    (card, option) => {
      if (!card || !option) return;
      const staged = pendingLaunchesRef.current.get(card.id) || {};
      const resolvedDuration = Number(card.durationSec) || parseInt(duration, 10) || 15;
      const isAgent = activeStudioMode === 'agent';
      const isManualMode = activeStudioMode === 'manual';

      updateCardById(card.id, {
        selectedOptionId: option.id,
        launched: true,
      });

      const promptText = option.directionPrompt || option.summary || option.title;
      const topicTitle = card.productSummary || option.title || 'Product Ad Shoot';

      runProduction(promptText, {
        storyId: workspace.activeStoryId || undefined,
        topic: topicTitle,
        templateId: 'productAd',
        videoEngine,
        totalDuration: resolvedDuration,
        durations: beatDurationsFor(resolvedDuration),
        userOverrides: {
          directionPrompt: promptText,
          selectedConceptTitle: option.title,
          selectedConceptArchetype: option.archetype,
        },
        voice: z3dVoice,
        voiceEnabled: isMagiSelected ? false : z3dVoiceEnabled,
        voiceMode,
        productPhotoFile: staged.productPhotoFile || undefined,
        resolution: videoResolution,
        aspectRatio: card.aspectRatio || videoAspectRatio || '9:16',
        soundEffectsEnabled,
        agentMode: isAgent,
        stopAfterReferences: isManualMode ? true : undefined,
      });
    },
    [
      activeStudioMode,
      duration,
      isMagiSelected,
      runProduction,
      soundEffectsEnabled,
      updateCardById,
      videoAspectRatio,
      videoEngine,
      videoResolution,
      voiceMode,
      workspace.activeStoryId,
      z3dVoice,
      z3dVoiceEnabled,
    ]
  );

  // Handle one-tap "Wrong?" fix chips on the Understood-as card
  const handleFixUnderstoodChip = useCallback(
    (card, fix = {}) => {
      if (fix.pauseOnly) {
        updateCardById(card.id, { paused: true });
        return;
      }
      const prevSummary = card.summary || {};
      const nextSummary = { ...prevSummary };
      if (fix.audioRole) {
        nextSummary.audioRole = fix.audioRole;
        updateWorkspace({ audioRoleOverride: fix.audioRole });
        nextSummary.detectedItems = (prevSummary.detectedItems || []).map((item) => {
          if (item.icon !== 'audio') return item;
          const labelBase =
            fix.audioRole === 'music'
              ? 'Music track'
              : fix.audioRole === 'sfx'
                ? 'SFX audio'
                : 'Voiceover';
          return { ...item, label: labelBase };
        });
      }
      if (fix.contentKind) {
        nextSummary.contentKind = fix.contentKind;
        nextSummary.detectedItems = (prevSummary.detectedItems || []).map((item) => {
          if (item.icon !== 'script' && item.icon !== 'topic') return item;
          return {
            ...item,
            icon: fix.contentKind === 'script' ? 'script' : 'topic',
            label: fix.contentKind === 'script' ? 'Verbatim script' : 'Topic prompt',
          };
        });
      }
      if (fix.imageRole) {
        nextSummary.imageRole = fix.imageRole;
        nextSummary.detectedItems = (prevSummary.detectedItems || []).map((item) => {
          if (item.icon !== 'image' && item.icon !== 'product') return item;
          return {
            ...item,
            icon: 'image',
            label: fix.imageRole === 'style' ? 'Style reference' : 'Character reference',
          };
        });
      }
      updateCardById(card.id, { paused: true, summary: nextSummary });
    },
    [updateCardById, updateWorkspace]
  );

  // Main chat composer Submit handler
  const handleComposerSubmit = useCallback(() => {
    const rawText = String(composerText || '').trim();
    const attachedScript = manualScriptText.trim();
    const persistedVoiceUrl = workspace.voiceReferenceUrl || null;
    const hasUploadedVoice = Boolean(z3dVoiceoverFile || z3dVoiceoverName || persistedVoiceUrl);

    if (
      !rawText &&
      !attachedScript &&
      !productPhotoFile &&
      !storyboardImageFile &&
      !hasUploadedVoice &&
      uploadedRefImages.length === 0
    ) {
      return;
    }

    // 1. Check if this is a targeted per-beat edit ("make beat 3 darker") on an existing story
    const existingBeats = project?.beats || [];
    const hasAttachment = Boolean(
      attachedScript || productPhotoFile || storyboardImageFile || z3dVoiceoverFile
    );
    const beatEdit =
      !hasAttachment && existingBeats.length > 0
        ? parseBeatEditIntent(rawText, existingBeats.length)
        : null;

    if (beatEdit) {
      const targetBeat =
        existingBeats.find((b) => Number(b.id) === beatEdit.beatNumber) ||
        existingBeats[beatEdit.beatNumber - 1];
      if (targetBeat) {
        setComposerText('');
        appendChatMessage({
          role: 'user',
          text: rawText,
          attachments: [],
        });

        // If a render is currently running, queue the edit safely instead of cancelling!
        if (busy || busyRef.current) {
          const queued = enqueueEdit({
            beatId: targetBeat.id,
            instruction: beatEdit.instruction,
          });
          upsertAssistantCard({
            type: 'queued_edit',
            queueId: queued.id,
            beatId: targetBeat.id,
            instruction: beatEdit.instruction,
          });
          return;
        }

        const redoCost = targetBeat.redoShortsCost || 24;
        // Ask before spending unless user enabled "Don't ask under 30⚡" AND cost <= 30⚡
        if (redoCost > 30 || !skipConfirmUnder30) {
          upsertAssistantCard({
            type: 'confirm_edit',
            beatId: targetBeat.id,
            instruction: beatEdit.instruction,
            costShorts: redoCost,
          });
          return;
        }

        void recreateBeat(targetBeat, beatEdit.instruction);
        return;
      }
    }

    // 2. If a Manual Draft is open and user typed general revision notes (no new files)
    if (manualDraft && rawText && !hasAttachment && !busy) {
      setComposerText('');
      appendChatMessage({ role: 'user', text: rawText, attachments: [] });
      void reviseManualDraft(rawText);
      return;
    }

    // 3. New project / story input -> post User bubble + "Understood as" card!
    const msgAttachments = [];
    if (hasUploadedVoice) {
      msgAttachments.push({
        id: `att-vo-${Date.now()}`,
        kind: 'audio',
        name: z3dVoiceoverName || workspace.voiceReferenceFileName || 'voiceover.mp3',
        durationSec: z3dVoiceoverDuration || 0,
      });
    }
    if (productPhotoFile || productPhotoName) {
      msgAttachments.push({
        id: `att-prod-${Date.now()}`,
        kind: 'product',
        name: productPhotoName || productPhotoFile?.name || 'product.png',
      });
    }
    if (attachedScript) {
      msgAttachments.push({
        id: `att-scr-${Date.now()}`,
        kind: manualImportMode === 'storyboard' ? 'storyboard' : 'script',
        name:
          manualScriptFileName ||
          (manualImportMode === 'storyboard' ? 'Storyboard text' : 'Script'),
        durationSec: estimateScriptDurationSec(attachedScript),
      });
    }
    if (storyboardImageName) {
      msgAttachments.push({
        id: `att-sbimg-${Date.now()}`,
        kind: 'storyboard',
        name: storyboardImageName,
      });
    }
    for (const refImg of uploadedRefImages) {
      msgAttachments.push({
        id: refImg.id || `att-ref-${Math.random()}`,
        kind: 'image',
        name: refImg.title || 'ref.png',
        url: refImg.url,
      });
    }

    const summary = buildInitialUnderstoodSummary({
      rawText,
      attachedScript,
      scriptMode: manualImportMode,
      hasVoiceAudio: hasUploadedVoice,
      voiceName: z3dVoiceoverName || workspace.voiceReferenceFileName || '',
      voiceDurationSec: z3dVoiceoverDuration,
      audioRoleOverride: workspace.audioRoleOverride,
      hasProductPhoto: Boolean(productPhotoFile || productPhotoName),
      productName: productPhotoName || '',
      hasStoryboardImage: Boolean(storyboardImageFile || storyboardImageName),
      storyboardImageName,
      uploadedRefCount: uploadedRefImages.length,
      templateId: selectedTemplate,
      studioMode: activeStudioMode,
      videoEngine,
      resolution: videoResolution,
      aspectRatio: videoAspectRatio,
      durationLabel: duration,
    });

    // Ensure current workspace has an activeStoryId so messages belong to this chat immediately
    if (!workspace.activeStoryId) {
      const initStoryId = `pipeline-c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      updateWorkspace({
        activeStoryId: initStoryId,
        topic: rawText.slice(0, 64) || msgAttachments[0]?.name || 'New video chat',
        status: 'idle',
      });
    }

    appendChatMessage({
      role: 'user',
      text: rawText,
      attachments: msgAttachments,
    });

    // 3A. Product photo(s) + Product Ad (or product shoot request) with NO script/voiceover:
    // Analyze all attached product photos (1 to 4 angles) and present 3 creative Instagram Reel concepts (1, 2, 3).
    const hasUploadedProductRef = uploadedRefImages.some((r) => r.referenceType === 'product');
    const hasProductImage = Boolean(
      productPhotoFile ||
      productPhotoName ||
      hasUploadedProductRef ||
      (selectedTemplate === 'productAd' && uploadedRefImages.length > 0)
    );
    const wantsProductAd = Boolean(
      selectedTemplate === 'productAd' ||
      productPhotoFile ||
      productPhotoName ||
      hasUploadedProductRef ||
      /\b(product\s*(ad|shoot|commercial|reel|video)|packshot|turntable)\b/i.test(rawText)
    );
    const wordCount = rawText ? rawText.split(/\s+/).filter(Boolean).length : 0;
    const hasOwnScriptOrVoice = Boolean(
      attachedScript ||
      hasUploadedVoice ||
      storyboardImageFile ||
      storyboardImageName ||
      (wordCount >= 18 && /[.!?]["')\]]?\s+[A-Z]|[\n\r]/.test(rawText))
    );

    if (hasProductImage && wantsProductAd && !hasOwnScriptOrVoice) {
      const conceptCardId = `prod-concepts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const parsedDuration = parseInt(duration, 10) || 15;
      const targetDuration = parsedDuration === 10 || parsedDuration === 15 ? parsedDuration : 15;
      const photoFileForStage = productPhotoFile;
      const refImageUrls = uploadedRefImages.map((r) => r.url).filter(Boolean).slice(0, 4);

      pendingLaunchesRef.current.set(conceptCardId, {
        rawText,
        productPhotoFile: photoFileForStage,
      });

      upsertAssistantCard({
        id: conceptCardId,
        type: 'product_ad_concepts',
        loading: true,
        durationSec: targetDuration,
        aspectRatio: videoAspectRatio || '9:16',
        launched: false,
      });

      // Clear composer text cleanly (keep uploadedRefImages in workspace assets so runProduction uses all angles)
      setComposerText('');
      if (productPhotoFile) clearProductPhoto();

      const readFileAsDataUrl = (file) =>
        new Promise((resolve) => {
          if (!file) {
            resolve('');
            return;
          }
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });

      void (async () => {
        try {
          const imageDataUrl = photoFileForStage ? await readFileAsDataUrl(photoFileForStage) : '';
          const allImages = [
            ...(imageDataUrl ? [imageDataUrl] : []),
            ...refImageUrls,
          ].slice(0, 4);
          const resp = await fetch(getApiUrl('/api/ugc/pipeline-c/product-ad-concepts'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              images: allImages,
              imageDataUrl: imageDataUrl || undefined,
              imageUrl: !imageDataUrl ? refImageUrls[0] : undefined,
              durationSec: targetDuration,
              aspectRatio: videoAspectRatio || '9:16',
              userNotes: rawText,
            }),
          });
          const data = resp.ok ? await resp.json() : null;
          if (data?.ok && Array.isArray(data.options) && data.options.length > 0) {
            updateCardById(conceptCardId, {
              loading: false,
              productSummary: data.productSummary || productPhotoName || 'Your product',
              productCategory: data.productCategory || '',
              options: data.options,
            });
          } else {
            updateCardById(conceptCardId, {
              loading: false,
              productSummary: productPhotoName || 'Your product',
              options: [
                {
                  id: '1',
                  title: 'Minimalist Studio Luxury',
                  styleTag: 'Minimalist Studio',
                  archetype: 'Impossible Physics',
                  hook: 'Eclipse rim-light sweep reveals the product silhouette in 0.5s.',
                  summary: `${targetDuration}s ${videoAspectRatio || '9:16'} studio shoot on dark slate with macro detail & clean packshot.`,
                  directionPrompt: `Create a ${targetDuration}s ${videoAspectRatio || '9:16'} Minimalist Studio Luxury Instagram Reel ad for this product. ${rawText}`,
                },
                {
                  id: '2',
                  title: 'Viral Crazy Elemental Ad',
                  styleTag: 'Crazy Ad · Viral',
                  archetype: 'Elemental Collision',
                  hook: '1000 fps slow-motion drop triggers a radial splash/particle burst.',
                  summary: `${targetDuration}s ${videoAspectRatio || '9:16'} high-energy Reel with 180° orbital spin, macro proof & bold payoff.`,
                  directionPrompt: `Create a ${targetDuration}s ${videoAspectRatio || '9:16'} Viral Crazy Ad Instagram Reel with 1000fps elemental physics and 180° orbital spin. ${rawText}`,
                },
                {
                  id: '3',
                  title: 'Aesthetic Lifestyle & ASMR',
                  styleTag: 'Lifestyle & ASMR',
                  archetype: 'Making-Of / ASMR Craft',
                  hook: 'Golden-hour window light + crisp tactile foley on first touch.',
                  summary: `${targetDuration}s ${videoAspectRatio || '9:16'} warm editorial Reel showing real-world use & sensory sound cues.`,
                  directionPrompt: `Create a ${targetDuration}s ${videoAspectRatio || '9:16'} Aesthetic Lifestyle & ASMR Instagram Reel in warm sunlight. ${rawText}`,
                },
              ],
            });
          }
        } catch {
          updateCardById(conceptCardId, { loading: false });
        }
      })();
      return;
    }

    const cardId = `understood-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const stagedPayload = {
      rawText,
      attachedScript,
      scriptFileName: manualScriptFileName,
      storyboardImageFile,
      productPhotoFile,
      voiceoverFile: z3dVoiceoverFile,
      voiceName: z3dVoiceoverName || workspace.voiceReferenceFileName || '',
      voiceoverDuration: z3dVoiceoverDuration,
      persistedVoiceUrl,
    };
    pendingLaunchesRef.current.set(cardId, stagedPayload);

    upsertAssistantCard({
      id: cardId,
      type: 'understood',
      summary,
      launched: false,
      paused: false,
      launchMeta: {
        rawText,
        attachedScript,
        scriptFileName: manualScriptFileName,
        voiceName: stagedPayload.voiceName,
        voiceoverDuration: z3dVoiceoverDuration,
        persistedVoiceUrl,
      },
    });

    // Clear composer inputs cleanly now that they are posted in the chat bubble & staged
    setComposerText('');
    if (productPhotoFile) clearProductPhoto();
    if (storyboardImageFile) clearStoryboardImage();
    if (attachedScript) {
      setManualScriptText('');
      setManualScriptFileName('');
    }
    if (z3dVoiceoverFile) {
      clearZ3DVoiceover();
    }

    // Verify classification asynchronously with backend matrix
    const classifyRefs = [
      ...(productPhotoFile || productPhotoName ? [{ kind: 'product', name: productPhotoName || productPhotoFile?.name || 'product' }] : []),
      ...(storyboardImageFile || storyboardImageName ? [{ kind: 'storyboard', name: storyboardImageName || 'storyboard' }] : []),
      ...uploadedRefImages.map((ref) => ({ kind: ref.referenceType || 'image', name: ref.title || 'ref' })),
    ];
    void fetch(getApiUrl('/api/ugc/pipeline-c/classify'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: attachedScript || rawText,
        templateId: selectedTemplate,
        audio: hasUploadedVoice ? { role: summary.audioRole, durationSec: z3dVoiceoverDuration } : { role: 'none' },
        voiceMode,
        references: classifyRefs,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.ok || !data.classified) return;
        if (data.confidence === 'low' && summary.confidence !== 'low') {
          updateCardById(cardId, { summary: { ...summary, confidence: 'low' } });
        }
      })
      .catch(() => {});
  }, [
    activeStudioMode,
    appendChatMessage,
    busy,
    busyRef,
    clearProductPhoto,
    clearStoryboardImage,
    clearZ3DVoiceover,
    composerText,
    duration,
    enqueueEdit,
    manualDraft,
    manualImportMode,
    manualScriptFileName,
    manualScriptText,
    productPhotoFile,
    productPhotoName,
    project?.beats,
    recreateBeat,
    reviseManualDraft,
    selectedTemplate,
    setComposerText,
    setManualScriptFileName,
    setManualScriptText,
    skipConfirmUnder30,
    storyboardImageFile,
    storyboardImageName,
    updateCardById,
    updateWorkspace,
    uploadedRefImages,
    upsertAssistantCard,
    videoAspectRatio,
    videoEngine,
    videoResolution,
    voiceMode,
    workspace.activeStoryId,
    workspace.audioRoleOverride,
    workspace.voiceReferenceFileName,
    workspace.voiceReferenceUrl,
    z3dVoiceoverDuration,
    z3dVoiceoverFile,
    z3dVoiceoverName,
  ]);

  // Drag-and-drop file router onto chat
  const handleDropFilesOnChat = useCallback(
    (files = []) => {
      for (const file of files) {
        const type = String(file.type || '').toLowerCase();
        const name = String(file.name || '');
        if (type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(name)) {
          handleZ3DVoiceoverFile({ target: { files: [file], value: '' } });
        } else if (/\.(txt|md|fountain|json)$/i.test(name)) {
          void handleManualScriptFile({ target: { files: [file], value: '' } });
        } else if (type.startsWith('image/')) {
          void addReference(
            { target: { files: [file], value: '' } },
            selectedTemplate === 'productAd' ? { referenceType: 'product' } : {}
          );
        } else if (type.startsWith('video/')) {
          handleZ3DVoiceoverFile({ target: { files: [file], value: '' } });
        }
      }
    },
    [
      addReference,
      handleManualScriptFile,
      handleProductPhotoFile,
      handleZ3DVoiceoverFile,
      productPhotoName,
      selectedTemplate,
    ]
  );

  // Beat reordering in Stage ① Plan
  const handleReorderBeats = useCallback(
    (fromIdx, toIdx) => {
      const currentBeats = Array.isArray(workspace.beats)
        ? [...workspace.beats]
        : Array.isArray(manualDraft?.beats)
          ? [...manualDraft.beats]
          : [];
      if (
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= currentBeats.length ||
        toIdx >= currentBeats.length
      ) {
        return;
      }
      const [moved] = currentBeats.splice(fromIdx, 1);
      currentBeats.splice(toIdx, 0, moved);
      const renumbered = currentBeats.map((b, idx) => ({ ...b, id: idx + 1 }));
      updateWorkspace({
        beats: renumbered,
        durations: renumbered.map((b) => Number(b.duration) || 5),
        ...(manualDraft ? { manualDraft: { ...manualDraft, beats: renumbered } } : {}),
      });
    },
    [workspace.beats, manualDraft, updateWorkspace]
  );

  const handleUpdatePlanScript = useCallback(
    (nextScript) => {
      if (manualDraft) {
        updateManualDraftScript(nextScript);
      } else {
        updateWorkspace({ script: nextScript });
      }
    },
    [manualDraft, updateManualDraftScript, updateWorkspace]
  );

  const handleUpdateBeatPatch = useCallback(
    (beatId, patch) => {
      if (!patch || typeof patch !== 'object') return;
      if (manualDraft) {
        updateManualDraftBeat(beatId, patch, { byId: true });
      } else {
        const nextBeats = (workspace.beats || []).map((b) =>
          String(b.id) === String(beatId) ? { ...b, ...patch } : b
        );
        updateWorkspace({ beats: nextBeats });
      }
    },
    [manualDraft, updateManualDraftBeat, workspace.beats, updateWorkspace]
  );

  const handleUpdateBeatText = useCallback(
    (beatId, nextText) => {
      handleUpdateBeatPatch(beatId, { text: nextText, visual: nextText });
    },
    [handleUpdateBeatPatch]
  );

  const handleConfirmBeatEditCard = useCallback(
    (card) => {
      updateCardById(card.id, { confirmed: true });
      const targetBeat = (project?.beats || []).find(
        (b) => String(b.id) === String(card.beatId)
      );
      if (targetBeat) {
        if (busy || busyRef.current) {
          const queued = enqueueEdit({
            beatId: targetBeat.id,
            instruction: card.instruction,
          });
          upsertAssistantCard({
            type: 'queued_edit',
            queueId: queued.id,
            beatId: targetBeat.id,
            instruction: card.instruction,
          });
        } else {
          void recreateBeat(targetBeat, card.instruction);
        }
      }
    },
    [busy, busyRef, enqueueEdit, project?.beats, recreateBeat, updateCardById, upsertAssistantCard]
  );

  const handleRetryFailedBeat = useCallback(
    (beatOrId) => {
      const beatObj =
        typeof beatOrId === 'object'
          ? beatOrId
          : (project?.beats || []).find((b) => String(b.id) === String(beatOrId));
      if (!beatObj) return;
      if (workspace.pendingProduction && workspace.status === 'error') {
        resumeProduction();
        return;
      }
      void recreateBeat(beatObj, 'Retry this shot cleanly matching its planned visual and timing.');
    },
    [project?.beats, recreateBeat, resumeProduction, workspace.pendingProduction, workspace.status]
  );

  const projectPanelElement = (
    <ProjectPanel
      project={project}
      workspace={workspace}
      activeStage={activeStage}
      onSelectStage={(st) => openPanelAtStage(st)}
      onClose={() => {
        setMobileSheetSnap('closed');
        setPanelOpen(false);
      }}
      busy={busy}
      onStop={stopProduction}
      canResume={Boolean(workspace.pendingProduction || workspace.plan || workspace.topic)}
      onResume={resumeProduction}
      onUpdateScript={handleUpdatePlanScript}
      onUpdateBeatText={handleUpdateBeatText}
      onUpdateBeatPatch={handleUpdateBeatPatch}
      onReorderBeats={handleReorderBeats}
      onReplaceAudio={handleZ3DVoiceoverFile}
      onPrepareLookFromPlan={prepareManualReferences}
      onGenerateVideoFromDraft={generateManualVideo}
      onOpenStoryboardModal={() => {
        setError('');
        setManualImportMode('storyboard');
        setManualScriptOpen(true);
      }}
      onRemoveAsset={removeUploadedAsset}
      onSelectPreviewItem={(item) => {
        setSelected(item);
        toggleDesktopPreview(true);
      }}
      manualDraft={manualDraft}
      continuityLocked={continuityLocked}
      onToggleContinuity={() => updateWorkspace({ continuityLocked: !continuityLocked })}
      onUploadLookReference={addReference}
      isUploadingReference={isUploadingReference}
      recreatingCharacterId={recreatingCharacterId}
      onRecreateCharacter={recreateCharacter}
      recreatingLocationId={recreatingLocationId}
      onRecreateLocation={recreateLocation}
      onApproveLookKeyframes={generateManualVideo}
      onRedoBeat={openRecreateDialog}
      onRetryFailedBeat={handleRetryFailedBeat}
      onUndoBeat={undoBeatEdit}
      activePreviewItem={activePreviewItem}
      previewVideoRef={previewVideoRef}
      isPreviewPlaying={isPreviewPlaying}
      setIsPreviewPlaying={setIsPreviewPlaying}
      previewTime={previewTime}
      setPreviewTime={setPreviewTime}
      previewDuration={previewDuration}
      setPreviewDuration={setPreviewDuration}
      previewMuted={previewMuted}
      setPreviewMuted={setPreviewMuted}
      aiStudioCaptionWords={aiStudioCaptionWords}
      captionStyleId={captionStyleId}
      captionSizeScale={captionSizeScale}
      captionYPercent={captionYPercent}
      hideCaptions={hideCaptions}
      showCCStudio={showCCStudio}
      onToggleCCStudio={() => setShowCCStudio((prev) => !prev)}
      onSelectVideoVersion={selectVideoVersion}
      onExportVideo={(item) =>
        void handleMobileDownload(
          item?.url
            ? { kind: 'Videos', url: item.url, title: project?.title || 'ZeroLens_Reel' }
            : activePreviewItem
        )
      }
      isDownloading={isDownloading}
      sceneEditFor={sceneEditFor}
      updateSceneEdit={updateSceneEdit}
      onApplyRecut={applyStoryboardCuts}
    />
  );

  const workspaceView = (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-[#0A0B0E] text-white">
      <audio
        ref={audioPreviewAudioRef}
        className="hidden"
        onEnded={() => setZ3dVoiceoverPlaying(false)}
      />
      <input
        ref={voiceFileInputBridgeRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
        className="hidden"
        onChange={handleZ3DVoiceoverFile}
      />

      {/* ═══════════════ COLUMN 1 (DESKTOP ≥1024px): HIDEABLE CHATS SIDEBAR ═══════════════ */}
      {desktopChatsOpen && (
        <div className="hidden lg:flex h-full w-[232px] shrink-0 border-r border-white/[0.08]">
          <ChatList
            activeStoryId={workspace.activeStoryId}
            activeTitle={project?.title}
            activeStatus={workspace.status}
            hasActiveContent={Boolean(
              workspace.topic || (project?.messages || []).length > 0 || (project?.beats || []).length > 0
            )}
            savedStories={savedStories}
            savedStoriesLoading={savedStoriesLoading}
            savedStoriesError={savedStoriesError}
            openingStoryId={openingStoryId}
            deletingStoryId={deletingStoryId}
            startingNewStory={startingNewStory}
            busy={busy}
            r2SyncStatus={r2SyncStatus}
            onNewChat={startNewStory}
            onSelectChat={openSavedStory}
            onDeleteChat={deleteStory}
            onRefreshChats={openSavedStories}
            onCollapseDesktop={() => toggleDesktopChats(false)}
          />
        </div>
      )}

      {/* MOBILE CHATS LEFT DRAWER (<1024px) */}
      {chatsDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-[95] flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => setChatsDrawerOpen(false)}
          />
          <div className="relative z-10 h-full w-[280px] max-w-[84vw] border-r border-white/[0.1] shadow-2xl">
            <ChatList
              isMobileDrawer
              activeStoryId={workspace.activeStoryId}
              activeTitle={project?.title}
              activeStatus={workspace.status}
              hasActiveContent={Boolean(
                workspace.topic || (project?.messages || []).length > 0 || (project?.beats || []).length > 0
              )}
              savedStories={savedStories}
              savedStoriesLoading={savedStoriesLoading}
              savedStoriesError={savedStoriesError}
              openingStoryId={openingStoryId}
              deletingStoryId={deletingStoryId}
              startingNewStory={startingNewStory}
              busy={busy}
              r2SyncStatus={r2SyncStatus}
              onNewChat={startNewStory}
              onSelectChat={openSavedStory}
              onDeleteChat={deleteStory}
              onRefreshChats={openSavedStories}
              onCloseMobileDrawer={() => setChatsDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* ═══════════════ COLUMN 2: CONVERSATION + COMPOSER ═══════════════ */}
      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#07080B]">
        {/* Ambient Studio Stage Backdrop (matching Image Studio) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="zl-gradient-drift-a absolute -top-28 inset-x-0 mx-auto h-[420px] w-[140%] sm:w-[920px] rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(50% 50% at 50% 45%, rgba(213, 255, 64, 0.18) 0%, rgba(0, 255, 135, 0.09) 42%, rgba(7, 8, 11, 0) 75%)',
            }}
          />
          <div
            className="zl-gradient-drift-b absolute -bottom-36 inset-x-0 mx-auto h-[380px] w-[135%] sm:w-[960px] rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(55% 55% at 50% 60%, rgba(99, 102, 241, 0.18) 0%, rgba(213, 255, 64, 0.09) 46%, rgba(7, 8, 11, 0) 76%)',
            }}
          />
          <div
            className="absolute inset-0 opacity-[0.22]"
            style={{
              backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.4) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
              maskImage: 'radial-gradient(ellipse 85% 65% at 50% 30%, #000 15%, transparent 82%)',
              WebkitMaskImage: 'radial-gradient(ellipse 85% 65% at 50% 30%, #000 15%, transparent 82%)',
            }}
          />
        </div>

        {/* Top Header */}
        <header className="relative z-10 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0B0C0E]/85 backdrop-blur-xl px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => {
                setChatsDrawerOpen(true);
                if (!savedStories.length && !savedStoriesLoading) {
                  void openSavedStories();
                }
              }}
              aria-label="Open chats menu"
              className="lg:hidden grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-[#111318] text-white/80 hover:text-white cursor-pointer"
            >
              <Menu size={18} />
            </button>

            {/* Desktop Chat History show/hide button */}
            <button
              type="button"
              onClick={() => toggleDesktopChats()}
              title={desktopChatsOpen ? 'Hide chat history' : 'Show chat history'}
              aria-label={desktopChatsOpen ? 'Hide chat history' : 'Show chat history'}
              className="hidden lg:grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.09] bg-[#111318] text-white/75 transition hover:border-[#D5FF40]/45 hover:text-white cursor-pointer"
            >
              {desktopChatsOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>

            <span className="truncate text-[14px] sm:text-[15px] font-semibold tracking-tight text-white">
              {project?.title || 'AI Video Studio'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Mobile 🎬 Project BottomSheet button */}
            <button
              type="button"
              onClick={() =>
                setMobileSheetSnap((prev) => (prev === 'closed' ? 'full' : 'closed'))
              }
              aria-label="Open project panel"
              className={`lg:hidden inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-semibold transition cursor-pointer ${
                mobileSheetSnap !== 'closed'
                  ? 'border-[#D5FF40]/60 bg-[#D5FF40]/15 text-white'
                  : 'border-white/[0.12] bg-[#141722] text-white/90 hover:border-[#D5FF40]/50'
              }`}
            >
              <Film size={15} className={busy || mobileSheetSnap !== 'closed' ? 'text-[#D5FF40]' : 'text-white/75'} />
              <span>Project</span>
              {(project?.lookAssets?.length > 0 || project?.beats?.length > 0) && (
                <span className="rounded-md bg-white/[0.1] px-1.5 py-0.5 font-mono text-[11px] text-[#D5FF40]">
                  {project?.lookAssets?.length || project?.beats?.length}
                </span>
              )}
              {project?.currentVideo && (
                <span className="h-2 w-2 rounded-full bg-[#D5FF40]" />
              )}
            </button>

            {/* Desktop Project Panel toggle */}
            <button
              type="button"
              onClick={() => {
                setPanelOpen((prev) => {
                  const next = !prev;
                  if (next && previewOpen && desktopChatsOpen && typeof window !== 'undefined' && window.innerWidth < 1360) {
                    toggleDesktopChats(false);
                  }
                  return next;
                });
              }}
              aria-pressed={panelOpen}
              className={`hidden lg:inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-semibold transition cursor-pointer ${
                panelOpen
                  ? 'border-[#D5FF40]/50 bg-[#D5FF40]/12 text-white'
                  : 'border-white/[0.12] bg-[#141722] text-white/85 hover:border-[#D5FF40]/50 hover:text-white'
              }`}
            >
              <PanelRight size={15} className={panelOpen ? 'text-[#D5FF40]' : 'text-white/70'} />
              <span>Project</span>
              {(project?.lookAssets?.length > 0 || project?.beats?.length > 0) && (
                <span className="rounded-md bg-white/[0.1] px-1.5 py-0.5 font-mono text-[11px] text-[#D5FF40]">
                  {project?.lookAssets?.length || project?.beats?.length}
                </span>
              )}
            </button>

            {/* Desktop Right-Side Preview Panel toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !previewOpen;
                toggleDesktopPreview(next);
                if (next && panelOpen && desktopChatsOpen && typeof window !== 'undefined' && window.innerWidth < 1360) {
                  toggleDesktopChats(false);
                }
              }}
              aria-pressed={previewOpen}
              className={`hidden lg:inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-semibold transition cursor-pointer ${
                previewOpen
                  ? 'border-[#D5FF40]/50 bg-[#D5FF40]/12 text-white'
                  : 'border-white/[0.12] bg-[#141722] text-white/85 hover:border-[#D5FF40]/50 hover:text-white'
              }`}
            >
              <MonitorPlay size={15} className={previewOpen ? 'text-[#D5FF40]' : 'text-white/70'} />
              <span>Preview</span>
              {project?.currentVideo && (
                <span className="h-2 w-2 rounded-full bg-[#D5FF40]" />
              )}
            </button>
          </div>
        </header>

        {/* Error banner (if non-beat-specific error occurred) */}
        {error && (
          <div className="relative z-10 mx-auto mt-2 flex w-full max-w-[740px] items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-[12px] text-rose-200">
            <span className="truncate">{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="shrink-0 font-semibold text-white/80 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Chat Thread (short messages & small cards ONLY, plus Hero H1 empty state) */}
        <ChatThread
          messages={project?.messages || []}
          busy={busy}
          stageMessage={workspace.stageMessage}
          shortsBalance={shorts}
          skipConfirmUnder30={skipConfirmUnder30}
          onSetSkipConfirmUnder30={setSkipConfirmUnder30}
          onOpenStage={(st) => openPanelAtStage(st, { mobileSnap: 'full' })}
          onOpenSettings={() => setSettingsSheetOpen(true)}
          onFixUnderstoodChip={handleFixUnderstoodChip}
          onConfirmUnderstoodGo={executeUnderstoodLaunch}
          onCancelUnderstoodCard={(cardOrId) => {
            const id = typeof cardOrId === 'string' ? cardOrId : cardOrId?.id;
            if (id) updateCardById(id, { launched: true });
          }}
          onSelectProductAdConcept={handleSelectProductAdConcept}
          onStop={stopProduction}
          onApproveLook={() => {
            openPanelAtStage('shots', { mobileSnap: 'peek' });
            generateManualVideo();
          }}
          onGenerateFromPlan={() => {
            if (activeStudioMode === 'manual') prepareManualReferences();
            else generateManualVideo();
          }}
          onRetryBeat={handleRetryFailedBeat}
          onUndoBeat={undoBeatEdit}
          onConfirmBeatEdit={handleConfirmBeatEditCard}
          onCancelBeatEdit={(card) => updateCardById(card.id, { cancelled: true })}
          onCancelQueuedEdit={cancelQueuedEdit}
          onExportVideo={(card) =>
            void handleMobileDownload(
              card?.url
                ? { kind: 'Videos', url: card.url, title: project?.title || 'ZeroLens_Reel' }
                : activePreviewItem
            )
          }
          onDropFiles={handleDropFilesOnChat}
          onApplyStarter={(starterPrompt) => {
            setComposerText(starterPrompt);
            window.requestAnimationFrame(() => chatTextareaRef.current?.focus());
          }}
        />

        {/* Premium Image-Studio-Style Composer Bar */}
        <Composer
          value={composerText}
          onChange={setComposerText}
          onSubmit={handleComposerSubmit}
          onStop={stopProduction}
          busy={busy}
          isUploading={isUploadingReference}
          settingsSummaryLabel={settingsSummaryLabel}
          estimatedCost={estimatedComposerShorts}
          shortsBalance={shorts}
          isEditMode={isBeatEditTyped}
          hasActiveChat={Boolean((project?.messages || []).length > 0 || workspace.topic)}
          onNewChat={startNewStory}
          placeholder={
            (project?.beats || []).length > 0
              ? 'Ask for an edit (e.g. "make beat 3 darker"), or start a new prompt…'
              : z3dVoiceoverName || workspace.voiceReferenceUrl
                ? 'Audio attached — tap Generate to build video from your voiceover, or add notes…'
                : 'Describe your video idea in detail, or attach script, voiceover, or photos…'
          }
          textareaRef={chatTextareaRef}
          voiceoverName={z3dVoiceoverName || workspace.voiceReferenceFileName || ''}
          voiceoverDuration={z3dVoiceoverDuration}
          voiceoverPlaying={z3dVoiceoverPlaying}
          onToggleVoiceoverPlay={toggleVoiceoverPreview}
          onClearVoiceover={() => {
            clearZ3DVoiceover();
            updateWorkspace({ voiceReferenceUrl: null, voiceReferenceFileName: null });
          }}
          productPhotoName={productPhotoName || ''}
          productPhotoUrl={productPhotoUrl || ''}
          onClearProductPhoto={clearProductPhoto}
          attachedScriptText={manualScriptText}
          attachedScriptFileName={manualScriptFileName}
          attachedScriptMode={manualImportMode}
          estimatedScriptSec={estimateScriptDurationSec(manualScriptText)}
          onEditAttachedScript={() => setManualScriptOpen(true)}
          onClearAttachedScript={() => {
            setManualScriptText('');
            setManualScriptFileName('');
          }}
          storyboardImageName={storyboardImageName}
          onClearStoryboardImage={clearStoryboardImage}
          uploadedReferences={uploadedRefImages}
          onRemoveUploadedRef={removeUploadedAsset}
          onPickReferenceImage={(e) =>
            addReference(e, selectedTemplate === 'productAd' ? { referenceType: 'product' } : {})
          }
          onPickProductPhoto={(e) => addReference(e, { referenceType: 'product' })}
          onPickVoiceoverAudio={handleZ3DVoiceoverFile}
          onPickVideoForVoice={handleZ3DVoiceoverFile}
          onOpenStoryboardModal={() => {
            setError('');
            setManualImportMode('storyboard');
            setManualScriptOpen(true);
          }}
          onOpenScriptModal={() => {
            setError('');
            setManualImportMode('script');
            setManualScriptOpen(true);
          }}
          onOpenSettings={() => setSettingsSheetOpen((prev) => !prev)}
          settingsOpen={settingsSheetOpen}
          settingsBtnRef={settingsBtnRef}
        />
      </main>

      {/* ═══════════════ COLUMN 3 (DESKTOP ≥1024px): PROJECT PANEL ═══════════════ */}
      {isDesktopViewport && panelOpen && (
        <div className="hidden lg:flex h-full w-[350px] xl:w-[390px] shrink-0 border-l border-white/[0.08]">
          {projectPanelElement}
        </div>
      )}

      {/* ═══════════════ COLUMN 4 (DESKTOP ≥1024px): DEDICATED RIGHT PREVIEW PANEL ═══════════════ */}
      {previewOpen && (
        <div className="hidden lg:flex h-full w-[380px] xl:w-[430px] 2xl:w-[460px] shrink-0 border-l border-white/[0.08]">
          <PreviewPanel
            project={project}
            workspace={workspace}
            busy={busy}
            selectedItem={selected}
            onSelectItem={setSelected}
            activePreviewItem={activePreviewItem}
            aiStudioCaptionWords={aiStudioCaptionWords}
            captionStyleId={captionStyleId}
            captionSizeScale={captionSizeScale}
            captionYPercent={captionYPercent}
            hideCaptions={hideCaptions}
            showCCStudio={showCCStudio}
            onToggleCCStudio={() => setShowCCStudio((prev) => !prev)}
            onSelectVideoVersion={selectVideoVersion}
            onExportVideo={(item) =>
              void handleMobileDownload(
                item?.url
                  ? { kind: 'Videos', url: item.url, title: project?.title || 'ZeroLens_Reel' }
                  : activePreviewItem
              )
            }
            isDownloading={isDownloading}
            onClose={() => toggleDesktopPreview(false)}
          />
        </div>
      )}

      {/* ═══════════════ MOBILE (<1024px): BOTTOM SHEET PROJECT PANEL ═══════════════ */}
      {!isDesktopViewport && (
        <BottomSheet
          snap={mobileSheetSnap}
          onChangeSnap={setMobileSheetSnap}
          mobileKeyboardOpen={mobileKeyboardOpen}
        >
          {projectPanelElement}
        </BottomSheet>
      )}

      {/* ═══════════════ UNIFIED SETTINGS DROP-UP (⚙) ═══════════════ */}
      <SettingsSheet
        open={settingsSheetOpen}
        onClose={() => setSettingsSheetOpen(false)}
        anchorRef={settingsBtnRef}
        busy={busy}
        hasExistingShots={Boolean(project?.hasExistingShots)}
        selectedTemplate={selectedTemplate}
        onSelectTemplate={chooseTemplate}
        studioMode={activeStudioMode}
        onSelectStudioMode={selectStudioMode}
        videoEngine={videoEngine}
        onSelectVideoEngine={changeVideoEngine}
        videoResolution={videoResolution}
        onSelectResolution={(res) => {
          setVideoResolution(res);
          updateWorkspace({ resolution: res });
        }}
        duration={duration}
        onSelectDuration={(dur) => {
          setDuration(dur);
          updateWorkspace({ totalDuration: parseInt(dur, 10) || 10 });
        }}
        videoAspectRatio={videoAspectRatio}
        onSelectAspectRatio={(ratio) => {
          setVideoAspectRatio(ratio);
          updateWorkspace({ aspectRatio: ratio });
        }}
        onSelectVoiceMode={(vm) => {
          setVoiceMode(vm);
          updateWorkspace({ voiceMode: vm });
        }}
        z3dVoice={z3dVoice}
        onSelectVoicePreset={(v) => {
          setZ3dVoice(v);
          updateWorkspace({ voice: v });
        }}
        z3dVoiceEnabled={z3dVoiceEnabled}
        onSelectVoiceEnabled={(en) => {
          setZ3dVoiceEnabled(en);
          updateWorkspace({ voiceEnabled: en });
        }}
        soundEffectsEnabled={soundEffectsEnabled}
        onSelectSoundEffects={(sfx) => {
          setSoundEffectsEnabled(sfx);
          updateWorkspace({ soundEffectsEnabled: sfx });
        }}
        hasUploadedVoice={Boolean(z3dVoiceoverName || workspace.voiceReferenceUrl)}
        uploadedVoiceName={z3dVoiceoverName || workspace.voiceReferenceFileName || ''}
        onTriggerUploadVoice={() => voiceFileInputBridgeRef.current?.click()}
        onBranchSettingsChange={branchStoryForSettingsChange}
        onRerenderAllResolution={() => {
          if (!workspace.topic && !(project?.plan?.script)) return;
          runProduction(workspace.topic || 'Re-render story', {
            storyId: workspace.activeStoryId || undefined,
            topic: workspace.topic || 'Re-render story',
            plan: workspace.plan || undefined,
            templateId: selectedTemplate,
            videoEngine,
            resolution: videoResolution,
            aspectRatio: videoAspectRatio,
            voice: z3dVoice,
            voiceEnabled: z3dVoiceEnabled,
            voiceMode,
            soundEffectsEnabled,
            agentMode: activeStudioMode === 'agent',
            reuseReferences: true,
          });
        }}
      />

      {/* ═══════════════ STORYBOARD / SCRIPT IMPORT MODAL ═══════════════ */}
      {manualScriptOpen && !busy && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-0 sm:p-5 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setManualScriptOpen(false);
          }}
        >
          <div className="h-full sm:h-[84dvh] w-full max-w-[780px] overflow-hidden sm:rounded-2xl">
            <StoryboardImportModal
              mode={manualImportMode}
              setMode={setManualImportMode}
              selectedTemplateName={
                selectedTemplate === null
                  ? 'No Template'
                  : getTemplateById(selectedTemplate)?.name || 'Custom'
              }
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
              onAnalyzeStoryboard={(chosenMode) => {
                setManualScriptOpen(false);
                startManualScriptPlan(chosenMode);
              }}
              onClose={() => setManualScriptOpen(false)}
              busy={busy}
              error={error}
              estimatedSec={estimateScriptDurationSec(manualScriptText)}
              mobileViewport={mobileScriptViewport}
              textareaRef={manualScriptTextareaRef}
            />
          </div>
        </div>
      )}

      {/* ═══════════════ CC SUBTITLES DRAWER ═══════════════ */}
      <TalkingHeadSubtitleDrawer studio={ccStudioAdapter} />

      {/* ═══════════════ SINGLE-BEAT REDO DIALOG (from Panel Look/Shots) ═══════════════ */}
      {pendingRecreateBeat && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="recreate-scene-title"
            className="w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#111318] p-5 shadow-[0_24px_100px_rgba(0,0,0,0.75)]"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-white/50">
                Redo Beat {pendingRecreateBeat.id}
              </span>
              <span className="font-mono text-[12px] font-semibold text-[#D5FF40]">
                {pendingRecreateBeat.redoShortsCost || ''}
                {pendingRecreateBeat.redoShortsCost ? '⚡' : ''}
              </span>
            </div>
            <h2 id="recreate-scene-title" className="mt-1 text-[15px] font-semibold text-white">
              What should change in Beat {pendingRecreateBeat.id}?
            </h2>
            <p className="mt-1 text-[12px] leading-relaxed text-white/55">
              Only Beat {pendingRecreateBeat.id} ({pendingRecreateBeat.duration}s) re-renders on{' '}
              {`${videoEngineDisplayName(videoEngine)} ${videoResolutionDisplayLabel(videoResolution)}`}.
              Previous versions stay saved for instant 0⚡ Undo.
            </p>
            <textarea
              autoFocus
              value={recreateInstructions}
              onChange={(e) => setRecreateInstructions(e.target.value)}
              rows={4}
              placeholder='Example: "Make the lighting darker and pause before speaking."'
              className="mt-4 w-full resize-y rounded-xl border border-white/[0.1] bg-[#0A0B0E] p-3 text-[13px] leading-relaxed text-white outline-none focus:border-white/25"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingRecreateBeat(null)}
                className="min-h-[40px] rounded-xl border border-white/[0.1] px-4 text-[13px] font-medium text-white/70 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!recreateInstructions.trim() || busy}
                onClick={confirmRecreateBeat}
                className="min-h-[40px] rounded-xl bg-[#D5FF40] px-4 text-[13px] font-bold text-[#0A0B0E] hover:brightness-105 cursor-pointer disabled:opacity-40"
              >
                Redo beat {pendingRecreateBeat.id}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );

  if (embedded) return workspaceView;
  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-[#0A0B0E] text-white">
      {workspaceView}
    </div>
  );
}
