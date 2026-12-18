import { continuityInputs, usesSceneKeyframes, retrySource, matchesRender, previousClipHandoff } from '../filmWorkflow.js';
import { chatContext } from './chatContext.js';
import { resolveReferenceRoles } from './referenceRoles.js';
import { getApiUrl } from '../../../config/apiConfig';
import { supabase } from '../../../lib/supabase';
import { reportCortexSignal } from '../../../utils/cortexClient';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';
import { VOICE_OPTIONS } from '../../ZeroEdits/types';
import { getCinemaVideoGenerationMaxDuration } from '../../../config/cinemaVideoEngines.js';
import {
  STUDIO_MODE_KEY,
  AUTO_MODE_KEY,
  AGENT_MODE_KEY,
  TEMPLATES,
  normalizeTemplateId,
  normalizeVideoEngine,
  isMayaEngine,
  isMagi2Engine,
  isHappyWanVideoModel,
  sanitizeEngineResolution,
  videoEngineDisplayName,
  videoResolutionDisplayLabel,
  getTemplateById,
  isCustomTemplate,
  isLiveActionTemplate,
  resolveCollageColorFieldForBeat,
  createFlatPaperColorFieldDataUrl,
  buildClientClipIdempotencyKey,
  rewordPromptForSafetyClient,
  computeStoryVoiceSeed,
  resolveGooglePrebuiltVoice,
  resolveVoiceTempoWpm,
  runMagi2PipelineClip,
  runMayaPipelineClip,
  beatDurationsFor,
  agentBeatDurationsFor,
  isValidBeatSchedule,
  timedDurationsFromPlan,
  planStory,
  waitForExport,
  readWorkspace,
} from '../stylesHelpers';

export function createStylesProductionActions(ctxRef) {
  const runProduction = async (rawTopic, options = {}) => {
    const {
      workspace, selectedTemplate, autoMode, agentMode, isAdmin, keyframeMode, videoEngine, duration, setDuration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, voiceMode, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, z3dVoiceoverDuration, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, setAgentMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const effectiveKeyframeMode = options.keyframeMode || (isAdmin ? keyframeMode : 'auto') || 'auto';
    const isAgentMode = options.agentMode !== undefined ? Boolean(options.agentMode) : Boolean(agentMode);
    const existingManualDraft = options.retryProject || options.planOnly === false ? null : readWorkspace().manualDraft;
    const refinementNote = String(rawTopic || '').trim();
    const isVisualDirection = /character|cast|face|hair|wardrobe|clothing|clothes|outfit|shirt|jacket|eyes|skin|beard|glasses|appearance|location|visual|image|photo|portrait|reference|look|color|lighting|set design/i.test(refinementNote);
    if (!autoMode && !isAgentMode && existingManualDraft?.stage === 'script_ready' && isVisualDirection && !options.plan && !options.planOnly) {
      const visualNotes = [existingManualDraft.visualNotes, refinementNote].filter(Boolean).join('\n');
      updateWorkspace({ manualDraft: { ...existingManualDraft, visualNotes }, stageMessage: 'Visual direction saved. Add more notes or create the character sheets when ready.' });
      return;
    }
    const isVisualRefinement = !autoMode && !isAgentMode && existingManualDraft?.stage === 'references_ready' && isVisualDirection;
    if (isVisualRefinement && !options.plan && !options.planOnly) {
      options = {
        ...options,
        topic: existingManualDraft.topic,
        plan: existingManualDraft.plan,
        modelUsed: existingManualDraft.modelUsed,
        stopAfterReferences: true,
        storyId: existingManualDraft.storyId,
        totalDuration: existingManualDraft.totalDuration,
        durations: existingManualDraft.durations,
        templateId: existingManualDraft.templateId,
        voice: existingManualDraft.voice,
        voiceEnabled: existingManualDraft.voiceEnabled,
        soundEffectsEnabled: existingManualDraft.soundEffectsEnabled,
        visualNotes: [existingManualDraft.visualNotes, refinementNote].filter(Boolean).join('\n'),
      };
    } else if (!autoMode && !isAgentMode && existingManualDraft && !options.plan && !options.planOnly && !options.stopAfterReferences) {
      const revisionNote = refinementNote;
      options = {
        ...options,
        topic: existingManualDraft.topic,
        plannerInput: `Original brief: ${existingManualDraft.topic}\nCurrent script draft:\n${existingManualDraft.script}\n\nUser revision request:\n${revisionNote}\n\nRevise the script and timed scene plan to follow the user's request. Keep the same selected template and duration.`,
        planOnly: true,
        storyId: existingManualDraft.storyId,
        totalDuration: existingManualDraft.totalDuration,
        durations: existingManualDraft.durations,
        templateId: existingManualDraft.templateId,
        voice: existingManualDraft.voice,
        voiceEnabled: existingManualDraft.voiceEnabled,
        soundEffectsEnabled: existingManualDraft.soundEffectsEnabled,
        userOverrides: { ...(options.userOverrides || {}), sourceTopic: existingManualDraft.topic, revisionRequest: revisionNote },
      };
    }
    if (isAgentMode) {
      options.planOnly = false;
      options.stopAfterReferences = false;
    } else if (options.planOnly === undefined) {
      options.planOnly = !autoMode && !options.plan && !options.stopAfterReferences;
    }
    const topic = String(options.topic || rawTopic || '').trim();
    const plannerInput = String(options.plannerInput || rawTopic || topic).trim();
    if (!topic || busyRef.current) return;
    if (!ensureSignedInOrRedirect()) return;
    busyRef.current = true;
    stopRequestedRef.current = false;
    const productionController = new AbortController();
    productionAbortRef.current = productionController;
    const throwIfStopped = () => {
      if (stopRequestedRef.current || productionController.signal.aborted) {
        throw new DOMException('Generation stopped by user.', 'AbortError');
      }
    };
    let total = Math.max(3, Math.min(60, Number(options.totalDuration) || parseInt(duration, 10) || 10));
    let durations = Array.isArray(options.durations) ? options.durations : [];
    const planDurations = timedDurationsFromPlan(options.plan);
    const planTotal = planDurations.reduce((sum, value) => sum + Number(value || 0), 0);
    if (options.plan && isValidBeatSchedule(planDurations, planTotal)) {
      // The saved plan is the recovery source of truth; don't pair it with stale UI timing state.
      total = Math.max(3, Math.min(60, planTotal));
      durations = planDurations;
    } else if (!isValidBeatSchedule(durations, total)) {
      durations = isAgentMode ? agentBeatDurationsFor(total) : beatDurationsFor(total);
    }
    const lockContinuity = readWorkspace().continuityLocked !== false;
    const activeTemplate = options.templateId !== undefined ? normalizeTemplateId(options.templateId) : normalizeTemplateId(selectedTemplate);
    const isCustomMode = isCustomTemplate(activeTemplate);
    const directsFilm = isCustomMode || isAgentMode;
    const liveAction = isLiveActionTemplate(activeTemplate);
    const currentWorkspace = readWorkspace();
    const isContinuingSameChat = Boolean(options.storyId || currentWorkspace.activeStoryId);
    const storyId = options.storyId || (isContinuingSameChat && currentWorkspace.activeStoryId ? currentWorkspace.activeStoryId : `pipeline-c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    setBoardTab('Workflow');
    setSelected(null);
    const priorChat = options.userOverrides?.priorChat ?? chatContext(currentWorkspace, storyId, plannerInput);
    const activeAspectRatio = options.aspectRatio || videoAspectRatio || '9:16';
    const activeVideoEngine = normalizeVideoEngine(options.videoEngine || videoEngine || currentWorkspace.videoEngine);
    const useMaya = isMayaEngine(activeVideoEngine);
    const useMagi2 = isMagi2Engine(activeVideoEngine);
    const useHappyWan = isHappyWanVideoModel(activeVideoEngine);
    const activeResolution = sanitizeEngineResolution(activeVideoEngine, options.resolution || videoResolution || '720p');
    const activeResLabel = videoResolutionDisplayLabel(activeResolution);
    const plannedSettings = options.plan?.generationConfig;
    if (plannedSettings && !options.preservePlanOnEngineChange && (plannedSettings.videoEngine !== activeVideoEngine || plannedSettings.resolution !== activeResolution)) {
      // Keep the existing storyboard plan and references while re-bucketing beats to the newly selected model's clip cap.
      options = {
        ...options,
        reuseReferences: true,
        plan: {
          ...options.plan,
          renderId: crypto.randomUUID(),
          generationConfig: {
            videoEngine: activeVideoEngine,
            resolution: activeResolution,
            maxClipDurationSec: getCinemaVideoGenerationMaxDuration(activeVideoEngine, activeResolution),
          },
        },
      };
    }
    const recoveryOptions = {
      topic,
      plannerInput,
      storyId,
      totalDuration: total,
      durations,
      templateId: activeTemplate,
      videoEngine: activeVideoEngine,
      aspectRatio: activeAspectRatio,
      resolution: activeResolution,
      voice: options.voice || z3dVoice,
      voiceMode: options.voiceMode || voiceMode,
      voiceEnabled: !useMagi2 && (options.voiceEnabled !== false) || Boolean(options.voiceoverFile || options.voiceReferenceUrl || readWorkspace().voiceReferenceUrl),
      voiceReferenceUrl: options.voiceReferenceUrl || readWorkspace().voiceReferenceUrl || null,
      soundEffectsEnabled: options.soundEffectsEnabled !== false,
      audioDurationSec: options.audioDurationSec || z3dVoiceoverDuration,
      inputType: options.inputType,
      contentSource: options.contentSource,
      styleSource: options.styleSource,
      styleText: options.styleText,
      language: options.language,
      userOverrides: { ...options.userOverrides, priorChat },
      visualNotes: options.visualNotes || '',
      plan: options.plan || null,
      modelUsed: options.modelUsed || 'gemini-4-neon',
      planOnly: Boolean(options.planOnly),
      stopAfterReferences: Boolean(options.stopAfterReferences),
      reuseReferences: Boolean(options.reuseReferences),
      agentMode: isAgentMode,
    };
    updateWorkspace({ pendingProduction: recoveryOptions });
    const addAsset = (asset) => {
      const current = readWorkspace();
      if (asset.url && (current.assets || []).some((saved) => saved.storyId === storyId && saved.url === asset.url)) return;
      updateWorkspace({ assets: [{ id: `${Date.now()}-${Math.random()}`, createdAt: new Date().toISOString(), storyId, ...asset }, ...(current.assets || [])] });
    };
    const setStage = (status, stageMessage) => {
      const patch = { status, pipelineStage: ['planning', 'character', 'keyframes', 'motion', 'voice'].includes(status) ? status : undefined, stageMessage, topic, activeStoryId: storyId, templateId: activeTemplate, templateName: getTemplateById(activeTemplate).name, videoEngine: activeVideoEngine, resolution: activeResolution, aspectRatio: activeAspectRatio, agentMode: isAgentMode, error: '' };
      if (status === 'planning') {
        const current = readWorkspace();
        patch.plan = null;
        patch.agentBrief = null;
        patch.agentTrace = [];
        patch.manualDraft = null;
        patch.totalDuration = total;
        patch.durations = durations;
        patch.beats = [];
        patch.script = '';
        patch.storyArc = '';
        patch.characters = [];
        patch.locationBible = '';
        patch.sceneEdits = {};
        patch.failedBeatId = null;
        if (storyId !== current.activeStoryId) {
          patch.messages = Array.isArray(options.initialMessages) ? options.initialMessages : [];
          patch.beatVersions = {};
          patch.videoVersions = [];
          patch.activeVideoVersion = null;
          patch.queuedEdits = [];
        }
        patch.history = [{ role: 'user', text: topic }];
        const queuedCharacters = (current.reusableCharacters || []).map((saved) => ({
          id: `reuse-${saved.characterId}-${storyId}`,
          storyId,
          kind: 'Images',
          title: saved.assetTitle || `Reusable character - ${saved.character?.name || 'Character'}`,
          url: saved.url,
          prompt: saved.character?.description || '',
          badge: 'UPLOADED',
          referenceType: 'character',
          referenceTarget: saved.character?.name || 'auto',
          characterId: saved.characterId,
          assetRole: 'character-sheet',
          sourceAssetId: saved.sourceAssetId,
        }));
        const assignedAssets = (current.assets || []).map(asset =>
          !asset.storyId && asset.badge === 'UPLOADED' ? { ...asset, storyId } : asset
        );
        patch.assets = [...queuedCharacters.filter(item => !assignedAssets.some(asset => asset.id === item.id)), ...assignedAssets];
      }
      updateWorkspace(patch);
    };
    try {
      const template = getTemplateById(activeTemplate);
      const selectedVoiceId = options.voice || z3dVoice || 'GEMINI-KORE';
      const voiceOption = VOICE_OPTIONS.find((item) => item.id === selectedVoiceId);
      const googlePrebuiltVoice = resolveGooglePrebuiltVoice(selectedVoiceId);
      const voiceTempoWpm = resolveVoiceTempoWpm(selectedVoiceId);
      const storyVoiceSeed = computeStoryVoiceSeed(storyId, selectedVoiceId);
      const voiceDirection = voiceOption
        ? `Google Gemini prebuilt voice "${googlePrebuiltVoice}" (${voiceOption.persona}, ${voiceOption.label} accent, steady ${voiceTempoWpm} WPM tempo, seed: ${storyVoiceSeed})`
        : `Google Gemini prebuilt voice "${googlePrebuiltVoice}" (steady ${voiceTempoWpm} WPM tempo, seed: ${storyVoiceSeed})`;
      if (options.resume) {
        const savedStage = readWorkspace().pipelineStage || 'character';
        updateWorkspace({ status: savedStage, pipelineStage: savedStage, stageMessage: 'Restoring the saved plan and completed assets...', error: '' });
      }
      else setStage(
        'planning',
        directsFilm
          ? (activeTemplate === 'microDrama'
            ? 'ZeroLens AI Showrunner & Micro Drama Agent are running...'
            : activeTemplate === 'productAd'
              ? 'ZeroLens AI Showrunner & Product Ad Agent are running...'
              : activeTemplate === 'collageBroll'
                ? 'ZeroLens AI Showrunner & Collage B-Roll Agent are running...'
                : activeTemplate === 'zack3d'
                  ? 'ZeroLens AI Showrunner & Zack D 3D Agent are running...'
                  : 'ZeroLens AI Showrunner & Custom Creative Director are running...')
          : (options.productPhotoFile ? 'Analyzing your product photo & planning the video...' : activeTemplate === 'collageBroll' ? 'Gate 1: Planning visual metaphors, color fields & stop-motion order...' : 'Planning your story and scene timing...')
      );
      if (options.productPhotoFile) {
        const uploadedProductUrl = await uploadReferenceImage(options.productPhotoFile, {
          storyId,
          referenceType: 'product',
          referenceTarget: 'auto',
          assetRole: 'reference-upload',
          assetTitle: options.productPhotoFile.name,
        });
        addAsset({
          kind: 'Images',
          title: options.productPhotoFile.name,
          url: uploadedProductUrl,
          badge: 'UPLOADED',
          referenceType: 'product',
          referenceTarget: 'auto',
          assetRole: 'reference-upload',
        });
      }
      if (options.storyboardImageFile) {
        const uploadedStoryboardUrl = await uploadReferenceImage(options.storyboardImageFile, {
          storyId,
          referenceType: 'storyboard',
          referenceTarget: 'auto',
          assetRole: 'reference-upload',
          assetTitle: `Storyboard Sheet - ${options.storyboardImageFile.name}`,
        });
        addAsset({
          kind: 'Images',
          title: `Storyboard Sheet - ${options.storyboardImageFile.name}`,
          url: uploadedStoryboardUrl,
          badge: 'UPLOADED',
          referenceType: 'storyboard',
          referenceTarget: 'auto',
          assetRole: 'reference-upload',
        });
      }
      const workspaceAtPlanning = readWorkspace();
      const planningReferences = options.references || [
        ...(workspaceAtPlanning.reusableCharacters || []).map((saved, index) => ({ referenceId: `saved-character-${index + 1}`, kind: 'character', url: saved.url, description: `Preserve this saved recurring character in the new project: ${saved.character?.name || 'Character'}. ${saved.character?.description || ''}`, sourceAssetIds: [String(saved.sourceAssetId || saved.characterId)] })),
        ...(workspaceAtPlanning.assets || []).filter((asset) => asset.badge === 'UPLOADED' && asset.kind === 'Images' && asset.storyId === storyId && !asset.id?.toString().startsWith('reuse-')).map((asset, index) => ({
          referenceId: `uploaded-reference-${index + 1}`,
          kind: ['auto', 'location', 'product', 'style', 'storyboard'].includes(asset.referenceType) ? asset.referenceType : 'character',
          url: asset.url,
          description: `${asset.title} ${asset.referenceTarget && asset.referenceTarget !== 'auto' ? `for ${asset.referenceTarget}` : ''}`.trim(),
          sourceAssetIds: [String(asset.id)],
        })),
      ];
      // Upload voiceover audio BEFORE planning so Pipeline C transcribes & cuts beats to exact spoken word timestamps!
      let earlyVoiceReference = options.voiceReferenceUrl || readWorkspace().voiceReferenceUrl || (readWorkspace().assets || []).find((asset) => asset.storyId === storyId && asset.assetRole === 'voice-reference' && (asset.url?.startsWith('data:audio/') || /^https:\/\//i.test(asset.url || '')))?.url || null;
      if (options.voiceoverFile) {
        const isVideoVoice = String(options.voiceoverFile.type || '').startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv)$/i.test(String(options.voiceoverFile.name || ''));
        if (options.voiceoverFile.size > (isVideoVoice ? 80 : 20) * 1024 * 1024) throw new Error(isVideoVoice ? 'Voice reference video must be 80 MB or smaller.' : 'Voice reference audio must be 20 MB or smaller.');
        const savedWorkspace = readWorkspace();
        if (!earlyVoiceReference || savedWorkspace.voiceReferenceFileName !== options.voiceoverFile.name) {
          updateWorkspace({ status: 'planning', stageMessage: 'Uploading & transcribing your voiceover audio for beat-by-beat visual sync...' });
          earlyVoiceReference = await uploadReferenceImage(options.voiceoverFile, { storyId, assetRole: 'voice-reference', assetTitle: `Voice reference - ${options.voiceoverFile.name}` });
          addAsset({ kind: 'Audio', title: `Voice reference - ${options.voiceoverFile.name}`, url: earlyVoiceReference, badge: 'UPLOADED', assetRole: 'voice-reference' });
          updateWorkspace({ voiceReferenceUrl: earlyVoiceReference, voiceReferenceFileName: options.voiceoverFile.name });
        }
      }

      const knownAudioDurationSec = Number(options.audioDurationSec) || Number(z3dVoiceoverDuration) || 0;
      if (earlyVoiceReference && knownAudioDurationSec >= 2 && !options.plan) {
        total = Math.max(3, Math.min(60, Math.ceil(knownAudioDurationSec)));
        durations = isAgentMode ? agentBeatDurationsFor(total) : beatDurationsFor(total);
        setDuration?.(`${total} sec`);
      }

      // Synthesize a continuous locked Google TTS voiceover track whenever the user enables Script Voiceover
      // (works across ALL engines including HappyWan Standard/Prime, Magic 2, MAYA, and Omni Flash),
      // or when Google Omni Flash TTS mode is active on a verbatim script.
      const forceScriptVoiceover = Boolean(options.scriptAsVoiceover)
        && (options.contentSource === 'script' || options.inputType === 'verbatim_script');
      const effectiveVoiceMode = forceScriptVoiceover
        ? 'tts'
        : (useMagi2 || useMaya || useHappyWan)
          ? 'native'
          : (options.voiceMode || voiceMode || (activeTemplate === 'collageBroll' && (options.contentSource === 'script' || options.inputType === 'verbatim_script') ? 'tts' : 'native'));
      let ttsAudioPayload = options.audio || (earlyVoiceReference ? { role: 'voice', url: earlyVoiceReference, ...(knownAudioDurationSec > 0 ? { durationSec: knownAudioDurationSec } : {}) } : null);
      // On Magic, speech is active when user uploaded an external voiceover OR enabled Script Voiceover TTS.
      const plannerVoiceEnabled = forceScriptVoiceover
        ? true
        : useMagi2
          ? Boolean(ttsAudioPayload?.role === 'voice' && ttsAudioPayload?.url)
          : (options.voiceEnabled !== false);
      const shouldSynthesizeTtsBeforePlan = !options.plan
        && effectiveVoiceMode === 'tts'
        && (forceScriptVoiceover || (!useMagi2 && !useMaya && options.voiceEnabled !== false))
        && !options.voiceoverFile
        && !options.voiceReferenceUrl
        && !readWorkspace().voiceReferenceUrl
        && !ttsAudioPayload?.url
        && (options.contentSource === 'script' || options.inputType === 'verbatim_script');
      if (shouldSynthesizeTtsBeforePlan) {
        updateWorkspace({ status: 'planning', stageMessage: `Synthesizing script voiceover (${googlePrebuiltVoice} · ${voiceTempoWpm} WPM) to time scenes across the video...` });
        try {
          const ttsResp = await fetch(getApiUrl('/api/ugc/pipeline-c/synthesize-script-audio'), {
            method: 'POST',
            headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
            signal: productionController.signal,
            body: JSON.stringify({
              script: plannerInput,
              voiceId: selectedVoiceId,
              voice: googlePrebuiltVoice,
              tempoWpm: voiceTempoWpm,
              seed: storyVoiceSeed,
              engine: activeVideoEngine,
            }),
          });
          const ttsData = await ttsResp.json().catch(() => ({}));
          if (ttsResp.ok && ttsData.audioUrl && Array.isArray(ttsData.audioSegments) && ttsData.audioSegments.length > 0) {
            ttsAudioPayload = {
              role: 'voice',
              url: ttsData.audioUrl,
              durationSec: ttsData.durationSec,
              segments: ttsData.audioSegments,
              transcript: ttsData.transcript || plannerInput,
            };
            total = Math.max(3, Math.min(60, Math.round(Number(ttsData.durationSec) || total)));
            durations = ttsData.audioSegments.map((s) => Math.max(1, Math.round(Number(s.durationSec) || 5)));
            setDuration?.(`${total} sec`);
            addAsset({ kind: 'Audio', title: `Script Voiceover (${googlePrebuiltVoice})`, url: ttsData.audioUrl, badge: 'VOICEOVER', assetRole: 'voice-reference' });
            updateWorkspace({ voiceReferenceUrl: ttsData.audioUrl, voiceReferenceFileName: `TTS-${googlePrebuiltVoice}.wav` });
          }
        } catch (ttsErr) {
          if (ttsErr?.name === 'AbortError') throw ttsErr;
          console.warn('[Pipeline C] Single-synthesis TTS fallback to native voice:', ttsErr?.message || ttsErr);
        }
      }

      const planned = options.plan
        ? { plan: options.plan, modelUsed: options.modelUsed || 'gemini-4-neon' }
        : await planStory(plannerInput, total, durations, activeTemplate, {
          templateSettings: template.settings,
          userOverrides: { ...(options.userOverrides || {}), priorChat, voiceMode: effectiveVoiceMode, tempoWpm: voiceTempoWpm, videoEngine: activeVideoEngine, resolution: activeResolution },
          inputType: options.inputType,
          contentSource: ttsAudioPayload?.role === 'voice' ? 'audio' : options.contentSource,
          styleSource: options.styleSource,
          styleText: options.styleText,
          audio: ttsAudioPayload,
          voiceReferenceUrl: ttsAudioPayload?.url || options.voiceReferenceUrl || readWorkspace().voiceReferenceUrl || null,
          language: options.language,
          aspectRatio: activeAspectRatio,
          references: planningReferences,
          voice: options.voice || z3dVoice,
          voiceEnabled: plannerVoiceEnabled,
          soundEffectsEnabled: options.soundEffectsEnabled !== false,
          agentMode: directsFilm,
          signal: productionController.signal,
          onProgress: (statusData) => {
            if (statusData?.phaseMessage) {
              updateWorkspace({
                status: 'planning',
                stageMessage: statusData.phaseMessage,
                ...(Array.isArray(statusData.agentTrace) ? { agentTrace: statusData.agentTrace } : {}),
              });
            }
          },
          onWaiting: () => updateWorkspace({ status: 'planning', stageMessage: directsFilm ? 'ZeroLens AI Showrunner & Creative Director are finalizing the storyboard...' : 'Still planning your story and scene timing...' }),
        });
      throwIfStopped();
      const { plan: plannedPlan, modelUsed, tokenUsage: planTokenUsage, costBreakdown: planCostBreakdown } = planned;
      const plan = {
        ...plannedPlan,
        renderId: options.resume ? plannedPlan.renderId : crypto.randomUUID(),
        generationConfig: {
          videoEngine: activeVideoEngine,
          resolution: activeResolution,
          maxClipDurationSec: getCinemaVideoGenerationMaxDuration(activeVideoEngine, activeResolution),
        },
      };
      const currentAssetsForPlan = readWorkspace().assets || [];
      const resolvedAssets = resolveReferenceRoles(currentAssetsForPlan, planningReferences, plan.references);
      if (resolvedAssets.some((asset, index) => asset !== currentAssetsForPlan[index])) {
        updateWorkspace({ assets: resolvedAssets });
      }
      const resolvedTokenUsage = planTokenUsage || readWorkspace().planTokenUsage || null;
      const resolvedCostBreakdown = planCostBreakdown || readWorkspace().planCostBreakdown || null;
      const rawPlanScenes = Array.isArray(plan.scenes) && plan.scenes.length
        ? plan.scenes
        : Array.isArray(plan.beats)
          ? plan.beats
          : [];
      const dramaSceneNumbers = rawPlanScenes.map((scene) => Number(scene.sceneNumber));
      const orderedDramaGroups = [...new Set(dramaSceneNumbers)];
      const validDramaGrouping = activeTemplate === 'microDrama' && dramaSceneNumbers.every(Number.isFinite) && orderedDramaGroups.length >= 2 && orderedDramaGroups.length <= 4 && orderedDramaGroups.every((sceneNumber, index) => sceneNumber === index + 1);
      const fallbackDramaGroupCount = Math.min(4, Math.max(2, Math.floor(rawPlanScenes.length / 2)));
      const beats = rawPlanScenes.map((scene, index) => {
        const localSpan = Number(scene.endSec) - Number(scene.startSec);
        const globalSpan = Number(scene.globalEndSec) - Number(scene.globalStartSec);
        const beatDuration = localSpan > 0 ? localSpan : globalSpan > 0 ? globalSpan : (Number(durations[index]) || 3);
        const collageMeta = activeTemplate === 'collageBroll' ? resolveCollageColorFieldForBeat(scene, index) : null;
        return { id: index + 1, clipIndex: Number(scene.clipIndex) || null, startSec: Number(scene.startSec) || 0, endSec: Number(scene.endSec) || beatDuration, globalStartSec: Number(scene.globalStartSec) || 0, globalEndSec: Number(scene.globalEndSec) || beatDuration, storySceneId: scene.storySceneId, locationIds: scene.locationIds || [], characterIds: scene.characterIds || [], spokenLines: scene.spokenLines || [], sceneNumber: activeTemplate === 'microDrama' ? (validDramaGrouping ? Number(scene.sceneNumber) : Math.floor(index * fallbackDramaGroupCount / Math.max(1, rawPlanScenes.length)) + 1) : (Number(scene.sceneNumber) || index + 1), text: scene.visual || scene.text || '', visual: scene.visual || scene.text || '', narration: scene.narration || '', dialogue: scene.dialogue || '', audio: scene.audio || '', cameraMove: scene.cameraMove || scene.camera || (activeTemplate === 'collageBroll' ? 'Locked-off 90-degree overhead tabletop poster frame; zero camera movement, zero zoom' : 'slow cinematic push-in'), label: scene.label || `BEAT ${index + 1}`, duration: beatDuration, sourceDuration: beatDuration, ...(collageMeta ? { backgroundHex: collageMeta.hex, colorFieldName: collageMeta.colorName, accentColors: collageMeta.accents, metaphor: scene.metaphor || scene.visual || '', cutoutElements: Array.isArray(scene.cutoutElements) ? scene.cutoutElements : [], assemblyOrder: scene.assemblyOrder || '' } : {}) };
      });
      if (beats.length > 0) {
        durations = beats.map((beat) => beat.duration);
        const plannedBeatSum = Math.round(durations.reduce((sum, d) => sum + Number(d || 0), 0));
        if (plannedBeatSum !== total && !ttsAudioPayload && !options.plan) {
          throw new Error(`The storyboard covers ${plannedBeatSum}s of the requested ${total}s. Regenerate the plan before rendering.`);
        }
        if (plannedBeatSum >= 3 && Math.abs(plannedBeatSum - total) >= 1) {
          total = Math.min(60, plannedBeatSum);
          setDuration?.(`${total} sec`);
        }
      }
      const effectiveTopic = ((options.userOverrides?.audioOnlyUpload || options.inputType === 'storyboard_import') && plan.title && !/^untitled/i.test(String(plan.title).trim()))
        ? String(plan.title).trim()
        : topic;
      const reusableByName = new Map((workspaceAtPlanning.reusableCharacters || []).map((saved) => [String(saved.character?.name || '').trim().toLocaleLowerCase(), saved]).filter(([name]) => name));
      const usedReusableCharacterIds = new Set();
      const characters = Array.isArray(plan.characters) && plan.characters.length ? plan.characters.map((character, index) => {
        const reusable = reusableByName.get(String(character.name || '').trim().toLocaleLowerCase());
        const stableReusable = reusable && !usedReusableCharacterIds.has(reusable.characterId) ? reusable : null;
        if (stableReusable) usedReusableCharacterIds.add(stableReusable.characterId);
        const stableId = stableReusable?.characterId || character.characterId || character.id || `character-${index + 1}`;
        const savedIdentity = stableReusable?.character || {};
        return { ...character, appearance: savedIdentity.appearance || character.appearance, wardrobe: savedIdentity.wardrobe || character.wardrobe, voiceId: savedIdentity.voiceId || character.voiceId, voiceDirection: savedIdentity.voiceDirection || character.voiceDirection, id: stableId, ...(stableReusable ? { characterId: stableId } : {}), description: savedIdentity.description || [character.appearance, character.wardrobe, character.voiceDirection].filter(Boolean).join(' · ') || character.description || 'Consistent character design from the selected template.' };
      }) : isCustomMode ? [] : [{ id: 'character-1', name: 'Lead character', description: `${activeTemplate === 'microDrama' ? 'Expressive dramatic protagonist' : activeTemplate === 'productAd' ? 'Natural lead character in a product advertisement' : 'Expressive 3D explainer character'} for ${effectiveTopic}` }];
      const locationBible = plan.locationBible || (Array.isArray(plan.locations) && plan.locations.length ? plan.locations.map((location) => `${location.name || location.locationId}: ${location.description}`).join('\n') : `One coherent ${liveAction ? 'cinematic live-action story world' : 'miniature 3D explainer world'} for ${effectiveTopic}, with stable layout, palette, and lighting.`);

      if (options.planOnly) {
        const isVerbatimScript = options.inputType === 'verbatim_script';
        const isStoryboardImport = options.inputType === 'storyboard_import' || options.contentSource === 'storyboard';
        const sourceScript = isVerbatimScript ? plannerInput : plan.voiceover || '';
        const draftInputType = isVerbatimScript ? 'verbatim_script' : isStoryboardImport ? 'storyboard_import' : 'topic_or_brief';
        const manualDraft = { topic: effectiveTopic, script: sourceScript, sourceScript, plannerInput, styleSource: options.styleSource, styleText: options.styleText, inputType: draftInputType, storyArc: plan.storyArc || '', plan, beats, characters, modelUsed, storyId, templateId: activeTemplate, totalDuration: total, durations, voice: options.voice || z3dVoice, voiceEnabled: options.voiceEnabled !== false, soundEffectsEnabled: options.soundEffectsEnabled !== false, stage: 'script_ready' };
        const draftReadyMessage = isStoryboardImport
          ? 'Storyboard analyzed. Review shots, attach character/location/product photos, then generate video.'
          : isVerbatimScript
            ? 'Script analyzed. Review dialogue and attach cast, location, or product photos before creating the video.'
            : 'Storyboard ready. Attach character, location, or product photos to match your vibe, then create the video.';
        updateWorkspace({ status: 'draft', stageMessage: draftReadyMessage, topic: effectiveTopic, activeStoryId: storyId, templateId: activeTemplate, templateName: template.name, videoEngine: activeVideoEngine, resolution: activeResolution, aspectRatio: activeAspectRatio, plannerModel: modelUsed, planTokenUsage: resolvedTokenUsage, planCostBreakdown: resolvedCostBreakdown, plan, beats, characters, locationBible, durations, totalDuration: total, script: manualDraft.script, storyArc: manualDraft.storyArc, manualDraft, pendingProduction: null, history: [...(readWorkspace().history || []), { role: 'assistant', text: `${template.name} storyboard ready (${beats.length} scenes, ${total}s). Upload photos for any character, location, or product slot to lock identity.` }] });
        ctxRef.current.studioProject?.upsertAssistantCard?.({
          type: 'plan_ready',
          beatCount: beats.length,
          durationSec: total,
          awaitingGenerate: true,
          stage: 'plan',
        }, { replaceType: true });
        ctxRef.current.studioProject?.openPanelAtStage?.('plan', { mobileSnap: 'full' });
        setManualScriptOpen(false);
        setBoardTab('Workflow');
        void persistProjectSnapshot(readWorkspace()).then(() => refreshSavedStories()).catch((saveFailure) => console.warn('[Story workspace] Could not save the reviewed draft:', saveFailure.message));
        return;
      }
      updateWorkspace({ topic: effectiveTopic, plan, videoEngine: activeVideoEngine, resolution: activeResolution, aspectRatio: activeAspectRatio, agentMode: isAgentMode, agentBrief: plan.agentBrief || null, agentTrace: Array.isArray(plan.agentTrace) ? plan.agentTrace : [], durations, totalDuration: total, pendingProduction: { ...(readWorkspace().pendingProduction || recoveryOptions), topic: effectiveTopic, plan, modelUsed, videoEngine: activeVideoEngine, agentMode: isAgentMode }, templateId: activeTemplate, templateName: template.name, plannerModel: modelUsed, planTokenUsage: resolvedTokenUsage, planCostBreakdown: resolvedCostBreakdown, beats, script: plan.voiceover || '', storyArc: plan.storyArc || '', characters, locationBible, voice: options.voice || z3dVoice, voiceMode: effectiveVoiceMode, voiceEnabled: plannerVoiceEnabled, manualDraft: null, history: [{ role: 'user', text: effectiveTopic }, { role: 'assistant', text: `${isAgentMode ? 'ZeroLens AI Showrunner · ' : ''}${template.name} beat map ready: ${beats.length} beats over ${total} seconds (${videoEngineDisplayName(activeVideoEngine)} ${activeResLabel}). ${directsFilm ? 'Agent will generate from cast, product & location continuity.' : 'Keyframe-to-Keyframe image pipeline active.'}` }] });
      ctxRef.current.studioProject?.upsertAssistantCard?.({
        type: 'plan_ready',
        beatCount: beats.length,
        durationSec: total,
        awaitingGenerate: false,
        stage: 'plan',
      }, { replaceType: true });
      setBoardTab('Scenes');

      // Post-planning Master Google TTS synthesis for Topic/Brief mode (Google Omni Flash ONLY):
      // Synthesizes the entire planned script ONCE with locked Google prebuilt voice, WPM tempo, and seed
      // so Clip 1, Clip 2, Clip 3... share one unbroken Google TTS track with 0% voice slipping!
      if (!useMagi2 && !useMaya && effectiveVoiceMode === 'tts' && plannerVoiceEnabled && !ttsAudioPayload?.url && !earlyVoiceReference && !options.stopAfterReferences) {
        const plannedTtsScript = String(
          plan.voiceover ||
          beats.flatMap((b) => (b.spokenLines || []).map((l) => l.text)).filter(Boolean).join(' ')
        ).trim();
        if (plannedTtsScript) {
          updateWorkspace({ stageMessage: `Synthesizing single continuous Google TTS voiceover (${googlePrebuiltVoice} · ${voiceTempoWpm} WPM)...` });
          try {
            const ttsResp = await fetch(getApiUrl('/api/ugc/pipeline-c/synthesize-script-audio'), {
              method: 'POST',
              headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
              signal: productionController.signal,
              body: JSON.stringify({
                script: plannedTtsScript,
                voiceId: selectedVoiceId,
                voice: googlePrebuiltVoice,
                tempoWpm: voiceTempoWpm,
                seed: storyVoiceSeed,
                engine: activeVideoEngine,
              }),
            });
            const ttsData = await ttsResp.json().catch(() => ({}));
            if (ttsResp.ok && ttsData.audioUrl) {
              ttsAudioPayload = {
                role: 'voice',
                url: ttsData.audioUrl,
                durationSec: ttsData.durationSec || total,
                segments: ttsData.audioSegments || [],
                transcript: plannedTtsScript,
              };
              addAsset({ kind: 'Audio', title: `Google TTS (${googlePrebuiltVoice})`, url: ttsData.audioUrl, badge: 'GOOGLE TTS', assetRole: 'voice-reference' });
              updateWorkspace({ voiceReferenceUrl: ttsData.audioUrl, voiceReferenceFileName: `TTS-${googlePrebuiltVoice}.wav` });
            }
          } catch (postTtsErr) {
            if (postTtsErr?.name === 'AbortError') throw postTtsErr;
            console.warn('[Pipeline C] Post-plan TTS fallback to Omni native speech:', postTtsErr?.message || postTtsErr);
          }
        }
      }

      const imageRequest = async (imagePrompt, refs = [], metadata = {}) => {
        if (directsFilm && ['character-bible', 'location-reference', 'product-reference'].includes(metadata.assetRole)) {
          const inputs = continuityInputs(imagePrompt, refs, uploadedReferenceAssets);
          imagePrompt = inputs.prompt;
          refs = inputs.images;
        }
        throwIfStopped();
        const { data: { session } = {} } = await supabase.auth.getSession();
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const body = JSON.stringify({ model: 'gemini-nano-banana-3', prompt: imagePrompt, aspect_ratio: activeAspectRatio, resolution: '2K', folder: 'z3d-style', projectId: 'z3d-style', pipeline: 'pipeline-c', storyId, userId: session?.user?.id, ...metadata, referenceImages: refs });
        let lastErr = null;
        for (let attempt = 1; attempt <= 5; attempt++) {
          throwIfStopped();
          try {
            const response = await fetch(getApiUrl('/api/generate-image'), { method: 'POST', headers, body, signal: productionController.signal });
            const data = await response.json().catch(() => ({}));
            if (response.ok && (data.url || data.imageUrl)) {
              refreshShorts?.();
              return data.url || data.imageUrl;
            }
            const retryable = [429, 502, 503, 504].includes(response.status);
            lastErr = new Error(data.error || `Could not create the visual reference (HTTP ${response.status}).`);
            if (!retryable || attempt === 5) break;
          } catch (netErr) {
            lastErr = netErr;
            if (attempt === 5) break;
          }
          await new Promise((r) => setTimeout(r, Math.min(10000, attempt * 2500)));
        }
        throw lastErr || new Error('Could not create the visual reference.');
      };
      const customStyleSummary = plan.styleBible
        ? [plan.styleBible.look, plan.styleBible.lighting, plan.styleBible.colorGrade, plan.styleBible.textureGrain, plan.styleBible.productionDesignRules].filter(Boolean).join('. ')
        : (options.styleText || 'Coherent cinematic visual style matching the user prompt');
      const agentVisualStyle = directsFilm
        ? (plan.agentBrief?.visualStyleDirection || customStyleSummary || 'High-craft cinematic visual direction tailored to the user prompt')
        : '';
      const characterPrompt = isAgentMode
        ? `Create a canonical character-continuity sheet for the ZeroLens production about ${topic}. Visual style direction: ${agentVisualStyle}. Show each character in clean full-body front, profile side, and three-quarter views with restrained natural expressions so 360-degree turns, walking, and spinning hold identical anatomy. Exact character descriptions: ${characters.map((character) => `${character.name}: ${character.description}`).join('; ')}. ${plan.agentBrief?.continuityRules ? `Continuity rules: ${plan.agentBrief.continuityRules}. ` : ''}World: ${locationBible}. Preserve exact skeletal proportions, limb lengths, facial bone structure, wardrobe, and hair across all angles; natural skin texture, two arms, two hands, five articulated fingers per hand. Neutral clean background, no words, labels, or watermark.`
        : isCustomMode
          ? `Create a canonical character-continuity sheet for the custom production about ${topic}. Strictly follow this visual style bible: ${customStyleSummary}. ${plan.styleBible?.forbiddenLooks ? `Forbidden looks: ${plan.styleBible.forbiddenLooks}. ` : ''}Show each character in clean full-body front, profile side, and three-quarter views with identical skeletal proportions, height, facial structure, and wardrobe across all angles so walking, turning, and spinning never drift: ${characters.map((character) => `${character.name}: ${character.description}`).join('; ')}. World: ${locationBible}. Two arms, two hands, five plausible fingers per visible hand, natural ground stance. Neutral clean background, no words, labels, or watermark.`
          : liveAction
            ? `Create a photoreal production character-continuity sheet for the ${template.name} vertical ${activeTemplate === 'productAd' ? 'product advertisement' : 'micro-drama'} about ${topic}. Show each character in full-body front, profile side, and three-quarter views plus a restrained, natural expression row so turns, walks, and spins maintain 100% anatomical invariance. Exact character descriptions: ${characters.map((character) => `${character.name}: ${character.description}`).join('; ')}. Lock face, skull structure, age, hairline, eye shape, skin tone, rigid skeletal proportions, wardrobe, jewelry and character-owned props exactly across every angle. Render believable natural human skin with fine pores and subtle texture, realistic subsurface light, natural fabric weight under gravity, and planted feet. Avoid beauty filters, plastic/waxy/porcelain skin, airbrushing, glossy CGI, distorted face/eyes/teeth, duplicate body parts, fused limbs or malformed hands/fingers. Each character has exactly two arms and two hands with five plausible fingers each where visible. Character reference sheet only, no location montage, no labels or watermark.`
            : `Create the Zack D 3D character and anatomy visual bible sheet for an educational short about ${topic}. Show each character in clear front, side and three-quarter views with matching proportions: ${characters.map((character) => `${character.name}: ${character.description}`).join('; ')}. Establish this stable world and layout: ${locationBible}. Signature polished expressive stylized 3D, smooth clay/plastic with subtle subsurface scattering, vibrant controlled palette, dramatic studio key and rim light, cinematic macro depth of field. Add a clear anatomical/mechanical reference only when relevant to the topic. Keep designs reproducible. Clean reference-sheet composition, no words, labels or watermark.`;
      const storyAssetsAtReferenceStage = readWorkspace().assets || [];
      const uploadedReferenceAssets = storyAssetsAtReferenceStage.filter(asset =>
        asset.storyId === storyId && asset.badge === 'UPLOADED' && asset.kind === 'Images'
      );
      const uploadedImageReferences = uploadedReferenceAssets.map((asset) => asset.url);
      const characterReferenceAssets = uploadedReferenceAssets.filter((asset) => asset.referenceType === 'character');
      const explicitProductRefs = uploadedReferenceAssets.filter((asset) => asset.referenceType === 'product');
      const productReferenceAssets = explicitProductRefs;
      const locationUploadedAssets = uploadedReferenceAssets.filter((asset) => asset.referenceType === 'location');
      const styleUploadedAssets = uploadedReferenceAssets.filter((asset) => asset.referenceType === 'style');

      const locationReferences = new Map();
      let character = null;

      if (activeTemplate === 'collageBroll') {
        for (const locAsset of locationUploadedAssets) {
          if (locAsset.locationId) locationReferences.set(String(locAsset.locationId), locAsset.url);
        }
      } else {
        setStage('character', directsFilm ? 'Agent establishing cast & location continuity plates...' : (liveAction ? 'Preparing your cast and locations...' : 'Preparing your character reference...'));
        const targetForCharacter = (characterItem) => characterReferenceAssets.find((asset) => {
          const target = String(asset.referenceTarget || 'auto').trim().toLocaleLowerCase();
          return target !== 'auto' && (target === String(characterItem.id).toLocaleLowerCase() || target === String(characterItem.name || '').trim().toLocaleLowerCase());
        });
        const matchedCharacterReferences = characters.map(targetForCharacter).filter(Boolean);
        const fallbackCharacterReferences = characterReferenceAssets.filter((asset) => !asset.referenceTarget || asset.referenceTarget === 'auto');
        const characterSheetReferenceAssets = matchedCharacterReferences.length
          ? [...new Map(matchedCharacterReferences.map((asset) => [asset.url, asset])).values()]
          : fallbackCharacterReferences.slice(0, 4);
        const characterSheetReferenceUrls = characterSheetReferenceAssets.map((asset) => asset.url);
        const characterReferenceDirections = characterSheetReferenceAssets.map((asset) => `${asset.title} is a character appearance reference${asset.referenceTarget && asset.referenceTarget !== 'auto' ? ` for ${asset.referenceTarget}` : ' for the corresponding cast member'}`).join('; ');
        const characterPromptWithReferences = characterSheetReferenceUrls.length
          ? `${characterPrompt}\nUse the selected character identity image according to this role: ${characterReferenceDirections}. Match the newest targeted upload for each character; an uploaded replacement overrides older uploads and generated sheets. Follow the selected template and do not show uploaded photos as panels in the sheet.`
          : characterPrompt;
        const directedCharacterPrompt = options.visualNotes ? `${characterPromptWithReferences}\nUser visual direction: ${options.visualNotes}` : characterPromptWithReferences;
        const previousCharacterSheet = options.reuseReferences ? storyAssetsAtReferenceStage.find((asset) => asset.storyId === storyId && asset.title === 'Character + visual bible') : null;
        const skipCharacterSheet = (isCustomMode || activeTemplate === 'productAd') && (!Array.isArray(plan.characters) || plan.characters.length === 0) && characterSheetReferenceUrls.length === 0;
        character = skipCharacterSheet ? null : (previousCharacterSheet?.url || await imageRequest(directedCharacterPrompt, characterSheetReferenceUrls, { assetRole: 'character-bible', assetTitle: 'Character + visual bible' }));
        if (!skipCharacterSheet && !previousCharacterSheet) addAsset({ kind: 'Images', title: 'Character + visual bible', url: character, prompt: directedCharacterPrompt, assetRole: 'character-bible', badge: 'NANO BANANA' });

        if (directsFilm || liveAction || effectiveKeyframeMode === 'off') {
          const locations = Array.isArray(plan.locations) && plan.locations.length ? plan.locations : [{ locationId: 'location-1', description: locationBible }];
          for (const location of locations) {
            const locationReferenceAssets = uploadedReferenceAssets.filter((asset) => asset.referenceType === 'location' && (!asset.referenceTarget || asset.referenceTarget === 'auto' || asset.referenceTarget === location.locationId));
            const locationReferenceUrls = locationReferenceAssets.map((asset) => asset.url);
            const locationReferenceNote = locationReferenceAssets.length ? `Use attached location reference image${locationReferenceAssets.length > 1 ? 's' : ''} (${locationReferenceAssets.map((asset) => asset.title).join(', ')}) to match this set's architecture, layout and lighting; do not reproduce the uploaded image as a frame.` : '';
            const locationPrompt = directsFilm && !liveAction
              ? `Create a location continuity reference for the story "${plan.title || effectiveTopic}". Location ID: ${location.locationId}. Visual direction: ${directsFilm ? agentVisualStyle : customStyleSummary}. Depict only this exact set/world, with no characters and no collage: ${location.description}. ${locationReferenceNote} ${options.visualNotes ? `User visual direction: ${options.visualNotes}.` : ''} Preserve rigid architecture, true perspective vanishing points, solid ground plane, fixed screen-left/screen-right landmarks, single motivated light source direction, and physically grounded shadows. Clean ${activeAspectRatio} establishing view, no text, labels, or watermark.`
              : `Create a grounded photoreal cinematic location continuity reference for the ${template.name} story "${plan.title || effectiveTopic}". Location ID: ${location.locationId}. Depict only this exact set, with no characters and no collage: ${location.description}. ${locationReferenceNote} ${options.visualNotes ? `User visual direction: ${options.visualNotes}.` : ''} Preserve rigid Euclidean building architecture, plumb vertical walls, true perspective vanishing points, fixed entrances, windows, furniture, prop positions, screen-left/screen-right geography, palette, and single motivated light direction so multiple shots stage in this same location with zero architectural warping. Natural photographic exposure, believable real-world materials and contact shadows; no glossy CGI or over-processed look. Clean ${activeAspectRatio} establishing view, no text, labels, or watermark.`;
            const previousLocationSheet = options.reuseReferences ? (readWorkspace().assets || []).find((asset) => asset.storyId === storyId && String(asset.locationId) === String(location.locationId) && asset.assetRole === 'location-reference') : null;
            const image = previousLocationSheet?.url || await imageRequest(locationPrompt, locationReferenceUrls, { assetRole: 'location-reference', assetTitle: `Location - ${location.locationId}`, locationId: location.locationId });
            locationReferences.set(String(location.locationId), image);
            if (!previousLocationSheet) {
              addAsset({ kind: 'Images', title: `Location - ${location.locationId}`, url: image, prompt: locationPrompt, locationId: location.locationId, assetRole: 'location-reference', badge: 'LOCATION REFERENCE · NANO BANANA 2' });
            }
          }
          // In Agent Mode (Reference-to-Video, no per-beat keyframes), also generate a canonical
          // Hero Product/Prop reference plate when the story centers on a prop/product and no photo was uploaded.
          if (directsFilm && Array.isArray(plan.props) && plan.props.length > 0) {
            const missingProps = plan.props.filter((prop, index) => !productReferenceAssets.some(asset =>
              (prop.propId && asset.referenceTarget === prop.propId) || ((!asset.referenceTarget || asset.referenceTarget === 'auto') && index === 0)
            ));
            const heroProp = missingProps[0];
            const propDesc = missingProps.map(prop => prop.description || prop.name).filter(Boolean).join(' | ');
            if (propDesc) {
              const previousPropSheet = options.reuseReferences
                ? (readWorkspace().assets || []).find((asset) => asset.storyId === storyId && asset.assetRole === 'product-reference')
                : null;
              const propPrompt = `Create a clean canonical hero product/prop continuity reference plate for "${plan.title || effectiveTopic}". Visual direction: ${agentVisualStyle}. Subject: ${propDesc}. Show exact silhouette, materials, colors, surface finishes, and proportions on a clean neutral studio surface with motivated key and rim lighting so every video shot preserves identical product identity. No people, no text, no watermark.`;
              const propImage = previousPropSheet?.url || await imageRequest(propPrompt, [], { assetRole: 'product-reference', assetTitle: `Hero Prop - ${heroProp.name || heroProp.propId || 'Product'}` });
              if (!previousPropSheet && propImage) {
                addAsset({ kind: 'Images', title: `Hero Prop - ${heroProp.name || heroProp.propId || 'Product'}`, url: propImage, prompt: propPrompt, assetRole: 'product-reference', referenceType: 'product', badge: 'PRODUCT REF · AGENT' });
              }
            }
          }
        }
      }

      const frames = [];
      const productBible = (Array.isArray(plan.props) ? plan.props : [])
        .map((prop) => `${prop.name || prop.propId}: ${prop.description}`)
        .filter(Boolean)
        .join('; ');
      // Mode-driven Keyframe Architecture:
      // Custom films retain manual approvals but use the agent reference workflow.
      // - Agent (isAgentMode): NO per-beat keyframes (except Collage B-Roll Gate 2); Agent builds directly from Location, Cast, Product & rolling clip ending-frame continuation!
      const usesPresetKeyframes = usesSceneKeyframes(activeTemplate, isAgentMode, effectiveKeyframeMode);
      const skipKeyframes = !usesPresetKeyframes;
      if (skipKeyframes) {
        beats.forEach((beat) => frames.push({ beat, image: null }));
      } else {
        setStage(
          'keyframes',
          activeTemplate === 'collageBroll'
            ? 'Gate 2: Creating editorial halftone paper-collage still frames for each beat...'
            : activeTemplate === 'productAd'
              ? 'Creating commercial keyframes for each scene (Keyframe-to-Keyframe)...'
              : activeTemplate === 'microDrama'
                ? 'Creating cinematic drama keyframes for each scene (Keyframe-to-Keyframe)...'
                : 'Creating AI scene keyframes for each beat (Keyframe-to-Keyframe)...'
        );
        // Generate keyframes in parallel batches of 3 so dynamic AI beat counts (1s/2s/3s/4s+) stay fast.
        const keyframeResults = new Array(beats.length);
        const KEYFRAME_CONCURRENCY = 3;
        const buildKeyframeForIndex = async (beatIdx) => {
          throwIfStopped();
          const beat = beats[beatIdx];
          const isProductAd = activeTemplate === 'productAd';
          const isMicroDrama = activeTemplate === 'microDrama';
          const isCollageBroll = activeTemplate === 'collageBroll';
          const collageField = isCollageBroll ? resolveCollageColorFieldForBeat(beat, beatIdx) : null;
          const beatCharacters = (beat.characterIds || []).length
            ? characters.filter((item) => beat.characterIds.includes(item.id))
            : characters;
          const baseImagePrompt = isCollageBroll
            ? [
                'Use case: editorial-broll',
                `Asset type: final still frame for a ${activeAspectRatio} assemble-from-empty B-roll clip`,
                `Primary request: Create a finished editorial paper-collage image expressing ${beat.metaphor || beat.text}.`,
                `Scene/backdrop: perfectly flat ${collageField.colorName} paper field ${collageField.hex} with subtle uncoated paper fiber.`,
                `Style/medium: premium editorial stop-motion paper collage; black-and-white halftone photographic cut-outs mixed with selective ${collageField.accents.join(', ')} colored cardstock.`,
                `Composition/framing: ${activeAspectRatio === '16:9' ? 'widescreen 16:9' : 'vertical 9:16'} locked poster frame; central subject within the middle 70 percent; generous clean color-field negative space; 3-6 large separable paper groups${Array.isArray(beat.cutoutElements) && beat.cutoutElements.length ? ` (${beat.cutoutElements.join('; ')})` : ''} for later assemble-from-empty animation.`,
                'Materials/textures: visible printed halftone dots, crisp machine-cut edges, thin warm-cream paper keylines (#F5EBD6), soft low-opacity physical drop shadows from a single top-left tabletop light.',
                `Constraints: Clear single visual metaphor readable in under 1 second.${options.visualNotes ? ` Extra user direction: ${options.visualNotes}.` : ''}`,
                'Avoid: no typography, no readable letters, no words, no numerals, no logos, no watermark, no UI, no subtitles, no real human hands, no glossy 3D, no photoreal environment, no clutter.',
              ].join('\n')
            : isAgentMode
              ? `Create the opening keyframe for beat ${beat.id} (${beat.label}) in ${activeAspectRatio} for "${effectiveTopic}". Visual style: ${agentVisualStyle}. ${plan.agentBrief?.productSummary ? `Product/Brand Knowledge: ${plan.agentBrief.productSummary}. ` : ''}Action & composition: ${beat.text}. Camera framing: ${beat.cameraMove}. ${productBible ? `Product details: ${productBible}. ` : ''}${beatCharacters.length ? `Characters: ${beatCharacters.map((c) => `${c.name} (${c.description})`).join('; ')}. ` : ''}World: ${locationBible}. ${plan.agentBrief?.continuityRules ? `Continuity: ${plan.agentBrief.continuityRules}. ` : ''}Preserve exact design, shape, colors, and character identity from the attached references. Clean frame with zero text or watermark.`
              : isCustomMode
                ? `Create the scene keyframe for beat ${beat.id} (${beat.label}) in ${activeAspectRatio} for "${effectiveTopic}". Strictly follow this visual style bible: ${customStyleSummary}. ${plan.styleBible?.forbiddenLooks ? `Forbidden looks: ${plan.styleBible.forbiddenLooks}. ` : ''}Visual action: ${beat.text}. Camera framing: ${beat.cameraMove}. ${productBible ? `Key props: ${productBible}. ` : ''}${beatCharacters.length ? `Characters: ${beatCharacters.map((c) => `${c.name} (${c.description})`).join('; ')}. ` : ''}World: ${locationBible}. Preserve exact character, prop, and world continuity from the attached references. No text or watermark.`
                : isProductAd
                  ? `Create the commercial product keyframe for beat ${beat.id} (${beat.label}) of a ${activeAspectRatio} commercial about ${effectiveTopic}. Visual action: ${beat.text}. Camera framing: ${beat.cameraMove}. ${productBible ? `Product details: ${productBible}. ` : ''}Preserve exact product design, shape, materials, colors, logo, and proportions from the attached product and cast references. ${beatCharacters.length ? `Show only the characters needed: ${beatCharacters.map((c) => `${c.name} (${c.description})`).join('; ')}.` : 'Focus cleanly on the product.'} World: ${locationBible}. High-craft commercial photography, sculpted key and rim lighting, crisp macro surface detail, cinematic depth of field, clean silhouette. No text or watermark.`
                  : isMicroDrama
                    ? `Create the grounded photoreal cinematic keyframe for beat ${beat.id} (${beat.label}) of a ${activeAspectRatio} micro-drama about ${effectiveTopic}. Visual action & emotional expression: ${beat.text}. Camera framing: ${beat.cameraMove}. ${beatCharacters.length ? `Characters in shot: ${beatCharacters.map((c) => `${c.name} (${c.description})`).join('; ')}.` : ''} Preserve exact facial bone structure, natural human skin texture with fine pores, hair, and wardrobe from the attached cast reference, and exact set geography from the attached location reference (${locationBible}). Motivated photographic lighting, shallow cinematic depth of field, zero beauty filter or glossy CGI, zero text or watermark.`
                    : `Create the Zack D Films-style 3D keyframe for beat ${beat.id} of a ${activeAspectRatio} educational explainer about ${effectiveTopic}. Visual action: ${beat.text}. Show only the characters needed: ${characters.map((character) => `${character.name} (${character.description})`).join('; ')}. Preserve exact design and proportions from the attached cast sheet. World: ${locationBible}. Polished stylized 3D, expressive digital character, smooth clay/plastic material with subtle subsurface scattering, vibrant controlled color, dramatic key and rim lighting, cinematic macro depth of field, clean silhouette. Make internal anatomy/mechanical cross-sections accurate and readable when relevant. No text or watermark.`;
          const imagePrompt = !isCollageBroll && !isProductAd && !isAgentMode && productReferenceAssets.length > 0
            ? `${baseImagePrompt} ${productBible ? `Product details: ${productBible}. ` : ''}Preserve exact product design, shape, materials, colors, label, and logo from the attached product reference image.`
            : baseImagePrompt;
          const existingKeyframe = (options.resume || options.reuseReferences) ? (readWorkspace().assets || []).find((asset) => asset.storyId === storyId && asset.kind === 'Images' && Number(asset.beatId) === Number(beat.id) && (asset.assetRole === 'keyframe' || String(asset.badge || '').includes('KEYFRAME') || String(asset.badge || '').includes('COLLAGE STILL'))) : null;
          const currentAssets = (readWorkspace().assets || []).filter((asset) => asset.storyId === storyId);
          const locationImageRefs = isCollageBroll ? [] : [...new Set((beat.locationIds || []).map((locationId) => currentAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.assetRole === 'location-reference')
            || currentAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload')
            || currentAssets.find((asset) => asset.referenceType === 'location' && asset.referenceTarget === 'auto' && asset.assetRole === 'reference-upload')).filter(Boolean).map((asset) => asset.url))];
          const productImageRefs = (isProductAd || isAgentMode || productReferenceAssets.length > 0) ? productReferenceAssets.map((asset) => asset.url) : [];
          const styleImageRefs = styleUploadedAssets.map((asset) => asset.url).slice(0, 1);
          const imageReferences = [...new Set([...(!isCollageBroll && lockContinuity ? [character] : []), ...locationImageRefs, ...productImageRefs, ...styleImageRefs].filter(Boolean))];
          const image = existingKeyframe?.url || await imageRequest(imagePrompt, imageReferences, { assetRole: 'keyframe', assetTitle: `Beat ${beat.id} - ${beat.label}`, beatId: beat.id });
          keyframeResults[beatIdx] = { beat, image };
          if (!existingKeyframe) addAsset({ kind: 'Images', title: `Beat ${beat.id} - ${beat.label}`, url: image, prompt: imagePrompt, beatId: beat.id, assetRole: 'keyframe', badge: isCollageBroll ? 'COLLAGE STILL · GATE 2' : isProductAd ? 'COMMERCIAL KEYFRAME' : 'KEYFRAME' });
        };
        for (let start = 0; start < beats.length; start += KEYFRAME_CONCURRENCY) {
          const batchIndices = [];
          for (let offset = 0; offset < KEYFRAME_CONCURRENCY && start + offset < beats.length; offset += 1) {
            batchIndices.push(start + offset);
          }
          await Promise.all(batchIndices.map(buildKeyframeForIndex));
        }
        keyframeResults.forEach((item) => { if (item) frames.push(item); });
      }

      if (options.stopAfterReferences) {
        const isVerbatimScript = options.inputType === 'verbatim_script';
        const sourceScript = isVerbatimScript ? plannerInput : plan.voiceover || '';
        const manualDraft = { topic: effectiveTopic, script: sourceScript, sourceScript, plannerInput, styleSource: options.styleSource, styleText: options.styleText, inputType: options.inputType || 'topic_or_brief', storyArc: plan.storyArc || '', plan, modelUsed, storyId, templateId: activeTemplate, totalDuration: total, durations, voice: options.voice || z3dVoice, voiceEnabled: plannerVoiceEnabled, soundEffectsEnabled: options.soundEffectsEnabled !== false, visualNotes: options.visualNotes || '', referenceUrls: uploadedImageReferences, stage: 'references_ready' };
        const keyframeCount = frames.filter((f) => f.image).length;
        const pauseMessage = activeTemplate === 'collageBroll'
          ? `Gate 2 ready: ${keyframeCount} editorial paper-collage still frames created. Review each still frame below, then click Gate 3 to assemble stop-motion B-roll.`
          : skipKeyframes ? 'Continuity references ready. Review them before generating video.'
          : `${keyframeCount} scene keyframes ready. Review your beat keyframes below, then click Generate Video (Keyframe-to-Keyframe).`;
        updateWorkspace({ status: 'draft', stageMessage: pauseMessage, manualDraft, pendingProduction: null, templateId: activeTemplate, templateName: template.name, videoEngine: activeVideoEngine, plannerModel: modelUsed, plan, durations, totalDuration: total, beats, script: manualDraft.script, storyArc: manualDraft.storyArc, characters, locationBible });
        ctxRef.current.studioProject?.upsertAssistantCard?.({
          type: 'look_ready',
          imageCount: keyframeCount + (character ? 1 : 0) + locationReferences.size,
          awaitingApproval: true,
          stage: 'look',
        }, { replaceType: true });
        setBoardTab('Workflow');
        void persistProjectSnapshot(readWorkspace()).then(() => refreshSavedStories()).catch(() => {});
        return;
      }

      let voiceReference = earlyVoiceReference || options.voiceReferenceUrl || readWorkspace().voiceReferenceUrl || (readWorkspace().assets || []).find((asset) => asset.storyId === storyId && asset.assetRole === 'voice-reference' && (asset.url?.startsWith('data:audio/') || /^https:\/\//i.test(asset.url || '')))?.url || null;
      if (options.voiceoverFile) {
        const isVideoVoice = String(options.voiceoverFile.type || '').startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv)$/i.test(String(options.voiceoverFile.name || ''));
        if (options.voiceoverFile.size > (isVideoVoice ? 80 : 20) * 1024 * 1024) throw new Error(isVideoVoice ? 'Voice reference video must be 80 MB or smaller.' : 'Voice reference audio must be 20 MB or smaller.');
        const savedWorkspace = readWorkspace();
        if (!voiceReference || savedWorkspace.voiceReferenceFileName !== options.voiceoverFile.name) {
          voiceReference = await uploadReferenceImage(options.voiceoverFile, { storyId, assetRole: 'voice-reference', assetTitle: `Voice reference - ${options.voiceoverFile.name}` });
          addAsset({ kind: 'Audio', title: `Voice reference - ${options.voiceoverFile.name}`, url: voiceReference, badge: 'UPLOADED', assetRole: 'voice-reference' });
          updateWorkspace({ voiceReferenceUrl: voiceReference, voiceReferenceFileName: options.voiceoverFile.name });
        }
      }
      const effectiveVoiceEnabled = useMagi2 ? Boolean(voiceReference) : (options.voiceEnabled !== false || Boolean(voiceReference));
      const isExternalVoiceTrack = plan.inputClassification?.audioRole === 'voice' || Boolean(ttsAudioPayload?.role === 'voice' && ttsAudioPayload?.url) || Boolean(voiceReference);
      const segments = [];
      if (activeTemplate === 'collageBroll') {
        // Collage B-Roll assembles each 3-5s beat cleanly from its own flat semantic #HEX <START_FRAME>
        // into its completed Gate 2 collage <END_FRAME> via FLF2V!
        for (const frame of frames) {
          const minClipSec = useMaya ? 5 : useMagi2 ? 4 : 3;
          const clampedDur = Math.max(minClipSec, Math.min(10, Math.round(Number(frame.beat.duration) || 4)));
          segments.push({ frames: [frame], duration: clampedDur });
        }
      } else {
        const maxSegSec = getCinemaVideoGenerationMaxDuration(activeVideoEngine, activeResolution);
        const totalBeatSec = frames.reduce((sum, f) => sum + (Number(f.beat.duration) || 0), 0);
        const targetClipCount = Math.max(1, Math.ceil(totalBeatSec / maxSegSec));
        const targetPerClip = targetClipCount === 1 ? maxSegSec : Math.min(maxSegSec, Math.ceil(totalBeatSec / targetClipCount));
        let segment = { frames: [], duration: 0, plannerClipIndex: null };
        for (const frame of frames) {
          const beatDur = Number(frame.beat.duration) || 3;
          const exceedsBalancedLimit = segment.duration > 0 && segment.duration + beatDur > targetPerClip && segments.length < targetClipCount - 1;
          const exceedsEngineLimit = segment.duration > 0 && segment.duration + beatDur > maxSegSec;
          if (exceedsEngineLimit || exceedsBalancedLimit) {
            segments.push(segment);
            segment = { frames: [], duration: 0, plannerClipIndex: null };
          }
          if (!segment.plannerClipIndex) segment.plannerClipIndex = Number(frame.beat.clipIndex) || null;
          segment.frames.push(frame);
          segment.duration += beatDur;
        }
        if (segment.frames.length) segments.push(segment);
      }

      const lookImgTotal = frames.filter((f) => f.image).length + (character ? 1 : 0) + locationReferences.size;
      if (lookImgTotal > 0) {
        ctxRef.current.studioProject?.upsertAssistantCard?.({
          type: 'look_ready',
          imageCount: lookImgTotal,
          awaitingApproval: false,
          stage: 'look',
        }, { replaceType: true });
      }
      const engineDisplay = `${videoEngineDisplayName(activeVideoEngine)} (${activeResLabel})`;
      setStage('motion', activeTemplate === 'collageBroll' ? `Gate 3: Assembling ${segments.length} stop-motion paper-collage B-roll clip${segments.length === 1 ? '' : 's'} on ${engineDisplay}...` : `Creating ${segments.length === 1 ? 'your video' : `${segments.length} video sections`} on ${engineDisplay}...`);
      ctxRef.current.studioProject?.upsertAssistantCard?.({
        type: 'making_shots',
        completedCount: 0,
        totalCount: segments.length,
        active: true,
        stage: 'shots',
      }, { replaceType: true });
      const clips = new Array(segments.length);
      for (let index = 0; index < segments.length; index += 1) {
        throwIfStopped();
        const segmentPlan = segments[index];
        const segmentFrames = segmentPlan.frames;
        const leadFrame = segmentFrames[0];
        const segmentBeatIds = segmentFrames.map((item) => String(item.beat.id));
        const existingSegment = options.resume ? (readWorkspace().assets || []).find((asset) => {
          if (!matchesRender(asset, storyId, activeVideoEngine, activeResolution, plan.renderId)) return false;
          const savedBeatIds = (asset.beatIds || [asset.beatId]).filter((id) => id != null).map(String);
          if (savedBeatIds.length > 0) {
            return savedBeatIds.length === segmentBeatIds.length && savedBeatIds.every((id, savedIndex) => id === segmentBeatIds[savedIndex]);
          }
          return Number(asset.clipIndex) === index + 1;
        }) : null;
        if (existingSegment?.url) {
          clips[index] = existingSegment.url;
          updateWorkspace({ stageMessage: `Restored saved video section ${index + 1} of ${segments.length}.` });
          continue;
        }
        let elapsed = 0;
        const timeline = segmentFrames.map(({ beat }) => {
          const lineDirections = (beat.spokenLines || []).map((line) => `${line.speakerId} says "${line.text}" with ${line.delivery || 'natural, emotionally truthful delivery'}`).join('; ');
          const item = `[${elapsed}-${elapsed + beat.duration}s] Scene ${beat.sceneNumber}, ${beat.label}. Visual/action and facial expression: ${beat.text}. Camera: ${beat.cameraMove}. ${lineDirections || (beat.narration ? `Narration: “${beat.narration}”` : '')} ${beat.dialogue ? `Dialogue: ${beat.dialogue}` : ''} ${beat.audio ? `Scene audio: ${beat.audio}` : ''}`;
          elapsed += beat.duration;
          return item;
        }).join('\n');
        const priorHandoff = index > 0
          ? previousClipHandoff(plan.clips?.[index - 1], segments[index - 1].frames.at(-1)?.beat)
          : null;
        const prevSegmentLines = index > 0
          ? segments[index - 1].frames.flatMap(({ beat }) => (beat.spokenLines || []).length
            ? beat.spokenLines
            : beat.narration ? [{ speakerId: 'narrator', text: beat.narration, delivery: 'Natural continuous flow' }] : [])
          : [];
        const prevLastLine = prevSegmentLines.length ? prevSegmentLines[prevSegmentLines.length - 1] : null;
        const engineSpeechName = videoEngineDisplayName(activeVideoEngine);
        const voiceFlowContinuityCue = index > 0 && effectiveVoiceEnabled && !isExternalVoiceTrack
          ? ` [CONTINUOUS VOICE FLOW FROM CLIP ${index}: This clip continues IMMEDIATELY after Clip ${index}${prevLastLine ? ` (which ended on ${prevLastLine.speakerId} saying "${prevLastLine.text}" with ${prevLastLine.delivery || 'natural continuous flow'})` : ''}. ${priorHandoff?.audio ? `Audio handoff spec: ${priorHandoff.audio}. ` : ''}STRICTLY LOCK THE EXACT SAME VOICE FLOW as Clip 1 and Clip ${index}: keep identical vocal timbre, pitch register, speaking speed/WPM, cadence, warmth, breath rhythm, accent, microphone proximity, and room tone. Do NOT reset vocal energy, do NOT sound like a new narrator or fresh take, and continue seamlessly mid-flow on the exact next thought.]`
          : '';
        const audioDirection = isExternalVoiceTrack
          ? `An external user-supplied voiceover track will be synced in post-production. Generate ZERO speech, ZERO narration, and ZERO spoken dialogue in this ${engineSpeechName} clip${options.soundEffectsEnabled === false ? '; keep audio silent.' : '; generate ONLY subtle, restrained visual-synced foley and quiet location ambience so the external voiceover plays cleanly.'}`
          : !effectiveVoiceEnabled
            ? `Generate this clip's audio natively together with its video: silent performance with location-appropriate ambience${options.soundEffectsEnabled === false ? ' and no foreground effects' : ' plus restrained, realistic sound effects only when a visible action triggers them'}. No speech, voiceover track, or music.`
            : `Generate all speech and sound natively as part of this ${engineSpeechName} video clip; do not create a separate voiceover or TTS asset. Speak only the exact supplied lines, once, in their specified beat-local time windows. Use ${voiceDirection} consistently across every line and clip: lock vocal identity, timbre, pitch range, accent, cadence, and pronunciation to Google prebuilt voice "${googlePrebuiltVoice}" and seed=${storyVoiceSeed}; follow each line's detailed delivery direction for emotion, subtext, pace, pauses, breath, emphasis, pitch and intensity. Make character voices match the visible speaker and synchronize mouth movement to the exact words. Keep narration clearly off-screen when its speakerId is narrator. ${options.soundEffectsEnabled === false ? 'Use only quiet, location-appropriate ambience under speech; no foreground SFX or music.' : 'Add natural location ambience and specific, restrained SFX only at the visible triggers and timings in the beat cues; match distance, material, intensity and decay, and leave dialogue intelligible.'} Carry room tone and speaker identity smoothly through continuous shots. Do not invent extra dialogue, effects or music.${voiceFlowContinuityCue}`;
        const hasAgentOmniSpec = directsFilm && !useMaya && !useHappyWan && !useMagi2 && Boolean(plan.clips?.[index]?.omniFlashPrompt);
        const visualDirection = hasAgentOmniSpec
          ? plan.clips[index].omniFlashPrompt
          : isCustomMode
            ? `Custom cinematic production (${activeAspectRatio}) via Reference-to-Video (no per-beat keyframes). Strictly follow the visual style bible: ${customStyleSummary}. ${plan.styleBible?.forbiddenLooks ? `Forbidden looks: ${plan.styleBible.forbiddenLooks}. ` : ''}Use the attached character sheet(s) strictly for identity and wardrobe, and use the location reference(s) strictly for geography and materials (do NOT copy reference framing as an opening lineup). Stage natural camera coverage, genuine human emotion, subtle micro-expressions, held gazes, natural breathing pauses, and chronological cause -> physical contact -> sound -> reaction across beats. Preserve rigid skeletal anatomy while walking, turning, or spinning, planted footsteps on the ground plane, true 9.8 m/s² Earth gravity, and rigid unwarped building architecture.`
            : activeTemplate === 'microDrama'
              ? `Grounded photoreal vertical micro-drama via Reference-to-Video (no per-beat keyframes), never glossy or airbrushed. Natural skin tones with fine visible skin texture, realistic hair and fabric, and motivated photographic lighting. Use the character sheet(s) for cast identity/wardrobe and location plate(s) for room geography only (never copy reference framing). Build genuine emotional flow and contrast across the scene: stillness before movement, subtle intake of breath, jaw or brow micro-expressions, held eye contact, natural conversational pauses, and evolving reactions between speaker and listener — never flat default acting. Follow every beat's dialogue delivery with matching mouth sync, posture, and gesture while non-speaking characters hold natural silent reactions. Preserve rigid skeletal anatomy, two arms/hands and five articulated fingers per hand while walking, turning, or spinning, planted heel-to-toe footsteps with zero foot-sliding, true 9.8 m/s² gravity, and rigid Euclidean walls/buildings with zero perspective warping or morphing.`
              : activeTemplate === 'productAd'
                ? `Vertical 9:16 commercial product film. ${productBible ? `Product details: ${productBible}. ` : ''}Preserve the approved product design, shape, materials, colors, logo, cast, and world continuity. Play the beats as a smooth, continuous camera progression from keyframe to keyframe (smooth zoom-in, zoom-out, push-in, pull-back, dolly pan, or orbital camera movement between compositions—never flash wipes or abrupt transition jumps) with sculpted commercial lighting and macro depth of field.`
                : activeTemplate === 'collageBroll'
                  ? `Editorial halftone paper-collage stop-motion B-roll assembly (${activeAspectRatio}). Open on the pure flat uncoated paper color field (<START_FRAME>) and assemble the 3-6 B&W halftone photographic cutouts and colored cardstock accents sequentially with crisp stop-motion timing into the exact completed collage (<END_FRAME>), then hold steady. Zero camera movement, zero zoom, zero text, zero numbers, zero logos.`
                  : `Zack D Films vertical 3D educational explainer. Preserve the approved stylized clay/plastic character and world design. Play the beats as a fast, curiosity-driven visual explanation with expressive animation, accurate internal cutaways where relevant, vibrant rim-lit 3D, macro depth of field and clean transitions.`;
        const omniReferences = [];
        const currentStoryAssets = (readWorkspace().assets || []).filter((asset) => asset.storyId === storyId);
        const usedCharacterIds = [...new Set(segmentFrames.flatMap(({ beat }) => beat.characterIds || []))];
        const individualCharacterSheets = usedCharacterIds.map((characterId) => currentStoryAssets.find((asset) => String(asset.characterId) === String(characterId) && asset.assetRole === 'character-sheet')).filter(Boolean);
        const lockedCharacterSheets = individualCharacterSheets.length ? individualCharacterSheets : (character ? [{ url: character, role: 'cast bible' }] : []);
        const usesRefToVideoFlow = skipKeyframes;
        if (usesRefToVideoFlow) {
          const generatedPropRef = currentStoryAssets.find((asset) => asset.assetRole === 'product-reference');
          for (const { url: primaryProductUrl } of [...productReferenceAssets, generatedPropRef].filter(Boolean)) {
            omniReferences.push({ url: primaryProductUrl, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: 'exact product appearance' });
          }
          if (lockContinuity) for (const sheet of lockedCharacterSheets) {
            const identity = characters.find((item) => String(item.id) === String(sheet.characterId));
            if (!omniReferences.some((r) => r.url === sheet.url)) {
              omniReferences.push({ url: sheet.url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: identity ? `locked cast ${identity.name}` : 'locked cast' });
            }
          }
          for (const charAsset of characterReferenceAssets) {
            if (!omniReferences.some((r) => r.url === charAsset.url)) {
              omniReferences.push({ url: charAsset.url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: 'user character reference' });
            }
          }
          const usedLocationIds = [...new Set(segmentFrames.flatMap(({ beat }) => beat.locationIds || []))];
          if (!usedLocationIds.length && locationReferences.size === 1) usedLocationIds.push(...locationReferences.keys());
          for (const locationId of usedLocationIds) {
            const image = locationReferences.get(String(locationId))
              || currentStoryAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.assetRole === 'location-reference')?.url
              || currentStoryAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload')?.url;
            if (image && !omniReferences.some((r) => r.url === image)) {
              omniReferences.push({ url: image, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: `location ${locationId} geography only (do not copy framing)` });
            }
          }
          for (const locAsset of locationUploadedAssets) {
            if (!omniReferences.some((r) => r.url === locAsset.url)) {
              omniReferences.push({ url: locAsset.url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: 'user location geography only (do not copy framing)' });
            }
          }
          for (const styleAsset of styleUploadedAssets) {
            if (!omniReferences.some((r) => r.url === styleAsset.url)) {
              omniReferences.push({ url: styleAsset.url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: 'visual palette, lighting mood, and storyboard guide only (not an opening frame)' });
            }
          }
        } else {
          if (productReferenceAssets.length) {
            omniReferences.push({ url: productReferenceAssets[0].url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: 'exact product appearance' });
          }
          if ((activeTemplate !== 'productAd' || !productReferenceAssets.length) && lockContinuity) {
            for (const sheet of lockedCharacterSheets) omniReferences.push({ url: sheet.url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: sheet.role || 'character' });
          }
          const usedLocationIds = [...new Set(segmentFrames.flatMap(({ beat }) => beat.locationIds || []))];
          for (const locationId of usedLocationIds) {
            const locationAsset = currentStoryAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.assetRole === 'location-reference')
              || currentStoryAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload');
            if (locationAsset && omniReferences.length < 2) omniReferences.push({ url: locationAsset.url, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: `location ${locationId}` });
          }
          const engineMaxRefsForBeatFrames = useHappyWan
            ? 10
            : useMagi2
              ? (activeResolution === '1080p' ? 10 : 9)
              : useMaya
                ? 8
                : 4;
          const intermediateLimit = Math.max(2, engineMaxRefsForBeatFrames - 2);
          segmentFrames.slice(1, Math.min(segmentFrames.length - 1, 1 + intermediateLimit)).forEach((frame) => {
            if (frame.image) omniReferences.push({ url: frame.image, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, beat: frame.beat });
          });
        }
        // Always capture the exact last frame of the preceding provider-sized clip across Auto, Manual, and Agent modes
        // so Clip N+1 starts seamlessly from Clip N's ending frame with zero jump or gap (except Collage B-Roll,
        // where each beat intentionally opens on its own pure flat semantic #HEX color field).
        let continuationFrame = null;
        if (activeTemplate !== 'collageBroll' && priorHandoff?.type !== 'intentional_cut' && index > 0 && clips[index - 1]) {
          updateWorkspace({ stageMessage: `Capturing last frame of section ${index} for seamless continuation into section ${index + 1}...` });
          try {
            const frameResponse = await fetch(getApiUrl('/api/ugc/pipeline-c/extract-ending-frame'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), signal: productionController.signal, body: JSON.stringify({ videoUrl: clips[index - 1], storyId, clipIndex: index }) });
            const frameData = await frameResponse.json().catch(() => ({}));
            if (!frameResponse.ok || !frameData.frame) throw new Error(frameData.error || `Could not prepare the continuation frame for clip ${index + 1}.`);
            continuationFrame = frameData.frame;
            addAsset({ kind: 'Images', title: `Clip ${index} ending frame - continuation`, url: continuationFrame, badge: 'CONTINUITY FRAME', assetRole: 'continuity-frame', clipIndex: index });
          } catch (frameFailure) {
            if (frameFailure?.name === 'AbortError') throw frameFailure;
            console.warn(`[Pipeline C] Ending-frame extraction failed for clip ${index + 1}; continuing from storyboard keyframe/references:`, frameFailure.message);
            updateWorkspace({ stageMessage: `Continuing section ${index + 1} from storyboard references.` });
          }
        }
        // Vivix disables side references in first-frame mode. Keep the cast and
        // location sheets and supply the preceding frame as a reference instead.
        if (useMaya && usesRefToVideoFlow && continuationFrame) {
          if (/^https:\/\//i.test(continuationFrame)) {
            omniReferences.unshift({ url: continuationFrame, role: 'previous ending frame for motion and blocking' });
          }
          continuationFrame = null;
        }
        const useLastFrameContinuation = Boolean(continuationFrame);
        const isCollageClip = activeTemplate === 'collageBroll' && Boolean(leadFrame?.image);
        const collageBeatColor = isCollageClip ? resolveCollageColorFieldForBeat(leadFrame.beat, index) : null;
        const collageFirstFrameDataUrl = isCollageClip ? createFlatPaperColorFieldDataUrl(collageBeatColor.hex, activeAspectRatio) : '';
        const collageLastFrameUrl = isCollageClip ? leadFrame.image : undefined;
        const collageGenerateAudio = !isExternalVoiceTrack && Boolean(effectiveVoiceEnabled || options.soundEffectsEnabled !== false);
        const shouldGenerateClipAudio = useMagi2
          ? (!isExternalVoiceTrack && options.soundEffectsEnabled !== false)
          : (activeTemplate === 'collageBroll' ? collageGenerateAudio : !isExternalVoiceTrack);

        // Keyframe-to-Keyframe start & end anchors for Auto and Manual modes (!usesRefToVideoFlow):
        // - Start anchor: continuationFrame (if Clip 2+) or leadFrame.image (Beat 1 keyframe)
        // - End anchor: last beat's generated keyframe in this segment (so the clip literally transitions Keyframe -> Keyframe!)
        const useOpeningKeyframe = !isCollageClip && !usesRefToVideoFlow && !useLastFrameContinuation && Boolean(leadFrame?.image);
        const startKeyframeUrl = isCollageClip
          ? (collageFirstFrameDataUrl || collageLastFrameUrl)
          : (useLastFrameContinuation ? continuationFrame : useOpeningKeyframe ? leadFrame.image : undefined);
        const rawEndBeatImage = !isCollageClip && !usesRefToVideoFlow
          ? (segmentFrames.length > 1 ? segmentFrames[segmentFrames.length - 1]?.image : (useLastFrameContinuation ? leadFrame?.image : undefined))
          : undefined;
        const endKeyframeUrl = isCollageClip
          ? (collageFirstFrameDataUrl && collageLastFrameUrl ? collageLastFrameUrl : undefined)
          : (rawEndBeatImage && rawEndBeatImage !== startKeyframeUrl ? rawEndBeatImage : undefined);

        if (useLastFrameContinuation && leadFrame?.image && leadFrame.image !== endKeyframeUrl && !omniReferences.some((r) => r.url === leadFrame.image)) {
          omniReferences.push({ url: leadFrame.image, slot: omniReferences.length, tag: `@image${omniReferences.length + 1}`, role: 'target composition for next beat' });
        }
        const filteredOmniRefs = omniReferences.filter((r) => r?.url && r.url !== startKeyframeUrl && r.url !== endKeyframeUrl);

        // Per-engine visual reference budget (HappyWan up to 50 -> cap 10 for crisp direction, Magic 9-10, MAYA 8, Omni Flash 4).
        const engineTotalRefBudget = useHappyWan
          ? 10
          : useMagi2
            ? (activeResolution === '1080p' ? 10 : 9)
            : useMaya
              ? 8
              : 4;
        const usedFrameSlots = (startKeyframeUrl ? 1 : 0) + (endKeyframeUrl ? 1 : 0);
        const maxSideRefs = isCollageClip ? 0 : Math.max(0, engineTotalRefBudget - usedFrameSlots);
        const refPriority = (ref) => {
          const role = String(ref?.role || '').toLowerCase();
          if (role.startsWith('previous ending frame')) return 0;
          if (ref?.beat) return 1; // Prioritize intermediate beat keyframes in Keyframe-to-Keyframe mode
          if (activeTemplate === 'productAd' && !usesRefToVideoFlow) {
            if (/product|prop/.test(role)) return 2;
            if (/cast|character/.test(role)) return 3;
            if (/location/.test(role)) return 4;
            return 5;
          }
          if (usesRefToVideoFlow) {
            if (/locked cast/.test(role)) return 1;
            if (/character/.test(role)) return character ? 4 : 1;
            if (/product|prop/.test(role)) return 2;
            if (/location/.test(role)) return 3;
            return 4;
          }
          if (/product|prop/.test(role)) return 2;
          if (/cast|character/.test(role)) return 3;
          return 4;
        };
        const sortedOmniRefs = [...filteredOmniRefs].sort((a, b) => refPriority(a) - refPriority(b));
        // In multi-reference mode the prior frame occupies image 1.
        const refOffset = (useHappyWan || useMagi2) && startKeyframeUrl && !endKeyframeUrl ? 1 : 0;
        const cappedOmniReferences = sortedOmniRefs.slice(0, maxSideRefs).map((ref, idx) => ({
          ...ref,
          slot: idx,
          tag: `@image${idx + 1 + refOffset}`,
        }));
        const cappedReferenceDirection = cappedOmniReferences
          .filter((reference) => reference.role || reference.beat)
          .map((reference, refIdx) => {
            const ordinal = ['first', 'second', 'third', 'fourth'][refIdx + refOffset] || `attached #${refIdx + 1}`;
            if (reference.beat) {
              return `The ${ordinal} attached reference image (${reference.tag}) is the intermediate scene keyframe for ${reference.beat.label || `Beat ${reference.beat.id}`}: progress camera and action smoothly through it in storyboard order.`;
            }
            return `The ${ordinal} attached reference image (${reference.tag}) controls ONLY the locked ${reference.role}: match its exact identity, proportions, materials, and visual details without copying reference-sheet framing.`;
          })
          .join(' ');
        const omniPhysicsAndAnatomyLock = 'Natural real-time speed obeying 9.8 m/s² Earth gravity, realistic mass, inertia, and planted heel-to-toe ground contact (no foot-sliding or floating props). Keep human skeletal anatomy, limb lengths, facial bone structure, wardrobe, and five-fingered hands 100% rigid and invariant while walking, turning, or spinning, and keep building walls, windows, floors, and perspective lines rigid and unwarped throughout.';
        const firstAction = refOffset && sortedOmniRefs.length
          ? 'Image 1 (@image1) is the preceding ending frame. Continue its exact motion, positions, wardrobe, lighting and prop ownership without replaying any action or dialogue.'
          : useLastFrameContinuation && endKeyframeUrl
          ? 'Start IMMEDIATELY from <START_FRAME> (the exact ending frame of the preceding clip) and transition smoothly and continuously across the beats into <END_FRAME> (the target scene keyframe), preserving subject identity, wardrobe, prop ownership, lighting, and natural camera motion without resetting or replaying prior action.'
          : useLastFrameContinuation
            ? 'Start IMMEDIATELY from the supplied exact ending frame screenshot of the preceding clip and continue the same uninterrupted motion, preserving subject position, who holds each prop, blocking, eyelines, screen direction, emotional state, wardrobe, product orientation, and lighting. Smoothly transition from this exact opening frame into the next storyboard beats without resetting or replaying the previous action or dialogue.'
            : useOpeningKeyframe && endKeyframeUrl
              ? 'Keyframe-to-Keyframe progression: begin at 00:00 on <START_FRAME>, progress smoothly with motivated camera movement and natural physical motion through any intermediate beat keyframes in storyboard order, and arrive seamlessly at <END_FRAME> by the end of the shot.'
              : useOpeningKeyframe
                ? 'Use the provided generated keyframe as the exact opening composition and smoothly move the camera (zoom in, zoom out, push-in, pull-back, pan, or orbit) through the storyboard action.'
                : priorHandoff?.type === 'continuation'
                  ? 'Continue directly from the preceding clip’s planned ending state: preserve action, prop ownership, blocking, eyelines, screen direction, emotion, wardrobe, product orientation, lighting, and audio perspective. Use the preceding ending frame if supplied, the locked cast/location/product references and the written handoff. Do not replay the previous action or dialogue.'
                  : priorHandoff?.type === 'intentional_cut'
                    ? 'This is an intentional cut. Start a fresh composition in the new scene using its location reference; preserve cast identity, product appearance and relevant story facts, but do not imitate the previous clip ending.'
                    : 'Begin directly as a cinematic shot anchored to the attached location, cast, and product references; never frame reference sheets as a lineup or collage board.';
        const compiledClipPrompt = !directsFilm ? plan.clips?.[index]?.compiledPrompt : '';
        const collageAssemblySequence = isCollageClip
          ? (leadFrame.beat.assemblyOrder
            || (Array.isArray(leadFrame.beat.cutoutElements) && leadFrame.beat.cutoutElements.length
              ? `Slide and snap these cutout groups sequentially into place: ${leadFrame.beat.cutoutElements.join(' -> ')}`
              : `Assemble ${leadFrame.beat.metaphor || leadFrame.beat.text} piece by piece from base structure to hero B&W halftone subject and colored cardstock accents`))
          : '';
        const collageSpokenCue = isCollageClip && shouldGenerateClipAudio && !useMagi2 && (leadFrame.beat.spokenLines || []).length > 0
          ? ` Speak the exact line once in ${voiceDirection} (seed=${storyVoiceSeed}): ${(leadFrame.beat.spokenLines || []).map((l) => `"${l.text}"`).join(' ')} with subtle dry paper-slide and cardstock-snap foley only; no music.`
          : isCollageClip && shouldGenerateClipAudio
            ? ' Subtle dry tactile paper-slide and cardstock-snap foley synced to each cutout placement only; no speech, no music.'
            : ' No sound, no speech, no music.';
        const magiAudioDirection = options.soundEffectsEnabled === false || !shouldGenerateClipAudio
          ? 'Silent visual performance with zero speech and zero background music.'
          : 'Realistic synchronized environmental foley and ambient room tone ONLY; strictly NO speech, NO narration, and NO background music.';
        const effectiveAudioDirection = useMagi2 ? magiAudioDirection : audioDirection;
        const baseMotionPrompt = isCollageClip
          ? `Paper-collage stop-motion assembly, using <START_FRAME> as the exact empty first frame and <END_FRAME> as the exact completed last frame. In one continuous locked-off ${activeAspectRatio === '16:9' ? 'widescreen 16:9' : 'vertical 9:16'} shot, open on the empty flat ${collageBeatColor.colorName} (${collageBeatColor.hex}) paper field. Assemble the scene piece by piece with crisp physical stop-motion timing: ${collageAssemblySequence}. End by holding the supplied completed composition in <END_FRAME> steadily for the final second. Preserve the exact ${activeAspectRatio} framing, ${collageBeatColor.hex} color field, ${collageBeatColor.accents.join(', ')} colored cardstock accents, uncoated paper grain, B&W halftone dots, thin warm-cream (#F5EBD6) keylines, crisp cut edges and soft physical drop shadows. Restrained tactile 2D paper craft only. Single continuous shot, no scene cuts, no camera movement, no zoom, no morphing, no new objects, no text, no letters, no numbers, no logos, no watermark, no UI.${collageSpokenCue}`
          : compiledClipPrompt
            ? `${compiledClipPrompt}\nClip ${index + 1} of ${segments.length}.${priorHandoff ? ` LLM continuity handoff from Clip ${index}: ${JSON.stringify(priorHandoff)}.` : ''}\n${cappedReferenceDirection}\n[Audio: ${effectiveAudioDirection}]\n${firstAction} ${omniPhysicsAndAnatomyLock} Generate exactly ${segmentPlan.duration} seconds in ${activeAspectRatio === '16:9' ? 'widescreen 16:9' : 'vertical 9:16'}. Keep speaker identity, voice flow, and delivery 100% consistent across clips. Do not add captions, logos, or watermark.`
            : `${visualDirection}\nTopic: ${effectiveTopic}\nStory arc: ${plan.storyArc || ''}\nClip ${index + 1} of ${segments.length}. ${priorHandoff ? `Planned handoff: ${JSON.stringify(priorHandoff)}.` : ''}\n${timeline}\n${cappedReferenceDirection}\n[Audio: ${effectiveAudioDirection}]\n${firstAction} ${omniPhysicsAndAnatomyLock} Generate exactly ${segmentPlan.duration} seconds in ${activeAspectRatio === '16:9' ? 'widescreen 16:9' : 'vertical 9:16'}. Keep speaker identity, voice flow, and delivery 100% consistent across clips. Do not add captions, logos, or watermark.`;
        const task = isCollageClip || Boolean(startKeyframeUrl && endKeyframeUrl)
          ? 'reference_to_video'
          : useLastFrameContinuation || useOpeningKeyframe
            ? 'image_to_video'
            : usesRefToVideoFlow
              ? (cappedOmniReferences.length ? 'reference_to_video' : 'text_to_video')
              : 'image_to_video';

        // Per-clip R2 idempotency checkpoint: if this exact clip already succeeded in a prior run, resume without re-billing
        const clipIdempotencyKey = buildClientClipIdempotencyKey(storyId, index + 1, JSON.stringify([baseMotionPrompt, activeResolution, activeAspectRatio, segmentPlan.duration, sortedOmniRefs.map(ref => ref.url), startKeyframeUrl, endKeyframeUrl]), activeVideoEngine);
        let restoredFromCheckpoint = null;
        try {
          const cpResp = await fetch(getApiUrl(`/api/ugc/pipeline-c/clip-checkpoint/${encodeURIComponent(clipIdempotencyKey)}`), {
            headers: await getAuthHeaders(),
            signal: productionController.signal,
          });
          if (cpResp.ok) {
            const cpData = await cpResp.json().catch(() => ({}));
            if (cpData?.found && cpData?.checkpoint?.videoUrl) {
              restoredFromCheckpoint = cpData.checkpoint;
            }
          }
        } catch {
          // Proceed with fresh generation if checkpoint lookup unavailable
        }

        let videoUrl = restoredFromCheckpoint?.videoUrl || '';
        let segmentCredits = Number(restoredFromCheckpoint?.creditsCharged) || 0;
        let finalUsedPrompt = baseMotionPrompt;

        if (restoredFromCheckpoint) {
          updateWorkspace({ stageMessage: `Restored checkpointed video section ${index + 1} of ${segments.length} (no re-billing).` });
        } else if (useMaya) {
          throwIfStopped();
          const mayaHeaders = await getAuthHeaders({ 'Content-Type': 'application/json' });
          const mayaSideUrls = sortedOmniRefs.slice(0, 8).map((r) => r.url).filter(Boolean);
          const mayaRes = await runMayaPipelineClip({
            sceneId: clipIdempotencyKey,
            prompt: finalUsedPrompt,
            firstFrame: startKeyframeUrl,
            lastFrame: endKeyframeUrl,
            referenceImages: startKeyframeUrl ? [] : mayaSideUrls,
            duration: Math.max(5, Math.min(15, Math.round(segmentPlan.duration))),
            aspectRatio: activeAspectRatio,
            resolution: activeResolution,
            headers: mayaHeaders,
            signal: productionController.signal,
            onProgress: (msg) => updateWorkspace({ stageMessage: `Section ${index + 1}/${segments.length} · ${msg}` }),
          });
          videoUrl = mayaRes.videoUrl;
          segmentCredits = mayaRes.creditsCharged;
          refreshShorts?.();

          void fetch(getApiUrl('/api/ugc/pipeline-c/clip-checkpoint'), {
            method: 'POST',
            headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              key: clipIdempotencyKey,
              storyId,
              clipIndex: index + 1,
              videoUrl,
              durationSec: segmentPlan.duration,
              creditsCharged: segmentCredits,
            }),
          }).catch(() => {});
        } else if (useMagi2 || useHappyWan) {
          throwIfStopped();
          const magiHeaders = await getAuthHeaders({ 'Content-Type': 'application/json' });
          const magiMaxSide = useHappyWan ? 48 : activeResolution === '1080p' ? 8 : 7;
          const magiSideUrls = sortedOmniRefs.slice(0, magiMaxSide).map((r) => r.url).filter(Boolean);
          const magiMaxDur = getCinemaVideoGenerationMaxDuration(activeVideoEngine, activeResolution);
          const magiRes = await runMagi2PipelineClip({
            engine: activeVideoEngine,
            prompt: finalUsedPrompt,
            firstFrame: startKeyframeUrl,
            lastFrame: endKeyframeUrl,
            referenceImages: magiSideUrls,
            duration: Math.max(useHappyWan ? 1 : 4, Math.min(magiMaxDur, Math.round(segmentPlan.duration))),
            aspectRatio: activeAspectRatio,
            resolution: activeResolution,
            generateAudio: shouldGenerateClipAudio,
            headers: magiHeaders,
            signal: productionController.signal,
            onProgress: (msg) => updateWorkspace({ stageMessage: `Section ${index + 1}/${segments.length} · ${msg}` }),
          });
          videoUrl = magiRes.videoUrl;
          segmentCredits = magiRes.creditsCharged;
          refreshShorts?.();

          void fetch(getApiUrl('/api/ugc/pipeline-c/clip-checkpoint'), {
            method: 'POST',
            headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              key: clipIdempotencyKey,
              storyId,
              clipIndex: index + 1,
              videoUrl,
              durationSec: segmentPlan.duration,
              creditsCharged: segmentCredits,
            }),
          }).catch(() => {});
        } else {
          const clipExpectedScript = segmentFrames
            .flatMap(({ beat }) => (beat.spokenLines || []).map((l) => l.text))
            .filter(Boolean)
            .join(' ')
            .trim();
          const enforceVerbatimGate = (plan.inputClassification?.contentSource === 'script' || options.inputType === 'verbatim_script')
            && !isExternalVoiceTrack
            && effectiveVoiceEnabled
            && Boolean(clipExpectedScript);
          const MAX_VERBATIM_ATTEMPTS = enforceVerbatimGate ? 3 : 1; // 1 initial + up to 2 retries
          let safetyRewordUsed = false;

          for (let attempt = 1; attempt <= MAX_VERBATIM_ATTEMPTS; attempt += 1) {
            throwIfStopped();
            const attemptPrompt = attempt > 1
              ? `${finalUsedPrompt}\n[VERBATIM SPEECH RETRY ${attempt - 1}: Speak EVERY word of the exact script clearly and verbatim without paraphrasing, skipping, or mispronouncing: "${clipExpectedScript}"]`
              : finalUsedPrompt;
            const response = await fetch(getApiUrl('/api/omni-i2v'), {
              method: 'POST',
              headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
              signal: productionController.signal,
              body: JSON.stringify({
                model: 'gemini-omni-1.2-flash',
                task,
                image: startKeyframeUrl,
                ...(endKeyframeUrl ? { lastFrameImage: endKeyframeUrl } : {}),
                voice: selectedVoiceId,
                voiceName: googlePrebuiltVoice,
                tempoWpm: voiceTempoWpm,
                seed: storyVoiceSeed,
                ref_images: cappedOmniReferences.map(({ url, slot, tag, role }) => ({ url, slot, tag, role })),
                multiReferenceMode: cappedOmniReferences.length > 0,
                prompt: attemptPrompt,
                motionPrompt: attemptPrompt,
                duration: segmentPlan.duration,
                aspectRatio: activeAspectRatio,
                resolution: activeResolution,
                generateAudio: shouldGenerateClipAudio,
                storyId,
                assetRole: 'omni-segment',
                assetTitle: segments.length === 1 ? `${template.name} final video` : `${template.name} segment ${index + 1}`,
                clipIndex: index + 1,
                finalCut: segments.length === 1 && !isExternalVoiceTrack,
                beatIds: segmentFrames.map((item) => item.beat.id),
                nodeId: `pipeline_c_${activeTemplate || 'custom'}_${Date.now()}_${index}`,
              }),
            });
            const data = await response.json().catch(() => ({}));

            // First-class provider safety block: server already refunded; reword to emotion-only phrasing and retry once
            if (!response.ok && data.errorCode === 'SAFETY_BLOCK' && !safetyRewordUsed) {
              safetyRewordUsed = true;
              finalUsedPrompt = rewordPromptForSafetyClient(finalUsedPrompt);
              updateWorkspace({ stageMessage: `Section ${index + 1} hit a safety filter.${data.refunded ? ' Credits refunded.' : ''} Rewording to emotion-only phrasing and retrying once...` });
              attempt -= 1;
              continue;
            }

            const candidateUrl = data.videoUrl || data.url || data.urls?.[0];
            if (!response.ok || !candidateUrl) {
              const generationFailure = new Error(data.error || `Could not create video section ${index + 1}.`);
              generationFailure.status = response.status;
              generationFailure.errorCode = data.errorCode;
              throw generationFailure;
            }
            videoUrl = candidateUrl;
            const resLower = String(activeResolution).toLowerCase();
            const fallbackRate = resLower === '1080p' ? 13 : (resLower === '360p' || resLower === '320p') ? 2.7 : 8;
            segmentCredits = Number(data.creditsCharged) || Math.ceil(fallbackRate * segmentPlan.duration);
            refreshShorts?.();
            break;
          }

          // Persist per-clip checkpoint to R2 for zero-rebill resume on later clip failures
          void fetch(getApiUrl('/api/ugc/pipeline-c/clip-checkpoint'), {
            method: 'POST',
            headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              key: clipIdempotencyKey,
              storyId,
              clipIndex: index + 1,
              videoUrl,
              durationSec: segmentPlan.duration,
              creditsCharged: segmentCredits,
            }),
          }).catch(() => {});
        }

        clips[index] = videoUrl;
        const segmentBadge = segments.length === 1 && !isExternalVoiceTrack
          ? (`FINAL CUT · ${videoEngineDisplayName(activeVideoEngine)}`)
          : `${videoEngineDisplayName(activeVideoEngine)} ${activeResLabel} · AUDIO`;
        addAsset({ kind: 'Videos', title: segments.length === 1 ? `${template.name} final video` : `${template.name} segment ${index + 1} · ${segmentPlan.duration}s`, url: videoUrl, prompt: finalUsedPrompt, beatId: leadFrame.beat.id, beatIds: segmentFrames.map((item) => item.beat.id), badge: segmentBadge, assetRole: 'omni-segment', clipIndex: index + 1, renderId: plan.renderId, videoEngine: activeVideoEngine, resolution: activeResolution, finalCut: segments.length === 1 && !isExternalVoiceTrack, duration: segmentPlan.duration, creditsCharged: segmentCredits, nativeAudio: true });
        for (const sf of segmentFrames) {
          ctxRef.current.studioProject?.recordBeatVersion?.({
            beatId: sf.beat.id,
            videoUrl,
            keyframeUrl: sf.image || null,
            instruction: 'Initial render',
          });
        }
        ctxRef.current.studioProject?.upsertAssistantCard?.({
          type: 'making_shots',
          completedCount: index + 1,
          totalCount: segments.length,
          active: index + 1 < segments.length,
          stage: 'shots',
        }, { replaceType: true });
        updateWorkspace({ stageMessage: `Created video section ${index + 1} of ${segments.length}.`, failedBeatId: null });
      }

      const existingFinalAsset = options.resume ? (readWorkspace().assets || []).find((asset) => asset.storyId === storyId && asset.kind === 'Videos' && asset.finalCut && plan.renderId && asset.renderId === plan.renderId && asset.videoEngine === activeVideoEngine && asset.resolution === activeResolution && /^https:\/\//i.test(asset.url || '')) : null;
      let finalVideoUrl = existingFinalAsset?.url || clips[0];
      const postMixMusicUrl = (ttsAudioPayload?.role === 'music' ? ttsAudioPayload.url : '') || (options.audio?.role === 'music' && options.audio?.url ? options.audio.url : '');
      const postMixVoiceUrl = isExternalVoiceTrack
        ? (ttsAudioPayload?.url || options.audio?.url || voiceReference || '')
        : '';

      if (isExternalVoiceTrack && !postMixVoiceUrl) throw new Error('The saved voice track is missing. Reattach the recording before export.');

      // Kinetic end-card typography for Product Ad packshot / user-supplied sale, offer, or CTA
      let kineticEndCard = null;
      if (activeTemplate === 'productAd') {
        const userBriefText = `${topic || ''} ${plannerInput || ''}`.trim();
        const saleMatch = userBriefText.match(/\b(\d{1,2}\s*%\s*off|flat\s*\d{1,2}\s*%|buy\s*\d+\s*get\s*\d+|flash\s*sale|mega\s*sale|summer\s*sale|winter\s*sale|festive\s*sale|diwali\s*sale|black\s*friday|limited\s*(?:time\s*)?offer|launch\s*offer|special\s*offer|free\s*shipping|(?:₹|rs\.?|\$|€|£)\s*\d[\d,]*(?:\.\d{1,2})?)/i);
        const ctaMsg = String(plan.adStrategy?.ctaStrategy?.message || plan.copy?.headline || '').trim();
        const ctaAction = String(plan.adStrategy?.ctaStrategy?.action || plan.copy?.cta || '').trim();
        const lastBeatCallout = String(beats[beats.length - 1]?.callout || plan.scenes?.[plan.scenes.length - 1]?.callout || '').trim();
        const badge = saleMatch ? saleMatch[1].replace(/\s+/g, ' ').toUpperCase().slice(0, 30) : '';
        const headline = (badge && !ctaMsg ? badge : (ctaMsg || lastBeatCallout || badge)).slice(0, 60);
        const subline = (ctaAction && ctaAction.toLowerCase() !== headline.toLowerCase() ? ctaAction : (lastBeatCallout && lastBeatCallout.toLowerCase() !== headline.toLowerCase() ? lastBeatCallout : '')).slice(0, 76);
        if (headline || subline) {
          kineticEndCard = {
            badge: badge && badge.toLowerCase() !== headline.toLowerCase() ? badge : '',
            headline,
            subline,
            durationSec: Math.min(3.2, Math.max(2.0, Number(beats[beats.length - 1]?.duration) || 2.8)),
          };
        }
      }

      const needsCompilePass = !existingFinalAsset && (clips.length > 1 || Boolean(postMixMusicUrl) || Boolean(postMixVoiceUrl) || Boolean(kineticEndCard));
      if (needsCompilePass) {
        throwIfStopped();
        setStage('voice', clips.length > 1 ? `Joining ${clips.length} video sections${kineticEndCard ? ' with kinetic packshot text' : ''} into one final video...` : kineticEndCard ? 'Adding kinetic end-card typography to your product packshot...' : 'Mixing voiceover audio track onto video...');
        const response = await fetch(getApiUrl('/api/ugc/compile-ad'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), signal: productionController.signal, body: JSON.stringify({ script: { fullScript: plan.voiceover || beats.map((beat) => beat.dialogue).join(' ') || effectiveTopic }, sceneVideos: clips, hardCuts: true, sceneTrims: segments.map(segment => ({ start: 0, end: segment.duration })), ...(postMixMusicUrl ? { bgMusicUrl: postMixMusicUrl } : {}), ...(postMixVoiceUrl ? { voiceTrackUrl: postMixVoiceUrl } : {}), ...(kineticEndCard ? { kineticEndCard } : {}), nodeId: `pipeline_c_${activeTemplate}_export_${Date.now()}`, storyId, duration: total, nativeAudio: true, aspectRatio: activeAspectRatio, resolution: activeResolution }) });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.taskId) throw new Error(data.error || 'Could not stitch the audiovisual segments.');
        const finalVideo = await waitForExport(data.taskId, (message) => updateWorkspace({ stageMessage: message }), productionController.signal);
        finalVideoUrl = finalVideo.url;
      }
      throwIfStopped();
      const current = readWorkspace();
      const finalBadge = `FINAL CUT · ${videoEngineDisplayName(activeVideoEngine)}`;
      const existingSingleAsset = (current.assets || []).find((asset) => asset.storyId === storyId && asset.kind === 'Videos' && asset.url === finalVideoUrl);
      const finalAsset = existingSingleAsset
        ? { ...existingSingleAsset, title: `${total}s - ${effectiveTopic}`, prompt: plan.voiceover || plan.storyArc, badge: finalBadge, renderId: plan.renderId, videoEngine: activeVideoEngine, resolution: activeResolution, finalCut: true, duration: total, nativeAudio: true }
        : { id: `${Date.now()}-final`, storyId, kind: 'Videos', title: `${total}s - ${effectiveTopic}`, url: finalVideoUrl, prompt: plan.voiceover || plan.storyArc, badge: finalBadge, renderId: plan.renderId, videoEngine: activeVideoEngine, resolution: activeResolution, assetRole: 'final-cut', finalCut: true, duration: total, nativeAudio: true };
      const nextAssets = existingSingleAsset
        ? (current.assets || []).map((asset) => (asset.id === existingSingleAsset.id ? finalAsset : asset))
        : [finalAsset, ...(current.assets || [])];
      const engineSummaryTag = `${videoEngineDisplayName(activeVideoEngine)} ${activeResLabel}`;
      updateWorkspace({ status: 'complete', stageMessage: `Your ${total}s ${template.name} video is ready (${engineSummaryTag}).`, pendingProduction: null, voiceoverUrl: null, voice: options.voice || z3dVoice, soundEffectsUrl: null, assets: nextAssets, history: [...(current.history || []), { role: 'assistant', text: `${template.name} video is ready (${engineSummaryTag})${clips.length > 1 ? '. The video sections have been joined into one continuous story.' : '.'}` }] });
      const recordedVid = ctxRef.current.studioProject?.recordVideoVersion?.({
        url: finalVideoUrl,
        durationSec: total,
        title: `${total}s - ${effectiveTopic}`,
      });
      ctxRef.current.studioProject?.upsertAssistantCard?.({
        type: 'video_ready',
        version: recordedVid?.version || 1,
        durationSec: total,
        url: finalVideoUrl,
        stage: 'video',
      });
      setSelected(finalAsset);
      refreshPersistentAssets();
      void persistProjectSnapshot(readWorkspace()).then(() => refreshSavedStories()).catch((saveFailure) => console.warn('[Story workspace] Could not save the finished story:', saveFailure.message));
      setBoardTab('Scenes');
    } catch (failure) {
      if (stopRequestedRef.current || failure?.name === 'AbortError' || productionController.signal.aborted) {
        setError('');
        updateWorkspace({ status: 'interrupted', stageMessage: 'Generation stopped. You can continue from here or delete this story.', error: '' });
        ctxRef.current.studioProject?.upsertAssistantCard?.({
          type: 'making_shots',
          active: false,
          stopped: true,
          stage: 'shots',
        }, { replaceType: true });
        void persistProjectSnapshot(readWorkspace()).catch(() => {});
      } else {
        const selectedModelRetryHint = failure?.errorCode === 'SAFETY_BLOCK' || failure?.status === 422
          ? ' Select another video model in this project, then retry.'
          : '';
        const failureMessage = `${failure.message || 'Video production failed.'}${selectedModelRetryHint}`;
        setError(failureMessage);
        const wsAfterErr = readWorkspace();
        const errBeats = Array.isArray(wsAfterErr.beats) ? wsAfterErr.beats : [];
        const errAssets = (wsAfterErr.assets || []).filter((a) => matchesRender(a, storyId, activeVideoEngine, activeResolution, wsAfterErr.plan?.renderId));
        const failedBeat = errBeats.find((b) => !errAssets.some((a) => (a.beatIds || [a.beatId]).map(String).includes(String(b.id))));
        updateWorkspace({
          status: 'error',
          stageMessage: failureMessage,
          error: failureMessage,
          ...(failedBeat ? { failedBeatId: failedBeat.id } : {}),
        });
        if (failedBeat) {
          ctxRef.current.studioProject?.upsertAssistantCard?.({
            type: 'beat_failed',
            beatId: failedBeat.id,
            error: failureMessage || 'Shot generation failed (credits refunded).',
            retryMode: 'project',
            stage: 'shots',
          });
        }
        void persistProjectSnapshot(readWorkspace()).catch(() => {});
      }
    } finally {
      if (productionAbortRef.current === productionController) productionAbortRef.current = null;
      busyRef.current = false;
      refreshShorts();
      // Drain next queued edit if user sent an edit while rendering
      const nextQueued = !stopRequestedRef.current ? ctxRef.current.studioProject?.shiftQueuedEdit?.() : null;
      if (nextQueued?.beatId && nextQueued?.instruction) {
        const wsNow = readWorkspace();
        const targetBeat = (wsNow.beats || []).find((b) => String(b.id) === String(nextQueued.beatId));
        if (targetBeat) {
          window.setTimeout(() => { void recreateBeat(targetBeat, nextQueued.instruction); }, 150);
        }
      }
    }
  };

  const handleManualScriptFile = async (event) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.(txt|md|json|fountain)$/i.test(file.name)) {
      setError('Upload a .txt, .md, .json, or .fountain file, or paste directly into the box.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setError('Storyboard / script files must be smaller than 1 MB.');
      return;
    }
    try {
      const text = await file.text();
      if (!text.trim()) throw new Error('This file is empty.');
      setManualScriptText(text);
      setManualScriptFileName(file.name);
      setError('');
    } catch (failure) {
      setError(failure.message || 'Could not read this file.');
    }
  };

  const startManualScriptPlan = (modeOverride) => {
    const {
      selectedTemplate, videoEngine, duration, setDuration, videoResolution, videoAspectRatio, manualImportMode, manualScriptText, manualScriptFileName, scriptAsVoiceover, storyboardImageFile, storyboardImageName, clearStoryboardImage, z3dVoice, z3dVoiceEnabled, voiceMode, soundEffectsEnabled, productPhotoFile, setError, setManualScriptText, setManualScriptFileName, busyRef, updateWorkspace, studioProject,
    } = ctxRef.current;
    const activeMode = typeof modeOverride === 'string' ? modeOverride : (manualImportMode || 'storyboard');
    const isStoryboardMode = activeMode !== 'script';
    const rawText = manualScriptText.trim();
    const attachedFileName = manualScriptFileName;
    const attachedBoardImg = isStoryboardMode ? storyboardImageFile : null;
    const attachedBoardName = storyboardImageName;
    if ((!rawText && !attachedBoardImg) || busyRef.current) return;

    const declaredTitle = rawText.match(/^\s*(?:title|story title|project_title)\s*[:=]\s*["']?([^"'\n]+)/im)?.[1]?.trim();
    const fileTitle = (attachedFileName || attachedBoardName || '').replace(/\.(txt|md|json|fountain|png|jpe?g|webp)$/i, '').replace(/[_-]+/g, ' ').trim();
    const topic = declaredTitle || fileTitle || (isStoryboardMode ? 'Imported Storyboard' : 'User supplied script');

    const selectedSec = parseInt(duration, 10) || 15;
    const totalDuration = Math.max(3, Math.min(60, selectedSec));
    setDuration?.(`${totalDuration} sec`);
    setError('');
    changeAutoMode(false);

    const currentWs = readWorkspace();
    const ensuredStoryId = currentWs.activeStoryId && (!currentWs.topic || currentWs.status === 'idle')
      ? currentWs.activeStoryId
      : `pipeline-c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    if (ensuredStoryId !== currentWs.activeStoryId) {
      updateWorkspace({
        activeStoryId: ensuredStoryId,
        topic,
        status: 'planning',
        messages: [],
        beatVersions: {},
        videoVersions: [],
        activeVideoVersion: null,
        queuedEdits: [],
      });
    }

    const attachments = [];
    if (attachedBoardImg || attachedBoardName) {
      attachments.push({
        id: `att-board-${Date.now()}`,
        kind: 'storyboard',
        name: attachedBoardName || 'Storyboard image',
      });
    }
    if (rawText) {
      attachments.push({
        id: `att-doc-${Date.now()}`,
        kind: isStoryboardMode ? 'storyboard' : 'script',
        name: attachedFileName || (isStoryboardMode ? 'Storyboard breakdown' : 'Verbatim script'),
        durationSec: totalDuration,
      });
    }

    studioProject?.appendChatMessage?.({
      role: 'user',
      text: rawText
        ? (rawText.length > 180 ? `${rawText.slice(0, 180)}…` : rawText)
        : `Analyze ${attachedBoardName || 'storyboard sheet'}`,
      attachments,
    });
    studioProject?.openPanelAtStage?.('plan', { mobileSnap: 'peek' });

    setManualScriptText('');
    setManualScriptFileName('');
    if (attachedBoardImg) clearStoryboardImage?.();

    runProduction(topic, {
      storyId: ensuredStoryId,
      topic,
      plannerInput: rawText || 'Analyze the uploaded multi-panel storyboard sheet image and translate every panel, camera angle, character, location, product, and lighting vibe into a complete scene-by-scene storyboard.',
      inputType: isStoryboardMode ? 'storyboard_import' : 'verbatim_script',
      contentSource: isStoryboardMode ? 'storyboard' : 'script',
      ...(attachedBoardImg ? { styleSource: 'reference_images', storyboardImageFile: attachedBoardImg } : {}),
      productPhotoFile: productPhotoFile || undefined,
      agentMode: false,
      planOnly: true,
      totalDuration,
      durations: beatDurationsFor(totalDuration),
      templateId: selectedTemplate,
      videoEngine,
      resolution: videoResolution,
      aspectRatio: videoAspectRatio,
      voice: z3dVoice,
      scriptAsVoiceover: Boolean(!isStoryboardMode && scriptAsVoiceover),
      voiceMode: !isStoryboardMode && scriptAsVoiceover ? 'tts' : voiceMode,
      voiceEnabled: !isStoryboardMode && scriptAsVoiceover ? true : z3dVoiceEnabled,
      soundEffectsEnabled,
      userOverrides: {
        sourceTopic: topic,
        userApprovedScript: !isStoryboardMode,
        storyboardMode: isStoryboardMode,
        source: isStoryboardMode ? 'imported_storyboard' : 'user_supplied_script',
        autoTimedFromScript: !isStoryboardMode,
      },
    });
  };

  const resumeProduction = async (overrideEngine = null) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoEngine, changeVideoEngine, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    if (busyRef.current) return;
    setError('');
    await refreshPersistentAssets();
    const current = readWorkspace();
    const savedPending = current.pendingProduction || {};
    const { plan: savedPlan, templateId } = retrySource(current, selectedTemplate);
    const hasExplicitOverride = typeof overrideEngine === 'string' && overrideEngine.trim().length > 0;
    const chosenEngineInput = hasExplicitOverride
      ? overrideEngine
      : (savedPending.videoEngine || savedPlan?.generationConfig?.videoEngine || current.videoEngine || videoEngine);
    const selectedEngine = normalizeVideoEngine(chosenEngineInput);
    if (selectedEngine !== normalizeVideoEngine(videoEngine)) {
      changeVideoEngine?.(selectedEngine);
    }
    const selectedResolution = sanitizeEngineResolution(
      selectedEngine,
      hasExplicitOverride
        ? (videoResolution || current.resolution || savedPending.resolution || '720p')
        : (savedPending.resolution || savedPlan?.generationConfig?.resolution || current.resolution || videoResolution || '720p'),
    );
    const savedEngine = normalizeVideoEngine(savedPending.videoEngine || savedPlan?.generationConfig?.videoEngine || current.videoEngine);
    const savedResolution = sanitizeEngineResolution(savedEngine, savedPending.resolution || savedPlan?.generationConfig?.resolution || current.resolution || '720p');
    const generationSettingsChanged = selectedEngine !== savedEngine || selectedResolution !== savedResolution;
    // Preserve the saved plan, beats, and generated references/keyframes even when the user switches video model on Resume!
    // Only bump renderId + generationConfig so video segments are cleanly re-grouped for the new model's max clip duration.
    const plan = savedPlan
      ? (generationSettingsChanged
          ? {
              ...savedPlan,
              renderId: crypto.randomUUID(),
              generationConfig: {
                videoEngine: selectedEngine,
                resolution: selectedResolution,
                maxClipDurationSec: getCinemaVideoGenerationMaxDuration(selectedEngine, selectedResolution),
              },
            }
          : savedPlan)
      : null;
    const planDurations = timedDurationsFromPlan(plan);
    const planTotal = planDurations.reduce((sum, value) => sum + Number(value || 0), 0);
    const requestedTotal = Math.max(3, Math.min(60, Number(savedPending.totalDuration || current.totalDuration) || parseInt(duration, 10) || 10));
    const savedDurations = savedPending.durations || current.durations || (current.beats || []).map((beat) => Number(beat.sourceDuration || beat.duration));
    const clampedPlanTotal = Math.max(3, Math.min(60, planTotal || requestedTotal));
    const resumeTotal = plan && isValidBeatSchedule(planDurations, clampedPlanTotal) ? clampedPlanTotal : requestedTotal;
    const resumeDurations = plan && isValidBeatSchedule(planDurations, resumeTotal)
      ? planDurations
      : isValidBeatSchedule(savedDurations, resumeTotal) ? savedDurations.map(Number) : beatDurationsFor(resumeTotal);
    const resumeOptions = {
      ...savedPending,
      topic: savedPending.topic || current.topic || current.manualDraft?.topic || '',
      plannerInput: savedPending.plannerInput || savedPending.topic || current.topic || '',
      storyId: savedPending.storyId || current.activeStoryId,
      totalDuration: resumeTotal,
      durations: resumeDurations,
      retryProject: true,
      templateId,
      videoEngine: selectedEngine,
      resolution: selectedResolution,
      voice: savedPending.voice || current.voice || z3dVoice,
      voiceEnabled: savedPending.voiceEnabled ?? current.voiceEnabled,
      soundEffectsEnabled: savedPending.soundEffectsEnabled ?? current.soundEffectsEnabled,
      plan: plan || undefined,
      modelUsed: savedPending.modelUsed || current.plannerModel || 'gemini-4-neon',
      resume: Boolean(plan),
      reuseReferences: Boolean(savedPlan || savedPending.reuseReferences),
      preservePlanOnEngineChange: Boolean(plan && generationSettingsChanged),
    };
    if (!resumeOptions.topic) {
      setError('This interrupted project has no saved topic. Start a new prompt to continue.');
      return;
    }
    runProduction(resumeOptions.topic, resumeOptions);
  };

  const openRecreateDialog = (beat) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    if (!beat || busyRef.current || recreatingBeatId) return;
    setPendingRecreateBeat(beat);
    setRecreateInstructions('');
  };
  const confirmRecreateBeat = () => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const beat = pendingRecreateBeat;
    const instructions = recreateInstructions.trim();
    if (!beat || !instructions) return;
    setPendingRecreateBeat(null);
    setRecreateInstructions('');
    void reportCortexSignal({
      pipeline: 'pipeline-c',
      runId: workspace?.plan?.cortexRunId || workspace?.activeStoryId || '',
      signal: 'regenerated',
      templateId: workspace?.templateId || selectedTemplate || 'zack3d',
      reason: instructions,
      metadata: { beatId: beat.id },
    });
    recreateBeat(beat, instructions);
  };

  const recreateBeat = async (beat, changeRequest) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    if (!beat || busyRef.current || recreatingBeatId) return;
    if (!String(changeRequest || '').trim()) return;
    busyRef.current = true;
    setRecreatingBeatId(beat.id);
    const current = readWorkspace();
    try {
      const activeTemplate = current.templateId !== undefined ? normalizeTemplateId(current.templateId) : normalizeTemplateId(selectedTemplate);
      const isCustomMode = isCustomTemplate(activeTemplate);
      const liveAction = isLiveActionTemplate(activeTemplate);
      const template = getTemplateById(activeTemplate);
      const segmentDuration = Number(beat.sourceDuration || beat.duration) || 5;
      const storyAssets = (current.assets || []).filter((asset) => asset.storyId === current.activeStoryId);
      const characters = current.characters || [];
      const castAsset = storyAssets.find((asset) => asset.title === 'Character + visual bible');
      const beatCastAssets = (beat.characterIds || []).map((characterId) => storyAssets.find((asset) => String(asset.characterId) === String(characterId) && asset.assetRole === 'character-sheet')).filter(Boolean);
      if (!beatCastAssets.length && castAsset) beatCastAssets.push(castAsset);
      const beatKeyframe = storyAssets.find((asset) => asset.kind === 'Images' && asset.beatId === beat.id);
      const recreateEng = normalizeVideoEngine(current.videoEngine || ctxRef.current.videoEngine);
      const recreateUseMaya = isMayaEngine(recreateEng);
      const recreateUseMagi2 = isMagi2Engine(recreateEng);
      const recreateRes = sanitizeEngineResolution(recreateEng, current.resolution || videoResolution || '720p');
      const usesRecreateKeyframe = usesSceneKeyframes(activeTemplate, current.agentMode);
      const usesRefToVideoRecreate = !usesRecreateKeyframe;
      const collageRecreateField = activeTemplate === 'collageBroll' ? resolveCollageColorFieldForBeat(beat, (Number(beat.id) || 1) - 1) : null;
      let keyframe = null;
      if (usesRecreateKeyframe) {
        const imagePrompt = activeTemplate === 'collageBroll'
          ? [
              'Use case: editorial-broll',
              `Asset type: final still frame for a ${current.aspectRatio || videoAspectRatio || '9:16'} assemble-from-empty B-roll clip`,
              `Primary request: Recreate the finished editorial paper-collage image for beat ${beat.id} expressing ${beat.metaphor || beat.text}. Required change from the user: ${changeRequest}.`,
              `Scene/backdrop: perfectly flat ${collageRecreateField.colorName} paper field ${collageRecreateField.hex} with subtle uncoated paper fiber.`,
              `Style/medium: premium editorial stop-motion paper collage; black-and-white halftone photographic cut-outs mixed with selective ${collageRecreateField.accents.join(', ')} colored cardstock.`,
              `Composition/framing: ${(current.aspectRatio || videoAspectRatio || '9:16') === '16:9' ? 'widescreen 16:9' : 'vertical 9:16'} locked poster frame; central subject within the middle 70 percent; generous clean color-field negative space; 3-6 large separable paper groups.`,
              'Materials/textures: visible printed halftone dots, crisp machine-cut edges, thin warm-cream paper keylines (#F5EBD6), soft low-opacity physical drop shadows.',
              'Avoid: no typography, no readable letters, no words, no numerals, no logos, no watermark, no UI, no subtitles, no real human hands, no glossy 3D, no photoreal environment, no clutter.',
            ].join('\n')
          : activeTemplate === 'productAd'
            ? `Recreate the commercial product keyframe for beat ${beat.id}. Existing visual: ${beat.text}. Required change from the user: ${changeRequest}. Preserve exact product shape, colors, logo, and cast continuity. Sculpted commercial lighting, cinematic depth of field, zero text or watermark.`
            : activeTemplate === 'microDrama'
              ? `Recreate the grounded photoreal cinematic keyframe for beat ${beat.id}. Existing visual: ${beat.text}. Required change from the user: ${changeRequest}. Preserve exact facial identity, natural skin texture, wardrobe, and location continuity. Motivated photographic lighting, zero text or watermark.`
              : isCustomMode
                ? `Recreate the scene keyframe for beat ${beat.id}. Existing visual: ${beat.text}. Required change from the user: ${changeRequest}. Strictly follow style: ${current.plan?.styleBible?.look || 'established story style'}. Preserve cast and world continuity. Zero text or watermark.`
                : `Recreate the Zack D 3D opening keyframe for beat ${beat.id}. Existing visual: ${beat.text}. Required change from the user: ${changeRequest}. Apply this change only to this beat; preserve unrelated story details. Maintain the curiosity-led educational explainer style: polished expressive stylized 3D, smooth clay/plastic material with subtle subsurface scattering, vibrant controlled color, dramatic key and rim lighting, cinematic macro depth of field. Cast: ${characters.map((item) => `${item.name}: ${item.description}`).join('; ')}. Preserve exact design and world continuity from the cast reference${beatKeyframe ? ' and approved scene keyframe' : ''}. Include accurate internal cutaway only when relevant. No text or watermark.`;
        const { data: { session } = {} } = await supabase.auth.getSession();
        const beatLocationAssets = (beat.locationIds || []).map((locationId) => storyAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.assetRole === 'location-reference')
          || storyAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload')
          || storyAssets.find((asset) => asset.referenceType === 'location' && asset.referenceTarget === 'auto' && asset.assetRole === 'reference-upload')).filter(Boolean);
        const imageResponse = await fetch(getApiUrl('/api/generate-image'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ model: 'gemini-nano-banana-3', prompt: imagePrompt, aspect_ratio: current.aspectRatio || videoAspectRatio || '9:16', resolution: '2K', folder: 'z3d-style', projectId: 'z3d-style', pipeline: 'pipeline-c', storyId: current.activeStoryId, userId: session?.user?.id, assetRole: 'keyframe', assetTitle: `Beat ${beat.id} - ${beat.label}`, beatId: beat.id, referenceImages: activeTemplate === 'collageBroll' ? [] : [...(continuityLocked ? beatCastAssets.map((asset) => asset.url) : []), ...beatLocationAssets.map((asset) => asset.url), ...(beatKeyframe ? [beatKeyframe.url] : [])] }) });
        const imageData = await imageResponse.json().catch(() => ({}));
        keyframe = imageData.url || imageData.imageUrl;
        if (!imageResponse.ok || !keyframe) throw new Error(imageData.error || 'Could not recreate this scene keyframe.');
        addBeatAsset({ kind: 'Images', title: `Beat ${beat.id} - ${beat.label}`, url: keyframe, prompt: imagePrompt, beatId: beat.id, assetRole: 'keyframe', badge: activeTemplate === 'collageBroll' ? 'COLLAGE STILL · UPDATED' : 'KEYFRAME · UPDATED' });
      }
      const lineDirections = (beat.spokenLines || []).map((line) => `${line.speakerId} says "${line.text}" with ${line.delivery || 'natural, emotionally truthful delivery'}`).join('; ');
      const timeline = `${beat.label}: ${beat.text}. Camera: ${beat.cameraMove || 'motivated cinematic framing'}. ${lineDirections} ${beat.narration ? `Narration: ${beat.narration}.` : ''} ${beat.dialogue ? `Dialogue: ${beat.dialogue}.` : ''} ${beat.audio || ''}`;
      const selectedRecreateVoiceId = current.voice || z3dVoice || 'GEMINI-KORE';
      const recreateVoiceOption = VOICE_OPTIONS.find((item) => item.id === selectedRecreateVoiceId);
      const recreateGoogleVoice = resolveGooglePrebuiltVoice(selectedRecreateVoiceId);
      const voiceDirection = recreateVoiceOption ? `Google Gemini prebuilt voice "${recreateGoogleVoice}" (${recreateVoiceOption.persona}, ${recreateVoiceOption.label} accent)` : `Google Gemini prebuilt voice "${recreateGoogleVoice}"`;
      const visualDirection = isCustomMode
        ? `Custom visual style production. Strictly follow: ${current.plan?.styleBible?.look || 'the established story style'}; ${current.plan?.styleBible?.lighting || ''}; ${current.plan?.styleBible?.colorGrade || ''}. Preserve cast, prop, and location continuity.`
        : activeTemplate === 'microDrama'
          ? 'Grounded photoreal vertical micro-drama, never glossy or airbrushed. Natural human skin tones with fine texture/pores, realistic hair and fabric, motivated photographic light. Match facial expression, eye focus, posture and gesture to each exact dialogue line and delivery, with restrained acting and natural evolving reactions. Preserve exact face, body anatomy, wardrobe, props, location and screen direction; correct hands with five plausible fingers each. Use motivated cinematic framing, over-the-shoulder dialogue coverage and matching reverse angles when blocking supports it. Prevent extra/fused limbs, malformed hands, face/body morphing, flicker, ghosting, texture melting, floating props, distorted eyes/teeth, complexion drift and unmotivated cuts.'
          : activeTemplate === 'productAd'
            ? 'Cinematic photoreal vertical product advertisement. Preserve the exact product design, packaging, label/logo/colors and believable hand contact. Show a clear product-relevant benefit through action; do not invent a claim or testimonial. Use motivated over-the-shoulder or POV use, tactile product inserts and a legible payoff. Preserve realistic skin, cast, wardrobe, product and location continuity; avoid malformed anatomy, duplicated product, floating objects and unmotivated cuts.'
            : 'Zack D Films polished stylized 3D explainer with clay/plastic materials, dramatic rim light, macro depth of field and explanatory cutaways when relevant.';
      const speechDirection = current.voiceEnabled !== false ? `Generate native synchronized narration/dialogue in the selected ${voiceDirection} voice, with scene-matched ambience and natural sound effects.` : 'Generate native scene ambience and sound effects without speech.';
      let continuationFrame = null;
      let dramaRefs = [];
      if (usesRefToVideoRecreate) {
        if (continuityLocked) for (const reference of beatCastAssets) dramaRefs.push({ url: reference.url, slot: dramaRefs.length, tag: `@image${dramaRefs.length + 1}`, role: `locked cast sheet${reference.characterId ? ` for ${reference.characterId}` : ''}` });
        for (const locationId of beat.locationIds || []) {
          const locationAsset = storyAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.assetRole === 'location-reference')
            || storyAssets.find((asset) => String(asset.locationId) === String(locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload')
            || storyAssets.find((asset) => asset.referenceType === 'location' && asset.referenceTarget === 'auto' && asset.assetRole === 'reference-upload');
          if (locationAsset) dramaRefs.push({ url: locationAsset.url, slot: dramaRefs.length, tag: `@image${dramaRefs.length + 1}`, role: `locked location ${locationId} geography only` });
        }
        for (const asset of storyAssets.filter((item) => item.assetRole === 'product-reference' || (item.badge === 'UPLOADED' && item.referenceType === 'product'))) {
          dramaRefs.push({ url: asset.url, slot: dramaRefs.length, tag: `@image${dramaRefs.length + 1}`, role: `exact product appearance reference${asset.referenceTarget && asset.referenceTarget !== 'auto' ? ` for ${asset.referenceTarget}` : ''}` });
        }
        const beatIndex = (current.beats || []).findIndex((item) => item.id === beat.id);
        const avoidDegradedChainTail = beatIndex >= 2 && /soft|blur|quality|sharp|crisp|fresh|clean/i.test(String(changeRequest || ''));
        const previousBeat = !recreateUseMaya && !avoidDegradedChainTail && beatIndex > 0 ? current.beats[beatIndex - 1] : null;
        const sharesSceneContinuity = previousBeat && previousBeat.sceneNumber === beat.sceneNumber && (beat.locationIds || []).some((id) => (previousBeat.locationIds || []).includes(id));
        if (sharesSceneContinuity) {
          const priorSegment = storyAssets.find((asset) => asset.kind === 'Videos' && (asset.beatIds || [asset.beatId]).includes(previousBeat.id));
          if (priorSegment) {
            const ids = priorSegment.beatIds || [priorSegment.beatId];
            const segmentBeats = (current.beats || []).filter((item) => ids.includes(item.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
            const priorIndex = segmentBeats.findIndex((item) => item.id === previousBeat.id);
            const timestampSec = segmentBeats.slice(0, priorIndex + 1).reduce((sum, item) => sum + Number(item.sourceDuration || item.duration || 0), 0) - 0.08;
            const frameResponse = await fetch(getApiUrl('/api/ugc/pipeline-c/extract-ending-frame'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ videoUrl: priorSegment.url, timestampSec: Math.max(0, timestampSec), storyId: current.activeStoryId, clipIndex: beat.sceneNumber || beat.id }) });
            const frameData = await frameResponse.json().catch(() => ({}));
            if (frameResponse.ok) continuationFrame = frameData.frame || null;
          }
        }
      }
      const isCollageRecreate = activeTemplate === 'collageBroll' && Boolean(keyframe);
      const collageRecreateStartFrame = isCollageRecreate ? createFlatPaperColorFieldDataUrl(collageRecreateField.hex, current.aspectRatio || videoAspectRatio || '9:16') : '';
      const hasSavedVoiceRef = Boolean(current.voiceReferenceUrl || storyAssets.some((a) => a.assetRole === 'voice-reference'));
      const recreateGenerateAudio = isCollageRecreate ? (!hasSavedVoiceRef && current.voiceEnabled !== false) : true;
      const motionPrompt = isCollageRecreate
        ? `Paper-collage stop-motion assembly, using <START_FRAME> as the exact empty first frame and <END_FRAME> as the exact completed last frame. In one continuous locked-off ${(current.aspectRatio || videoAspectRatio || '9:16') === '16:9' ? 'widescreen 16:9' : 'vertical 9:16'} shot, open on the empty flat ${collageRecreateField.colorName} (${collageRecreateField.hex}) paper field. Assemble the scene piece by piece with crisp physical stop-motion timing (${beat.assemblyOrder || beat.text}; user change: ${changeRequest}). End by holding the supplied completed composition in <END_FRAME> steadily. Preserve ${collageRecreateField.hex} color field, colored cardstock accents, uncoated paper grain, B&W halftone dots, warm-cream (#F5EBD6) keylines, crisp cut edges and soft shadows. Single continuous shot, no scene cuts, no camera movement, no zoom, no morphing, no text, no letters, no numbers, no logos, no watermark, no UI.`
        : usesRefToVideoRecreate
          ? `${visualDirection}\nRecreate only scene ${beat.sceneNumber || beat.id}, beat ${beat.id}. Existing action: ${timeline}\nRequired change from the user: ${changeRequest}. Apply it only to this beat while retaining all other story facts.\nAct the line delivery precisely through face, eyes, posture and gesture; allow believable anticipation and evolving emotional reaction. Use attached character and location reference sheets strictly as identity and set geography references; do not show the sheets as an opening frame. ${continuationFrame ? 'Continue from the supplied actual frame of the preceding beat, preserving blocking, prop ownership, eyelines, emotion, wardrobe, and light. Do not repeat prior action or dialogue.' : 'Stage a fresh cinematic shot using the locked cast and location references.'}\nNatural real-time speed obeying 9.8 m/s² Earth gravity, rigid skeletal anatomy while walking, turning, or spinning, planted footsteps, and rigid unwarped building architecture. [Audio: ${speechDirection}]\nGenerate exactly ${segmentDuration} seconds in ${(current.aspectRatio || videoAspectRatio || '9:16') === '16:9' ? 'widescreen 16:9' : 'vertical 9:16'}. Do not add captions, text or watermark.`
          : `${visualDirection}\nRecreate beat ${beat.id}. Existing action: ${timeline}\nRequired change from the user: ${changeRequest}. Apply it only to this beat while preserving the rest of the storyboard.\n[Audio: ${speechDirection}]\nAnimate from the supplied opening keyframe, preserve cast and location references, and generate exactly ${segmentDuration} seconds in ${(current.aspectRatio || videoAspectRatio || '9:16') === '16:9' ? 'widescreen 16:9' : 'vertical 9:16'}. Do not add captions, text or watermark.`;
      const recreateVoiceSeed = computeStoryVoiceSeed(current.activeStoryId, selectedRecreateVoiceId);
      const recreateTempoWpm = resolveVoiceTempoWpm(selectedRecreateVoiceId);
      const finalMotionPrompt = !recreateUseMagi2 && current.voiceEnabled !== false && !hasSavedVoiceRef && !isCollageRecreate
        ? `${motionPrompt}\n[Voice continuity] Lock vocal identity, timbre, pitch range, steady ${recreateTempoWpm} WPM tempo, accent, and cadence to Google Gemini prebuilt voice "${recreateGoogleVoice}" (seed: ${recreateVoiceSeed}) following the selected ${voiceDirection} direction. Generate this scene's speech and effects natively.`
        : motionPrompt;
      const dramaReferences = usesRefToVideoRecreate ? dramaRefs.slice(0, continuationFrame ? 3 : 4) : [];
      const recreateTask = isCollageRecreate
        ? 'reference_to_video'
        : usesRefToVideoRecreate
          ? (dramaReferences.length ? 'reference_to_video' : continuationFrame ? 'image_to_video' : 'text_to_video')
          : 'image_to_video';
      let videoUrl = '';
      if (recreateUseMaya) {
        const mayaHeaders = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const mayaFirst = isCollageRecreate ? (collageRecreateStartFrame || keyframe) : (usesRefToVideoRecreate ? continuationFrame : keyframe);
        const mayaLast = isCollageRecreate && collageRecreateStartFrame ? keyframe : undefined;
        const mayaResult = await runMayaPipelineClip({
          sceneId: `recreate_${current.activeStoryId || 'story'}_b${beat.id}_${Date.now()}`,
          prompt: finalMotionPrompt,
          firstFrame: mayaFirst,
          lastFrame: mayaLast,
          referenceImages: mayaFirst ? [] : (usesRefToVideoRecreate ? dramaReferences.map((r) => r.url) : []),
          duration: Math.max(5, Math.min(15, Math.round(segmentDuration))),
          aspectRatio: current.aspectRatio || videoAspectRatio || '9:16',
          resolution: recreateRes,
          headers: mayaHeaders,
        });
        videoUrl = mayaResult.videoUrl;
      } else if (recreateUseMagi2 || isHappyWanVideoModel(recreateEng)) {
        const magiHeaders = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const magiResult = await runMagi2PipelineClip({
          engine: recreateEng,
          prompt: finalMotionPrompt,
          firstFrame: isCollageRecreate ? (collageRecreateStartFrame || keyframe) : (usesRefToVideoRecreate ? continuationFrame : keyframe),
          lastFrame: isCollageRecreate && collageRecreateStartFrame ? keyframe : undefined,
          referenceImages: isCollageRecreate ? [] : (usesRefToVideoRecreate ? dramaReferences.map((r) => r.url) : []),
          duration: Math.max(recreateUseMagi2 ? 4 : 1, Math.round(segmentDuration)),
          aspectRatio: current.aspectRatio || videoAspectRatio || '9:16',
          resolution: recreateRes,
          generateAudio: recreateUseMagi2 ? !hasSavedVoiceRef && current.soundEffectsEnabled !== false : recreateGenerateAudio,
          headers: magiHeaders,
        });
        videoUrl = magiResult.videoUrl;
      } else {
        const videoResponse = await fetch(getApiUrl('/api/omni-i2v'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ model: 'gemini-omni-1.2-flash', task: recreateTask, image: isCollageRecreate ? (collageRecreateStartFrame || keyframe) : (usesRefToVideoRecreate ? continuationFrame : keyframe), ...(isCollageRecreate && collageRecreateStartFrame ? { lastFrameImage: keyframe } : {}), voice: selectedRecreateVoiceId, voiceName: recreateGoogleVoice, tempoWpm: recreateTempoWpm, seed: recreateVoiceSeed, ref_images: isCollageRecreate ? [] : (usesRefToVideoRecreate ? dramaReferences : continuityLocked ? beatCastAssets.map((asset, slot) => ({ url: asset.url, slot, tag: `@image${slot + 1}` })) : []), multiReferenceMode: isCollageRecreate ? false : (usesRefToVideoRecreate ? dramaReferences.length > 0 : Boolean(beatCastAssets.length && continuityLocked)), prompt: finalMotionPrompt, motionPrompt: finalMotionPrompt, duration: Math.max(3, segmentDuration), aspectRatio: current.aspectRatio || videoAspectRatio || '9:16', resolution: recreateRes, generateAudio: recreateGenerateAudio, storyId: current.activeStoryId, assetRole: 'omni-segment', assetTitle: `Scene ${beat.id} recreated`, beatIds: [beat.id], nodeId: `pipeline_c_${activeTemplate || 'custom'}_segment_${beat.id}_${Date.now()}` }) });
        const videoData = await videoResponse.json().catch(() => ({}));
        videoUrl = videoData.videoUrl || videoData.url || videoData.urls?.[0];
        if (!videoResponse.ok || !videoUrl) throw new Error(videoData.error || 'Could not recreate this scene motion.');
      }
      const newSegmentAsset = { storyId: current.activeStoryId, kind: 'Videos', title: `${template.name} scene ${beat.id} · ${segmentDuration}s`, url: videoUrl, prompt: finalMotionPrompt, beatId: beat.id, beatIds: [beat.id], badge: `${videoEngineDisplayName(recreateEng)} · AUDIO · UPDATED`, duration: segmentDuration, nativeAudio: true };
      addBeatAsset(newSegmentAsset);
      const refreshed = readWorkspace();
      const refreshedStoryAssets = (refreshed.assets || []).filter((asset) => asset.storyId === refreshed.activeStoryId);
      const sceneClips = (refreshed.beats || []).map((item) => {
        const replacement = refreshedStoryAssets.find((asset) => asset.kind === 'Videos' && asset.nativeAudio && String(asset.badge || '').includes('UPDATED') && (asset.beatIds || [asset.beatId]).length === 1 && (asset.beatIds || [asset.beatId]).includes(item.id));
        if (replacement) return { asset: replacement, trim: { start: 0, end: Number(item.sourceDuration || item.duration) || Number(replacement.duration) }, duration: Number(item.sourceDuration || item.duration) || Number(replacement.duration) };
        const original = refreshedStoryAssets.find((asset) => asset.kind === 'Videos' && asset.nativeAudio && !String(asset.badge || '').startsWith('FINAL CUT') && !String(asset.badge || '').includes('UPDATED') && (asset.beatIds || [asset.beatId]).includes(item.id));
        if (!original) return null;
        const ids = original.beatIds || [original.beatId];
        const index = ids.indexOf(item.id);
        const originalBeats = (refreshed.beats || []).filter((candidate) => ids.includes(candidate.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        const start = originalBeats.slice(0, index).reduce((sum, candidate) => sum + Number(candidate.sourceDuration || candidate.duration || 0), 0);
        const length = Number(item.sourceDuration || item.duration) || 0;
        return { asset: original, trim: { start, end: start + length }, duration: length };
      }).filter(Boolean);
      if (sceneClips.length) {
        setStageForRecreate('motion', `Reassembling the storyboard with scene ${beat.id} updated...`);
        const finalDuration = sceneClips.reduce((sum, clip) => sum + clip.duration, 0);
        let finalVideoUrl = sceneClips.length === 1 && sceneClips[0].trim.start === 0 && sceneClips[0].trim.end >= Number(sceneClips[0].asset.duration || 0) ? sceneClips[0].asset.url : null;
        if (!finalVideoUrl) {
          const exportResponse = await fetch(getApiUrl('/api/ugc/compile-ad'), { method: 'POST', headers: await getAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ script: { fullScript: refreshed.script || refreshed.storyArc || beat.text }, sceneVideos: sceneClips.map((clip) => clip.asset.url), sceneTrims: sceneClips.map((clip) => clip.trim), nodeId: `pipeline_c_scene_export_${beat.id}_${Date.now()}`, storyId: refreshed.activeStoryId, duration: finalDuration, nativeAudio: true, aspectRatio: refreshed.aspectRatio || videoAspectRatio || '9:16', resolution: refreshed.resolution || videoResolution || '720p' }) });
        const exportData = await exportResponse.json().catch(() => ({}));
          if (!exportResponse.ok || !exportData.taskId) throw new Error(exportData.error || 'Could not assemble the updated audiovisual segments.');
          const finalVideo = await waitForExport(exportData.taskId, (message) => updateWorkspace({ stageMessage: message }));
          finalVideoUrl = finalVideo.url;
        }
        const finalAsset = { id: `${Date.now()}-final`, storyId: refreshed.activeStoryId, kind: 'Videos', title: `${finalDuration}s - ${refreshed.topic || template.name} · scene ${beat.id} updated`, url: finalVideoUrl, prompt: refreshed.script, badge: 'FINAL CUT · OMNI AUDIO', finalCut: true, duration: finalDuration, nativeAudio: true };
        updateWorkspace({ status: 'complete', failedBeatId: null, stageMessage: `Scene ${beat.id} regenerated and final video is ready.`, voiceoverUrl: null, soundEffectsUrl: null, assets: [finalAsset, ...(readWorkspace().assets || [])] });
        const priorSegmentForBeat = storyAssets.find((a) => a.kind === 'Videos' && !a.finalCut && (a.beatIds || [a.beatId]).map(String).includes(String(beat.id)));
        const recordedBeatVer = ctxRef.current.studioProject?.recordBeatVersion?.({
          beatId: beat.id,
          videoUrl,
          keyframeUrl: keyframe || beatKeyframe?.url || null,
          instruction: changeRequest,
          priorVideoUrl: priorSegmentForBeat?.url || null,
          priorKeyframeUrl: beatKeyframe?.url || null,
        });
        const recordedVidVer = ctxRef.current.studioProject?.recordVideoVersion?.({
          url: finalVideoUrl,
          durationSec: finalDuration,
          title: finalAsset.title,
          beatVersionIds: recordedBeatVer ? [recordedBeatVer.id] : [],
        });
        ctxRef.current.studioProject?.upsertAssistantCard?.({
          type: 'beat_updated',
          beatId: beat.id,
          version: recordedBeatVer?.version || 2,
          videoVersion: recordedVidVer?.version || 2,
          instruction: changeRequest,
          canUndo: true,
          stage: 'shots',
        });
        ctxRef.current.studioProject?.upsertAssistantCard?.({
          type: 'video_ready',
          version: recordedVidVer?.version || 2,
          durationSec: finalDuration,
          url: finalVideoUrl,
          stage: 'video',
        });
        setSelected(finalAsset);
        refreshPersistentAssets();
        setBoardTab('Scenes');
      } else {
        updateWorkspace({ status: 'complete', failedBeatId: null, stageMessage: `Scene ${beat.id} ${activeTemplate === 'microDrama' ? 'motion' : 'keyframe and motion'} regenerated.` });
        const recordedBeatVer = ctxRef.current.studioProject?.recordBeatVersion?.({
          beatId: beat.id,
          videoUrl,
          keyframeUrl: keyframe || beatKeyframe?.url || null,
          instruction: changeRequest,
          priorKeyframeUrl: beatKeyframe?.url || null,
        });
        ctxRef.current.studioProject?.upsertAssistantCard?.({
          type: 'beat_updated',
          beatId: beat.id,
          version: recordedBeatVer?.version || 2,
          instruction: changeRequest,
          canUndo: true,
          stage: 'shots',
        });
      }
    } catch (failure) {
      setError(failure.message || 'Could not recreate this scene.');
      updateWorkspace({ status: 'error', failedBeatId: beat.id, stageMessage: `Scene ${beat.id} recreation failed`, error: failure.message || 'Could not recreate this scene.' });
      ctxRef.current.studioProject?.upsertAssistantCard?.({
        type: 'beat_failed',
        beatId: beat.id,
        error: failure.message || 'Could not recreate this beat (credits refunded).',
        stage: 'shots',
      });
    } finally {
      busyRef.current = false;
      setRecreatingBeatId(null);
      refreshShorts();
      const nextQueued = ctxRef.current.studioProject?.shiftQueuedEdit?.();
      if (nextQueued?.beatId && nextQueued?.instruction) {
        const wsNow = readWorkspace();
        const targetBeat = (wsNow.beats || []).find((b) => String(b.id) === String(nextQueued.beatId));
        if (targetBeat) {
          window.setTimeout(() => { void recreateBeat(targetBeat, nextQueued.instruction); }, 150);
        }
      }
    }
  };

  const addBeatAsset = (asset) => {
    const {
      updateWorkspace,
    } = ctxRef.current; const current = readWorkspace(); updateWorkspace({ assets: [{ id: `${Date.now()}-${Math.random()}`, createdAt: new Date().toISOString(), storyId: current.activeStoryId, ...asset }, ...(current.assets || [])] }); };

  const recreateCharacter = async (character, uploadedFile = null) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    if (!character || busyRef.current || recreatingCharacterId) return;
    busyRef.current = true;
    setRecreatingCharacterId(character.id);
    const current = readWorkspace();
    const activeTemplate = current.templateId || selectedTemplate;
    const currentStoryId = current.activeStoryId;
    const priorStatus = current.status;
    try {
      if (!currentStoryId) throw new Error('Create a storyboard before rebuilding a character sheet.');
      updateWorkspace({ status: 'character', pipelineStage: 'character', stageMessage: `Preparing ${character.name}'s character reference...`, error: '' });
      const storyAssets = (current.assets || []).filter((asset) => asset.storyId === currentStoryId);
      const previousSheet = storyAssets.find((asset) => asset.characterId === character.id && asset.assetRole === 'character-sheet')
        || storyAssets.find((asset) => asset.title === 'Character + visual bible');
      const savedUploadedReference = uploadedFile ? null : storyAssets.find((asset) => String(asset.characterId) === String(character.id) && asset.referenceType === 'character' && asset.assetRole === 'reference-upload');
      let uploadedReferenceUrl = savedUploadedReference?.url || null;
      if (uploadedFile) {
        uploadedReferenceUrl = await uploadReferenceImage(uploadedFile, {
          storyId: currentStoryId,
          assetRole: 'reference-upload',
          assetTitle: `${character.name} - uploaded identity reference`,
          referenceType: 'character',
          referenceTarget: String(character.id),
          characterId: String(character.id),
        });
        addBeatAsset({ kind: 'Images', title: `${character.name} - uploaded identity reference`, url: uploadedReferenceUrl, prompt: `User supplied identity reference for ${character.name}`, badge: 'UPLOADED', referenceType: 'character', referenceTarget: String(character.id), characterId: character.id, assetRole: 'reference-upload' });
      }
      const liveAction = isLiveActionTemplate(activeTemplate);
      const isCustomMode = isCustomTemplate(activeTemplate);
      const styleDirection = isCustomMode
        ? `Follow the story's custom visual style bible: ${current.plan?.styleBible?.look || 'coherent cinematic look'}; ${current.plan?.styleBible?.lighting || ''}; ${current.plan?.styleBible?.colorGrade || ''}.`
        : liveAction
          ? `Grounded photoreal human character reference for ${activeTemplate === 'productAd' ? 'a product advertisement' : 'a short drama'}. Preserve real natural skin tone, fine skin texture and pores, realistic hair and fabric, subtle natural expressions, and motivated photographic lighting. No gloss, airbrush, beauty filter, plastic skin, or AI-slop anatomy.`
          : 'Zack D Films stylized 3D character reference using tactile clay/plastic materials, expressive but stable proportions, vivid controlled color, warm key light and cool rim light. No accidental realism shift or malformed anatomy.';
      const identityDirection = uploadedReferenceUrl
        ? `${uploadedFile ? 'Use only the newly uploaded photo' : 'Use only the saved uploaded identity photo'} as the identity source. It replaces the previous character appearance completely. Preserve this photo’s recognizable face, complexion, hair and distinctive features; adapt them to the selected template style. Ignore any older generated sheet or previously uploaded face.`
        : 'Use the current approved character sheet as the identity reference. Preserve the character exactly; change only details explicitly requested in the character description.';
      const promptText = `Recreate one standalone character continuity sheet for ${character.name} in the ${TEMPLATES.find((item) => item.id === activeTemplate)?.name || 'selected'} template. Character description: ${character.description}. ${identityDirection} Show the same character in full-body front, profile side, and three-quarter views plus a compact natural expression row, on a plain neutral background so 360-degree turns, walking, and spinning maintain 100% rigid anatomical invariance. Keep face, skull structure, age, hair, skin tone, rigid skeletal proportions, outfit, accessories and character-owned props identical across every angle. ${styleDirection} Correct anatomy with planted feet, natural fabric weight under gravity, and exactly two arms, two hands and five plausible fingers per hand. No extra limbs, fused hands, distorted face or eyes, text, labels or watermark.`;
      const { data: { session } = {} } = await supabase.auth.getSession();
      const response = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ model: 'gemini-nano-banana-3', prompt: promptText, aspect_ratio: current.aspectRatio || videoAspectRatio || '9:16', resolution: '2K', folder: 'z3d-style', projectId: 'z3d-style', pipeline: 'pipeline-c', storyId: currentStoryId, userId: session?.user?.id, assetRole: 'character-sheet', assetTitle: `Character - ${character.name}`, characterId: character.id, referenceImages: uploadedReferenceUrl ? [uploadedReferenceUrl] : [previousSheet?.url].filter(Boolean) }),
      });
      const data = await response.json().catch(() => ({}));
      const imageUrl = data.url || data.imageUrl;
      if (!response.ok || !imageUrl) throw new Error(data.error || `Could not recreate ${character.name}'s character sheet.`);
      addBeatAsset({ kind: 'Images', title: `Character - ${character.name}`, url: imageUrl, prompt: promptText, characterId: character.id, assetRole: 'character-sheet', badge: 'CHARACTER SHEET - UPDATED' });
      const hasFinalVideo = (readWorkspace().assets || []).some((asset) => asset.storyId === currentStoryId && asset.kind === 'Videos' && String(asset.badge || '').startsWith('FINAL CUT'));
      updateWorkspace({ status: hasFinalVideo ? 'complete' : 'draft', pipelineStage: 'character', stageMessage: `${character.name}'s character sheet is updated and ready for new scene generations.`, error: '' });
      refreshPersistentAssets();
      setBoardTab('Cast');
    } catch (failure) {
      setError(failure.message || `Could not recreate ${character.name}'s character sheet.`);
      updateWorkspace({ status: priorStatus === 'complete' ? 'complete' : 'error', pipelineStage: 'character', stageMessage: `Character sheet update failed for ${character.name}.`, error: failure.message || 'Could not recreate this character.' });
    } finally {
      busyRef.current = false;
      setRecreatingCharacterId(null);
      refreshShorts?.();
    }
  };

  const getWorkspaceLocations = (current = readWorkspace()) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const plannedLocations = current.plan?.locations;
    if (Array.isArray(plannedLocations) && plannedLocations.length) return plannedLocations;
    return [{
      locationId: 'location-1',
      name: 'Primary location',
      description: current.locationBible || 'Describe the story location, its layout, materials, lighting, and defining landmarks.',
    }];
  };

  const saveLocationPlan = (current, locations, planOverrides = {}) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const locationBible = locations.map((location) => `${location.name || location.locationId}: ${location.description || ''}`).join('\n');
    const plan = { ...(current.plan || current.manualDraft?.plan || {}), locations, locationBible, ...planOverrides };
    const manualDraft = current.manualDraft ? { ...current.manualDraft, plan } : current.manualDraft;
    const pendingProduction = current.pendingProduction ? { ...current.pendingProduction, plan } : current.pendingProduction;
    updateWorkspace({ plan, locationBible, ...(manualDraft ? { manualDraft } : {}), ...(pendingProduction ? { pendingProduction } : {}) });
    return plan;
  };

  const addStoryLocation = () => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const current = readWorkspace();
    const locations = getWorkspaceLocations(current);
    const location = {
      locationId: `location-${Date.now()}`,
      name: `New location ${locations.length + 1}`,
      description: 'Describe this location’s layout, materials, lighting, and defining landmarks.',
    };
    saveLocationPlan(current, [...locations, location]);
    setBoardTab('Cast');
  };

  const updateStoryLocation = (locationId, change) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const current = readWorkspace();
    const patch = typeof change === 'string' ? { description: change } : change || {};
    const locations = getWorkspaceLocations(current).map((location) => String(location.locationId) === String(locationId) ? { ...location, ...patch } : location);
    saveLocationPlan(current, locations);
  };

  const toggleLocationScene = (locationId, beatId, enabled) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const current = readWorkspace();
    const beatIndex = (current.beats || []).findIndex((beat) => String(beat.id) === String(beatId));
    if (beatIndex < 0) return;
    const nextIds = (ids = []) => {
      const values = new Set(ids.map(String));
      if (enabled) values.add(String(locationId));
      else values.delete(String(locationId));
      return [...values];
    };
    const plan = { ...(current.plan || current.manualDraft?.plan || {}) };
    for (const key of ['scenes', 'beats']) {
      if (Array.isArray(plan[key]) && plan[key][beatIndex]) {
        plan[key] = plan[key].map((scene, index) => index === beatIndex ? { ...scene, locationIds: nextIds(scene.locationIds) } : scene);
      }
    }
    const beats = current.beats.map((beat, index) => index === beatIndex ? { ...beat, locationIds: nextIds(beat.locationIds) } : beat);
    const manualDraft = current.manualDraft ? { ...current.manualDraft, plan } : current.manualDraft;
    const pendingProduction = current.pendingProduction ? { ...current.pendingProduction, plan } : current.pendingProduction;
    updateWorkspace({ plan, beats, ...(manualDraft ? { manualDraft } : {}), ...(pendingProduction ? { pendingProduction } : {}) });
  };

  const recreateLocation = async (location, uploadedFile = null) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    if (!location?.locationId || busyRef.current || recreatingLocationId) return;
    busyRef.current = true;
    setRecreatingLocationId(location.locationId);
    const current = readWorkspace();
    const activeTemplate = current.templateId || selectedTemplate;
    const currentStoryId = current.activeStoryId;
    const priorStatus = current.status;
    try {
      if (!currentStoryId) throw new Error('Create a storyboard before rebuilding a location reference.');
      updateWorkspace({ status: 'character', pipelineStage: 'character', stageMessage: `Preparing ${location.name || location.locationId} location reference...`, error: '' });
      const storyAssets = (current.assets || []).filter((asset) => asset.storyId === currentStoryId);
      const previousLocationSheet = storyAssets.find((asset) => String(asset.locationId) === String(location.locationId) && asset.assetRole === 'location-reference');
      const savedUploadedReference = uploadedFile ? null : storyAssets.find((asset) => String(asset.locationId) === String(location.locationId) && asset.referenceType === 'location' && asset.assetRole === 'reference-upload');
      let uploadedReferenceUrl = savedUploadedReference?.url || null;
      if (uploadedFile) {
        uploadedReferenceUrl = await uploadReferenceImage(uploadedFile, {
          storyId: currentStoryId,
          assetRole: 'reference-upload',
          assetTitle: `${location.name || location.locationId} - uploaded location reference`,
          referenceType: 'location',
          referenceTarget: String(location.locationId),
          locationId: String(location.locationId),
        });
        addBeatAsset({ kind: 'Images', title: `${location.name || location.locationId} - uploaded location reference`, url: uploadedReferenceUrl, prompt: `User supplied location reference for ${location.name || location.locationId}`, badge: 'UPLOADED', referenceType: 'location', referenceTarget: String(location.locationId), locationId: location.locationId, assetRole: 'reference-upload' });
      }
      const liveAction = isLiveActionTemplate(activeTemplate);
      const isCustomMode = isCustomTemplate(activeTemplate);
      const visualStyle = isCustomMode
        ? `Follow the story's custom visual style bible: ${current.plan?.styleBible?.look || 'coherent cinematic look'}; ${current.plan?.styleBible?.lighting || ''}; ${current.plan?.styleBible?.colorGrade || ''}.`
        : liveAction
          ? 'Photoreal cinematic live-action location, natural practical lighting, believable real-world materials and photographic exposure; no glossy CGI or over-processed look.'
          : 'Zack D Films stylized 3D environment with tactile clay/plastic materials, expressive shapes, controlled color, warm key light, cool rim light, and macro depth of field.';
      const referenceDirection = uploadedReferenceUrl
        ? `${uploadedFile ? 'The newly uploaded image' : 'The saved uploaded location image'} is the sole and primary layout reference. Replace the old location design with this place. Match its architecture, layout, fixtures, palette, and defining landmarks; do not use prior generated location images.`
        : previousLocationSheet?.url
          ? 'Use the approved location reference as the continuity base. Change only details specified in the location description.'
          : 'Create the location directly from the supplied description.';
      const promptText = `Create one standalone location continuity reference for the ${TEMPLATES.find((item) => item.id === activeTemplate)?.name || 'selected'} story. Location: ${location.name || location.locationId}. Description: ${location.description || current.locationBible || ''}. ${referenceDirection} Show the environment only with no characters, no collage, no contact sheet, and no text. Preserve rigid Euclidean building architecture, plumb vertical walls, true perspective vanishing points, solid ground plane, entrances, windows, furniture, prop positions, screen-left/screen-right geography, palette, and single motivated light direction with grounded contact shadows so multiple scenes can be filmed in the same place with zero architectural warping. ${visualStyle} Vertical 9:16 establishing view, clean composition, no labels or watermark.`;
      const { data: { session } = {} } = await supabase.auth.getSession();
      const response = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: await getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          model: 'gemini-nano-banana-3', prompt: promptText, aspect_ratio: current.aspectRatio || videoAspectRatio || '9:16', resolution: '2K', folder: 'z3d-style',
          projectId: 'z3d-style', pipeline: 'pipeline-c', storyId: currentStoryId, userId: session?.user?.id,
          assetRole: 'location-reference', assetTitle: `Location - ${location.name || location.locationId}`,
          locationId: location.locationId,
          referenceImages: uploadedReferenceUrl ? [uploadedReferenceUrl] : [previousLocationSheet?.url].filter(Boolean),
        }),
      });
      const data = await response.json().catch(() => ({}));
      const imageUrl = data.url || data.imageUrl;
      if (!response.ok || !imageUrl) throw new Error(data.error || `Could not recreate ${location.name || location.locationId}.`);
      addBeatAsset({ kind: 'Images', title: `Location - ${location.name || location.locationId}`, url: imageUrl, prompt: promptText, locationId: location.locationId, assetRole: 'location-reference', badge: 'LOCATION REFERENCE - UPDATED' });
      const hasFinalVideo = (readWorkspace().assets || []).some((asset) => asset.storyId === currentStoryId && asset.kind === 'Videos' && String(asset.badge || '').startsWith('FINAL CUT'));
      updateWorkspace({ status: hasFinalVideo ? 'complete' : 'draft', pipelineStage: 'character', stageMessage: `${location.name || location.locationId} location reference is updated and ready for scene generations.`, error: '' });
      refreshPersistentAssets();
      setBoardTab('Cast');
    } catch (failure) {
      setError(failure.message || `Could not recreate ${location.name || 'this location'}.`);
      updateWorkspace({ status: priorStatus === 'complete' ? 'complete' : 'error', pipelineStage: 'character', stageMessage: `Location reference update failed for ${location.name || location.locationId}.`, error: failure.message || 'Could not recreate this location.' });
    } finally {
      busyRef.current = false;
      setRecreatingLocationId(null);
      refreshShorts?.();
    }
  };

  const toggleReusableCharacter = (character) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const current = readWorkspace();
    const storyAssets = (current.assets || []).filter((asset) => asset.storyId === current.activeStoryId && asset.kind === 'Images');
    const sheet = storyAssets.find((asset) => asset.characterId === character.id && asset.assetRole === 'character-sheet')
      || (characters.length === 1 ? storyAssets.find((asset) => asset.title === 'Character + visual bible') : null);
    if (!sheet?.url) {
      setError(`Recreate ${character.name}'s individual character sheet first, then save it for new projects.`);
      setBoardTab('Cast');
      return;
    }
    const saved = current.reusableCharacters || [];
    const savedIndex = saved.findIndex((item) => (item.characterId === character.id && item.sourceStoryId === current.activeStoryId) || item.character?.name === character.name);
    const alreadySaved = savedIndex >= 0;
    const reusableCharacters = alreadySaved
      ? saved.filter((_, index) => index !== savedIndex)
      : [...saved, { characterId: character.id, character: { ...character }, url: sheet.url, assetTitle: sheet.title, sourceAssetId: sheet.id, sourceStoryId: current.activeStoryId }];
    updateWorkspace({ reusableCharacters });
    setError('');
  };
  const setStageForRecreate = (status, stageMessage) => ctxRef.current.updateWorkspace({ status, pipelineStage: status, stageMessage, error: '' });

  const changeAutoMode = (enabled) => {
    const {
      setAutoMode, setAgentMode,
    } = ctxRef.current;
    const isAuto = Boolean(enabled);
    setAgentMode(false);
    localStorage.setItem(AGENT_MODE_KEY, 'false');
    setAutoMode(isAuto);
    localStorage.setItem(AUTO_MODE_KEY, String(isAuto));
    localStorage.setItem(STUDIO_MODE_KEY, isAuto ? 'auto' : 'manual');
  };
  const changeAgentMode = (enabled) => {
    const {
      setAgentMode, setAutoMode, busyRef,
    } = ctxRef.current;
    const nextEnabled = Boolean(enabled);
    setAgentMode(nextEnabled);
    localStorage.setItem(AGENT_MODE_KEY, String(nextEnabled));
    localStorage.setItem(STUDIO_MODE_KEY, nextEnabled ? 'agent' : 'auto');
    if (nextEnabled) {
      setAutoMode(false);
      localStorage.setItem(AUTO_MODE_KEY, 'false');
      const draft = readWorkspace().manualDraft;
      if (draft && !busyRef.current) {
        const scriptChanged = draft.script.trim() !== String(draft.sourceScript ?? draft.plan?.voiceover ?? '').trim();
        const visualChanged = Boolean(draft.visualNotes?.trim());
        const canReuseRefs = draft.stage === 'references_ready' && !scriptChanged && !visualChanged;
        if (canReuseRefs) {
          runProduction(draft.topic, {
            topic: draft.topic,
            plannerInput: draft.topic,
            plan: draft.plan,
            modelUsed: draft.modelUsed,
            reuseReferences: true,
            agentMode: true,
            planOnly: false,
            stopAfterReferences: false,
            storyId: draft.storyId,
            totalDuration: draft.totalDuration,
            durations: draft.durations,
            templateId: draft.templateId,
            voice: draft.voice,
            voiceEnabled: draft.voiceEnabled,
            soundEffectsEnabled: draft.soundEffectsEnabled,
          });
        } else {
          runProduction(draft.topic, {
            topic: draft.topic,
            plannerInput: scriptChanged ? draft.script : (draft.inputType === 'verbatim_script' ? draft.sourceScript : draft.topic),
            inputType: scriptChanged ? 'verbatim_script' : draft.inputType || 'topic_or_brief',
            userOverrides: scriptChanged ? { sourceTopic: draft.topic, userApprovedScript: true } : {},
            plan: scriptChanged ? undefined : draft.plan,
            modelUsed: draft.modelUsed,
            agentMode: true,
            planOnly: false,
            stopAfterReferences: false,
            storyId: draft.storyId,
            totalDuration: draft.totalDuration,
            durations: draft.durations,
            templateId: draft.templateId,
            voice: draft.voice,
            voiceEnabled: draft.voiceEnabled,
            soundEffectsEnabled: draft.soundEffectsEnabled,
            visualNotes: draft.visualNotes || '',
          });
        }
      }
    } else {
      setAutoMode(true);
      localStorage.setItem(AUTO_MODE_KEY, 'true');
    }
  };
  const updateManualDraftScript = (script) => {
    const {
      updateWorkspace,
    } = ctxRef.current;
    const current = readWorkspace();
    if (!current.manualDraft) return;
    updateWorkspace({ manualDraft: { ...current.manualDraft, script }, script });
  };
  const updateManualDraftBeat = (beatIndexOrId, patch, { byId = false } = {}) => {
    const { updateWorkspace } = ctxRef.current;
    const current = readWorkspace();
    if (!patch || typeof patch !== 'object') return;
    const currentBeats = Array.isArray(current.beats) ? current.beats : [];
    const draft = current.manualDraft;
    const basePlan = draft?.plan || current.plan;
    const resolvedIdx = byId
      ? currentBeats.findIndex((b, idx) => String(b.id ?? idx + 1) === String(beatIndexOrId))
      : Number(beatIndexOrId);
    const targetIdx = resolvedIdx >= 0 ? resolvedIdx : Number(beatIndexOrId) - 1;

    const nextBeats = currentBeats.length
      ? currentBeats.map((b, idx) => (idx === targetIdx ? { ...b, ...patch } : b))
      : currentBeats;

    const nextPlan = basePlan ? { ...basePlan } : null;
    if (nextPlan && targetIdx >= 0) {
      if (Array.isArray(nextPlan.beats) && nextPlan.beats[targetIdx]) {
        nextPlan.beats = nextPlan.beats.map((b, idx) => (idx === targetIdx ? { ...b, ...patch } : b));
      }
      if (Array.isArray(nextPlan.scenes) && nextPlan.scenes[targetIdx]) {
        nextPlan.scenes = nextPlan.scenes.map((s, idx) => (idx === targetIdx ? { ...s, ...patch } : s));
      }
    }

    updateWorkspace({
      ...(nextBeats.length ? { beats: nextBeats } : {}),
      ...(nextPlan ? { plan: nextPlan } : {}),
      ...(draft
        ? {
            manualDraft: {
              ...draft,
              ...(nextPlan ? { plan: nextPlan } : {}),
              ...(nextBeats.length ? { beats: nextBeats } : {}),
            },
          }
        : {}),
    });
  };
  const applyManualHookSuggestion = (suggestion) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const draft = readWorkspace().manualDraft;
    const hook = String(suggestion || '').trim();
    if (!draft || !hook) return;
    const lines = String(draft.script || '').split('\n');
    let openingIndex = lines.findIndex((line) => /^\s*[^:\n]{1,80}:\s+\S/.test(line));
    if (openingIndex < 0 && draft.inputType === 'verbatim_script') {
      const cueIndex = lines.findIndex((line) => {
        const value = line.trim();
        return /^[A-Z][A-Z0-9 ._'()-]{0,40}$/.test(value) && !/^(?:INT\.|EXT\.|INT\/EXT\.|EST\.|CUT TO|FADE)/.test(value);
      });
      if (cueIndex >= 0) openingIndex = lines.findIndex((line, index) => index > cueIndex && line.trim() && !/^\s*[([]/.test(line));
    }
    if (openingIndex < 0) openingIndex = lines.findIndex((line) => line.trim() && !/^\s*(?:INT\.|EXT\.|INT\/EXT\.|EST\.|CUT TO:|FADE IN:|FADE OUT\.)/i.test(line) && !/^\s*[([]/.test(line));
    if (openingIndex < 0) openingIndex = lines.findIndex((line) => line.trim());
    if (openingIndex < 0) lines.push(hook);
    else {
      const line = lines[openingIndex];
      const speaker = line.match(/^([^:\n]{1,80}:\s*)/);
      const prefix = speaker?.[0] || '';
      const body = line.slice(prefix.length);
      const sentence = body.match(/^(.+?[.!?])(?=\s|$)([\s\S]*)$/);
      const punctuation = /[.!?…]$/.test(hook) ? '' : '?';
      const remainder = sentence ? sentence[2].trimStart() : '';
      lines[openingIndex] = `${prefix}${hook}${punctuation}${remainder ? ` ${remainder}` : ''}`;
    }
    updateManualDraftScript(lines.join('\n'));
  };
  const updateManualVisualNotes = (visualNotes) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const current = readWorkspace();
    if (!current.manualDraft) return;
    updateWorkspace({ manualDraft: { ...current.manualDraft, visualNotes } });
  };
  const reviseManualDraft = (revisionNote) => {
    const {
      workspace, selectedTemplate, autoMode, duration, videoResolution, videoAspectRatio, manualScriptText, manualScriptFileName, z3dVoice, z3dVoiceEnabled, soundEffectsEnabled, z3dEngine, z3dVoiceoverFile, productPhotoFile, recreatingBeatId, pendingRecreateBeat, recreateInstructions, recreatingCharacterId, recreatingLocationId, continuityLocked, setSelected, setBoardTab, setError, setManualScriptOpen, setManualScriptText, setManualScriptFileName, setRecreatingBeatId, setPendingRecreateBeat, setRecreateInstructions, setRecreatingCharacterId, setRecreatingLocationId, setAutoMode, busyRef, productionAbortRef, stopRequestedRef, runProductionRef, updateWorkspace, getAuthHeaders, uploadReferenceImage, refreshPersistentAssets, persistProjectSnapshot, refreshSavedStories, refreshShorts, characters, setMobileAiTab,
    } = ctxRef.current;
    const draft = readWorkspace().manualDraft;
    if (!draft || !revisionNote.trim()) return;
    const plannerInput = `Original brief: ${draft.topic}\nCurrent script draft:\n${draft.script}\n\nUser revision request:\n${revisionNote.trim()}\n\nRevise the script and timed scene plan to follow the user's request. Keep the same selected template and duration.`;
    runProduction(draft.topic, { topic: draft.topic, plannerInput, agentMode: false, planOnly: true, storyId: draft.storyId, totalDuration: draft.totalDuration, durations: draft.durations, templateId: draft.templateId, voice: draft.voice, voiceEnabled: draft.voiceEnabled, soundEffectsEnabled: draft.soundEffectsEnabled, userOverrides: { sourceTopic: draft.topic, revisionRequest: revisionNote.trim() } });
  };
  const prepareManualReferences = () => {
    const {
      videoEngine, setDuration, videoResolution, videoAspectRatio, voiceMode, studioProject,
    } = ctxRef.current;
    const draft = readWorkspace().manualDraft;
    if (!draft) return;
    const scriptChanged = draft.script.trim() !== String(draft.sourceScript ?? draft.plan?.voiceover ?? '').trim();
    const inputType = scriptChanged ? 'verbatim_script' : draft.inputType || 'topic_or_brief';
    const resolvedDuration = scriptChanged ? parseInt(ctxRef.current.duration, 10) || draft.totalDuration : draft.totalDuration;
    if (scriptChanged) setDuration?.(`${resolvedDuration} sec`);
    const isBoardImport = inputType === 'storyboard_import';
    studioProject?.openPanelAtStage?.('look', { mobileSnap: 'peek' });
    runProduction(draft.topic, {
      topic: draft.topic,
      plannerInput: scriptChanged ? draft.script : draft.plannerInput || draft.sourceScript || draft.topic,
      styleSource: draft.styleSource, styleText: draft.styleText,
      inputType,
      ...(isBoardImport ? { contentSource: 'storyboard' } : {}),
      agentMode: false,
      videoEngine,
      voiceMode,
      userOverrides: scriptChanged
        ? { sourceTopic: draft.topic, userApprovedScript: true, autoTimedFromScript: true }
        : isBoardImport ? { storyboardMode: true } : {},
      plan: scriptChanged ? undefined : draft.plan,
      modelUsed: draft.modelUsed,
      stopAfterReferences: true,
      storyId: draft.storyId,
      totalDuration: resolvedDuration,
      durations: scriptChanged ? beatDurationsFor(resolvedDuration) : draft.durations,
      templateId: draft.templateId,
      resolution: videoResolution || '720p',
      aspectRatio: videoAspectRatio || '9:16',
      voice: draft.voice,
      voiceEnabled: draft.voiceEnabled,
      soundEffectsEnabled: draft.soundEffectsEnabled,
      visualNotes: draft.visualNotes || '',
    });
  };
  const generateManualVideo = (opts = {}) => {
    const {
      videoEngine, setDuration, videoResolution, videoAspectRatio, voiceMode, studioProject,
    } = ctxRef.current;
    const draft = readWorkspace().manualDraft;
    if (!draft) return;
    const safeOpts = opts && typeof opts === 'object' && !('nativeEvent' in opts) ? opts : {};
    const scriptChanged = draft.script.trim() !== String(draft.sourceScript ?? draft.plan?.voiceover ?? '').trim();
    const resolvedDuration = scriptChanged ? parseInt(ctxRef.current.duration, 10) || draft.totalDuration : draft.totalDuration;
    if (scriptChanged) setDuration?.(`${resolvedDuration} sec`);
    const isBoardImport = draft.inputType === 'storyboard_import';
    const shouldReuseRefs =
      !scriptChanged &&
      (safeOpts.skipReferenceRebuild !== undefined
        ? Boolean(safeOpts.skipReferenceRebuild)
        : draft.stage === 'references_ready');
    studioProject?.openPanelAtStage?.('shots', { mobileSnap: 'peek' });
    runProduction(draft.topic, {
      topic: draft.topic,
      plannerInput: scriptChanged ? draft.script : draft.plannerInput || draft.sourceScript || draft.topic,
      styleSource: draft.styleSource, styleText: draft.styleText,
      ...(scriptChanged
        ? { inputType: 'verbatim_script', contentSource: 'script' }
        : isBoardImport
          ? { inputType: 'storyboard_import', contentSource: 'storyboard' }
          : { inputType: draft.inputType }),
      plan: scriptChanged ? undefined : draft.plan,
      modelUsed: draft.modelUsed,
      agentMode: false,
      videoEngine,
      voiceMode,
      planOnly: false,
      stopAfterReferences: false,
      reuseReferences: shouldReuseRefs,
      storyId: draft.storyId,
      totalDuration: resolvedDuration,
      durations: scriptChanged ? beatDurationsFor(resolvedDuration) : draft.durations,
      templateId: draft.templateId,
      resolution: videoResolution || '720p',
      aspectRatio: videoAspectRatio || '9:16',
      voice: draft.voice,
      voiceEnabled: draft.voiceEnabled,
      soundEffectsEnabled: draft.soundEffectsEnabled,
      visualNotes: draft.visualNotes || '',
      userOverrides: scriptChanged
        ? { sourceTopic: draft.topic, userApprovedScript: true, autoTimedFromScript: true }
        : isBoardImport ? { storyboardMode: true } : {},
    });
  };

  return {
    runProduction,
    handleManualScriptFile,
    startManualScriptPlan,
    resumeProduction,
    openRecreateDialog,
    confirmRecreateBeat,
    recreateBeat,
    addBeatAsset,
    recreateCharacter,
    getWorkspaceLocations,
    saveLocationPlan,
    addStoryLocation,
    updateStoryLocation,
    toggleLocationScene,
    recreateLocation,
    toggleReusableCharacter,
    setStageForRecreate,
    changeAutoMode,
    changeAgentMode,
    updateManualDraftScript,
    updateManualDraftBeat,
    applyManualHookSuggestion,
    updateManualVisualNotes,
    reviseManualDraft,
    prepareManualReferences,
    generateManualVideo,
  };
}
