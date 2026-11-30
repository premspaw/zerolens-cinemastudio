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
import { convertToUniversalMagi2Prompt } from '../utils/ugcMagi2TemplatePrompt';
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


export function createUGCAdminAndTimelineActions(ctxRef: React.MutableRefObject<UGCInternalCtx>) {
  const fetchImageAsBlob = async (url: any) => {
    if (!url) throw new Error("No URL provided");
    const actualUrl = typeof url === 'string' ? url : (url.url || url.dataUrl || url.imageUrl || '');
    if (!actualUrl || typeof actualUrl !== 'string') throw new Error("Invalid image URL provided");
    if (actualUrl.startsWith('data:') || actualUrl.startsWith('blob:') || actualUrl.startsWith('http://localhost') || actualUrl.startsWith('http://127.0.0.1')) {
      const res = await fetch(actualUrl);
      return await res.blob();
    }
    const proxyUrl = getApiUrl(`/api/proxy-image?url=${encodeURIComponent(actualUrl)}`);
    const res = await fetch(proxyUrl);
    if (!res.ok) throw new Error(`Proxy fetch failed: ${res.statusText}`);
    return await res.blob();
  };


  const handleUploadTemplateUgc = async (opts?: { autoUniversalMagi2?: boolean }) => {
    const {
      currentUserId, setDbSceneTemplates, setShowUploadForm, showToast,
    } = ctxRef.current;
    const titleEl = document.getElementById('ugcTplTitle') as HTMLInputElement | null;
    const contextEl = document.getElementById('ugcTplContext') as HTMLInputElement | null;
    const promptEl = document.getElementById('ugcTplPrompt') as HTMLTextAreaElement | null;
    const fileInput = document.getElementById('ugcTplFile') as HTMLInputElement | null;
    const title = titleEl?.value?.trim() || '';
    const context = contextEl?.value?.trim() || 'Natural';
    let prompt = promptEl?.value?.trim() || '';
    const file = fileInput?.files?.[0];

    if (!title || !prompt || !file) {
      showToast('Please fill headline title, prompt, and attach a file.', 'error');
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(new Error('Upload timed out')), 120000);
    try {
      // Auto-convert raw prompt into a Universal Magi 2 multi-reference template if requested and not already universalized
      const alreadyUniversal = /@image1|@image2|\{\{PRODUCT_DETAILS\}\}/i.test(prompt);
      if (opts?.autoUniversalMagi2 && !alreadyUniversal) {
        try {
          prompt = await convertToUniversalMagi2Prompt({
            rawPrompt: prompt,
            title,
            sceneContext: context,
            userId: currentUserId,
          });
          if (promptEl) promptEl.value = prompt;
        } catch (convErr: any) {
          console.warn('[UGC-TEMPLATE-UPLOAD] Universal Magi 2 conversion skipped:', convErr?.message);
        }
      }

      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'ugc');

      const uploadResp = await fetch(getApiUrl('/api/remix/templates/upload'), {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      const uploadData = await uploadResp.json().catch(() => ({}));
      if (!uploadResp.ok || !uploadData?.url) {
        throw new Error(uploadData?.error || 'Failed to upload template media to R2.');
      }

      const saveResp = await fetch(getApiUrl('/api/ugc-templates'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          scene_context: context,
          prompt,
          img: uploadData.url,
        }),
        signal: controller.signal,
      });
      const saveData = await saveResp.json().catch(() => ({}));
      if (!saveResp.ok || !saveData?.template) {
        throw new Error(saveData?.error || 'Failed to save UGC scene template.');
      }

      if (titleEl) titleEl.value = '';
      if (contextEl) contextEl.value = '';
      if (promptEl) promptEl.value = '';
      if (fileInput) fileInput.value = '';
      showToast('Universal Magi 2 template published!', 'success');
      setShowUploadForm(false);
      setDbSceneTemplates((prev) => [saveData.template, ...prev]);
    } catch (err: any) {
      console.error('[UGC-TEMPLATE-UPLOAD]', err);
      showToast('Upload failed: ' + (err?.name === 'AbortError' ? 'Request timed out' : err.message), 'error');
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const handleDeleteTemplate = async (templateId: any) => {
    const {
      setDbSceneTemplates, showToast,
    } = ctxRef.current;
    if (!window.confirm('Delete this template permanently?')) return;
    try {
      const res = await fetch(getApiUrl(`/api/ugc-templates/${encodeURIComponent(templateId)}`), {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Delete failed');
      setDbSceneTemplates(prev => prev.filter(t => t.id !== templateId));
      showToast('Template deleted.', 'info');
    } catch (err: any) {
      showToast('Failed to delete: ' + err.message, 'error');
    }
  };


  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const {
      zoomLevel, setCurrentTime, totalTimelineDuration,
    } = ctxRef.current;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const newTime = Math.max(0, Math.min(x / zoomLevel, totalTimelineDuration));
    setCurrentTime(newTime);
  };


  const handleDragEnd = (event: DragEndEvent) => {
    const {
      setTimeline,
    } = ctxRef.current;
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setTimeline((items: TimelineItem[]) => {
        const oldIndex = items.findIndex((item: TimelineItem) => item.id === active.id);
        const newIndex = items.findIndex((item: TimelineItem) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };


  const handleAdminLogin = async () => {
    const {
      currentUserId, showToast, setIsAdmin, setShowAdminLogin, adminPassword, setAdminPassword,
    } = ctxRef.current;
    if (!adminPassword) return;
    try {
      const resp = await fetch(getApiUrl('/api/admin/verify-login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword })
      });
      if (resp.ok) {
        setIsAdmin(true);
        setShowAdminLogin(false);
        setAdminPassword('');
        if (currentUserId && currentUserId !== 'local_user') {
          void useAppStore.getState().fetchBalance(currentUserId);
        }
        showToast('Admin mode ON', 'success');
      } else {
        alert('Invalid password');
      }
    } catch (e) {
      showToast('Network or server error during admin verification', 'error');
    }
  };

  const trainAgent = async (overrideEntries?: KnowledgeBaseEntry[]) => {
    const {
      currentUserId, setTrainedStrategy, setIsTraining, knowledgeBase, showToast,
    } = ctxRef.current;
    const entries = Array.isArray(overrideEntries) && overrideEntries.length > 0 ? overrideEntries : knowledgeBase;
    if (entries.length === 0) {
      showToast('Upload at least one TXT, MD, or PDF script skill file first.', 'info');
      return;
    }

    setIsTraining(true);
    try {
      const allContent = entries
        .map((kb: KnowledgeBaseEntry) => `=== FILE: ${kb.name} ===\n${kb.content}`)
        .join('\n\n---\n\n')
        .slice(0, 32000);

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      try {
        const { data: { session } = {} as any } = await supabase.auth.getSession();
        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }
      } catch {}

      const resp = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: 'gemini-4-hydrogen',
          userId: currentUserId,
          parts: [{
            text: `You are an expert UGC Script Strategist. Carefully learn and adopt the writing skill, style, frameworks, and rules from the uploaded script documents below.

Extract an actionable "Viral DNA Strategy" playbook that future script generation MUST strictly adopt:
1. Hook Patterns & Opening Formulas (exact style, length, and curiosity triggers)
2. Pacing, Structure & Beat Flow (how scenes transition from hook -> value/demo -> payoff)
3. Tone, Voice & Language Style (sentence cadence, vocabulary, colloquialisms, dos/don'ts)
4. Emotional Triggers & Proof Angles (pain points, social proof, contrast, objection handling)
5. Call to Action (CTA) Formulas that convert

UPLOADED SCRIPT SKILLS & EXAMPLES:
${allContent}

Return a crisp, high-impact, structured playbook (under 350 words) so the script writer immediately mirrors these exact skills.`
          }]
        })
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || `Strategy build failed (${resp.status})`);
      const strategyText = String(data.text || '').trim();
      if (!strategyText) throw new Error('AI returned an empty strategy. Please retry.');
      setTrainedStrategy(strategyText);
      showToast('Viral DNA Strategy learned! Future scripts will now follow your uploaded style.', 'success');
    } catch (error: any) {
      console.error('Training failed:', error);
      const msg = sanitizeUserErrorMessage(error?.message || 'Failed to build Viral DNA strategy. Please retry.');
      showToast(msg, 'error');
    } finally {
      setIsTraining(false);
    }
  };

  const testApiConnection = async () => {
    const {
      currentUserId, showToast, handleApiError, setIsTestingApi,
    } = ctxRef.current;
    setIsTestingApi(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      try {
        const { data: { session } = {} as any } = await supabase.auth.getSession();
        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }
      } catch {}
      const resp = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: 'gemini-4-hydrogen',
          userId: currentUserId,
          parts: [{ text: "API Connection Test. Respond with 'OK' if you can hear me." }]
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || 'API connection failed');
      if (String(data.text || '').toLowerCase().includes('ok')) {
        showToast("API Connection Verified: Success (Vertex AI)", "success");
      } else {
        showToast("API Connection Verified: Unexpected Response", "info");
      }
    } catch (error) {
      handleApiError(error, "API Connection Test");
    } finally {
      setIsTestingApi(false);
    }
  };


  const handleKBUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const {
      showToast, knowledgeBase, setKnowledgeBase, setIsUploadingKB,
    } = ctxRef.current;
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingKB(true);
    const newEntries: { id: string, name: string, content: string }[] = [];
    let hasError = false;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        let text = '';
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
          const arrayBuffer = await file.arrayBuffer();
          const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          let fullText = '';
          for (let p = 1; p <= pdf.numPages; p++) {
            const page = await pdf.getPage(p);
            const content = await page.getTextContent();
            fullText += content.items.map((item: any) => (item as any).str).join(' ') + '\n';
          }
          text = fullText;
        } else {
          text = await file.text();
        }

        if (text.trim()) {
          newEntries.push({
            id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            content: text.trim()
          });
        } else {
          hasError = true;
          showToast(`${file.name} appears empty or unreadable.`, 'error');
        }
      } catch (err) {
        hasError = true;
        console.error(`Failed to parse ${file.name}`, err);
        showToast(`Failed to read ${file.name}. Try TXT, MD, or text-based PDF.`, 'error');
      }
    }

    setIsUploadingKB(false);
    e.target.value = '';

    if (newEntries.length > 0) {
      const merged = [...knowledgeBase, ...newEntries];
      setKnowledgeBase(merged);
      if (!hasError) {
        showToast(`${newEntries.length} script skill file(s) added — learning Viral DNA now...`, 'info');
      }
      // Automatically learn & build strategy from uploaded script skills
      void trainAgent(merged);
    }
  };

  const removeKBEntry = (id: string) => {
    const {
      setKnowledgeBase,
    } = ctxRef.current;
    setKnowledgeBase((prev: KnowledgeBaseEntry[]) => prev.filter((e: KnowledgeBaseEntry) => e.id !== id));
  };


  const addToTimeline = (item: any) => {
    const {
      timeline, setTimeline, durationSeconds,
    } = ctxRef.current;
    if (item.type !== 'video' && item.type !== 'audio') return;

    // Use the current duration setting or the item's duration if it's audio
    const duration = item.type === 'audio' ? (item.duration || 8) : parseInt(durationSeconds);

    const newEntry: TimelineItem = {
      id: Date.now().toString(),
      url: item.url,
      start: 0,
      end: duration,
      duration: duration,
      type: item.type as 'video' | 'audio'
    };
    setTimeline([...timeline, newEntry]);
  };

  const removeFromTimeline = (id: string) => {
    const {
      timeline, setTimeline, selectedTimelineId, setSelectedTimelineId,
    } = ctxRef.current;
    setTimeline(timeline.filter((t: TimelineItem) => t.id !== id));
    if (selectedTimelineId === id) setSelectedTimelineId(null);
  };

  const updateTimelineItem = (id: string, updates: Partial<TimelineItem>) => {
    const {
      timeline, setTimeline,
    } = ctxRef.current;
    setTimeline(timeline.map((t: TimelineItem) => t.id === id ? { ...t, ...updates } : t));
  };

  const moveTimelineItem = (index: number, direction: 'left' | 'right') => {
    const {
      timeline, setTimeline,
    } = ctxRef.current;
    const newTimeline = [...timeline];
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= timeline.length) return;

    [newTimeline[index], newTimeline[targetIndex]] = [newTimeline[targetIndex], newTimeline[index]];
    setTimeline(newTimeline);
  };

  const processTimeline = async (itemsToProcessArg?: TimelineItem[], useCrossfade = true): Promise<boolean> => {
    const {
      timeline, setIsProcessingTimeline, showToast, handleApiError, videoResolution, setRenderMode, setGeneratedVideo, addToGallery, ffmpegRef,
    } = ctxRef.current;
    const itemsToProcess: TimelineItem[] = itemsToProcessArg ?? ctxRef.current.timeline;
    if (itemsToProcess.length === 0) return false;
    setIsProcessingTimeline(true);
    try {
      const ffmpeg = ffmpegRef.current;
      if (!ffmpeg.loaded) {
        const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
        await ffmpeg.load({
          coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
          wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
        });
      }

      const inputFiles = [];
      // Cap FFmpeg.wasm fallback at 720p (1080p x 30s can exceed browser WASM memory) and match server 30fps / 48kHz / setsar=1 parity
      const isPortrait = ctxRef.current.aspectRatio !== '16:9';
      const res = isPortrait ? '720x1280' : '1280x720';
      const [width, height] = res.split('x');

      for (let i = 0; i < itemsToProcess.length; i++) {
        const item = itemsToProcess[i];
        const inputName = item.type === 'video' ? `input${i}.mp4` : `input${i}.wav`;
        const outputName = `output${i}.mp4`;
        
        const fileData = await fetchFile(item.url);
        await ffmpeg.writeFile(inputName, fileData);

        if (item.type === 'video') {
          // Trim and normalize video to match server pipeline parity (fps=30, setsar=1, yuv420p, 48kHz stereo)
          await ffmpeg.exec([
            '-ss', item.start.toString(),
            '-to', item.end.toString(),
            '-i', inputName,
            '-vf', `fps=30,scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,format=yuv420p`,
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-c:a', 'aac',
            '-ar', '48000',
            '-ac', '2',
            outputName
          ]);
        } else {
          // Convert audio to video with black background
          const duration = item.end - item.start;
          await ffmpeg.exec([
            '-ss', item.start.toString(),
            '-to', item.end.toString(),
            '-f', 'lavfi',
            '-i', `color=c=black:s=${res}:r=30`,
            '-i', inputName,
            '-t', duration.toString(),
            '-vf', 'setsar=1,format=yuv420p',
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-c:a', 'aac',
            '-ar', '48000',
            '-ac', '2',
            '-shortest',
            outputName
          ]);
        }
        inputFiles.push(outputName);
      }

      // Merge command with matched 0.12s xfade + acrossfade (zero A/V sync drift)
      if (inputFiles.length === 1) {
        await ffmpeg.exec(['-i', inputFiles[0], '-c', 'copy', 'final.mp4']);
      } else {
        if (!useCrossfade) {
          const videoInputs = inputFiles.map((_, i) => `[${i}:v:0][${i}:a:0]`).join('');
          await ffmpeg.exec([
            ...inputFiles.flatMap((file: string) => ['-i', file]),
            '-filter_complex', `${videoInputs}concat=n=${inputFiles.length}:v=1:a=1[outv][outa]`,
            '-map', '[outv]',
            '-map', '[outa]',
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-c:a', 'aac',
            '-ar', '48000',
            '-ac', '2',
            'final.mp4'
          ]);
        } else if (inputFiles.length <= 10) {
          let filterComplex = '';
          let lastOutput = '[0:v]';
          let lastAudio = '[0:a]';
          const transitionDuration = 0.12; // Matched 120ms video+audio crossfade (zero lip-sync slip)
          let accumulatedOffset = 0;

          const durations = itemsToProcess.map(item => item.end - item.start);

          for (let i = 0; i < inputFiles.length - 1; i++) {
            const nextInput = `[${i + 1}:v]`;
            const nextAudio = `[${i + 1}:a]`;
            const outputName = `vfade${i}`;
            const audioOutputName = `afade${i}`;
            
            accumulatedOffset += durations[i] - transitionDuration;
            
            filterComplex += `${lastOutput}${nextInput}xfade=transition=fade:duration=${transitionDuration}:offset=${accumulatedOffset.toFixed(3)}[${outputName}];`;
            filterComplex += `${lastAudio}${nextAudio}acrossfade=d=${transitionDuration}:c1=tri:c2=tri[${audioOutputName}];`;
            
            lastOutput = `[${outputName}]`;
            lastAudio = `[${audioOutputName}]`;
          }

          const inputs = inputFiles.flatMap((f) => ['-i', f]);
          await ffmpeg.exec([
            ...inputs,
            '-filter_complex', filterComplex.slice(0, -1),
            '-map', lastOutput,
            '-map', lastAudio,
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-c:a', 'aac',
            '-ar', '48000',
            '-ac', '2',
            'final.mp4'
          ]);
        } else {
          // Fallback to simple concat for many files to avoid complex filter limits
          const listContent = inputFiles.map((f: string) => `file ${f}`).join('\n');
          await ffmpeg.writeFile('list.txt', listContent);
          await ffmpeg.exec([
            '-f', 'concat',
            '-safe', '0',
            '-i', 'list.txt',
            '-c', 'copy',
            'final.mp4'
          ]);
        }
      }

      const data = await ffmpeg.readFile('final.mp4');
      const url = URL.createObjectURL(new Blob([(data as any).buffer], { type: 'video/mp4' }));

      setGeneratedVideo(url);
      addToGallery({ id: Date.now().toString(), type: 'video', url });
      setRenderMode('video');
      showToast("Video rendered successfully!", "success");
      return true;
    } catch (e) {
      handleApiError(e, "Video processing");
      return false;
    } finally {
      setIsProcessingTimeline(false);
    }
  };


  return {
    fetchImageAsBlob, handleUploadTemplateUgc, handleDeleteTemplate,
    handleTimelineClick, handleDragEnd,
    handleAdminLogin, trainAgent, testApiConnection,
    handleKBUpload, removeKBEntry,
    addToTimeline, removeFromTimeline, updateTimelineItem, moveTimelineItem, processTimeline,
  };
}
