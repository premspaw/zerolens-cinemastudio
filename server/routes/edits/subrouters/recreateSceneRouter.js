import express from 'express';
import fs from 'fs';
import path from 'path';
import { generateSceneImageNanoBanana, callGeminiModel } from '../../editsPipelineA.js';
import { callUnifiedDirectorLLM } from '../shared/llm.js';
import { extractCodeBlock } from '../shared/llmParsers.js';
import { spliceSparkCodeBeats } from '../spark/spliceBeats.js';
import { compileCheckSparkTsx } from '../spark/sparkCodeValidator.js';
import { buildPipelineATemplateCode } from '../spark/templateFallback.js';
import { CODER_MODEL, HYDROGEN_MODEL, invokeHydrogenSceneCoder, generateTier2ComponentCode, buildStandaloneSceneOverlayTsx, computePostZoomSafeBox, extractSpeakerReferenceFrame } from '../../../pipeline-b/media/motionDirector.js';

export function createRecreateSceneRouter(ctx) {
  const router = express.Router();
  const {
    deps, storage, consumeCredits, upload, EDITS_ASYNC_JOBS, isAsyncJobRequest, runAsyncEditsJob,
    STORYBANK_DIR, PROJECTS_DIR, PROJECTS_INDEX_FILE, SESSIONS_FILE, CREATOR_CONTEXT_FILE, PERSONAL_MD_FILE, USER_JSON_DIR, RUNS_ROOT,
    ensureDirs, cleanReelsUserId, reelsUserId, resolveVerifiedReelsUserId, isSafeProjectId, reelsDbPath, scriptsDbPath,
    r2JsonReady, userDiskFile, readUserJson, writeUserJson, sanitizeAndFilterReels, readUserReels,
    DEFAULT_META_API_KEY, META_MODELS, getMetaBaseUrl, getModelApiKey, callMetaChat, parseJsonFromText,
    memorySessions, scheduleSessionsFlush, getSession, sendTake,
  } = ctx;

  const executeRecreateScene = async (req, res) => {
    try {
      const {
        action,
        mode = 'pipeline-a',
        runId,
        sceneIndex = 0,
        currentBeat,
        userInstruction,
        visualStyle = 'auto',
        customStart,
        customEnd,
        audioStory,
        storyboard,
        editPlan,
        currentSparkCode,
        format,
        topic,
        engine = 'hydrogen',
        soundEffectsEnabled = true,
      } = req.body || {};
      const sfxAllowed =
        soundEffectsEnabled !== false &&
        soundEffectsEnabled !== 'false' &&
        soundEffectsEnabled !== '0';
      const beatLabel = currentBeat?.label || currentBeat?.role || `Scene ${Number(sceneIndex) + 1}`;
      const scriptText =
        typeof currentBeat?.script === 'string'
          ? currentBeat.script
          : typeof currentBeat?.voiceover?.script === 'string'
          ? currentBeat.voiceover.script
          : '';

      if (action === 'suggestions') {
        let suggestions = null;
        try {
          const llmRes = await callUnifiedDirectorLLM({
            deps,
            role: 'wonder',
            engine: engine || 'hydrogen',
            preferGemini: true,
            jsonMode: true,
            systemInstruction: 'You are Gemini 4 Hydrogen Creative Director. Return ONLY valid JSON: {"suggestions":["idea 1","idea 2","idea 3","idea 4"]}',
            userPrompt: `Suggest 4 punchy visual direction ideas for beat "${beatLabel}" with script "${scriptText}"${userInstruction ? ` and instruction "${userInstruction}"` : ''}.`,
            maxOutputTokens: 384,
            reasoningEffort: 'low',
            temperature: 0.5,
            timeoutMs: 12000,
          });
          const parsed = parseJsonFromText(llmRes?.text || '');
          if (Array.isArray(parsed?.suggestions) && parsed.suggestions.length > 0) {
            suggestions = parsed.suggestions.map(String);
          }
        } catch (_) {}

        if (!suggestions) {
          suggestions = [
            `Dynamic kinetic typography focusing on high-contrast punch words for ${beatLabel}`,
            `Tactile hero illustration with layered SVG parallax and glowing badges`,
            `Dramatic camera push-in with high-contrast studio lighting`,
            `Rhythmic bounce title card with custom animated props and subtitle pop`,
          ];
          if (userInstruction && userInstruction.trim().length > 0) {
            suggestions.unshift(`Custom Direction: ${userInstruction.trim()}`);
          }
        }

        return res.json({ success: true, suggestions });
      }

      // Recreate Scene execution: deduct 1 Shorts credit
      const userId = req.headers['x-user-id'] || req.body?.userId;
      if (userId && consumeCredits) {
        try {
          await consumeCredits(userId, 1, 'zeroedits_scene_regen');
        } catch (_) {}
      }

      const origStart = typeof currentBeat?.start === 'number' ? currentBeat.start : 0;
      const origEnd = typeof currentBeat?.end === 'number' ? currentBeat.end : origStart + 3;

      const numStart =
        typeof customStart === 'number' && !isNaN(customStart)
          ? customStart
          : typeof customStart === 'string' && customStart.trim() !== '' && !isNaN(Number(customStart))
          ? Number(customStart)
          : null;

      const numEnd =
        typeof customEnd === 'number' && !isNaN(customEnd)
          ? customEnd
          : typeof customEnd === 'string' && customEnd.trim() !== '' && !isNaN(Number(customEnd))
          ? Number(customEnd)
          : null;

      const beatStart = numStart !== null ? Math.max(0, +numStart.toFixed(2)) : origStart;
      const beatEnd = numEnd !== null ? Math.max(beatStart + 0.5, +numEnd.toFixed(2)) : origEnd;
      const beatDur = Math.max(0.5, +(beatEnd - beatStart).toFixed(2));

      let aiBeat = null;
      let directorModelUsed = process.env.PRIMARY_MODEL || 'gemini-4-hydrogen';
      try {
        const llmRes = await callUnifiedDirectorLLM({
          deps,
          role: 'wonder',
          engine: engine || 'hydrogen',
          preferGemini: true,
          jsonMode: true,
          systemInstruction: 'You are Gemini 4 Hydrogen Creative Director. Return ONLY valid JSON: {"headline":"2-4 words","script":"spoken script or line","visualDesc":"visual details","motion":"motion choreography","camera":"camera movement","sfxCues":[{"offsetSec":0.1,"query":"concrete isolated ElevenLabs SFX prompt, no music, no voices","category":"foley|hard|design","durationSec":0.8,"reason":"action"}]}. Be concise and fast.',
          userPrompt: `Recreate Scene ${Number(sceneIndex) + 1} (${beatStart}s–${beatEnd}s). Current script: "${scriptText}". Instruction: "${userInstruction || 'Make it punchier with high-contrast motion'}".`,
          maxOutputTokens: 700,
          reasoningEffort: 'low',
          temperature: 0.45,
          timeoutMs: 12000,
        });
        aiBeat = parseJsonFromText(llmRes?.text || '');
        if (llmRes?.modelUsed) directorModelUsed = llmRes.modelUsed;
      } catch (_) {}

      const refreshedBeat = {
        ...(currentBeat || {}),
        id: currentBeat?.id || Number(sceneIndex) + 1,
        start: beatStart,
        end: beatEnd,
        durNum: beatDur,
        duration: `${beatDur.toFixed(1)}s`,
        headline: aiBeat?.headline || currentBeat?.headline || beatLabel.toUpperCase(),
        script: (userInstruction && userInstruction.length > 10 && !aiBeat?.script) ? currentBeat?.script || scriptText : (aiBeat?.script || currentBeat?.script || scriptText),
        motion: aiBeat?.motion || (userInstruction ? `Custom: ${userInstruction}` : 'Spring scale kinetic punch with camera zoom'),
        camera: aiBeat?.camera || currentBeat?.camera || 'Snap Zoom 1.18x',
        visualDesc:
          aiBeat?.visualDesc ||
          `${userInstruction ? `${userInstruction}. ` : ''}Recreated scene focusing on ${beatLabel}: ${scriptText.slice(0, 80)}`,
        ...(sfxAllowed && Array.isArray(aiBeat?.sfxCues) ? { sfxCues: aiBeat.sfxCues } : !sfxAllowed ? { sfxCues: [], sound: '' } : {}),
        recreated: true,
        recreatedAt: new Date().toISOString(),
      };

      if (mode === 'imageStory' && audioStory?.scenes?.[sceneIndex]) {
        const currentScene = audioStory.scenes[sceneIndex];
        const bibleLock = audioStory.characterAndWorldBible?.artStylePromptLock || '';
        const newPrompt = `${bibleLock}. ${userInstruction || refreshedBeat.visualDesc}. ${currentScene.spokenText || scriptText}`;
        const safeRunId = runId || audioStory.runId || `story-${Date.now()}`;
        const regenImg = await generateSceneImageNanoBanana({
          deps,
          prompt: newPrompt,
          runId: safeRunId,
          assetId: `scene_${Number(sceneIndex) + 1}_regen_${Date.now()}`,
          aspectRatio: audioStory.aspectRatio || '9:16',
        });
        const updatedScene = {
          ...currentScene,
          start: refreshedBeat.start,
          end: refreshedBeat.end,
          headline: refreshedBeat.headline,
          visualPrompt: newPrompt,
          imageUrl: regenImg.publicUrl,
          assetUrl: regenImg.publicUrl,
        };
        return res.json({
          success: true,
          mode: 'imageStory',
          updatedBeat: refreshedBeat,
          updatedScene,
          scene: refreshedBeat,
          currentBeat: refreshedBeat,
          modelUsed: regenImg.modelUsed,
        });
      }

      if (mode === 'pipeline-b' || editPlan?.visualSegments) {
        const segList = Array.isArray(editPlan?.visualSegments) ? editPlan.visualSegments : [];
        const matchedSegIdx = segList.findIndex(
          (v) => typeof v?.start === 'number' && Math.abs(v.start - beatStart) < 0.35
        );
        const currentSegment =
          (matchedSegIdx >= 0 ? segList[matchedSegIdx] : segList[sceneIndex]) || {};
        const zoom = Number(currentSegment?.cameraZoom || currentSegment?.zoom || 1.12);
        const wantsFullScreen =
          visualStyle === 'fullscreen' ||
          /full\s*screen|full-screen|cutaway|b-?roll/i.test(`${userInstruction || ''} ${visualStyle || ''}`) ||
          currentSegment?.isFullScreen ||
          currentSegment?.placement === 'fullscreen';
        const safeBox = wantsFullScreen
          ? { x: 0, y: 0, width: 1080, height: 1920, zone: 'fullscreen' }
          : computePostZoomSafeBox(Number(sceneIndex) || 0, zoom);
        const sceneNum = Number(sceneIndex) + 1;
        const cleanVideoDiskPath = runId
          ? path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', String(runId), 'clean_video.mp4')
          : '';
        let referenceFrame = null;
        if (cleanVideoDiskPath && fs.existsSync(cleanVideoDiskPath)) {
          referenceFrame = await extractSpeakerReferenceFrame(cleanVideoDiskPath, Math.max(0.1, beatStart + beatDur * 0.35)).catch(() => null);
        }

        const scSpec = {
          scene: sceneNum,
          start: 0,
          end: beatDur,
          zoom,
          local: !wantsFullScreen,
          isFullScreen: wantsFullScreen,
          safeBox,
          headline: refreshedBeat.headline,
          spokenDialogue: refreshedBeat.script,
          words: Array.isArray(currentSegment?.words) ? currentSegment.words : [],
          accentColor: currentSegment?.accentColor || editPlan?.visualDirection?.primaryAccent || '#2563EB',
          visualStyle: currentSegment?.visualStyle || editPlan?.visualDirection?.designStyle || (visualStyle !== 'auto' ? visualStyle : 'minimal_kinetic'),
          cuttingPace: editPlan?.cuttingPace || 'normal',
          storyContext: (editPlan?.visualSegments || []).map((v) => v.spokenReference).filter(Boolean).join(' '),
          motionIntent: `${userInstruction ? `${userInstruction}. ` : ''}${refreshedBeat.motion || ''} ${refreshedBeat.visualDesc || ''}`.trim(),
        };

        const activeCoderModel = engine === 'hydrogen' ? HYDROGEN_MODEL : CODER_MODEL;
        let hydrogenFnCode = await invokeHydrogenSceneCoder({
          modelName: activeCoderModel,
          engine,
          sc: scSpec,
          referenceFrame,
          safeBox,
        }).catch(() => null);
        const usedHydrogen = Boolean(hydrogenFnCode);
        if (!hydrogenFnCode) {
          hydrogenFnCode = generateTier2ComponentCode(scSpec, Number(sceneIndex) || 0, safeBox);
        }
        const updatedMotionCode = buildStandaloneSceneOverlayTsx({
          sceneNumber: sceneNum,
          start: beatStart,
          end: beatEnd,
          duration: beatDur,
          box: safeBox,
          sceneCode: hydrogenFnCode,
          local: usedHydrogen ? !wantsFullScreen : true,
        });

        const updatedVisualSegment = {
          ...currentSegment,
          start: refreshedBeat.start,
          end: refreshedBeat.end,
          headlineText: refreshedBeat.headline,
          spokenReference: refreshedBeat.script,
          motionIntent: refreshedBeat.motion,
          technique: refreshedBeat.camera,
          isFullScreen: wantsFullScreen,
          placement: wantsFullScreen
            ? 'fullscreen'
            : (currentSegment?.placement && currentSegment.placement !== 'none'
                ? currentSegment.placement
                : 'above_head'),
          shouldAnimate: true,
          tier: wantsFullScreen ? 'tier3_hero' : 'tier2_callout',
          sparkCode: updatedMotionCode,
        };

        // Persist updated visualSegment to Pipeline B run state.json when runId exists
        if (runId) {
          try {
            const safeRunId = String(runId).replace(/[^a-zA-Z0-9_-]/g, '');
            const statePath = path.join(process.cwd(), 'workspace', 'pipeline-b', 'runs', safeRunId, 'state.json');
            if (fs.existsSync(statePath)) {
              const st = JSON.parse(fs.readFileSync(statePath, 'utf8'));
              const curPlan = st?.editPlan || {};
              const curSegs = Array.isArray(curPlan.visualSegments) ? [...curPlan.visualSegments] : [];
              const targetIdx = curSegs.findIndex(
                (v) => typeof v?.start === 'number' && Math.abs(v.start - beatStart) < 0.35
              );
              if (targetIdx >= 0) curSegs[targetIdx] = updatedVisualSegment;
              else if (sceneIndex < curSegs.length) curSegs[sceneIndex] = updatedVisualSegment;
              else curSegs.push(updatedVisualSegment);
              st.editPlan = { ...curPlan, visualSegments: curSegs };
              fs.writeFileSync(statePath, JSON.stringify(st, null, 2));
            }
          } catch (_) {}
        }

        return res.json({
          success: true,
          mode: 'pipeline-b',
          matchedSegIdx: matchedSegIdx >= 0 ? matchedSegIdx : Number(sceneIndex) || 0,
          updatedBeat: refreshedBeat,
          updatedVisualSegment,
          updatedMotionCode,
          scene: refreshedBeat,
          currentBeat: refreshedBeat,
          modelUsed: usedHydrogen ? `${directorModelUsed} -> ${activeCoderModel}` : directorModelUsed,
        });
      }

      // Default: pipeline-a editorial motion reel
      const rawBeats =
        Array.isArray(req.body?.beats) && req.body.beats.length > 0
          ? req.body.beats
          : Array.isArray(storyboard?.beats) && storyboard.beats.length > 0
          ? storyboard.beats
          : [refreshedBeat];

      const nextBeats = rawBeats.map((b, i) =>
        i === Number(sceneIndex) ? { ...b, ...refreshedBeat } : { ...b }
      );

      // If user customized the end second of this scene, contiguously slide subsequent scenes
      if (numEnd !== null && numEnd !== origEnd) {
        let runningStart = refreshedBeat.end;
        for (let i = Number(sceneIndex) + 1; i < nextBeats.length; i++) {
          const segDur = Math.max(0.5, (nextBeats[i].end || 0) - (nextBeats[i].start || 0));
          nextBeats[i].start = +runningStart.toFixed(2);
          nextBeats[i].end = +(runningStart + segDur).toFixed(2);
          nextBeats[i].durNum = segDur;
          nextBeats[i].duration = `${segDur.toFixed(1)}s`;
          runningStart = nextBeats[i].end;
        }
      }

      let updatedSparkCode = null;
      if (currentSparkCode && typeof currentSparkCode === 'string' && currentSparkCode.length > 50) {
        // Surgical single-scene LLM TSX edit: modify ONLY Scene (sceneIndex + 1) according to
        // userInstruction while keeping all other scenes, imports, and BEATS schema 100% intact.
        // Always compile-check via esbuild before returning so a re-edit NEVER breaks the video!
        req.editsJob?.setProgress?.('recreate-scene', `Re-animating Scene ${Number(sceneIndex) + 1}...`);
        try {
          const patchRes = await callUnifiedDirectorLLM({
            deps,
            role: 'coder',
            engine: engine || 'hydrogen',
            preferGemini: true,
            systemInstruction: `You are a surgical React/TSX animation editor for ZeroLens.
You receive an existing working 60fps React TSX component (\`export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number })\`) and a user's edit request for ONE specific scene.
STRICT RULES:
1. Modify ONLY Scene ${Number(sceneIndex) + 1} (index ${Number(sceneIndex)}, \`activeIdx === ${Number(sceneIndex)}\` / \`BEATS[${Number(sceneIndex)}]\` / its scene component or switch branch) to faithfully implement the user's requested visual, motion, character, prop, color, or timing changes!
2. Preserve ALL other scenes, imports, helper components, \`export default function GeneratedReel\`, deterministic \`currentTime\` physics, and every existing property shape on \`BEATS[]\` 100% untouched!
3. Return ONLY the complete, syntax-valid updated TSX source code (no markdown fences, no commentary).`,
            userPrompt: `USER CHANGE INSTRUCTION FOR SCENE ${Number(sceneIndex) + 1} (${beatStart}s–${beatEnd}s):
"${userInstruction || refreshedBeat.visualDesc}"

UPDATED BEAT METADATA FOR SCENE ${Number(sceneIndex) + 1}:
${JSON.stringify({
  id: refreshedBeat.id,
  start: refreshedBeat.start,
  end: refreshedBeat.end,
  headline: refreshedBeat.headline,
  script: refreshedBeat.script,
  visualDesc: refreshedBeat.visualDesc,
  motion: refreshedBeat.motion,
  camera: refreshedBeat.camera,
}, null, 2)}

EXISTING WORKING TSX COMPONENT (EDIT ONLY SCENE ${Number(sceneIndex) + 1}):
${currentSparkCode}`,
            maxOutputTokens: 16384,
            reasoningEffort: 'low',
            temperature: 0.3,
            timeoutMs: 120000,
          });
          const candidateRaw = extractCodeBlock(patchRes?.text || '') || String(patchRes?.text || '').trim();
          if (candidateRaw && candidateRaw.length > 200 && /export\s+default\s+function\s+GeneratedReel/i.test(candidateRaw)) {
            const check = await compileCheckSparkTsx(candidateRaw);
            if (check?.ok) {
              updatedSparkCode = candidateRaw;
            } else {
              console.warn('[recreate-scene] Surgical TSX edit failed esbuild compile check, falling back safely:', check?.error);
            }
          }
        } catch (patchErr) {
          console.warn('[recreate-scene] Surgical TSX edit warning, falling back safely:', patchErr?.message || patchErr);
        }

        // Safe fallback: preserve currentSparkCode (or compile-checked non-destructive BEATS splice) so video NEVER breaks
        if (!updatedSparkCode) {
          const spliced = spliceSparkCodeBeats(currentSparkCode, nextBeats);
          const spliceCheck = await compileCheckSparkTsx(spliced).catch(() => ({ ok: false }));
          updatedSparkCode = spliceCheck?.ok ? spliced : currentSparkCode;
        }
      } else {
        try {
          const targetDuration = Math.max(...nextBeats.map((b) => (typeof b.end === 'number' ? b.end : 0)), 15);
          const built = buildPipelineATemplateCode({
            storyboard: {
              ...(storyboard || {}),
              beats: nextBeats,
              duration: targetDuration,
              format: format || storyboard?.format || 'paperCard',
            },
            beats: nextBeats,
            format: format || storyboard?.format || 'paperCard',
            duration: targetDuration,
            sourceText: topic || storyboard?.title || '',
          });
          if (built?.code) {
            updatedSparkCode = built.code;
          }
        } catch (_) {}
      }

      const currentSbBeat = storyboard?.beats?.[sceneIndex] || {};
      const updatedStoryboardBeat = {
        ...currentSbBeat,
        ...refreshedBeat,
      };

      return res.json({
        success: true,
        mode,
        updatedBeat: refreshedBeat,
        updatedStoryboardBeat,
        nextBeats,
        updatedSparkCode,
        scene: refreshedBeat,
        currentBeat: refreshedBeat,
        modelUsed: aiBeat ? directorModelUsed : 'template-fallback',
      });
    } catch (err) {
      console.error('[EDITS-API] /recreate-scene error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  };

  router.post('/recreate-scene', async (req, res) => {
    if (isAsyncJobRequest(req) && req.body?.action !== 'suggestions') {
      return runAsyncEditsJob(req, res, 'recreate-scene', (jobReq, jobRes) =>
        executeRecreateScene(jobReq, jobRes)
      );
    }
    return executeRecreateScene(req, res);
  });

  return router;
}
