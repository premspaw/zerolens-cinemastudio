import React, { useState, useEffect, useRef } from 'react';
import type { UGCInternalCtx } from './ugcContextTypes';
import { Upload, User, Box, FileText, Camera, Play, Pause, Wand2, Loader2, Volume2, VolumeX, Sparkles, Video, X, Scissors, Plus, Trash2, Folder, ChevronRight, ChevronLeft, ChevronDown, Layout, AlertCircle, HelpCircle, Settings, SidebarClose, Download, GripVertical, Check, CheckCircle, BrainCircuit, Zap, ShieldCheck, Shield, Clock, Activity, Maximize, Layers, Search, Package, Droplets, Wind, Fingerprint, Lock, PlayCircle, RotateCcw, Film, MapPin, Pencil, Sliders } from 'lucide-react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { supabase as rawSupabase } from '../../../lib/supabase';
const supabase = rawSupabase as any;
import { useAppStore } from '../../../store';
import { useShorts } from '../../../hooks/useShorts';
import { cn } from '../../../lib/utils';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { calculateEngineCredits, getOmniFlashRatePerSec } from '../../../config/shortsConfig';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
import { buildMultiCutPrompt } from '../utils/ugcMultiShot';
import { parseUgcDurationSec, getUgcClipDurations } from '../utils/ugcConstants';
import { buildNicheHookContext } from '../constants/hookLibrary';
import { SCRIPT_TONES } from '../constants/scriptTones';
import { VIDEO_STYLES, SCENE_STYLES, MULTI_SHOT_PRESETS, MULTI_REF_PROMPT_SYSTEM, MULTI_REF_VOICE_DELIVERY, UGC_VIDEO_PROMPT_SYSTEM, getCameraPreset } from '../constants/videoStyles';
import { detectUgcCategory, validateScenePrompt, buildVideoRefPrompt } from '../constants/ugcPromptTemplates';
import { LANGUAGES, VOICES, SCENE_TEMPLATES, TALKING_HEAD_TEMPLATES } from '../constants/sceneTemplates';
import { analyzeTalkingHeadMotion } from '../constants/prompts';
import {
  uint8ArrayToBase64,
  ensureDataUri,
  fileToBase64,
  resizeImage,
  withTimeout,
  safeJsonParse,
  fileToGenerativePart,
  getVirtualCreatorPrompt,
} from '../utils/imageUtils';
import { createWavUrl, playPcm } from '../utils/audioUtils';
import * as pdfjsLib from 'pdfjs-dist';
import { GoogleGenAI } from "@google/genai";
import type { UGCContextType, TimelineItem, Scene, SplitScene, GalleryItem, KnowledgeBaseEntry } from '../context/UGCContext';
import {
  saveGalleryToIDB,
  loadGalleryFromIDB,
  uploadToSupabase
} from '../utils/storageUtils';
import {
  buildPodcastPrompt,
  buildScriptPrompt,
  buildRegenerateScriptPartPrompt,
  buildAnalyzeScenePrompt,
  buildSplitScenePrompt,
  buildImageAnalysisPrompt
} from '../constants/prompts';
import {
  hasFreeVideoAvailable,
  consumeFreeVideo,
  getFreeImagesRemaining,
  consumeFreeImage,
  isGptImageModel
} from '../../../utils/freeTierTracker';

import { useUGCAssets } from './useUGCAssets';
import { useUGCAudio } from './useUGCAudio';
import { useUGCGallery } from './useUGCGallery';


export function createUGCScriptAndPromptActions(ctxRef: React.MutableRefObject<UGCInternalCtx>) {
  const generateScript = async () => {
    const {
      currentUserId, activeTab, podcastHost1Img, podcastHost2Img, podcastProductImg, productDetails, userPrompt, script, setScript, scriptDuration, scriptModel, selectedScriptTone, selectedNiche, setVideoPrompt, scenes, setScenes, setActiveSceneIndex, handleApiError, language, voiceStyle, selectedVideoStyle, selectedSceneStyle, trainedStrategy, multiShotPrompt, setIsGeneratingScript, ensureProductKnowledge, splitScriptIntoScenes, getRelevantTraining,
    } = ctxRef.current;
    setIsGeneratingScript(true);
    setScript('');
    setVideoPrompt('');
    try {
      if (activeTab === 'podcast') {
        const durationInt = parseInt(scriptDuration);
        const segmentCount = Math.max(1, Math.ceil(durationInt / 8));
        const podcastPrompt = buildPodcastPrompt({
          language,
          podcastHost1Img: !!podcastHost1Img,
          podcastHost2Img: !!podcastHost2Img,
          podcastProductImg: !!podcastProductImg,
          userPrompt,
          productDetails,
          scriptDuration,
          segmentCount,
          voiceStyle,
        });

        const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            parts: [{ text: podcastPrompt }],
            model: 'gemini-4-hydrogen',
            userId: currentUserId,
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  script: { type: "STRING" },
                  scenes: {
                    type: "ARRAY",
                    items: {
                      type: "OBJECT",
                      properties: {
                        id: { type: "STRING" },
                        timestamp: { type: "STRING" },
                        label: { type: "STRING" },
                        dialogue: { type: "STRING" },
                        visualCue: { type: "STRING" }
                      },
                      required: ["id", "timestamp", "label", "dialogue", "visualCue"]
                    }
                  }
                },
                required: ["script", "scenes"]
              }
            }
          })
        });

        if (!response.ok) {
          let errorDetail = `${response.status} ${response.statusText}`.trim();
          try {
            const errJson = await response.json();
            if (errJson?.error) errorDetail = errJson.error;
          } catch (_) {}
          throw new Error(`Podcast script generation failed: ${errorDetail}`);
        }
        const data = await response.json();
        const result = safeJsonParse(data.text);
        if (result?.script) setScript(result.script);
        if (result?.scenes && Array.isArray(result.scenes)) {
          const structuredScenes: Scene[] = result.scenes.map((s: any) => ({
            id: s.id || Math.random().toString(36).substring(7),
            text: s.dialogue || '',
            prompt: s.visualCue || '',
            isApproved: false,
            visualCue: s.visualCue || '',
            timestamp: s.timestamp || '',
            label: s.label || 'PODCAST'
          }));
          setScenes(structuredScenes);
          if (structuredScenes.length > 0) {
            setActiveSceneIndex(0);
            setVideoPrompt(structuredScenes[0].prompt);
          }
        }
        setIsGeneratingScript(false);
        return;
      }

      const { details: scriptProductDetails } = await ensureProductKnowledge();

      // GET RELEVANT TRAINING EXAMPLES
      const trainingContent = getRelevantTraining(scriptDuration);

      const strategyContext = trainedStrategy
        ? `\n\nTRAINED VIRAL STRATEGY (APPLY THESE PATTERNS):\n${trainedStrategy}\n\nINSTRUCTION: Use the patterns, hooks, and pacing identified in the strategy above to craft this new script.`
        : '';

      const isOmni = scriptModel === 'omni';
      const durationInt = parseUgcDurationSec(scriptDuration, 15);
      const clipDurations = isOmni ? getUgcClipDurations(durationInt) : [];
      const sceneLength = isOmni ? (clipDurations[0] || 15) : 8;
      const sceneCount = isOmni ? clipDurations.length : Math.ceil(durationInt / sceneLength);

      let durationLogic = '';
      if (isOmni) {
        const activeTone = SCRIPT_TONES[selectedScriptTone] || SCRIPT_TONES.default_product || SCRIPT_TONES.viral_marketing;
        const storyPlan = activeTone?.beatArc
          || (sceneCount === 1
            ? 'Scene 1: open naturally in the selected format, show the primary product action, and finish cleanly.'
            : sceneCount === 2
              ? 'Scene 1: open in the selected format and set up the product context. Scene 2: demonstrate the product payoff and close naturally.'
              : 'Scene 1: open in the selected format. Middle scene(s): advance the hands-on product moment. Final scene: land the takeaway and close naturally.');
        const clipBreakdown = Array.from(new Set(clipDurations)).length === 1
          ? `exactly ${sceneCount} consecutive ${clipDurations[0]}-second clip${sceneCount > 1 ? 's' : ''}`
          : `exactly ${sceneCount} consecutive clips (${clipDurations.map(d => `${d}s`).join(' + ')})`;
        durationLogic = `Write one continuous ${durationInt}-second "${activeTone.name}" UGC script as ${clipBreakdown}, with no gaps or overlap. ${storyPlan} Write one connected monologue strictly inside the "${activeTone.name}" format: each clip begins by naturally advancing the previous clip's completed thought, never restarting the pitch or repeating a benefit. At each clip boundary, end on a complete sentence and a physically continuable action; the next clip resumes that same creator, product position, action, and setting. Match every scene's dialogue to its exact timestamp.`;
      } else {
        durationLogic = {
          8: "1 HOOK scene (8s)",
          16: "1 HOOK scene (8s) and 1 PAYOFF/CTA scene (8s)",
          24: "1 HOOK (8s), 1 PAYOFF (8s), and 1 CTA (8s)",
          36: "1 HOOK (8s), 2 PERSUASIVE/PAYOFF scenes (8s each), and 1 CTA (8s)",
          42: "1 HOOK (8s), 3 PERSUASIVE/PAYOFF scenes (8s each), and 1 CTA (10s)"
        }[durationInt as 8 | 16 | 24 | 36 | 42] || "multiple 8-second scenes";
      }

      const nicheHookContext = buildNicheHookContext(selectedNiche);

      const prompt = buildScriptPrompt({
        userPrompt,
        productDetails: scriptProductDetails,
        scriptDuration,
        language,
        selectedScriptTone,
        selectedVideoStyle,
        selectedSceneStyle,
        sceneCount,
        durationLogic,
        SCRIPT_TONES,
        VIDEO_STYLES,
        SCENE_STYLES,
        voiceStyle,
        strategyContext,
        trainingContent,
        nicheHookContext,
        scriptModel,
        isMultiShot: multiShotPrompt,
        clipDurations: isOmni ? clipDurations : undefined
      });

      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: [{ text: prompt }],
          model: 'gemini-4-hydrogen',
          userId: currentUserId,
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                hook: { type: "STRING" },
                script: { type: "STRING" },
                scenes: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      id: { type: "STRING" },
                      timestamp: { type: "STRING" },
                      label: { type: "STRING" },
                      dialogue: { type: "STRING" },
                      visualCue: { type: "STRING" }
                    },
                    required: ["id", "timestamp", "label", "dialogue", "visualCue"]
                  }
                }
              },
              required: ["hook", "script", "scenes"]
            }
          }
        })
      });

      if (!response.ok) {
        let errorDetail = `${response.status} ${response.statusText}`.trim();
        try {
          const errJson = await response.json();
          if (errJson?.error) errorDetail = errJson.error;
        } catch (_) {}
        throw new Error(`Script generation failed: ${errorDetail}`);
      }

      const data = await response.json();
      const result = safeJsonParse(data.text);

      if (result?.script) {
        setScript(result.script);
      }

      const fullScript = result?.script || result?.text || script || '';
      const automaticallySplitScenes = splitScriptIntoScenes(fullScript);
      const expectedSceneCount = isOmni ? clipDurations.length : Math.max(1, sceneCount);
      const aiScenes = Array.isArray(result?.scenes) ? result.scenes : [];
      const normalizeWords = (value: string) => value
        .toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}'’]+/gu, ' ')
        .trim()
        .replace(/\s+/g, ' ');
      const aiDialogueMatchesScript = aiScenes.length === expectedSceneCount &&
        normalizeWords(aiScenes.map((scene: any) => scene.dialogue || scene.text || '').join(' ')) === normalizeWords(fullScript);
      const formatSceneTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      let sceneTimeCursor = 0;
      const structuredScenes: Scene[] = Array.from({ length: expectedSceneCount }, (_, index) => {
        const aiScene = aiScenes[index] || {};
        const autoScene = automaticallySplitScenes[index] || {};
        const visualCue = String(aiScene.visualCue || '');
        const segDur = isOmni ? (clipDurations[index] || 15) : sceneLength;
        const startSec = sceneTimeCursor;
        const endSec = startSec + segDur;
        sceneTimeCursor = endSec;
        return {
          id: String(index + 1),
          text: aiDialogueMatchesScript
            ? String(aiScene.dialogue || aiScene.text || '')
            : String(autoScene.text || aiScene.dialogue || aiScene.text || ''),
          prompt: visualCue,
          isApproved: false,
          visualCue,
          timestamp: `[${formatSceneTime(startSec)} - ${formatSceneTime(endSec)}]`,
          label: String(aiScene.label || autoScene.label || (index === 0 ? 'HOOK' : index === expectedSceneCount - 1 ? 'CTA' : `SCENE ${index + 1}`))
        };
      });
      setScenes(structuredScenes);
      if (structuredScenes.length > 0) {
        setActiveSceneIndex(0);
        setVideoPrompt(structuredScenes[0].prompt);
      }
    } catch (e) {
      handleApiError(e, "Script generation");
    }
    setIsGeneratingScript(false);
  };


  const regenerateScriptPart = async (idx: number, label: string) => {
    const {
      currentUserId, productDetails, script, setScript, scriptModel, setVideoPrompt, scenes, setScenes, activeSceneIndex, handleApiError, selectedSceneStyle, selectedScriptTone, language, setIsRegeneratingPart,
    } = ctxRef.current;
    if (!script || scenes.length <= idx) return;
    setIsRegeneratingPart(true);
    try {
      const prompt = buildRegenerateScriptPartPrompt({
        script,
        label,
        idx,
        productDetails,
        selectedSceneStyle,
        SCENE_STYLES,
        selectedScriptTone,
        SCRIPT_TONES,
        scriptModel,
        language,
      });

      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: [{ text: prompt }],
          model: 'gemini-4-hydrogen',
          userId: currentUserId,
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                newDialogue: { type: "STRING" },
                newVisualCue: { type: "STRING" }
              },
              required: ["newDialogue", "newVisualCue"]
            }
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Regeneration failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const result = safeJsonParse(data.text);
      if (result.newDialogue) {
        setScenes(prev => {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            text: result.newDialogue,
            prompt: result.newVisualCue || updated[idx].prompt,
            visualCue: result.newVisualCue || updated[idx].visualCue
          };

          if (idx === activeSceneIndex) {
            setVideoPrompt(result.newVisualCue || updated[idx].prompt);
          }

          // Rebuild full script text to keep it in sync
          const newScript = updated.map(s => `[${s.timestamp}] ${s.label || 'SCENE'}\n${s.text}`).join('\n\n');
          setScript(newScript);
          return updated;
        });
      }
    } catch (e) {
      handleApiError(e, "Script regeneration");
    }
    setIsRegeneratingPart(false);
  };

  const analyzeScenePrompt = async (idx: number) => {
    const {
      currentUserId, productDetails, setVideoPrompt, scenes, setScenes, showToast, selectedVideoStyle, selectedSceneStyle, generatedImg, setIsRegeneratingPart, fetchImageAsBlob,
    } = ctxRef.current;
    if (scenes.length <= idx) return;
    setIsRegeneratingPart(true);
    try {
      const scene = scenes[idx];

      // Determine if we have a reference image (generated image or scene-level image)
      const activeRefImg = scenes[idx]?.image || generatedImg;

      if (activeRefImg) {
        // ── MULTIMODAL PATH: analyze the reference image to generate a face-consistent prompt ──
        let base64Data = '';
        let mimeType = 'image/png';

        try {
          if (activeRefImg.startsWith('data:')) {
            base64Data = activeRefImg.split(',')[1];
            mimeType = activeRefImg.split(';')[0].split(':')[1];
          } else {
            const blob = await fetchImageAsBlob(activeRefImg);
            mimeType = blob.type || 'image/jpeg';
            base64Data = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
              reader.readAsDataURL(blob);
            });
          }
        } catch (imgErr) {
          console.warn('[analyzeScenePrompt] Could not load reference image, falling back to text-only:', imgErr);
        }

        if (base64Data) {
          const aiPrompt = buildImageAnalysisPrompt({
            text: scene.text || '',
            productDetails,
            selectedVideoStyle,
            VIDEO_STYLES,
            selectedSceneStyle,
            SCENE_STYLES,
          });

          const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              parts: [
                { inlineData: { mimeType, data: base64Data } },
                { text: aiPrompt }
              ],
              model: 'gemini-4-hydrogen',
              userId: currentUserId
            })
          });

          if (!response.ok) throw new Error(`Prompt gen failed: ${response.status}`);
          const data = await response.json();
          const newPrompt = (data.text || '').trim();
          if (newPrompt) {
            setVideoPrompt(newPrompt);
            setScenes(prev => prev.map((s, i) => i === idx ? { ...s, prompt: newPrompt } : s));
            showToast('🎯 Face-locked prompt generated from reference image!', 'success');
          }
          setIsRegeneratingPart(false);
          return;
        }
      }

      // ── TEXT-ONLY FALLBACK ──
      const prompt = buildAnalyzeScenePrompt({
        text: scene.text || '',
        productDetails,
        selectedVideoStyle,
        VIDEO_STYLES,
        selectedSceneStyle,
        SCENE_STYLES,
        hasRefImage: false,
      });

      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: [{ text: prompt }],
          model: 'gemini-4-hydrogen',
          userId: currentUserId
        })
      });

      if (!response.ok) {
        throw new Error(`Analysis failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const newPrompt = data.text || '';
      setVideoPrompt(newPrompt);
      setScenes(prev => prev.map((s, i) => i === idx ? { ...s, prompt: newPrompt } : s));
    } catch (e) {
      console.error('Analysis failed', e);
      showToast('Failed to generate prompt. Please try again.', 'error');
    }
    setIsRegeneratingPart(false);
  };

  const resolveRefTags = (sceneRefImgUrl?: string | null, sceneOverride?: SplitScene, includeMultiRefs = true) => {
    const {
      characterImg, productImg, locationImg, attachedRefImage, attachedRefImages, splitScenes, activeSplitTab, videoGenMode,
    } = ctxRef.current;
    const mappings: Record<string, string> = {};
    const isTenRef = videoGenMode === 'magi-2' || videoGenMode === 'muse-video-2';
    const maxTotal = isTenRef ? 10 : 4;

    // Standardized Tag Contracts:
    // Image 1 (<IMAGE_REF_0>): Person / Character identity reference
    // Image 2 (<IMAGE_REF_1>): Product packaging & details reference
    // Image 3 (<IMAGE_REF_2>): Stage / Location / Room background reference
    // Image 4..10 (<IMAGE_REF_3>..<IMAGE_REF_9>): Extra product/angle/scene references in the same UGC context
    if (includeMultiRefs && characterImg?.url) mappings.character = '<IMAGE_REF_0>';
    if (includeMultiRefs && productImg?.url) mappings.product = '<IMAGE_REF_1>';
    if (includeMultiRefs && locationImg?.url) mappings.location = '<IMAGE_REF_2>';

    const baseCount = [
      includeMultiRefs && characterImg?.url,
      includeMultiRefs && productImg?.url,
      includeMultiRefs && locationImg?.url,
    ].filter(Boolean).length;
    const maxExtra = Math.max(0, maxTotal - baseCount);

    if (includeMultiRefs && maxExtra > 0) {
      let rawExtraRefs: string[] = [];
      if (sceneOverride || splitScenes.length > 0) {
        const sc = sceneOverride || splitScenes[activeSplitTab];
        const customSceneRefs = sc?.refImages || (sc?.refImage ? [sc.refImage] : []);
        rawExtraRefs = Array.from(new Set([...customSceneRefs, ...(attachedRefImages || [])].filter(Boolean)));
      } else {
        rawExtraRefs = Array.from(
          new Set([...(attachedRefImage ? [attachedRefImage] : []), ...(attachedRefImages || [])].filter(Boolean))
        );
      }
      rawExtraRefs.slice(0, maxExtra).forEach((_, idx) => {
        mappings[`custom_${idx}`] = `<IMAGE_REF_${3 + idx}>`;
      });
    }

    return mappings;
  };

  const getMultimodalParts = async (sceneRefImgUrl?: string | null, sceneOverride?: SplitScene, includeMultiRefs = true) => {
    const {
      characterImg, productImg, locationImg, generatedImg, attachedRefImage, attachedRefImages, splitScenes, activeSplitTab, fetchImageAsBlob, resolveRefTags, videoGenMode,
    } = ctxRef.current;
    const imagesToConvert: { tag: string; url: string }[] = [];
    const refMappings = resolveRefTags(sceneRefImgUrl, sceneOverride, includeMultiRefs);
    const isTenRef = videoGenMode === 'magi-2' || videoGenMode === 'muse-video-2';
    const maxTotal = isTenRef ? 10 : 4;
    const baseCount = [
      includeMultiRefs && characterImg?.url,
      includeMultiRefs && productImg?.url,
      includeMultiRefs && locationImg?.url,
    ].filter(Boolean).length;
    const maxExtra = Math.max(0, maxTotal - baseCount);

    // 1. Start Frame / First Frame Reference (<FIRST_FRAME>)
    const effectiveStartFrame = sceneRefImgUrl || (!includeMultiRefs ? (attachedRefImage || characterImg?.url) : null) || generatedImg || null;
    if (effectiveStartFrame) {
      imagesToConvert.push({ tag: '<FIRST_FRAME>', url: effectiveStartFrame });
    }

    // 2. Person / Character Image (<IMAGE_REF_0>)
    if (includeMultiRefs && characterImg?.url && refMappings.character) {
      imagesToConvert.push({ tag: refMappings.character, url: characterImg.url });
    }

    // 3. Product Image (<IMAGE_REF_1>)
    if (includeMultiRefs && productImg?.url && refMappings.product) {
      imagesToConvert.push({ tag: refMappings.product, url: productImg.url });
    }

    // 4. Stage / Location Image (<IMAGE_REF_2>)
    if (includeMultiRefs && locationImg?.url && refMappings.location) {
      imagesToConvert.push({ tag: refMappings.location, url: locationImg.url });
    }

    // 5. Custom Scene / Global Extra Angle References (<IMAGE_REF_3>..<IMAGE_REF_9>)
    if (includeMultiRefs && maxExtra > 0) {
      let rawExtraRefs: string[] = [];
      if (sceneOverride || splitScenes.length > 0) {
        const sc = sceneOverride || splitScenes[activeSplitTab];
        const customSceneRefs = sc?.refImages || (sc?.refImage ? [sc.refImage] : []);
        rawExtraRefs = Array.from(new Set([...customSceneRefs, ...(attachedRefImages || [])].filter(Boolean)));
      } else {
        rawExtraRefs = Array.from(
          new Set([...(attachedRefImage ? [attachedRefImage] : []), ...(attachedRefImages || [])].filter(Boolean))
        );
      }
      rawExtraRefs.slice(0, maxExtra).forEach((extraUrl, idx) => {
        const tag = refMappings[`custom_${idx}`];
        if (extraUrl && tag) {
          imagesToConvert.push({ tag, url: extraUrl });
        }
      });
    }

    const parts: any[] = [];
    const instructions: string[] = [];

    // Deduplicate images to convert by URL
    const seenUrls = new Set<string>();
    const uniqueImages = imagesToConvert.filter(img => {
      if (seenUrls.has(img.url)) return false;
      seenUrls.add(img.url);
      return true;
    });

    for (const img of uniqueImages) {
      try {
        let base64Data = '';
        let mimeType = 'image/png';

        if (img.url.startsWith('data:')) {
          base64Data = img.url.split(',')[1];
          mimeType = img.url.split(';')[0].split(':')[1];
        } else {
          const blob = await fetchImageAsBlob(img.url);
          mimeType = blob.type || 'image/jpeg';
          base64Data = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
            reader.readAsDataURL(blob);
          });
        }

        if (base64Data) {
          parts.push({
            inlineData: {
              mimeType,
              data: base64Data
            }
          });
          instructions.push(`- Image ${parts.length} corresponds to tag ${img.tag}.`);
        }
      } catch (err) {
        console.warn(`[getMultimodalParts] Failed to convert image ${img.tag} (${img.url}):`, err);
      }
    }

    return { parts, instructions, refMappings };
  };

  const getProductCategory = (details: string): 'food_beverage' | 'lifestyle' | 'general_product' => {
    const text = (details || '').toLowerCase();
    const foodKeywords = ['food', 'beverage', 'drink', 'coffee', 'tea', 'juice', 'snack', 'delicious', 'taste', 'recipe', 'cook', 'eat', 'bottle', 'can', 'organic'];
    const lifestyleKeywords = ['skin', 'face', 'cosmetics', 'beauty', 'makeup', 'fashion', 'cloth', 'apparel', 'hair', 'wear', 'living', 'home', 'decor', 'furniture', 'sleep', 'routine', 'wellness'];
    
    if (foodKeywords.some(kw => text.includes(kw))) return 'food_beverage';
    if (lifestyleKeywords.some(kw => text.includes(kw))) return 'lifestyle';
    return 'general_product';
  };

  const buildMultiReferencePrompt = (params: {
    dialog: string;
    productDetails: string;
    selectedVideoStyle: string;
    VIDEO_STYLES: any;
    selectedSceneStyle?: string;
    SCENE_STYLES?: any;
    instructions: string[];
    isOmni: boolean;
    sceneIdx: number;
    totalScenes: number;
    refMappings: Record<string, string>;
    cameraDirection?: string;
    demoPresetId?: string;
  }) => {
    const {
      selectedSceneStyle, videoOutputMode, selectedCameraPreset, selectedMultiShotPreset, getProductCategory,
    } = ctxRef.current;
    const styleInfo = params.VIDEO_STYLES[params.selectedVideoStyle] || params.VIDEO_STYLES.calm;
    const sceneStyle = params.SCENE_STYLES && params.selectedSceneStyle ? params.SCENE_STYLES[params.selectedSceneStyle] : null;

    const mappings = params.refMappings;
    const creatorTag = mappings.character || '<CREATOR_REF>';
    const productTag = mappings.product || '<PRODUCT_REF>';
    const locationTag = mappings.location || '<LOCATION_REF>';
    const extraCustomTags = Object.keys(mappings)
      .filter((k) => k.startsWith('custom_'))
      .map((k) => mappings[k])
      .filter(Boolean);

    const activeDemoId = params.demoPresetId || selectedMultiShotPreset || 'auto';
    const matchedPreset = activeDemoId !== 'auto'
      ? MULTI_SHOT_PRESETS.find((p) => p.id === activeDemoId)
      : null;
    const hasSpokenDialog = Boolean(params.dialog && params.dialog.trim());
    const isCalmSfxMode =
      !hasSpokenDialog ||
      activeDemoId === 'asmr_skincare' ||
      activeDemoId === 'asmr_calm_sfx' ||
      params.selectedSceneStyle === 'asmr_skincare' ||
      params.selectedSceneStyle === 'asmr_calm';

    const category = getProductCategory(params.productDetails);
    let categoryGuidelines = '';
    if (matchedPreset) {
      categoryGuidelines = `SELECTED UGC TEMPLATE (${matchedPreset.label}):
${matchedPreset.buildPrompt({
  dialog: params.dialog || '',
  sceneIdx: params.sceneIdx,
  totalScenes: params.totalScenes,
  sceneDurationSec: 15,
  productDetails: params.productDetails || '',
  instructions: params.instructions,
  refMappings: params.refMappings,
  selectedSceneStyle: params.selectedSceneStyle || selectedSceneStyle,
  cameraPresetId: selectedCameraPreset,
  SCENE_STYLES: params.SCENE_STYLES || SCENE_STYLES,
})}`;
    } else if (category === 'food_beverage') {
      categoryGuidelines = `UGC DIRECTOR CATEGORY GUIDELINES (Food & Beverage):
- Highlight sensory freshness, pouring liquid or dry crisp texture, real packaging details, and mouth-watering close-ups.
- Creator performance: ${hasSpokenDialog ? 'Relatable, happy, holding or tasting naturally between spoken beats.' : 'Calm POV/hands-on sensory preparation with crisp pouring/opening foley only and zero music.'}`;
    } else if (category === 'lifestyle') {
      categoryGuidelines = `UGC DIRECTOR CATEGORY GUIDELINES (Lifestyle / Beauty / Fashion):
- Focus on seamless tactile product integration in a calm daily ritual (dispensing onto skin, feeling fabric weave, placing on sunlit vanity).
- Creator performance: ${hasSpokenDialog ? 'Friendly, intimate, speaking naturally to camera.' : 'Completely calm ASMR hands-on ritual with pure subtle handling sound effects and zero music.'}`;
    } else {
      categoryGuidelines = `UGC DIRECTOR CATEGORY GUIDELINES (General Product, POV & Tech):
- Focus on practical hands-on demonstration, accurate packaging/closure mechanics, and tactile material close-ups.
- Creator performance: ${hasSpokenDialog ? 'Informative, natural, highlighting real visible features.' : 'Completely calm first-person/hands-on showcase with realistic handling foley only and zero music.'}`;
    }

    const dialogueDirective = hasSpokenDialog
      ? `DIALOGUE (speak verbatim once):
"${params.dialog}"`
      : `AUDIO & SILENCE LOCK (NO DIALOGUE SUPPLIED — CALM SFX-ONLY MODE):
Do NOT include any spoken words, whispers, or voiceover. Direct a completely calm visual sequence scored ONLY by subtle, crisp, realistic diegetic product/hand sound effects over peaceful room tone. Strictly NO MUSIC, score, melody, or beat.`;

    return `${UGC_VIDEO_PROMPT_SYSTEM}

You are the UGC video director writing one scene prompt. Think deeply about physical product mechanics, sensory texture, believable camera framing, and ${isCalmSfxMode ? 'completely calm ASMR/SFX-only atmosphere with zero music' : 'natural creator demonstration'}.
You are writing the video prompt for Scene ${params.sceneIdx + 1} of ${params.totalScenes} in a UGC ad.
CAMERA TREATMENT: ${params.cameraDirection || getCameraPreset(selectedCameraPreset, videoOutputMode === 'multi-ref').instruction}

${dialogueDirective}

PRODUCT DETAILS & PHYSICAL SCAN:
"${params.productDetails || 'consumer product'}"

PERFORMANCE STYLE:
"${isCalmSfxMode && !hasSpokenDialog ? 'Calm & Tactile Sensory ASMR — slow, unhurried, peaceful hands-on movements, zero music' : `${styleInfo.name} — ${styleInfo.modifier || 'natural, authentic'}`}"

VISUAL STYLE PRESET:
"${sceneStyle ? sceneStyle.name : 'Natural UGC'} — ${sceneStyle ? sceneStyle.promptModifier : 'authentic smartphone framing'}"

The attached images correspond to these tags:
${params.instructions.join('\n')}

${categoryGuidelines}

CRITICAL MULTI-REFERENCE INSTRUCTIONS:
- ${mappings.character ? `Keep the character's face, hair, and clothing consistent with ${creatorTag}.` : 'If hands appear, keep natural 5-finger human hands consistent throughout.'}
- If ${mappings.product} is provided, lock exact product shape, closure, colors, and labels from ${productTag}. Never invent unseen boxes or seals.
- If ${mappings.location} is provided, match the setting in ${locationTag}.
${extraCustomTags.length > 0 ? `- Extra UGC Angle/Detail References (${extraCustomTags.join(', ')}): Analyze these additional photos in the EXACT SAME UGC context (e.g., back/side packaging, open lid/applicator, texture swatch, close-up detail, or lifestyle styling) and naturally incorporate their authentic details into the visual action.` : ''}
- If <FIRST_FRAME> is provided:
  * For Scene 1: Begin from the visual state of <FIRST_FRAME>.
  * For subsequent scenes: Continue smoothly from the previous scene's state.

PROMPT FORMAT:
Generate one detailed, production-ready paragraph (or timecoded paragraphs if camera treatment calls for beats).
- Avoid using bullet points or headers like 'Shot:', 'Camera:', or 'Dialogue:'.
- ${hasSpokenDialog ? 'Match lip sync when the creator is visibly speaking; carry voiceover smoothly during close product inserts.' : 'Include ZERO speech; describe subtle synchronized handling sound effects only and explicitly forbid music.'}
- Ensure natural real-world physics, gravity, and material weight.

Return ONLY the final prompt text. No preamble, no explanation, no markdown quotes around the paragraph.`;
  };

  // Generates an AI visual prompt specifically for a split-scene tab
  const generateSplitScenePrompt = async (tabIdx: number) => {
    const {
      currentUserId, activeTab, characterImg, productDetails, scriptModel, setVideoPrompt, scenes, showToast, thGeneratedImg, selectedVideoStyle, selectedSceneStyle, splitScenes, setSplitScenes, setIsGeneratingSplitPrompt, activeSplitTab, videoOutputMode, selectedCameraPreset, thSpokespersonGender, thSpokespersonRegion, thSpokespersonAge, thSpokespersonOutfit, thSpokespersonPose, ensureProductKnowledge, getMultimodalParts, buildMultiReferencePrompt,
    } = ctxRef.current;
    const sc = splitScenes[tabIdx];
    if (!sc) return;
    setIsGeneratingSplitPrompt(true);
    try {
      const isTalkingHead = activeTab === 'ai-avatar' || activeTab === 'talking-head';
      if (isTalkingHead) {
        const tpl = TALKING_HEAD_TEMPLATES.find(t => t.id === selectedSceneStyle) || TALKING_HEAD_TEMPLATES[0];
        const charRefTag = (characterImg?.url || thGeneratedImg) ? '<IMAGE_REF_0>' : '';
        const presenterDesc = [
          thSpokespersonAge,
          thSpokespersonRegion,
          thSpokespersonGender,
          thSpokespersonOutfit ? `wearing ${thSpokespersonOutfit}` : '',
          thSpokespersonPose ? `in ${thSpokespersonPose} pose` : ''
        ].filter(Boolean).join(' ');

        const sceneMotion = analyzeTalkingHeadMotion(sc.dialog || '', selectedSceneStyle);

        const newPrompt = [
          tpl.prompt,
          presenterDesc ? `Presenter: ${presenterDesc}.` : '',
          charRefTag ? `Maintain character facial features from ${charRefTag}.` : '',
          `Camera Movement: ${sceneMotion.cameraMotion}. Character Action: ${sceneMotion.characterAnimation}. Cut Style: ${sceneMotion.cameraCutStyle}.`,
          `Spoken Dialogue for Scene ${tabIdx + 1} of ${splitScenes.length}: "${sc.dialog || ''}"`
        ].filter(Boolean).join(' ');

        setSplitScenes(prev => prev.map((s, i) => i === tabIdx ? { ...s, prompt: newPrompt, promptMode: videoOutputMode === 'multi-ref' } : s));
        if (activeSplitTab === tabIdx) {
          setVideoPrompt(newPrompt);
        }
        showToast('🎯 Talking Head scene prompt generated!', 'success');
        setIsGeneratingSplitPrompt(false);
        return;
      }

      const productKnowledge = await ensureProductKnowledge();
      const cameraPreset = getCameraPreset(selectedCameraPreset, videoOutputMode === 'multi-ref');
      const useAllRefs =
        videoOutputMode === 'multi-ref' ||
        ctxRef.current.videoGenMode === 'magi-2' ||
        ctxRef.current.videoGenMode === 'muse-video-2' ||
        (ctxRef.current.attachedRefImages || []).length > 0;
      const { parts, instructions, refMappings } = await getMultimodalParts(
        videoOutputMode === 'multi-ref' ? null : sc.refImage,
        sc,
        useAllRefs
      );

      const aiPrompt = buildMultiReferencePrompt({
        dialog: sc.dialog,
        productDetails: productKnowledge.details,
        selectedVideoStyle,
        VIDEO_STYLES,
        selectedSceneStyle,
        SCENE_STYLES,
        instructions,
        isOmni: scriptModel === 'omni',
        sceneIdx: tabIdx,
        totalScenes: splitScenes.length,
        refMappings,
        cameraDirection: `${cameraPreset.label}: ${cameraPreset.instruction}`
      });

      parts.push({ text: aiPrompt });

      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts,
          model: 'gemini-4-hydrogen',
          userId: currentUserId
        })
      });
      if (!response.ok) throw new Error(`Prompt gen failed: ${response.status}`);
      const data = await response.json();
      const newPrompt = (data.text || '').trim();
      if (newPrompt) {
        setSplitScenes(prev => prev.map((s, i) => i === tabIdx ? { ...s, prompt: newPrompt, promptMode: videoOutputMode === 'multi-ref' } : s));
        showToast('🎯 Scene prompt generated!', 'success');
      }
    } catch (e) {
      console.error('[generateSplitScenePrompt]', e);
      showToast('Failed to generate video prompt.', 'error');
    }
    setIsGeneratingSplitPrompt(false);
  };

  // Generates AI prompts for ALL split scenes using the selected Multi-Shot preset
  const generateAllSplitPrompts = async (
    sceneOverride?: SplitScene[],
    multiRefArg?: boolean,
    presetIdArg?: string,
    cameraPresetIdArg?: string
  ) => {
    const {
      currentUserId, characterImg, productImg, locationImg, productDetails, scriptDuration, setVideoPrompt, showToast, voice, selectedSceneStyle, splitScenes, setSplitScenes, setIsGeneratingSplitPrompt, setActiveSplitTab, videoOutputMode, setVideoOutputMode, selectedMultiShotPreset, selectedCameraPreset, ensureProductKnowledge, getMultimodalParts, generateVideoWithMotionRef,
    } = ctxRef.current;
    const multiRef = multiRefArg ?? (ctxRef.current.videoOutputMode === 'multi-ref');
    const presetId = presetIdArg ?? ctxRef.current.selectedMultiShotPreset;
    const cameraPresetId = cameraPresetIdArg ?? ctxRef.current.selectedCameraPreset;
    // Snapshot the scenes at call-time to avoid stale closure
    const scenes = sceneOverride || splitScenes;
    if (scenes.length === 0) return;
    const promptScenes = multiRef ? scenes : scenes.slice(0, 1);
    setIsGeneratingSplitPrompt(true);
    setVideoOutputMode(multiRef ? 'multi-ref' : 'normal');

    const parsedTotalSec = parseUgcDurationSec(scriptDuration, 15);
    const defaultClipDurations = getUgcClipDurations(parsedTotalSec);
    const clipDurations = multiRef
      ? promptScenes.map((scene, idx) => scene.duration || defaultClipDurations[idx] || 15)
      : [promptScenes[0]?.duration || defaultClipDurations[0] || 15];
    const totalDurationSec = clipDurations.reduce((sum, sec) => sum + sec, 0);
    let scriptClipCursor = 0;
    const fullScriptByClip = promptScenes.map((scene, index) => {
      const dur = clipDurations[index] || 15;
      const start = scriptClipCursor;
      const end = start + dur;
      scriptClipCursor = end;
      return `CLIP ${index + 1} [${start}-${end}s] DIALOGUE (locked, verbatim): "${scene.dialog}"`;
    }).join('\n');

    // Collect generated prompts so we can update all at once
    const generatedPrompts: string[] = new Array(scenes.length).fill('');

    try {
      const productKnowledge = await ensureProductKnowledge();
      const promptProductAnalysis = productKnowledge.analysis;
      const promptProductDetails = productKnowledge.details;
      const cameraPreset = getCameraPreset(cameraPresetId, multiRef);

      for (let idx = 0; idx < promptScenes.length; idx++) {
        const sc = promptScenes[idx];
        if (!sc) continue;

        // Switch active tab so user sees progress
        setActiveSplitTab(idx);

        // In Multi-Ref, per-scene uploads are additional visual refs (<IMAGE_REF_3>),
        // not a replacement first frame or creator identity. Continuity frames are
        // supplied by the prior rendered clip during generation.
        const includeSceneMultiRefs =
          multiRef ||
          ctxRef.current.videoGenMode === 'magi-2' ||
          ctxRef.current.videoGenMode === 'muse-video-2' ||
          (ctxRef.current.attachedRefImages || []).length > 0;
        const { parts, instructions, refMappings } = await getMultimodalParts(multiRef ? null : sc.refImage, sc, includeSceneMultiRefs);

        // Detect category dynamically
        const category = detectUgcCategory(
          promptProductAnalysis?.productName,
          promptProductAnalysis?.description,
          promptProductDetails || ''
        );

        // Determine literal reference tags mapped by getMultimodalParts
        const characterRefTag = refMappings.character || '';
        const productRefTag = refMappings.product || '';
        const locationRefTag = refMappings.location || '';

        // Use the selected director preset as the actual prompt brief. This keeps
        // category, unboxing, routine, fashion, and interview styles distinct.
        const hasSceneDialog = Boolean(sc.dialog && sc.dialog.trim());
        const recommendedCat = promptProductAnalysis?.recommendedCategory || '';
        const detectedPresetId = !hasSceneDialog
          ? (category === 'skincare' || category === 'asmr_skincare' || recommendedCat === 'asmr_skincare'
              ? 'asmr_skincare'
              : category === 'unboxing' || recommendedCat === 'unboxing_hook'
                ? 'unboxing_hook'
                : category === 'pov_product' || recommendedCat === 'pov_product'
                  ? 'pov_product'
                  : 'asmr_calm_sfx')
          : category === 'asmr_skincare'
            ? 'asmr_skincare'
            : category === 'asmr_calm_sfx'
              ? 'asmr_calm_sfx'
              : category === 'pov_product'
                ? 'pov_product'
                : category === 'unboxing'
                  ? 'unboxing_hook'
                  : category === 'food_beverage'
                    ? 'food_beverage_review'
                    : category === 'skincare'
                      ? 'skincare_routine'
                      : category === 'fashion'
                        ? 'fashion_styling'
                        : category === 'clinic_service'
                          ? 'street_interview'
                          : category === 'fitness_supplements'
                            ? 'high_energy_hook'
                            : locationImg
                              ? 'location_showcase'
                              : 'lifestyle_product';
        const activePresetId = presetId === 'auto' ? detectedPresetId : presetId;
        const activePreset = MULTI_SHOT_PRESETS.find(preset => preset.id === activePresetId)
          || MULTI_SHOT_PRESETS.find(preset => preset.id === 'lifestyle_product')!;
        const productScan = promptProductAnalysis
          ? `\n\nPRODUCT SCAN NOTES (ground staging and claims in these findings): ${JSON.stringify(promptProductAnalysis)}`
          : '';
        const sceneDurationSec = clipDurations[idx] || 15;
        const continuityPlan = `\n\nFULL-AD CONTINUITY: This is clip ${idx + 1} of ${promptScenes.length} (${sceneDurationSec}s) in a ${totalDurationSec}-second ad. Preserve one continuous story and creator performance across clips; the camera may change framing or angle according to the selected camera treatment. Keep the creator identity, hair, outfit, product packaging, room/location, lighting direction, screen direction, and hand-held phone feel consistent. Speak this clip's dialogue exactly and completely. ${idx > 0 ? 'Begin from the prior clip’s final pose and product position; continue the same physical action without resetting or repeating the hook.' : 'Establish the creator, product, and setting so later clips can continue naturally.'} End in a clear pose/action that can carry into the next clip. Do not invent claims, captions, or extra dialogue.`;
        const metaPrompt = multiRef
          ? `${UGC_VIDEO_PROMPT_SYSTEM}

${MULTI_REF_PROMPT_SYSTEM}

FULL AD SETTINGS: Total ad duration ${totalDurationSec} seconds, rendered as ${promptScenes.length} consecutive clip(s) (${clipDurations.map(d => `${d}s`).join(' + ')}). This is clip ${idx + 1} of ${promptScenes.length} (${sceneDurationSec} seconds).
SELECTED UGC FORMAT (what the creator does): ${activePreset.label}. Follow its product-specific staging and action direction while obeying all reference, dialogue, and continuity locks.
SELECTED CAMERA TREATMENT (how it is filmed): ${cameraPreset.label}. ${cameraPreset.instruction}
VOICE DELIVERY: ${MULTI_REF_VOICE_DELIVERY[activePresetId] || MULTI_REF_VOICE_DELIVERY.lifestyle_product}
FULL SCRIPT ACROSS THE AD (use this to plan one coherent story; speak only the current clip's dialogue in this clip):
${fullScriptByClip}

${activePreset.buildPrompt({
              dialog: sc.dialog,
              sceneIdx: idx,
              totalScenes: promptScenes.length,
              sceneDurationSec,
              productDetails: promptProductDetails || '',
              instructions,
              refMappings,
              selectedSceneStyle,
              cameraPresetId: cameraPreset.id,
              SCENE_STYLES,
            })}${productScan}${continuityPlan}`
          : `${UGC_VIDEO_PROMPT_SYSTEM}

MODE: Natural single 15-second UGC clip. This is one deliverable, but the camera may move naturally and make a simple motivated cut when it helps show the product. Do not force a locked frame or a montage.
UGC FORMAT (what the creator does): ${activePreset.label}. Apply category-appropriate product handling and a natural demonstration.
CAMERA TREATMENT (how it is filmed): ${cameraPreset.label}. ${cameraPreset.instruction}
Start from <FIRST_FRAME> when present. ${characterRefTag ? `Preserve the exact creator identity from ${characterRefTag}.` : 'Keep one believable creator consistent throughout.'} ${productRefTag ? `Accurately show the exact product from ${productRefTag}.` : 'Show the product faithfully as described in the scanned product information.'} Use ${locationRefTag || 'a natural, believable everyday setting'} for the location.
SCANNED PRODUCT KNOWLEDGE: ${promptProductDetails || 'No product scan or product notes were supplied; do not invent product details.'}${productScan}
PRODUCT / CREATOR FORMAT DIRECTION:
${activePreset.buildPrompt({
              dialog: sc.dialog,
              sceneIdx: idx,
              totalScenes: 1,
              sceneDurationSec,
              productDetails: promptProductDetails || '',
              instructions,
              refMappings,
              selectedSceneStyle,
              cameraPresetId: cameraPreset.id,
              SCENE_STYLES,
            })}
DIALOGUE TO SAY EXACTLY: "${sc.dialog}". Keep one consistent voice and delivery; the voice continues under product inserts without restarting. Match lip sync while the creator is visible. Direct natural expression, eye contact, breathing, blink timing, relaxed shoulders, and plausible product handling. Keep creator, wardrobe, packaging, setting, and action faithful to references. No invented product claims, captions, logos, or extra dialogue. References: ${instructions.join(' ')}. Return the final production-ready video prompt.`;

        parts.push({ text: metaPrompt });

        const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ parts, model: 'gemini-4-hydrogen', userId: currentUserId })
        });
        if (!response.ok) throw new Error(`Prompt gen failed for scene ${idx + 1}: ${response.status}`);
        const data = await response.json();
        const newPrompt = (data.text || '').trim();

        if (newPrompt) {
          // Validate if reference tags were preserved
          const validation = validateScenePrompt(
            newPrompt,
            multiRef && !!characterImg,
            characterRefTag,
            multiRef && !!productImg,
            productRefTag
          );
          if (!validation.valid) {
            showToast(`⚠️ Scene ${idx + 1} prompt missing: ${validation.missing.join(', ')} — please review.`, 'error');
          }

          generatedPrompts[idx] = newPrompt;
          // Update the scene's stored prompt immediately
          setSplitScenes(prev => prev.map((s, i) => i === idx ? { ...s, prompt: newPrompt, promptMode: multiRef, promptPresetId: multiRef ? presetId : undefined } : s));
          // Update the video prompt text area live so user sees it appearing
          setVideoPrompt(newPrompt);
        }
      }

      // After all scenes done: switch back to tab 0 and show its prompt
      setActiveSplitTab(0);
      if (generatedPrompts[0]) setVideoPrompt(generatedPrompts[0]);

      showToast(multiRef ? `Multi-reference director prompts ready for all ${promptScenes.length} clips.` : 'Single-clip UGC director prompt ready.', 'success');
    } catch (e) {
      console.error('[generateAllSplitPrompts]', e);
      showToast('Failed to generate prompts for all scenes.', 'error');
    }
    setIsGeneratingSplitPrompt(false);
  };

  // ── generateVideoWithMotionRef: Omni Flash motion-match edit flow ──────────

  return {
    generateScript, regenerateScriptPart, analyzeScenePrompt,
    resolveRefTags, getMultimodalParts, getProductCategory,
    buildMultiReferencePrompt, generateSplitScenePrompt, generateAllSplitPrompts,
  };
}
