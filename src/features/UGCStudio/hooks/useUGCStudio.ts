import React, { useState, useEffect, useRef } from 'react';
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
  getFreeImagesRemaining,
  consumeFreeImage,
  isGptImageModel
} from '../../../utils/freeTierTracker';

import { useUGCAssets } from './useUGCAssets';
import { useUGCAudio } from './useUGCAudio';
import { useUGCGallery } from './useUGCGallery';

export function useUGCStudio() {
  const { spend, refund, canAfford } = useShorts();
  const userProfile = useAppStore(state => state.userProfile as { id?: string; role?: string; email?: string } | null);
  const currentUserId = userProfile?.id || 'local_user';
  const isGlobalAdmin = Boolean((userProfile as any)?.email === 'premspaw@gmail.com');
  const storeIsAdmin = useAppStore(state => state.isAdmin);
  const isAdmin = Boolean(isGlobalAdmin || (storeIsAdmin && (userProfile as any)?.email === 'premspaw@gmail.com'));

  const [activeTab, setActiveTab] = useState<'ugc' | 'podcast' | 'talking-head' | 'ai-avatar' | 'home-tour' | 'edit'>('ugc');

    // Only user-supplied keys may be used by a browser SDK.
    const getApiKey = () => localStorage.getItem('GOOGLE_API_KEY') || (window as any).aistudio?.apiKey || '';
  const getAI = () => {
    const key = getApiKey();
    if (!key) throw new Error("No API Key detected. Please provide a Gemini API Key in Settings.");
    
    return new GoogleGenAI({ 
        apiKey: key
    });
  };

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

  const [dbSceneTemplates, setDbSceneTemplates] = useState(SCENE_TEMPLATES);

  useEffect(() => {
    const fetchTemplates = async () => {
      if (!supabase) return; // Fix Typescript 'possibly null' error
      try {
        const { data, error } = await supabase.from('ugc_scene_templates').select('*').order('created_at', { ascending: false });
        if (!error && data && data.length > 0) {
          setDbSceneTemplates([...data, ...SCENE_TEMPLATES]);
        }
      } catch (err) {
        console.warn('Failed to fetch scene templates', err);
      }
    };
    fetchTemplates();
  }, []);

  const [showUploadForm, setShowUploadForm] = useState(false);

  const handleUploadTemplateUgc = async () => {
    const title = (document.getElementById('ugcTplTitle') as HTMLInputElement)?.value;
    const context = (document.getElementById('ugcTplContext') as HTMLInputElement)?.value;
    const prompt = (document.getElementById('ugcTplPrompt') as HTMLTextAreaElement)?.value;
    const fileInput = document.getElementById('ugcTplFile') as HTMLInputElement;
    const file = fileInput?.files?.[0];

    if (!title || !prompt || !file) {
      showToast('Please fill headline title, prompt, and attach a file.', 'error');
      return;
    }
    try {
      const reader = new FileReader();
      const base64: string = await new Promise((res, rej) => { reader.onload = e => res(e.target!.result as string); reader.onerror = rej; reader.readAsDataURL(file); });
      const uploadResp = await fetch('/api/upload-asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: base64, type: file.type.startsWith('video') ? 'video' : 'image', userId: null })
      });
      const uploadData = await uploadResp.json();
      if (!uploadData.url) throw new Error('Upload failed');
      if (!supabase) return;
      const { error: dbError } = await supabase.from('ugc_scene_templates').insert({
        title, scene_context: context, prompt, img: uploadData.url
      });
      if (dbError) throw dbError;

      showToast('Template Uploaded Successfully!', 'success');
      setShowUploadForm(false);
      
      const { data } = await supabase.from('ugc_scene_templates').select('*').order('created_at', { ascending: false });
      if (data) setDbSceneTemplates([...data, ...SCENE_TEMPLATES]);
    } catch (err: any) {
      console.error(err);
      showToast('Upload failed: ' + err.message, 'error');
    }
  };

  const handleDeleteTemplate = async (templateId: any) => {
    if (!window.confirm('Delete this template permanently?')) return;
    if (!supabase) return;
    try {
      const { error } = await supabase
        .from('ugc_scene_templates')
        .delete()
        .eq('id', templateId);
      if (error) throw error;
      
      setDbSceneTemplates(prev => prev.filter(t => t.id !== templateId));
    } catch (err: any) {
      showToast('Failed to delete: ' + err.message, 'error');
    }
  };

  // ── Hooks Integration ──────────────────────────────────────────────────────
  const {
    characterImg, setCharacterImg,
    productImg, setProductImg,
    locationImg, setLocationImg,
    thPersonImg, setThPersonImg,
    thProductImg, setThProductImg,
    thLocationImg, setThLocationImg,
    podcastHost1Img, setPodcastHost1Img,
    podcastHost2Img, setPodcastHost2Img,
    podcastProductImg, setPodcastProductImg,
    sourceVideo, setSourceVideo,
  } = useUGCAssets();

  // u{2500}u{2500} Reference video (motion placeholder) for Omni Flash motion-match u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}u{2500}
  const [refVideoFile, setRefVideoFile] = useState<File | null>(null);
  const [refVideoUrl, setRefVideoUrl] = useState<string | null>(null);
  const [refVideoDuration, setRefVideoDuration] = useState<number>(0);
  const [isGeneratingMotionRef, setIsGeneratingMotionRef] = useState(false);
  const [isAnalyzingMotionRefVideo, setIsAnalyzingMotionRefVideo] = useState(false);
  const [analysisMotionRefProgress, setAnalysisMotionRefProgress] = useState('');
  const [host1Voice, setHost1Voice] = useState('Aoede');
  const [host2Voice, setHost2Voice] = useState('Puck');
  const [host1Name, setHost1Name] = useState('Host 1');
  const [host2Name, setHost2Name] = useState('Host 2');
  const [podcastScene, setPodcastScene] = useState('');
  const [podcastDirectorNote, setPodcastDirectorNote] = useState('');

  const [productTags, setProductTags] = useState<string[]>([]);
  const [productAnalysis, setProductAnalysis] = useState<{ productName?: string; description?: string; keyBenefits?: string[]; targetAudience?: string; useCases?: string[] } | null>(null);
  const [productDetails, setProductDetails] = useState('');
  const productAnalysisPromiseRef = useRef<Promise<any> | null>(null);
  const [locationDetails, setLocationDetails] = useState('');
  const locationAnalysisPromiseRef = useRef<Promise<string | null> | null>(null);
  const [userPrompt, setUserPrompt] = useState('');
  const [script, setScript] = useState('');
  const [scriptDuration, setScriptDuration] = useState('15 seconds');
  const [scriptModel, setScriptModel] = useState<'omni'>('omni');
  const [selectedScriptTone, setSelectedScriptTone] = useState('viral_marketing');
  const [selectedNiche, setSelectedNiche] = useState('none');
  const [videoPrompt, setVideoPrompt] = useState('');
  const [scenes, setScenes] = useState<Scene[]>([
    { id: '1', prompt: '', isApproved: false }
  ]);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);

  // Timeline state moved up so it can be passed to useUGCAudio
  const [timeline, setTimeline] = useState<TimelineItem[]>(() => {
    const saved = localStorage.getItem('ugc_timeline_cache');
    try { return saved ? JSON.parse(saved) : []; } catch { return []; }
  });
  const [zoomLevel, setZoomLevel] = useState(40);
  const [selectedTimelineId, setSelectedTimelineId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isProcessingTimeline, setIsProcessingTimeline] = useState(false);
  const [isTimelineOpen, setIsTimelineOpen] = useState(true);

  // ── Toast + Error helpers (declared early so useUGCAudio can receive them) ──
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const handleApiError = (e: any, context: string) => {
    const errorDetails = {
      message: e?.message || (typeof e === 'string' ? e : ''),
      name: e?.name,
      status: e?.status || e?.code,
      stack: e?.stack,
      response: e?.response,
      cause: e?.cause,
      raw: e,
    };
    console.error(`[${context}] failed →`, errorDetails);
    console.error(`[${context}] error stringified →`, JSON.stringify(e, Object.getOwnPropertyNames(e || {})));

    const sanitizedMsg = sanitizeUserErrorMessage(e, context);
    showToast(sanitizedMsg, 'error');

    if (sanitizedMsg.toLowerCase().includes('insufficient shorts balance')) {
      useAppStore.getState().setActiveTab('pricing');
    }
  };

  const {
    audioData,
    setAudioData,
    audioUrl,
    setAudioUrl,
    currentAudio,
    setCurrentAudio,
    isAudioPlaying,
    setIsAudioPlaying,
    isGeneratingAudio,
    uploadedAudioFile,
    setUploadedAudioFile,
    language,
    setLanguage,
    voice,
    setVoice,
    generateVoice,
    toggleAudio,
  } = useUGCAudio({
    script,
    activeTab,
    host1Voice,
    host2Voice,
    host1Name,
    host2Name,
    podcastScene,
    podcastDirectorNote,
    setTimeline,
    setScenes,
    handleApiError,
  });

  // Talking Head generated states (reference images are now inside useUGCAssets)
  const [thGeneratedImg, setThGeneratedImg] = useState<string>('');
  const [thGeneratedVideo, setThGeneratedVideo] = useState<string>('');
  const [thScript, setThScript] = useState<string>('');
  const [thEngine, setThEngine] = useState<'omni-flash-1.2' | 'omni-flash'>('omni-flash-1.2');
  const [thAnimation, setThAnimation] = useState<string>('none');
  const [thIsGeneratingImg, setThIsGeneratingImg] = useState(false);
  const [thIsGeneratingVideo, setThIsGeneratingVideo] = useState(false);
  const [thVideoProgress, setThVideoProgress] = useState('');
  const [thDuration, setThDuration] = useState<'4' | '6' | '8' | '10' | '15'>('15');
  const [thAspectRatio, setThAspectRatio] = useState<'9:16' | '16:9'>('9:16');

  const [voiceSampleFile, setVoiceSampleFile] = useState<File | null>(null);
  const [voiceSampleName, setVoiceSampleName] = useState<string | null>(null);
  const [voiceStyle, setVoiceStyle] = useState<string>('');
  const [voiceTranscript, setVoiceTranscript] = useState<string>('');
  const [isAnalyzingVoice, setIsAnalyzingVoice] = useState(false);
  const [imageStyle, setImageStyle] = useState<'studio' | 'ultra-realistic' | 'iphone' | 'short' | 'normal' | 'cinematic'>('ultra-realistic');
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9' | '1:1'>('9:16');
  const [durationSeconds, setDurationSeconds] = useState<'4' | '6' | '8' | '10' | '15' | '30'>('15');
  const [includeAudio, setIncludeAudio] = useState(true);
  const [videoResolution, setVideoResolution] = useState<'720p' | '1080p'>('720p');
  const [selectedVideoStyle, setSelectedVideoStyle] = useState<'calm' | 'energetic' | 'action' | 'professional' | 'casual' | 'storytelling'>('calm');
  const [selectedSceneStyle, setSelectedSceneStyle] = useState<string>('normal_talking');
  const [isPerformanceStyleExpanded, setIsPerformanceStyleExpanded] = useState(false);

  const [renderMode, setRenderMode] = useState<'image' | 'video'>('image');
  const [generatedImg, setGeneratedImg] = useState('');
  const [imageEditPrompt, setImageEditPrompt] = useState('');
  const [imageSuggestions, setImageSuggestions] = useState<string[]>([]);
  const [isGeneratingSuggestions, setIsGeneratingSuggestions] = useState(false);
  const [isRegeneratingImage, setIsRegeneratingImage] = useState(false);
  const [isRefinementOpen, setIsRefinementOpen] = useState(false);
  const [isExpandModalOpen, setIsExpandModalOpen] = useState(false);
  const [generatedVideo, setGeneratedVideo] = useState('');
  const [isAnalyzingVideo, setIsAnalyzingVideo] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState('');
  const [montageOptions, setMontageOptions] = useState<{ id: string, title: string, prompt: string, icon: string }[]>([]);
  const [selectedMontageOption, setSelectedMontageOption] = useState<{ id: string, title: string, prompt: string, icon: string } | null>(null);
  const [montagePrompt, setMontagePrompt] = useState('');
  const [isMontageApproved, setIsMontageApproved] = useState(false);
  const [isGeneratingMontageOptions, setIsGeneratingMontageOptions] = useState(false);
  const [showMontageOptions, setShowMontageOptions] = useState(false);
  const [montageGeneratedImg, setMontageGeneratedImg] = useState<string>('');
  const [isGeneratingMontageImg, setIsGeneratingMontageImg] = useState(false);
  const [montageImgProgressMsg, setMontageImgProgressMsg] = useState('');
  const [montageImgExpanded, setMontageImgExpanded] = useState(false);
  const [montageAudioEnabled, setMontageAudioEnabled] = useState(false);
  const [montageDuration, setMontageDuration] = useState<'4' | '6' | '8'>('4');

  const totalTimelineDuration = timeline.reduce((acc: number, t: TimelineItem) => acc + (t.end - t.start), 0);

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const newTime = Math.max(0, Math.min(x / zoomLevel, totalTimelineDuration));
    setCurrentTime(newTime);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setTimeline((items: TimelineItem[]) => {
        const oldIndex = items.findIndex((item: TimelineItem) => item.id === active.id);
        const newIndex = items.findIndex((item: TimelineItem) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        // Prevent scrolling if space is pressed
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          setIsPlaying(prev => !prev);
        }
      }
      if (e.code === 'Escape') {
        setMontageImgExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setCurrentTime((prev: number) => {
          if (prev >= totalTimelineDuration) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 0.05;
        });
      }, 50);
    }
    return () => { if (interval) clearInterval(interval); };
  }, [isPlaying, totalTimelineDuration]);

  // Debounced — avoids blocking main thread on every timeline update
  useEffect(() => {
    const timer = setTimeout(() => {
      localStorage.setItem('ugc_timeline_cache', JSON.stringify(timeline));
    }, 600);
    return () => clearTimeout(timer);
  }, [timeline]);

  const {
    projects,
    setProjects,
    activeProjectId,
    setActiveProjectId,
    deleteProject,
    gallery,
    rawGallery,
    setGallery,
    galleryTab,
    setGalleryTab,
    galleryExpandItem,
    setGalleryExpandItem,
    addToGallery,
    updateGalleryItem,
  } = useUGCGallery(currentUserId);
  const setIsAdmin = useAppStore(state => state.setIsAdmin);
  const showAdminLogin = useAppStore(state => state.showAdminLogin);
  const setShowAdminLogin = useAppStore(state => state.setShowAdminLogin);
  const setUserShorts = useAppStore(state => state.setUserShorts);
  const [adminPassword, setAdminPassword] = useState('');

  const [freeVideoActive, setFreeVideoActive] = useState(() => hasFreeVideoAvailable(currentUserId));
  const [freeImagesLeft, setFreeImagesLeft] = useState(() => getFreeImagesRemaining(currentUserId));

  useEffect(() => {
    const handleUpdate = () => {
      setFreeVideoActive(hasFreeVideoAvailable(currentUserId));
      setFreeImagesLeft(getFreeImagesRemaining(currentUserId));
    };
    window.addEventListener('zerolens_freetier_updated', handleUpdate);
    return () => window.removeEventListener('zerolens_freetier_updated', handleUpdate);
  }, [currentUserId]);

  const [trainedStrategy, setTrainedStrategy] = useState<string>(() => {
    return localStorage.getItem('ugc_trained_strategy') || '';
  });
  const [isTraining, setIsTraining] = useState(false);
  const [isTestingApi, setIsTestingApi] = useState(false);

  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseEntry[]>(() => {
    const saved = localStorage.getItem('ugc_knowledge_base');
    try { return saved ? JSON.parse(saved) : []; } catch { return []; }
  });

  // Debounced — avoids blocking main thread on every knowledge base update
  useEffect(() => {
    const timer = setTimeout(() => {
      localStorage.setItem('ugc_knowledge_base', JSON.stringify(knowledgeBase));
    }, 600);
    return () => clearTimeout(timer);
  }, [knowledgeBase]);

  useEffect(() => {
    const timer = setTimeout(() => {
      localStorage.setItem('ugc_trained_strategy', trainedStrategy);
    }, 600);
    return () => clearTimeout(timer);
  }, [trainedStrategy]);

  useEffect(() => {
    if ((userProfile as any)?.email === 'premspaw@gmail.com') {
      setUserShorts(15000);
    }
  }, [userProfile]);

  const handleAdminLogin = async () => {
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
        setUserShorts(15000);
        showToast('Admin mode ON — 15,000 credits loaded', 'success');
      } else {
        alert('Invalid password');
      }
    } catch (e) {
      showToast('Network or server error during admin verification', 'error');
    }
  };

  const trainAgent = async () => {
    if (knowledgeBase.length === 0) return;

    setIsTraining(true);
    try {
      const ai = getAI();
      const allContent = knowledgeBase.map((kb: KnowledgeBaseEntry) => kb.content).join('\n\n---\n\n');

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze the following viral UGC scripts and documents. 
        Extract a "Viral Strategy" that includes:
        1. Common Hook Patterns
        2. Pacing and Timing Secrets
        3. Emotional Triggers used
        4. Call to Action (CTA) variations that convert.
        
        SCRIPTS TO ANALYZE:
        ${allContent}
        
        Return a concise, high-impact "Viral Strategy" that can be used to guide future script generation.`,
      });

      const strategy = response.text || '';
      setTrainedStrategy(strategy);
    } catch (error) {
      console.error('Training failed:', error);
    } finally {
      setIsTraining(false);
    }
  };

  const testApiConnection = async () => {
    setIsTestingApi(true);
    try {
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: "API Connection Test. Respond with 'OK' if you can hear me.",
      });
      if (response.text?.toLowerCase().includes('ok')) {
        showToast("API Connection Verified: Success", "success");
      } else {
        showToast("API Connection Verified: Unexpected Response", "info");
      }
    } catch (error) {
      handleApiError(error, "API Connection Test");
    } finally {
      setIsTestingApi(false);
    }
  };

  const [sceneContext, setSceneContext] = useState('Studio (Default)');
  const [isUploadingKB, setIsUploadingKB] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  // Auto-close left sidebar on mobile when Scene Templates side panel opens
  useEffect(() => {
    if (showTemplates && typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  }, [showTemplates]);
  const [leftPanelMode, setLeftPanelMode] = useState<'image' | 'video'>('video');
  const [imgEngine, setImgEngine] = useState<'nb2' | 'gpt-image-2.5-sunburst' | 'gpt-image-2.5-flare' | 'gpt2' | 'nb2-lite' | 'nb2-open' | 'nano_banana' | 'nano-banana-pro' | 'sd' | 'imagen'>('nb2-lite');
  const [gpt2Quality, setGpt2Quality] = useState<'low' | 'medium' | 'high' | 'xhigh' | 'max' | 'auto'>('auto');
  const [isGalleryOpen, setIsGalleryOpen] = useState(true);
  const [inpaintImg, setInpaintImg] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => typeof window !== 'undefined' ? window.innerWidth > 768 : true);
  const [mobileTab, setMobileTab] = useState<'controls' | 'gallery'>('controls');
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => {
      const mobile = typeof window !== 'undefined' && window.innerWidth < 768;
      setIsMobile(prev => (prev !== mobile ? mobile : prev));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  const [attachedRefImage, setAttachedRefImage] = useState<string | null>(null);
  const [attachedRefImages, setAttachedRefImages] = useState<string[]>([]);
  const [spokenDialog, setSpokenDialog] = useState<string>('');
  const [splitScenes, setSplitScenes] = useState<SplitScene[]>([]);
  const [isGeneratingSplitPrompt, setIsGeneratingSplitPrompt] = useState(false);
  const [isGeneratingGeneralPrompt, setIsGeneratingGeneralPrompt] = useState(false);
  const [activeSplitTab, setActiveSplitTab] = useState(0);
  const [selectedPromptVariant, setSelectedPromptVariant] = useState(0);
  const [multiShotPrompt, setMultiShotPrompt] = useState(false);
  const [videoOutputMode, setVideoOutputMode] = useState<'normal' | 'multi-ref'>('normal');
  const [selectedMultiShotPreset, setSelectedMultiShotPreset] = useState('auto');
  const [selectedCameraPreset, setSelectedCameraPreset] = useState('auto');
  const [chatTab, setChatTab] = useState<'script' | 'video'>('script');
  const [isChatCollapsed, setIsChatCollapsed] = useState(false);
  const [videoGenMode, setVideoGenMode] = useState<'omni-flash-1.2' | 'omni-flash' | 'seedance-fast' | 'seedance-2.5' | 'montage'>('omni-flash-1.2');
  const [showVideoMontageOptions, setShowVideoMontageOptions] = useState(false);
  const [showLiveGuide, setShowLiveGuide] = useState(false);
  const [showPromptDropdown, setShowPromptDropdown] = useState(false);

  const handleScriptModelChange = (model: 'omni' = 'omni') => {
    setScriptModel('omni');
    setVideoGenMode('omni-flash-1.2');
    setDurationSeconds('15');
    const prior = parseInt(scriptDuration) || 15;
    setScriptDuration(String(Math.min(60, Math.max(15, Math.round(prior / 15) * 15))) + ' seconds');
  };


  const timerRef = React.useRef<NodeJS.Timeout | null>(null);
  const studioVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const [isStudioVideoPlaying, setIsStudioVideoPlaying] = useState(false);

  const resetSidebarTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setShowTemplates(false);
    }, 10000);
  };

  useEffect(() => {
    if (showTemplates) {
      resetSidebarTimer();
    } else {
      if (timerRef.current) clearTimeout(timerRef.current);
    }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [showTemplates]);

  useEffect(() => {
    if (videoGenMode === 'seedance-2.5') {
      if (durationSeconds !== '15' && durationSeconds !== '30') {
        setDurationSeconds('15');
      }
    } else if (videoGenMode === 'seedance-fast') {
      setDurationSeconds('15');
      if (videoResolution === '1080p') {
        setVideoResolution('720p');
      }
    } else {
      // Omni Flash 1.2 generates 15s clips
      if (durationSeconds !== '15') {
        setDurationSeconds('15');
      }
    }
  }, [videoGenMode]);

  useEffect(() => {
    setThDuration('10');
  }, [thEngine]);

  // First-party API authentication is handled by src/lib/authenticatedFetch.js.
  // Never attach credentials by matching an arbitrary URL substring.

  const handleKBUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingKB(true);
    const newEntries: { id: string, name: string, content: string }[] = [];
    let hasError = false;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        let text = '';
        if (file.type === 'application/pdf') {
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
            id: Math.random().toString(36).substring(7),
            name: file.name,
            content: text
          });
        }
      } catch (err) {
        hasError = true;
        console.error(`Failed to parse ${file.name}`, err);
        alert(`Failed to parse ${file.name}. Please check console for details.`);
      }
    }

    if (newEntries.length > 0) {
      setKnowledgeBase((prev: KnowledgeBaseEntry[]) => [...prev, ...newEntries]);
      if (!hasError) showToast(`${newEntries.length} document(s) loaded successfully into Viral DNA!`, 'success');
    }

    setIsUploadingKB(false);
    e.target.value = '';
  };

  const removeKBEntry = (id: string) => {
    setKnowledgeBase((prev: KnowledgeBaseEntry[]) => prev.filter((e: KnowledgeBaseEntry) => e.id !== id));
  };

  const ffmpegRef = React.useRef(new FFmpeg());



  const addToTimeline = (item: any) => {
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
    setTimeline(timeline.filter((t: TimelineItem) => t.id !== id));
    if (selectedTimelineId === id) setSelectedTimelineId(null);
  };

  const updateTimelineItem = (id: string, updates: Partial<TimelineItem>) => {
    setTimeline(timeline.map((t: TimelineItem) => t.id === id ? { ...t, ...updates } : t));
  };

  const moveTimelineItem = (index: number, direction: 'left' | 'right') => {
    const newTimeline = [...timeline];
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= timeline.length) return;

    [newTimeline[index], newTimeline[targetIndex]] = [newTimeline[targetIndex], newTimeline[index]];
    setTimeline(newTimeline);
  };

  const processTimeline = async (itemsToProcess: TimelineItem[] = timeline, useCrossfade = true): Promise<boolean> => {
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
      const res = videoResolution === '1080p' ? '1920x1080' : '1280x720';
      const [width, height] = res.split('x');

      for (let i = 0; i < itemsToProcess.length; i++) {
        const item = itemsToProcess[i];
        const inputName = item.type === 'video' ? `input${i}.mp4` : `input${i}.wav`;
        const outputName = `output${i}.mp4`;
        
        const fileData = await fetchFile(item.url);
        await ffmpeg.writeFile(inputName, fileData);

        if (item.type === 'video') {
          // Trim and normalize video
          await ffmpeg.exec([
            '-ss', item.start.toString(),
            '-to', item.end.toString(),
            '-i', inputName,
            '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,format=yuv420p`,
            '-r', '30',
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-c:a', 'aac',
            '-ar', '44100',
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
            '-vf', 'format=yuv420p',
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-c:a', 'aac',
            '-ar', '44100',
            '-ac', '2',
            '-shortest',
            outputName
          ]);
        }
        inputFiles.push(outputName);
      }

      // Merge command with crossfades
      if (inputFiles.length === 1) {
        await ffmpeg.exec(['-i', inputFiles[0], '-c', 'copy', 'final.mp4']);
      } else {
        // For multiple files, we'll use xfade. 
        // This is complex for many files, so we'll use a simpler approach: 
        // Sequential crossfades or just a clean concat if it's too many.
        // Let's try a sequential approach for up to 10 clips, otherwise fallback to concat.
        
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
            'final.mp4'
          ]);
        } else if (inputFiles.length <= 10) {
          let filterComplex = '';
          let lastOutput = '[0:v]';
          let lastAudio = '[0:a]';
          const transitionDuration = 0.5; // 0.5s crossfade
          let accumulatedOffset = 0;

          // We need to know durations of each processed clip
          const durations = itemsToProcess.map(item => item.end - item.start);

          for (let i = 0; i < inputFiles.length - 1; i++) {
            const nextInput = `[${i + 1}:v]`;
            const nextAudio = `[${i + 1}:a]`;
            const outputName = `vfade${i}`;
            const audioOutputName = `afade${i}`;
            
            accumulatedOffset += durations[i] - transitionDuration;
            
            filterComplex += `${lastOutput}${nextInput}xfade=transition=fade:duration=${transitionDuration}:offset=${accumulatedOffset}[${outputName}];`;
            filterComplex += `${lastAudio}${nextAudio}acrossfade=d=${transitionDuration}[${audioOutputName}];`;
            
            lastOutput = `[${outputName}]`;
            lastAudio = `[${audioOutputName}]`;
          }

          const inputs = inputFiles.flatMap((f, i) => ['-i', f]);
          await ffmpeg.exec([
            ...inputs,
            '-filter_complex', filterComplex.slice(0, -1),
            '-map', lastOutput,
            '-map', lastAudio,
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-c:a', 'aac',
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

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isExtractingPrompts, setIsExtractingPrompts] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageProgressMsg, setImageProgressMsg] = useState('');
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoProgressMsg, setVideoProgressMsg] = useState('');
  const [videoError, setVideoError] = useState('');
  const [videoTimedOut, setVideoTimedOut] = useState(false);

  // showToast and handleApiError are declared earlier (above useUGCAudio)

  const [hasPaidKey, setHasPaidKey] = useState(true);

  useEffect(() => {
    const checkKey = async () => {
      if (getApiKey()) {
        setHasPaidKey(true);
        return;
      }
      if ((window as any).aistudio?.hasSelectedApiKey) {
        const selected = await (window as any).aistudio.hasSelectedApiKey();
        setHasPaidKey(selected);
      }
    };
    checkKey();
  }, []);

  // toggleAudio is provided by useUGCAudio hook (declared above)

  useEffect(() => {
    if (currentAudio) {
      currentAudio.pause();
      setCurrentAudio(null);
      setIsAudioPlaying(false);
    }
  }, [audioUrl]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'character' | 'product' | 'location' | 'generated' | 'podcastHost1' | 'podcastHost2' | 'podcastProduct') => {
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
    else if (type === 'podcastProduct') setPodcastProductImg({ url, file });
    else if (type === 'product') {
      setProductImg({ url, file });
      setProductAnalysis(null);
      setProductDetails('');
      setMontageOptions([]);
      productAnalysisPromiseRef.current = null;
    } else {
      setGeneratedImg(url);
      setScenes((prev: Scene[]) => prev.map((s: Scene, i: number) => i === activeSceneIndex ? { ...s, image: url } : s));
      addToGallery({ id: Date.now().toString(), type: 'image', url });
    }
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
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
          model: 'gemini-3.8-flash',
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

  const analyzeMotionReferenceVideo = async () => {
    if (!refVideoFile) return;
    setIsAnalyzingMotionRefVideo(true);
    setAnalysisMotionRefProgress('Reading Video File...');
    try {
      const base64Video = await fileToBase64(refVideoFile);
      
      setAnalysisMotionRefProgress('Extracting Dialogue & Actions...');
      const apiKey = getApiKey();
      const body: any = {
        parts: [
          { 
            inlineData: { 
              mimeType: refVideoFile.type || 'video/mp4', 
              data: base64Video 
            } 
          },
          { text: 'Analyze this short UGC motion reference. Transcribe the exact audible dialogue. Describe sequential, time-coded body and hand movements, facial expressions, camera framing and movement, and visible product interaction. Do not describe the person’s identity or appearance; the uploaded creator, product, and location references replace those assets. Summarize the tone and pacing. Return JSON with characterActions, script, and toneSummary.' }
        ],
        model: 'gemini-3.8-flash',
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

        if (parsed.length > 0) {
          setSplitScenes(parsed);
          setActiveSplitTab(0);
          setVideoPrompt(parsed[0].prompt || '');
          setChatTab('video');
          showToast('Dialogue & visual cues extracted and split successfully!', 'success');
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
    try {
      const imageSource = targetImg.file || targetImg.url;
      if (!imageSource) throw new Error('Product image data is missing. Please upload the product image again.');
      // Large camera photos add upload/encoding time without improving label
      // and packaging recognition. Keep product analysis inputs bounded.
      const imagePart = targetImg.file instanceof Blob
        ? { inlineData: { data: await resizeImage(targetImg.file, 1400), mimeType: 'image/jpeg' } }
        : await fileToGenerativePart(imageSource);
      const productPrompt = `You are an expert product analyst and UGC marketing strategist. Deeply analyze this product image and extract every detail you can observe or reasonably infer.

Return a detailed JSON with:
- "productName": The exact product name or best guess
- "description": A rich, detailed 4-6 sentence description covering appearance and likely materials or ingredients
- "keyBenefits": Array of 4-6 specific benefits or selling points
- "targetAudience": Who this product is ideal for
- "useCases": Array of 3-4 occasions or use cases
- "tags": Array of 6-10 descriptive keywords for search and categorization`;
      const generationConfig = {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            productName: { type: 'STRING' },
            description: { type: 'STRING' },
            keyBenefits: { type: 'ARRAY', items: { type: 'STRING' } },
            targetAudience: { type: 'STRING' },
            useCases: { type: 'ARRAY', items: { type: 'STRING' } },
            tags: { type: 'ARRAY', items: { type: 'STRING' } },
          },
          required: ['productName', 'description', 'keyBenefits', 'targetAudience', 'useCases', 'tags'],
        },
      };
      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: [imagePart, { text: productPrompt }],
          model: 'gemini-3.8-flash',
          fastProductScan: true,
          userId: currentUserId,
          generationConfig,
        })
      });

      let data: any;
      if (response.status === 401 || response.status === 403) {
        const direct = await getAI().models.generateContent({
          model: 'gemini-3.8-flash',
          contents: [{ role: 'user', parts: [imagePart, { text: productPrompt }] }],
          config: generationConfig as any,
        });
        data = { text: direct.text };
      } else if (!response.ok) {
        // Try to parse a clean error message from the JSON body
        let userMsg = `Analysis failed (${response.status})`;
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

      // Build a rich, comprehensive product context string for the script generator
      if (result.description) {
        const parts: string[] = [];
        if (result.productName) parts.push(`PRODUCT: ${result.productName}`);
        parts.push(`DESCRIPTION: ${result.description}`);
        if (result.keyBenefits?.length) parts.push(`KEY BENEFITS: ${result.keyBenefits.join(' | ')}`);
        if (result.targetAudience) parts.push(`TARGET AUDIENCE: ${result.targetAudience}`);
        if (result.useCases?.length) parts.push(`USE CASES: ${result.useCases.join(', ')}`);
        setProductDetails(parts.join('\n'));
      }
      return result;
    } catch (e: any) {
      const msg = e instanceof Error ? e.message : JSON.stringify(e);
      console.error('[analyzeProduct]', msg);
      showToast(msg.length > 140 ? msg.slice(0, 137) + '…' : msg, 'error');
      return null;
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Manual scans and scans requested by script/video generation share the same
  // promise, so concurrent actions don't upload and analyze the same image twice.
  const analyzeProduct = (uploadedProduct?: { url?: string; file?: File }) => {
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
      analysis.keyBenefits?.length ? `KEY BENEFITS: ${analysis.keyBenefits.join(' | ')}` : '',
      analysis.targetAudience ? `TARGET AUDIENCE: ${analysis.targetAudience}` : '',
      analysis.useCases?.length ? `USE CASES: ${analysis.useCases.join(', ')}` : '',
    ].filter(Boolean);
    return lines.join('\n') || fallback;
  };

  const ensureProductKnowledge = async () => {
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
    try {
      const locationBlob = file instanceof Blob ? file : await fetchImageAsBlob(locationImg?.url);
      const imagePart = await fileToGenerativePart(locationBlob);
      const locationPrompt = 'Describe this location for a realistic UGC product ad. Return a concise 2-3 sentence description of the visible setting, lighting, colors, and useful background details. Do not invent brands or people.';
      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: [imagePart, { text: locationPrompt }],
          model: 'gemini-3.8-flash',
          userId: currentUserId,
        }),
      });
      let data: any;
      if (response.status === 401 || response.status === 403) {
        const direct = await getAI().models.generateContent({
          model: 'gemini-3.8-flash',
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
      const totalSeconds = parseInt(scriptDuration) || (isOmni ? 20 : 16);
      const targetSceneCount = Math.max(1, Math.ceil(totalSeconds / sceneDuration));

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

      for (let i = 0; i < targetSceneCount; i++) {
        const chunk = sceneDialogues[i];
        const startTime = newScenes.length * sceneDuration;
        const timeStr = `${Math.floor(startTime / 60)}:${(startTime % 60).toString().padStart(2, '0')} - ${Math.floor((startTime + sceneDuration) / 60)}:${((startTime + sceneDuration) % 60).toString().padStart(2, '0')}`;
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
    if (!script) return;
    const newScenes = splitScriptIntoScenes(script);
    setScenes(newScenes);
    if (newScenes.length > 0) setActiveSceneIndex(0);
  };

  const extractVisualPrompts = async () => {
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
          model: 'gemini-3.8-flash',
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

    // Find matching training documents from knowledge base
    const relevantTraining = knowledgeBase.filter(kb =>
      kb.name.includes('Universal') || (!!durationKey && kb.name.includes(durationKey))
    );

    // Combine their content
    return relevantTraining.map(kb => kb.content).join('\n\n');
  };

  const handleVoiceSampleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const generateScript = async () => {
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
            model: 'gemini-3.8-flash',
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
      const sceneLength = isOmni ? 15 : 8;
      const durationInt = parseInt(scriptDuration);
      const sceneCount = Math.ceil(durationInt / sceneLength);

      let durationLogic = '';
      if (isOmni) {
        const storyPlan = sceneCount === 1
          ? 'Scene 1: open with the hook, show the most useful product action, and finish with a natural CTA if the brief calls for one.'
          : sceneCount === 2
            ? 'Scene 1: hook and relatable problem. Scene 2: demonstrate the product, land the payoff, and close with one natural CTA.'
            : sceneCount === 3
              ? 'Scene 1: hook and relatable problem. Scene 2: discovery and a clear product demonstration. Scene 3: credible reaction or supported proof, then one natural CTA.'
              : 'Scene 1: hook and relatable problem. Middle scenes: discovery, a useful product demonstration, and supported proof or reassurance. Final scene: resolve the story and give one natural CTA.';
        durationLogic = `Write one continuous ${durationInt}-second UGC ad as exactly ${sceneCount} consecutive 15-second clips, with no gaps or overlap. ${storyPlan} The hook appears only once. Write one connected monologue: each clip begins by naturally advancing the previous clip's completed thought, never restarting the pitch or repeating a benefit. At each 15-second cut, end on a complete sentence and a physically continuable action; the next clip resumes that same creator, product position, action, and setting. Match every scene's dialogue to its exact timestamp.`;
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
        isMultiShot: multiShotPrompt
      });

      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: [{ text: prompt }],
          model: 'gemini-3.8-flash',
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
      const expectedSceneCount = Math.max(1, Math.ceil(Math.min(60, Math.max(15, durationInt || 15)) / 15));
      const aiScenes = Array.isArray(result?.scenes) ? result.scenes : [];
      const normalizeWords = (value: string) => value
        .toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}'’]+/gu, ' ')
        .trim()
        .replace(/\s+/g, ' ');
      const aiDialogueMatchesScript = aiScenes.length === expectedSceneCount &&
        normalizeWords(aiScenes.map((scene: any) => scene.dialogue || scene.text || '').join(' ')) === normalizeWords(fullScript);
      const formatSceneTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      const structuredScenes: Scene[] = Array.from({ length: expectedSceneCount }, (_, index) => {
        const aiScene = aiScenes[index] || {};
        const autoScene = automaticallySplitScenes[index] || {};
        const visualCue = String(aiScene.visualCue || '');
        return {
          id: String(index + 1),
          text: aiDialogueMatchesScript
            ? String(aiScene.dialogue || aiScene.text || '')
            : String(autoScene.text || aiScene.dialogue || aiScene.text || ''),
          prompt: visualCue,
          isApproved: false,
          visualCue,
          timestamp: `[${formatSceneTime(index * 15)} - ${formatSceneTime((index + 1) * 15)}]`,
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

  const [isRegeneratingPart, setIsRegeneratingPart] = useState(false);

  const regenerateScriptPart = async (idx: number, label: string) => {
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
        scriptModel,
      });

      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: [{ text: prompt }],
          model: 'gemini-3.8-flash',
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
              model: 'gemini-3.8-flash',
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
          model: 'gemini-3.8-flash',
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
    const mappings: Record<string, string> = {};

    // Standardized Tag Contracts:
    // Image 1 (<IMAGE_REF_0>): Person / Character identity reference
    // Image 2 (<IMAGE_REF_1>): Product packaging & details reference
    // Image 3 (<IMAGE_REF_2>): Stage / Location / Room background reference
    if (includeMultiRefs && characterImg?.url) mappings.character = '<IMAGE_REF_0>';
    if (includeMultiRefs && productImg?.url) mappings.product = '<IMAGE_REF_1>';
    if (includeMultiRefs && locationImg?.url) mappings.location = '<IMAGE_REF_2>';

    if (includeMultiRefs && (sceneOverride || splitScenes.length > 0)) {
      const sc = sceneOverride || splitScenes[activeSplitTab];
      const customSceneRefs = sc?.refImages || (sc?.refImage ? [sc.refImage] : []);
      if (customSceneRefs.length) mappings.custom_0 = '<IMAGE_REF_3>';
    } else if (includeMultiRefs) {
      if (attachedRefImages.length) mappings.custom_0 = '<IMAGE_REF_3>';
    }

    return mappings;
  };

  const getMultimodalParts = async (sceneRefImgUrl?: string | null, sceneOverride?: SplitScene, includeMultiRefs = true) => {
    const imagesToConvert: { tag: string; url: string }[] = [];
    const refMappings = resolveRefTags(sceneRefImgUrl, sceneOverride, includeMultiRefs);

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

    // 5. Custom Scene / Global References
    if (includeMultiRefs && (sceneOverride || splitScenes.length > 0)) {
      const sc = sceneOverride || splitScenes[activeSplitTab];
      const customSceneRefs = sc?.refImages || (sc?.refImage ? [sc.refImage] : []);
      const firstSceneRef = customSceneRefs[0];
      if (firstSceneRef && refMappings.custom_0) imagesToConvert.push({ tag: refMappings.custom_0, url: firstSceneRef });
    } else if (includeMultiRefs) {
      if (attachedRefImages[0] && refMappings.custom_0) imagesToConvert.push({ tag: refMappings.custom_0, url: attachedRefImages[0] });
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
  }) => {
    const styleInfo = params.VIDEO_STYLES[params.selectedVideoStyle] || params.VIDEO_STYLES.calm;
    const sceneStyle = params.SCENE_STYLES && params.selectedSceneStyle ? params.SCENE_STYLES[params.selectedSceneStyle] : null;

    const mappings = params.refMappings;
    const creatorTag = mappings.character || '<CREATOR_REF>';
    const productTag = mappings.product || '<PRODUCT_REF>';
    const locationTag = mappings.location || '<LOCATION_REF>';

    const category = getProductCategory(params.productDetails);
    let categoryGuidelines = '';
    if (category === 'food_beverage') {
      categoryGuidelines = `UGC DIRECTOR CATEGORY GUIDELINES (Food & Beverage):
- Highlight sensory freshness, pouring liquid flow, crisp packaging details, or mouth-watering product close-ups.
- The camera shot must focus closely on the food/drink items to make them look delicious and styled.
- Creator performance: Relatable, happy, taking a sip/bite or holding the product naturally.`;
    } else if (category === 'lifestyle') {
      categoryGuidelines = `UGC DIRECTOR CATEGORY GUIDELINES (Lifestyle / Beauty / Fashion):
- Focus on seamless product integration in a daily routine (e.g., applying to skin, wearing in movement, placing on a clean dresser).
- The environment should feel authentic, clean, and premium (bathroom, cozy bedroom, natural light cafe).
- Creator performance: Friendly, intimate, talking to camera like a friend sharing a routine.`;
    } else {
      categoryGuidelines = `UGC DIRECTOR CATEGORY GUIDELINES (General Product & Tech):
- Focus on practical demonstration, unboxing details, or ergonomics (e.g. demonstrating a specific feature, holding to show texture/materials, active usage on desk).
- Visuals must emphasize design quality, clean desk/hand setup, and clear functionality.
- Creator performance: Informative, natural, highlighting benefits clearly.`;
    }

    return `${UGC_VIDEO_PROMPT_SYSTEM}

You are the UGC video director writing one scene prompt. Think about visual pacing, useful camera angles, product truth, and a creator demonstrating the product naturally.
You are writing the video prompt for Scene ${params.sceneIdx + 1} of ${params.totalScenes} in a UGC ad.
CAMERA TREATMENT: ${params.cameraDirection || getCameraPreset(selectedCameraPreset, videoOutputMode === 'multi-ref').instruction}

DIALOGUE:
"${params.dialog}"

PRODUCT DETAILS:
"${params.productDetails || 'consumer product'}"

PERFORMANCE STYLE:
"${styleInfo.name} — ${styleInfo.modifier || 'natural, authentic'}"

VISUAL STYLE PRESET:
"${sceneStyle ? sceneStyle.name : 'Normal Talking'} — ${sceneStyle ? sceneStyle.promptModifier : 'direct-to-camera'}"

The attached images correspond to these tags:
${params.instructions.join('\n')}

${categoryGuidelines}

CRITICAL MULTI-REFERENCE INSTRUCTIONS:
- You must keep the character's face, hair, and clothing consistent with ${creatorTag}. Refer to ${creatorTag} to describe the creator's features.
- If ${mappings.product} is provided, describe the product based on its visual features in ${productTag}.
- If ${mappings.location} is provided, describe the setting based on the location details in ${locationTag}.
- If <FIRST_FRAME> is provided:
  * For Scene 1: The starting frame of this scene's video must begin with the visual layout/static state of <FIRST_FRAME>.
  * For subsequent scenes: Pick up visually from the previous scene's state, but keep the styling consistent with <FIRST_FRAME> if applicable.

PROMPT FORMAT:
Generate a detailed, production-ready prompt describing the video scene. Use timecoded beats when the camera treatment calls for angle changes.
- Avoid using bullet points or headers like 'Shot:', 'Camera:', or 'Dialogue:'.
- Describe the environment, the camera movement, the creator's actions and facial expression.
- Match lip sync when the creator is visibly speaking; if a camera treatment uses product inserts, continue the same voice as uninterrupted voice-over.
- Ensure natural real-world physics, gravity, and material weight.

Return ONLY the final prompt text. No preamble, no explanation, no markdown quotes around the paragraph.`;
  };

  // Generates an AI visual prompt specifically for a split-scene tab
  const generateSplitScenePrompt = async (tabIdx: number) => {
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
      const { parts, instructions, refMappings } = await getMultimodalParts(sc.refImage, sc, videoOutputMode === 'multi-ref');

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
          model: 'gemini-3.8-flash',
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
    multiRef = videoOutputMode === 'multi-ref',
    presetId = selectedMultiShotPreset,
    cameraPresetId = selectedCameraPreset
  ) => {
    // Snapshot the scenes at call-time to avoid stale closure
    const scenes = sceneOverride || splitScenes;
    if (scenes.length === 0) return;
    const promptScenes = multiRef ? scenes : scenes.slice(0, 1);
    setIsGeneratingSplitPrompt(true);
    setVideoOutputMode(multiRef ? 'multi-ref' : 'normal');

    const totalDurationSec = multiRef ? (parseInt(scriptDuration) || 15) : 15;
    const sceneDurationSec = 15;
    const fullScriptByClip = promptScenes.map((scene, index) => {
      const start = index * 15;
      const end = Math.min(totalDurationSec, start + 15);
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
        const { parts, instructions, refMappings } = await getMultimodalParts(multiRef ? null : sc.refImage, sc, multiRef);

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
        const detectedPresetId = category === 'food_beverage'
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
        const continuityPlan = `\n\nFULL-AD CONTINUITY: This is clip ${idx + 1} of ${promptScenes.length} in a ${totalDurationSec}-second ad. Preserve one continuous story and creator performance across clips; the camera may change framing or angle according to the selected camera treatment. Keep the creator identity, hair, outfit, product packaging, room/location, lighting direction, screen direction, and hand-held phone feel consistent. Speak this clip's dialogue exactly and completely. ${idx > 0 ? 'Begin from the prior clip’s final pose and product position; continue the same physical action without resetting or repeating the hook.' : 'Establish the creator, product, and setting so later clips can continue naturally.'} End in a clear pose/action that can carry into the next clip. Do not invent claims, captions, or extra dialogue.`;
        const metaPrompt = multiRef
          ? `${UGC_VIDEO_PROMPT_SYSTEM}

${MULTI_REF_PROMPT_SYSTEM}

FULL AD SETTINGS: Total ad duration ${totalDurationSec} seconds, rendered as ${promptScenes.length} consecutive 15-second clips. This is clip ${idx + 1} of ${promptScenes.length}.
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
          body: JSON.stringify({ parts, model: 'gemini-3.8-flash', userId: currentUserId })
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
  const generateVideoWithMotionRef = async (sceneIdx: number) => {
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



  const generateGeneralVideoPrompt = async (overrideScript?: string, cameraPresetId = selectedCameraPreset) => {
    const dialogText = overrideScript || script || userPrompt;
    if (!dialogText) return;
    setIsGeneratingGeneralPrompt(true);
    try {
      const { parts, instructions, refMappings } = await getMultimodalParts(null);
      const cameraPreset = getCameraPreset(cameraPresetId, false);

      const aiPrompt = buildMultiReferencePrompt({
        dialog: dialogText,
        productDetails,
        selectedVideoStyle,
        VIDEO_STYLES,
        selectedSceneStyle,
        SCENE_STYLES,
        instructions,
        isOmni: scriptModel === 'omni',
        sceneIdx: 0,
        totalScenes: 1,
        refMappings,
        cameraDirection: `${cameraPreset.label}: ${cameraPreset.instruction}`
      });

      parts.push({ text: aiPrompt });

      const response = await fetch(getApiUrl('/api/ai/analyze-ugc'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts,
          model: 'gemini-3.8-flash',
          userId: currentUserId
        })
      });
      if (!response.ok) throw new Error(`Prompt gen failed: ${response.status}`);
      const data = await response.json();
      const newPrompt = (data.text || '').trim();
      if (newPrompt) {
        setVideoPrompt(newPrompt);
        showToast('🎯 AI video prompt generated successfully!', 'success');
      }
    } catch (e) {
      console.error('[generateGeneralVideoPrompt]', e);
      showToast('Failed to generate video prompt.', 'error');
    }
    setIsGeneratingGeneralPrompt(false);
  };




  const toggleSceneApproval = (index: number) => {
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
    setIsGeneratingScript(true);
    try {
      const ai = getAI();

      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [{
          parts: [
            { inlineData: { mimeType: file.type, data: base64Audio } },
            { text: `Transcribe this audio exactly. Return ONLY the transcription text.` }
          ]
        }]
      });

      if (response.text) {
        setScript(response.text.trim());
      }
    } catch (e) {
      handleApiError(e, "Audio transcription");
    }
    setIsGeneratingScript(false);
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
    if (!imageUrl) return;
    setIsGeneratingSuggestions(true);
    setImageSuggestions([]);
    try {
      const ai = getAI();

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

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [{
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType
              }
            },
            { text: "Analyze this image and provide 5 short, creative suggestions for how to change or refine this scene for a UGC (User Generated Content) ad. The suggestions should be concise (max 10 words each) and focus on different angles, actions, or environmental changes. IMPORTANT: If the product is clothing, ensure suggestions involve the creator WEARING it naturally. Format the output as a simple JSON array of strings." }
          ]
        }],
        config: {
          responseMimeType: "application/json",
        }
      });

      const suggestions = safeJsonParse(response.text);
      setImageSuggestions(Array.isArray(suggestions) ? suggestions : []);
    } catch (err) {
      console.error("Failed to generate suggestions", err);
    }
    setIsGeneratingSuggestions(false);
  };

  const generateImage = async (overridePrompt?: string | React.MouseEvent | any): Promise<string> => {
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
          showToast(`Insufficient Credits: You need ${imgCost} Shorts to generate an image.`, 'error');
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

        const targetModel = imgEngine === 'gpt-image-2.5-sunburst' ? 'gpt-image-2.5-sunburst'
          : imgEngine === 'gpt-image-2.5-flare' ? 'gpt-image-2.5-flare'
          : imgEngine === 'gpt2' ? 'gpt-image-2'
          : imgEngine === 'nano_banana' ? 'nano-banana-pro'
          : 'gpt-image-2.5-sunburst';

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
          setImageProgressMsg('Queued — polling for result...');
          const pollUrl = getApiUrl(`/api/job-status/${gptData.jobId}`);
          let attempts = 0;
          while (attempts < 30) {
            await new Promise(r => setTimeout(r, 3000));
            attempts++;
            const pollRes = await fetch(pollUrl);
            const pollData = await pollRes.json();
            if (pollData.status === 'done' && (pollData.imageUrl || pollData.url)) {
              const finalUrl = pollData.imageUrl || pollData.url;
              generatedUrl = finalUrl;
              setGeneratedImg(finalUrl);
              setGeneratedVideo('');
              updateGalleryItem(placeholderImgId, { url: finalUrl, loading: false });
              generateImageSuggestions(finalUrl);
              break;
            }
            if (pollData.status === 'error') {
              throw new Error(`Queue job failed: ${pollData.error || 'Unknown'}`);
            }
          }
        }
      } else if (!ai) {
        // No client-side key — dispatch to backend server with full credentials & queue support
        const modelName = imgEngine === 'nb2-lite' ? 'nano-banana-2-lite' : 'nano-banana-2.1';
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
        }
      } else {
        // gemini-nano-banana-2.1 = Nano Banana 2.1
        const modelName = imgEngine === 'nb2-lite' ? 'gemini-3.1-flash-lite-image' : 'gemini-nano-banana-2.1';

        console.log(`[NB2 generateImage] Starting — model: ${modelName}, aspectRatio: ${aspectRatio}, parts: ${contents.length}`);
        console.time('[NB2 generateImage] API call duration');

        const NB2_TIMEOUT_MS = 90_000;
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('[NB2] Image generation timed out after 90s — try again')), NB2_TIMEOUT_MS)
        );

        const response = await Promise.race([
          ai.models.generateContent({
            model: modelName,
            contents: [{ parts: contents }],
            config: {
              responseModalities: ['TEXT', 'IMAGE'],
              responseFormat: {
                image: {
                  aspectRatio: aspectRatio,
                  imageSize: '1K',
                }
              },
              thinkingConfig: {
                thinkingLevel: 'minimal',
              },
            } as any,
          }),
          timeoutPromise
        ]);

        console.timeEnd('[NB2 generateImage] API call duration');
        const candidateCount = response.candidates?.length ?? 0;
        console.log(`[NB2 generateImage] Response candidates: ${candidateCount}`);
        if (candidateCount === 0) console.warn('[NB2 generateImage] WARNING: 0 candidates — possible safety block or empty response');

        setImageProgressMsg('Processing Visual Output...');
        for (const part of response.candidates?.[0]?.content?.parts || []) {
          if (part.inlineData) {
            const url = `data:image/png;base64,${part.inlineData.data}`;
            generatedUrl = url;
            try {
              const byteCharacters = atob(part.inlineData.data || '');
              const byteNumbers = new Array(byteCharacters.length);
              for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              const blob = new Blob([byteArray], { type: 'image/png' });
              const publicUrl = await uploadToSupabase(blob, 'image', promptText, currentUserId);
              const finalUrl = publicUrl || url;
              generatedUrl = finalUrl;
              setImageProgressMsg('Finalizing Frame...');
              setGeneratedImg(finalUrl);
              setGeneratedVideo('');
              // Update the placeholder that was added at the start of generation
              updateGalleryItem(placeholderImgId, { url: finalUrl, loading: false });
              generateImageSuggestions(finalUrl);
            } catch (uploadErr) {
              console.error(uploadErr);
              setGeneratedImg(url);
              setGeneratedVideo('');
              updateGalleryItem(placeholderImgId, { url, loading: false });
              generateImageSuggestions(url);
            }
            break;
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
    setIsGeneratingImage(false);
    return generatedUrl;
  };

  // Talking Head AI Spokesperson Customization States
  const [thSpokespersonGender, setThSpokespersonGender] = useState<'female' | 'male'>('female');
  const [thSpokespersonRegion, setThSpokespersonRegion] = useState<'south-indian' | 'north-indian' | 'pan-indian' | 'english-british' | 'american-global' | 'french-european' | 'east-asian' | 'middle-eastern' | 'latino'>('south-indian');
  const [thSpokespersonAge, setThSpokespersonAge] = useState<'20-25' | '25-35' | '35-45'>('25-35');
  const [thSpokespersonOutfit, setThSpokespersonOutfit] = useState<string>('');
  const [thSpokespersonPose, setThSpokespersonPose] = useState<string>('');
  const [thSpokespersonShotType, setThSpokespersonShotType] = useState<'single' | 'character-sheet'>('single');
  const [styleRefImg, setStyleRefImg] = useState<{ url: string; file: File } | null>(null);

  // ── TALKING HEAD — generate reference image ────────────────────────────────
  const generateTalkingHeadImage = async () => {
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
          showToast(`Insufficient Credits: You need ${imgCost} Shorts to generate reference image.`, 'error');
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
      const ai = getAI();
      const contents: any[] = [];

      // Add person image if uploaded
      if (thPersonImg) contents.push(await fileToGenerativePart(thPersonImg.file));
      // Add product image ONLY if provided by user
      if (thProductImg) contents.push(await fileToGenerativePart(thProductImg.file));
      // Add location image if provided
      if (thLocationImg) contents.push(await fileToGenerativePart(thLocationImg.file));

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
        // Add style reference image to contents if provided
        if (styleRefImg) contents.push(await fileToGenerativePart(styleRefImg.file));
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
      contents.push({ text: promptInstructions });

      const response = await ai.models.generateContent({
        model: imgEngine === 'nb2-lite' ? 'gemini-3.1-flash-lite-image' : 'gemini-nano-banana-2.1',
        contents: [{ parts: contents }],
        config: {
          responseModalities: ['TEXT', 'IMAGE'],
          responseFormat: { image: { aspectRatio: '9:16', imageSize: '1K' } },
          thinkingConfig: { thinkingLevel: 'minimal' },
        } as any,
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          const url = `data:image/png;base64,${part.inlineData.data}`;
          setThGeneratedImg(url);
          // Upload to Supabase
          const byteChars = atob(part.inlineData.data || '');
          const byteArr = new Uint8Array(byteChars.length);
          for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
          const blob = new Blob([byteArr], { type: 'image/png' });
          const publicUrl = await uploadToSupabase(blob, 'image', promptInstructions, currentUserId);
          const finalUrl = publicUrl || url;
          setThGeneratedImg(finalUrl);
          updateGalleryItem(placeholderImgId, { url: finalUrl, loading: false, prompt: promptInstructions });
          showToast('AI Spokesperson ready!', 'success');
          break;
        }
      }
    } catch (e) {
      if (!isAdmin && !isGlobalAdmin) refund('veo_fast', imgCost as any);
      updateGalleryItem(placeholderImgId, { loading: false, url: '' });
      handleApiError(e, 'Talking Head image generation');
    }
    setThIsGeneratingImg(false);
  };

  // ── TALKING HEAD — generate video from image + script ────────────────────
  const generateTalkingHeadVideo = async () => {
    if (!thGeneratedImg) { showToast('Generate the reference image first.', 'error'); return; }
    if (!thScript.trim()) { showToast('Add a script / hook for the talking head.', 'error'); return; }

    const unitCost = getCurrentCost(false);
    const isFreeVideoEligible = !isAdmin && !isGlobalAdmin && hasFreeVideoAvailable(currentUserId);
    if (!isAdmin && !isGlobalAdmin) {
      if (isFreeVideoEligible) {
        consumeFreeVideo(currentUserId);
        setFreeVideoActive(false);
        showToast('🎁 Free 10s UGC Video Trial Active! Enjoy your free render without any credit deduction.', 'success');
      } else {
        const spendRes = await spend('veo_fast', unitCost as any);
        if (!spendRes || !spendRes.success) {
          showToast(`Insufficient Credits: You need ${unitCost} Shorts to generate video.`, 'error');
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

        const resp = await fetch(getApiUrl('/api/omni-i2v'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            image: imageToSend || undefined,
            audio: audioToSend,
            motionPrompt: talkingPrompt,
            duration: parseInt(thDuration),
            aspectRatio: thAspectRatio,
            resolution: videoResolution,
            model: 'gemini-omni-1.2-flash',
            userId: currentUserId,
            generateAudio: true,
            creditReason: 'veo_fast'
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
        if (!isAdmin && !isGlobalAdmin) refund('veo_fast', unitCost as any);
        handleApiError(err, 'Talking Head video');
      }
    } catch (e: any) {
      const errMsg = e.message || JSON.stringify(e);
      updateGalleryItem(placeholderThVideoId, { loading: false, error: `Error: ${errMsg}` });
      if (!isAdmin && !isGlobalAdmin) refund('veo_fast', unitCost as any);
      handleApiError(e, 'Talking Head video');
    }
    setThIsGeneratingVideo(false);
    setThVideoProgress('');
  };

  const regenerateImage = async () => {
    if (!generatedImg || !imageEditPrompt) return;
    setIsRegeneratingImage(true);
    try {
      const ai = getAI();

      // Convert current base64 image to part
      let base64Data = '';
      let mimeType = 'image/png';

      if (generatedImg.startsWith('data:')) {
        base64Data = generatedImg.split(',')[1].trim();
        mimeType = generatedImg.split(';')[0].split(':')[1].trim();
      } else {
        // If it's a URL, fetch it and convert to base64
        const blob = await fetchImageAsBlob(generatedImg);
        mimeType = blob.type;
        base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
          reader.readAsDataURL(blob);
        });
      }

      const imagePart = {
        inlineData: {
          data: base64Data,
          mimeType: mimeType
        }
      };

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: [{
          parts: [
            imagePart,
            { text: `Edit this image based on this request: ${imageEditPrompt}. Maintain the same person and product if they are present.` }
          ]
        }],
        config: {
          imageConfig: {
            aspectRatio: aspectRatio as any
          }
        }
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          const url = `data:image/png;base64,${part.inlineData.data}`;

          // Convert base64 to Blob and upload to Supabase
          try {
            const byteCharacters = atob(part.inlineData.data || '');
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
              byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], { type: 'image/png' });

            const publicUrl = await uploadToSupabase(blob, 'image', imageEditPrompt, currentUserId);
            if (publicUrl) {
              setGeneratedImg(publicUrl);
              addToGallery({ id: Date.now().toString(), type: 'image', url: publicUrl });
              generateImageSuggestions(publicUrl);
            } else {
              setGeneratedImg(url);
              generateImageSuggestions(url);
            }
          } catch (err) {
            console.error("Supabase upload failed for regenerated image", err);
            setGeneratedImg(url);
            generateImageSuggestions(url);
          }
        }
      }
      setImageEditPrompt(''); // Clear prompt after success
    } catch (e) {
      handleApiError(e, "Image regeneration");
    }
    setIsRegeneratingImage(false);
  };

  const getImageCost = () => {
    if (imgEngine === 'gpt-image-2.5-sunburst') return 2.5;
    if (imgEngine === 'gpt-image-2.5-flare') return 1.5;
    if (imgEngine === 'gpt2') return 2;
    if (imgEngine === 'nb2-lite') return 0.5;
    if (imgEngine === 'nano_banana' || imgEngine === 'nano-banana-pro') return 3;
    return 1;
  };

  const getCurrentCost = (isMontage = false, customDuration?: number) => {
    const audioOn = isMontage ? montageAudioEnabled : includeAudio;
    const duration = customDuration !== undefined
      ? customDuration
      : isMontage
      ? parseInt(montageDuration)
      : activeTab === 'talking-head'
      ? parseInt(thDuration)
      : parseInt(durationSeconds);

    if (videoGenMode === 'seedance-fast') {
      return calculateEngineCredits('seedance-fast', {
        duration,
        resolution: videoResolution,
        generateAudio: audioOn,
        activeTab: 'video',
        panelTab: 'seedance'
      });
    }

    if (videoGenMode === 'seedance-2.5') {
      return calculateEngineCredits('seedance-2.5', {
        duration,
        resolution: videoResolution,
        generateAudio: audioOn,
        activeTab: 'video',
        panelTab: 'seedance-2.5'
      });
    }

    return getOmniFlashRatePerSec(videoResolution || '720p') * duration;
  };

  // ─── GENERATE ALL SHOTS (multi-cut loop) ───────────────────────────────
  const generateAllSceneVideos = async () => {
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
    const requestedDuration = Math.min(60, Math.max(15, parseInt(scriptDuration, 10) || 15));
    const requestedSceneCount = Math.ceil(requestedDuration / 15);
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
    let scenesForGeneration = splitScenes.length === requestedSceneCount ? splitScenes : [];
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
        scenesForGeneration = Array.from({ length: requestedSceneCount }, (_, index) => {
          const dialog = chunks[index];
          const start = index * 15;
          const stamp = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
          return {
            label: `Scene ${index + 1} [${stamp(start)} - ${stamp(start + 15)}]`,
            dialog,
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

    // Normal mode is one 15-second reference-led clip. Multi-Ref renders every
    // 15-second dialogue segment and joins them into the requested ad length.
    const isMultiRef = videoOutputMode === 'multi-ref';
    if (!isMultiRef) scenesForGeneration = scenesForGeneration.slice(0, 1);

    // Pick shot-type sequence based on script duration (strip non-digits then parse)
    const shotSequence = scenesForGeneration.map((_, index) =>
      index === 0 ? 'HOOK' : index === scenesForGeneration.length - 1 ? 'CTA' : 'PAYOFF'
    );

    const adSpendReason = videoGenMode === 'seedance-2.5'
      ? 'seedance_2_5'
      : videoGenMode === 'seedance-fast' ? 'seedance_fast' : 'veo_fast';
    const totalCost = getCurrentCost(false, 15) * scenesForGeneration.length;
    if (!isAdmin && !isGlobalAdmin && !canAfford(adSpendReason as any, totalCost as any)) {
      const message = `Need ${totalCost} Shorts for ${scenesForGeneration.length} shots.`;
      setVideoError(message);
      updateGalleryItem(runPlaceholderId, { loading: false, error: message });
      showToast(message, 'error');
      return;
    }

    const generatedTimelineItems: TimelineItem[] = [];
    let previousClipEndFrame = '';
    const captureLastFrame = async (videoBlob: Blob): Promise<string> => {
      const objectUrl = URL.createObjectURL(videoBlob);
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.src = objectUrl;
      try {
        return await new Promise<string>((resolve, reject) => {
          const timeoutId = window.setTimeout(() => reject(new Error('Timed out while preparing the continuity frame.')), 12000);
          const cleanup = () => {
            window.clearTimeout(timeoutId);
            video.onloadedmetadata = null;
            video.onseeked = null;
            video.onerror = null;
          };
          video.onerror = () => { cleanup(); reject(new Error('Could not read the rendered clip for continuity.')); };
          video.onloadedmetadata = () => {
            if (!Number.isFinite(video.duration) || video.videoWidth <= 0 || video.videoHeight <= 0) {
              cleanup();
              reject(new Error('The rendered clip has no readable final frame.'));
              return;
            }
            video.currentTime = Math.max(0, video.duration - 0.08);
          };
          video.onseeked = () => {
            try {
              const canvas = document.createElement('canvas');
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const context = canvas.getContext('2d');
              if (!context) throw new Error('Could not prepare the continuity frame.');
              context.drawImage(video, 0, 0, canvas.width, canvas.height);
              const frame = canvas.toDataURL('image/jpeg', 0.9);
              cleanup();
              resolve(frame);
            } catch (error) {
              cleanup();
              reject(error);
            }
          };
        });
      } finally {
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(objectUrl);
      }
    };
    let failedShots = 0;
    const shotErrors: string[] = [];
    for (let i = 0; i < scenesForGeneration.length; i++) {
      const sc = scenesForGeneration[i];
      const shotType = shotSequence[i] ?? 'PAYOFF';
      setVideoProgressMsg(`Shot ${i + 1}/${scenesForGeneration.length} — ${shotType}...`);

      const isTalkingHead = activeTab === 'talking-head';

      // For talking-head mode use a natural talking-head prompt; otherwise use the UGC multi-cut prompt
      let prompt = '';
      if (isTalkingHead) {
        prompt = `A confident creator looks directly into the camera and delivers this message with natural, expressive lip sync: "${sc.dialog.substring(0, 400)}". They speak clearly with hook energy — engaging the viewer from the first frame. Realistic facial movements, natural blinks, slight head movement. Cinematic UGC style.${sc.refImage || thGeneratedImg ? ' Animate from the reference image — keep face, background and outfit consistent.' : ''}`;
      } else if (sc.prompt?.trim()) {
        prompt = sc.prompt;
      } else {
        const productName = currentProductAnalysis?.productName || 'the product';
        prompt = `Authentic UGC testimonial, one continuous 15-second phone-shot take. A real creator speaks directly to the camera in a relaxed, believable way while naturally holding or demonstrating ${productName}. Say only this line, word for word: "${sc.dialog}". Keep the creator's face visible and lip-synced for the whole line; natural blinks and small hand gestures, slight handheld phone movement, soft natural light, lived-in surroundings, no cuts, no montage, no on-screen text, no invented claims.${currentProductDetails ? ` Product context: ${currentProductDetails.substring(0, 300)}.` : ''}${currentLocationDetails ? ` Setting: ${currentLocationDetails}` : ' Use a believable everyday home or lifestyle setting.'}`;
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
        const resolvedDuration = isTalkingHead ? parseInt(thDuration) : 15;
        const resolvedIncludeAudio = isTalkingHead ? true : includeAudio;

        setVideoProgressMsg(`Creator Studio is creating clip ${i + 1} of ${scenesForGeneration.length}...`);
        // Identity/product/location refs guide the scene; they are not opening
        // frames. Only a rendered previous clip may seed the next clip's frame.
        const imageToSend = previousClipEndFrame || undefined;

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
        let dialogueInstruction = `Dialogue to speak (CRITICAL: every word of this dialogue must be fully spoken in the audio from start to finish without skipping, shortening, or omitting, even if the creator is performing actions like eating or applying skincare): "${sc.dialog}".`;
        if (hasVoiceover) {
          dialogueInstruction = `Dialogue to speak (CRITICAL: every word of this dialogue must be fully spoken in the audio from start to finish without skipping, shortening, or omitting, even if the creator is performing actions like eating or applying skincare): "${sc.dialog}" (strictly lip-sync only the portions where the face is on screen/speaking in the timecodes; all other portions must be generated as off-camera voice-over narration with no mouth/lip movement).`;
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
        const continuityInstruction = previousClipEndFrame
          ? 'Start from the supplied previous-clip final frame and continue its exact pose, hand position, product position, camera framing, and lighting without resetting.'
          : '';
        const hasSpeechTags = /\[(whisper|gasp|sigh|laughter|laugh|pause)\]/i.test(sc.dialog || '');
        const speechTagDirective = hasSpeechTags
          ? ' Vocal performance cues: do not say bracketed cue names. [whisper] means whisper the following words, [gasp] a brief audible intake of breath, [sigh] a natural sigh, [laughter]/[laugh] a short genuine laugh, and [pause] a brief silent pause. Follow only cues present in the script; do not add laughs, gasps, filler, or extra words.'
          : '';
        const voiceContinuityDirective = `VOICE AND SINGLE-PASS DIALOGUE LOCK: Use one consistent speaker and delivery across every clip in this ad. Keep the same vocal timbre, pitch range, accent, pronunciation, speaking pace, volume, and emotional energy; do not recast the speaker or reset the delivery at a clip boundary. Treat any attached audio only as a voice-quality reference; do not replay, quote, or imitate its words. Speak only the current clip's supplied dialogue, exactly once, from beginning to end. Never repeat a sentence or phrase to fill a pause, extend timing, or restart after a breath. Any gap is silent natural breathing or product action. Voice preference: ${voice}.${voiceStyle ? ` Analyzed delivery style: ${voiceStyle}` : ''}`;
        const visualIntegrityDirective = 'VISUAL START AND ACTION LOCK: Begin in the live scene immediately; use any supplied identity, product, or location images only as references, never as a still-photo opening or photo-to-video reveal. Perform every planned gesture and product action once, smoothly from start to finish; do not loop, restart, or repeat a completed action. Keep one stable, natural human body throughout with no duplicated, fused, malformed, or missing limbs, hands, or fingers. Keep hand movements simple and physically plausible.';
        const finalMotionPrompt = (prompt.includes(sc.dialog)
          ? `${prompt} ${visualReferenceInstructions} ${continuityInstruction} ${voiceContinuityDirective} ${speechTagDirective}`
          : `${prompt} ${visualReferenceInstructions} ${continuityInstruction} ${dialogueInstruction} ${voiceContinuityDirective} ${speechTagDirective}`) + ` ${visualIntegrityDirective}`;

        let audioToSend = undefined;
        if (voiceSampleFile) {
          try {
            const b64 = await fileToBase64(voiceSampleFile);
            const mime = voiceSampleFile.type || 'audio/mp3';
            if (mime.startsWith('audio/')) audioToSend = `data:${mime};base64,${b64}`;
          } catch (e) { console.error('Failed to encode voice sample', e); }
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
          const resp = await fetch(getApiUrl('/api/omni-i2v'), {
            method: 'POST',
            headers,
            body: JSON.stringify({
            image: imageToSend || undefined,
              multiReferenceMode: imageReferences.length > 0,
            multiImageSlots: imageReferences,
            audio: audioToSend,
            motionPrompt: finalMotionPrompt,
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
          if (!resp.ok) throw new Error('Creator Studio could not create your video. Please try again.');
          if (!data.videoUrl) throw new Error('Creator Studio could not create your video. Please try again.');
          videoUrl = data.videoUrl;
        }

        const res = await fetch(videoUrl);
        if (!res.ok) throw new Error(`Generated clip download failed (${res.status}).`);
        const blob = await res.blob();
        if (blob.size === 0) throw new Error('Generated clip download returned an empty video file.');
        if (isMultiRef && i < scenesForGeneration.length - 1) {
          previousClipEndFrame = await captureLastFrame(blob);
        }
        const localUrl = URL.createObjectURL(blob);
        const tempId = clipGalleryId;

        // Immediately push to gallery and timeline using local URL
        updateGalleryItem(tempId, { url: localUrl, loading: false, prompt: prompt.substring(0, 1000), error: undefined });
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
        showToast(`Shot ${i + 1} done ✓`, 'success');

        // Upload to Supabase in the background
        uploadToSupabase(blob, 'video', prompt, currentUserId).then((publicUrl) => {
          if (publicUrl) {
            updateGalleryItem(tempId, { url: publicUrl });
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
      // Keep each generated clip separate. This flow does not run timeline joins.
      setVideoError('');
      showToast(generatedTimelineItems.length > 1
        ? `All ${generatedTimelineItems.length} clips are ready in the gallery.`
        : 'Your video is ready in the gallery.', 'success');
    } else {
      const firstError = shotErrors[0] ? ` ${shotErrors[0]}` : '';
      const message = `${generatedTimelineItems.length} of ${scenesForGeneration.length} clips generated. Check failed clip cards in the gallery and retry.${firstError}`;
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

        const targetModel = imgEngine === 'gpt-image-2.5-sunburst' ? 'gpt-image-2.5-sunburst'
          : imgEngine === 'gpt-image-2.5-flare' ? 'gpt-image-2.5-flare'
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

  // ─────────────────────────────────────────────────────────────────────────

  const generateVideo = async (overridePrompt?: string, referenceImageUrl?: string, targetDuration?: number) => {
    if (!currentUserId || currentUserId === 'anon' || currentUserId === 'local_user') {
      const showModal = useAppStore.getState().setShowClaimCreditsModal;
      if (showModal) {
        showModal(true);
        return;
      }
    }

    const unitCost = getCurrentCost(false);
    const spendReason = videoGenMode === 'seedance-2.5' ? 'seedance_2_5' : videoGenMode === 'seedance-fast' ? 'seedance_fast' : 'veo_fast';
    const isFreeVideoEligible = !isAdmin && !isGlobalAdmin && hasFreeVideoAvailable(currentUserId) && videoGenMode === 'omni-flash-1.2';
    if (!isAdmin && !isGlobalAdmin) {
      if (isFreeVideoEligible) {
        consumeFreeVideo(currentUserId);
        setFreeVideoActive(false);
        showToast('🎁 Free 10s UGC Video Trial Active! Enjoy your free render without any credit deduction.', 'success');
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
      const resolvedDuration = activeTab === 'talking-head' ? parseInt(thDuration) : parseInt(durationSeconds);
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
          resolution: videoResolution,
          model: 'gemini-omni-1.2-flash',
          userId: currentUserId,
          generateAudio: resolvedIncludeAudio,
          creditReason: 'veo_fast',
          ref_images: refImagesList,
          audio: audioToSend
        })
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error('Creator Studio could not create your video. Please try again.');
      if (!data.videoUrl) throw new Error('Creator Studio could not create your video. Please try again.');

      setGeneratedVideo(data.videoUrl);
      updateGalleryItem(placeholderVideoId, {
        url: data.videoUrl,
        loading: false,
        prompt: promptText.substring(0, 1000)
      });
      setIsGeneratingVideo(false);
      setVideoProgressMsg('');
      showToast('Your video is ready in Creator Studio.', 'success');
      return;
    } catch (e: any) {
      if (!isAdmin && !isGlobalAdmin) refund(spendReason as any, unitCost as any);
      const engineContext = videoGenMode.startsWith('seedance') ? 'seedance' : 'google-omni';
      handleApiError(e, engineContext);
      const displayError = sanitizeUserErrorMessage(e, engineContext);
      setVideoError(displayError);
      updateGalleryItem(placeholderVideoId, { loading: false, error: displayError });
    }
    setIsGeneratingVideo(false);
    setVideoProgressMsg('');
  };

  const contextValue: UGCContextType = {
    currentUserId,
    isGlobalAdmin,
    isAdmin,
    characterImg,
    setCharacterImg,
    productImg,
    setProductImg,
    locationImg,
    setLocationImg,
    podcastHost1Img,
    setPodcastHost1Img,
    podcastHost2Img,
    setPodcastHost2Img,
    podcastProductImg,
    setPodcastProductImg,
    productDetails,
    setProductDetails,
    productTags,
    setProductTags,
    productAnalysis,
    setProductAnalysis,
    userPrompt,
    setUserPrompt,
    script,
    setScript,
    scriptDuration,
    setScriptDuration,
    scriptModel,
    setScriptModel,
    handleScriptModelChange,
    selectedScriptTone,
    setSelectedScriptTone,
    selectedNiche,
    setSelectedNiche,
    spokenDialog,
    setSpokenDialog,
    scenes,
    setScenes,
    activeSceneIndex,
    setActiveSceneIndex,
    splitScenes,
    setSplitScenes,
    isGeneratingSplitPrompt,
    activeSplitTab,
    setActiveSplitTab,
    selectedPromptVariant,
    setSelectedPromptVariant,
    multiShotPrompt,
    setMultiShotPrompt,
    videoOutputMode,
    setVideoOutputMode,
    selectedMultiShotPreset,
    setSelectedMultiShotPreset,
    selectedCameraPreset,
    setSelectedCameraPreset,
    ensureProductKnowledge,

    audioData,
    setAudioData,
    audioUrl,
    setAudioUrl,
    isGeneratingAudio,
    language,
    setLanguage,
    voice,
    setVoice,
    videoPrompt,
    setVideoPrompt,
    videoGenMode,
    setVideoGenMode,
    isGeneratingVideo,
    setIsGeneratingVideo,
    videoProgressMsg,
    setVideoProgressMsg,
    videoError,
    videoTimedOut,
    generateVideo,
    generateAllSceneVideos,
    generateTalkingHeadImage,
    generateTalkingHeadVideo,
    generateImage,
    isGeneratingImage,
    imageProgressMsg,
    generatedImg,
    setGeneratedImg,
    imageStyle,
    setImageStyle,
    aspectRatio,
    setAspectRatio,
    imgEngine,
    setImgEngine,
    generatedVideo,
    setGeneratedVideo,
    renderMode,
    setRenderMode,
    durationSeconds,
    setDurationSeconds,
    videoResolution,
    setVideoResolution,
    selectedVideoStyle,
    setSelectedVideoStyle,
    selectedSceneStyle,
    setSelectedSceneStyle,
    attachedRefImage,
    setAttachedRefImage,
    attachedRefImages,
    setAttachedRefImages,
    includeAudio,
    setIncludeAudio,
    timeline,
    setTimeline,
    zoomLevel,
    setZoomLevel,
    selectedTimelineId,
    setSelectedTimelineId,
    isProcessingTimeline,
    addToTimeline,
    processTimeline,
    gallery,
    rawGallery,
    projects,
    setProjects,
    activeProjectId,
    setActiveProjectId,
    deleteProject,
    setGallery,
    galleryTab,
    setGalleryTab,
    galleryExpandItem,
    setGalleryExpandItem,
    addToGallery,
    updateGalleryItem,
    activeTab,
    setActiveTab,
    chatTab,
    setChatTab,
    isChatCollapsed,
    setIsChatCollapsed,
    isSidebarOpen,
    setIsSidebarOpen,
    isGalleryOpen,
    setIsGalleryOpen,
    leftPanelMode,
    setLeftPanelMode,
    mobileTab,
    setMobileTab,
    inpaintImg,
    setInpaintImg,
    showVideoMontageOptions,
    setShowVideoMontageOptions,
    thScript,
    setThScript,
    thEngine,
    setThEngine,
    thAspectRatio,
    setThAspectRatio,
    thDuration,
    setThDuration,
    thGeneratedImg,
    setThGeneratedImg,
    thGeneratedVideo,
    setThGeneratedVideo,
    thIsGeneratingImg,
    setThIsGeneratingImg,
    thIsGeneratingVideo,
    setThIsGeneratingVideo,
    thVideoProgress,
    setThVideoProgress,
    thPersonImg,
    setThPersonImg,
    thProductImg,
    setThProductImg,
    thLocationImg,
    setThLocationImg,
    thSpokespersonGender,
    setThSpokespersonGender,
    thSpokespersonRegion,
    setThSpokespersonRegion,
    thSpokespersonAge,
    setThSpokespersonAge,
    thSpokespersonOutfit,
    setThSpokespersonOutfit,
    thSpokespersonPose,
    setThSpokespersonPose,
    thSpokespersonShotType,
    setThSpokespersonShotType,
    styleRefImg,
    setStyleRefImg,
    thAnimation,
    setThAnimation,
    toast,
    setToast,
    showToast,
    getApiKey,
    fetchImageAsBlob,
    isAnalyzing,
    isGeneratingScript,
    handleApiError,
    getImageCost,
    getCurrentCost,
    montageOptions,
    setMontageOptions,
    selectedMontageOption,
    setSelectedMontageOption,
    montagePrompt,
    setMontagePrompt,
    isMontageApproved,
    setIsMontageApproved,
    montageGeneratedImg,
    setMontageGeneratedImg,
    isGeneratingMontageImg,
    setIsGeneratingMontageImg,
    montageImgProgressMsg,
    setMontageImgProgressMsg,
    isGeneratingMontageOptions,
    setIsGeneratingMontageOptions,
    montageImgExpanded,
    setMontageImgExpanded,
    montageAudioEnabled,
    setMontageAudioEnabled,
    montageDuration,
    setMontageDuration,
    analyzeProductForMontage,
    generateMontageReferenceImage,
    analyzeProduct,
    handleImageUpload,
    sourceVideo,
    setSourceVideo,
    isAnalyzingVideo,
    setIsAnalyzingVideo,
    analysisProgress,
    setAnalysisProgress,
    handleVideoUpload,
    analyzeVideo,
    showTemplates,
    setShowTemplates,
    setIsAdmin,
    trainAgent,
    isTraining,
    testApiConnection,
    isTestingApi,
    knowledgeBase,
    setKnowledgeBase,
    isUploadingKB,
    setIsUploadingKB,
    handleKBUpload,
    refVideoFile,
    setRefVideoFile,
    refVideoUrl,
    setRefVideoUrl,
    refVideoDuration,
    setRefVideoDuration,
    isAnalyzingMotionRefVideo,
    analysisMotionRefProgress,
    analyzeMotionReferenceVideo,
    gpt2Quality,
    setGpt2Quality,
    host1Voice,
    setHost1Voice,
    host2Voice,
    setHost2Voice,
    host1Name,
    setHost1Name,
    host2Name,
    setHost2Name,
    podcastScene,
    setPodcastScene,
    podcastDirectorNote,
    setPodcastDirectorNote,
    voiceSampleFile,
    setVoiceSampleFile,
    voiceSampleName,
    setVoiceSampleName,
    voiceStyle,
    setVoiceStyle,
    voiceTranscript,
    setVoiceTranscript,
    isAnalyzingVoice,
    setIsAnalyzingVoice,
    handleVoiceSampleUpload,
    analyzeVoiceSample,
    showPromptDropdown,
    setShowPromptDropdown,
    isRefinementOpen,
    setIsRefinementOpen,
    imageEditPrompt,
    setImageEditPrompt,
    isRegeneratingImage,
    setIsRegeneratingImage,
    regenerateImage,
    adminPassword,
    setAdminPassword,
    handleAdminLogin,
    showLiveGuide,
    setShowLiveGuide,
    generateSplitScenePrompt,
    generateAllSplitPrompts,
    generateVideoWithMotionRef,
    isGeneratingMotionRef,
    generateGeneralVideoPrompt,
    isGeneratingGeneralPrompt,
    isExpandModalOpen,
    setIsExpandModalOpen,
    showAdminLogin,
    setShowAdminLogin,
    setIsGeneratingSplitPrompt,
    dbSceneTemplates,
    setDbSceneTemplates,
    showUploadForm,
    setShowUploadForm,
    handleUploadTemplateUgc,
    handleDeleteTemplate,
    sceneContext,
    setSceneContext,
    resetSidebarTimer
  };

  return {
    ...contextValue,
    isMobile,
    setIsMobile,
    isTimelineOpen,
    setIsTimelineOpen,
    isExtractingPrompts,
    generateScript,
    generateVoice
  };
}
