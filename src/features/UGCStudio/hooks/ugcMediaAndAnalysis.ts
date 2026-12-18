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


export function createUGCMediaAndAnalysisActions(ctxRef: React.MutableRefObject<UGCInternalCtx>) {
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'character' | 'product' | 'location' | 'generated' | 'podcastHost1' | 'podcastHost2' | 'podcastProduct') => {
    const {
      setCharacterImg, setProductImg, setLocationImg, setPodcastHost1Img, setPodcastHost2Img, setPodcastProductImg, setProductAnalysis, setProductScanError, setProductDetails, productAnalysisPromiseRef, setLocationDetails, locationAnalysisPromiseRef, setScenes, activeSceneIndex, setGeneratedImg, setMontageOptions, addToGallery, analyzeLocation, analyzeProduct,
    } = ctxRef.current;
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (type === 'character') setCharacterImg({ url, file });
    else if (type === 'location') {
      setLocationImg({ url, file });
      setLocationDetails('');
      locationAnalysisPromiseRef.current = analyzeLocation(file);
    }
    else if (type === 'podcastHost1') setPodcastHost1Img({ url, file });
    else if (type === 'podcastHost2') setPodcastHost2Img({ url, file });
    else if (type === 'podcastProduct') {
      setPodcastProductImg({ url, file });
      setProductAnalysis(null);
      setProductScanError?.(null);
      setProductDetails('');
      productAnalysisPromiseRef.current = null;
      void analyzeProduct({ url, file });
    }
    else if (type === 'product') {
      setProductImg({ url, file });
      setProductAnalysis(null);
      setProductScanError?.(null);
      setProductDetails('');
      setMontageOptions([]);
      productAnalysisPromiseRef.current = null;
      void analyzeProduct({ url, file });
    } else {
      setGeneratedImg(url);
      setScenes((prev: Scene[]) => prev.map((s: Scene, i: number) => i === activeSceneIndex ? { ...s, image: url } : s));
      addToGallery({ id: Date.now().toString(), type: 'image', url });
    }
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const {
      setSourceVideo, showToast,
    } = ctxRef.current;
    const file = e.target.files?.[0];
    if (!file) return;
    const inputTarget = e.target;

    if (file.size > 20 * 1024 * 1024) {
      showToast('Reference videos must be 20 MB or smaller so they fit the analysis upload limit.', 'error');
      inputTarget.value = '';
      return;
    }

    // Check duration
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      window.URL.revokeObjectURL(video.src);
      if (video.duration > 30) {
        showToast("Reference video must be 30 seconds or less. Please select a shorter video clip.", "error");
        inputTarget.value = '';
        return;
      }
      const url = URL.createObjectURL(file);
      setSourceVideo({ url, file });
    };
    video.src = URL.createObjectURL(file);
  };

  const analyzeVideo = async () => {
    const {
      sourceVideo, setUserPrompt, script, setScript, setVideoPrompt, handleApiError, voice, setIsAnalyzingVideo, setAnalysisProgress,
    } = ctxRef.current;
    if (!sourceVideo) return;
    setIsAnalyzingVideo(true);
    setAnalysisProgress('Reading Video File...');
    try {
      const base64Video = await fileToBase64(sourceVideo.file);
      
      setAnalysisProgress('AI Analysis in Progress (Character & Dialogue)...');
      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: [
            { 
              inlineData: { 
                mimeType: sourceVideo.file.type || 'video/mp4', 
                data: base64Video 
              } 
            },
            { text: 'Analyze this reference video as a remix blueprint, up to 30 seconds. Do not identify or describe the person’s identity, age, gender, ethnicity, face, hair, or clothing; a separate creator reference will define the new person. Return: (1) characterActions: a concise, sequential, time-coded breakdown of physical actions, hand gestures, facial expressions, framing, camera movement, scene changes, visible product/object use, and notable setting/light cues that should guide a remake; (2) script: transcribe every audible spoken word in order, preserving speaker turns when clear; mark genuinely uncertain words rather than inventing them; (3) toneSummary: describe the story structure, hook/payoff/CTA if present, pacing, vocal delivery, and overall mood. Do not claim the uploaded person’s exact voice can be cloned. Return only JSON with characterActions, script, and toneSummary.' }
          ],
          model: 'gemini-4-hydrogen',
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                characterActions: { type: "STRING" },
                script: { type: "STRING" },
                toneSummary: { type: "STRING" }
              },
              required: ["characterActions", "script", "toneSummary"]
            }
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Video analysis failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const result = safeJsonParse(data.text);
      
      // Map the results to the existing state
      if (result.toneSummary) setUserPrompt(result.toneSummary);
      if (result.script) setScript(result.script);
      if (result.characterActions) setVideoPrompt(result.characterActions);

    } catch (e) {
      handleApiError(e, "Video analysis");
    }
    setIsAnalyzingVideo(false);
    setAnalysisProgress('');
  };

  const analyzeMotionReferenceVideo = async (mode: 'same-motion' | 'new-concept' = 'same-motion') => {
    const {
      getApiKey, refVideoFile, refVideoDuration, setRefVideoFile, setRefVideoUrl, setIsAnalyzingMotionRefVideo, setAnalysisMotionRefProgress, setUserPrompt, script, setScript, scriptDuration, setScriptDuration, scriptModel, setVideoPrompt, productDetails, scenes, showToast, handleApiError, setSpokenDialog, setSplitScenes, setActiveSplitTab, setChatTab,
    } = ctxRef.current;
    if (!refVideoFile) return;
    setIsAnalyzingMotionRefVideo(true);
    setAnalysisMotionRefProgress(
      mode === 'new-concept'
        ? 'Extracting Script & Designing New Concept...'
        : 'Reading Video File...'
    );
    try {
      const base64Video = await fileToBase64(refVideoFile);
      
      setAnalysisMotionRefProgress(
        mode === 'new-concept'
          ? 'Writing Fresh Visual Concept for Same Script...'
          : 'Extracting Dialogue & Actions...'
      );
      const apiKey = getApiKey();
      const analysisInstruction = mode === 'new-concept'
        ? `Analyze this reference Reel.
1) Transcribe the EXACT audible spoken script word-for-word into "script" (keep the same spoken script and hooks).
2) Design a COMPLETELY DIFFERENT, original UGC visual concept, setting, camera flow, and natural hand/product actions in "characterActions" tailored for this product: "${productDetails || 'the uploaded product'}". Do NOT copy the visual shots, background, or camera blocking of the uploaded Reel — invent a fresh, scroll-stopping visual concept that delivers the exact same script naturally for Meta Muse Pro (positive visual description only, no production jargon).
3) Summarize the delivery energy in "toneSummary".
Return JSON with characterActions, script, and toneSummary.`
        : 'Analyze this short UGC motion reference. Transcribe the exact audible dialogue. Describe sequential, time-coded body and hand movements, facial expressions, camera framing and movement, and visible product interaction. Do not describe the person’s identity or appearance; the uploaded creator, product, and location references replace those assets. Summarize the tone and pacing. Return JSON with characterActions, script, and toneSummary.';

      const body: any = {
        parts: [
          { 
            inlineData: { 
              mimeType: refVideoFile.type || 'video/mp4', 
              data: base64Video 
            } 
          },
          { text: analysisInstruction }
        ],
        model: 'gemini-4-hydrogen',
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              characterActions: { type: "STRING" },
              script: { type: "STRING" },
              toneSummary: { type: "STRING" }
            },
            required: ["characterActions", "script", "toneSummary"]
          }
        }
      };
      if (apiKey) body.apiKey = apiKey;

      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        throw new Error(`Video analysis failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const result = safeJsonParse(data.text);
      
      if (result.script) {
        const scriptText = result.script;
        setScript(scriptText);
        setSpokenDialog(scriptText);

        // Auto-split the extracted script into scenes
        const parsed: {label: string; dialog: string; prompt: string; refImage?: string | null}[] = [];
        const isOmni = scriptModel === 'omni';
        const totalDurSec = refVideoDuration && refVideoDuration > 0 ? refVideoDuration : (parseInt(scriptDuration) || (isOmni ? 20 : 16));

        if (totalDurSec <= 12) {
          // Force exactly 1 scene for short videos (e.g. 9 seconds)
          const cleanText = scriptText
            .replace(/\[[^\]]+\]/g, '')
            .replace(/^(HOOK|PAYOFF|Scene\s+\d+|Host\s*\d*)\s*:/gim, '')
            .replace(/\*\*[^*]+\*\*/g, '')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
          parsed.push({
            label: `Scene 1 [0:00 - 0:${String(totalDurSec).padStart(2, '0')}]`,
            dialog: cleanText,
            prompt: result.characterActions || ''
          });
        } else {
          // Try splitting by timestamps if Gemini returned them, e.g. [0:00-0:04]
          const parts = scriptText.split(/(\[\d+:\d+\s*[-–]\s*\d+:\d+\])/g);
          if (parts.length > 1) {
            for (let i = 1; i < parts.length; i += 2) {
              const timeRange = parts[i].replace(/[\[\]]/g, '').trim();
              
              // Prevent timestamps that exceed the actual video duration
              const startTimeMatch = timeRange.match(/^(\d+):(\d+)/);
              if (startTimeMatch) {
                const startSec = parseInt(startTimeMatch[1]) * 60 + parseInt(startTimeMatch[2]);
                if (startSec >= totalDurSec) {
                  break;
                }
              }

              let segmentText = parts[i + 1]?.trim() || '';
              if (segmentText) {
                segmentText = segmentText.replace(/^(HOOK|PAYOFF|CTA|SCENE\s*\d*|INTRO|OUTRO|BODY|SCENE)\b\s*[:\-\–\s\,]*\s*/i, '').trim();
                const defaultPrompt = result.characterActions || '';
                parsed.push({ label: `Scene ${parsed.length + 1} [${timeRange}]`, dialog: segmentText, prompt: defaultPrompt });
              }
            }
          } else {
            // Fallback to chunking by words/sentences
            const cleanText = scriptText
              .replace(/\[[^\]]+\]/g, '')
              .replace(/^(HOOK|PAYOFF|Scene\s+\d+|Host\s*\d*)\s*:/gim, '')
              .replace(/\*\*[^*]+\*\*/g, '')
              .replace(/\n{3,}/g, '\n\n')
              .trim();

            const perSceneDur = isOmni ? 15 : 8;
            const targetSceneCount = Math.max(1, Math.round(totalDurSec / perSceneDur));
            const words = cleanText.split(/\s+/).filter(Boolean);
            const wordsPerChunk = Math.max(5, Math.ceil(words.length / targetSceneCount));
            
            if (words.length > 0) {
              let chunkStart = 0;
              let sceneNum = 1;
              for (let wi = 0; wi < words.length; wi += wordsPerChunk) {
                const chunkWords = words.slice(wi, wi + wordsPerChunk);
                const dialog = chunkWords.join(' ');
                const chunkEnd = chunkStart + perSceneDur;
                const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
                const label = `Scene ${sceneNum} [${fmt(chunkStart)} - ${fmt(chunkEnd)}]`;
                parsed.push({ label, dialog, prompt: result.characterActions || '' });
                chunkStart = chunkEnd;
                sceneNum++;
              }
            }
          }
        }

        if (mode === 'new-concept') {
          const snappedDur = Math.min(30, Math.max(10, Math.round((totalDurSec || 15) / 5) * 5));
          setScriptDuration?.(`${snappedDur} seconds`);
          setSplitScenes([]);
          setVideoPrompt(result.characterActions || '');
          // Detach driving video so Muse Pro generates a completely new video & concept with the same script
          setRefVideoFile?.(null);
          setRefVideoUrl?.(null);
          setChatTab('video');
          showToast('Same script extracted with a brand-new UGC concept! Tap Generate when ready.', 'success');
        } else if (parsed.length > 0) {
          setSplitScenes(parsed);
          setActiveSplitTab(0);
          setVideoPrompt(parsed[0].prompt || '');
          setChatTab('video');
          showToast('Dialogue & motion blueprint extracted! Tap Generate to transfer motion.', 'success');
        } else {
          showToast('Dialogue extracted but could not split automatically.', 'info');
        }
      }

      if (result.toneSummary) setUserPrompt(result.toneSummary);
      if (result.characterActions) setVideoPrompt(result.characterActions);

    } catch (e) {
      handleApiError(e, "Motion reference analysis");
    } finally {
      setIsAnalyzingMotionRefVideo(false);
      setAnalysisMotionRefProgress('');
    }
  };

  const runProductAnalysis = async (uploadedProduct?: { url?: string; file?: File }) => {
    const {
      currentUserId, activeTab, getAI, getApiKey, productImg, thProductImg, podcastProductImg, setProductTags, setProductAnalysis, setProductScanError, setProductDetails, script, showToast, setIsAnalyzing, analyzeProduct,
    } = ctxRef.current;
    // An upload-triggered scan must analyze that exact file. Only manual scans
    // should select the product asset for the currently active studio tab.
    const explicitUploadedProduct = uploadedProduct && typeof uploadedProduct === 'object' &&
      (typeof uploadedProduct.url === 'string' || uploadedProduct.file instanceof Blob)
      ? uploadedProduct
      : undefined;
    const targetImg = explicitUploadedProduct || (
      activeTab === 'talking-head' ? thProductImg :
      activeTab === 'podcast' ? podcastProductImg : productImg
    );

    if (!targetImg) return null;

    setIsAnalyzing(true);
    setProductScanError?.(null);
    try {
      const imageSource = targetImg.file || targetImg.url;
      if (!imageSource) throw new Error('Product image data is missing. Please upload the product image again.');
      // Large camera photos add upload/encoding time without improving label
      // and packaging recognition. Keep product analysis inputs bounded.
      const imagePart = targetImg.file instanceof Blob
        ? { inlineData: { data: await resizeImage(targetImg.file, 1400), mimeType: 'image/jpeg' } }
        : await fileToGenerativePart(imageSource);
      const productPrompt = `You are an expert UGC Product Director, Packaging Physicist, and ASMR Sensory Strategist. Deeply analyze this product image and extract every observable physical, tactile, and marketing detail. Never invent unseen boxes, seals, or claims.

Return a detailed JSON with:
- "productName": The exact product name visible on the label, or most accurate physical description
- "description": A rich 4-6 sentence physical & functional description covering exact shape, color, label/typography, materials, and visible texture
- "packagingAndClosure": Exact visible container/closure mechanics (e.g., "frosted glass dropper bottle with rubber pipette", "matte pump tube", "hinged rigid cardboard box", "tear-notch pouch", "unboxed garment fabric", "matte aluminum gadget chassis")
- "surfaceAndTexture": Tactile & sensory qualities (e.g., "viscous golden serum droplet", "whipped matte cream", "crisp woven cotton", "condensation-beaded aluminum can", "smooth anodized metal")
- "recommendedCategory": Best-fit UGC template category from: "asmr_skincare" | "unboxing_hook" | "pov_product" | "asmr_calm_sfx" | "food_beverage_review" | "fashion_styling" | "product_demo" | "lifestyle_product"
- "asmrFoleyCues": Array of 3-5 realistic, calm diegetic handling sound effects matching the actual physical item (e.g., ["soft glass dropper click", "gentle serum patting on skin", "quiet bottle set-down on ceramic"])
- "heroInteraction": One clear, physically plausible 10-15s hands-on/POV action sequence tailored to this exact item
- "keyBenefits": Array of 4-6 grounded benefits or selling points supported by visible packaging/product type
- "targetAudience": Who this product is ideal for
- "useCases": Array of 3-4 realistic occasions or daily ritual moments
- "tags": Array of 6-10 descriptive keywords for categorization`;
      const generationConfig = {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            productName: { type: 'STRING' },
            description: { type: 'STRING' },
            packagingAndClosure: { type: 'STRING' },
            surfaceAndTexture: { type: 'STRING' },
            recommendedCategory: { type: 'STRING' },
            asmrFoleyCues: { type: 'ARRAY', items: { type: 'STRING' } },
            heroInteraction: { type: 'STRING' },
            keyBenefits: { type: 'ARRAY', items: { type: 'STRING' } },
            targetAudience: { type: 'STRING' },
            useCases: { type: 'ARRAY', items: { type: 'STRING' } },
            tags: { type: 'ARRAY', items: { type: 'STRING' } },
          },
          required: ['productName', 'description', 'packagingAndClosure', 'surfaceAndTexture', 'recommendedCategory', 'asmrFoleyCues', 'heroInteraction', 'keyBenefits', 'targetAudience', 'useCases', 'tags'],
        },
      };
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      try {
        const { data: { session } = {} as any } = await supabase.auth.getSession();
        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }
      } catch {}

      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          parts: [imagePart, { text: productPrompt }],
          model: 'gemini-4-hydrogen',
          fastProductScan: true,
          userId: currentUserId,
          generationConfig,
        })
      });

      let data: any;
      if ((response.status === 401 || response.status === 403) && getApiKey?.()) {
        const direct = await getAI().models.generateContent({
          model: 'gemini-2.5-flash',
          contents: [{ role: 'user', parts: [imagePart, { text: productPrompt }] }],
          config: generationConfig as any,
        });
        data = { text: direct.text };
      } else if (!response.ok) {
        // Try to parse a clean error message from the JSON body
        let userMsg = response.status === 401
          ? 'Please sign in to scan your product image.'
          : `Product scan failed (${response.status})`;
        try {
          const errJson = await response.json();
          if (errJson?.error) userMsg = errJson.error;
        } catch {
          userMsg = (await response.text().catch(() => response.statusText)) || userMsg;
        }
        throw new Error(userMsg);
      } else {
        data = await response.json();
      }

      if (!data.text) throw new Error(`Empty response from server: ${JSON.stringify(data)}`);
      const result = safeJsonParse(data.text);

      if (result.tags) setProductTags([...new Set(result.tags as string[])]);
      setProductAnalysis(result);
      setProductScanError?.(null);

      // Build a rich, comprehensive product context string for the script & prompt generators
      if (result.description) {
        const parts: string[] = [];
        if (result.productName) parts.push(`PRODUCT: ${result.productName}`);
        parts.push(`DESCRIPTION: ${result.description}`);
        if (result.packagingAndClosure) parts.push(`PACKAGING & CLOSURE: ${result.packagingAndClosure}`);
        if (result.surfaceAndTexture) parts.push(`TEXTURE & MATERIAL: ${result.surfaceAndTexture}`);
        if (result.recommendedCategory) parts.push(`RECOMMENDED UGC CATEGORY: ${result.recommendedCategory}`);
        if (result.heroInteraction) parts.push(`HERO HANDS-ON SEQUENCE: ${result.heroInteraction}`);
        if (result.asmrFoleyCues?.length) parts.push(`CALM DIEGETIC SFX CUES: ${result.asmrFoleyCues.join(', ')}`);
        if (result.keyBenefits?.length) parts.push(`KEY BENEFITS: ${result.keyBenefits.join(' | ')}`);
        if (result.targetAudience) parts.push(`TARGET AUDIENCE: ${result.targetAudience}`);
        if (result.useCases?.length) parts.push(`USE CASES: ${result.useCases.join(', ')}`);
        setProductDetails(parts.join('\n'));
      }
      return result;
    } catch (e: any) {
      const rawMsg = e instanceof Error ? e.message : JSON.stringify(e);
      const cleanMsg = sanitizeUserErrorMessage(rawMsg) || 'Product scan failed. Please tap Retry.';
      console.error('[analyzeProduct]', rawMsg);
      setProductScanError?.(cleanMsg);
      showToast(cleanMsg.length > 140 ? cleanMsg.slice(0, 137) + '…' : cleanMsg, 'error');
      return null;
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Manual scans and scans requested by script/video generation share the same
  // promise, so concurrent actions don't upload and analyze the same image twice.
  const analyzeProduct = (uploadedProduct?: { url?: string; file?: File }) => {
    const {
      productAnalysisPromiseRef, runProductAnalysis,
    } = ctxRef.current;
    if (productAnalysisPromiseRef.current) return productAnalysisPromiseRef.current;
    const scanPromise = runProductAnalysis(uploadedProduct);
    productAnalysisPromiseRef.current = scanPromise;
    void scanPromise.then(
      () => { if (productAnalysisPromiseRef.current === scanPromise) productAnalysisPromiseRef.current = null; },
      () => { if (productAnalysisPromiseRef.current === scanPromise) productAnalysisPromiseRef.current = null; },
    );
    return scanPromise;
  };

  const formatProductKnowledge = (analysis: any, fallback = '') => {
    if (!analysis) return fallback;
    const lines = [
      analysis.productName ? `PRODUCT: ${analysis.productName}` : '',
      analysis.description ? `DESCRIPTION: ${analysis.description}` : '',
      analysis.packagingAndClosure ? `PACKAGING & CLOSURE: ${analysis.packagingAndClosure}` : '',
      analysis.surfaceAndTexture ? `TEXTURE & MATERIAL: ${analysis.surfaceAndTexture}` : '',
      analysis.recommendedCategory ? `RECOMMENDED UGC CATEGORY: ${analysis.recommendedCategory}` : '',
      analysis.heroInteraction ? `HERO HANDS-ON SEQUENCE: ${analysis.heroInteraction}` : '',
      analysis.asmrFoleyCues?.length ? `CALM DIEGETIC SFX CUES: ${analysis.asmrFoleyCues.join(', ')}` : '',
      analysis.keyBenefits?.length ? `KEY BENEFITS: ${analysis.keyBenefits.join(' | ')}` : '',
      analysis.targetAudience ? `TARGET AUDIENCE: ${analysis.targetAudience}` : '',
      analysis.useCases?.length ? `USE CASES: ${analysis.useCases.join(', ')}` : '',
    ].filter(Boolean);
    return lines.join('\n') || fallback;
  };

  const ensureProductKnowledge = async () => {
    const {
      productImg, productAnalysis, productDetails, productAnalysisPromiseRef, script, analyzeProduct, formatProductKnowledge,
    } = ctxRef.current;
    if (productAnalysis) {
      return { analysis: productAnalysis, details: formatProductKnowledge(productAnalysis, productDetails) };
    }
    if (!productImg) return { analysis: null, details: productDetails };

    // Product upload itself stays passive; scan only when the user asks the AI
    // to write a script or production prompt and product context is required.
    const scanPromise = productAnalysisPromiseRef.current || analyzeProduct({ url: productImg.url, file: productImg.file });
    productAnalysisPromiseRef.current = scanPromise;
    try {
      const analysis = await scanPromise;
      return { analysis, details: formatProductKnowledge(analysis, productDetails) };
    } finally {
      if (productAnalysisPromiseRef.current === scanPromise) productAnalysisPromiseRef.current = null;
    }
  };

  const analyzeLocation = async (file: File): Promise<string | null> => {
    const {
      currentUserId, getAI, locationImg, setLocationDetails, fetchImageAsBlob,
    } = ctxRef.current;
    try {
      const locationBlob = file instanceof Blob ? file : await fetchImageAsBlob(locationImg?.url);
      const imagePart = await fileToGenerativePart(locationBlob);
      const locationPrompt = 'Describe this location for a realistic UGC product ad. Return a concise 2-3 sentence description of the visible setting, lighting, colors, and useful background details. Do not invent brands or people.';
      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: [imagePart, { text: locationPrompt }],
          model: 'gemini-4-hydrogen',
          userId: currentUserId,
        }),
      });
      let data: any;
      if (response.status === 401 || response.status === 403) {
        const direct = await getAI().models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [{ role: 'user', parts: [imagePart, { text: locationPrompt }] }],
        });
        data = { text: direct.text };
      } else {
        if (!response.ok) throw new Error(`Location scan failed (${response.status})`);
        data = await response.json();
      }
      const details = typeof data.text === 'string' ? data.text.trim() : '';
      if (details) setLocationDetails(details);
      return details || null;
    } catch (error) {
      console.warn('[analyzeLocation]', error);
      return null;
    }
  };

  const splitScriptIntoScenes = (text: string) => {
    const {
      scriptDuration, scriptModel, scenes,
    } = ctxRef.current;
    if (!text) return [];

    const isOmni = scriptModel === 'omni';
    const sceneDuration = isOmni ? 15 : 8;
    const newScenes: Scene[] = [];

    // Split by timestamps
    const parts = text.split(/(\[\d+:\d+\s*[-–]\s*\d+:\d+\])/g);
    
    if (parts.length > 1) {
      // It has timestamps! Parse them.
      for (let i = 1; i < parts.length; i += 2) {
        const timeRange = parts[i].replace(/[\[\]]/g, '').trim();
        let segmentText = parts[i + 1]?.trim() || '';
        if (segmentText) {
          // Extract label if present (e.g. "HOOK: " -> label = "HOOK")
          let label = 'SCENE';
          const labelMatch = segmentText.match(/^(HOOK|PAYOFF|CTA|SCENE\s*\d*|INTRO|OUTRO|BODY|SCENE)\b/i);
          if (labelMatch) {
            label = labelMatch[1].toUpperCase();
            // strip the label prefix
            segmentText = segmentText.replace(/^(HOOK|PAYOFF|CTA|SCENE\s*\d*|INTRO|OUTRO|BODY|SCENE)\b\s*[:\-\–\s\,]*\s*/i, '').trim();
          }

          // Preserve the model's exact timestamp boundary. Never split one
          // timestamped 15-second clip into extra scenes by word count.
          newScenes.push({
            id: (newScenes.length + 1).toString(),
            text: segmentText,
            prompt: '',
            isApproved: false,
            visualCue: '',
            timestamp: `[${timeRange}]`,
            label: label
          });
        }
      }
    } else {
      // Plain text pasted by the user should still become consecutive clips.
      const totalSeconds = isOmni ? parseUgcDurationSec(scriptDuration, 15) : (parseInt(scriptDuration) || 16);
      const omniClipDurations = isOmni ? getUgcClipDurations(totalSeconds) : [];
      const targetSceneCount = isOmni ? omniClipDurations.length : Math.max(1, Math.ceil(totalSeconds / sceneDuration));

      const wordCount = (value: string) => value.trim().split(/\s+/).filter(Boolean).length;
      let units = (text.match(/[^.!?]+[.!?]+(?:["')\]]*)?|[^.!?]+$/g) || [])
        .map(unit => unit.trim())
        .filter(Boolean);

      // If there are fewer sentences than clips, prefer natural clause breaks.
      if (units.length < targetSceneCount) {
        const clauses = text.match(/[^,;:—–]+[,;:—–]?|[^,;:—–]+$/g) || [];
        if (clauses.length >= targetSceneCount) units = clauses.map(unit => unit.trim()).filter(Boolean);
      }
      // Keep every clip populated for very short or unpunctuated pasted scripts.
      if (units.length < targetSceneCount) {
        const words = text.split(/\s+/).filter(Boolean);
        units = Array.from({ length: targetSceneCount }, (_, index) => {
          const start = Math.floor(index * words.length / targetSceneCount);
          const end = Math.floor((index + 1) * words.length / targetSceneCount);
          return words.slice(start, end).join(' ');
        }).filter(Boolean);
      }

      let unitIndex = 0;
      let remainingWords = units.reduce((total, unit) => total + wordCount(unit), 0);
      const sceneDialogues = Array.from({ length: targetSceneCount }, (_, sceneIndex) => {
        const scenesLeft = targetSceneCount - sceneIndex;
        if (scenesLeft === 1) return units.slice(unitIndex).join(' ');

        const targetWords = remainingWords / scenesLeft;
        const maxEnd = units.length - (scenesLeft - 1);
        const currentUnits: string[] = [];
        while (unitIndex < maxEnd) {
          const candidate = [...currentUnits, units[unitIndex]];
          if (currentUnits.length && Math.abs(wordCount(candidate.join(' ')) - targetWords) > Math.abs(wordCount(currentUnits.join(' ')) - targetWords)) break;
          currentUnits.push(units[unitIndex++]);
        }
        const dialogue = currentUnits.join(' ');
        remainingWords -= wordCount(dialogue);
        return dialogue;
      });

      let splitTimeCursor = 0;
      for (let i = 0; i < targetSceneCount; i++) {
        const chunk = sceneDialogues[i];
        const segDur = isOmni ? (omniClipDurations[i] || sceneDuration) : sceneDuration;
        const startTime = splitTimeCursor;
        splitTimeCursor += segDur;
        const timeStr = `${Math.floor(startTime / 60)}:${(startTime % 60).toString().padStart(2, '0')} - ${Math.floor((startTime + segDur) / 60)}:${((startTime + segDur) % 60).toString().padStart(2, '0')}`;
        newScenes.push({
          id: (newScenes.length + 1).toString(),
          text: chunk,
          prompt: '',
          isApproved: false,
          visualCue: '',
          timestamp: `[${timeStr}]`,
          label: newScenes.length === 0 ? 'HOOK' : newScenes.length === targetSceneCount - 1 ? 'PAYOFF' : `SCENE ${newScenes.length + 1}`
        });
      }
    }

    return newScenes;
  };

  const analyzeScenes = () => {
    const {
      script, setScenes, setActiveSceneIndex, splitScriptIntoScenes,
    } = ctxRef.current;
    if (!script) return;
    const newScenes = splitScriptIntoScenes(script);
    setScenes(newScenes);
    if (newScenes.length > 0) setActiveSceneIndex(0);
  };

  const extractVisualPrompts = async () => {
    const {
      currentUserId, characterImg, productDetails, script, scenes, setScenes, setActiveSceneIndex, setIsExtractingPrompts,
    } = ctxRef.current;
    if (!script) return;
    setIsExtractingPrompts(true);
    try {
      const prompt = `You are an expert AI video prompt engineer for Gemini Omni Flash 1.2. 
      I have a UGC script. I need you to break it down into scenes (exactly 15 seconds each) and for each scene, provide:
      1. The dialogue (text being said).
      2. A "visualCue" (brief description of the action).
      3. A detailed "visualPrompt" (60-80 words) for Omni Flash 1.2 that includes camera angles, lighting, facial expressions, and lipsync requirements.

      SCRIPT:
      ${script}

      PRODUCT: ${productDetails || 'Not specified'}
      
      ${characterImg ? 'CHARACTER REFERENCE: Use the person provided in the context.' : ''}

      Return ONLY a valid JSON object with a "scenes" array:
      {
        "scenes": [
          {
            "id": "1",
            "timestamp": "0:00 - 0:08",
            "label": "HOOK",
            "dialogue": "...",
            "visualCue": "...",
            "visualPrompt": "..."
          }
        ]
      }`;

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
                scenes: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      id: { type: "STRING" },
                      timestamp: { type: "STRING" },
                      label: { type: "STRING" },
                      dialogue: { type: "STRING" },
                      visualCue: { type: "STRING" },
                      visualPrompt: { type: "STRING" }
                    },
                    required: ["id", "timestamp", "label", "dialogue", "visualCue", "visualPrompt"]
                  }
                }
              },
              required: ["scenes"]
            }
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Extraction failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const result = safeJsonParse(data.text);
      if (result.scenes && Array.isArray(result.scenes)) {
        const structuredScenes: Scene[] = result.scenes.map((s: any) => ({
          id: s.id || Math.random().toString(36).substring(7),
          text: s.dialogue || '',
          prompt: s.visualPrompt || '',
          isApproved: false,
          visualCue: s.visualCue || '',
          timestamp: s.timestamp || '',
          label: s.label || ''
        }));
        setScenes(structuredScenes);
        if (structuredScenes.length > 0) setActiveSceneIndex(0);
      }
    } catch (e) {
      console.error("Extraction failed", e);
    }
    setIsExtractingPrompts(false);
  };

  const getRelevantTraining = (duration: string) => {
    const {
      knowledgeBase,
    } = ctxRef.current;
    // Omni scripts are planned in 15-second clips. Use only universal training
    // examples unless a matching duration-specific set exists.
    const trainingMap: { [key: string]: string } = {
      '8 seconds': '8-Second',
      '16 seconds': '16Second',
      '24 seconds': '24Second',
      '36 seconds': '34Second',
      '15 seconds': '15Second',
      '30 seconds': '30Second',
      '45 seconds': '45Second',
      '60 seconds': '60Second'
    };

    const durationKey = trainingMap[duration];

    // Include ALL user-uploaded script skills/examples, prioritizing duration-specific ones first
    const durationRegex = /\b(8-Second|15Second|16Second|24Second|30Second|34Second|45Second|60Second)\b/i;
    const prioritized = knowledgeBase.filter(kb =>
      (!!durationKey && kb.name.includes(durationKey)) ||
      kb.name.includes('Universal') ||
      !durationRegex.test(kb.name)
    );
    const selected = prioritized.length > 0 ? prioritized : knowledgeBase;

    // Combine their content (bounded so prompt stays crisp and fast)
    return selected
      .map(kb => `[SCRIPT SKILL: ${kb.name}]\n${kb.content}`)
      .join('\n\n')
      .slice(0, 12000);
  };

  const handleVoiceSampleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const {
      showToast, voice, setVoiceSampleFile, setVoiceSampleName, setVoiceStyle, setVoiceTranscript,
    } = ctxRef.current;
    const file = e.target.files?.[0];
    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    if (isVideo) {
      const videoEl = document.createElement('video');
      videoEl.preload = 'metadata';
      const objectUrl = URL.createObjectURL(file);
      videoEl.src = objectUrl;
      videoEl.onloadedmetadata = () => {
        URL.revokeObjectURL(objectUrl);
        if (videoEl.duration > 30) {
          showToast('Video must be 30 seconds or less for voice analysis.', 'error');
          e.target.value = '';
          return;
        }
        setVoiceSampleFile(file);
        setVoiceSampleName(file.name);
        setVoiceStyle('');
        setVoiceTranscript('');
      };
      videoEl.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setVoiceSampleFile(file);
        setVoiceSampleName(file.name);
        setVoiceStyle('');
        setVoiceTranscript('');
      };
      return;
    }

    setVoiceSampleFile(file);
    setVoiceSampleName(file.name);
    setVoiceStyle('');
    setVoiceTranscript('');
  };

  const analyzeVoiceSample = async () => {
    const {
      handleApiError, voice, voiceSampleFile, setVoiceStyle, setVoiceTranscript, setIsAnalyzingVoice,
    } = ctxRef.current;
    if (!voiceSampleFile) return;
    setIsAnalyzingVoice(true);
    setVoiceStyle('');
    setVoiceTranscript('');
    try {
      const formData = new FormData();
      formData.append('audio', voiceSampleFile);
      const apiUrl = getApiUrl('/api/ugc/analyze-voice');
      const res = await fetch(apiUrl, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Voice analysis failed');
      if (data.style) setVoiceStyle(data.style);
      if (data.transcript) setVoiceTranscript(data.transcript);
    } catch (e) {
      handleApiError(e, 'Voice analysis');
    }
    setIsAnalyzingVoice(false);
  };


  return {
    handleImageUpload, handleVideoUpload, analyzeVideo, analyzeMotionReferenceVideo,
    runProductAnalysis, analyzeProduct, formatProductKnowledge, ensureProductKnowledge,
    analyzeLocation, splitScriptIntoScenes, analyzeScenes, extractVisualPrompts,
    getRelevantTraining, handleVoiceSampleUpload, analyzeVoiceSample,
  };
}
