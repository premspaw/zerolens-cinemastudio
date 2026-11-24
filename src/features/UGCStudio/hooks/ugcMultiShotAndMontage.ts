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
import { getApiUrl, getWsUrl, resolveUrl } from '../../../config/apiConfig';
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


export function createUGCMultiShotAndMontageActions(ctxRef: React.MutableRefObject<UGCInternalCtx>) {
  // ─── GENERATE ALL SHOTS (multi-cut loop) ───────────────────────────────
  const generateAllSceneVideos = async () => {
    const {
      canAfford, currentUserId, isGlobalAdmin, isAdmin, activeTab, getApiKey, characterImg, productImg, locationImg, productAnalysis, productDetails, productAnalysisPromiseRef, locationDetails, locationAnalysisPromiseRef, script, scriptDuration, scenes, timeline, setTimeline, currentTime, showToast, voice, thGeneratedImg, thDuration, thAspectRatio, voiceSampleFile, voiceStyle, imageStyle, aspectRatio, includeAudio, videoResolution, selectedVideoStyle, generatedImg, setGeneratedVideo, gallery, addToGallery, updateGalleryItem, setMobileTab, isMobile, attachedRefImage, splitScenes, setSplitScenes, setActiveSplitTab, videoOutputMode, videoGenMode, setIsGeneratingVideo, setVideoProgressMsg, setVideoError, setVideoTimedOut, fetchImageAsBlob, analyzeProduct, analyzeLocation, getCurrentCost, processTimeline,
    } = ctxRef.current;
    if (!script.trim() && splitScenes.length === 0) {
      showToast('Write or generate an ad script first, then click Generate.', 'error');
      return;
    }
    if (!currentUserId || currentUserId === 'anon' || currentUserId === 'local_user') {
      const showModal = useAppStore.getState().setShowClaimCreditsModal;
      if (showModal) showModal(true);
      return;
    }

    const runId = Date.now();
    const runPlaceholderId = `ugc-run-${runId}`;
    let clipGenerationStarted = false;
    setVideoError('');
    setVideoTimedOut(false);
    setIsGeneratingVideo(true);
    setVideoProgressMsg('Preparing your video…');
    addToGallery({ id: runPlaceholderId, type: 'video', url: '', loading: true, prompt: script });
    if (isMobile) setMobileTab('gallery');

    try {
    const requestedDuration = parseUgcDurationSec(scriptDuration, 15);
    const clipDurations = getUgcClipDurations(requestedDuration);
    const requestedSceneCount = clipDurations.length;
    let currentProductAnalysis = productAnalysis;
    let currentProductDetails = productDetails;
    let currentLocationDetails = locationDetails;
    if (locationImg && !currentLocationDetails) {
      setVideoProgressMsg('Analyzing the uploaded location…');
      currentLocationDetails = (await (locationAnalysisPromiseRef.current || analyzeLocation(locationImg.file))) || '';
    }
    if (productImg && !currentProductAnalysis) {
      setVideoProgressMsg('Analyzing the uploaded product…');
      currentProductAnalysis = await (productAnalysisPromiseRef.current || analyzeProduct({ url: productImg.url, file: productImg.file }));
      if (currentProductAnalysis?.description) {
        currentProductDetails = [
          currentProductAnalysis.productName ? `PRODUCT: ${currentProductAnalysis.productName}` : '',
          `DESCRIPTION: ${currentProductAnalysis.description}`,
          currentProductAnalysis.keyBenefits?.length ? `KEY BENEFITS: ${currentProductAnalysis.keyBenefits.join(' | ')}` : '',
          currentProductAnalysis.targetAudience ? `TARGET AUDIENCE: ${currentProductAnalysis.targetAudience}` : '',
          currentProductAnalysis.useCases?.length ? `USE CASES: ${currentProductAnalysis.useCases.join(', ')}` : '',
        ].filter(Boolean).join('\n');
      }
    }
    let scenesForGeneration = splitScenes.length === requestedSceneCount &&
      splitScenes.every((scene, idx) => (scene.duration || 15) === clipDurations[idx])
      ? splitScenes
      : [];
    if (scenesForGeneration.length === 0 && script.trim()) {
      const cleanScript = script
        .replace(/\[(\d+:\d+\s*[-–]\s*\d+:\d+)\]/g, '\n')
        .replace(/\b(HOOK|PAYOFF|CTA|INTRO|OUTRO|BODY|SCENE\s*\d*)\s*[:–-]?\s*/gi, '')
        .trim();
      const sentences = cleanScript.split(/(?<=[.!?])\s+/).map(part => part.trim()).filter(Boolean);
      const words = cleanScript.split(/\s+/).filter(Boolean);
      if (words.length) {
        let chunks: string[];
        if (sentences.length >= requestedSceneCount) {
          chunks = Array.from({ length: requestedSceneCount }, (_, index) => {
            const start = Math.floor(index * sentences.length / requestedSceneCount);
            const end = Math.floor((index + 1) * sentences.length / requestedSceneCount);
            return sentences.slice(start, end).join(' ');
          });
        } else {
          const perPart = Math.ceil(words.length / requestedSceneCount);
          chunks = Array.from({ length: requestedSceneCount }, (_, index) => words.slice(index * perPart, (index + 1) * perPart).join(' '));
        }
        let clipStartCursor = 0;
        scenesForGeneration = Array.from({ length: requestedSceneCount }, (_, index) => {
          const dialog = chunks[index];
          const dur = clipDurations[index] || 15;
          const start = clipStartCursor;
          clipStartCursor += dur;
          const stamp = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
          return {
            label: `Scene ${index + 1} [${stamp(start)} - ${stamp(start + dur)}]`,
            dialog,
            duration: dur,
            prompt: buildMultiCutPrompt({
              dialog,
              shotType: index === 0 ? 'HOOK' : index === requestedSceneCount - 1 ? 'CTA' : 'PAYOFF',
              shotIndex: index,
              totalShots: requestedSceneCount,
              imageStyle,
              productName: currentProductAnalysis?.productName,
              productDetails: currentProductDetails?.substring(0, 60),
              hasCharacterRef: !!characterImg,
              hasProductRef: !!productImg,
            }),
          };
        }).filter(scene => scene.dialog.trim());
        setSplitScenes(scenesForGeneration);
        setActiveSplitTab(0);
      }
    }
    if (scenesForGeneration.length === 0) {
      const message = 'No dialogue scenes were available to render. Check the script and try again.';
      setVideoError(message);
      updateGalleryItem(runPlaceholderId, { loading: false, error: message });
      showToast(message, 'error');
      return;
    }

    // Render all dialogue segments (10s-40s across 1-3 balanced clips) with
    // full multi-frame / multi-angle / emotion consistency and stitch into ONE single video via FFmpeg.
    const isMultiRef = videoOutputMode === 'multi-ref' || requestedSceneCount > 1;
    scenesForGeneration = scenesForGeneration.slice(0, requestedSceneCount);

    // Pick shot-type sequence based on script duration (strip non-digits then parse)
    const shotSequence = scenesForGeneration.map((_, index) =>
      index === 0 ? 'HOOK' : index === scenesForGeneration.length - 1 ? 'CTA' : 'PAYOFF'
    );

    const adSpendReason = videoGenMode === 'seedance-2.5'
      ? 'seedance_2_5'
      : videoGenMode === 'seedance-fast' ? 'seedance_fast' : 'veo_fast';
    const totalCost = scenesForGeneration.reduce(
      (sum, scene, idx) => sum + getCurrentCost(false, scene.duration || clipDurations[idx] || 15),
      0
    );
    if (!isAdmin && !isGlobalAdmin && !canAfford(adSpendReason as any, totalCost as any)) {
      const message = `Need ${totalCost} Shorts for ${scenesForGeneration.length} shots.`;
      setVideoError(message);
      updateGalleryItem(runPlaceholderId, { loading: false, error: message });
      showToast(message, 'error');
      return;
    }

    const generatedTimelineItems: TimelineItem[] = [];
    const remoteClipUrls: string[] = [];
    let previousClipEndFrame = '';
    let extractedClip1VoiceRef = '';
    const ugcStoryId = `ugc-ad-${runId}`;

    // Convert bracketed emotion tags into natural performance directions and strip them
    // from the spoken dialogue text so the video model never speaks tag names aloud.
    const convertEmotionTags = (rawText = '') => {
      const cues: string[] = [];
      if (/\[whisper(?:ing)?\]/i.test(rawText)) cues.push('speak the whispered beat in a quiet, soft, breathy whisper');
      if (/\[gasp(?:ing)?\]/i.test(rawText)) cues.push('include a brief natural audible intake of breath');
      if (/\[sigh\]/i.test(rawText)) cues.push('include a natural soft exhale sigh');
      if (/\[laugh(?:ter)?\]/i.test(rawText)) cues.push('include a brief genuine laugh while speaking');
      if (/\[pause\]/i.test(rawText)) cues.push('take a brief silent beat pause between thoughts');
      const cleanSpoken = String(rawText || '')
        .replace(/\[\s*(?:whisper(?:ing)?|gasp(?:ing)?|sigh|laugh(?:ter)?|pause)\s*\]/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return {
        cleanSpoken,
        performanceNote: cues.length
          ? `NATURAL VOCAL PERFORMANCE: ${cues.join('; ')}. Deliver these organically without adding filler words.`
          : '',
      };
    };

    const getAuthHeadersForUgc = async () => {
      const { data: { session } = {} } = await supabase.auth.getSession().catch(() => ({ data: {} }));
      const h: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.access_token) h.Authorization = `Bearer ${session.access_token}`;
      return h;
    };

    // Server-side ending-frame extraction (~2 frames before end, persisted to R2) — avoids browser CORS & black-frame grabs
    const extractEndingFrameServerSide = async (clipVideoUrl: string, clipIdx: number): Promise<string> => {
      try {
        const resp = await fetch(getApiUrl('/api/ugc/pipeline-c/extract-ending-frame'), {
          method: 'POST',
          headers: await getAuthHeadersForUgc(),
          body: JSON.stringify({ videoUrl: clipVideoUrl, storyId: ugcStoryId, clipIndex: clipIdx }),
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data?.frame) return data.frame;
      } catch (err) {
        console.warn('[UGC] Server ending-frame extraction failed:', err);
      }
      return '';
    };

    // Extract 4-5s of clean speech from Clip 1 to lock vocal timbre on Clip 2 when no user voice sample is supplied
    const extractClipVoiceRefServerSide = async (clipVideoUrl: string): Promise<string> => {
      try {
        const resp = await fetch(getApiUrl('/api/ugc/pipeline-c/extract-voice-reference'), {
          method: 'POST',
          headers: await getAuthHeadersForUgc(),
          body: JSON.stringify({ videoUrl: clipVideoUrl, durationSec: 5 }),
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data?.audio) return data.audio;
      } catch (err) {
        console.warn('[UGC] Clip 1 voice reference extraction skipped:', err);
      }
      return '';
    };
    let failedShots = 0;
    const shotErrors: string[] = [];
    for (let i = 0; i < scenesForGeneration.length; i++) {
      const sc = scenesForGeneration[i];
      const shotType = shotSequence[i] ?? 'PAYOFF';
      setVideoProgressMsg(`Shot ${i + 1}/${scenesForGeneration.length} — ${shotType}...`);

      const isTalkingHead = activeTab === 'talking-head';

      const { cleanSpoken: cleanClipDialog, performanceNote: emotionPerfNote } = convertEmotionTags(sc.dialog || '');

      // For talking-head mode use a natural talking-head prompt; otherwise use the UGC multi-cut prompt
      let prompt = '';
      if (isTalkingHead) {
        prompt = `A confident creator looks directly into the camera and delivers this message with natural, expressive lip sync: "${cleanClipDialog.substring(0, 400)}". They speak clearly with hook energy — engaging the viewer from the first frame. Realistic facial movements, natural blinks, slight head movement. Cinematic UGC style.${sc.refImage || thGeneratedImg ? ' Animate from the reference image — keep face, background and outfit consistent.' : ''}`;
      } else if (sc.prompt?.trim()) {
        prompt = sc.prompt.replace(/\[\s*(?:whisper(?:ing)?|gasp(?:ing)?|sigh|laugh(?:ter)?|pause)\s*\]/gi, ' ').replace(/\s+/g, ' ').trim();
      } else {
        const productName = currentProductAnalysis?.productName || 'the product';
        prompt = `Authentic UGC testimonial, one continuous 15-second phone-shot take. A real creator speaks directly to the camera in a relaxed, believable way while naturally holding or demonstrating ${productName}. Say only this line, word for word: "${cleanClipDialog}". Keep the creator's face visible and lip-synced for the whole line; natural blinks and small hand gestures, slight handheld phone movement, soft natural light, lived-in surroundings, no cuts, no montage, no on-screen text, no invented claims.${currentProductDetails ? ` Product context: ${currentProductDetails.substring(0, 300)}.` : ''}${currentLocationDetails ? ` Setting: ${currentLocationDetails}` : ' Use a believable everyday home or lifestyle setting.'}`;
      }

      const clipGalleryId = i === 0 ? runPlaceholderId : `ugc-clip-${runId}-${i}`;
      if (i > 0) {
        addToGallery({ id: clipGalleryId, type: 'video', url: '', loading: true, prompt });
      }

      try {
        const imageReferences: Array<{ slot: number; tag: string; url: string }> = [];
        const assetsForScene = isTalkingHead
          ? [{ slot: 0, tag: '@image1', url: sc.refImage || thGeneratedImg || characterImg?.url }]
          : isMultiRef
            ? [
                { slot: 0, tag: '@image1', url: characterImg?.url },
                { slot: 1, tag: '@image2', url: productImg?.url },
                { slot: 2, tag: '@image3', url: locationImg?.url },
                { slot: 3, tag: '@image4', url: sc.refImages?.[0] },
              ]
            : [{ slot: 0, tag: '@image1', url: sc.refImage || attachedRefImage || characterImg?.url || generatedImg }];
        for (const asset of assetsForScene) {
          if (!asset.url) continue;
          const blob = await fetchImageAsBlob(asset.url);
          const base64 = await resizeImage(blob);
          imageReferences.push({
            slot: asset.slot,
            tag: asset.tag,
            url: `data:image/jpeg;base64,${base64}`,
          });
        }
        const characterReference = imageReferences.find(reference => reference.slot === 0);
        const resolvedAspectRatio = isTalkingHead ? thAspectRatio : (aspectRatio === '1:1' ? '9:16' : aspectRatio as any);
        const resolvedDuration = isTalkingHead ? parseInt(thDuration) : (sc.duration || clipDurations[i] || 15);
        const resolvedIncludeAudio = isTalkingHead ? true : includeAudio;

        setVideoProgressMsg(`Creator Studio is creating clip ${i + 1} of ${scenesForGeneration.length}...`);
        // Identity/product/location refs guide the scene; they are not opening
        // frames. Only a rendered previous clip may seed the next clip's frame.
        // Count the ending frame inside Omni Flash's hard <=4 visual inputs budget.
        const imageToSend = previousClipEndFrame || undefined;
        const cappedImageReferences = imageToSend ? imageReferences.slice(0, 3) : imageReferences.slice(0, 4);

        const headers: any = { 'Content-Type': 'application/json' };
        const customKey = getApiKey();
        if (customKey) headers['x-admin-trial-key'] = customKey;

        const hasVoiceover = (
          prompt.toLowerCase().includes('voice-over') ||
          prompt.toLowerCase().includes('voiceover') ||
          prompt.toLowerCase().includes('off-screen') ||
          prompt.toLowerCase().includes('narration') ||
          prompt.toLowerCase().includes('narrat') ||
          prompt.toLowerCase().includes('b-roll') ||
          prompt.toLowerCase().includes('broll')
        );
        let dialogueInstruction = `Dialogue to speak (CRITICAL: every word of this dialogue must be fully spoken in the audio from start to finish without skipping, shortening, or omitting, even if the creator is performing actions like eating or applying skincare): "${cleanClipDialog}".`;
        if (hasVoiceover) {
          dialogueInstruction = `Dialogue to speak (CRITICAL: every word of this dialogue must be fully spoken in the audio from start to finish without skipping, shortening, or omitting, even if the creator is performing actions like eating or applying skincare): "${cleanClipDialog}" (strictly lip-sync only the portions where the face is on screen/speaking in the timecodes; all other portions must be generated as off-camera voice-over narration with no mouth/lip movement).`;
        }
        const visualReferenceInstructions = isTalkingHead
          ? (imageReferences.length ? 'Keep the creator identity consistent with @image1.' : '')
          : [
              imageReferences.some(reference => reference.slot === 0)
                ? (isMultiRef
                  ? 'Keep the same creator identity, face, hair, and outfit as @image1 in every clip.'
                  : 'Use @image1 as visual guidance for the relevant creator, product, or scene details. Do not display it as a still or use it as the opening frame.')
                : '',
              imageReferences.some(reference => reference.slot === 1) ? 'Show the exact product from @image2 accurately and consistently; do not alter its packaging or branding.' : '',
              imageReferences.some(reference => reference.slot === 2) ? 'Use @image3 as the location and keep its recognizable environment consistent.' : 'Use one believable, natural UGC setting and keep it consistent across clips.',
              imageReferences.some(reference => reference.slot === 3) ? 'Use @image4 for the scene-specific role requested in the prompt: it may guide a product detail, prop, pose, action, framing, or staging. Keep @image1 creator identity fixed. Keep @image2 product packaging fixed unless the prompt explicitly assigns @image4 as a different product or prop.' : '',
              currentLocationDetails ? `Location details: ${currentLocationDetails}` : '',
            ].filter(Boolean).join(' ');
        const seamHoldInstruction = i < scenesForGeneration.length - 1
          ? 'END-OF-CLIP SEAM HOLD: Finish the final spoken sentence cleanly ~0.4 seconds before the end of this clip, let the mouth close naturally, settle into a calm stable pose, and hold steady for the final 0.4s so the next clip continues seamlessly.'
          : '';
        const continuityInstruction = previousClipEndFrame
          ? 'Start from the supplied previous-clip final frame and continue its exact pose, hand position, product position, camera framing, and lighting without resetting.'
          : '';
        const speechTagDirective = emotionPerfNote;
        const voiceContinuityDirective = `VOICE AND SINGLE-PASS DIALOGUE LOCK: Use one consistent speaker and delivery across every clip in this ad. Keep the same vocal timbre, pitch range, accent, pronunciation, speaking pace, volume, and emotional energy; do not recast the speaker or reset the delivery at a clip boundary. Treat any attached audio only as a voice-quality reference; do not replay, quote, or imitate its words. Speak only the current clip's supplied dialogue, exactly once, from beginning to end. Never repeat a sentence or phrase to fill a pause, extend timing, or restart after a breath. Any gap is silent natural breathing or product action. Voice preference: ${voice}.${voiceStyle ? ` Analyzed delivery style: ${voiceStyle}` : ''}`;
        const visualIntegrityDirective = 'VISUAL START AND ACTION LOCK: Begin in the live scene immediately; use any supplied identity, product, or location images only as references, never as a still-photo opening or photo-to-video reveal. Perform every planned gesture and product action once, smoothly from start to finish; do not loop, restart, or repeat a completed action. Keep one stable, natural human body throughout with no duplicated, fused, malformed, or missing limbs, hands, or fingers. Keep hand movements simple and physically plausible.';
        const emotionDirective = VIDEO_STYLES[selectedVideoStyle]?.modifier
          ? `EMOTION & PERFORMANCE STYLE: ${VIDEO_STYLES[selectedVideoStyle].modifier}. Keep the creator's emotional arc, facial expressiveness, and vocal energy natural and continuous across every cut and angle.`
          : '';
        const finalMotionPrompt = (prompt.includes(cleanClipDialog)
          ? `${prompt} ${visualReferenceInstructions} ${seamHoldInstruction} ${continuityInstruction} ${emotionDirective} ${voiceContinuityDirective} ${speechTagDirective}`
          : `${prompt} ${visualReferenceInstructions} ${seamHoldInstruction} ${continuityInstruction} ${emotionDirective} ${dialogueInstruction} ${voiceContinuityDirective} ${speechTagDirective}`) + ` ${visualIntegrityDirective}`;

        let audioToSend: string | undefined = undefined;
        if (voiceSampleFile) {
          try {
            const b64 = await fileToBase64(voiceSampleFile);
            const mime = voiceSampleFile.type || 'audio/mp3';
            if (mime.startsWith('audio/')) audioToSend = `data:${mime};base64,${b64}`;
          } catch (e) { console.error('Failed to encode voice sample', e); }
        } else if (i > 0 && extractedClip1VoiceRef) {
          // Audio-level voice continuity: pass 4-5s of clean speech extracted from Clip 1 into Clip 2
          audioToSend = extractedClip1VoiceRef;
        }
        let videoUrl = '';
        if (videoGenMode === 'seedance-fast' || videoGenMode === 'seedance-2.5') {
          const firstFrame = imageToSend;
          const seedanceResp = await fetch(getApiUrl('/api/seedance/generate'), {
            method: 'POST',
            headers,
            body: JSON.stringify({
              engine: videoGenMode,
              provider: videoGenMode === 'seedance-2.5' ? 'higgsfield' : 'auto',
              prompt: finalMotionPrompt,
              first_frame_url: firstFrame,
              firstFrame,
              reference_image_urls: imageReferences.map(reference => reference.url),
              duration: resolvedDuration,
              aspectRatio: resolvedAspectRatio,
              resolution: videoResolution,
              reference_audio_urls: audioToSend ? [audioToSend] : [],
              userId: currentUserId,
              generateAudio: resolvedIncludeAudio,
              creditCost: getCurrentCost(false, resolvedDuration),
              creditReason: videoGenMode === 'seedance-2.5' ? 'seedance_2_5' : 'seedance_fast',
            }),
          });
          const seedanceData = await seedanceResp.json();
          if (!seedanceResp.ok) throw new Error(seedanceData.error || 'Seedance generation failed.');
          videoUrl = seedanceData.videoUrl || seedanceData.url || '';
          if (!videoUrl && seedanceData.requestId) {
            const startedAt = Date.now();
            while (!videoUrl && Date.now() - startedAt < 25 * 60 * 1000) {
              await new Promise(resolve => setTimeout(resolve, 4000));
              setVideoProgressMsg(`Shot ${i + 1}/${scenesForGeneration.length} · Rendering with Seedance…`);
              const statusResp = await fetch(getApiUrl(`/api/seedance/status/${seedanceData.requestId}?userId=${currentUserId}&aspectRatio=${resolvedAspectRatio}&engine=${seedanceData.engine || videoGenMode}`));
              if (!statusResp.ok) continue;
              const statusData = await statusResp.json();
              if (statusData.status === 'failed') throw new Error(statusData.error || statusData.message || 'Seedance generation failed.');
              if (statusData.status === 'completed') videoUrl = statusData.url || statusData.videoUrl || statusData.resultUrl || '';
            }
          }
          if (!videoUrl) throw new Error('Seedance returned no video URL before the render timed out.');
        } else {
          const MAX_UGC_SPEECH_ATTEMPTS = resolvedIncludeAudio && cleanClipDialog ? 2 : 1; // 1 initial + 1 retry on WER > 10%
          for (let attempt = 1; attempt <= MAX_UGC_SPEECH_ATTEMPTS; attempt += 1) {
            const attemptPrompt = attempt > 1
              ? `${finalMotionPrompt} [VERBATIM CTA/DIALOGUE RETRY: Speak EVERY word clearly without dropping or inventing words: "${cleanClipDialog}"]`
              : finalMotionPrompt;
            const resp = await fetch(getApiUrl('/api/omni-i2v'), {
              method: 'POST',
              headers,
              body: JSON.stringify({
                image: imageToSend || undefined,
                multiReferenceMode: cappedImageReferences.length > 0,
                multiImageSlots: cappedImageReferences,
                audio: audioToSend,
                motionPrompt: attemptPrompt,
                duration: resolvedDuration,
                aspectRatio: resolvedAspectRatio,
                resolution: videoResolution || '720p',
                model: 'gemini-omni-1.2-flash',
                userId: currentUserId,
                generateAudio: resolvedIncludeAudio,
                creditReason: 'veo_fast'
              })
            });
            const responseText = await resp.text();
            let data: any = {};
            try {
              data = responseText ? JSON.parse(responseText) : {};
            } catch {
              data = { error: responseText || resp.statusText };
            }
            if (!resp.ok) throw new Error(data.error || 'Creator Studio could not create your video. Please try again.');
            if (!data.videoUrl) throw new Error('Creator Studio could not create your video. Please try again.');
            videoUrl = data.videoUrl;

            // Post-generation Deepgram Nova-3 WER speech gate (catches dropped/invented CTA words)
            if (attempt < MAX_UGC_SPEECH_ATTEMPTS && /^https:\/\//i.test(videoUrl)) {
              setVideoProgressMsg(`Verifying speech accuracy on clip ${i + 1}/${scenesForGeneration.length}...`);
              try {
                const werResp = await fetch(getApiUrl('/api/ugc/pipeline-c/verify-clip-speech'), {
                  method: 'POST',
                  headers: await getAuthHeadersForUgc(),
                  body: JSON.stringify({ videoUrl, expectedScript: cleanClipDialog, durationSec: resolvedDuration, maxWer: 0.12 }),
                });
                const werData = await werResp.json().catch(() => ({ passed: true }));
                if (werResp.ok && werData.passed === false) {
                  setVideoProgressMsg(`Clip ${i + 1} speech drift detected (WER ${(Number(werData.wer || 0) * 100).toFixed(0)}%). Retrying clip ${i + 1}...`);
                  continue;
                }
              } catch {
                // Non-fatal if ASR verifier unavailable
              }
            }
            break;
          }
        }

        const res = await fetch(videoUrl);
        if (!res.ok) throw new Error(`Generated clip download failed (${res.status}).`);
        const blob = await res.blob();
        if (blob.size === 0) throw new Error('Generated clip download returned an empty video file.');
        if (videoUrl && /^https?:\/\//i.test(videoUrl)) {
          remoteClipUrls.push(videoUrl);
        }
        if (i < scenesForGeneration.length - 1 && /^https:\/\//i.test(videoUrl)) {
          setVideoProgressMsg(`Extracting R2 continuity frame & voice anchor from clip ${i + 1}...`);
          const [serverFrame, serverVoice] = await Promise.all([
            extractEndingFrameServerSide(videoUrl, i + 1),
            !voiceSampleFile ? extractClipVoiceRefServerSide(videoUrl) : Promise.resolve(''),
          ]);
          if (serverFrame) previousClipEndFrame = serverFrame;
          if (serverVoice) extractedClip1VoiceRef = serverVoice;
        }
        const localUrl = URL.createObjectURL(blob);
        const tempId = clipGalleryId;

        // If stitching into a single 30s video, keep intermediate clip cards quiet until final stitch
        if (scenesForGeneration.length === 1) {
          updateGalleryItem(tempId, { url: localUrl, loading: false, prompt: prompt.substring(0, 1000), error: undefined });
          setGeneratedVideo(localUrl);
        } else {
          updateGalleryItem(tempId, { url: localUrl, loading: i === 0 ? true : false, prompt: prompt.substring(0, 1000), error: undefined });
        }
        clipGenerationStarted = true;
        const timelineId = `shot-${i}-${Date.now()}`;
        const timelineItem: TimelineItem = {
            id: timelineId,
            url: localUrl,
            start: 0,
            end: resolvedDuration,
            duration: resolvedDuration,
            type: 'video',
        };
        generatedTimelineItems.push(timelineItem);
        setTimeline((prev: TimelineItem[]) => [...prev, timelineItem]);
        showToast(`Shot ${i + 1}/${scenesForGeneration.length} rendered ✓`, 'success');

        // Upload individual clip to Supabase in the background
        uploadToSupabase(blob, 'video', prompt, currentUserId).then((publicUrl) => {
          if (publicUrl) {
            if (scenesForGeneration.length === 1) updateGalleryItem(tempId, { url: publicUrl });
            setTimeline((prev: TimelineItem[]) =>
              prev.map((t) => (t.id === timelineId ? { ...t, url: publicUrl } : t))
            );
          }
        }).catch((err) => {
          console.error('[Background Upload] Shot upload failed:', err);
        });

        if (i < scenesForGeneration.length - 1) {
          await new Promise((r) => setTimeout(r, 2000));
        }
      } catch (e: any) {
        failedShots++;
        const shotError = e?.message || 'The video service returned an unknown error.';
        shotErrors.push(`Clip ${i + 1}: ${shotError}`);
        updateGalleryItem(clipGalleryId, { loading: false, error: shotError, prompt: prompt.substring(0, 1000) });
        setVideoError(`Clip ${i + 1} failed: ${shotError}`);
        setVideoProgressMsg(`Clip ${i + 1} failed. See the error in the gallery.`);
        showToast(`Clip ${i + 1} failed: ${shotError.slice(0, 110)}`, 'error');
      }
    }

    if (failedShots === 0 && generatedTimelineItems.length === scenesForGeneration.length) {
      if (generatedTimelineItems.length > 1) {
        // Stitch all clips into ONE single seamless 30s MP4 via server-side FFmpeg (120ms audio crossfade + -14 LUFS loudnorm)
        setVideoProgressMsg(`Stitching ${generatedTimelineItems.length} clips into one ${requestedDuration}s video with FFmpeg...`);
        let stitchedUrl = '';
        if (remoteClipUrls.length === generatedTimelineItems.length) {
          try {
            const { data: { session } = {} } = await supabase.auth.getSession().catch(() => ({ data: {} }));
            const authToken = session?.access_token || '';
            const compileHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
            if (authToken) compileHeaders.Authorization = `Bearer ${authToken}`;
            const resolvedAspect = aspectRatio === '1:1' ? '9:16' : (aspectRatio || '9:16');
            const compileResp = await fetch(getApiUrl('/api/ugc/compile-ad'), {
              method: 'POST',
              headers: compileHeaders,
              body: JSON.stringify({
                script: { fullScript: script || scenesForGeneration.map((s) => s.dialog).join(' ') },
                sceneVideos: remoteClipUrls,
                nodeId: `ugc_single_${runId}`,
                duration: requestedDuration,
                nativeAudio: true,
                aspectRatio: resolvedAspect,
                resolution: videoResolution || '720p',
              }),
            });
            const compileData = await compileResp.json().catch(() => ({}));
            if (compileResp.ok && compileData.taskId && authToken) {
              stitchedUrl = await new Promise<string>((resolve, reject) => {
                let settled = false;
                let ws: WebSocket | null = null;
                const finish = (fn: (v: any) => void, val: any) => {
                  if (settled) return;
                  settled = true;
                  window.clearTimeout(timer);
                  if (ws && ws.readyState < WebSocket.CLOSING) ws.close();
                  fn(val);
                };
                const timer = window.setTimeout(() => finish(reject, new Error('FFmpeg stitch timed out.')), 8 * 60 * 1000);
                ws = new WebSocket(getWsUrl());
                ws.onopen = () => ws?.send(JSON.stringify({ type: 'authenticate', token: authToken }));
                ws.onmessage = (evt) => {
                  try {
                    const msg = JSON.parse(evt.data);
                    if (msg.type === 'connected') ws?.send(JSON.stringify({ type: 'subscribe', taskId: compileData.taskId }));
                    if (msg.type === 'progress' && msg.taskId === compileData.taskId) {
                      if (msg.message) setVideoProgressMsg(msg.message);
                      if (msg.step === 0) finish(reject, new Error(msg.message || 'FFmpeg stitch failed.'));
                    }
                    if (msg.type === 'complete' && msg.taskId === compileData.taskId) {
                      if (msg.data?.url) finish(resolve, msg.data.url);
                      else finish(reject, new Error('FFmpeg completed without a video URL.'));
                    }
                  } catch {
                    // ignore malformed ws frame
                  }
                };
                ws.onerror = () => finish(reject, new Error('Lost connection to FFmpeg export service.'));
              });
            }
          } catch (stitchErr: any) {
            console.warn('[UGC] Server FFmpeg stitch failed, falling back to browser FFmpeg:', stitchErr?.message || stitchErr);
          }
        }

        if (stitchedUrl) {
          setGeneratedVideo(stitchedUrl);
          updateGalleryItem(runPlaceholderId, {
            url: stitchedUrl,
            loading: false,
            prompt: `${requestedDuration}s Complete UGC Ad: ${script.substring(0, 900)}`,
            error: undefined,
          });
          setVideoError('');
          showToast(`Your complete ${requestedDuration}s single video is ready!`, 'success');
        } else if (typeof processTimeline === 'function') {
          // Fallback to browser FFmpeg.wasm join if server stitch was unavailable
          const joined = await processTimeline(generatedTimelineItems, false);
          updateGalleryItem(runPlaceholderId, { loading: false });
          setVideoError('');
          showToast(joined ? `Your complete ${requestedDuration}s single video is ready!` : `All ${generatedTimelineItems.length} clips are ready in the gallery.`, 'success');
        } else {
          updateGalleryItem(runPlaceholderId, { loading: false });
          setVideoError('');
          showToast(`All ${generatedTimelineItems.length} clips are ready in the gallery.`, 'success');
        }
      } else {
        setVideoError('');
        showToast('Your video is ready in the gallery.', 'success');
      }
    } else {
      // Defined partial-failure policy: keep completed Clip 1 playable in the gallery;
      // the server automatically refunds credits for the failed clip only.
      if (generatedTimelineItems.length > 0 && generatedTimelineItems[0]?.url) {
        updateGalleryItem(runPlaceholderId, { url: generatedTimelineItems[0].url, loading: false, error: undefined });
        setGeneratedVideo(generatedTimelineItems[0].url);
      }
      const firstError = shotErrors[0] ? ` ${shotErrors[0]}` : '';
      const message = `${generatedTimelineItems.length} of ${scenesForGeneration.length} clips completed (kept in gallery). Credits for the failed clip were automatically refunded.${firstError}`;
      setVideoError(message);
      showToast(message, 'error');
    }
    } catch (error: any) {
      const message = error?.message || String(error) || 'Video generation failed unexpectedly.';
      setVideoError(message);
      if (!clipGenerationStarted) {
        updateGalleryItem(runPlaceholderId, { loading: false, error: message });
      }
      showToast(`Video generation failed: ${message.slice(0, 140)}`, 'error');
    } finally {
      setIsGeneratingVideo(false);
      setVideoProgressMsg('');
    }
  };



  const analyzeProductForMontage = async (file: File) => {
    const {
      currentUserId, getAI, showToast, setMontageOptions, setIsGeneratingMontageOptions,
    } = ctxRef.current;

    setIsGeneratingMontageOptions(true);
    const analysisPromptText = `Identify this product and suggest 3 specific, high-performance montage video clip ideas for a UGC ad. 
            The product could be cosmetics (lipstick, mascara), hair care (gel, spray), skin care, or any consumer good.
            IMPORTANT: The prompts MUST be in a realistic UGC (User Generated Content) style. 
            They should look like they were shot by a customer on their own phone (e.g., iPhone), in an authentic home environment. 
            Avoid "cinematic" or "commercial" tropes. Focus on natural lighting, relatable settings, and authentic product usage.
            For each idea, provide:
            1. A short title (e.g., "Applying", "Opening", "Texture").
            2. A detailed video generation prompt for Gemini Omni Flash 1.2 (e.g., "A close-up of a person's hand as they squeeze a small amount of the cream, natural bathroom lighting, shot on iPhone, realistic UGC style, 4k").
            3. A relevant Lucide icon name (e.g., "Sparkles", "Zap", "Fingerprint", "Droplets", "Wind", "Scissors").
            Return the result as a JSON array of objects with keys: id, title, prompt, icon.`;
    
    const modelsToTry = ['gemini-3.8-flash', 'nano-banana-2.1'];
    try {
      const imagePart = await fileToGenerativePart(file);
      let data: any = null;
      for (const model of modelsToTry) {
        try {
          const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              parts: [imagePart, { text: analysisPromptText }],
              model,
              userId: currentUserId,
              generationConfig: { responseMimeType: 'application/json' }
            })
          });
          if (!response.ok) {
            const errBody = await response.text().catch(() => response.statusText);
            console.warn(`[analyzeProductForMontage] model ${model} failed ${response.status}: ${errBody} — trying next`);
            continue;
          }
          data = await response.json();
          if (data.text) break;
        } catch (innerErr: any) {
          console.warn(`[analyzeProductForMontage] model ${model} threw: ${innerErr.message} — trying next`);
        }
      }
      if (!data?.text) {
        const direct = await getAI().models.generateContent({
          model: 'gemini-3.8-flash',
          contents: [{ role: 'user', parts: [imagePart, { text: analysisPromptText }] }],
          config: { responseMimeType: 'application/json' },
        });
        if (direct.text) data = { text: direct.text };
      }
      if (!data?.text) throw new Error('Gemini returned no product suggestions. Check your Gemini API key in Settings.');
      const parsed = safeJsonParse(data.text);
      const rawOptions = Array.isArray(parsed) ? parsed : [];
      const options = rawOptions.map((o: any, i: number) => ({ ...o, id: `montage-${i}-${Date.now()}` }));
      setMontageOptions(options);
    } catch (e: any) {
      const msg = e instanceof Error ? e.message : JSON.stringify(e);
      console.error('[analyzeProductForMontage]', msg);
      showToast(`Product analysis failed: ${msg.slice(0, 120)}`, 'error');
    }
    setIsGeneratingMontageOptions(false);
  };

  const generateMontageReferenceImage = async (option: any, quality: 'standard' | 'hd' = 'standard'): Promise<string> => {
    const {
      spend, refund, currentUserId, isGlobalAdmin, isAdmin, activeTab, setActiveTab, characterImg, productImg, locationImg, podcastHost1Img, podcastHost2Img, podcastProductImg, showToast, handleApiError, language, imageStyle, aspectRatio, setMontageGeneratedImg, setIsGeneratingMontageImg, setMontageImgProgressMsg, activeProjectId, gallery, setGallery, setGalleryTab, addToGallery, updateGalleryItem, imgEngine, gpt2Quality, getImageCost,
    } = ctxRef.current;
    const isPodcastMode = activeTab === 'podcast';
    const primaryPersonImg = isPodcastMode ? podcastHost1Img : characterImg;
    const secondaryPersonImg = isPodcastMode ? podcastHost2Img : null;
    const activeProductImg = isPodcastMode ? podcastProductImg : productImg;
    const activeLocationImg = isPodcastMode ? null : locationImg;
    if (!primaryPersonImg && !secondaryPersonImg && !activeProductImg && !activeLocationImg) return '';
    const imgCost = getImageCost();
    if (!isAdmin && !isGlobalAdmin) {
      const spendRes = await spend('veo_fast', imgCost as any);
      if (!spendRes || !spendRes.success) {
        showToast(`Insufficient Credits: You need ${imgCost} Shorts to generate this image.`, 'error');
        useAppStore.getState().setActiveTab('pricing');
        return '';
      }
    }
    setIsGeneratingMontageImg(true);
    setMontageImgProgressMsg('Calibrating Studio Camera...');
    setGalleryTab('all');
    // Add a loading placeholder so gallery shows a spinner tile immediately
    const placeholderMontageId = `montage-pending-${Date.now()}`;
    addToGallery({ id: placeholderMontageId, type: 'image', url: '', loading: true });
    let generatedUrl = '';
    try {
      let contents: any[] = [];
      const stylePrompt = 'Ultra-realistic UGC photo, natural look, shot on a phone, authentic lighting, no heavy bokeh, real human appearance, 8K quality. SUBJECT FACING: The person looks straight and directly into the camera lens, full-frontal face, NOT turned or angled to either side.';

      if (primaryPersonImg) {
        setMontageImgProgressMsg(isPodcastMode ? 'Loading Host 1 Reference...' : 'Loading Character Reference...');
        contents.push(await fileToGenerativePart(primaryPersonImg.file));
      }

      if (secondaryPersonImg) {
        setMontageImgProgressMsg('Loading Host 2 Reference...');
        contents.push(await fileToGenerativePart(secondaryPersonImg.file));
      }

      if (activeProductImg) {
        setMontageImgProgressMsg('Analysing Product DNA...');
        contents.push(await fileToGenerativePart(activeProductImg.file));
      }

      if (activeLocationImg) {
        setMontageImgProgressMsg('Loading Stage/Location Reference...');
        contents.push(await fileToGenerativePart(activeLocationImg.file));
      }

      setMontageImgProgressMsg('Synthesising Reference Frame...');

      let promptInstructions = '';
      const sceneDesc = `${option.title} — ${option.prompt.substring(0, 120)}`;

      const hasPerson = !!primaryPersonImg;
      const hasProduct = !!activeProductImg;
      const hasLocation = !!activeLocationImg;

      if (isPodcastMode) {
        const providedRefs = [
          primaryPersonImg ? 'HOST 1' : null,
          secondaryPersonImg ? 'HOST 2' : null,
          activeProductImg ? 'PRODUCT' : null
        ].filter(Boolean).join(', ') || 'none';
        promptInstructions = `Images provided in order: ${providedRefs}.
        TASK: Generate ONE single, coherent podcast-studio frame for this scene: ${sceneDesc}.
        Show a natural two-host podcast setup with microphones, a desk or studio table, warm realistic studio lighting, and relaxed natural host body language.
        ${primaryPersonImg ? 'Match Host 1 face, skin tone, and features exactly from the Host 1 reference.' : ''}
        ${secondaryPersonImg ? 'Match Host 2 face, skin tone, and features exactly from the Host 2 reference.' : ''}
        ${activeProductImg ? 'Place the product naturally on the desk or in the set, matching the product reference exactly.' : ''}
        SKIN REALISM (critical): Ultra-realistic human skin — visible pores, natural skin texture, subtle imperfections like fine lines or uneven tone, slight oiliness or dryness where natural, micro-hair detail on face. NO airbrushing, NO plastic skin, NO over-smoothed complexion, NO beauty filter. Skin must look like a real unedited photo of a living person.
        Style: candid editorial podcast frame, natural window or studio light, no collage, no split-screen, no extra text or logos, raw photo quality, shot on Sony A7 IV, 85mm f/2.0.`;
      } else if (hasPerson && hasProduct && hasLocation) {
        promptInstructions = `The FIRST image is the PERSON (creator) reference. The SECOND image is the PRODUCT reference. The THIRD image is the LOCATION/STAGE reference.
        TASK: Generate ONE single, coherent UGC-style photo where this EXACT person is using/wearing/holding this EXACT product in this EXACT environment/location.
        Scene: ${sceneDesc}.
        Style: ${stylePrompt}.
        CRITICAL: Do NOT create a collage, side-by-side, or split screen. One unified photo only. Match the person's skin, features, the product, and environment precisely.`;
      } else if (hasPerson && hasProduct) {
        promptInstructions = `The FIRST image is the PERSON (creator) reference. The SECOND image is the PRODUCT reference.
        TASK: Generate ONE single, coherent UGC-style photo where this EXACT person is using/wearing/holding this EXACT product in the following scene: ${sceneDesc}.
        Style: ${stylePrompt}.
        CRITICAL: Do NOT create a collage, side-by-side, or split screen. One unified photo only. Match the person's skin, features, and the product appearance precisely.`;
      } else if (hasPerson && hasLocation) {
        promptInstructions = `The FIRST image is the PERSON (creator) reference. The SECOND image is the LOCATION/STAGE reference.
        TASK: Generate ONE single, coherent UGC-style photo of this EXACT person in this EXACT environment/location.
        Scene: ${sceneDesc}.
        Style: ${stylePrompt}.
        CRITICAL: Do NOT create a collage, side-by-side, or split screen. One unified photo only. Match the person's skin, features, and environment precisely.`;
      } else if (hasProduct && hasLocation) {
        promptInstructions = `The FIRST image is the PRODUCT reference. The SECOND image is the LOCATION/STAGE reference.
        TASK: Generate ONE single, coherent UGC-style photo of a creator using/showcasing this EXACT product in this EXACT environment/location.
        Scene: ${sceneDesc}.
        Style: ${stylePrompt}.
        CRITICAL: Do NOT create a collage, side-by-side, or split screen. One unified photo only. Match the product and environment precisely.`;
      } else if (hasPerson) {
        promptInstructions = `The image is the PERSON (creator) reference.
        TASK: Generate ONE UGC-style photo of this person in the following scene: ${sceneDesc}.
        Style: ${stylePrompt}.`;
      } else if (hasProduct) {
        promptInstructions = `The image is the PRODUCT reference.
        TASK: Generate ONE UGC-style photo of a creator using/showcasing this product in the following scene: ${sceneDesc}.
        The product in the final image must look exactly like the reference. Style: ${stylePrompt}.`;
      } else if (hasLocation) {
        promptInstructions = `The image is the LOCATION/STAGE reference.
        TASK: Generate ONE UGC-style photo of a creator in this environment/location.
        Scene: ${sceneDesc}.
        Style: ${stylePrompt}.`;
      } else {
        promptInstructions = `TASK: Generate ONE UGC-style photo for this scene: ${sceneDesc}. Style: ${stylePrompt}.`;
      }

      if (primaryPersonImg || secondaryPersonImg) {
        promptInstructions += `\n\nCRITICAL FACE LIKENESS LOCK: Preserve every facial feature exactly — bone structure, eye shape, skin tone, nose, lips, and natural asymmetry. The face must remain 100% identical to the reference photo without any change in face symmetry.
SKIN REALISM: Enforce ultra-realistic human skin with visible pores, natural skin texture, micro-hair details, and subtle imperfections. Do NOT airbrush, do NOT use beauty filters, and do NOT make the skin look plastic or cartoonish. It must look like an ultra-natural, unedited photo of a real person.`;
      }

      if (imageStyle === 'ultra-realistic') {
        promptInstructions += `\n\nphoto quality and vibe: non-studio lighting, no oversharpening, real light from the location, iphone photo vibe, imperfect photo quality/raw quality (for realism), random realistic photo taken during a random moment of the day, make sure the lighting is natural and matches the background, 2k. It's better to make it slightly blurry, like a phone photo.`;
      }

      contents.push({ text: promptInstructions });

      const useGPT = imgEngine.startsWith('gpt') || imgEngine.includes('sunburst') || imgEngine.includes('flare');

      if (useGPT) {
        setMontageImgProgressMsg('Structuring Prompt…');
        const GPT2_PROMPT_SYSTEM = `you are a prompt writer/structuring assistant for gpt image 2.5 / gpt image.
        # your task: rewrite user raw prompt into optimal format. Dont change meaning, just structure. Start with "Generate an image with the following prompt, dont change it(DO NOT CHANGE THIS PROMPT, IT'S ALREADY AN IMPROVED PROMPT) - "`;

        let finalPrompt = promptInstructions;
        try {
          const structRes = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              parts: [{ text: `${GPT2_PROMPT_SYSTEM}\n\nUser prompt:\n${promptInstructions}` }],
              model: 'gemini-3.8-flash',
            }),
          });
          if (structRes.ok) {
            const structData = await structRes.json();
            if (structData.text) finalPrompt = structData.text;
          }
        } catch (_) {}

        setMontageImgProgressMsg('Loading Reference Images…');
        const readFileAsBase64 = (f: File): Promise<string> =>
          new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = ev => resolve(ev.target?.result as string);
            reader.readAsDataURL(f);
          });

        const allRefImages: string[] = [];
        if (primaryPersonImg?.file) allRefImages.push(await readFileAsBase64(primaryPersonImg.file));
        if (secondaryPersonImg?.file) allRefImages.push(await readFileAsBase64(secondaryPersonImg.file));
        if (activeProductImg?.file) allRefImages.push(await readFileAsBase64(activeProductImg.file));
        if (activeLocationImg?.file) allRefImages.push(await readFileAsBase64(activeLocationImg.file));

        let primaryImage: string | undefined = allRefImages[0];
        let secondaryImage: string | undefined = allRefImages[1];

        const targetModel =
          imgEngine === 'gpt-image-2.6-sunburst' || imgEngine === 'gpt-image-2.5-sunburst'
            ? 'gpt-image-2.6-sunburst'
            : imgEngine === 'gpt-image-2.6-flare' || imgEngine === 'gpt-image-2.5-flare'
            ? 'gpt-image-2.6-flare'
            : 'gpt-image-2';

        setMontageImgProgressMsg(`${targetModel} Generating…`);
        const gptRes = await fetch(getApiUrl('/api/generate-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: targetModel,
            prompt: finalPrompt,
            quality: gpt2Quality || 'auto',
            size: aspectRatio === '16:9' ? '1536x1024' : aspectRatio === '1:1' ? '1024x1024' : '1024x1536',
            aspect_ratio: aspectRatio,
            userId: currentUserId,
            folder: activeProjectId || 'default',
            projectId: activeProjectId || 'default',
            creditReason: 'veo_fast',
            referenceImages: allRefImages,
            ...(primaryImage && { image: primaryImage }),
            ...(secondaryImage && { secondImage: secondaryImage }),
          }),
        });
        if (!gptRes.ok) throw new Error(`${targetModel} failed: ${gptRes.status}`);
        const gptData = await gptRes.json();
        const url = gptData.url || gptData.imageUrl;
        if (url) { 
          generatedUrl = url; 
          setMontageGeneratedImg(url); 
          updateGalleryItem(placeholderMontageId, { url, loading: false, projectId: activeProjectId || 'default' }); 
        }
      } else {
        setMontageImgProgressMsg('AI Generating Reference Image...');
        const readFileAsBase64 = (f: File): Promise<string> =>
          new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = ev => resolve(ev.target?.result as string);
            reader.readAsDataURL(f);
          });

        const refImages: string[] = [];
        if (primaryPersonImg?.file) refImages.push(await readFileAsBase64(primaryPersonImg.file));
        if (secondaryPersonImg?.file) refImages.push(await readFileAsBase64(secondaryPersonImg.file));
        if (activeProductImg?.file) refImages.push(await readFileAsBase64(activeProductImg.file));
        if (activeLocationImg?.file) refImages.push(await readFileAsBase64(activeLocationImg.file));

        const nb2Res = await fetch(getApiUrl('/api/generate-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: imgEngine === 'nb2-lite' ? 'nano-banana-2-lite' : imgEngine === 'nb2-open' ? 'nano-banana-2-open' : 'nano-banana-2.1',
            prompt: contents.find(c => c.text)?.text || promptInstructions,
            aspect_ratio: aspectRatio,
            userId: currentUserId,
            folder: activeProjectId || 'default',
            projectId: activeProjectId || 'default',
            creditReason: 'veo_fast',
            referenceImages: refImages,
          }),
        });

        if (!nb2Res.ok) {
          const errData = await nb2Res.json().catch(() => ({}));
          throw new Error(`NB2 server error: ${errData.error || errData.message || nb2Res.status}`);
        }

        const nb2Data = await nb2Res.json();
        if (nb2Data.jobId) {
          setMontageImgProgressMsg('Queued — polling for result...');
          const pollUrl = getApiUrl(`/api/job-status/${nb2Data.jobId}`);
          let attempts = 0;
          while (attempts < 30) {
            await new Promise(r => setTimeout(r, 3000));
            attempts++;
            const pollRes = await fetch(pollUrl);
            const pollData = await pollRes.json();
            if (pollData.status === 'done' && pollData.imageUrl) {
              generatedUrl = pollData.imageUrl;
              setMontageGeneratedImg(pollData.imageUrl);
              updateGalleryItem(placeholderMontageId, { url: pollData.imageUrl, loading: false, projectId: activeProjectId || 'default' });
              break;
            }
            if (pollData.status === 'error') {
              throw new Error(`Queue job failed: ${pollData.error || 'Unknown'}`);
            }
            setMontageImgProgressMsg(`Generating… (${attempts * 3}s)`);
          }
          if (!generatedUrl) throw new Error('NB2 image generation timed out — try again');
        } else if (nb2Data.imageUrl || nb2Data.url) {
          const url = nb2Data.imageUrl || nb2Data.url;
          generatedUrl = url;
          setMontageGeneratedImg(url);
          updateGalleryItem(placeholderMontageId, { url, loading: false });
        } else {
          throw new Error('No image returned from server');
        }
      }
    } catch (e: any) {
      const msg = (e?.message || '').toLowerCase();
      if (msg.includes('content blocked') || msg.includes('image_other') || msg.includes('safety')) {
        showToast(`AI declined this image. Tip: try switching engine to GPT-2, or replace character photo.`, 'error');
      } else {
        if (!isAdmin && !isGlobalAdmin) refund('veo_fast', imgCost as any);
        handleApiError(e, 'Montage reference image generation');
      }
      // Remove the loading placeholder on error
      setGallery(prev => prev.filter(item => item.id !== placeholderMontageId));
    }
    setIsGeneratingMontageImg(false);
    setMontageImgProgressMsg('');
    return generatedUrl;
  };


  return {
    generateAllSceneVideos, analyzeProductForMontage, generateMontageReferenceImage,
  };
}
