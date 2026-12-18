import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MAX_STORED_FILES_PER_BEAT,
  TEMPLATES,
  estimateProjectShortsCost,
  estimateSingleBeatShortsCost,
  isMagi2Engine,
  normalizeVideoEngine,
  videoEngineDisplayName,
  pruneBeatVersionFiles,
  resolveVoiceTempoWpm,
  computeStoryVoiceSeed,
} from '../stylesHelpers';

export const COST_CONFIRM_SKIP_KEY = 'zerolens.pipeline-c.skip-confirm-under-30.v1';

export function mapPipelineStageToPanelStage(pipelineStage = '', status = '') {
  const raw = String(pipelineStage || status || '').toLowerCase();
  if (raw === 'complete' || raw === 'voice') return 'video';
  if (raw === 'motion') return 'shots';
  if (raw === 'character' || raw === 'keyframes') return 'look';
  return 'plan';
}

export function mapPanelStageToBoardTab(panelStage = 'plan') {
  if (panelStage === 'look') return 'Cast';
  if (panelStage === 'shots') return 'Scenes';
  if (panelStage === 'video') return 'Cuts';
  return 'Script';
}

/**
 * Parses natural chat edit prompts targeting a specific beat/scene/shot, e.g.
 * "make beat 3 darker", "scene 2 camera zoom in", "redo shot #4 with warm light".
 */
export function parseBeatEditIntent(rawText = '', beatCount = 0) {
  const text = String(rawText || '').trim();
  if (!text || beatCount <= 0) return null;
  const match = text.match(/\b(?:beat|scene|shot|clip|part)\s*#?\s*(\d{1,2})\b/i);
  if (!match) return null;
  const beatNum = parseInt(match[1], 10);
  if (!Number.isFinite(beatNum) || beatNum < 1 || beatNum > beatCount) return null;
  return {
    beatNumber: beatNum,
    instruction: text,
  };
}

/**
 * Instant client-side input classifier for the "Understood as" card,
 * paired with server verification via POST /api/ugc/pipeline-c/classify.
 */
export function buildInitialUnderstoodSummary({
  rawText = '',
  attachedScript = '',
  scriptMode = 'script',
  hasVoiceAudio = false,
  voiceName = '',
  voiceDurationSec = 0,
  audioRoleOverride = null,
  hasProductPhoto = false,
  productName = '',
  hasStoryboardImage = false,
  storyboardImageName = '',
  uploadedRefCount = 0,
  templateId = null,
  studioMode = 'auto',
  videoEngine = 'muse-video-2',
  resolution = '720p',
  aspectRatio = '9:16',
  durationLabel = '10 sec',
}) {
  const trimmed = String(rawText || '').trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const looksLikeStoryboardText = /(?:^|\n)\s*(?:scene|shot|panel|beat)\s*\d+\s*[:-]/i.test(trimmed);
  const looksLikeFullScript = Boolean(
    attachedScript ||
    (words >= 18 && /[.!?]["')\]]?\s+[A-Z]|[\n\r]/.test(trimmed))
  );

  const audioRole = hasVoiceAudio ? (audioRoleOverride || 'voice') : 'none';
  let contentKind = 'topic';
  if (attachedScript && scriptMode === 'storyboard') contentKind = 'storyboard';
  else if (hasStoryboardImage || looksLikeStoryboardText) contentKind = 'storyboard';
  else if (attachedScript || looksLikeFullScript) contentKind = 'script';
  else if (hasVoiceAudio && !trimmed) contentKind = 'audio_only';

  const estScriptSec = (attachedScript || trimmed)
    ? Math.min(60, Math.max(5, Math.ceil(((attachedScript || trimmed).split(/\s+/).filter(Boolean).length / 145) * 60)))
    : 0;
  const parsedSettingSec = parseInt(durationLabel, 10) || 10;
  const resolvedDurationSec = hasVoiceAudio && voiceDurationSec > 0
    ? Math.min(60, Math.max(4, Math.round(voiceDurationSec)))
    : parsedSettingSec;

  const detectedItems = [];
  if (contentKind === 'storyboard') {
    detectedItems.push({ icon: 'board', label: hasStoryboardImage ? `Storyboard (${storyboardImageName || 'image'})` : 'Storyboard' });
  } else if (contentKind === 'script') {
    detectedItems.push({ icon: 'script', label: `Script (~${estScriptSec || resolvedDurationSec}s)` });
  } else if (trimmed) {
    detectedItems.push({ icon: 'topic', label: 'Topic prompt' });
  }
  if (hasVoiceAudio) {
    const durTag = voiceDurationSec > 0 ? ` (${Math.round(voiceDurationSec)}s)` : '';
    const roleLabel = audioRole === 'music' ? 'Music track' : audioRole === 'sfx' ? 'SFX audio' : 'Voiceover';
    detectedItems.push({ icon: 'audio', label: `${roleLabel}${durTag}`, name: voiceName });
  }
  if (hasProductPhoto) {
    detectedItems.push({ icon: 'product', label: '1 product photo', name: productName });
  }
  if (uploadedRefCount > 0) {
    detectedItems.push({ icon: 'image', label: `${uploadedRefCount} ref image${uploadedRefCount > 1 ? 's' : ''}` });
  }

  const templateObj = TEMPLATES.find((t) => t.id === templateId);
  const estimatedShorts = estimateProjectShortsCost({
    durationSec: resolvedDurationSec,
    mode: studioMode,
    engine: videoEngine,
    resolution,
    templateId,
  });

  const ambiguous = !templateId && detectedItems.length === 0;

  return {
    contentKind,
    audioRole,
    detectedItems,
    resolvedDurationSec,
    aspectRatio,
    resolution,
    templateId,
    templateName: templateObj?.name || 'No Template',
    studioMode,
    videoEngine: normalizeVideoEngine(videoEngine),
    engineLabel: videoEngineDisplayName(videoEngine),
    estimatedShorts,
    confidence: ambiguous ? 'low' : 'high',
  };
}

/**
 * Hydrates messages[] and videoVersions[] from legacy workspace history/assets
 * when opening older saved stories so nothing is ever blank.
 */
export function synthesizeLegacyMessagesAndVersions(workspace = {}, storyAssets = []) {
  const existingMessages = Array.isArray(workspace.messages) ? workspace.messages : [];
  const existingVideos = Array.isArray(workspace.videoVersions) ? workspace.videoVersions : [];

  const finalVideos = storyAssets
    .filter((a) => a.kind === 'Videos' && (a.finalCut || String(a.badge || '').startsWith('FINAL CUT')))
    .reverse();
  const fallbackVideos = finalVideos.length
    ? finalVideos
    : storyAssets.filter((a) => a.kind === 'Videos' && a.assetRole !== 'omni-segment').slice(0, 1);

  const videoVersions = existingVideos.length
    ? existingVideos
    : fallbackVideos.map((vid, idx) => ({
        version: idx + 1,
        id: vid.id || `video-v${idx + 1}`,
        url: vid.url,
        durationSec: Number(vid.duration || workspace.totalDuration) || 10,
        title: vid.title || workspace.topic || `Video v${idx + 1}`,
        createdAt: vid.createdAt || new Date().toISOString(),
        beatVersionIds: [],
      }));

  if (existingMessages.length > 0) {
    return { messages: existingMessages, videoVersions };
  }

  const hydrated = [];
  if (workspace.topic || workspace.script) {
    hydrated.push({
      id: `legacy-user-${workspace.activeStoryId || '1'}`,
      role: 'user',
      text: workspace.topic || 'Saved story project',
      createdAt: workspace.updatedAt || new Date().toISOString(),
      attachments: [],
      cards: [],
    });
  }
  const beats = Array.isArray(workspace.beats) ? workspace.beats : (Array.isArray(workspace.manualDraft?.beats) ? workspace.manualDraft.beats : []);
  if (beats.length > 0) {
    const cards = [
      {
        id: `legacy-plan-${workspace.activeStoryId || '1'}`,
        type: 'plan_ready',
        beatCount: beats.length,
        durationSec: Number(workspace.totalDuration) || 10,
        stage: 'plan',
      },
    ];
    const lookCount = storyAssets.filter((a) => a.kind === 'Images' && a.badge !== 'UPLOADED').length;
    if (lookCount > 0) {
      cards.push({
        id: `legacy-look-${workspace.activeStoryId || '1'}`,
        type: 'look_ready',
        imageCount: lookCount,
        awaitingApproval: Boolean(workspace.manualDraft && workspace.status === 'draft'),
        stage: 'look',
      });
    }
    if (videoVersions.length > 0) {
      const latest = videoVersions[videoVersions.length - 1];
      cards.push({
        id: `legacy-video-${workspace.activeStoryId || '1'}`,
        type: 'video_ready',
        version: latest.version,
        durationSec: latest.durationSec,
        url: latest.url,
        stage: 'video',
      });
    }
    hydrated.push({
      id: `legacy-ai-${workspace.activeStoryId || '1'}`,
      role: 'assistant',
      text: '',
      createdAt: workspace.updatedAt || new Date().toISOString(),
      attachments: [],
      cards,
    });
  }
  return { messages: hydrated, videoVersions };
}

export function useStudioProject({
  workspace,
  updateWorkspace,
  readWorkspace,
  assets,
  beats,
  characters,
  selectedTemplate,
  studioMode,
  videoEngine,
  videoResolution,
  videoAspectRatio,
  duration,
  z3dVoice,
  z3dVoiceEnabled,
  voiceMode,
  soundEffectsEnabled,
  busy,
  recreatingBeatId,
}) {
  const [activeStage, setActiveStageState] = useState('plan');
  const [panelOpen, setPanelOpen] = useState(() =>
    Boolean((beats && beats.length > 0) || workspace?.manualDraft || workspace?.status === 'complete')
  );
  const [mobileSheetSnap, setMobileSheetSnap] = useState('closed'); // 'closed' | 'peek' | 'full'
  const [chatsDrawerOpen, setChatsDrawerOpen] = useState(false);
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);
  const [skipConfirmUnder30, setSkipConfirmUnder30State] = useState(() => {
    try {
      return localStorage.getItem(COST_CONFIRM_SKIP_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const setSkipConfirmUnder30 = useCallback((nextVal) => {
    const bool = Boolean(nextVal);
    setSkipConfirmUnder30State(bool);
    try {
      localStorage.setItem(COST_CONFIRM_SKIP_KEY, bool ? 'true' : 'false');
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const prevStoryIdRef = useRef(workspace?.activeStoryId || null);
  const prevHasWorkRef = useRef(false);

  // Automatically sync active panel stage and auto-open ONLY on story switch or when work starts
  useEffect(() => {
    const currentStoryId = workspace?.activeStoryId || null;
    const hasWork = Boolean(
      busy ||
        (beats && beats.length > 0) ||
        (assets && assets.some((a) => a?.kind === 'Images' || a?.kind === 'Videos')) ||
        workspace?.manualDraft ||
        workspace?.status === 'complete'
    );

    if (currentStoryId !== prevStoryIdRef.current) {
      prevStoryIdRef.current = currentStoryId;
      setPanelOpen(hasWork);
    } else if (hasWork && !prevHasWorkRef.current) {
      setPanelOpen(true);
    }
    prevHasWorkRef.current = hasWork;

    if (!workspace?.pipelineStage && !workspace?.status) return;
    if (busy) {
      setActiveStageState(mapPipelineStageToPanelStage(workspace.pipelineStage, workspace.status));
    } else if (workspace.status === 'complete') {
      setActiveStageState('video');
    } else if (workspace.manualDraft && workspace.pipelineStage === 'keyframes') {
      setActiveStageState('look');
    } else if ((!beats || beats.length === 0) && assets && assets.some((a) => a?.kind === 'Images')) {
      setActiveStageState('look');
    }
  }, [busy, beats, assets, workspace?.activeStoryId, workspace?.pipelineStage, workspace?.status, workspace?.manualDraft]);

  const openPanelAtStage = useCallback((stage = 'plan', { mobileSnap = 'full' } = {}) => {
    const validStage = ['plan', 'look', 'shots', 'video'].includes(stage) ? stage : 'plan';
    setActiveStageState(validStage);
    setPanelOpen(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileSheetSnap(mobileSnap);
    }
  }, []);

  const storyAssets = useMemo(() => {
    if (!workspace?.activeStoryId) return assets || [];
    return (assets || []).filter((a) => !a.storyId || a.storyId === workspace.activeStoryId);
  }, [assets, workspace?.activeStoryId]);

  const { messages, videoVersions } = useMemo(
    () => synthesizeLegacyMessagesAndVersions(workspace, storyAssets),
    [workspace, storyAssets]
  );

  const activeVideo = useMemo(() => {
    if (!videoVersions.length) return null;
    if (workspace?.activeVideoVersion) {
      const match = videoVersions.find((v) => v.version === workspace.activeVideoVersion || v.id === workspace.activeVideoVersion);
      if (match) return match;
    }
    return videoVersions[videoVersions.length - 1];
  }, [videoVersions, workspace?.activeVideoVersion]);

  const lookAssets = useMemo(
    () => storyAssets.filter((a) => a.kind === 'Images'),
    [storyAssets]
  );

  const enrichedBeats = useMemo(() => {
    const planFallbackScenes = Array.isArray(workspace?.plan?.scenes) && workspace.plan.scenes.length
      ? workspace.plan.scenes
      : Array.isArray(workspace?.plan?.beats)
        ? workspace.plan.beats
        : [];
    const rawBeats = Array.isArray(beats) && beats.length
      ? beats
      : Array.isArray(workspace?.manualDraft?.beats) && workspace.manualDraft.beats.length
        ? workspace.manualDraft.beats
        : planFallbackScenes;
    const beatVersionsMap = workspace?.beatVersions || {};
    const stage = String(workspace?.pipelineStage || workspace?.status || '').toLowerCase();

    const segmentVideoAssets = storyAssets
      .filter((a) => a.kind === 'Videos' && !a.finalCut && Boolean(a.url))
      .sort((a, b) => (Number(a.clipIndex) || 0) - (Number(b.clipIndex) || 0));

    return rawBeats.map((beat, idx) => {
      const beatId = beat.id ?? beat.beatId ?? idx + 1;
      const key = String(beatId);
      const versions = Array.isArray(beatVersionsMap[key]) ? beatVersionsMap[key] : [];
      let matchingClip = storyAssets.find(
        (a) =>
          a.kind === 'Videos' &&
          !a.finalCut &&
          (String(a.beatId) === key || (Array.isArray(a.beatIds) && a.beatIds.map(String).includes(key)))
      );
      if (!matchingClip && segmentVideoAssets.length > 0 && (stage === 'voice' || workspace?.status === 'complete')) {
        const mappedClipIdx = Math.min(
          segmentVideoAssets.length - 1,
          Math.floor((idx / Math.max(1, rawBeats.length)) * segmentVideoAssets.length),
        );
        matchingClip = segmentVideoAssets[mappedClipIdx] || null;
      } else if (!matchingClip) {
        matchingClip = storyAssets.find(
          (a) => a.kind === 'Videos' && !a.finalCut && a.clipIndex === idx + 1
        ) || null;
      }
      const matchingKeyframe = storyAssets.find(
        (a) => a.kind === 'Images' && a.assetRole === 'keyframe' && String(a.beatId) === key
      ) || storyAssets.find(
        (a) =>
          a.kind === 'Images' &&
          (String(a.title || '').includes(`Beat ${beatId}`) ||
            String(a.title || '').includes(`Scene ${beatId}`) ||
            String(a.badge || '').toUpperCase().includes('KEYFRAME') && String(a.beatId || '') === key)
      );

      const activeVer = versions.find((v) => v.active) || versions[versions.length - 1] || null;
      const videoUrl = activeVer?.videoUrl || matchingClip?.url || null;
      const keyframeUrl = activeVer?.keyframeUrl || matchingKeyframe?.url || null;

      let status = 'waiting';
      if (recreatingBeatId && String(recreatingBeatId) === key) {
        status = 'making';
      } else if (beat.status === 'failed' || workspace?.failedBeatId === beatId) {
        status = 'failed';
      } else if (videoUrl || workspace?.status === 'complete') {
        status = 'ready';
      } else if (busy && stage === 'motion') {
        const firstUnreadyIdx = rawBeats.findIndex((b, bIdx) => {
          const bKey = String(b.id ?? b.beatId ?? bIdx + 1);
          return !storyAssets.some(
            (a) =>
              a.kind === 'Videos' &&
              !a.finalCut &&
              (String(a.beatId) === bKey || (Array.isArray(a.beatIds) && a.beatIds.map(String).includes(bKey)) || a.clipIndex === bIdx + 1)
          );
        });
        status = firstUnreadyIdx === idx ? 'making' : 'waiting';
      } else if (workspace?.status === 'error' && stage === 'motion' && !videoUrl) {
        const firstFailedIdx = rawBeats.findIndex((b, bIdx) => {
          const bKey = String(b.id ?? b.beatId ?? bIdx + 1);
          return !storyAssets.some(
            (a) =>
              a.kind === 'Videos' &&
              !a.finalCut &&
              (String(a.beatId) === bKey || (Array.isArray(a.beatIds) && a.beatIds.map(String).includes(bKey)) || a.clipIndex === bIdx + 1)
          );
        });
        if (firstFailedIdx === idx) status = 'failed';
      }

      const durSec = Number(beat.duration || (Number(beat.endSec) - Number(beat.startSec))) || 5;
      const redoShortsCost = estimateSingleBeatShortsCost({
        durationSec: durSec,
        mode: studioMode,
        engine: videoEngine,
        resolution: videoResolution,
        templateId: selectedTemplate,
      });

      return {
        ...beat,
        id: beatId,
        index: idx,
        durationSec: durSec,
        status,
        videoUrl,
        keyframeUrl,
        versions,
        activeVersionNumber: activeVer?.version || (videoUrl ? 1 : 0),
        canUndo: versions.filter((v) => !v.filesPruned && (v.videoUrl || v.keyframeUrl)).length > 1,
        redoShortsCost,
      };
    });
  }, [beats, workspace, storyAssets, recreatingBeatId, busy, studioMode, videoEngine, videoResolution, selectedTemplate]);

  const appendChatMessage = useCallback((message) => {
    const current = readWorkspace();
    const existing = Array.isArray(current.messages)
      ? current.messages
      : synthesizeLegacyMessagesAndVersions(current, current.assets || []).messages;
    const nextMsg = {
      id: message.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: message.role || 'user',
      text: message.text || '',
      createdAt: message.createdAt || new Date().toISOString(),
      attachments: Array.isArray(message.attachments) ? message.attachments : [],
      cards: Array.isArray(message.cards) ? message.cards : [],
    };
    updateWorkspace({ messages: [...existing, nextMsg] });
    return nextMsg.id;
  }, [readWorkspace, updateWorkspace]);

  const upsertAssistantCard = useCallback((card, { replaceType = false } = {}) => {
    const current = readWorkspace();
    const existing = Array.isArray(current.messages)
      ? [...current.messages]
      : [...synthesizeLegacyMessagesAndVersions(current, current.assets || []).messages];
    const nextCard = {
      id: card.id || `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      ...card,
    };

    if (replaceType) {
      for (let i = existing.length - 1; i >= 0; i -= 1) {
        const msg = existing[i];
        if (msg.role !== 'assistant' || !Array.isArray(msg.cards)) continue;
        const cardIdx = msg.cards.findIndex((c) => c.type === nextCard.type && (!nextCard.beatId || c.beatId === nextCard.beatId));
        if (cardIdx >= 0) {
          const updatedCards = [...msg.cards];
          updatedCards[cardIdx] = { ...updatedCards[cardIdx], ...nextCard };
          existing[i] = { ...msg, cards: updatedCards };
          updateWorkspace({ messages: existing });
          return nextCard.id;
        }
      }
    }

    existing.push({
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: 'assistant',
      text: '',
      createdAt: new Date().toISOString(),
      attachments: [],
      cards: [nextCard],
    });
    updateWorkspace({ messages: existing });
    return nextCard.id;
  }, [readWorkspace, updateWorkspace]);

  const updateCardById = useCallback((cardId, patch) => {
    const current = readWorkspace();
    const existing = Array.isArray(current.messages) ? [...current.messages] : [];
    let changed = false;
    const next = existing.map((msg) => {
      if (!Array.isArray(msg.cards)) return msg;
      const hasTarget = msg.cards.some((c) => c.id === cardId);
      if (!hasTarget) return msg;
      changed = true;
      return {
        ...msg,
        cards: msg.cards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)),
      };
    });
    if (changed) updateWorkspace({ messages: next });
  }, [readWorkspace, updateWorkspace]);

  const recordBeatVersion = useCallback(({ beatId, videoUrl, keyframeUrl, instruction = '', priorVideoUrl = null, priorKeyframeUrl = null }) => {
    const current = readWorkspace();
    const key = String(beatId);
    const map = { ...(current.beatVersions || {}) };
    let list = Array.isArray(map[key]) ? [...map[key]] : [];
    // Seed v1 from prior URLs if this is the first edit on this beat
    if (list.length === 0 && (priorVideoUrl || priorKeyframeUrl)) {
      list.push({
        id: `bv-${key}-1`,
        version: 1,
        videoUrl: priorVideoUrl || null,
        keyframeUrl: priorKeyframeUrl || null,
        instruction: 'Initial render',
        createdAt: new Date().toISOString(),
        active: false,
      });
    } else {
      list = list.map((v) => ({ ...v, active: false }));
    }
    const nextVerNum = (list[list.length - 1]?.version || 0) + 1;
    const newEntry = {
      id: `bv-${key}-${nextVerNum}`,
      version: nextVerNum,
      videoUrl: videoUrl || null,
      keyframeUrl: keyframeUrl || null,
      instruction,
      createdAt: new Date().toISOString(),
      active: true,
    };
    list.push(newEntry);
    map[key] = list;
    const pruned = pruneBeatVersionFiles(map);
    updateWorkspace({ beatVersions: pruned });
    return newEntry;
  }, [readWorkspace, updateWorkspace]);

  /**
   * Instant, 0-Shorts Undo: points beat back to its previous stored version
   * (within MAX_STORED_FILES_PER_BEAT) and updates activeVideoVersion if available.
   */
  const undoBeatEdit = useCallback((beatId, cardId = null) => {
    const current = readWorkspace();
    const key = String(beatId);
    const map = { ...(current.beatVersions || {}) };
    const list = Array.isArray(map[key]) ? [...map[key]] : [];
    if (list.length < 2) return false;
    const activeIdx = list.findIndex((v) => v.active);
    const targetIdx = activeIdx > 0 ? activeIdx - 1 : list.length - 2;
    const targetVer = list[targetIdx];
    if (!targetVer || targetVer.filesPruned || (!targetVer.videoUrl && !targetVer.keyframeUrl)) {
      return false;
    }
    map[key] = list.map((v, idx) => ({ ...v, active: idx === targetIdx }));

    // Also restore previous videoVersion if there are multiple full video versions
    const vidVers = Array.isArray(current.videoVersions) ? current.videoVersions : [];
    let nextActiveVidVer = current.activeVideoVersion || null;
    if (vidVers.length >= 2) {
      const currentVidIdx = vidVers.findIndex((vv) => vv.version === current.activeVideoVersion);
      const prevVid = currentVidIdx > 0 ? vidVers[currentVidIdx - 1] : vidVers[vidVers.length - 2];
      if (prevVid?.url) nextActiveVidVer = prevVid.version;
    }

    const patch = {
      beatVersions: map,
      ...(nextActiveVidVer ? { activeVideoVersion: nextActiveVidVer } : {}),
      stageMessage: `Undid Beat ${beatId} edit — restored v${targetVer.version} instantly (0⚡).`,
    };
    updateWorkspace(patch);
    if (cardId) {
      updateCardById(cardId, { undone: true, restoredVersion: targetVer.version });
    }
    return true;
  }, [readWorkspace, updateWorkspace, updateCardById]);

  const recordVideoVersion = useCallback(({ url, durationSec, title, beatVersionIds = [] }) => {
    if (!url) return null;
    const current = readWorkspace();
    const existing = Array.isArray(current.videoVersions)
      ? [...current.videoVersions]
      : [...synthesizeLegacyMessagesAndVersions(current, current.assets || []).videoVersions];
    if (existing.some((v) => v.url === url)) {
      const found = existing.find((v) => v.url === url);
      updateWorkspace({ activeVideoVersion: found.version });
      return found;
    }
    const nextNum = (existing[existing.length - 1]?.version || 0) + 1;
    const entry = {
      id: `video-v${nextNum}-${Date.now()}`,
      version: nextNum,
      url,
      durationSec: Number(durationSec || current.totalDuration) || 10,
      title: title || current.topic || `Video v${nextNum}`,
      beatVersionIds,
      createdAt: new Date().toISOString(),
    };
    const nextList = [...existing, entry];
    updateWorkspace({
      videoVersions: nextList,
      activeVideoVersion: entry.version,
    });
    return entry;
  }, [readWorkspace, updateWorkspace]);

  const selectVideoVersion = useCallback((versionNumber) => {
    updateWorkspace({ activeVideoVersion: versionNumber });
  }, [updateWorkspace]);

  const enqueueEdit = useCallback((editItem) => {
    const current = readWorkspace();
    const queue = Array.isArray(current.queuedEdits) ? [...current.queuedEdits] : [];
    const entry = {
      id: editItem.id || `qedit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      ...editItem,
    };
    updateWorkspace({ queuedEdits: [...queue, entry] });
    return entry;
  }, [readWorkspace, updateWorkspace]);

  const cancelQueuedEdit = useCallback((queueId, cardId = null) => {
    const current = readWorkspace();
    const queue = (Array.isArray(current.queuedEdits) ? current.queuedEdits : []).filter((item) => item.id !== queueId);
    updateWorkspace({ queuedEdits: queue });
    if (cardId) updateCardById(cardId, { cancelled: true });
  }, [readWorkspace, updateWorkspace, updateCardById]);

  const shiftQueuedEdit = useCallback(() => {
    const current = readWorkspace();
    const queue = Array.isArray(current.queuedEdits) ? [...current.queuedEdits] : [];
    if (!queue.length) return null;
    const [first, ...rest] = queue;
    updateWorkspace({ queuedEdits: rest });
    return first;
  }, [readWorkspace, updateWorkspace]);

  const settings = useMemo(() => ({
    template: selectedTemplate,
    templateName: TEMPLATES.find((t) => t.id === selectedTemplate)?.name || 'No Template',
    mode: studioMode,
    engine: normalizeVideoEngine(videoEngine),
    engineLabel: videoEngineDisplayName(videoEngine),
    resolution: videoResolution,
    durationSec: parseInt(duration, 10) || Number(workspace?.totalDuration) || 10,
    durationLabel: duration,
    ratio: videoAspectRatio,
    soundEffectsEnabled,
    voice: {
      mode: isMagi2Engine(videoEngine) ? 'uploaded_only' : voiceMode,
      preset: z3dVoice,
      enabled: isMagi2Engine(videoEngine) ? Boolean(workspace?.voiceReferenceUrl) : z3dVoiceEnabled,
      wpm: resolveVoiceTempoWpm(z3dVoice),
      seed: computeStoryVoiceSeed(workspace?.activeStoryId, z3dVoice),
    },
  }), [
    selectedTemplate,
    studioMode,
    videoEngine,
    videoResolution,
    duration,
    workspace?.totalDuration,
    videoAspectRatio,
    soundEffectsEnabled,
    voiceMode,
    z3dVoice,
    z3dVoiceEnabled,
    workspace?.voiceReferenceUrl,
    workspace?.activeStoryId,
  ]);

  const project = useMemo(() => ({
    id: workspace?.activeStoryId || null,
    title: workspace?.topic || workspace?.plan?.title || 'New Chat',
    status: workspace?.status || 'idle',
    pipelineStage: workspace?.pipelineStage || 'idle',
    stageMessage: workspace?.stageMessage || '',
    error: workspace?.error || '',
    settings,
    plan: {
      raw: workspace?.plan || null,
      script: workspace?.script || workspace?.manualDraft?.script || '',
      storyArc: workspace?.storyArc || workspace?.manualDraft?.storyArc || '',
      totalDuration: Number(workspace?.totalDuration) || settings.durationSec,
      voiceReferenceUrl: workspace?.voiceReferenceUrl || null,
      voiceReferenceFileName: workspace?.voiceReferenceFileName || null,
      audioRoleOverride: workspace?.audioRoleOverride || null,
    },
    characters: characters || [],
    lookAssets,
    beats: enrichedBeats,
    videoVersions,
    currentVideo: activeVideo,
    messages,
    queuedEdits: Array.isArray(workspace?.queuedEdits) ? workspace.queuedEdits : [],
    hasExistingShots: enrichedBeats.some((b) => b.status === 'ready' || Boolean(b.videoUrl)),
  }), [
    workspace,
    settings,
    characters,
    lookAssets,
    enrichedBeats,
    videoVersions,
    activeVideo,
    messages,
  ]);

  return {
    project,
    activeStage,
    setActiveStage: setActiveStageState,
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
    recordBeatVersion,
    undoBeatEdit,
    recordVideoVersion,
    selectVideoVersion,
    enqueueEdit,
    cancelQueuedEdit,
    shiftQueuedEdit,
    MAX_STORED_FILES_PER_BEAT,
  };
}

