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
  resetFreeVideo,
  getFreeImagesRemaining,
  consumeFreeImage,
  isGptImageModel
} from '../../../utils/freeTierTracker';

import { useUGCAssets } from './useUGCAssets';
import { useUGCAudio } from './useUGCAudio';
import { useUGCGallery } from './useUGCGallery';


export function createUGCVideoGenerationActions(ctxRef: React.MutableRefObject<UGCInternalCtx>) {
  // ─────────────────────────────────────────────────────────────────────────

  const generateVideo = async (overridePrompt?: string, referenceImageUrl?: string, targetDuration?: number) => {
    const {
      spend, refund, currentUserId, isGlobalAdmin, isAdmin, activeTab, setActiveTab, getApiKey, characterImg, productImg, locationImg, thPersonImg, thProductImg, thLocationImg, podcastHost1Img, podcastHost2Img, podcastProductImg, productTags, productDetails, script, videoPrompt, scenes, activeSceneIndex, showToast, handleApiError, voice, thGeneratedImg, thEngine, thDuration, thAspectRatio, voiceSampleFile, imageStyle, aspectRatio, durationSeconds, includeAudio, videoResolution, selectedVideoStyle, selectedSceneStyle, generatedImg, setGeneratedVideo, gallery, addToGallery, updateGalleryItem, setFreeVideoActive, setMobileTab, isMobile, attachedRefImages, splitScenes, activeSplitTab, selectedCameraPreset, videoGenMode, setIsGeneratingVideo, setVideoProgressMsg, setVideoError, setVideoTimedOut, fetchImageAsBlob, getCurrentCost, generateMontageReferenceImage,
    } = ctxRef.current;
    if (!currentUserId || currentUserId === 'anon' || currentUserId === 'local_user') {
      const showModal = useAppStore.getState().setShowClaimCreditsModal;
      if (showModal) {
        showModal(true);
        return;
      }
    }

    const unitCost = getCurrentCost(false, targetDuration);
    const spendReason = videoGenMode === 'seedance-2.5' ? 'seedance_2_5' : videoGenMode === 'seedance-fast' ? 'seedance_fast' : 'veo_fast';
    const isFreeVideoEligible =
      !isAdmin &&
      !isGlobalAdmin &&
      hasFreeVideoAvailable(currentUserId, ctxRef.current.userProfile) &&
      videoGenMode === 'omni-flash-1.2';
    if (!isAdmin && !isGlobalAdmin) {
      if (isFreeVideoEligible) {
        consumeFreeVideo(currentUserId);
        setFreeVideoActive(false);
        showToast('🎁 Free Trial Sample Video Active! Generating your sample video with zero paid credit cost.', 'success');
      } else {
        const spendRes = await spend(spendReason as any, unitCost as any);
        if (!spendRes || !spendRes.success) {
          showToast(`Insufficient Credits: You need ${unitCost} Shorts to generate video.`, 'error');
          useAppStore.getState().setActiveTab('pricing');
          return;
        }
      }
    }

    setIsGeneratingVideo(true);
    setVideoError('');
    setVideoTimedOut(false);
    const initialProgressMsg = videoGenMode === 'seedance-2.5'
      ? '✨ Initializing Seedance 2.5 Pro Engine...'
      : videoGenMode === 'seedance-fast'
      ? '⚡ Initializing Seedance 2.0 Fast...'
      : '✨ Creator Studio is preparing your video…';
    setVideoProgressMsg(initialProgressMsg);
    const placeholderVideoId = `vid-pending-${Date.now()}`;
    addToGallery({ id: placeholderVideoId, type: 'video', url: '', loading: true });
    if (isMobile) setMobileTab('gallery');
    try {
      let stylePrompt = '';
      if (imageStyle === 'ultra-realistic') {
        stylePrompt = 'Ultra-realistic raw footage, natural looking normal video quality, super natural, no background blur, no bokeh, sharp focus across the entire frame, shot on a normal phone, mobile video aesthetic, natural lighting, super real human appearance, authentic and imperfect, 4K resolution, natural camera movement, no 85mm lens, no bokeh portrait effect, zero depth of field blur';
      } else if (imageStyle === 'iphone') {
        stylePrompt = 'UGC vlog style, shot on iPhone, handheld movement, casual lighting, relatable social media aesthetic';
      } else if (imageStyle === 'cinematic') {
        stylePrompt = 'Cinematic lighting, high contrast, moody, professional commercial look, 35mm lens, polished aesthetic';
      }

      const lipSyncBooster = ` UGC Creator Style: The creator is in a natural, relatable environment, talking directly to the camera. Performance Style: ${VIDEO_STYLES[selectedVideoStyle]?.modifier}. The creator is speaking the script dialogue clearly with natural mouth movements. High quality facial animation. Avoid high-end commercial sets.`;

      // Prioritize the specific reference image if provided (e.g. for montage clips)
      const activeRefImg = referenceImageUrl || scenes[activeSceneIndex]?.image || (activeTab === 'talking-head' ? thGeneratedImg : generatedImg);
      
      let virtualCreatorPrompt = '';
      if (!activeRefImg && !characterImg) {
        virtualCreatorPrompt = ` Virtual Creator: ${getVirtualCreatorPrompt(productDetails, productTags)}.`;
      }

      const dialogueText = splitScenes.length > 0
        ? splitScenes[activeSplitTab]?.dialog
        : scenes[activeSceneIndex]?.text;

      const hasVoiceover = (
        (overridePrompt || '').toLowerCase().includes('voice-over') ||
        (overridePrompt || '').toLowerCase().includes('voiceover') ||
        (overridePrompt || '').toLowerCase().includes('off-screen') ||
        (overridePrompt || '').toLowerCase().includes('narration') ||
        (overridePrompt || '').toLowerCase().includes('narrat') ||
        (overridePrompt || '').toLowerCase().includes('b-roll') ||
        (overridePrompt || '').toLowerCase().includes('broll') ||
        (videoPrompt || '').toLowerCase().includes('voice-over') ||
        (videoPrompt || '').toLowerCase().includes('voiceover') ||
        (videoPrompt || '').toLowerCase().includes('off-screen') ||
        (videoPrompt || '').toLowerCase().includes('narration') ||
        (videoPrompt || '').toLowerCase().includes('narrat') ||
        (videoPrompt || '').toLowerCase().includes('b-roll') ||
        (videoPrompt || '').toLowerCase().includes('broll') ||
        (scenes[activeSceneIndex]?.prompt || '').toLowerCase().includes('voice-over') ||
        (scenes[activeSceneIndex]?.prompt || '').toLowerCase().includes('voiceover') ||
        (scenes[activeSceneIndex]?.prompt || '').toLowerCase().includes('off-screen') ||
        (scenes[activeSceneIndex]?.prompt || '').toLowerCase().includes('narration') ||
        (scenes[activeSceneIndex]?.prompt || '').toLowerCase().includes('narrat') ||
        (scenes[activeSceneIndex]?.prompt || '').toLowerCase().includes('b-roll') ||
        (scenes[activeSceneIndex]?.prompt || '').toLowerCase().includes('broll')
      );

      // Vocal acoustic directive for Gemini Audio engine
      const hasSpeechTags = dialogueText && /\[(whisper|gasp|sigh|laughter|laugh|pause|gasping|whispering)\]/i.test(dialogueText);
      const speechTagDirective = hasSpeechTags
        ? ` VOCAL AUDIO PERFORMANCE DIRECTIVE: The audio track MUST execute all bracketed speech tags inside the dialogue as real vocal acoustic sound effects: [whisper] = speak the following words in a quiet, soft breathy whisper; [gasp] = audible gasp intake of breath; [sigh] = exhaling sigh sound; [laughter] = laugh naturally while speaking; [pause] = silent pause for 1-2 seconds. Do NOT read the bracketed tag names out loud; instead perform the actual vocal audio effect!`
        : '';

      let dialogue = dialogueText ? ` Dialogue to speak (CRITICAL: every word of this dialogue must be fully spoken in the audio from start to finish without skipping, shortening, or omitting, even if the creator is performing actions like eating or applying skincare): "${dialogueText}".${speechTagDirective}` : '';
      if (dialogueText && hasVoiceover) {
        dialogue = ` Dialogue to speak (CRITICAL: every word of this dialogue must be fully spoken in the audio from start to finish without skipping, shortening, or omitting, even if the creator is performing actions like eating or applying skincare): "${dialogueText}" (strictly lip-sync only the portions where the face is on screen/speaking in the timecodes; all other portions must be generated as off-camera voice-over narration with no mouth/lip movement).${speechTagDirective}`;
      }

      let promptText: string;
      let imagePayload: { imageBytes: string; mimeType: string } | undefined = undefined;

      if (activeTab === 'podcast') {
        // Podcast cuts: use only the podcast visual cue + spoken dialogue (no UGC boosters)
        const podcastVisual = overridePrompt || scenes[activeSceneIndex]?.visualCue || 'Two-host podcast setup with Host 1 and Host 2 at microphones, natural studio lighting, product visible on the desk.';
        const podcastDialogue = scenes[activeSceneIndex]?.text ? ` The hosts are speaking: "${scenes[activeSceneIndex].text}"` : '';

        // If host/product images are uploaded, generate composite reference frame → image-to-video
        const hasPodcastAssets = podcastHost1Img || podcastHost2Img || podcastProductImg;
        if (hasPodcastAssets) {
          setVideoProgressMsg('Building Podcast Reference Frame...');
          const sceneOption = {
            id: 'podcast-video-ref',
            title: 'Podcast Studio Frame',
            prompt: podcastVisual
          };
          const refUrl = await generateMontageReferenceImage(sceneOption);
          if (refUrl) {
            const blob = await fetchImageAsBlob(refUrl);
            const base64 = await resizeImage(blob);
            imagePayload = { imageBytes: base64, mimeType: 'image/jpeg' };
          }
        }

        const hasRef = !!imagePayload;
        promptText = `${podcastVisual}${podcastDialogue}${hasRef ? ' Animate naturally from the reference image. Keep host faces, microphones and product consistent.' : ''}${stylePrompt ? ` Style: ${stylePrompt}` : ''}`;
      } else {
        const sceneStyleModifier = SCENE_STYLES[selectedSceneStyle]?.promptModifier;
        const compiledStyle = [stylePrompt, sceneStyleModifier].filter(Boolean).join(', ');

        const faceLockInstructions = (activeRefImg || characterImg)
          ? ` FACE IDENTITY LOCK — CRITICAL: The creator's face MUST remain 100% identical to the reference image throughout the entire video. Do NOT change any facial features, skin tone, eye shape, nose, lips, or face structure. Maintain natural facial symmetry. This is a real person — do not idealize, stylize, or alter their appearance in any way. The person speaks like a natural UGC creator — authentic, direct, and relatable.`
          : '';

        let basePrompt = (overridePrompt || (scenes[activeSceneIndex]?.isApproved
          ? scenes[activeSceneIndex].prompt
          : (videoPrompt || `A creator wearing or interacting with this product: ${productDetails}. If it's clothing, they MUST be wearing it.`))) + dialogue + (compiledStyle ? ` Style: ${compiledStyle}.` : '') + lipSyncBooster + virtualCreatorPrompt + faceLockInstructions;

        if (videoGenMode === 'omni-flash' || videoGenMode === 'omni-flash-1.2') {
          basePrompt += " Animate starting from the first reference image. Use the additional reference images provided to maintain strict visual consistency for the product appearance, character details, and location background.";
        }

        promptText = basePrompt;

        if (activeRefImg) {
          let base64 = '';
          const mimeType = 'image/jpeg';
          const blob = await fetchImageAsBlob(activeRefImg);
          base64 = await resizeImage(blob);
          imagePayload = { imageBytes: base64, mimeType };
        } else if (characterImg) {
          let base64 = '';
          const mimeType = 'image/jpeg';
          if (characterImg.url && characterImg.url.startsWith('http')) {
            const blob = await fetchImageAsBlob(characterImg.url);
            base64 = await resizeImage(blob);
          } else {
            base64 = await resizeImage(characterImg.file);
          }
          imagePayload = { imageBytes: base64, mimeType };
        }
      }
      updateGalleryItem(placeholderVideoId, { prompt: promptText.substring(0, 1000) });

      const engine = activeTab === 'talking-head' ? thEngine : videoGenMode;

      setVideoProgressMsg('✨ Creator Studio is preparing your video…');
      const resolvedAspectRatio = activeTab === 'talking-head' ? thAspectRatio : (aspectRatio === '1:1' ? '9:16' : aspectRatio as any);
      const rawDuration = targetDuration || (activeTab === 'talking-head' ? parseInt(thDuration) : parseInt(durationSeconds));
      const resolvedDuration = isFreeVideoEligible ? Math.min(10, rawDuration || 10) : rawDuration;
      const resolvedResolution = isFreeVideoEligible ? '720p' : videoResolution;
      const resolvedIncludeAudio = activeTab === 'talking-head' ? true : includeAudio;

      let imageToSend = '';
      if (imagePayload) {
        imageToSend = `data:${imagePayload.mimeType};base64,${imagePayload.imageBytes}`;
      }

      // Helper to resolve Asset objects or raw strings to Base64 data URLs on the client
      const resolveAssetToBase64 = async (asset: any) => {
        if (!asset) return null;
        try {
          if (typeof asset === 'string') {
            if (asset.startsWith('data:')) return asset;
            const blob = await fetchImageAsBlob(asset);
            const base64 = await resizeImage(blob);
            return `data:image/jpeg;base64,${base64}`;
          }
          if (asset.file) {
            const base64 = await resizeImage(asset.file);
            return `data:image/jpeg;base64,${base64}`;
          }
          if (asset.url) {
            if (asset.url.startsWith('data:')) return asset.url;
            const blob = await fetchImageAsBlob(asset.url);
            const base64 = await resizeImage(blob);
            return `data:image/jpeg;base64,${base64}`;
          }
        } catch (e) {
          console.warn('[UGC-OMNI] Reference resolution failed:', e);
        }
        return null;
      };

      const activeCharacterImg = activeTab === 'talking-head' ? thPersonImg : characterImg;
      const activeProductImg = activeTab === 'talking-head' ? thProductImg : productImg;
      const activeLocationImg = activeTab === 'talking-head' ? thLocationImg : locationImg;

      const currentScene = splitScenes[activeSplitTab];
      const customSceneRefs = splitScenes.length > 0
        ? (currentScene?.refImages || (currentScene?.refImage ? [currentScene.refImage] : []))
        : attachedRefImages;

      // Resolve reference images in parallel
      const resolvedList = await Promise.all([
        resolveAssetToBase64(activeCharacterImg),
        resolveAssetToBase64(activeProductImg),
        resolveAssetToBase64(activeLocationImg),
        ...customSceneRefs.map(ref => resolveAssetToBase64({ url: ref }))
      ]);

      const charBase64 = resolvedList[0];
      const prodBase64 = resolvedList[1];
      const locBase64 = resolvedList[2];
      const customB64s = resolvedList.slice(3);

      const allRefs = (customB64s.length > 0)
        ? [...customB64s, charBase64, prodBase64, locBase64].filter((val): val is string => !!val && val !== imageToSend)
        : [charBase64, prodBase64, locBase64].filter((val): val is string => !!val && val !== imageToSend);

      // Deduplicate references to prevent sending the same image twice
      const uniqueRefs = Array.from(new Set(allRefs));
      const refImagesList = uniqueRefs.map(url => ({ url }));

      const headers: any = { 'Content-Type': 'application/json' };
      const customKey = getApiKey();
      if (customKey) headers['x-admin-trial-key'] = customKey;

      let audioToSend = undefined;
      if (voiceSampleFile) {
        try {
          const b64 = await fileToBase64(voiceSampleFile);
          const mime = voiceSampleFile.type || 'audio/webm';
          const match = b64.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            audioToSend = `data:${match[1]};base64,${match[2]}`;
          } else {
            audioToSend = `data:${mime};base64,${b64}`;
          }
        } catch (e) {
          console.error('Failed to convert voice sample to base64', e);
        }
      }
      
      // Direct single-clip generation also obeys the selected camera treatment.
      if (activeTab !== 'podcast' && splitScenes.length === 0) {
        const directCameraPreset = getCameraPreset(selectedCameraPreset, false);
        promptText += ` CAMERA TREATMENT: ${directCameraPreset.label}. ${directCameraPreset.instruction}`;
      }

      // Remove <IMAGE_REF_x> tags since Omni Flash doesn't use this syntax
      const audioMixDirective = 'AUDIO MIX: Keep the supplied voice/dialogue continuous, clear, and foregrounded. Add subtle sound effects only when matched to visible actions; layer them underneath speech and lower them during words so no syllable is masked. Use only the supplied voice and relevant diegetic effects. NO MUSIC, score, melody, or beat.';
      const visualPromptForModel = promptText.replace(/<IMAGE_REF_\d+>/g, 'the reference image').trim();
      const maxVisualPromptChars = 3500 - audioMixDirective.length - 1;
      const cleanedMotionPrompt = `${visualPromptForModel.slice(0, Math.max(0, maxVisualPromptChars))} ${audioMixDirective}`;

      const isSeedance = videoGenMode === 'seedance-2.5' || videoGenMode === 'seedance-fast';

      if (isSeedance) {
        setVideoProgressMsg(
          videoGenMode === 'seedance-2.5'
            ? '✨ Directing cinematic video with Seedance 2.5 Pro...'
            : '⚡ Directing video with Seedance 2.0 Fast...'
        );

        const primarySeedanceFrame = imageToSend || (uniqueRefs.length > 0 ? uniqueRefs[0] : undefined);
        const seedancePayload = {
          engine: videoGenMode,
          provider: videoGenMode === 'seedance-2.5' ? 'higgsfield' : 'auto',
          prompt: cleanedMotionPrompt,
          first_frame_url: primarySeedanceFrame,
          firstFrame: primarySeedanceFrame,
          reference_image_urls: uniqueRefs,
          duration: resolvedDuration,
          aspectRatio: resolvedAspectRatio,
          resolution: videoResolution,
          userId: currentUserId,
          generateAudio: resolvedIncludeAudio,
          creditCost: unitCost,
          creditReason: spendReason
        };

        const sResp = await fetch(getApiUrl('/api/seedance/generate'), {
          method: 'POST',
          headers,
          body: JSON.stringify(seedancePayload)
        });

        const sData = await sResp.json();
        if (!sResp.ok) throw new Error(sData.error || 'Seedance generation request failed.');

        let finalVideoUrl = sData.videoUrl || sData.url;

        if (!finalVideoUrl && sData.requestId) {
          const taskId = sData.requestId;
          const startTime = Date.now();
          const maxPollMs = 25 * 60 * 1000; // 25 minutes maximum for cloud render
          let isDone = false;

          while (!isDone && (Date.now() - startTime) < maxPollMs) {
            await new Promise(r => setTimeout(r, 4000));
            const elapsedSec = Math.round((Date.now() - startTime) / 1000);
            setVideoProgressMsg(`🎬 Rendering ${videoGenMode === 'seedance-2.5' ? 'Seedance 2.5 Pro' : 'Seedance 2.0 Fast'} (${elapsedSec}s)...`);

            try {
              const pollRes = await fetch(
                getApiUrl(`/api/seedance/status/${taskId}?userId=${currentUserId}&aspectRatio=${resolvedAspectRatio}&engine=${sData.engine || videoGenMode}`)
              );
              if (!pollRes.ok) continue;

              const pollData = await pollRes.json();
              if (pollData.status === 'completed') {
                finalVideoUrl = pollData.url || pollData.videoUrl || pollData.resultUrl;
                isDone = true;
                break;
              } else if (pollData.status === 'failed') {
                throw new Error(pollData.error || pollData.message || 'Seedance generation failed.');
              }
            } catch (pErr: any) {
              const errMsg = pErr instanceof Error ? pErr.message : String(pErr || '');
              if (errMsg && !errMsg.includes('fetch') && !errMsg.includes('network') && (errMsg.includes('failed') || errMsg.includes('flagged'))) {
                throw pErr;
              }
              // Transient network interruption: continue polling without aborting
              console.warn('[UGC-POLL-NOTICE] Retrying status check...', errMsg);
            }
          }
        }

        if (!finalVideoUrl) throw new Error('Seedance generation timed out or returned no video URL.');

        setGeneratedVideo(finalVideoUrl);
        updateGalleryItem(placeholderVideoId, {
          url: finalVideoUrl,
          loading: false,
          prompt: promptText.substring(0, 1000)
        });
        setIsGeneratingVideo(false);
        setVideoProgressMsg('');
        showToast(`${videoGenMode === 'seedance-2.5' ? 'Seedance 2.5 Pro' : 'Seedance 2.0 Fast'} video generated successfully!`, 'success');
        return;
      }

      const resp = await fetch(getApiUrl('/api/omni-i2v'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          image: imageToSend || undefined,
          motionPrompt: cleanedMotionPrompt,
          duration: resolvedDuration,
          aspectRatio: resolvedAspectRatio,
          resolution: resolvedResolution,
          model: 'gemini-omni-1.2-flash',
          userId: currentUserId,
          generateAudio: resolvedIncludeAudio,
          creditReason: isFreeVideoEligible ? 'free_trial_sample_video' : 'veo_fast',
          freeTrialSample: isFreeVideoEligible,
          ref_images: refImagesList,
          audio: audioToSend
        })
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Creator Studio could not create your video. Please try again.');
      if (!data.videoUrl) throw new Error('Creator Studio could not create your video. Please try again.');

      setGeneratedVideo(data.videoUrl);
      updateGalleryItem(placeholderVideoId, {
        url: data.videoUrl,
        loading: false,
        prompt: promptText.substring(0, 1000)
      });
      if (currentUserId && currentUserId !== 'local_user' && currentUserId !== 'anon') {
        void useAppStore.getState().fetchBalance(currentUserId);
      }
      setIsGeneratingVideo(false);
      setVideoProgressMsg('');
      showToast('Your video is ready in Creator Studio.', 'success');
      return;
    } catch (e: any) {
      if (!isAdmin && !isGlobalAdmin) {
        if (isFreeVideoEligible) {
          resetFreeVideo(currentUserId);
          setFreeVideoActive(true);
        }
        refund(spendReason as any, unitCost as any);
      }
      const engineContext = videoGenMode.startsWith('seedance') ? 'seedance' : 'google-omni';
      handleApiError(e, engineContext);
      const displayError = sanitizeUserErrorMessage(e, engineContext);
      setVideoError(displayError);
      updateGalleryItem(placeholderVideoId, { loading: false, error: displayError });
    }
    setIsGeneratingVideo(false);
    setVideoProgressMsg('');
  };


  return { generateVideo };
}
