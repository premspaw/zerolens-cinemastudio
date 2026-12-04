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
import {
  hasPendingLandingDraftFlag,
  loadPendingLandingDraft,
} from '../../../utils/landingDraftStorage';

async function sourceToImageAsset(
  src: string | null | undefined,
  fallbackName: string
): Promise<{ url: string; file: File } | null> {
  if (!src || typeof src !== 'string') return null;
  try {
    const resp = await fetch(src);
    const blob = await resp.blob();
    const mime = blob.type || 'image/jpeg';
    const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
    const safeBase = fallbackName.replace(/\.[^.]+$/, '') || 'asset';
    const file = new File([blob], `${safeBase}.${ext}`, { type: mime });
    return { url: src, file };
  } catch {
    return null;
  }
}

import { useUGCAssets } from './useUGCAssets';
import { useUGCAudio } from './useUGCAudio';
import { useUGCGallery } from './useUGCGallery';

import { createUGCAdminAndTimelineActions } from './ugcAdminAndTimeline';
import { createUGCMediaAndAnalysisActions } from './ugcMediaAndAnalysis';
import { createUGCScriptAndPromptActions } from './ugcScriptAndPrompts';
import { createUGCImageAndTalkingHeadActions } from './ugcImageAndTalkingHead';
import { createUGCMultiShotAndMontageActions } from './ugcMultiShotAndMontage';
import { createUGCVideoGenerationActions } from './ugcVideoGeneration';

export function useUGCStudio(isPageVisible: boolean = true, galleryRequest = 0) {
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


  const [dbSceneTemplates, setDbSceneTemplates] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;
    const fetchTemplates = async () => {
      try {
        const res = await fetch(getApiUrl('/api/ugc-templates'));
        if (res.ok) {
          const json = await res.json().catch(() => ({}));
          if (!cancelled && Array.isArray(json?.templates)) {
            setDbSceneTemplates(json.templates);
            return;
          }
          if (res.ok) return;
        }
        if (!supabase || cancelled) return;
        const { data, error } = await supabase.from('ugc_scene_templates').select('*').order('created_at', { ascending: false });
        if (!cancelled && !error && data && data.length > 0) {
          const mapped = data.map((row: any) => ({
            id: row.id,
            title: row.title || row.name || 'Scene Template',
            scene_context: row.scene_context || row.lighting_style || row.camera_movement || 'Studio',
            sceneContext: row.sceneContext || row.lighting_style || row.camera_movement || 'Studio',
            prompt: row.prompt || row.description || '',
            img: row.img || row.preview_url || '',
            created_at: row.created_at,
          }));
          setDbSceneTemplates(mapped);
        }
      } catch (err) {
        if (!cancelled) console.warn('Failed to fetch scene templates', err);
      }
    };
    fetchTemplates();
    return () => {
      cancelled = true;
    };
  }, []);

  const [showUploadForm, setShowUploadForm] = useState(false);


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
  const [productScanError, setProductScanError] = useState<string | null>(null);
  const [productDetails, setProductDetails] = useState('');
  const productAnalysisPromiseRef = useRef<Promise<any> | null>(null);
  const [locationDetails, setLocationDetails] = useState('');
  const locationAnalysisPromiseRef = useRef<Promise<string | null> | null>(null);
  const [userPrompt, setUserPrompt] = useState('');
  const [script, setScript] = useState('');
  const [scriptDuration, setScriptDuration] = useState('15 seconds');
  const [scriptModel, setScriptModel] = useState<'omni'>('omni');
  const [selectedScriptTone, setSelectedScriptTone] = useState('default_product');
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
    setTimeout(() => setToast(null), 2400);
  };

  // Landing Page Quick-Create Free Trial Sample Video state
  const pendingLandingUgcDraft = useAppStore((s: any) => s.pendingLandingUgcDraft);
  const clearPendingLandingUgcDraft = useAppStore((s: any) => s.clearPendingLandingUgcDraft);
  const [landingTrialStatus, setLandingTrialStatus] = useState<{
    active: boolean;
    step: 1 | 2 | 3 | 4;
    message: string;
  } | null>(null);
  const landingDraftHandledRef = useRef<string | null>(null);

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
  const [thEngine, setThEngine] = useState<'omni-flash-1.2' | 'omni-flash' | 'magi-2' | 'seedance-2.5'>('omni-flash-1.2');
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


  useEffect(() => {
    if (!isPageVisible) return;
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
  }, [isPageVisible]);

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
  } = useUGCGallery(currentUserId, galleryRequest);
  const setIsAdmin = useAppStore(state => state.setIsAdmin);
  const showAdminLogin = useAppStore(state => state.showAdminLogin);
  const setShowAdminLogin = useAppStore(state => state.setShowAdminLogin);
  const setUserShorts = useAppStore(state => state.setUserShorts);
  const [adminPassword, setAdminPassword] = useState('');

  const [freeVideoActive, setFreeVideoActive] = useState(() => hasFreeVideoAvailable(currentUserId, userProfile as any));
  const [freeImagesLeft, setFreeImagesLeft] = useState(() => getFreeImagesRemaining(currentUserId));

  useEffect(() => {
    const handleUpdate = () => {
      setFreeVideoActive(hasFreeVideoAvailable(currentUserId, userProfile as any));
      setFreeImagesLeft(getFreeImagesRemaining(currentUserId));
    };
    handleUpdate();
    window.addEventListener('zerolens_freetier_updated', handleUpdate);
    return () => window.removeEventListener('zerolens_freetier_updated', handleUpdate);
  }, [currentUserId, userProfile]);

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
  const [imgEngine, setImgEngine] = useState<'nb2' | 'gpt-image-2.6-sunburst' | 'gpt-image-2.6-flare' | 'gpt-image-2.5-sunburst' | 'gpt-image-2.5-flare' | 'gpt2' | 'nb2-lite' | 'nb2-open' | 'nano_banana' | 'nano-banana-pro' | 'sd' | 'imagen'>('nb2-lite');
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
  const [videoGenMode, setVideoGenMode] = useState<'omni-flash-1.2' | 'omni-flash' | 'magi-2' | 'seedance-fast' | 'seedance-2.5' | 'montage'>('omni-flash-1.2');
  const [showVideoMontageOptions, setShowVideoMontageOptions] = useState(false);
  const [showLiveGuide, setShowLiveGuide] = useState(false);
  const [showPromptDropdown, setShowPromptDropdown] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState<1 | 2 | 3 | 4 | null>(null);
  const onboardingStartedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!galleryRequest) return;
    setActiveTab('ugc');
    setGalleryTab('video');
    setMobileTab('gallery');
    setOnboardingStep(null);
  }, [galleryRequest, setGalleryTab]);

  const dismissOnboardingGuide = React.useCallback(() => {
    setOnboardingStep(null);
    try {
      sessionStorage.removeItem('zerolens_start_ugc_guide');
      if (currentUserId && currentUserId !== 'local_user') {
        localStorage.setItem(`zerolens_ugc_guide_done_${currentUserId}`, '1');
      } else {
        localStorage.setItem('zerolens_ugc_guide_done_guest', '1');
      }
    } catch {
      // Ignore storage failures
    }
  }, [currentUserId]);

  const startOnboardingGuide = React.useCallback(() => {
    setActiveTab('ugc');
    setIsSidebarOpen(true);
    setIsChatCollapsed(false);
    setChatTab('script');
    setMobileTab('controls');
    setOnboardingStep(characterImg ? (productImg ? (script.trim() ? 4 : 3) : 2) : 1);
    if (characterImg && productImg && script.trim()) {
      setChatTab('video');
    }
  }, [characterImg, productImg, script]);

  // Auto-start subtle guided onboarding after sign-in from Landing chat bar or first visit to empty UGC Studio
  useEffect(() => {
    if (!isPageVisible || galleryRequest || pendingLandingUgcDraft || landingTrialStatus?.active) return;
    let requestedFromLanding = false;
    let alreadyCompleted = false;
    try {
      requestedFromLanding = sessionStorage.getItem('zerolens_start_ugc_guide') === '1';
      const doneKey =
        currentUserId && currentUserId !== 'local_user'
          ? `zerolens_ugc_guide_done_${currentUserId}`
          : 'zerolens_ugc_guide_done_guest';
      alreadyCompleted = localStorage.getItem(doneKey) === '1';
    } catch {
      requestedFromLanding = false;
    }

    const shouldAutoStart =
      requestedFromLanding ||
      (currentUserId !== 'local_user' &&
        !alreadyCompleted &&
        rawGallery.length === 0 &&
        !characterImg &&
        !productImg);

    if (!shouldAutoStart) return;
    const triggerKey = `${currentUserId}:${requestedFromLanding ? 'landing' : 'first'}`;
    if (onboardingStartedRef.current === triggerKey) return;
    onboardingStartedRef.current = triggerKey;

    try {
      sessionStorage.removeItem('zerolens_start_ugc_guide');
    } catch {
      // Ignore storage errors
    }

    const timer = setTimeout(() => {
      setActiveTab('ugc');
      setIsSidebarOpen(true);
      setIsChatCollapsed(false);
      setChatTab('script');
      setMobileTab('controls');
      setOnboardingStep(1);
    }, 320);

    return () => clearTimeout(timer);
  }, [isPageVisible, galleryRequest, currentUserId, pendingLandingUgcDraft, landingTrialStatus?.active, rawGallery.length, characterImg, productImg]);

  // Smooth, unhurried auto-advance as user completes each step
  useEffect(() => {
    if (!onboardingStep) return;
    if (activeTab !== 'ugc') {
      setOnboardingStep(null);
      return;
    }
    if (onboardingStep === 1 && characterImg) {
      const t = setTimeout(() => setOnboardingStep(2), 450);
      return () => clearTimeout(t);
    }
    if (onboardingStep === 2 && productImg) {
      const t = setTimeout(() => {
        setChatTab('script');
        setIsChatCollapsed(false);
        setOnboardingStep(3);
      }, 500);
      return () => clearTimeout(t);
    }
    if (onboardingStep === 3 && chatTab === 'video') {
      setOnboardingStep(4);
      return;
    }
    if (onboardingStep === 3 && script.trim().length >= 12) {
      const t = setTimeout(() => {
        setOnboardingStep(4);
      }, 650);
      return () => clearTimeout(t);
    }
  }, [onboardingStep, activeTab, characterImg, productImg, chatTab, script]);

  const handleScriptModelChange = (model: 'omni' = 'omni') => {
    setScriptModel('omni');
    setVideoGenMode(prev => (prev === 'magi-2' || prev === 'seedance-2.5') ? prev : 'omni-flash-1.2');
    const prior = parseUgcDurationSec(scriptDuration, 15);
    const snapped = Math.min(40, Math.max(10, Math.round(prior / 5) * 5));
    setScriptDuration(`${snapped} seconds`);
    setDurationSeconds(String(getUgcClipDurations(snapped)[0]) as any);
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
    if (videoGenMode === 'seedance-2.5' || videoGenMode === 'magi-2') {
      if (durationSeconds !== '10' && durationSeconds !== '15' && durationSeconds !== '30') {
        setDurationSeconds('15');
      }
      if (videoGenMode === 'magi-2' && videoResolution === '720p' && durationSeconds === '30') {
        setDurationSeconds('15');
      }
    } else if (videoGenMode === 'seedance-fast') {
      setDurationSeconds('15');
      if (videoResolution === '1080p') {
        setVideoResolution('720p');
      }
    } else {
      // Omni Flash 1.2 generates 10s-15s clips
      if (durationSeconds !== '10' && durationSeconds !== '15') {
        setDurationSeconds('15');
      }
    }
  }, [videoGenMode, videoResolution]);

  useEffect(() => {
    setThDuration('10');
  }, [thEngine]);

  // First-party API authentication is handled by src/lib/authenticatedFetch.js.
  // Never attach credentials by matching an arbitrary URL substring.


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


  const [isRegeneratingPart, setIsRegeneratingPart] = useState(false);


  // Talking Head AI Spokesperson Customization States
  const [thSpokespersonGender, setThSpokespersonGender] = useState<'female' | 'male'>('female');
  const [thSpokespersonRegion, setThSpokespersonRegion] = useState<'south-indian' | 'north-indian' | 'pan-indian' | 'english-british' | 'american-global' | 'french-european' | 'east-asian' | 'middle-eastern' | 'latino'>('south-indian');
  const [thSpokespersonAge, setThSpokespersonAge] = useState<'20-25' | '25-35' | '35-45'>('25-35');
  const [thSpokespersonOutfit, setThSpokespersonOutfit] = useState<string>('');
  const [thSpokespersonPose, setThSpokespersonPose] = useState<string>('');
  const [thSpokespersonShotType, setThSpokespersonShotType] = useState<'single' | 'character-sheet'>('single');
  const [styleRefImg, setStyleRefImg] = useState<{ url: string; file: File } | null>(null);

  // ── TALKING HEAD — generate reference image ────────────────────────────────
  const ffmpegRef = React.useRef(new FFmpeg());

  const ugcCtxRef = useRef<any>({});
  const actionsRef = useRef<any>(null);
  if (!actionsRef.current) {
    actionsRef.current = {
      ...createUGCAdminAndTimelineActions(ugcCtxRef),
      ...createUGCMediaAndAnalysisActions(ugcCtxRef),
      ...createUGCScriptAndPromptActions(ugcCtxRef),
      ...createUGCImageAndTalkingHeadActions(ugcCtxRef),
      ...createUGCMultiShotAndMontageActions(ugcCtxRef),
      ...createUGCVideoGenerationActions(ugcCtxRef),
    };
  }
  const {
    fetchImageAsBlob,
    handleUploadTemplateUgc,
    handleDeleteTemplate,
    handleTimelineClick,
    handleDragEnd,
    handleAdminLogin,
    trainAgent,
    testApiConnection,
    handleKBUpload,
    removeKBEntry,
    addToTimeline,
    removeFromTimeline,
    updateTimelineItem,
    moveTimelineItem,
    processTimeline,
    handleImageUpload,
    handleVideoUpload,
    analyzeVideo,
    analyzeMotionReferenceVideo,
    runProductAnalysis,
    analyzeProduct,
    formatProductKnowledge,
    ensureProductKnowledge,
    analyzeLocation,
    splitScriptIntoScenes,
    analyzeScenes,
    extractVisualPrompts,
    getRelevantTraining,
    handleVoiceSampleUpload,
    analyzeVoiceSample,
    generateScript,
    regenerateScriptPart,
    analyzeScenePrompt,
    resolveRefTags,
    getMultimodalParts,
    getProductCategory,
    buildMultiReferencePrompt,
    generateSplitScenePrompt,
    generateAllSplitPrompts,
    generateVideoWithMotionRef,
    generateGeneralVideoPrompt,
    toggleSceneApproval,
    transcribeAudio,
    handleAudioUpload,
    generateImageSuggestions,
    generateImage,
    generateTalkingHeadImage,
    generateTalkingHeadVideo,
    regenerateImage,
    getImageCost,
    getCurrentCost,
    generateAllSceneVideos,
    analyzeProductForMontage,
    generateMontageReferenceImage,
    generateVideo,
  } = actionsRef.current;

  ugcCtxRef.current = {
    spend,
    refund,
    canAfford,
    userProfile,
    currentUserId,
    isGlobalAdmin,
    isAdmin,
    activeTab,
    setActiveTab,
    getApiKey,
    getAI,
    dbSceneTemplates,
    setDbSceneTemplates,
    showUploadForm,
    setShowUploadForm,
    characterImg,
    setCharacterImg,
    productImg,
    setProductImg,
    locationImg,
    setLocationImg,
    thPersonImg,
    setThPersonImg,
    thProductImg,
    setThProductImg,
    thLocationImg,
    setThLocationImg,
    podcastHost1Img,
    setPodcastHost1Img,
    podcastHost2Img,
    setPodcastHost2Img,
    podcastProductImg,
    setPodcastProductImg,
    sourceVideo,
    setSourceVideo,
    refVideoFile,
    setRefVideoFile,
    refVideoUrl,
    setRefVideoUrl,
    refVideoDuration,
    setRefVideoDuration,
    isGeneratingMotionRef,
    setIsGeneratingMotionRef,
    isAnalyzingMotionRefVideo,
    setIsAnalyzingMotionRefVideo,
    analysisMotionRefProgress,
    setAnalysisMotionRefProgress,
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
    productTags,
    setProductTags,
    productAnalysis,
    setProductAnalysis,
    productScanError,
    setProductScanError,
    productDetails,
    setProductDetails,
    productAnalysisPromiseRef,
    locationDetails,
    setLocationDetails,
    locationAnalysisPromiseRef,
    userPrompt,
    setUserPrompt,
    script,
    setScript,
    scriptDuration,
    setScriptDuration,
    scriptModel,
    setScriptModel,
    selectedScriptTone,
    setSelectedScriptTone,
    selectedNiche,
    setSelectedNiche,
    videoPrompt,
    setVideoPrompt,
    scenes,
    setScenes,
    activeSceneIndex,
    setActiveSceneIndex,
    timeline,
    setTimeline,
    zoomLevel,
    setZoomLevel,
    selectedTimelineId,
    setSelectedTimelineId,
    currentTime,
    setCurrentTime,
    isPlaying,
    setIsPlaying,
    isProcessingTimeline,
    setIsProcessingTimeline,
    isTimelineOpen,
    setIsTimelineOpen,
    toast,
    setToast,
    showToast,
    handleApiError,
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
    thGeneratedImg,
    setThGeneratedImg,
    thGeneratedVideo,
    setThGeneratedVideo,
    thScript,
    setThScript,
    thEngine,
    setThEngine,
    thAnimation,
    setThAnimation,
    thIsGeneratingImg,
    setThIsGeneratingImg,
    thIsGeneratingVideo,
    setThIsGeneratingVideo,
    thVideoProgress,
    setThVideoProgress,
    thDuration,
    setThDuration,
    thAspectRatio,
    setThAspectRatio,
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
    imageStyle,
    setImageStyle,
    aspectRatio,
    setAspectRatio,
    durationSeconds,
    setDurationSeconds,
    includeAudio,
    setIncludeAudio,
    videoResolution,
    setVideoResolution,
    selectedVideoStyle,
    setSelectedVideoStyle,
    selectedSceneStyle,
    setSelectedSceneStyle,
    isPerformanceStyleExpanded,
    setIsPerformanceStyleExpanded,
    renderMode,
    setRenderMode,
    generatedImg,
    setGeneratedImg,
    imageEditPrompt,
    setImageEditPrompt,
    imageSuggestions,
    setImageSuggestions,
    isGeneratingSuggestions,
    setIsGeneratingSuggestions,
    isRegeneratingImage,
    setIsRegeneratingImage,
    isRefinementOpen,
    setIsRefinementOpen,
    isExpandModalOpen,
    setIsExpandModalOpen,
    generatedVideo,
    setGeneratedVideo,
    isAnalyzingVideo,
    setIsAnalyzingVideo,
    analysisProgress,
    setAnalysisProgress,
    montageOptions,
    setMontageOptions,
    selectedMontageOption,
    setSelectedMontageOption,
    montagePrompt,
    setMontagePrompt,
    isMontageApproved,
    setIsMontageApproved,
    isGeneratingMontageOptions,
    setIsGeneratingMontageOptions,
    showMontageOptions,
    setShowMontageOptions,
    montageGeneratedImg,
    setMontageGeneratedImg,
    isGeneratingMontageImg,
    setIsGeneratingMontageImg,
    montageImgProgressMsg,
    setMontageImgProgressMsg,
    montageImgExpanded,
    setMontageImgExpanded,
    montageAudioEnabled,
    setMontageAudioEnabled,
    montageDuration,
    setMontageDuration,
    totalTimelineDuration,
    sensors,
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
    setIsAdmin,
    showAdminLogin,
    setShowAdminLogin,
    setUserShorts,
    adminPassword,
    setAdminPassword,
    freeVideoActive,
    setFreeVideoActive,
    freeImagesLeft,
    setFreeImagesLeft,
    trainedStrategy,
    setTrainedStrategy,
    isTraining,
    setIsTraining,
    isTestingApi,
    setIsTestingApi,
    knowledgeBase,
    setKnowledgeBase,
    sceneContext,
    setSceneContext,
    isUploadingKB,
    setIsUploadingKB,
    showTemplates,
    setShowTemplates,
    leftPanelMode,
    setLeftPanelMode,
    imgEngine,
    setImgEngine,
    gpt2Quality,
    setGpt2Quality,
    isGalleryOpen,
    setIsGalleryOpen,
    inpaintImg,
    setInpaintImg,
    isSidebarOpen,
    setIsSidebarOpen,
    mobileTab,
    setMobileTab,
    isMobile,
    setIsMobile,
    attachedRefImage,
    setAttachedRefImage,
    attachedRefImages,
    setAttachedRefImages,
    spokenDialog,
    setSpokenDialog,
    splitScenes,
    setSplitScenes,
    isGeneratingSplitPrompt,
    setIsGeneratingSplitPrompt,
    isGeneratingGeneralPrompt,
    setIsGeneratingGeneralPrompt,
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
    chatTab,
    setChatTab,
    isChatCollapsed,
    setIsChatCollapsed,
    videoGenMode,
    setVideoGenMode,
    showVideoMontageOptions,
    setShowVideoMontageOptions,
    showLiveGuide,
    setShowLiveGuide,
    showPromptDropdown,
    setShowPromptDropdown,
    handleScriptModelChange,
    timerRef,
    studioVideoRef,
    isStudioVideoPlaying,
    setIsStudioVideoPlaying,
    resetSidebarTimer,
    ffmpegRef,
    isAnalyzing,
    setIsAnalyzing,
    isGeneratingScript,
    setIsGeneratingScript,
    isExtractingPrompts,
    setIsExtractingPrompts,
    isGeneratingImage,
    setIsGeneratingImage,
    imageProgressMsg,
    setImageProgressMsg,
    isGeneratingVideo,
    setIsGeneratingVideo,
    videoProgressMsg,
    setVideoProgressMsg,
    videoError,
    setVideoError,
    videoTimedOut,
    setVideoTimedOut,
    hasPaidKey,
    setHasPaidKey,
    isRegeneratingPart,
    setIsRegeneratingPart,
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
    fetchImageAsBlob,
    handleUploadTemplateUgc,
    handleDeleteTemplate,
    handleTimelineClick,
    handleDragEnd,
    handleAdminLogin,
    trainAgent,
    testApiConnection,
    handleKBUpload,
    removeKBEntry,
    addToTimeline,
    removeFromTimeline,
    updateTimelineItem,
    moveTimelineItem,
    processTimeline,
    handleImageUpload,
    handleVideoUpload,
    analyzeVideo,
    analyzeMotionReferenceVideo,
    runProductAnalysis,
    analyzeProduct,
    formatProductKnowledge,
    ensureProductKnowledge,
    analyzeLocation,
    splitScriptIntoScenes,
    analyzeScenes,
    extractVisualPrompts,
    getRelevantTraining,
    handleVoiceSampleUpload,
    analyzeVoiceSample,
    generateScript,
    regenerateScriptPart,
    analyzeScenePrompt,
    resolveRefTags,
    getMultimodalParts,
    getProductCategory,
    buildMultiReferencePrompt,
    generateSplitScenePrompt,
    generateAllSplitPrompts,
    generateVideoWithMotionRef,
    generateGeneralVideoPrompt,
    toggleSceneApproval,
    transcribeAudio,
    handleAudioUpload,
    generateImageSuggestions,
    generateImage,
    generateTalkingHeadImage,
    generateTalkingHeadVideo,
    regenerateImage,
    getImageCost,
    getCurrentCost,
    generateAllSceneVideos,
    analyzeProductForMontage,
    generateMontageReferenceImage,
    generateVideo,
  };

  // Automated Step-by-Step Guided Sample Video Pipeline when arriving from Home Landing Chat Bar
  useEffect(() => {
    let cancelled = false;

    const runLandingSamplePipeline = async () => {
      if (!currentUserId || currentUserId === 'local_user' || currentUserId === 'anon') {
        return;
      }

      let draft = pendingLandingUgcDraft;
      if (!draft && hasPendingLandingDraftFlag()) {
        draft = await loadPendingLandingDraft();
      }
      if (!draft || draft.inlineDashboard || cancelled) return;

      const draftFingerprint = `${draft.savedAt || ''}_${draft.productName || ''}_${draft.locationName || ''}_${draft.prompt || ''}`;
      if (landingDraftHandledRef.current === draftFingerprint) return;
      landingDraftHandledRef.current = draftFingerprint;

      clearPendingLandingUgcDraft?.();

      setLandingTrialStatus({
        active: true,
        step: 1,
        message: 'Step 1/3 · Loading & scanning your uploaded image and location...',
      });

      const validRatio: '9:16' | '16:9' | '1:1' =
        draft.aspectRatio === '16:9' || draft.aspectRatio === '1:1' ? draft.aspectRatio : '9:16';
      const thRatio: '9:16' | '16:9' = validRatio === '16:9' ? '16:9' : '9:16';
      const langLabel = draft.language || 'English';

      setAspectRatio(validRatio);
      setThAspectRatio(thRatio);
      setScriptDuration('10 seconds');
      setDurationSeconds('10');
      setVideoResolution('720p');
      setVideoGenMode('omni-flash-1.2');
      setLanguage(langLabel);
      if (draft.languageCode && draft.languageCode !== 'auto') {
        useAppStore.getState().setSelectedLanguage?.(draft.languageCode);
      }

      ugcCtxRef.current.aspectRatio = validRatio;
      ugcCtxRef.current.thAspectRatio = thRatio;
      ugcCtxRef.current.scriptDuration = '10 seconds';
      ugcCtxRef.current.durationSeconds = '10';
      ugcCtxRef.current.videoResolution = '720p';
      ugcCtxRef.current.videoGenMode = 'omni-flash-1.2';
      ugcCtxRef.current.language = langLabel;

      // Convert Base64 / URLs into genuine { url, file } ImageAssets so Sidebar, Product Scan & Omni Video work cleanly
      const [prodAsset, charAsset, locAsset] = await Promise.all([
        sourceToImageAsset(draft.productDataUrl, draft.productName || 'product'),
        sourceToImageAsset(draft.selfieDataUrl, draft.selfieName || 'creator'),
        sourceToImageAsset(draft.locationDataUrl, draft.locationName || 'location'),
      ]);
      if (cancelled) return;

      if (prodAsset) {
        setProductImg(prodAsset);
        ugcCtxRef.current.productImg = prodAsset;
      }
      if (charAsset) {
        setCharacterImg(charAsset);
        ugcCtxRef.current.characterImg = charAsset;
      }
      if (locAsset) {
        setLocationImg(locAsset);
        ugcCtxRef.current.locationImg = locAsset;
      }

      // Step 1: Analyze Product & Location in parallel
      const [prodScanRes, locScanRes] = await Promise.allSettled([
        prodAsset ? runProductAnalysis(prodAsset) : Promise.resolve(null),
        locAsset ? analyzeLocation(locAsset.file) : Promise.resolve(null),
      ]);
      if (cancelled) return;

      const scannedLocText =
        locScanRes.status === 'fulfilled' && typeof locScanRes.value === 'string'
          ? locScanRes.value.trim()
          : '';
      const scannedProdObj =
        prodScanRes.status === 'fulfilled' && prodScanRes.value ? prodScanRes.value : null;
      const formattedProdText = scannedProdObj
        ? formatProductKnowledge(scannedProdObj, ugcCtxRef.current.productDetails || '')
        : ugcCtxRef.current.productDetails || '';

      if (formattedProdText) {
        ugcCtxRef.current.productDetails = formattedProdText;
      }
      if (scannedLocText) {
        setLocationDetails(scannedLocText);
        ugcCtxRef.current.locationDetails = scannedLocText;
      }

      // Step 2: Generate tailored 10-second spoken script & visual cue
      const baseBrief = draft.prompt
        ? `${draft.prompt}.`
        : 'Create a realistic, high-converting 10-second talking-head UGC sample video naturally showcasing the product.';
      const locDirective = scannedLocText
        ? ` Setting / Location: ${scannedLocText}.`
        : locAsset
          ? ' Place the creator naturally inside the uploaded location background.'
          : '';
      const enrichedUserPrompt = `${baseBrief}${locDirective} Deliver naturally in ${langLabel} within one 10-second clip.`;

      setUserPrompt(enrichedUserPrompt);
      ugcCtxRef.current.userPrompt = enrichedUserPrompt;

      setLandingTrialStatus({
        active: true,
        step: 2,
        message: `Step 2/3 · Writing 10s ${langLabel} script & scene direction...`,
      });

      try {
        await generateScript();
      } catch (err) {
        console.warn('[LandingSamplePipeline] Script generation fallback:', err);
      }
      if (cancelled) return;

      // Ensure fallback dialogue & scene prompt if script generation returned empty
      const latestScenes = ugcCtxRef.current.scenes || [];
      if (!latestScenes[0]?.text && !ugcCtxRef.current.script) {
        const prodTitle = scannedProdObj?.productName || draft.productName || 'this product';
        const fallbackDialogue = draft.prompt
          ? draft.prompt.slice(0, 160)
          : `Honestly, ${prodTitle} completely upgraded my daily routine — look at the quality right out of the box, you have to try it!`;
        const fallbackVisual = `Natural handheld smartphone UGC shot of a relatable creator showcasing ${prodTitle}${scannedLocText ? ` in ${scannedLocText}` : ''}, speaking directly to camera with authentic energy.`;
        const fallbackScene: Scene = {
          id: '1',
          text: fallbackDialogue,
          prompt: fallbackVisual,
          visualCue: fallbackVisual,
          isApproved: true,
          timestamp: '[0:00 - 0:10]',
          label: 'HOOK',
        };
        setScript(fallbackDialogue);
        setScenes([fallbackScene]);
        setVideoPrompt(fallbackVisual);
        ugcCtxRef.current.script = fallbackDialogue;
        ugcCtxRef.current.scenes = [fallbackScene];
        ugcCtxRef.current.videoPrompt = fallbackVisual;
      }

      // Step 3: Auto-render the 1 Free Trial Sample Video (only when eligible so we never auto-spend paid credits)
      const latestProfile = useAppStore.getState().userProfile || ugcCtxRef.current.userProfile;
      const canAutoRenderFreeSample =
        isAdmin ||
        isGlobalAdmin ||
        hasFreeVideoAvailable(currentUserId, latestProfile);

      if (draft.autoGenerateSample !== false && canAutoRenderFreeSample) {
        setLandingTrialStatus({
          active: true,
          step: 3,
          message: 'Step 3/3 · Rendering your Free Trial Sample Video (10s · 0₹)...',
        });
        if (ugcCtxRef.current.isMobile) {
          setMobileTab('gallery');
        }
        const sceneZeroPrompt =
          ugcCtxRef.current.scenes?.[0]?.prompt ||
          ugcCtxRef.current.videoPrompt ||
          enrichedUserPrompt;
        const sampleMotionPrompt = `${sceneZeroPrompt}${scannedLocText ? ` Location Setting: ${scannedLocText}.` : locAsset ? ' Keep the background strictly consistent with the uploaded location reference image.' : ''}`;

        await generateVideo(sampleMotionPrompt, undefined, 10);
        if (cancelled) return;

        setLandingTrialStatus({
          active: false,
          step: 4,
          message: 'Your Free Trial Sample Video is ready below!',
        });
        setTimeout(() => {
          setLandingTrialStatus((prev) => (prev?.step === 4 ? null : prev));
        }, 10000);
      } else {
        setLandingTrialStatus({
          active: false,
          step: 4,
          message: 'Assets & 10s script loaded! Click Generate Video to render with Shorts.',
        });
      }
    };

    void runLandingSamplePipeline();
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingLandingUgcDraft, currentUserId]);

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
    productScanError,
    setProductScanError,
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
    resetSidebarTimer,
    onboardingStep,
    setOnboardingStep,
    startOnboardingGuide,
    dismissOnboardingGuide
  };

  return {
    ...contextValue,
    isMobile,
    setIsMobile,
    isTimelineOpen,
    setIsTimelineOpen,
    isExtractingPrompts,
    generateScript,
    generateVoice,
    landingTrialStatus,
    setLandingTrialStatus,
  };
}

