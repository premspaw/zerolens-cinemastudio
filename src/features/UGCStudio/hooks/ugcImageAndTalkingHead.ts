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
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';
import { cn } from '../../../lib/utils';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { calculateEngineCredits, getOmniFlashRatePerSec } from '../../../config/shortsConfig';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
import {
  isExternalUgcVideoEngine,
  getUgcVideoSpendReason,
  getUgcVideoEngineLabel,
  runUgcExternalVideoEngine,
} from '../utils/ugcExternalVideoEngines';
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


export function createUGCImageAndTalkingHeadActions(ctxRef: React.MutableRefObject<UGCInternalCtx>) {
  let lastUgcMediaGenerateAt = 0;
  const UGC_GENERATE_COOLDOWN_MS = 7000;
  const generateVideoWithMotionRef = async (sceneIdx: number) => {
    const {
      currentUserId, getApiKey, characterImg, productImg, locationImg, refVideoFile, refVideoDuration, setIsGeneratingMotionRef, productAnalysis, productDetails, showToast, handleApiError, aspectRatio, durationSeconds, videoResolution, addToGallery, updateGalleryItem, splitScenes, setSplitScenes, fetchImageAsBlob,
    } = ctxRef.current;
    if (!refVideoFile) {
      showToast('Upload a reference video in the sidebar first.', 'error');
      return;
    }
    const scene = splitScenes[sceneIdx];
    if (!scene) {
      showToast('Scene not found.', 'error');
      return;
    }
    setIsGeneratingMotionRef(true);
    const galleryId = `motion-match-${Date.now()}-${sceneIdx}`;
    addToGallery({ id: galleryId, type: 'video', url: '', loading: true, prompt: scene.dialog || scene.prompt });
    try {
      const sceneDurationSec = refVideoDuration && refVideoDuration > 0 ? refVideoDuration : (parseInt(durationSeconds as string, 10) || 8);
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

      // Build ref images array
      const refImages: { url: string }[] = [];
      const resolvedChar = await resolveAssetToBase64(characterImg);
      if (resolvedChar) refImages.push({ url: resolvedChar });

      const resolvedProd = await resolveAssetToBase64(productImg);
      if (resolvedProd) refImages.push({ url: resolvedProd });

      const resolvedLoc = await resolveAssetToBase64(locationImg);
      if (resolvedLoc) refImages.push({ url: resolvedLoc });

      // Append scene-specific custom reference images
      const sceneRefs = scene.refImages || (scene.refImage ? [scene.refImage] : []);
      const sceneRefTags: string[] = [];
      let currentRefIdx = refImages.length;
      for (const r of sceneRefs) {
        if (r) {
          const resolvedSceneRef = await resolveAssetToBase64(r);
          if (resolvedSceneRef && !refImages.some(img => img.url === resolvedSceneRef)) {
            refImages.push({ url: resolvedSceneRef });
            sceneRefTags.push(`<IMAGE_REF_${currentRefIdx++}>`);
          }
        }
      }

      let charIdx = 0;
      let productIdx = characterImg ? 1 : 0;
      let locationIdx = (characterImg ? 1 : 0) + (productImg ? 1 : 0);
      let motionPrompt = buildVideoRefPrompt({
        dialog: scene.dialog || '',
        sceneDurationSec,
        characterRefTag: characterImg ? `<IMAGE_REF_${charIdx}>` : '',
        productRefTag: productImg ? `<IMAGE_REF_${productIdx}>` : '',
        locationRefTag: locationImg ? `<IMAGE_REF_${locationIdx}>` : '',
        hasCharacterRef: !!characterImg,
        hasProductRef: !!productImg,
        hasLocationRef: !!locationImg,
        productDetails: productDetails || productAnalysis?.description || '',
        scenePrompt: scene.prompt || '',
      });

      if (sceneRefTags.length > 0) {
        motionPrompt += `\n\nADDITIONAL REFERENCE IMAGES:\nUse ${sceneRefTags.join(', ')} as style, object, or starting frame reference guidelines for the visual layout, B-roll assets, or specific scene content details.`;
      }

      // Convert refVideoFile to base64
      const videoBase64 = await fileToBase64(refVideoFile);
      const videoMimeType = refVideoFile.type || 'video/mp4';

      const apiKey = getApiKey();
      const body: any = {
        motionPrompt,
        task: 'edit',
        model: 'gemini-omni-1.2-flash',
        aspectRatio: '9:16',
        resolution: videoResolution,
        duration: sceneDurationSec,
        userId: currentUserId,
        image: `data:${videoMimeType};base64,${videoBase64}`,
        ref_images: refImages,
      };
      if (apiKey) body.apiKey = apiKey;

      const resp = await fetch(getApiUrl('/api/omni-i2v'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: resp.statusText }));
        throw new Error(err.error || `Server error ${resp.status}`);
      }
      const data = await resp.json();
      const videoUrl = data.videoUrl || data.url;
      if (!videoUrl) throw new Error('No video returned from server');
      updateGalleryItem(galleryId, { url: videoUrl, loading: false });
      // Also update the scene's refImage so the split panel shows the generated video
      setSplitScenes(prev => {
        const updated = [...prev];
        updated[sceneIdx] = { ...updated[sceneIdx], refImage: videoUrl };
        return updated;
      });
      showToast(`Scene ${sceneIdx + 1} motion-match complete!`, 'success');
    } catch (e: any) {
      updateGalleryItem(galleryId, { loading: false, error: e.message });
      handleApiError(e, 'Motion Match');
    } finally {
      setIsGeneratingMotionRef(false);
    }
  };



  const generateGeneralVideoPrompt = async (overrideScript?: string, cameraPresetIdArg?: string, demoPresetIdArg?: string) => {
    const {
      currentUserId, productImg, productDetails, userPrompt, script, scriptModel, setVideoPrompt, showToast, selectedVideoStyle, selectedSceneStyle, setIsGeneratingGeneralPrompt, selectedCameraPreset, selectedMultiShotPreset, ensureProductKnowledge, getMultimodalParts, buildMultiReferencePrompt,
    } = ctxRef.current;
    const cameraPresetId = cameraPresetIdArg ?? selectedCameraPreset;
    const demoPresetId = demoPresetIdArg ?? selectedMultiShotPreset;
    const dialogText = (overrideScript ?? script ?? userPrompt ?? '').trim();
    if (!dialogText && !productImg && !productDetails) return;
    setIsGeneratingGeneralPrompt(true);
    try {
      const productKnowledge = await ensureProductKnowledge();
      const effectiveProductDetails = productKnowledge?.details || productDetails || '';
      const recommendedCategory = productKnowledge?.analysis?.recommendedCategory || '';
      const resolvedPresetId = demoPresetId === 'auto'
        ? (!dialogText
            ? (recommendedCategory === 'asmr_skincare' || /serum|cream|skincare|lotion|cleanser|spf|cosmetic/i.test(effectiveProductDetails)
                ? 'asmr_skincare'
                : recommendedCategory === 'unboxing_hook' || /box|sealed|carton/i.test(effectiveProductDetails)
                  ? 'unboxing_hook'
                  : 'asmr_calm_sfx')
            : (recommendedCategory || 'auto'))
        : demoPresetId;

      const { parts, instructions, refMappings } = await getMultimodalParts(null);
      const isCalmSfxOnly = !dialogText || resolvedPresetId === 'asmr_skincare' || resolvedPresetId === 'asmr_calm_sfx' || cameraPresetId === 'asmr_calm_camera';
      const effectiveCameraId = cameraPresetId === 'auto' && isCalmSfxOnly
        ? (resolvedPresetId === 'unboxing_hook' ? 'unboxing_asmr' : resolvedPresetId === 'pov_product' ? 'pov_hands_on' : 'asmr_calm_camera')
        : cameraPresetId;
      const cameraPreset = getCameraPreset(effectiveCameraId, false);

      const aiPrompt = buildMultiReferencePrompt({
        dialog: dialogText,
        productDetails: effectiveProductDetails,
        selectedVideoStyle,
        VIDEO_STYLES,
        selectedSceneStyle,
        SCENE_STYLES,
        instructions,
        isOmni: scriptModel === 'omni',
        sceneIdx: 0,
        totalScenes: 1,
        refMappings,
        cameraDirection: `${cameraPreset.label}: ${cameraPreset.instruction}`,
        demoPresetId: resolvedPresetId,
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
        setVideoPrompt(newPrompt);
        showToast('🎯 Product-analyzed UGC prompt generated!', 'success');
      }
    } catch (e) {
      console.error('[generateGeneralVideoPrompt]', e);
      showToast('Failed to generate video prompt.', 'error');
    }
    setIsGeneratingGeneralPrompt(false);
  };




  const toggleSceneApproval = (index: number) => {
    const {
      scenes, setScenes,
    } = ctxRef.current;
    const sceneToApprove = scenes[index];
    if (!sceneToApprove) return;

    const isNowApproved = !sceneToApprove.isApproved;

    setScenes((prev: Scene[]) => {
      const newScenes = prev.map((s: Scene, i: number) => i === index ? { ...s, isApproved: isNowApproved } : s);

      // If we just approved the last scene and it's not scene 3, add a new one
      if (isNowApproved && index === newScenes.length - 1 && newScenes.length < 3) {
        newScenes.push({ id: (newScenes.length + 1).toString(), prompt: '', isApproved: false });
      }

      return newScenes;
    });
  };



  const transcribeAudio = async (file: File) => {
    const {
      currentUserId, setScript, handleApiError, setIsGeneratingScript,
    } = ctxRef.current;
    setIsGeneratingScript(true);
    try {
      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-4-hydrogen',
          userId: currentUserId,
          parts: [
            { inlineData: { mimeType: file.type || 'audio/mpeg', data: base64Audio } },
            { text: `Transcribe this audio exactly. Return ONLY the transcription text.` }
          ]
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Audio transcription failed');
      if (data.text) {
        setScript(String(data.text).trim());
      }
    } catch (e) {
      handleApiError(e, "Audio transcription");
    }
    setIsGeneratingScript(false);
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const {
      setAudioData, setAudioUrl, transcribeAudio,
    } = ctxRef.current;
    const file = e.target.files?.[0];
    if (!file) return;

    transcribeAudio(file);

    try {
      const base64Audio = await fileToBase64(file);
      setAudioData(base64Audio);
      setAudioUrl(URL.createObjectURL(file));
    } catch (e) {
      console.error("Audio preview setup failed", e);
    }
  };

  const generateImageSuggestions = async (imageUrl: string) => {
    const {
      currentUserId, setImageSuggestions, setIsGeneratingSuggestions, fetchImageAsBlob,
    } = ctxRef.current;
    if (!imageUrl) return;
    setIsGeneratingSuggestions(true);
    setImageSuggestions([]);
    try {
      let base64Data = '';
      let mimeType = 'image/png';

      if (imageUrl.startsWith('data:')) {
        base64Data = imageUrl.split(',')[1];
        mimeType = imageUrl.split(';')[0].split(':')[1];
      } else {
        const blob = await fetchImageAsBlob(imageUrl);
        mimeType = blob.type;
        base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
          reader.readAsDataURL(blob);
        });
      }

      const resp = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-4-hydrogen',
          userId: currentUserId,
          generationConfig: { responseMimeType: 'application/json' },
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType
              }
            },
            { text: "Analyze this image and provide 5 short, creative suggestions for how to change or refine this scene for a UGC (User Generated Content) ad. The suggestions should be concise (max 10 words each) and focus on different angles, actions, or environmental changes. IMPORTANT: If the product is clothing, ensure suggestions involve the creator WEARING it naturally. Format the output as a simple JSON array of strings." }
          ]
        })
      });

      const data = await resp.json().catch(() => ({}));
      const suggestions = safeJsonParse(data.text);
      setImageSuggestions(Array.isArray(suggestions) ? suggestions : []);
    } catch (err) {
      console.error("Failed to generate suggestions", err);
    }
    setIsGeneratingSuggestions(false);
  };

  const generateImage = async (overridePrompt?: string | React.MouseEvent | any): Promise<string> => {
    const {
      spend, refund, currentUserId, isGlobalAdmin, isAdmin, setActiveTab, getApiKey, getAI, characterImg, productImg, locationImg, styleRefImg, productDetails, showToast, handleApiError, imageStyle, aspectRatio, setGeneratedImg, setGeneratedVideo, activeProjectId, gallery, setGallery, setGalleryTab, addToGallery, updateGalleryItem, imgEngine, gpt2Quality, setIsGeneratingImage, setImageProgressMsg, generateImageSuggestions, getImageCost,
    } = ctxRef.current;
    if (!ensureSignedInOrRedirect({ isAdmin: isAdmin || isGlobalAdmin, returnTab: 'ugc' })) return '';
    const nowImg = Date.now();
    if (nowImg - lastUgcMediaGenerateAt < UGC_GENERATE_COOLDOWN_MS) {
      const remainingSec = Math.ceil((UGC_GENERATE_COOLDOWN_MS - (nowImg - lastUgcMediaGenerateAt)) / 1000);
      showToast(`Please wait ${remainingSec}s before starting another generation.`, 'info');
      return '';
    }
    lastUgcMediaGenerateAt = nowImg;
    const imgCost = getImageCost();
    const isFreeEligible = !isAdmin && !isGlobalAdmin && (imgEngine === 'nb2' || imgEngine === 'nb2-lite') && getFreeImagesRemaining(currentUserId) > 0;
    if (!isAdmin && !isGlobalAdmin) {
      if (isGptImageModel(imgEngine)) {
        showToast('ChatGPT Image is a Pro feature. Upgrade to unlock!', 'info');
        useAppStore.getState().setActiveTab('pricing');
        return '';
      }
      if (isFreeEligible) {
        consumeFreeImage(currentUserId);
        showToast(`🎁 Free Image Generated (${getFreeImagesRemaining(currentUserId)} free remaining)!`, 'success');
      } else {
        const spendRes = await spend('veo_fast', imgCost as any);
        if (!spendRes || !spendRes.success) {
          showToast(`Insufficient Credits: You need ${imgCost} Coins to generate an image.`, 'error');
          useAppStore.getState().setActiveTab('pricing');
          return '';
        }
      }
    }
    setIsGeneratingImage(true);
    setImageProgressMsg('Initializing Studio Camera...');
    setGalleryTab('all');
    // Add a loading placeholder immediately so gallery shows a spinner tile
    const placeholderImgId = `img-pending-${Date.now()}`;
    addToGallery({ id: placeholderImgId, type: 'image', url: '', loading: true });
    try {
      useAppStore.getState().addActiveGenerationJob({
        id: placeholderImgId,
        kind: 'ugc',
        sourceStudio: 'ugc',
        type: 'image',
        prompt: 'Creator Studio Image',
        engine: imgEngine || 'Nano Banana',
        aspectRatio: aspectRatio || '9:16',
        status: 'generating',
        startedAt: Date.now(),
      });
    } catch (_) { /* ignore */ }
    if (ctxRef.current.isMobile) ctxRef.current.setMobileTab?.('gallery');
    let generatedUrl = '';
    try {
      const clientApiKey = getApiKey();
      let ai = null;
      if (clientApiKey) {
        try { ai = getAI(); } catch (_) { ai = null; }
      }
      setImageProgressMsg('Calibrating Lighting & Style...');
      let contents: { text?: string; inlineData?: { mimeType: string; data: string } }[] = [];

      let stylePrompt = '';
      const frontFacing = 'SUBJECT FACING: The person looks straight and directly into the camera lens, full-frontal face, engaging eye contact.';
      const anatomyProportionsBlock = `ANATOMICAL PROPORTIONS & FRAMING (CRITICAL): Perfectly realistic, natural human anatomy. Standard head-to-shoulder and head-to-body proportions (head is naturally sized and proportional, NEVER enlarged, NEVER oversized, NOT a caricature or bobblehead). Upper-body / mid-torso framing with comfortable breathing room above the head and across the shoulders. Natural perspective, zero wide-angle distortion, zero fisheye distortion.`;

      if (imageStyle === 'ultra-realistic') {
        stylePrompt = `${frontFacing} ${anatomyProportionsBlock} Ultra-realistic raw photo, natural balanced human appearance, authentic and imperfect, sharp focus across subject, natural ambient lighting, authentic skin textures and micro-details, 8K resolution, natural environment.`;
      } else if (imageStyle === 'iphone') {
        stylePrompt = `${frontFacing} ${anatomyProportionsBlock} POV natural photo shot on iPhone 15. Natural upper-body framing, balanced natural human proportions (no wide-angle head distortion), casual spontaneous social media aesthetic, authentic natural lighting, genuine UGC creator look.`;
      } else if (imageStyle === 'short') {
        stylePrompt = `${frontFacing} ${anatomyProportionsBlock} Quick casual snapshot style, natural human anatomy and proportions, candid, everyday lighting, highly relatable, standard portrait perspective.`;
      } else if (imageStyle === 'normal') {
        stylePrompt = `${frontFacing} ${anatomyProportionsBlock} Standard digital photography, realistic natural human proportions and head-to-torso balance, clear and well-lit, balanced colors, flattering and authentic social media aesthetic.`;
      } else {
        stylePrompt = `${frontFacing} ${anatomyProportionsBlock} Cinematic portrait photography, natural human proportions, polished commercial look, authentic skin textures, professional UGC aesthetic, 8K resolution.`;
      }

      // If overridePrompt is a string, wrap it. Otherwise use the default.
      const isStringOverride = typeof overridePrompt === 'string' && overridePrompt.trim().length > 0;
      const locationContext = locationImg ? ` The scene takes place in the location shown in the reference location image — replicate its background, environment, and lighting atmosphere closely.` : '';
      const promptText = isStringOverride
        ? `A professional UGC photo capturing this specific scene: ${overridePrompt}. If the product is clothing, the creator MUST be wearing it naturally. DO NOT show them holding the clothes.${locationContext} Artistic Style: ${stylePrompt}`
        : `A UGC style photo of a creator wearing and showcasing this product: ${productDetails}. 
      CRITICAL: If the product is clothing/apparel, the creator MUST be wearing it naturally. DO NOT show them holding the clothes in their hands.
      The creator looks directly at the camera, engaging the viewer.${locationContext}
      Style instructions: ${stylePrompt} `;

      // Assemble content parts to shape the final image
      if (characterImg) {
        contents.push(await fileToGenerativePart(characterImg.file));
      }

      if (productImg) {
        setImageProgressMsg('Analyzing Product DNA...');
        contents.push(await fileToGenerativePart(productImg.file));
      }

      if (locationImg) {
        setImageProgressMsg('Reading Location Reference...');
        contents.push(await fileToGenerativePart(locationImg.file));
      }

      setImageProgressMsg('Synthesizing UGC Frame...');

      const hasChar = !!characterImg;
      const hasProd = !!productImg;
      const hasLoc = !!locationImg;
      let promptInstructions = '';

      const faceLockInstructions = hasChar
        ? ` Preserve every facial feature exactly — bone structure, eye shape, skin tone, nose, lips, natural asymmetry, and exact head-to-shoulder anatomical proportions. Ultra-realistic skin: visible pores, subtle texture, no airbrushing, no beauty filter. This is a real person — do not idealize or alter.`
        : '';

      const skinRealismBlock = `SKIN REALISM (critical): Ultra-realistic human skin — visible pores, natural texture, subtle imperfections, micro-hair detail. NO airbrushed or plastic skin. NO beauty filter. Skin must look like an unedited photo of a real person. Natural realistic head-to-body proportions.`;

      const photoQualityBlock = imageStyle === 'cinematic'
        ? `Shot on Sony A7 IV, dramatic natural light, cinematic color grade, natural perspective, shallow depth of field on background only.`
        : `Shot on iPhone, natural ambient light, imperfect raw quality, slightly handling movement, no studio polish, real-life moment feel, 2K resolution.`;

      if (hasChar && hasProd && hasLoc) {
        promptInstructions = `One seamless photograph. 
        Subject: the person from the first reference image — ${faceLockInstructions}
        They are naturally wearing or using the product from the second reference image, integrated as if they own it.
        Environment: the background, lighting, and atmosphere from the third reference image — replicated exactly.
        Scene: ${promptText}.
        ${skinRealismBlock}
        ${photoQualityBlock}
        No collage. No split-screen. One photo.`;
      } else if (hasChar && hasProd) {
        promptInstructions = `One seamless photograph of this specific person using this specific product.
        Person: match the face, skin tone, hair, and body from the first reference image exactly.${faceLockInstructions}
        Product: integrated naturally — worn, held, or used as fits the scene. Matches the product reference exactly.
        Scene: ${promptText}.
        ${skinRealismBlock}
        ${photoQualityBlock}
        No collage. No split-screen. One photo.`;
      } else if (hasChar && hasLoc) {
        promptInstructions = `One photograph of this person inside this specific environment.
        Person: face, skin, hair match the reference image exactly.${faceLockInstructions}
        Location: background, lighting, and atmosphere replicated from the reference — the person belongs in this space naturally.
        Scene: ${promptText}.
        ${skinRealismBlock}
        ${photoQualityBlock}
        One photo.`;
      } else if (hasProd && hasLoc) {
        promptInstructions = `One photograph of a creator using this product inside this specific location.
        Product: appears exactly as in the reference — same shape, color, branding, texture.
        Location: background and lighting match the reference environment exactly.
        Scene: ${promptText}.
        ${skinRealismBlock}
        ${photoQualityBlock}
        One photo.`;
      } else if (hasChar) {
        promptInstructions = `One photograph of this specific person.
        Face and appearance: match the reference image exactly.${faceLockInstructions}
        Scene: ${promptText}.
        ${skinRealismBlock}
        ${photoQualityBlock}`;
      } else if (hasProd) {
        promptInstructions = `One photograph of a creator using this product.
        Product: matches the reference exactly — same design, color, texture, branding.
        Scene: ${promptText}.
        ${skinRealismBlock}
        ${photoQualityBlock}`;
      } else if (hasLoc) {
        promptInstructions = `One photograph of a creator inside this specific location.
        Environment: background and lighting replicated from the reference exactly.
        Scene: ${promptText}.
        ${skinRealismBlock}
        ${photoQualityBlock}`;
      } else {
        promptInstructions = `One photograph of a UGC creator.
        Scene: ${promptText}.
        ${skinRealismBlock}
        ${photoQualityBlock}`;
      }

      contents.push({ text: promptInstructions });

      const isGptModel = imgEngine.startsWith('gpt') || imgEngine.includes('sunburst') || imgEngine.includes('flare') || imgEngine === 'nano_banana' || imgEngine === 'nano-banana-pro';

      if (isGptModel) {
        setImageProgressMsg('Processing Reference Assets...');
        const refImages: string[] = [];
        const readFileAsBase64 = (f: File): Promise<string> =>
          new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = ev => resolve(ev.target?.result as string);
            reader.readAsDataURL(f);
          });

        if (characterImg?.file) refImages.push(await readFileAsBase64(characterImg.file));
        if (productImg?.file) refImages.push(await readFileAsBase64(productImg.file));
        if (locationImg?.file) refImages.push(await readFileAsBase64(locationImg.file));

        const targetModel =
          imgEngine === 'gpt-image-2.6-sunburst' || imgEngine === 'gpt-image-2.5-sunburst'
            ? 'gpt-image-2.6-sunburst'
            : imgEngine === 'gpt-image-2.6-flare' || imgEngine === 'gpt-image-2.5-flare'
            ? 'gpt-image-2.6-flare'
            : imgEngine === 'gpt2'
            ? 'gpt-image-2'
            : imgEngine === 'nano_banana'
            ? 'nano-banana-pro'
            : 'gpt-image-2.6-sunburst';

        setImageProgressMsg(`Synthesizing Frame with ${targetModel}...`);

        const gptRes = await fetch(getApiUrl('/api/generate-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: targetModel,
            prompt: promptInstructions,
            aspect_ratio: aspectRatio,
            aspectRatio,
            quality: gpt2Quality || 'auto',
            size: aspectRatio === '16:9' ? '1536x1024' : aspectRatio === '1:1' ? '1024x1024' : '1024x1536',
            userId: currentUserId,
            folder: activeProjectId || 'default',
            projectId: activeProjectId || 'default',
            creditReason: 'veo_fast',
            referenceImages: refImages,
            ...(refImages[0] && { image: refImages[0] }),
            ...(refImages[1] && { secondImage: refImages[1] })
          }),
        });

        if (!gptRes.ok) {
          const errData = await gptRes.json().catch(() => ({}));
          throw new Error(errData.error || errData.message || `Server error: ${gptRes.status}`);
        }

        const gptData = await gptRes.json();
        const url = gptData.url || gptData.imageUrl;
        if (url) {
          generatedUrl = url;
          setImageProgressMsg('Finalizing Frame...');
          setGeneratedImg(url);
          setGeneratedVideo('');
          updateGalleryItem(placeholderImgId, { url, loading: false });
          generateImageSuggestions(url);
        } else if (gptData.jobId) {
          setImageProgressMsg('Queued in BullMQ — rendering frame...');
          const pollUrl = getApiUrl(`/api/job-status/${gptData.jobId}`);
          let attempts = 0;
          while (attempts < 45) {
            await new Promise(r => setTimeout(r, 3000));
            attempts++;
            const pollRes = await fetch(pollUrl);
            if (!pollRes.ok) continue;
            const pollData = await pollRes.json();
            const jobState = String(pollData.state || pollData.status || '').toLowerCase();
            if ((jobState === 'completed' || jobState === 'done') && (pollData.imageUrl || pollData.url)) {
              const finalUrl = pollData.imageUrl || pollData.url;
              generatedUrl = finalUrl;
              setGeneratedImg(finalUrl);
              setGeneratedVideo('');
              updateGalleryItem(placeholderImgId, { url: finalUrl, loading: false });
              generateImageSuggestions(finalUrl);
              break;
            }
            if (jobState === 'failed' || jobState === 'error') {
              throw new Error(`Queue job failed: ${pollData.error || 'Unknown'}`);
            }
          }
        }
      } else {
        // Always route NB2 / NB2-Lite / NB2-Open through backend (/api/generate-image: Vertex AI PRIMARY -> AI Studio fallback)
        const modelName =
          imgEngine === 'nb2-lite'
            ? 'nano-banana-2-lite'
            : imgEngine === 'nb2-open'
            ? 'nano-banana-2-open'
            : 'gemini-nano-banana-3';
        setImageProgressMsg('Processing Reference Assets...');
        const refImages: string[] = [];
        const readFileAsBase64 = (f: File): Promise<string> =>
          new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = ev => resolve(ev.target?.result as string);
            reader.readAsDataURL(f);
          });

        if (characterImg?.file) refImages.push(await readFileAsBase64(characterImg.file));
        if (productImg?.file) refImages.push(await readFileAsBase64(productImg.file));
        if (locationImg?.file) refImages.push(await readFileAsBase64(locationImg.file));
        if (styleRefImg?.file) refImages.push(await readFileAsBase64(styleRefImg.file));

        setImageProgressMsg(`Synthesizing Frame with ${modelName}...`);

        const gptRes = await fetch(getApiUrl('/api/generate-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelName,
            prompt: promptInstructions,
            aspect_ratio: aspectRatio,
            aspectRatio,
            quality: 'auto',
            imageSize: '1K',
            size: aspectRatio === '16:9' ? '1536x1024' : aspectRatio === '1:1' ? '1024x1024' : '1024x1536',
            userId: currentUserId,
            folder: activeProjectId || 'default',
            projectId: activeProjectId || 'default',
            creditReason: 'veo_fast',
            referenceImages: refImages,
            ...(refImages[0] && { image: refImages[0] }),
            ...(refImages[1] && { secondImage: refImages[1] })
          }),
        });

        if (!gptRes.ok) {
          const errData = await gptRes.json().catch(() => ({}));
          throw new Error(errData.error || errData.message || `Server error: ${gptRes.status}`);
        }

        const gptData = await gptRes.json();
        const url = gptData.url || gptData.imageUrl;
        if (url) {
          generatedUrl = url;
          setImageProgressMsg('Finalizing Frame...');
          setGeneratedImg(url);
          setGeneratedVideo('');
          updateGalleryItem(placeholderImgId, { url, loading: false });
          generateImageSuggestions(url);
        } else if (gptData.jobId) {
          setImageProgressMsg('Queued in BullMQ — rendering frame...');
          const pollUrl = getApiUrl(`/api/job-status/${gptData.jobId}`);
          let attempts = 0;
          while (attempts < 45) {
            await new Promise(r => setTimeout(r, 3000));
            attempts++;
            const pollRes = await fetch(pollUrl);
            if (!pollRes.ok) continue;
            const pollData = await pollRes.json();
            const jobState = String(pollData.state || pollData.status || '').toLowerCase();
            if ((jobState === 'completed' || jobState === 'done') && (pollData.imageUrl || pollData.url)) {
              const finalUrl = pollData.imageUrl || pollData.url;
              generatedUrl = finalUrl;
              setGeneratedImg(finalUrl);
              setGeneratedVideo('');
              updateGalleryItem(placeholderImgId, { url: finalUrl, loading: false });
              generateImageSuggestions(finalUrl);
              break;
            }
            if (jobState === 'failed' || jobState === 'error') {
              throw new Error(`Queue job failed: ${pollData.error || 'Unknown'}`);
            }
          }
        }
      }
    } catch (e) {
      console.timeEnd('[NB2 generateImage] API call duration');
      if (!isAdmin && !isGlobalAdmin) refund('veo_fast', imgCost as any);
      handleApiError(e, "Image generation");
      // Remove the loading placeholder on error
      setGallery(prev => prev.filter(item => item.id !== placeholderImgId));
    }
    try { useAppStore.getState().removeActiveGenerationJob(placeholderImgId); } catch (_) { /* ignore */ }
    setIsGeneratingImage(false);
    return generatedUrl;
  };


  const generateTalkingHeadImage = async () => {
    const {
      spend, refund, currentUserId, isGlobalAdmin, isAdmin, setActiveTab, getAI, thPersonImg, thProductImg, thLocationImg, script, showToast, handleApiError, setThGeneratedImg, setThGeneratedVideo, setThIsGeneratingImg, aspectRatio, addToGallery, updateGalleryItem, imgEngine, thSpokespersonGender, thSpokespersonRegion, thSpokespersonAge, thSpokespersonOutfit, thSpokespersonPose, thSpokespersonShotType, styleRefImg, getImageCost,
    } = ctxRef.current;
    if (!ensureSignedInOrRedirect({ isAdmin: isAdmin || isGlobalAdmin, returnTab: 'ugc' })) return;
    const imgCost = getImageCost();
    const isFreeEligible = !isAdmin && !isGlobalAdmin && (imgEngine === 'nb2' || imgEngine === 'nb2-lite') && getFreeImagesRemaining(currentUserId) > 0;
    if (!isAdmin && !isGlobalAdmin) {
      if (isGptImageModel(imgEngine)) {
        showToast('ChatGPT Image is a Pro feature. Upgrade to unlock!', 'info');
        useAppStore.getState().setActiveTab('pricing');
        return;
      }
      if (isFreeEligible) {
        consumeFreeImage(currentUserId);
        showToast(`🎁 Free Image Generated (${getFreeImagesRemaining(currentUserId)} free remaining)!`, 'success');
      } else {
        const spendRes = await spend('veo_fast', imgCost as any);
        if (!spendRes || !spendRes.success) {
          showToast(`Insufficient Credits: You need ${imgCost} Coins to generate reference image.`, 'error');
          useAppStore.getState().setActiveTab('pricing');
          return;
        }
      }
    }
    setThIsGeneratingImg(true);
    setThGeneratedImg('');
    setThGeneratedVideo('');
    showToast('Directing your AI Spokesperson...', 'info');

    const placeholderImgId = `img-pending-${Date.now()}`;
    addToGallery({ id: placeholderImgId, type: 'image', url: '', loading: true });
    try {
      useAppStore.getState().addActiveGenerationJob({
        id: placeholderImgId,
        kind: 'ugc',
        sourceStudio: 'ugc',
        type: 'image',
        prompt: 'Creator Studio Image',
        engine: imgEngine || 'Nano Banana',
        aspectRatio: aspectRatio || '9:16',
        status: 'generating',
        startedAt: Date.now(),
      });
    } catch (_) { /* ignore */ }
    if (ctxRef.current.isMobile) ctxRef.current.setMobileTab?.('gallery');

    try {
      const readFileAsDataUrl = (f: File): Promise<string> =>
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = ev => resolve(ev.target?.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(f);
        });

      const refImages: string[] = [];

      // Add person image if uploaded
      if (thPersonImg?.file) refImages.push(await readFileAsDataUrl(thPersonImg.file));
      // Add product image ONLY if provided by user
      if (thProductImg?.file) refImages.push(await readFileAsDataUrl(thProductImg.file));
      // Add location image if provided
      if (thLocationImg?.file) refImages.push(await readFileAsDataUrl(thLocationImg.file));

      let promptInstructions = '';
      const thAnatomyProportions = `ANATOMICAL PROPORTIONS & FRAMING (CRITICAL): Perfectly realistic, anatomically correct human proportions. Standard natural head-to-shoulder and head-to-torso ratio (head is natural and proportional to body, NEVER enlarged, NEVER oversized, NOT a bobblehead). Upper-body / mid-torso framing with comfortable breathing room above the head and across the shoulders. Natural perspective, zero wide-angle distortion, zero fisheye distortion.`;

      if (thPersonImg) {
        if (thProductImg && thLocationImg) {
          promptInstructions = `Images: PERSON, PRODUCT, LOCATION. ${thAnatomyProportions} Generate ONE photorealistic upper-body portrait photo of this person holding or using the product, placed inside the location environment. Match the person's likeness and exact natural proportions. The person faces directly at camera with a confident, engaging expression — ready to deliver a brand message. Natural lighting, sharp focus on face. 9:16 portrait format. No collage.`;
        } else if (thProductImg) {
          promptInstructions = `Images: PERSON, PRODUCT. ${thAnatomyProportions} Generate ONE photorealistic upper-body portrait photo of this person holding or showcasing the product. Match the person's likeness and natural proportions. They face directly at camera, confident and engaging. Professional UGC lighting, 9:16 portrait format. No collage.`;
        } else if (thLocationImg) {
          promptInstructions = `Images: PERSON, LOCATION. ${thAnatomyProportions} Generate ONE photorealistic upper-body portrait photo of this person placed inside the location environment. Match natural anatomical proportions. They face camera confidently, ready to speak. Match the location lighting and atmosphere. Hands relaxed at sides. DO NOT add or show any product, bottle, box, container, or object in their hands. Person is NOT holding any product. 9:16 portrait format. No collage.`;
        } else {
          promptInstructions = `Images: PERSON. ${thAnatomyProportions} Generate ONE photorealistic upper-body portrait photo of this person facing the camera directly, mid-torso framing with natural head-to-shoulder ratio, confident and engaging expression, professional studio/indoor UGC lighting, clean background, 9:16 portrait format. Hands relaxed at sides. DO NOT add or show any product, bottle, package, container, or object in their hands. The person MUST NOT hold any product or item. No collage.`;
        }
      } else {
        // Person photo is empty -> Generate AI spokesperson according to user prompt options!
        const genderText = thSpokespersonGender === 'female' ? 'female' : 'male';
        const regionTextMap: Record<string, string> = {
          'south-indian': 'South Indian',
          'north-indian': 'North Indian',
          'pan-indian': 'Indian',
          'english-british': 'British/English',
          'american-global': 'American',
          'french-european': 'French/European',
          'east-asian': 'East Asian',
          'middle-eastern': 'Middle Eastern',
          'latino': 'Latino/Latina',
        };
        const regionText = regionTextMap[thSpokespersonRegion] || 'Indian';
        const ageText = thSpokespersonAge === '20-25' ? 'young 20-25 year old' : thSpokespersonAge === '35-45' ? 'mature 35-45 year old' : '25-35 year old';
        const outfitText = thSpokespersonOutfit.trim() ? `, wearing ${thSpokespersonOutfit.trim()}` : '';
        const poseText = thSpokespersonPose.trim() ? `. Pose/expression: ${thSpokespersonPose.trim()}.` : '';
        // Add style reference image if provided
        if (styleRefImg?.file) refImages.push(await readFileAsDataUrl(styleRefImg.file));
        const styleRefNote = styleRefImg ? ' Match the artistic style, lighting mood, and color palette from the style reference image.' : '';

        if (thSpokespersonShotType === 'character-sheet') {
          promptInstructions = `Character reference sheet of a single consistent ${regionText} ${ageText} ${genderText} creator${outfitText}, presented on a pure clean neutral grey background, 3 vertical panels: Column 1 upper-body portrait facing camera with natural head-to-body proportions, Column 2 full-body front pose, Column 3 3/4 side profile view. Identical facial identity across all panels.${poseText}${styleRefNote}`;
        } else if (thProductImg && thLocationImg) {
          promptInstructions = `Images: PRODUCT, LOCATION${styleRefImg ? ', STYLE_REF' : ''}. ${thAnatomyProportions} Generate ONE photorealistic upper-body portrait photo of an attractive ${regionText} ${ageText} ${genderText} content creator / spokesperson${outfitText} holding or using the product, placed inside the location environment. They face directly at camera with a confident, engaging expression. Natural studio lighting, sharp focus on face. 9:16 portrait format.${poseText}${styleRefNote} No collage.`;
        } else if (thProductImg) {
          promptInstructions = `Images: PRODUCT${styleRefImg ? ', STYLE_REF' : ''}. ${thAnatomyProportions} Generate ONE photorealistic upper-body portrait photo of an attractive ${regionText} ${ageText} ${genderText} content creator / spokesperson${outfitText} holding or showcasing the product. They face directly at camera, confident and engaging. Professional UGC lighting, 9:16 portrait format.${poseText}${styleRefNote} No collage.`;
        } else if (thLocationImg) {
          promptInstructions = `Images: LOCATION${styleRefImg ? ', STYLE_REF' : ''}. ${thAnatomyProportions} Generate ONE photorealistic upper-body portrait photo of an attractive ${regionText} ${ageText} ${genderText} content creator / spokesperson${outfitText} placed inside the location environment. They face camera confidently, ready to speak. Match the location lighting and atmosphere. Hands relaxed at sides. DO NOT add or show any product, bottle, box, container, or object in their hands. Person is NOT holding any product. 9:16 portrait format.${poseText}${styleRefNote} No collage.`;
        } else {
          promptInstructions = `Generate ONE photorealistic upper-body portrait photo of an attractive ${regionText} ${ageText} ${genderText} content creator / spokesperson${outfitText}, ${thAnatomyProportions} upper-body mid-torso framing, facing camera directly with a warm, confident, engaging expression. Professional studio/indoor UGC lighting, clean background, 9:16 portrait format. Hands relaxed at sides. DO NOT add or show any product, bottle, package, container, or object in their hands. The person MUST NOT hold any product or item.${poseText}${styleRefNote} No collage.`;
        }
      }
      promptInstructions += ` Style: Ultra-realistic 8k resolution, natural human proportions and head-to-shoulder ratio, natural skin texture with micro pores, photorealistic skin tone falloff, sharp facial details, crisp tack-sharp focus on eyes, raw unedited iPhone camera aesthetic, zero plastic airbrushing.`;

      const targetModel = imgEngine === 'nb2-lite' ? 'nano-banana-2-lite' : 'gemini-nano-banana-3';
      const resp = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: targetModel,
          prompt: promptInstructions,
          aspect_ratio: '9:16',
          aspectRatio: '9:16',
          imageSize: '1K',
          userId: currentUserId,
          folder: 'talking-head',
          creditReason: 'talking_head_image',
          referenceImages: refImages,
          ...(refImages[0] && { image: refImages[0] }),
          ...(refImages[1] && { secondImage: refImages[1] }),
        }),
      });

      const data = await resp.json().catch(() => ({}));
      let finalUrl = data.url || data.imageUrl || '';
      if (!finalUrl && resp.ok && data.jobId) {
        const pollUrl = getApiUrl(`/api/job-status/${data.jobId}`);
        for (let attempt = 0; attempt < 45; attempt++) {
          await new Promise(r => setTimeout(r, 3000));
          const pollRes = await fetch(pollUrl);
          if (!pollRes.ok) continue;
          const pollData = await pollRes.json();
          const jobState = String(pollData.state || pollData.status || '').toLowerCase();
          if ((jobState === 'completed' || jobState === 'done') && (pollData.imageUrl || pollData.url)) {
            finalUrl = pollData.imageUrl || pollData.url;
            break;
          }
          if (jobState === 'failed' || jobState === 'error') {
            throw new Error(pollData.error || 'Talking Head queue job failed.');
          }
        }
      }
      if (!resp.ok || !finalUrl) {
        throw new Error(data.error || data.message || `Talking Head generation failed (${resp.status})`);
      }

      setThGeneratedImg(finalUrl);
      updateGalleryItem(placeholderImgId, { url: finalUrl, loading: false, prompt: promptInstructions });
      showToast('AI Spokesperson ready!', 'success');
    } catch (e) {
      if (!isAdmin && !isGlobalAdmin) refund('veo_fast', imgCost as any);
      updateGalleryItem(placeholderImgId, { loading: false, url: '' });
      handleApiError(e, 'Talking Head image generation');
    }
    setThIsGeneratingImg(false);
  };

  // ── TALKING HEAD — generate video from image + script ────────────────────
  const generateTalkingHeadVideo = async () => {
    const {
      spend, refund, currentUserId, isGlobalAdmin, isAdmin, setActiveTab, getApiKey, thProductImg, script, showToast, handleApiError, voice, thGeneratedImg, setThGeneratedVideo, thScript, thEngine, thAnimation, setThIsGeneratingVideo, setThVideoProgress, thDuration, thAspectRatio, voiceSampleFile, aspectRatio, videoResolution, addToGallery, updateGalleryItem, setFreeVideoActive, fetchImageAsBlob, getCurrentCost,
    } = ctxRef.current;
    if (!ensureSignedInOrRedirect({ isAdmin: isAdmin || isGlobalAdmin, returnTab: 'ugc' })) return;
    if (!thGeneratedImg) { showToast('Generate the reference image first.', 'error'); return; }
    if (!thScript.trim()) { showToast('Add a script / hook for the talking head.', 'error'); return; }
    const nowTh = Date.now();
    if (nowTh - lastUgcMediaGenerateAt < UGC_GENERATE_COOLDOWN_MS) {
      const remainingSec = Math.ceil((UGC_GENERATE_COOLDOWN_MS - (nowTh - lastUgcMediaGenerateAt)) / 1000);
      showToast(`Please wait ${remainingSec}s before starting another generation.`, 'info');
      return;
    }
    lastUgcMediaGenerateAt = nowTh;

    const unitCost = getCurrentCost(false);
    const thSpendReason = getUgcVideoSpendReason(thEngine);
    const isFreeVideoEligible =
      !isAdmin &&
      !isGlobalAdmin &&
      hasFreeVideoAvailable(currentUserId, ctxRef.current.userProfile) &&
      !isExternalUgcVideoEngine(thEngine);
    if (!isAdmin && !isGlobalAdmin) {
      if (isFreeVideoEligible) {
        consumeFreeVideo(currentUserId);
        setFreeVideoActive(false);
        showToast('🎁 Free 10s UGC Video Trial Active! Enjoy your free render without any credit deduction.', 'success');
      } else {
        const spendRes = await spend(thSpendReason as any, unitCost as any);
        if (!spendRes || !spendRes.success) {
          showToast(`Insufficient Credits: You need ${unitCost} Coins to generate video.`, 'error');
          useAppStore.getState().setActiveTab('pricing');
          return;
        }
      }
    }

    setThIsGeneratingVideo(true);
    setThVideoProgress('Initializing Talking Head Engine…');
    setThGeneratedVideo('');
    const placeholderThVideoId = `vid-pending-${Date.now()}`;
    addToGallery({ id: placeholderThVideoId, type: 'video', url: '', loading: true });
    try {
      useAppStore.getState().addActiveGenerationJob({
        id: placeholderThVideoId,
        kind: 'ugc',
        sourceStudio: 'ugc',
        type: 'video',
        prompt: thScript.trim().slice(0, 200) || 'Talking Head Video',
        engine: thEngine || 'Creator Studio',
        aspectRatio: thAspectRatio || '9:16',
        status: 'generating',
        startedAt: Date.now(),
      });
    } catch (_) { /* ignore */ }
    if (ctxRef.current.isMobile) ctxRef.current.setMobileTab?.('gallery');

    try {
      let imagePayload: { imageBytes: string; mimeType: string } | undefined;
      try {
        const imgBlob = await fetchImageAsBlob(thGeneratedImg);
        const base64 = await resizeImage(imgBlob);
        imagePayload = { imageBytes: base64, mimeType: 'image/jpeg' };
      } catch { /* no ref image — generate from prompt only */ }

      let animationPrompt = '';
      if (thAnimation && thAnimation !== 'none') {
        const readableAnimation = thAnimation.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase());
        if (thAnimation === 'auto') {
          animationPrompt = ' Also add dynamic, contextual motion graphics and UI overlays that fit the topic of the script (e.g. if medical, use clean aesthetic cards; if coaching, use engaging text pop-ups). Keep it highly realistic and natural, not complicated.';
        } else {
          animationPrompt = ` Also integrate high-quality, contextual ${readableAnimation} animations that match the script's theme and subject matter perfectly. Keep it highly realistic and natural, not complicated.`;
        }
      }

      let productConstraint = '';
      if (!thProductImg) {
        productConstraint = ' DO NOT show or generate any product, bottle, box, container, or object in hands. The spokesperson is speaking naturally to the camera with empty hands relaxed or gesturing naturally.';
      }

      const talkingPrompt = `A confident creator looks directly into the camera and delivers this message with natural, expressive lip sync: "${thScript.trim().substring(0, 400)}". They speak clearly, with hook energy — engaging the viewer from the first frame. Realistic facial movements, natural blinks, slight head movement. Shot in ${thAspectRatio} portrait. Cinematic UGC style.${imagePayload ? ' Animate from the reference image — keep face, background and outfit consistent.' : ''}${productConstraint}${animationPrompt}`;

      updateGalleryItem(placeholderThVideoId, { prompt: talkingPrompt.substring(0, 1000) });

      setThVideoProgress('✨ Directing your video scene...');

      try {
        setThVideoProgress('🔥 Creating your talking-head video...');
        const headers: any = { 'Content-Type': 'application/json' };
        const customKey = getApiKey();
        if (customKey) headers['x-admin-trial-key'] = customKey;

        let imageToSend = '';
        if (imagePayload) {
          imageToSend = `data:${imagePayload.mimeType};base64,${imagePayload.imageBytes}`;
        } else if (thGeneratedImg) {
          imageToSend = thGeneratedImg;
        }

        let audioToSend = undefined;
        if (voiceSampleFile) {
          try {
            const b64 = await fileToBase64(voiceSampleFile);
            const mime = voiceSampleFile.type || 'audio/mp3';
            audioToSend = `data:${mime};base64,${b64}`;
          } catch (e) { console.error('Failed to encode voice sample', e); }
        }

        if (isExternalUgcVideoEngine(thEngine)) {
          const extVideoUrl = await runUgcExternalVideoEngine({
            engine: thEngine,
            prompt: talkingPrompt,
            firstFrame: imageToSend || undefined,
            referenceImages: imageToSend ? [imageToSend] : [],
            referenceAudios: audioToSend ? [audioToSend] : [],
            duration: parseInt(thDuration) || 10,
            aspectRatio: thAspectRatio,
            resolution: videoResolution || '720p',
            userId: currentUserId,
            generateAudio: true,
            creditCost: unitCost,
            headers,
            onProgress: setThVideoProgress,
          });
          setThGeneratedVideo(extVideoUrl);
          updateGalleryItem(placeholderThVideoId, {
            url: extVideoUrl,
            loading: false,
            prompt: talkingPrompt.substring(0, 1000)
          });
          setThIsGeneratingVideo(false);
          setThVideoProgress('');
          showToast(`${getUgcVideoEngineLabel(thEngine)} Talking Head video ready!`, 'success');
          return;
        }

        const resp = await fetch(getApiUrl('/api/omni-i2v'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            image: imageToSend || undefined,
            audio: audioToSend,
            motionPrompt: talkingPrompt,
            duration: isFreeVideoEligible ? Math.min(10, parseInt(thDuration) || 10) : parseInt(thDuration),
            aspectRatio: thAspectRatio,
            resolution: isFreeVideoEligible ? '720p' : videoResolution,
            model: 'gemini-omni-1.2-flash',
            userId: currentUserId,
            generateAudio: true,
            creditReason: isFreeVideoEligible ? 'free_trial_sample_video' : 'veo_fast',
            freeTrialSample: isFreeVideoEligible
          })
        });

        const data = await resp.json();
        if (!resp.ok) throw new Error('Creator Studio could not create your video. Please try again.');
        if (!data.videoUrl) throw new Error('Creator Studio could not create your video. Please try again.');

        setThGeneratedVideo(data.videoUrl);
        updateGalleryItem(placeholderThVideoId, {
          url: data.videoUrl,
          loading: false,
          prompt: talkingPrompt.substring(0, 1000)
        });
        setThIsGeneratingVideo(false);
        setThVideoProgress('');
        showToast('Talking Head video ready!', 'success');
        return;
      } catch (err: any) {
        console.error('[Talking Head] Video generation failed:', err);
        const errMsg = err.message || JSON.stringify(err);
        updateGalleryItem(placeholderThVideoId, { loading: false, error: `Error: ${errMsg}` });
        if (!isAdmin && !isGlobalAdmin) refund(thSpendReason as any, unitCost as any);
        handleApiError(err, 'Talking Head video');
      }
    } catch (e: any) {
      const errMsg = e.message || JSON.stringify(e);
      updateGalleryItem(placeholderThVideoId, { loading: false, error: `Error: ${errMsg}` });
      if (!isAdmin && !isGlobalAdmin) refund(thSpendReason as any, unitCost as any);
      handleApiError(e, 'Talking Head video');
    }
    try { useAppStore.getState().removeActiveGenerationJob(placeholderThVideoId); } catch (_) { /* ignore */ }
    setThIsGeneratingVideo(false);
    setThVideoProgress('');
  };

  const regenerateImage = async () => {
    const {
      currentUserId, handleApiError, aspectRatio, generatedImg, setGeneratedImg, imageEditPrompt, setImageEditPrompt, setIsRegeneratingImage, addToGallery, generateImageSuggestions,
    } = ctxRef.current;
    if (!generatedImg || !imageEditPrompt) return;
    setIsRegeneratingImage(true);
    try {
      const resp = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-nano-banana-3',
          prompt: `Edit this image based on this request: ${imageEditPrompt}. Maintain the same person and product if they are present.`,
          aspect_ratio: aspectRatio,
          aspectRatio,
          imageSize: '1K',
          userId: currentUserId,
          folder: 'ugc-edits',
          creditReason: 'ugc_image_regenerate',
          image: generatedImg,
          referenceImages: [generatedImg],
        }),
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !(data.url || data.imageUrl)) {
        throw new Error(data.error || data.message || `Image regeneration failed (${resp.status})`);
      }

      const finalUrl = data.url || data.imageUrl;
      setGeneratedImg(finalUrl);
      addToGallery({ id: Date.now().toString(), type: 'image', url: finalUrl });
      generateImageSuggestions(finalUrl);
      setImageEditPrompt(''); // Clear prompt after success
    } catch (e) {
      handleApiError(e, "Image regeneration");
    }
    setIsRegeneratingImage(false);
  };

  const getImageCost = () => {
    const {
      imgEngine,
      characterImg,
      productImg,
      locationImg,
    } = ctxRef.current;
    const referenceCount = [characterImg, productImg, locationImg].filter(Boolean).length;
    const extraReferenceCost = Math.max(0, Math.min(9, referenceCount) - 1) * 0.5;
    if (imgEngine === 'gpt-image-2.6-sunburst' || imgEngine === 'gpt-image-2.5-sunburst') return 2.5 + extraReferenceCost;
    if (imgEngine === 'gpt-image-2.6-flare' || imgEngine === 'gpt-image-2.5-flare') return 1.5 + extraReferenceCost;
    if (imgEngine === 'gpt2') return 2;
    if (imgEngine === 'nb2-lite') return 0.5;
    if (imgEngine === 'nano_banana' || imgEngine === 'nano-banana-pro') return 3;
    return 1;
  };

  const getCurrentCost = (isMontage = false, customDuration?: number) => {
    const {
      activeTab, thEngine, thDuration, thGeneratedImg, thPersonImg, durationSeconds, includeAudio, videoResolution, montageAudioEnabled, montageDuration, videoGenMode, characterImg, productImg, locationImg, attachedRefImage, attachedRefImages, splitScenes, activeSplitTab,
    } = ctxRef.current;
    const audioOn = isMontage ? montageAudioEnabled : includeAudio;
    const duration = customDuration !== undefined
      ? customDuration
      : isMontage
      ? parseInt(montageDuration)
      : activeTab === 'talking-head'
      ? parseInt(thDuration)
      : parseInt(durationSeconds);
    const activeEngine = (!isMontage && activeTab === 'talking-head') ? thEngine : videoGenMode;

    if (activeEngine === 'muse-video-2') {
      return getOmniFlashRatePerSec('720p') * duration;
    }

    if (activeEngine === 'magi-2') {
      return calculateEngineCredits('magi-2', {
        duration,
        resolution: videoResolution,
        generateAudio: audioOn,
        activeTab: 'video',
        panelTab: 'magi-2'
      });
    }

    return getOmniFlashRatePerSec(videoResolution || '720p') * duration;
  };


  return {
    generateVideoWithMotionRef, generateGeneralVideoPrompt, toggleSceneApproval,
    transcribeAudio, handleAudioUpload, generateImageSuggestions,
    generateImage, generateTalkingHeadImage, generateTalkingHeadVideo,
    regenerateImage, getImageCost, getCurrentCost,
  };
}
