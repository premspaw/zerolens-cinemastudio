import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { GoogleGenAI } from "@google/genai";
import { NANO3_SHORTS, nano3Resolution } from '../../../config/nano3Pricing';
import { NANO_3 } from '../../common/imageLightbox/lightboxConfig';
import { useShorts } from '../../../hooks/useShorts';
import { useAppStore, inferStudioFolder } from '../../../store';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { supabase } from '../../../lib/supabase';
import { saveMediaToGallery } from '../../../features/ZeroEdits/utils/mobileGallerySave';
import { getOmniFlashRatePerSec } from '../../../config/shortsConfig';
import { buildSeedanceContentArray } from '../../cinemaStudio/SeedanceEngine';
import { expandSlashPrompt } from '../../../constants/slashCommands';
import { getBrandIdentity } from '../../../lib/brandIdentity';
import {
    isPaidPlanUser,
    isFreeImageModelAllowed,
    isGpt26ImageModel,
    canUseImageModelForPlan,
    hasFreeGpt26TrialAvailable,
    MAX_FREE_MARKETING_PHOTOS,
} from '../../../utils/freeTierTracker';
import {
  isSignedInUser,
  redirectToAuthForGeneration,
  saveMarketingGuestDraft,
  consumeMarketingGuestDraft,
} from '../../../utils/authRedirect';
import {
  ENGINES,
  IMAGE_ENGINES,
  MARKETING_BASE_SYSTEM_PROMPT,
  FOOD_TEMPLATE_REPLICATION_PROMPT,
  MARKETING_CAMPAIGN_TYPES,
  ADS_STUDIO_ENGINES,
  ADS_NICHES,
  ADS_TARGET_AUDIENCES,
  ADS_ASPECT_RATIOS,
  ADS_PROMPT_PRESETS,
  DURATION_OPTIONS,
  SEEDANCE_DURATION_OPTIONS,
  VEO_DURATION_OPTIONS,
  OMNI_DURATION_OPTIONS,
  SIZE_OPTIONS,
  QUALITY_OPTIONS,
  LOADING_MESSAGES_DEFAULT,
  CATEGORIES,
  USD_TO_INR,
  getGenerateCostINR,
  TEMPLATES,
  VIDEO_CATEGORIES,
  VIDEO_TEMPLATES,
  LS_KEY
} from '../marketingConstants';
import { LOCAL_CAROUSEL_TEMPLATES, rasterizeLocalCarouselPreview } from '../localCarouselTemplates';

export function useMarketingStudio({ initialWorkspace = 'marketing' } = {}) {
    const userProfile = useAppStore(state => state.userProfile);
    const currentUserId = userProfile?.id || null;
    // Per-user localStorage key so admin-generated images never bleed into other users' galleries
    const mktLSKey = currentUserId ? `marketing_generation_history_${currentUserId}` : null;
    const userShorts = useAppStore(state => state.userShorts);
    const storeIsAdmin = useAppStore(state => state.isAdmin);
    const userCredits = userShorts ?? 0;
    const isAdmin = storeIsAdmin || userProfile?.role === 'admin' || userProfile?.email === 'premspaw@gmail.com';
    const isSignedIn = isSignedInUser(userProfile, isAdmin);
    const isPaidPlan = isPaidPlanUser(userProfile, isAdmin);
    const hasFreeGpt26Trial = hasFreeGpt26TrialAvailable(userProfile, isAdmin);

    // Workspace mode: 'marketing' | 'ads-studio'
    const [workspaceMode, setWorkspaceMode] = useState(initialWorkspace);
    useEffect(() => {
        if (initialWorkspace) setWorkspaceMode(initialWorkspace);
    }, [initialWorkspace]);

    // Ads Studio State
    const [adsPrompt, setAdsPrompt] = useState('');
    const [adsNiche, setAdsNiche] = useState('Beauty & Skincare');
    const [adsCustomNiche, setAdsCustomNiche] = useState('');
    const [adsAudience, setAdsAudience] = useState('Gen Z Trendsetters');
    const [adsCustomAudience, setAdsCustomAudience] = useState('');
    const [adsAspectRatio, setAdsAspectRatio] = useState('9:16');
    const [adsBatchSize, setAdsBatchSize] = useState(1);
    const [adsEngine, setAdsEngine] = useState(() => (isPaidPlanUser(useAppStore.getState().userProfile, useAppStore.getState().isAdmin) ? 'gpt-image-2.6-flare' : NANO_3.id));
    const [adsImages, setAdsImages] = useState([]);
    const [adsIsUploading, setAdsIsUploading] = useState(false);
    const adsFileInputRef = useRef(null);

    const handleAdsFileUpload = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const remaining = 10 - adsImages.length;
        if (remaining <= 0) {
            alert('Maximum 10 product reference images allowed.');
            return;
        }

        const toUpload = files.slice(0, remaining);
        setAdsIsUploading(true);

        try {
            // 1. Instantly read all files in parallel so thumbnails appear in 0ms!
            const localPreviews = await Promise.all(toUpload.map(file => {
                return new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve({ file, dataUrl: reader.result });
                    reader.onerror = () => resolve({ file, dataUrl: null });
                    reader.readAsDataURL(file);
                });
            }));

            const validPreviews = localPreviews.filter(p => p.dataUrl).map(p => p.dataUrl);
            setAdsImages(prev => [...prev, ...validPreviews]);

            // 2. Concurrently upload all files to backend cloud CDN in parallel
            Promise.all(localPreviews.map(async ({ file, dataUrl }) => {
                if (!file || !dataUrl) return;
                try {
                    const formData = new FormData();
                    formData.append('image', file);
                    formData.append('userId', currentUserId || 'anonymous');

                    const resp = await fetch(getApiUrl('/api/ads-studio/upload-asset'), {
                        method: 'POST',
                        body: formData
                    });

                    if (resp.ok) {
                        const data = await resp.json();
                        if (data.url) {
                            setAdsImages(prev => prev.map(u => u === dataUrl ? data.url : u));
                        }
                    }
                } catch (syncErr) {
                    console.warn('[Ads Upload Sync]:', syncErr.message);
                }
            })).finally(() => {
                setAdsIsUploading(false);
            });

        } catch (err) {
            console.error('[Ads Upload Error]:', err);
            setAdsIsUploading(false);
        } finally {
            if (adsFileInputRef.current) adsFileInputRef.current.value = '';
        }
    };

    const handleAdsGenerate = async () => {
        if (!isSignedIn) {
            saveMarketingGuestDraft({
                workspaceMode: 'ads-studio',
                adsPrompt,
                adsEngine,
                adsAspectRatio,
            });
            redirectToAuthForGeneration({
                returnTab: workspaceMode === 'ads-studio' ? 'ads-studio' : 'marketing',
            });
            return;
        }

        if (!adsPrompt.trim()) {
            alert('Please enter your ad creative brief or vision first.');
            return;
        }

        if (!isPaidPlan) {
            if (!canUseImageModelForPlan(adsEngine, userProfile, isAdmin)) {
                useAppStore.getState().showToast?.('You have used your 1 free GPT Image 2.6 trial (or selected a Pro engine). Switch to Nano Banana 3 or upgrade to any paid plan.', 'info');
                useAppStore.getState().setActiveTab('pricing');
                return;
            }
            const maxAllowedBatch = isGpt26ImageModel(adsEngine) ? 1 : MAX_FREE_MARKETING_PHOTOS;
            if (adsBatchSize > maxAllowedBatch) {
                useAppStore.getState().showToast?.(
                    maxAllowedBatch === 1
                        ? 'Your 1 free GPT Image 2.6 trial generates 1 photo. Switch to Nano Banana 3 for up to 2 photos free, or upgrade.'
                        : 'Free plan supports up to 2 photos at a time in Marketing. Upgrade to any paid plan for 4–8 variations.',
                    'info'
                );
                useAppStore.getState().setActiveTab('pricing');
                return;
            }
        }

        const activeEng = ADS_STUDIO_ENGINES.find(e => e.id === adsEngine) || ADS_STUDIO_ENGINES[0];
        const adsExtraReferences = Math.max(0, Math.min(9, new Set(adsImages.filter(Boolean)).size) - 1);
        const totalCredits = ((activeEng?.cost || 3) + adsExtraReferences * 0.5) * adsBatchSize;

        if (!isAdmin && userCredits < totalCredits) {
            alert(`Insufficient Shorts! You need ${totalCredits}⚡, but you only have ${userCredits}⚡. Redirecting to Pricing...`);
            useAppStore.getState().setActiveTab('pricing');
            return;
        }

        setIsGenerating(true);
        setPollMsg('Ads Studio 1.0 rendering creative…');

        try {
            const finalNiche = adsCustomNiche.trim() || adsNiche;
            const finalAudience = adsCustomAudience.trim() || adsAudience;
            const { expandedPrompt: resolvedAdsPrompt } = expandSlashPrompt(adsPrompt.trim(), {
                hasReferenceImage: adsImages.length > 0,
                scope: 'marketing',
            });

            const resp = await fetch(getApiUrl('/api/ads-studio/generate'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-user-id': currentUserId || 'anonymous'
                },
                body: JSON.stringify({
                    prompt: resolvedAdsPrompt,
                    niche: finalNiche,
                    target_audience: finalAudience,
                    aspect_ratio: adsAspectRatio,
                    batch_size: adsBatchSize,
                    image_urls: adsImages,
                    engine: adsEngine,
                    sync: true
                })
            });

            const data = await resp.json();
            if (!resp.ok || !data.success) {
                throw new Error(data.error || 'Ads generation failed.');
            }

            const images = data.images || [];
            if (images.length === 0) throw new Error('No images returned by Ads Studio 1.0.');

            // Display on the center hero canvas
            setGeneratedImage(images[0].url);

            // Resolve actual pixel dimensions for the chosen aspect ratio
            const ADS_SIZE_MAP = {
                '1:1': '1024x1024',
                '3:4': '1024x1365',
                '4:5': '1080x1350',
                '9:16': '1024x1792',
                '16:9': '1792x1024',
                '21:9': '1792x768',
            };
            const resolvedSize = ADS_SIZE_MAP[adsAspectRatio] || (adsAspectRatio?.includes(':') ? adsAspectRatio.replace(':', 'x') : '1024x1024');

            // Add all images to generation history & unified store
            const newAssets = images.map((img, i) => ({
                url: img.url,
                ts: Date.now() + i,
                size: resolvedSize,
                aspect: adsAspectRatio,
                ratio: adsAspectRatio,
                type: 'image',
                folder: 'marketing-ads',
                prompt: adsPrompt.trim(),
                engine: activeEng.label
            }));

            newAssets.forEach(a => useAppStore.getState().addUnifiedAsset(a));

            setGenerationHistory(prev => {
                const next = [...newAssets, ...prev].slice(0, 50);
                try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { void 0; }
                return next;
            });

        } catch (err) {
            console.error('[Ads Studio Error]:', err);
            alert('Ads Studio generation failed: ' + (err.message || 'Unknown error'));
        } finally {
            refreshShorts();
            setIsGenerating(false);
            setPollMsg('');
        }
    };
    const [activeCategory, setActiveCategory] = useState('food');
    const [templateTab, setTemplateTab] = useState('image'); // 'image' | 'video'
    const [activeVideoCategory, setActiveVideoCategory] = useState('product');
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [referenceImages, setReferenceImages] = useState([]); // Array of { id, url, base64, meta }
    const [logoImage, setLogoImage] = useState(null);
    const [colorPaletteImage, setColorPaletteImage] = useState(null);
    const [isPostProcessing, setIsPostProcessing] = useState(false);
    const [editInstruction, setEditInstruction] = useState('');
    const [showEditBar, setShowEditBar] = useState(false);
    const [showSidePanel, setShowSidePanel] = useState(false);
    const [panelTab, setPanelTab] = useState('veo');
    const [generateMode, setGenerateMode] = useState('image');
    const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
    useEffect(() => {
        const viewport = window.matchMedia('(max-width: 767px)');
        const sync = () => setIsMobile(viewport.matches);
        viewport.addEventListener('change', sync);
        return () => viewport.removeEventListener('change', sync);
    }, []);
    const mobileCampaign = isMobile && workspaceMode === 'marketing';
    const [desktopEngine, setDesktopEngine] = useState(NANO_3.id);
    const [mobileEngine, setMobileEngine] = useState(NANO_3.id);
    const imageEngine = mobileCampaign ? mobileEngine : desktopEngine;
    const setImageEngine = mobileCampaign ? setMobileEngine : setDesktopEngine;
    const [videoEngine, setVideoEngine] = useState('omni-flash');
    const [videoDuration, setVideoDuration] = useState(8);
    const [generateAudio, setGenerateAudio] = useState(false);
    const [omniTask, setOmniTask] = useState('auto');
    const [imageFormat, setImageFormat] = useState('png'); // 'png' | 'jpeg' | 'webp'
    const [imageCompression, setImageCompression] = useState(80); // 0-100
    const [imageBackground, setImageBackground] = useState('auto'); // 'auto' | 'opaque'
    const [pollMsg, setPollMsg] = useState('');
    const [firstFrame, setFirstFrame] = useState(null);
    const [lastFrame, setLastFrame] = useState(null);
    const firstFrameRef = useRef(null);
    const lastFrameRef = useRef(null);
    const [previewTemplateIdx, setPreviewTemplateIdx] = useState(null);
    const [showPropertyDetails, setShowPropertyDetails] = useState(false); // 'image' | 'video'
    const logoInputRef = useRef(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedImage, setGeneratedImage] = useState(null);
    const fileInputRef = useRef(null);
    const [brief, setPromptText] = useState(null);
    const [selectedStyle, setSelectedStyle] = useState('premium marketing');
    const [brandColors, setBrandColors] = useState(['#FF0000', '#000000']);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [brandLogoPreview, setBrandLogoPreview] = useState(null);
    const [zoomedImage, setZoomedImage] = useState(null);
    const [zoomedIndex, setZoomedIndex] = useState(null);
    const [inpaintOpen, setInpaintOpen] = useState(false);
    const [upscalingItems, setUpscalingItems] = useState({});
    const SKILL_CAMPAIGN_TYPES = ['carousel', 'offer', 'product', 'brand_story'];
    const [marketingCampaignType, setMarketingCampaignType] = useState('carousel');
    const [savedPlan, setCampaignPlan] = useState(null);
    const [isPlanningCampaign, setIsPlanningCampaign] = useState(false);
    const [campaignSlideCount, setCampaignSlideCount] = useState(1);
    useEffect(() => {
        if (!isPaidPlan) {
            if (!canUseImageModelForPlan(desktopEngine, userProfile, isAdmin)) setDesktopEngine(NANO_3.id);
            if (!canUseImageModelForPlan(mobileEngine, userProfile, isAdmin)) setMobileEngine(NANO_3.id);
            if (!canUseImageModelForPlan(adsEngine, userProfile, isAdmin)) setAdsEngine(NANO_3.id);
            const maxCampaignSlides = isGpt26ImageModel(imageEngine) ? 1 : MAX_FREE_MARKETING_PHOTOS;
            const maxAdsBatch = isGpt26ImageModel(adsEngine) ? 1 : MAX_FREE_MARKETING_PHOTOS;
            if (campaignSlideCount > maxCampaignSlides) setCampaignSlideCount(maxCampaignSlides);
            if (adsBatchSize > maxAdsBatch) setAdsBatchSize(maxAdsBatch);
        }
    }, [isPaidPlan, userProfile, isAdmin, desktopEngine, mobileEngine, imageEngine, adsEngine, campaignSlideCount, adsBatchSize]);
    const [referenceRole, setReferenceRole] = useState('auto'); // 'auto' | 'product' | 'meme_reference'
    const [useBrandVault, setUseBrandVault] = useState(false);
    const handleCampaignTypeChange = useCallback((nextTypeId) => {
        setMarketingCampaignType(nextTypeId);
        setCampaignPlan(null);
        setPromptText(null);
    }, []);
    const isSkillBackedCampaign = SKILL_CAMPAIGN_TYPES.includes(marketingCampaignType);
    const savedBrandIdentity = useMemo(() => getBrandIdentity(userProfile), [userProfile]);
    const [showGeneratorPanel, setShowGeneratorPanel] = useState(true);
    const [showTemplatePanel, setShowTemplatePanel] = useState(false);
    const [customTemplates, setCustomTemplates] = useState({ food: [], restaurant: [], realestate: [], medical: [], other: [] });
    const [showAddModal, setShowAddModal] = useState(false);
    const [templatesLoading, setTemplatesLoading] = useState(true);
    const [recipeData, setRecipeData] = useState({
        dish_name: '',
        dish_presentation: '',
        ingredients: [],
        steps: [],
        meta: { calories: '', time: '', servings: 4 }
    });
    const [selectedQuality, setQuality] = useState('low');
    const quality = selectedQuality === '3k' && imageEngine !== NANO_3.id ? 'high' : selectedQuality;
    const [imageSize, setImageSize] = useState('1024x1536');
    const starterPrompt = MARKETING_CAMPAIGN_TYPES.find(t => t.id === marketingCampaignType)?.starterPrompt || '';
    const campaignBrief = brief ?? (mobileCampaign && isSkillBackedCampaign ? '' : starterPrompt);
    // Upload completion changes a photo's URL, but not the photo being scanned.
    const photoIds = referenceImages.map(photo => photo.id).join(',');
    const scanSource = useMemo(() => ({}), [
        photoIds, logoImage, colorPaletteImage, referenceRole, useBrandVault, imageSize,
        marketingCampaignType, campaignSlideCount, selectedTemplate, campaignBrief,
    ]);
    const campaignPlan = savedPlan?.scanSource && savedPlan.scanSource !== scanSource ? null : savedPlan;
    const showingScanPrompt = Boolean(mobileCampaign && campaignPlan?.scanSource);
    const promptText = showingScanPrompt ? campaignPlan.slides[0].image_prompt : campaignBrief;
    const [specialIngredients, setSpecialIngredients] = useState([]);
    const [ingredientInput, setIngredientInput] = useState('');
    const [realEstateData, setRealEstateData] = useState({
        property_name: '',
        property_type: 'apartment',
        location: '',
        price: '',
        bedrooms: '',
        bathrooms: '',
        area: '',
        features: '',
        tagline: '',
        agent_name: '',
    });
    const [medicalData, setMedicalData] = useState({
        clinic_name: '',
        doctor_name: '',
        specialization: '',
        phone: '',
        address: '',
        services: '',
        tagline: '',
        timings: '',
    });
    // Reset omniTask to auto if firstFrame is cleared
    useEffect(() => {
        if (omniTask === 'image_to_video' && !firstFrame) {
            setOmniTask('auto');
        }
    }, [firstFrame, omniTask]);

    // Meta details are now stored inline within the referenceImages array elements
    const [generationHistory, setGenerationHistory] = useState(() => {
        // Start empty for unidentified users — prevents loading admin's cached images.
        if (!currentUserId) return [];
        try {
            const saved = localStorage.getItem(`marketing_generation_history_${currentUserId}`);
            const parsed = saved ? JSON.parse(saved) : [];
            return (Array.isArray(parsed) ? parsed : []).filter(item => inferStudioFolder(item) === 'marketing');
        } catch { return []; }
    });

        // Sync restored guest draft if user just signed in from Marketing Studio
    useEffect(() => {
        if (!isSignedIn) return;
        const draft = consumeMarketingGuestDraft();
        if (!draft) return;
        if (draft.workspaceMode) setWorkspaceMode(draft.workspaceMode);
        if (draft.generateMode === 'image') setGenerateMode('image');
        if (draft.activeCategory) setActiveCategory(draft.activeCategory);
        if (draft.selectedTemplate) setSelectedTemplate(draft.selectedTemplate);
        if (typeof draft.promptText === 'string') setPromptText(draft.promptText);
        if (draft.imageEngine) setImageEngine(draft.imageEngine);
        if (draft.quality) setQuality(draft.quality);
        if (draft.imageSize) setImageSize(draft.imageSize);
        if (typeof draft.adsPrompt === 'string') setAdsPrompt(draft.adsPrompt);
        if (draft.adsEngine) setAdsEngine(draft.adsEngine);
        if (draft.adsAspectRatio) setAdsAspectRatio(draft.adsAspectRatio);
    }, [isSignedIn]);

    // Hydrate and sync marketing assets from unified gallery so server-persisted marketing assets show
    useEffect(() => {
        if (!currentUserId) return;
        const unified = useAppStore.getState().unifiedGallery || [];
        const mktItems = unified.filter(item => inferStudioFolder(item) === 'marketing');
        if (mktItems.length > 0) {
            setGenerationHistory(prev => {
                const existingUrls = new Set(prev.map(i => i.url));
                const missing = mktItems.filter(m => !existingUrls.has(m.url));
                if (missing.length === 0) return prev;
                const combined = [...prev, ...missing].sort((a, b) => (b.ts || b.timestamp || 0) - (a.ts || a.timestamp || 0));
                return combined.slice(0, 50);
            });
        }
    }, [currentUserId]);
    const [gallerySearch, setGallerySearch] = useState('');
    const [activeTag, setActiveTag] = useState(null);
    const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);

    const { spend, refund, canAfford, refresh: refreshShorts } = useShorts();

    // Only user-supplied keys may be used by a browser SDK.
    const getApiKey = () => localStorage.getItem('GOOGLE_API_KEY') || window.aistudio?.apiKey || '';
    const getAI = () => {
        const key = getApiKey();
        if (!key) throw new Error("No API Key detected. Please provide a Gemini API Key.");
        return new GoogleGenAI({ apiKey: key });
    };

    const cleanErrorMessage = (msg) => {
        if (!msg || typeof msg !== 'string') return '';
        let cleaned = msg;
        if (cleaned.toLowerCase().includes('real person') || cleaned.toLowerCase().includes('realperson')) {
            return "Real-Person Policy Flagged: Volcano/BytePlus Ark safety filters restrict generating video from reference images that resemble real people. Recommendations: 1) Switch to Veo 3.1 or 2) Use a more stylized or cartoonish/drawn reference image.";
        }
        if (cleaned.includes('SAFETY_REFUSAL') || cleaned.toLowerCase().includes('safety filter')) {
            return "Safety Filter Blocked: The prompt or input image triggered the model's safety filters. Please refine your prompt text or try a different reference image.";
        }
        return cleaned;
    };
    const pollSeedanceTask = async (taskId, activePrompt, activeRatio, engine, folder = 'marketing') => {
        const engineLabel = engine.includes('fast') ? 'Seedance Fast' : 'Seedance 2.0';

        for (let i = 0; i < 250; i++) {
            await new Promise(r => setTimeout(r, 6000));
            const elapsed = (i + 1) * 6;
            setPollMsg(`Rendering video... (${elapsed}s)`);

            try {
                const res = await fetch(getApiUrl(`/api/seedance/status/${taskId}?userId=${currentUserId}&aspectRatio=${activeRatio}&engine=${engine}&folder=${folder}`));
                const json = await res.json();
                const st = json.status;

                if (st === 'completed') {
                    const url = json.url;
                    if (url) {
                        const newAsset = { url, ts: Date.now(), size: imageSize, aspect: activeRatio, type: 'video', folder: 'marketing', prompt: activePrompt };
                        useAppStore.getState().addUnifiedAsset(newAsset);
                        setGenerationHistory(prev => {
                            const next = [newAsset, ...prev.filter(x => x.url !== url)].slice(0, 50);
                            try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
                            return next;
                        });
                        refreshShorts();
                        return;
                    }
                }

                if (st === 'failed' || st === 'error') {
                    const cleanErr = cleanErrorMessage(json.error || json.message || `${engineLabel} generation failed.`);
                    throw new Error(cleanErr);
                }
            } catch (pollErr) {
                console.warn('[Seedance Poll Error]:', pollErr.message);
                if (pollErr.message.includes('Volcano') || pollErr.message.includes('safety') || pollErr.message.includes('failed')) {
                    throw pollErr;
                }
                continue;
            }
        }
        throw new Error(`${engineLabel} compilation timed out.`);
    };

    const getRequiredCredits = (engineId, customDuration) => {
        const duration = customDuration ?? videoDuration;
        if (generateMode === 'image') {
            const engLower = String(engineId || '').toLowerCase();
            const q = String(quality || 'low').toLowerCase();
            let baseCost = 1;
            if (engLower.includes('sunburst')) {
                if (q === 'low') baseCost = 2;
                else if (q === 'xhigh' || q === 'extra' || q === 'max') baseCost = 3.5;
                else if (q === 'high') baseCost = 3;
                else baseCost = 2.5; // medium / auto
            } else if (engLower.includes('flare')) {
                if (q === 'low') baseCost = 1;
                else if (q === 'xhigh' || q === 'extra' || q === 'max') baseCost = 2.5;
                else if (q === 'high') baseCost = 2;
                else baseCost = 1.5; // medium / auto
            } else if (engLower === NANO_3.id) {
                baseCost = NANO3_SHORTS[nano3Resolution({ quality: q })];
            } else if (engLower === 'nano-banana-2' || engLower === 'nano-banana-2.1' || engLower === 'nb2') {
                if (q === 'high' || q === 'xhigh' || q === 'max') baseCost = 2.5;
                else if (q === 'medium') baseCost = 1.5;
                else baseCost = 1;
            } else {
                baseCost = IMAGE_ENGINES.find(e => e.id === engineId)?.cost || 1;
            }
            const isSunburstOrFlare = engLower.includes('sunburst') || engLower.includes('flare');
            const submittedReferenceCount = new Set([
                ...referenceImages.map(img => img.base64 || img.url),
                ...(selectedTemplate?.imageUrl ? [selectedTemplate.imageUrl] : []),
                ...(logoImage ? [logoImage] : []),
                ...(colorPaletteImage ? [colorPaletteImage] : []),
            ].filter(Boolean)).size;
            const extraReferences = isSunburstOrFlare ? Math.max(0, Math.min(9, submittedReferenceCount) - 1) : 0;
            return Number((baseCost + extraReferences * 0.5).toFixed(2));
        }
        if (engineId === 'omni-flash') {
            return getOmniFlashRatePerSec('1080p') * duration;
        }
        if (engineId.startsWith('veo-3.1') || engineId === 'veo3') {
            let costPerSec = 5;
            const modelId = engineId === 'veo3' ? 'veo-3.1-generate-preview' : engineId;
            if (modelId === 'veo-3.1-generate-preview') {
                costPerSec = generateAudio ? 27 : 15; // halved from 54 : 30
            } else if (modelId === 'veo-3.1-fast-generate-preview') {
                costPerSec = generateAudio ? 8 : 6; // halved from 15 : 12
            } else if (modelId === 'veo-3.1-lite-generate-preview') {
                costPerSec = generateAudio ? 5 : 3; // halved from 10 : 6
            }
            return costPerSec * duration;
        }
        if (engineId === 'seedance-fast') {
            return 6 * duration; // halved from 12
        }
        if (engineId === 'seedace' || engineId === 'seedance2') {
            return 8 * duration; // halved from 16
        }
        return (ENGINES.find(e => e.id === engineId)?.cost || 4) * duration;
    };

    useEffect(() => {
        const isOmni = videoEngine === 'omni' || videoEngine === 'omni-flash' || videoEngine === 'omni-flash-1.1' || videoEngine === 'gemini-omni-1.1-flash' || videoEngine === 'gemini-omni-1.1-flash-preview';
        const isSeed = videoEngine === 'seedance-fast' || videoEngine === 'seedace';
        const isVeo3 = videoEngine.startsWith('veo-3.1');
        
        if (isOmni) {
            if (![4, 6, 10].includes(videoDuration)) {
                if (videoDuration < 5) setVideoDuration(4);
                else if (videoDuration < 8) setVideoDuration(6);
                else setVideoDuration(10);
            }
        } else if (isVeo3) {
            if (![4, 6, 8].includes(videoDuration)) {
                if (videoDuration < 5) setVideoDuration(4);
                else if (videoDuration < 8) setVideoDuration(6);
                else setVideoDuration(8);
            }
        } else if (isSeed) {
            if (![5, 10, 15].includes(videoDuration)) {
                if (videoDuration <= 7) setVideoDuration(5);
                else if (videoDuration <= 12) setVideoDuration(10);
                else setVideoDuration(15);
            }
        } else {
            if (![5, 8, 10].includes(videoDuration)) {
                if (videoDuration <= 6) setVideoDuration(5);
                else if (videoDuration <= 9) setVideoDuration(8);
                else setVideoDuration(10);
            }
        }
    }, [videoEngine, videoDuration]);

    const getAvailableSizes = () => SIZE_OPTIONS;

    const activeDurationOptions = (() => {
        const isOmni = videoEngine === 'omni' || videoEngine === 'omni-flash' || videoEngine === 'omni-flash-1.1' || videoEngine === 'gemini-omni-1.1-flash' || videoEngine === 'gemini-omni-1.1-flash-preview';
        const isSeed = videoEngine === 'seedance-fast' || videoEngine === 'seedace' || videoEngine === 'seedance-2.5';
        const isVeo3 = videoEngine.startsWith('veo-3.1');
        if (isOmni) return OMNI_DURATION_OPTIONS;
        if (isVeo3) return VEO_DURATION_OPTIONS;
        if (isSeed) return [
            { value: 5, label: '5 Seconds', desc: 'Quick cut — fast social hook' },
            { value: 10, label: '10 Seconds', desc: 'Standard narrative flow' },
            { value: 15, label: '15 Seconds', desc: 'Maximum full commercial' },
        ];
        return DURATION_OPTIONS;
    })();
    // Load persisted custom templates — DB first, localStorage fallback
    useEffect(() => {
        // Load from localStorage immediately so UI isn't blank
        // but strip any stale localhost proxy URLs
        try {
            const cached = localStorage.getItem(LS_KEY);
            if (cached) {
                const parsed = JSON.parse(cached);
                Object.values(parsed).forEach(arr => arr.forEach(t => {
                    const m = (t.imageUrl || '').match(/proxy-image\?url=(.+)$/);
                    if (m) t.imageUrl = decodeURIComponent(m[1]);
                }));
                setCustomTemplates(parsed);
            }
        } catch (_) {
            /* ignore */
        }

        fetch(getApiUrl('/api/marketing/templates'))
            .then(r => r.ok ? r.json() : Promise.reject(r.status))
            .then(rows => {
                if (!Array.isArray(rows)) return;
                const grouped = { food: [], restaurant: [], realestate: [], medical: [], other: [] };
                rows.forEach(row => {
                    const cat = row.category || 'other';
                    if (!grouped[cat]) grouped[cat] = [];
                    // Strip old localhost proxy wrapper if present → use direct R2 URL
                    let imageUrl = row.image_url || '';
                    const proxyMatch = imageUrl.match(/proxy-image\?url=(.+)$/);
                    if (proxyMatch) imageUrl = decodeURIComponent(proxyMatch[1]);
                    grouped[cat].push({
                        id: row.id,
                        name: row.name,
                        imageUrl,
                        prompt: row.prompt,
                        aspect: row.aspect,
                        kind: row.kind || (Array.isArray(row.slides) && row.slides.length > 0 ? 'carousel' : 'image'),
                        slides: Array.isArray(row.slides) ? row.slides : [],
                        tags: Array.isArray(row.tags) ? row.tags : [],
                        subcategory: row.subcategory || null,
                        maxItems: row.maxItems || row.supports?.max_items || null,
                        hint: row.hint || null,
                        supports: row.supports || null,
                        isCustom: true,
                    });
                });
                setCustomTemplates(grouped);
                try { localStorage.setItem(LS_KEY, JSON.stringify(grouped)); } catch (_) { /* ignore */ }
            })
            .catch(err => console.warn('[Templates] DB unavailable, using localStorage cache:', err))
            .finally(() => setTemplatesLoading(false));
    }, []);

    const handleAddTemplate = async (tpl) => {
        const targetCategory = tpl.category || activeCategory;
        const normalizedTpl = {
            ...tpl,
            category: targetCategory,
            kind: tpl.kind || (Array.isArray(tpl.slides) && tpl.slides.length > 0 ? 'carousel' : 'image'),
            slides: Array.isArray(tpl.slides) ? tpl.slides : [],
        };
        const updated = (prev) => ({
            ...prev,
            [targetCategory]: [...(prev[targetCategory] || []), normalizedTpl]
        });
        setCustomTemplates(prev => {
            const next = updated(prev);
            try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch (_) { /* ignore */ }
            return next;
        });
        fetch(getApiUrl('/api/marketing/templates'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: normalizedTpl.id,
                name: normalizedTpl.name,
                image_url: normalizedTpl.imageUrl,
                prompt: normalizedTpl.prompt,
                aspect: normalizedTpl.aspect,
                kind: normalizedTpl.kind,
                slides: normalizedTpl.slides,
                tags: normalizedTpl.tags || [],
                category: targetCategory,
                user_id: currentUserId,
            })
        }).catch(() => {}); // localStorage is source of truth; DB sync is best-effort
    };

    const handleDeleteCustom = async (tplId) => {
        setCustomTemplates(prev => {
            const next = { ...prev, [activeCategory]: prev[activeCategory].filter(t => t.id !== tplId) };
            try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch (_) { /* ignore */ }
            return next;
        });
        fetch(getApiUrl(`/api/marketing/templates/${tplId}`), { method: 'DELETE' }).catch(() => {}); // best-effort
    };

    const isCarouselItem = (t) => t?.kind === 'carousel' || (Array.isArray(t?.slides) && t.slides.length > 1);
    const activeCatNorm = activeCategory === 'restaurant' ? 'food' : activeCategory;
    const allCustomCarousels = Object.values(customTemplates).flat().filter(isCarouselItem);
    const dedupedAllCarousels = (() => {
        const seen = new Set();
        const combined = [
            ...allCustomCarousels.filter(t => t.category === activeCatNorm),
            ...LOCAL_CAROUSEL_TEMPLATES.filter(t => t.category === activeCatNorm),
            ...allCustomCarousels.filter(t => t.category !== activeCatNorm),
            ...LOCAL_CAROUSEL_TEMPLATES.filter(t => t.category !== activeCatNorm),
        ];
        return combined.filter(t => {
            const key = t?.id || t?.name;
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    })();

    const allTemplates = [
        ...(TEMPLATES[activeCategory] || []),
        ...LOCAL_CAROUSEL_TEMPLATES.filter(t => t.category === activeCatNorm),
        ...(customTemplates[activeCategory] || [])
    ];

    const tabTemplates = templateTab === 'carousel'
        ? dedupedAllCarousels
        : allTemplates.filter(t => !isCarouselItem(t));
    const allTags = [...new Set(tabTemplates.flatMap(t => t.tags || []))];
    const filteredTemplates = tabTemplates.filter(t => {
        const matchSearch = !gallerySearch || t.name.toLowerCase().includes(gallerySearch.toLowerCase());
        const matchTag = !activeTag || (t.tags || []).includes(activeTag);
        return matchSearch && matchTag;
    });

    // ── Zoom/Lightbox helpers ──────────────────────────────────────────────
    const openZoom = (url, idx = null) => {
        setZoomedImage(url);
        setZoomedIndex(idx);
    };
    const closeZoom = () => {
        setZoomedImage(null);
        setZoomedIndex(null);
    };

    const getGeminiAspectRatio = (size) => {
        if (imageEngine === NANO_3.id && size === '1080x1350') return '4:5';
        if (!size) return '1:1';
        const str = String(size).toLowerCase().trim();
        if (str === '3:4' || str === '3/4' || str.includes('1024x1365') || str.includes('768x1024')) return '3:4';
        if (str === '4:3' || str === '4/3' || str.includes('1365x1024') || str.includes('1024x768')) return '4:3';
        if (str === '4:5' || str === '4/5' || str.includes('1080x1350')) return '3:4'; // Closest native Google GenAI portrait aspect
        if (str === '16:9' || str === '16/9' || str.includes('1536x1024') || str.includes('2048x1152') || str.includes('3840x2160') || str.includes('1792x1024') || str.includes('21:9')) return '16:9';
        if (str === '9:16' || str === '9/16' || str.includes('1024x1536') || str.includes('2160x3840') || str.includes('1024x1792')) return '9:16';
        return '1:1';
    };

    const handleUpscale = async (item, targetRes, e) => {
        if (e) e.stopPropagation();

        if (!isSignedIn) {
            closeZoom();
            redirectToAuthForGeneration({ returnTab: 'marketing' });
            return;
        }
        
        const showToast = useAppStore.getState().showToast;
        
        const isVideo = item.type === 'video' || item.url?.includes('.mp4');
        if (isVideo) {
            if (showToast) showToast("Only images can be upscaled.", "error");
            return;
        }

        setUpscalingItems(prev => ({ ...prev, [item.url]: targetRes }));
        closeZoom();
        setIsGenerating(true);
        
        const costKey = 'image_upscale_4k';
        const requiredCredits = targetRes === '4K' ? 5 : 2;

        try {
            // Check if user can afford
            if (!canAfford(costKey, requiredCredits)) {
                throw new Error(`Insufficient Shorts! You need ${requiredCredits}⚡ to upscale.`);
            }

            // Deduct credits
            const spendResult = await spend(costKey, requiredCredits);
            if (!spendResult.success) {
                throw new Error(spendResult.reason || 'Failed to authorize credit deduction.');
            }

            if (showToast) showToast(`Initiating ${targetRes} refinement using Nano Banana...`, "info");

            const prompt = `REFINE TO ${targetRes}: Upscale this image to high resolution. 
STRICT RULE: Maintain 100% pixel-perfect fidelity to the original subject, lighting, and composition. 
DO NOT add new objects or change the scene. Enhance only.
Any written text, characters, letters, numbers, and labels inside the image must be corrected, rendered with clear typography, and made perfectly sharp, legible, and clearly visible.`;

            // Derive aspect ratio from item size
            const aspect = getGeminiAspectRatio(item.size);

            const payload = {
                model: 'gemini-nano-banana-3', // Nano Banana 3 native 2K/4K upscaling
                prompt,
                aspect_ratio: aspect,
                quality: targetRes,
                imageSize: targetRes,
                resolution: targetRes,
                referenceImages: [item.url], // Pass URL directly — let backend download
                userId: currentUserId,
                folder: 'marketing',
                creditReason: 'image_upscale_4k'
            };

            const resp = await fetch(getApiUrl('/api/generate-image'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await resp.json();
            if (!resp.ok) throw new Error(data.error || data.message || 'Upscale request failed.');

            if (data.url) {
                const finalAspect = aspect || getGeminiAspectRatio(item.size);
                const newItem = {
                    url: data.url,
                    ts: Date.now(),
                    size: targetRes === '4K' ? '3840x2160' : '2048x1152',
                    aspect: finalAspect,
                    type: 'image',
                    folder: 'marketing',
                    prompt: prompt,
                    engine: `Gemini (${targetRes})`
                };
                useAppStore.getState().addUnifiedAsset(newItem);

                // Add the new upscaled image to the top of the history
                setGenerationHistory(prev => {
                    const next = [newItem, ...prev.filter(x => x.url !== data.url)].slice(0, 50);
                    try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
                    return next;
                });
                
                setGeneratedImage(data.url);
                
                if (showToast) showToast(`Image successfully upscaled to ${targetRes}!`, "success");
            } else {
                throw new Error("Upscale API returned no URL.");
            }
        } catch (err) {
            console.error("[Upscale Error]:", err);
            // Refund credits on failure
            await refund(costKey, requiredCredits);
            if (showToast) showToast(`Upscale failed: ${err.message}`, "error");
        } finally {
            setIsGenerating(false);
            setUpscalingItems(prev => {
                const next = { ...prev };
                delete next[item.url];
                return next;
            });
            refreshShorts();
        }
    };

    // ── Download / Mobile Gallery Save helper ───────────────────────────────
    const downloadAsset = async (url, type = 'image') => {
        if (!url) return;
        const showToast = useAppStore.getState().showToast;
        const isVideo = type === 'video' || String(url).includes('.mp4');
        const ext = isVideo ? 'mp4' : 'png';
        const filename = `marketing-asset-${Date.now()}.${ext}`;

        try {
            if (showToast) showToast(isVideo ? 'Preparing video to save...' : 'Preparing image to save...', 'info');
            const result = await saveMediaToGallery({
                url: resolveUrl(url),
                filename,
                kind: isVideo ? 'video' : 'image',
                title: isVideo ? 'ZeroLens Marketing Video' : 'ZeroLens Marketing Image',
            });
            if (result.status === 'cancelled') return;
            if (result.status === 'shared' || result.status === 'downloaded') {
                if (showToast) showToast(result.message || 'Saved to your device!', 'success');
                return;
            }
            if (result.status === 'needs_tap') {
                if (showToast) showToast(result.message || 'Ready! Tap Save again to open Gallery sheet.', 'info');
                return;
            }
        } catch (galleryErr) {
            console.warn('[downloadAsset] Gallery save fallback:', galleryErr?.message);
        }

        // Fallback: proxy blob download
        try {
            const proxyUrl = getApiUrl(`/api/proxy-image?url=${encodeURIComponent(url)}`);
            const resp = await fetch(proxyUrl);
            if (!resp.ok) throw new Error(`Proxy fetch failed: ${resp.status}`);
            const blob = await resp.blob();
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
            if (showToast) showToast('Saved to your device!', 'success');
            return;
        } catch (proxyErr) {
            console.warn('[downloadAsset] Proxy failed, opening new tab:', proxyErr.message);
        }

        window.open(url, '_blank', 'noopener,noreferrer');
    };

    // Derive CSS aspect-ratio string from an item object, ratio string (e.g. '3:4'), or WxH size string (e.g. '1024x1365')
    const getAspectRatio = (input) => {
        if (!input) return '1/1';
        let val = input;
        if (typeof input === 'object') {
            val = input.aspect || input.aspect_ratio || input.ratio || input.size || '1/1';
        }
        if (typeof val !== 'string') return '1/1';
        const trimmed = val.trim();
        if (!trimmed || trimmed === 'auto') return '1/1';

        // Check for colon notation e.g. '3:4', '16:9', '9:16', '1:1', '21:9', '4:5'
        if (trimmed.includes(':')) {
            const parts = trimmed.split(':').map(Number);
            if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
                return `${parts[0]}/${parts[1]}`;
            }
        }

        // Check for slash notation e.g. '3/4', '16/9', '9/16', '1/1', '21/9', '4/5'
        if (trimmed.includes('/')) {
            const parts = trimmed.split('/').map(Number);
            if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
                return `${parts[0]}/${parts[1]}`;
            }
        }

        // Check for WxH notation e.g. '1024x1365', '1792x1024', '1080x1350'
        if (trimmed.toLowerCase().includes('x')) {
            const parts = trimmed.toLowerCase().split('x').map(Number);
            if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
                return `${parts[0]}/${parts[1]}`;
            }
        }

        return '1/1';
    };

    const addIngredient = () => {
        const val = ingredientInput.trim();
        if (val && !specialIngredients.includes(val)) {
            setSpecialIngredients(prev => [...prev, val]);
        }
        setIngredientInput('');
    };
    const removeIngredient = (idx) => setSpecialIngredients(prev => prev.filter((_, i) => i !== idx));
    // Helper to convert image prompt to video cinematic prompt
    const toVideoPrompt = (imgPrompt, templateName) => {
        if (!imgPrompt) return `Cinematic product video for ${templateName || 'marketing'}. Dynamic camera movement, professional lighting, slow motion reveal, photorealistic, 4K quality.`;
        // Extract key elements from image prompt
        const base = imgPrompt.replace(/photorealistic|high resolution|no watermarks?|no logos?/gi, '').trim();
        return `Cinematic video: ${base}. Dynamic camera movement, smooth pan and dolly shots, professional lighting, shallow depth of field, motion blur, slow motion reveal, photorealistic, 4K quality, no watermarks.`;
    };

    const handleTemplateSelect = (template) => {
        setSelectedTemplate(template);
        setCampaignPlan(null);
        if (template?.kind === 'carousel' || (Array.isArray(template?.slides) && template.slides.length > 0)) {
            const sizes = getAvailableSizes();
            const threeFour = sizes.find((s) => s.ratio === '3:4' || s.value === '3:4');
            if (threeFour) setImageSize(threeFour.value);
            if (template.slides?.length) {
                setCampaignSlideCount(Math.min(7, Math.max(1, template.slides.length)));
            }
        }
        // Keep image template master prompt hidden behind the payload so the prompt box stays clean for optional user input
        if (generateMode === 'video') {
            setPromptText(toVideoPrompt(template.prompt, template.name));
        } else {
            setPromptText('');
        }
        setGeneratedImage(null);
        // On mobile, automatically close the template panel and reveal generator
        if (window.innerWidth < 768) {
            setShowTemplatePanel(false);
            setShowGeneratorPanel(true);
        }
    };

    // Update prompt when switching between Image/Video modes
    useEffect(() => {
        if (!selectedTemplate) return;
        if (generateMode === 'video') {
            setPromptText(toVideoPrompt(selectedTemplate.prompt, selectedTemplate.name));
        }
    }, [generateMode, selectedTemplate]);


    const saveGeneratedAsTemplate = async () => {
        if (!generatedImage) return;
        const name = window.prompt('Name this template:', `${selectedTemplate?.name || 'Generated'} Variant`);
        if (!name) return;
        const tpl = {
            id: `custom_${Date.now()}`,
            name: name.trim(),
            imageUrl: generatedImage,
            prompt: promptText || selectedTemplate?.prompt || '',
            aspect: selectedTemplate?.aspect || '16/9',
            tags: ['ai-generated'],
            isCustom: true,
        };
        handleAddTemplate(tpl);
    };

    const handleGeneratePrompt = async () => {
        setIsGeneratingPrompt(true);
        try {
            const resp = await fetch(getApiUrl('/api/marketing/generate-prompt'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    category: activeCategory,
                    recipeData,
                    medicalData,
                    specialIngredients,
                    brandColors,
                    selectedStyle,
                    referenceImage: referenceImages[0]?.url || null
                })
            });
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.error || 'Prompt generation failed');
            // Merge AI-generated prompt into the existing finalPrompt structure
            const aiPrompt = data.prompt;
            const merged = {
                goal: aiPrompt.goal || `Create a professional marketing asset`,
                mode: aiPrompt.mode || (selectedStyle === 'infographic' ? 'detailed_infographic' : 'premium_product_ad'),
                scene: aiPrompt.scene || `Minimalist modern ${selectedStyle} aesthetic, soft diffused lighting.`,
                subject: aiPrompt.subject || (recipeData.dish_name || medicalData.clinic_name || promptText),
                details: {
                    composition: aiPrompt.details?.composition || 'Centered subject with balanced negative space',
                    visual_quality: aiPrompt.details?.visual_quality || '8K resolution, ultra-sharp, photorealistic, cinematic lighting',
                    ...(activeCategory === 'medical' ? {
                        medical_context: {
                            clinic_name: medicalData.clinic_name,
                            doctor: medicalData.doctor_name,
                            specialization: medicalData.specialization,
                            phone: medicalData.phone,
                            address: medicalData.address,
                            services: medicalData.services,
                            tagline: medicalData.tagline,
                            timings: medicalData.timings,
                        }
                    } : {
                        recipe_context: recipeData.dish_name ? {
                            dish: recipeData.dish_name,
                            presentation: recipeData.dish_presentation || 'Modern editorial plating',
                            nutrition: recipeData.meta,
                            ingredients: recipeData.ingredients,
                            steps: recipeData.steps
                        } : null
                    })
                },
                special_ingredients: (activeCategory !== 'medical' && specialIngredients.length > 0) ? specialIngredients : undefined,
                constraints: aiPrompt.constraints || [
                    'No watermarks',
                    'No generic placeholder text',
                    ...(brandLogoPreview ? ['Include the uploaded brand logo prominently'] : []),
                    `Preserve brand colors: ${brandColors.join(', ')}`,
                    'High contrast for readability'
                ]
            };
            setPromptText(JSON.stringify(merged, null, 2));
        } catch (err) {
            console.error('Prompt gen failed:', err);
            alert('Prompt generation failed: ' + err.message);
        } finally {
            setIsGeneratingPrompt(false);
        }
    };

    // Normalize any image format (AVIF, BMP, TIFF, HEIC, etc.) to PNG via Canvas.
    // OpenAI images API only accepts: png, jpeg, gif, webp.
    const normalizeImageForOpenAI = (dataUrl) => new Promise((resolve) => {
        const SUPPORTED = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
        const mime = dataUrl.match(/data:([^;]+)/)?.[1];
        if (mime && SUPPORTED.includes(mime.toLowerCase())) {
            resolve(dataUrl);
            return;
        }
        
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.drawImage(img, 0, 0);
                try {
                    const pngDataUrl = canvas.toDataURL('image/png');
                    resolve(pngDataUrl);
                } catch (err) {
                    console.error('Canvas conversion error:', err);
                    resolve(dataUrl);
                }
            } else {
                resolve(dataUrl);
            }
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
    });

    const handleFileUpload = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const remaining = 9 - referenceImages.length;
        if (remaining <= 0) {
            alert("You can upload a maximum of 9 reference images.");
            return;
        }
        const filesToUpload = files.slice(0, remaining);

        filesToUpload.forEach((file, index) => {
            const reader = new FileReader();
            reader.onload = async (event) => {
                const rawBase64 = event.target.result;
                const base64 = await normalizeImageForOpenAI(rawBase64);

                const tempId = Math.random().toString();
                const newImg = { id: tempId, url: base64, base64 };
                setReferenceImages(prev => [...prev, newImg]);

                // Run analysis only for the first image — preserve any selected template's pre-loaded prompt
                const isFirstImage = index === 0 && referenceImages.length === 0;

                if (!mobileCampaign && selectedTemplate && isFirstImage && !promptText.trim() && !selectedTemplate.prompt && activeCategory !== 'realestate' && activeCategory !== 'medical') {
                    setPromptText(`Ultra-clean modern recipe infographic. Showcase the attached food image in a visually appealing finished form—sliced, plated, or portioned—floating slightly in perspective or angled view. Arrange ingredients, steps, and tips around the dish in a dynamic editorial layout, not restricted to top-down. Ingredients Section: Include icons or mini illustrations for each ingredient with quantities. Arrange them in clusters, lists, or circular flows connected visually to the dish. Steps Section: Show preparation steps with numbered panels, arrows, or lines, forming a logical flow around the main dish. Include small cooking icons (knife, pan, oven, timer) where helpful. Additional Info: Total calories, prep/cook time, servings, spice level—displayed as clean bubbles or badges near the dish. Visual Style: Editorial infographic meets lifestyle food photography. Vibrant, natural food colors, subtle drop shadows, clean vector icons, modern typography, soft gradients for step panels. Composition: Finished meal as hero visual in perspective or angled view. Ingredients and steps flow dynamically around the dish. Clear visual hierarchy: dish > steps > ingredients > optional stats. Enough negative space to keep design airy and readable. Soft natural studio lighting, minimal textured or gradient background. Output: 1080x1080, ultra-crisp, social-feed optimized, no watermarks.`);
                }

                setIsAnalyzing(true);
                try {
                    const uploadResp = await fetch(getApiUrl('/api/marketing/upload-reference'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ image: base64, userId: currentUserId })
                    });

                    const uploadData = await uploadResp.json();
                    if (uploadData.url) {
                        setReferenceImages(prev => prev.map(item =>
                            item.id === tempId
                                ? { ...item, url: uploadData.url, meta: { url: uploadData.url, bucket: uploadData.bucket, storage: uploadData.storage } }
                                : item
                        ));
                    }
                } catch (err) {
                    console.error("Upload failed:", err);
                } finally {
                    setIsAnalyzing(false);
                }
            };
            reader.readAsDataURL(file);
        });
    };

    const handleBrandImage = async () => {
        if (!generatedImage || !logoImage) return;
        setIsPostProcessing(true);
        try {
            const useNb3 = mobileCampaign || imageEngine === NANO_3.id;
            const payload = {
                model: useNb3 ? NANO_3.id : 'gpt-image-2.6-sunburst',
                ...(useNb3 ? { referenceImages: [generatedImage, logoImage] } : {}),
                prompt: 'Add the logo from the second image to the top-right corner of the first image. Keep it clean, proportional, and subtle. Preserve all subject content and colors exactly.',
                quality,
                size: imageSize,
                userId: currentUserId,
                image: generatedImage,
                secondImage: logoImage,
                format: imageFormat,
                output_compression: imageCompression,
                background: imageBackground,
                folder: 'marketing'
            };
            const resp = await fetch(getApiUrl('/api/generate-image'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await resp.json();
            if (data.url || data.imageUrl) setGeneratedImage(data.url || data.imageUrl);
            else throw new Error(data.error || 'Branding failed');
        } catch (err) {
            alert('Branding failed: ' + err.message);
        } finally {
            setIsPostProcessing(false);
        }
    };

    const handleEditImage = async () => {
        if (!generatedImage || !editInstruction.trim()) return;
        setIsPostProcessing(true);
        try {
            const useNb3 = mobileCampaign || imageEngine === NANO_3.id;
            const payload = {
                model: useNb3 ? NANO_3.id : 'gpt-image-2.6-sunburst',
                ...(useNb3 ? {
                    referenceImages: [generatedImage],
                    imageSize: nano3Resolution({ quality }),
                } : {}),
                prompt: editInstruction.trim(),
                quality,
                size: imageSize,
                userId: currentUserId,
                image: generatedImage,
                format: imageFormat,
                output_compression: imageCompression,
                background: imageBackground,
                folder: 'marketing'
            };
            const resp = await fetch(getApiUrl('/api/generate-image'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await resp.json();
            if (data.url || data.imageUrl) { setGeneratedImage(data.url || data.imageUrl); setEditInstruction(''); setShowEditBar(false); }
            else throw new Error(data.error || 'Edit failed');
        } catch (err) {
            alert('Edit failed: ' + err.message);
        } finally {
            setIsPostProcessing(false);
        }
    };

    const getAspectRatioFromSize = (sz) => {
        if (sz === '1024x1792') return '9:16';
        if (sz === '1792x1024') return '16:9';
        if (sz === '1080x1350') return '4:5';
        if (sz === '1024x1365') return '3:4';
        if (sz === '1024x1536') return '2:3';
        if (sz === '1536x1024') return '3:2';
        return '1:1';
    };

    const handlePlanCampaign = async ({ targetSlideCount, silent = false } = {}) => {
        if (!SKILL_CAMPAIGN_TYPES.includes(marketingCampaignType)) {
            return null;
        }
        if (!isSignedIn) {
            saveMarketingGuestDraft({
                workspaceMode,
                generateMode,
                activeCategory,
                selectedTemplate,
                promptText,
                imageEngine,
                quality,
                imageSize,
            });
            redirectToAuthForGeneration({ returnTab: 'marketing' });
            return null;
        }
        const effectiveSlideCount = Math.max(1, Math.min(10, Number(targetSlideCount || campaignSlideCount) || 1));
        setIsPlanningCampaign(true);
        try {
            const { data: { session } = {} } = await supabase.auth.getSession().catch(() => ({ data: {} }));
            const planHeaders = {
                'Content-Type': 'application/json',
                ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
            };
            const resp = await fetch(getApiUrl('/api/marketing/plan-campaign'), {
                method: 'POST',
                headers: planHeaders,
                body: JSON.stringify({
                    campaignType: marketingCampaignType,
                    prompt: campaignBrief.trim(),
                    aspectRatio: getAspectRatioFromSize(imageSize),
                    slideCount: effectiveSlideCount,
                    referenceImages: referenceImages.slice(0, 4).map(img => img.base64 || img.url),
                    logoImage: logoImage || (useBrandVault ? savedBrandIdentity?.logoUrl : null) || null,
                    colorPaletteImage: colorPaletteImage || null,
                    referenceRole,
                    brandIdentity: useBrandVault ? (savedBrandIdentity || null) : null,
                    brandColors,
                    selectedStyle,
                }),
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok || !data?.plan) {
                throw new Error(data?.error || 'Campaign planning failed.');
            }
            if (!data.plan.slides?.[0]?.image_prompt?.trim()) {
                throw new Error('No slide prompt was returned. Please scan again.');
            }
            setCampaignPlan(mobileCampaign && !silent ? { ...data.plan, scanSource } : data.plan);
            return data.plan;
        } catch (err) {
            console.error('[MarketingDirector] plan failed:', err);
            if (!silent) {
                alert('Campaign Director failed: ' + (err?.message || 'Please try again.'));
            }
            throw err;
        } finally {
            setIsPlanningCampaign(false);
        }
    };

    const handleUpdateSlidePrompt = useCallback((slideIdx, nextPrompt) => {
        setCampaignPlan(prev => {
            if (!prev || !Array.isArray(prev.slides)) return prev;
            return {
                ...prev,
                slides: prev.slides.map((s, i) => (i === slideIdx ? { ...s, image_prompt: nextPrompt } : s)),
            };
        });
    }, []);

    const handleGenerate = async () => {
        if (!isSignedIn) {
            saveMarketingGuestDraft({
                workspaceMode,
                generateMode,
                activeCategory,
                selectedTemplate,
                promptText,
                imageEngine,
                quality,
                imageSize,
            });
            redirectToAuthForGeneration({
                returnTab: workspaceMode === 'ads-studio' ? 'ads-studio' : 'marketing',
            });
            return;
        }

        if (!selectedTemplate && !promptText.trim() && referenceImages.length === 0) {
            alert('Please select a template, upload an image, or enter a prompt first.');
            return;
        }

        const matchedSlashAtStart = expandSlashPrompt(promptText?.trim() || '', {
            hasReferenceImage: referenceImages.length > 0 || Boolean(logoImage),
            scope: 'marketing',
        }).matchedCommand;
        const shouldUseSkillDirector =
            generateMode === 'image' &&
            SKILL_CAMPAIGN_TYPES.includes(marketingCampaignType) &&
            !selectedTemplate &&
            !matchedSlashAtStart &&
            activeCategory !== 'realestate' &&
            activeCategory !== 'medical';

        const costKey = generateMode === 'image' ? imageEngine : videoEngine;
        const perItemCredits = getRequiredCredits(costKey);
        const plannedSlideTotal = shouldUseSkillDirector ? Math.max(1, Math.min(10, campaignSlideCount)) : 1;

        if (!isPaidPlan && generateMode === 'image') {
            if (!canUseImageModelForPlan(imageEngine, userProfile, isAdmin)) {
                useAppStore.getState().showToast?.('You have used your 1 free GPT Image 2.6 trial. Switch to Nano Banana 3 or upgrade to any paid plan.', 'info');
                useAppStore.getState().setActiveTab('pricing');
                return;
            }
            const maxAllowedSlides = isGpt26ImageModel(imageEngine) ? 1 : MAX_FREE_MARKETING_PHOTOS;
            if (plannedSlideTotal > maxAllowedSlides) {
                useAppStore.getState().showToast?.(
                    maxAllowedSlides === 1
                        ? 'Your 1 free GPT Image 2.6 trial generates 1 photo. Switch to Nano Banana 3 for up to 2 photos free, or upgrade.'
                        : 'Free plan supports up to 2 photos at a time in Marketing. Upgrade to any paid plan for 3–7 slide carousels.',
                    'info'
                );
                useAppStore.getState().setActiveTab('pricing');
                return;
            }
        }

        const requiredCredits = perItemCredits * plannedSlideTotal;

        if (!canAfford(costKey, requiredCredits)) {
            alert(`Insufficient Shorts! You need ${requiredCredits}⚡, but you only have ${userCredits}⚡. Redirecting to Pricing...`);
            useAppStore.getState().setActiveTab('pricing');
            return;
        }

        setIsGenerating(true);
        setPollMsg('');

        // Deduct credits
        try {
            const spendResult = await spend(costKey, requiredCredits);
            if (!spendResult.success) {
                throw new Error(spendResult.reason || 'Failed to authorize credit deduction.');
            }
        } catch (err) {
            setIsGenerating(false);
            alert(err.message || 'Credit deduction failed.');
            return;
        }

        if (generateMode === 'video') {
            try {
                const isOmni = videoEngine === 'omni' || videoEngine === 'omni-flash' || videoEngine === 'omni-flash-1.1' || videoEngine === 'gemini-omni-1.1-flash' || videoEngine === 'gemini-omni-1.1-flash-preview';
                const isSeed = videoEngine === 'seedance-fast' || videoEngine === 'seedace';
                
                if (isOmni) {
                    setPollMsg('Gemini Omni rendering video...');
                    const aspectMap = {
                        '1536x1024': '16:9',
                        '1024x1536': '9:16',
                        '1024x1024': '16:9',
                        '1024x1792': '9:16',
                        '1792x1024': '16:9'
                    };
                    const targetModel = 'gemini-omni-1.2-flash';

                    // Convert staged reference images to expected structure
                    const ref_images = referenceImages.map(img => ({
                        url: img.url || img.base64
                    }));

                    const _headers = { 'Content-Type': 'application/json' };
                    const customKey = getApiKey();
                    if (customKey) _headers['x-admin-trial-key'] = customKey;

                    const resp = await fetch(getApiUrl('/api/omni-i2v'), {
                        method: 'POST',
                        headers: _headers,
                        body: JSON.stringify({
                            image: firstFrame || referenceImages[0]?.url || referenceImages[0]?.base64 || undefined,
                            firstFrameImage: firstFrame || undefined,
                            lastFrameImage: lastFrame || undefined,
                            imageEnd: lastFrame || undefined,
                            motionPrompt: promptText || 'Cinematic product video',
                            duration: videoDuration,
                            aspectRatio: aspectMap[imageSize] || '9:16',
                            resolution: '1080p',
                            model: targetModel,
                            ref_images,
                            userId: currentUserId,
                            generateAudio,
                            task: omniTask,
                            creditReason: 'marketing_video_generation'
                        })
                    });

                    const data = await resp.json();
                    if (!resp.ok || !data?.videoUrl) {
                        throw new Error(data?.error || 'Gemini Omni video generation failed.');
                    }
                    const aspect = aspectMap[imageSize] || '9:16';
                    const newAsset = { url: data.videoUrl, ts: Date.now(), size: imageSize, aspect, type: 'video', folder: 'marketing', prompt: promptText };
                    useAppStore.getState().addUnifiedAsset(newAsset);

                    setGenerationHistory(prev => {
                        const next = [newAsset, ...prev.filter(x => x.url !== data.videoUrl)].slice(0, 50);
                        try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
                        return next;
                    });
                } else if (isSeed) {
                    // Seedance video generation path
                    const modelParam = videoEngine === 'seedance-fast'
                        ? 'dreamina-seedance-2-0-fast-260128'
                        : 'dreamina-seedance-2-0-260128';

                    const seedanceContentArray = buildSeedanceContentArray(promptText || 'Cinematic product video', [], firstFrame, lastFrame);

                    const resp = await fetch(getApiUrl('/api/seedance/generate'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            engine: videoEngine,
                            model: modelParam,
                            seedanceContentArray,
                            duration: videoDuration,
                            aspectRatio: '9:16', // default aspect
                            resolution: '1080p',
                            userId: currentUserId,
                            generateAudio,
                            folder: 'marketing'
                        })
                    });

                    const json = await resp.json();
                    if (!resp.ok) throw new Error(json.error || 'Seedance task initialization failed.');

                    const taskId = json.requestId;
                    if (!taskId) throw new Error('No task ID returned from backend.');

                    // Poll Seedance
                    await pollSeedanceTask(taskId, promptText || 'Cinematic product video', '9:16', json.engine || videoEngine, 'marketing');
                } else {
                    // Veo video generation path
                    const ai = getAI();

                    // Get active image (firstFrame, reference, or uploaded)
                    const activeImage = firstFrame || referenceImages[0]?.base64 || referenceImages[0]?.url || null;
                    if (!activeImage) { 
                        throw new Error('Please upload a First Frame image for video generation.'); 
                    }

                    // Prepare image payload
                    let imagePayload = null;
                    if (activeImage) {
                        let base64 = '';
                        let mimeType = 'image/jpeg';
                        if (activeImage.startsWith('http')) {
                            const res = await fetch(activeImage);
                            const blob = await res.blob();
                            base64 = await new Promise((resolve) => {
                                const reader = new FileReader();
                                reader.onloadend = () => resolve(reader.result?.toString().split(',')[1] || '');
                                reader.readAsDataURL(blob);
                            });
                        } else if (activeImage.startsWith('data:')) {
                            base64 = activeImage.split(',')[1];
                            mimeType = activeImage.match(/data:([^;]+)/)?.[1] || 'image/jpeg';
                        }
                        imagePayload = { imageBytes: base64, mimeType };
                    }

                    // Map aspect ratio
                    const aspectMap = {
                        '1536x1024': '16:9',
                        '1024x1536': '9:16',
                        '1024x1024': '9:16', // Veo doesn't support 1:1, use 9:16
                        '1024x1792': '9:16',
                        '1792x1024': '16:9'
                    };

                    let targetModel = videoEngine;
                    if (videoEngine === 'veo3') {
                        targetModel = 'veo-3.1-generate-preview';
                    }

                    const videoRequest = {
                        model: targetModel,
                        prompt: promptText || 'Cinematic product video',
                        config: {
                            numberOfVideos: 1,
                            resolution: '1080p',
                            aspectRatio: aspectMap[imageSize] || '9:16',
                            durationSeconds: videoDuration,
                        }
                    };

                    if (imagePayload) {
                        videoRequest.image = imagePayload;
                    }

                    console.log('[Marketing] Generating video with Veo:', { model: videoRequest.model, hasImage: !!imagePayload });

                    let operation = await ai.models.generateVideos(videoRequest);

                    // Poll for completion
                    let pollCount = 0;
                    while (!operation.done) {
                        setPollMsg(`Veo is rendering... (~${pollCount * 10}s)`);
                        await new Promise(resolve => setTimeout(resolve, 10000));
                        pollCount++;
                        operation = await ai.operations.getVideosOperation({ operation });
                    }

                    const generateVideoResponse = operation.response?.generateVideoResponse;
                    const raiFiltered = generateVideoResponse?.raiMediaFilteredCount || 0;

                    if (raiFiltered > 0) {
                        const reason = generateVideoResponse?.raiMediaFilteredReasons?.[0] || 'Prompt conflicted with safety policies.';
                        throw new Error(`Video blocked by safety filter: ${reason}`);
                    }

                    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
                    if (!downloadLink) throw new Error('No video URL in response');

                    const apiKey = getApiKey();
                    // Play direct Google GenAI streaming URL instantly
                    const directUrl = `${downloadLink}${downloadLink.includes('?') ? '&' : '?'}key=${apiKey}`;

                    const aspect = aspectMap[imageSize] || '9:16';
                    const veoAsset = { url: directUrl, ts: Date.now(), size: imageSize, aspect, type: 'video', folder: 'marketing', prompt: promptText };
                    useAppStore.getState().addUnifiedAsset(veoAsset);

                    setGenerationHistory(prev => {
                        const next = [veoAsset, ...prev.filter(x => x.url !== directUrl)].slice(0, 50);
                        try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
                        return next;
                    });

                    // Download video and upload to permanent GCS storage in the background asynchronously
                    const runBackgroundArchiving = async () => {
                        try {
                            const bgResponse = await fetch(downloadLink, {
                                method: 'GET',
                                headers: { 'x-goog-api-key': apiKey },
                            });
                            if (!bgResponse.ok) throw new Error(`Background download failed: ${bgResponse.status}`);
                            const blob = await bgResponse.blob();

                            // Convert to base64
                            const reader = new FileReader();
                            const base64 = await new Promise((resolve) => {
                                reader.onloadend = () => resolve(reader.result);
                                reader.readAsDataURL(blob);
                            });

                            // Upload to universal upload-asset
                            const uploadResp = await fetch(getApiUrl('/api/upload-asset'), {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    data: base64,
                                    type: 'video',
                                    userId: currentUserId,
                                    aspect,
                                    folder: 'marketing'
                                })
                            });
                            if (!uploadResp.ok) throw new Error(`Upload failed: ${uploadResp.statusText}`);
                            const { url: publicUrl } = await uploadResp.json();
                            if (publicUrl) {
                                console.log('[Marketing] Background archiving complete:', publicUrl);
                                const archivedAsset = { url: publicUrl, ts: Date.now(), size: imageSize, aspect, type: 'video', folder: 'marketing', prompt: promptText };
                                useAppStore.getState().addUnifiedAsset(archivedAsset);
                                setGenerationHistory(prev => {
                                    const next = prev.map(item => item.url === directUrl ? { ...item, url: publicUrl } : item);
                                    try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
                                    return next;
                                });
                            }
                        } catch (bgErr) {
                            console.error('[Marketing] Background archiving failed:', bgErr);
                        }
                    };

                    runBackgroundArchiving();
                }
                
            } catch (err) {
                // Refund credits on failure
                await refund(costKey, requiredCredits);
                alert('Video generation failed: ' + (err?.message || 'Unknown error'));
            } finally {
                refreshShorts();
                setIsGenerating(false);
                setPollMsg('');
            }
            return;
        }

        // Image Mode
        try {
            const isMedical = activeCategory === 'medical';
            const isRealEstate = activeCategory === 'realestate';

            // Resolve hidden template master prompt (behind the payload) AND optional user input from the Prompt box separately
            let templateEnglish = '';
            let userInstruction = '';
            let matchedSlashCommand = null;

            const rawTemplatePrompt = selectedTemplate?.prompt?.trim() || '';
            const rawUserPrompt = promptText?.trim() || '';

            // 1. Parse hidden template prompt (JSON or plain text)
            const jsonCandidate = rawTemplatePrompt.startsWith('{')
                ? rawTemplatePrompt
                : (!rawTemplatePrompt && rawUserPrompt.startsWith('{') ? rawUserPrompt : '');

            if (jsonCandidate) {
                try {
                    const parsed = JSON.parse(jsonCandidate);
                    const ep = parsed?.image_edit_prompt || parsed;
                    
                    // Dynamically map and overwrite aspect_ratio based on active user choice
                    const sizeOpt = getAvailableSizes().find(s => s.value === imageSize);
                    const currentRatio = sizeOpt ? sizeOpt.ratio : 'Auto';
                    if (ep.output_format) {
                        ep.output_format.aspect_ratio = `Match user requested ratio: ${currentRatio}`;
                    } else {
                        ep.output_format = { aspect_ratio: `Match user requested ratio: ${currentRatio}` };
                    }

                    // Extract every meaningful field and write as plain English
                    const parts = [];
                    if (ep.goal) parts.push(ep.goal);
                    if (ep.type) parts.push(`Visual type: ${ep.type}.`);
                    if (ep.drawing_rules) {
                        const dr = ep.drawing_rules;
                        parts.push(`Drawing style: ${dr.line_style || 'thin hand-drawn lines'}, ${dr.stroke_quality || 'loose sketchy strokes'}.`);
                        if (dr.connectors?.length) parts.push(`Use ${dr.connectors.join(', ')} as connectors between annotations.`);
                        if (dr.outline_visible_objects || dr.outline_objects) parts.push(`Outline every visible food object with white ink.`);
                        if (dr.placement) parts.push(`Placement: ${dr.placement}.`);
                    }
                    if (ep.text_rules) {
                        const tr = ep.text_rules;
                        parts.push(`Add handwritten ${tr.language || 'English'} annotations in ${tr.font_style || 'casual diary'} style with a ${tr.tone || 'cozy emotional'} tone.`);
                        if (tr.text_length) parts.push(`Text length: ${tr.text_length}.`);
                        const examples = tr.examples || tr.style_examples;
                        if (examples?.length) parts.push(`Example annotation phrases: "${examples.slice(0, 3).join('", "')}".`);
                    }
                    if (ep.comment_generation?.food) parts.push(`For each food element describe: ${ep.comment_generation.food}.`);
                    if (ep.comment_guidelines) {
                        const cg = ep.comment_guidelines;
                        if (cg.food_comments?.length) parts.push(`Food annotation themes: ${cg.food_comments.join(', ')}.`);
                        if (cg.environment_comments?.length) parts.push(`Environment notes: ${cg.environment_comments.join(', ')}.`);
                        if (cg.overall_summary) parts.push(`Overall summary note: ${cg.overall_summary}.`);
                    }
                    if (ep.decorations?.elements?.length) parts.push(`Add decorative elements: ${ep.decorations.elements.join(', ')}. Density: ${ep.decorations.density || 'minimal'}.${ep.decorations.style ? ` Style: ${ep.decorations.style}.` : ''}`);
                    if (ep.visual_style) {
                        const vs = ep.visual_style;
                        parts.push(`Overall mood: ${vs.mood || 'lifestyle food journal'}.`);
                        if (vs.inspiration?.length) parts.push(`Inspired by: ${vs.inspiration.join(', ')}.`);
                        const inkColor = vs.annotation_color || vs.color_palette?.annotations;
                        if (inkColor) parts.push(`All annotation ink color: ${inkColor}.`);
                        if (vs.preserve_original_food_colors || vs.color_palette?.background_preservation) {
                            parts.push(vs.color_palette?.background_preservation || 'Preserve the original food colors exactly.');
                        }
                    }
                    if (ep.composition) {
                        const c = ep.composition;
                        parts.push(`Layout: ${c.layout || 'dynamic free-flow'}. ${c.visual_hierarchy || c.focus || ''}. ${c.negative_space || ''}.`);
                    }
                    if (ep.output) parts.push(`No watermarks. High resolution social media optimized output.`);
                    
                    // New detailed format fields
                    if (ep.instruction) parts.push(ep.instruction);
                    if (ep.style) {
                        const s = ep.style;
                        if (s.theme) parts.push(`Theme: ${s.theme}.`);
                        if (s.background) parts.push(`Background: ${s.background}.`);
                        if (s.view) parts.push(`View: ${s.view}.`);
                        if (s.design_style) parts.push(`Design style: ${s.design_style}.`);
                        if (s.lighting) parts.push(`Lighting: ${s.lighting}.`);
                        if (s.graphics) parts.push(`Graphics: ${s.graphics}.`);
                        if (s.typography) parts.push(`Typography: ${s.typography}.`);
                        if (s.negative_space) parts.push(`Negative space: ${s.negative_space}.`);
                    }
                    if (ep.ingredients_section) {
                        const ing = ep.ingredients_section;
                        if (ing.instruction) parts.push(`Ingredients section: ${ing.instruction}`);
                        if (ing.layout) parts.push(`Ingredients layout: ${ing.layout}.`);
                    }
                    if (ep.process_flow) {
                        const pf = ep.process_flow;
                        if (pf.instruction) parts.push(`Process flow steps: ${pf.instruction}`);
                        if (pf.layout) parts.push(`Process flow layout: ${pf.layout} with ${pf.connector_style || 'connectors'}.`);
                    }
                    if (ep.final_presentation) {
                        const fp = ep.final_presentation;
                        if (fp.dish) parts.push(`Hero presentation: ${fp.dish}.`);
                        if (fp.presentation_style) parts.push(`Presentation style: ${fp.presentation_style}.`);
                        if (fp.position) parts.push(`Hero position: ${fp.position}.`);
                        if (fp.shadow) parts.push(`Hero shadow: ${fp.shadow}.`);
                    }
                    if (ep.creative_enhancements) {
                        const active = Object.entries(ep.creative_enhancements)
                            .filter(([_, val]) => val === true)
                            .map(([key]) => key.replace(/_/g, ' '))
                            .join(', ');
                        if (active) parts.push(`Creative enhancements: ${active}.`);
                    }
                    if (ep.output_format) {
                        const of = ep.output_format;
                        if (of.quality) parts.push(`Quality: ${of.quality}.`);
                        if (of.resolution_style) parts.push(`Resolution style: ${of.resolution_style}.`);
                    }

                    templateEnglish = parts.filter(Boolean).join(' ');
                    if (!templateEnglish) {
                        templateEnglish = jsonCandidate;
                    }
                } catch (_) {
                    templateEnglish = jsonCandidate;
                }
            } else if (rawTemplatePrompt) {
                templateEnglish = rawTemplatePrompt;
            }

            // 2. Always capture optional user input from the Prompt box (unless it was already consumed as raw JSON without a template)
            if (rawUserPrompt && rawUserPrompt !== jsonCandidate) {
                const slashResult = expandSlashPrompt(rawUserPrompt, {
                    hasReferenceImage: referenceImages.length > 0 || Boolean(logoImage),
                    scope: 'marketing',
                });
                matchedSlashCommand = slashResult.matchedCommand;
                userInstruction = slashResult.expandedPrompt;
            }

            // Build exact ordered reference list matching backend (image -> secondImage -> remaining referenceImages)
            // When a template is selected, IMAGE 1 = Selected Template Reference (design authority),
            // IMAGE 2 = User-Uploaded Food/Subject Image, IMAGE 3 = Optional Brand Logo.
            const templateStyleImage = selectedTemplate?.imageUrl || null;
            const userRefUrls = referenceImages.map(img => img.base64 || img.url).filter(Boolean);
            const imageToSend = templateStyleImage
                ? templateStyleImage
                : (userRefUrls[0] || (logoImage ? logoImage : (colorPaletteImage || undefined)));
            const secondImageToSend = templateStyleImage
                ? (userRefUrls[0] || (logoImage ? logoImage : undefined))
                : (userRefUrls.length > 0 && logoImage ? logoImage : undefined);
            const orderedRefs = Array.from(new Set([
                imageToSend,
                secondImageToSend,
                ...(templateStyleImage ? userRefUrls : []),
                ...(!templateStyleImage ? userRefUrls : []),
                logoImage,
                colorPaletteImage,
            ].filter(Boolean)));
            const payloadReferenceImages = orderedRefs;

            const hasUploadedPalette = Boolean(colorPaletteImage);
            const templateSlotIndex = templateStyleImage ? orderedRefs.indexOf(templateStyleImage) + 1 : -1;
            const logoSlotIndex = logoImage ? orderedRefs.indexOf(logoImage) + 1 : -1;

            const logoDirective = logoImage && logoSlotIndex > 0
                ? `## BRAND LOGO (IMAGE ${logoSlotIndex})\nIMAGE ${logoSlotIndex} is the official brand logo. Place this exact logo cleanly and proportionally in an uncluttered corner or header zone without distorting, stretching, or redrawing it.${!hasUploadedPalette ? ' Harmonize accent colors gently with the logo where appropriate.' : ''}`
                : (selectedTemplate ? '' : 'Clean finish: no watermarks, no random logos, no garbled text, and no messy collage chunks.');

            const colorPaletteDirective = hasUploadedPalette
                ? 'Color Palette Reference: Extract and strictly follow the exact color palette, tones, and color harmony from the uploaded color palette reference image across the background, lighting accents, and typography—do NOT draw the swatch chart itself into the final creative.'
                : '';

            const referenceDirective = selectedTemplate
                ? ''
                : (referenceImages.length > 0
                    ? 'Subject Reference Fidelity: Use Image 1 (and any additional uploaded product/subject photo(s)) as the hero subject, preserving exact shape, labels, materials, and details faithfully while elevating commercial lighting, shadows, and backdrop cleanliness.'
                    : '');

            let textPrompt = '';
            if (isRealEstate) {
                const re = realEstateData;
                const isCustomPrompt = !!(userInstruction || templateEnglish);
                textPrompt = [
                    `Creative Brief: ${userInstruction || templateEnglish || 'Create a clean, luxury architectural real estate marketing visual.'}`,
                    re.property_name ? `Property: ${re.property_name}.` : '',
                    re.property_type ? `Type: ${re.property_type}.` : '',
                    re.location ? `Location: ${re.location}.` : '',
                    re.price ? `Price: ${re.price}.` : '',
                    re.bedrooms ? `${re.bedrooms} BHK.` : '',
                    re.area ? `Area: ${re.area}.` : '',
                    re.features ? `Key features: ${re.features}.` : '',
                    re.tagline ? `Tagline: "${re.tagline}".` : '',
                    re.agent_name ? `Agent: ${re.agent_name}.` : '',
                    referenceImages.length > 0
                        ? (!isCustomPrompt
                            ? 'Feature the uploaded property photo(s) cleanly as the hero visual with enhanced daylight/golden-hour architectural polish.'
                            : referenceDirective)
                        : (!isCustomPrompt ? `Show a clean hero interior or exterior architectural shot of a ${re.property_type || 'modern luxury property'}.` : ''),
                    logoDirective,
                ].filter(Boolean).join(' ');
            } else if (isMedical) {
                const isCustomPrompt = !!(userInstruction || templateEnglish);
                textPrompt = [
                    `Creative Brief: ${userInstruction || templateEnglish || 'Create a clean, trustworthy healthcare clinic marketing visual.'}`,
                    medicalData.clinic_name ? `Clinic name: ${medicalData.clinic_name}.` : '',
                    medicalData.doctor_name ? `Doctor: ${medicalData.doctor_name}.` : '',
                    medicalData.specialization ? `Specialization: ${medicalData.specialization}.` : '',
                    medicalData.tagline ? `Tagline: "${medicalData.tagline}".` : '',
                    medicalData.services ? `Services offered: ${medicalData.services}.` : '',
                    !isCustomPrompt ? 'Clinical modern aesthetic, calm daylight clarity, clean typography breathing room.' : '',
                    referenceDirective,
                    logoDirective,
                ].filter(Boolean).join(' ');
            } else {
                const dishDesc = recipeData.dish_name
                    ? `the dish "${recipeData.dish_name}"`
                    : '';

                const rawResolvedTemplatePrompt = selectedTemplate
                    ? (templateEnglish || FOOD_TEMPLATE_REPLICATION_PROMPT)
                    : templateEnglish;

                // Resolve any {{placeholder}} tokens in universal template prompts cleanly so models never print literal braces
                const uploadedProductCount = userRefUrls.length;
                const resolvedTemplatePrompt = rawResolvedTemplatePrompt
                    ? rawResolvedTemplatePrompt
                        .replace(/\{\{brand_name\}\}/gi, (useBrandVault && savedBrandIdentity?.brandName) ? savedBrandIdentity.brandName : 'Not supplied')
                        .replace(/\{\{brand_colors\}\}/gi, (useBrandVault && savedBrandIdentity?.brandColor) ? savedBrandIdentity.brandColor : 'Not supplied')
                        .replace(/\{\{product_name\}\}/gi, recipeData.dish_name || 'Not supplied')
                        .replace(/\{\{product_count\}\}/gi, uploadedProductCount > 0 ? String(uploadedProductCount) : 'Not supplied')
                        .replace(/\{\{additional_information\}\}/gi, userInstruction || 'Not supplied')
                        .replace(/\{\{custom_instructions\}\}/gi, userInstruction || 'Not supplied')
                        .replace(/\{\{[a-z0-9_]+\}\}/gi, 'Not supplied')
                    : '';

                const multiProductSlotNote = selectedTemplate && uploadedProductCount > 1
                    ? `## UPLOADED PRODUCT IMAGE SLOTS\nTotal user product images supplied: ${uploadedProductCount} (IMAGE 2 through IMAGE ${1 + uploadedProductCount}). Feature all ${uploadedProductCount} uploaded products accurately.`
                    : '';

                const baseInstruction = resolvedTemplatePrompt && userInstruction
                    ? `${resolvedTemplatePrompt}\n\n## USER CUSTOM INPUT (MUST INCORPORATE)\n${userInstruction}`
                    : (resolvedTemplatePrompt
                        ? resolvedTemplatePrompt
                        : (userInstruction
                            ? `User Creative Brief: ${userInstruction}`
                            : (referenceImages.length > 0
                                ? `Transform ${dishDesc || 'the subject in the uploaded reference photo(s)'} into a crisp, ultra-clean commercial marketing visual with ${selectedStyle} art direction, balanced studio lighting, and refined depth.`
                                : `Create a crisp, ultra-clean commercial marketing visual${dishDesc ? ` featuring ${dishDesc}` : ''} with ${selectedStyle} art direction, balanced studio lighting, and refined depth.`)));

                textPrompt = [
                    baseInstruction,
                    multiProductSlotNote,
                    !selectedTemplate && recipeData.dish_name && userInstruction ? `Hero Dish Context: ${recipeData.dish_name}.` : '',
                    !selectedTemplate && specialIngredients.length > 0 ? `Featured elements: ${specialIngredients.join(', ')}.` : '',
                    referenceDirective,
                    logoDirective,
                ].filter(Boolean).join('\n\n');
            }

            const activeCampaign = MARKETING_CAMPAIGN_TYPES.find(c => c.id === marketingCampaignType) || MARKETING_CAMPAIGN_TYPES[0];
            // When a pre-loaded template is active, let the template prompt + style reference drive the edit cleanly without generic boilerplate diluting it
            const marketingSystemPrompt = [
                !selectedTemplate ? MARKETING_BASE_SYSTEM_PROMPT : '',
                !matchedSlashCommand && !selectedTemplate ? `Selected Marketing Format (${activeCampaign.label}): ${activeCampaign.systemPrompt}` : '',
                colorPaletteDirective,
            ].filter(Boolean).join('\n\n').trim();
            const isOpenAIModel = imageEngine.includes('gpt') || imageEngine.includes('sunburst') || imageEngine.includes('flare');
            const nanoResolution = nano3Resolution({ quality });
            const isNanoBanana = imageEngine === 'nano-banana-2' || imageEngine === NANO_3.id;
            const resolvedAspectRatio = getGeminiAspectRatio(imageSize);
            const openAISizeMap = {
                '1024x1024': '1024x1024',
                '1080x1350': '1024x1536',
                '1024x1365': '1024x1536',
                '1024x1536': '1024x1536',
                '1024x1792': '1024x1536',
                '1536x1024': '1536x1024',
                '1792x1024': '1536x1024',
            };
            const finalPrompt = isOpenAIModel
                ? [marketingSystemPrompt, textPrompt].filter(Boolean).join('\n\n').trim()
                : [textPrompt, colorPaletteDirective].filter(Boolean).join('\n\n').trim();

            let carouselTemplateSlides = (selectedTemplate?.kind === 'carousel' || (Array.isArray(selectedTemplate?.slides) && selectedTemplate.slides.length > 1))
                ? selectedTemplate.slides.filter(Boolean)
                : [];

            if (carouselTemplateSlides.length > 1) {
                if (selectedTemplate.localPreview) {
                    carouselTemplateSlides = await Promise.all(carouselTemplateSlides.map(rasterizeLocalCarouselPreview));
                }
                setPollMsg(`Analyzing ${carouselTemplateSlides.length}-slide carousel & your product...`);
                let plannedCarouselSlides = [];
                try {
                    const { data: { session } = {} } = await supabase.auth.getSession().catch(() => ({ data: {} }));
                    const planHeaders = {
                        'Content-Type': 'application/json',
                        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
                    };
                    const planResp = await fetch(getApiUrl('/api/marketing/plan-campaign'), {
                        method: 'POST',
                        headers: planHeaders,
                        body: JSON.stringify({
                            campaignType: 'carousel',
                            prompt: selectedTemplate.localPreview
                                ? [templateEnglish, userInstruction].filter(Boolean).join('\n\n')
                                : userInstruction || templateEnglish || selectedTemplate?.name || '',
                            aspectRatio: '3:4',
                            slideCount: carouselTemplateSlides.length,
                            templateSlides: carouselTemplateSlides,
                            referenceImages: userRefUrls,
                            logoImage: logoImage || null,
                            colorPaletteImage: colorPaletteImage || null,
                            referenceRole: referenceRole || 'product',
                            selectedStyle,
                        }),
                    });
                    const planData = await planResp.json().catch(() => ({}));
                    if (planResp.ok && planData?.success && Array.isArray(planData?.plan?.slides)) {
                        plannedCarouselSlides = planData.plan.slides;
                        setCampaignPlan(planData.plan);
                    }
                } catch {
                    // Fall back cleanly to direct per-slide recreation prompts
                }

                for (let idx = 0; idx < carouselTemplateSlides.length; idx++) {
                    const slideRefUrl = carouselTemplateSlides[idx];
                    const directedSlide = plannedCarouselSlides[idx] || null;
                    setPollMsg(`Recreating carousel slide ${idx + 1} of ${carouselTemplateSlides.length}...`);

                    const slideOrderedRefs = Array.from(new Set([
                        slideRefUrl,
                        ...userRefUrls,
                        logoImage,
                        colorPaletteImage,
                    ].filter(Boolean)));

                    const slideLogoIdx = logoImage ? slideOrderedRefs.indexOf(logoImage) + 1 : -1;
                    const slideLogoNote = logoImage && slideLogoIdx > 0
                        ? `IMAGE ${slideLogoIdx} is the client's official brand logo — place it cleanly and proportionally without distorting it.`
                        : '';
                    const userProductNote = userRefUrls.length > 0
                        ? `IMAGE 2${userRefUrls.length > 1 ? `–IMAGE ${1 + userRefUrls.length}` : ''} shows the client's exact product. Replace the product/subject from IMAGE 1 with the client's exact product, preserving its exact shape, packaging, label text, colors, and proportions.`
                        : 'Adapt the slide concept cleanly to the brief.';
                    const directedTextOverlay = directedSlide?.headline
                        ? `On-image typography copy (render crisp, legible, zero typos): Headline "${directedSlide.headline}"${directedSlide.support ? ` · Support "${directedSlide.support}"` : ''}.`
                        : '';

                    const carouselSlidePrompt = directedSlide?.image_prompt
                        ? [
                            directedSlide.image_prompt,
                            directedTextOverlay,
                            directedSlide.layout_notes ? `Composition & Layout: ${directedSlide.layout_notes}` : '',
                            'Use IMAGE 1 strictly for layout, framing, and visual structure while featuring the exact client product from IMAGE 2+.',
                            slideLogoNote,
                            colorPaletteDirective,
                        ].filter(Boolean).join('\n\n')
                        : [
                            `Recreate Carousel Slide ${idx + 1} of ${carouselTemplateSlides.length} in 3:4 vertical Instagram carousel format.`,
                            'Use IMAGE 1 as the strict visual style, composition, camera framing, typography placement, and lighting authority.',
                            userProductNote,
                            templateEnglish ? `Template creative direction: ${templateEnglish}` : '',
                            userInstruction ? `Client brief / copy notes: ${userInstruction}` : '',
                            slideLogoNote,
                            colorPaletteDirective,
                            'Keep typography crisp, legible, and free of typos or watermarks.',
                        ].filter(Boolean).join('\n\n');

                    const slideFinalPrompt = isOpenAIModel
                        ? [marketingSystemPrompt, carouselSlidePrompt].filter(Boolean).join('\n\n').trim()
                        : carouselSlidePrompt;

                    const slidePayload = {
                        model: imageEngine,
                        prompt: slideFinalPrompt,
                        systemInstruction: marketingSystemPrompt,
                        quality: quality || 'low',
                        aspectRatio: '3:4',
                        aspect_ratio: '3:4',
                        size: isOpenAIModel ? (openAISizeMap[imageSize] || '1024x1536') : imageSize,
                        userId: currentUserId,
                        image: slideRefUrl,
                        secondImage: userRefUrls[0] || logoImage || undefined,
                        logoImage: logoImage || undefined,
                        colorPaletteImage: colorPaletteImage || undefined,
                        referenceImages: slideOrderedRefs,
                        folder: 'marketing',
                        campaignType: 'carousel',
                        ...(isNanoBanana ? {
                            imageSize: nanoResolution,
                            resolution: nanoResolution,
                        } : {
                            output_format: imageFormat,
                            background: imageBackground,
                        }),
                    };

                    let data = null;
                    let lastSlideErr = null;
                    for (let attempt = 0; attempt < 2; attempt++) {
                        try {
                            const resp = await fetch(getApiUrl('/api/generate-image'), {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(slidePayload),
                            });
                            let parsedResp;
                            try { parsedResp = await resp.json(); }
                            catch { throw new Error(`Server returned non-JSON (status ${resp.status})`); }
                            if (!resp.ok) throw new Error(parsedResp?.error || parsedResp?.message || `Server error ${resp.status}`);
                            if (!parsedResp?.url && !parsedResp?.imageUrl) throw new Error('No image URL in response');
                            data = parsedResp;
                            break;
                        } catch (slideErr) {
                            lastSlideErr = slideErr;
                            if (attempt === 0) {
                                setPollMsg(`Retrying carousel slide ${idx + 1} of ${carouselTemplateSlides.length}...`);
                            }
                        }
                    }
                    if (!data) throw lastSlideErr || new Error(`Slide ${idx + 1} failed to generate.`);

                    const newUrl = data.url || data.imageUrl;

                    setGeneratedImage(newUrl);
                    const imgAsset = {
                        url: newUrl,
                        ts: Date.now() + idx,
                        size: imageSize,
                        aspect: '3:4',
                        type: 'image',
                        folder: 'marketing',
                        prompt: carouselSlidePrompt,
                        slideIndex: idx + 1,
                        slideTotal: carouselTemplateSlides.length,
                        campaignType: 'carousel',
                    };
                    useAppStore.getState().addUnifiedAsset(imgAsset);
                    setGenerationHistory(prev => {
                        const next = [imgAsset, ...prev.filter(x => x.url !== newUrl)].slice(0, 50);
                        try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
                        return next;
                    });
                }

                if (window.innerWidth < 768) {
                    setShowGeneratorPanel(false);
                }
                return;
            }

            if (shouldUseSkillDirector) {
                let renderedCount = 0;
                try {
                    let activePlan = campaignPlan;
                    const planMatches =
                        activePlan &&
                        activePlan.campaignType === marketingCampaignType &&
                        Array.isArray(activePlan.slides) &&
                        activePlan.slides.length >= plannedSlideTotal;

                    if (!planMatches) {
                        setPollMsg(
                            referenceImages.length > 0 || logoImage || colorPaletteImage
                                ? 'Scanning uploaded assets & directing campaign...'
                                : 'Directing campaign creative & prompts...'
                        );
                        activePlan = await handlePlanCampaign({ targetSlideCount: plannedSlideTotal, silent: true });
                    }

                    const slidesToRender = (activePlan?.slides || []).slice(0, plannedSlideTotal);
                    if (slidesToRender.length === 0) {
                        throw new Error('No slide prompts returned by campaign director.');
                    }

                    const paletteLockNote =
                        activePlan?.summary?.palette?.length > 0
                            ? `Locked Brand Color Palette: ${activePlan.summary.palette.join(', ')}.`
                            : '';

                    for (let idx = 0; idx < slidesToRender.length; idx++) {
                        const slide = slidesToRender[idx];
                        const roleLabel = slide.role ? slide.role.toUpperCase() : `SLIDE ${idx + 1}`;
                        setPollMsg(
                            slidesToRender.length > 1
                                ? `Rendering slide ${idx + 1} of ${slidesToRender.length} (${roleLabel})...`
                                : `Rendering directed visual (${roleLabel})...`
                        );

                        const overlayTextNote = slide.headline
                            ? `On-image typography copy (render crisp, legible, zero typos): Headline "${slide.headline}"${slide.support ? ` · Support "${slide.support}"` : ''}.`
                            : '';

                        const slidePromptBody = [
                            slide.image_prompt,
                            overlayTextNote,
                            slide.layout_notes ? `Composition & Layout: ${slide.layout_notes}` : '',
                            paletteLockNote,
                            referenceDirective,
                            logoDirective,
                            colorPaletteDirective,
                        ].filter(Boolean).join('\n');

                        const slideFinalPrompt = isOpenAIModel
                            ? [marketingSystemPrompt, slidePromptBody].filter(Boolean).join('\n\n').trim()
                            : slidePromptBody;

                        const slidePayload = {
                            model: imageEngine,
                            prompt: slideFinalPrompt,
                            systemInstruction: marketingSystemPrompt,
                            quality: quality || 'low',
                            aspectRatio: resolvedAspectRatio,
                            aspect_ratio: resolvedAspectRatio,
                            size: isOpenAIModel ? (openAISizeMap[imageSize] || '1024x1024') : imageSize,
                            userId: currentUserId,
                            image: imageToSend,
                            secondImage: secondImageToSend,
                            logoImage: logoImage || undefined,
                            colorPaletteImage: colorPaletteImage || undefined,
                            referenceImages: payloadReferenceImages,
                            folder: 'marketing',
                            campaignType: marketingCampaignType,
                            ...(isNanoBanana ? {
                                imageSize: nanoResolution,
                                resolution: nanoResolution,
                            } : {
                                output_format: imageFormat,
                                background: imageBackground,
                            })
                        };

                        const resp = await fetch(getApiUrl('/api/generate-image'), {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(slidePayload)
                        });

                        let data;
                        try { data = await resp.json(); }
                        catch { throw new Error(`Server returned non-JSON (status ${resp.status})`); }

                        if (!resp.ok) throw new Error(data?.error || data?.message || `Server error ${resp.status}`);

                        const newUrl = data.url || data.imageUrl;
                        if (!newUrl) throw new Error('No image URL in response: ' + JSON.stringify(data));

                        renderedCount += 1;
                        setGeneratedImage(newUrl);
                        const imgAsset = {
                            url: newUrl,
                            ts: Date.now() + idx,
                            size: imageSize,
                            aspect: getGeminiAspectRatio(imageSize),
                            type: 'image',
                            folder: 'marketing',
                            prompt: slide.image_prompt,
                            headline: slide.headline || undefined,
                            slideIndex: idx + 1,
                            slideTotal: slidesToRender.length,
                            slideRole: slide.role || undefined,
                            campaignType: marketingCampaignType
                        };
                        useAppStore.getState().addUnifiedAsset(imgAsset);
                        setGenerationHistory(prev => {
                            const next = [imgAsset, ...prev.filter(x => x.url !== newUrl)].slice(0, 50);
                            try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
                            return next;
                        });
                    }

                    if (window.innerWidth < 768) {
                        setShowGeneratorPanel(false);
                    }
                    return;
                } catch (dirError) {
                    const unrenderedCount = Math.max(0, plannedSlideTotal - renderedCount);
                    if (unrenderedCount > 0) {
                        await refund(costKey, perItemCredits * unrenderedCount);
                    }
                    console.error('Directed campaign generation failed:', dirError?.message || dirError);
                    alert('Generation failed: ' + (dirError?.message || 'Unknown error — check console'));
                    return;
                } finally {
                    setPollMsg('');
                    refreshShorts();
                    setIsGenerating(false);
                }
            }

            const payload = {
                model: imageEngine,
                prompt: finalPrompt,
                systemInstruction: marketingSystemPrompt,
                quality: quality || 'low',
                aspectRatio: resolvedAspectRatio,
                aspect_ratio: resolvedAspectRatio,
                size: isOpenAIModel ? (openAISizeMap[imageSize] || '1024x1024') : imageSize,
                userId: currentUserId,
                image: imageToSend,
                secondImage: secondImageToSend,
                logoImage: logoImage || undefined,
                colorPaletteImage: colorPaletteImage || undefined,
                referenceImages: payloadReferenceImages,
                folder: 'marketing',
                campaignType: matchedSlashCommand ? matchedSlashCommand.command : marketingCampaignType,
                ...(isNanoBanana ? {
                    imageSize: nanoResolution,
                    resolution: nanoResolution,
                } : {
                    output_format: imageFormat,
                    background: imageBackground,
                })
            };

            const resp = await fetch(getApiUrl('/api/generate-image'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            let data;
            try { data = await resp.json(); }
            catch { throw new Error(`Server returned non-JSON (status ${resp.status})`); }

            if (resp.status === 401) {
                redirectToAuthForGeneration({ returnTab: 'marketing' });
                return;
            }

            if (!resp.ok) throw new Error(data?.error || data?.message || `Server error ${resp.status}`);

            const newUrl = data.url || data.imageUrl;
            if (!newUrl) throw new Error('No image URL in response: ' + JSON.stringify(data));
            
            setGeneratedImage(newUrl);
            const imgAsset = {
                url: newUrl,
                ts: Date.now(),
                size: imageSize,
                aspect: getGeminiAspectRatio(imageSize),
                type: 'image',
                folder: 'marketing',
                prompt: textPrompt,
                campaignType: marketingCampaignType
            };
            useAppStore.getState().addUnifiedAsset(imgAsset);
            setGenerationHistory(prev => {
                const next = [imgAsset, ...prev.filter(x => x.url !== newUrl)].slice(0, 50);
                try { if (mktLSKey) localStorage.setItem(mktLSKey, JSON.stringify(next)); } catch (_) { /* ignore */ }
                return next;
            });
            
            // On mobile, automatically show the gallery so user sees their new image
            if (window.innerWidth < 768) {
                setShowGeneratorPanel(false);
            }
            
        } catch (error) {
            // Refund credits on failure
            await refund(costKey, requiredCredits);
            console.error('Generation failed:', error?.message || error);
            alert('Generation failed: ' + (error?.message || 'Unknown error — check console'));
        } finally {
            refreshShorts();
            setIsGenerating(false);
        }
    };

  return {
    mktLSKey,
    fileInputRef,
    adsFileInputRef,
    logoInputRef,
    firstFrameRef,
    lastFrameRef,
    userProfile,
    currentUserId,
    isSignedIn,
    userShorts,
    userCredits,
    isAdmin,
    mobileCampaign,
    workspaceMode,
    setWorkspaceMode,
    adsPrompt,
    setAdsPrompt,
    adsNiche,
    setAdsNiche,
    adsCustomNiche,
    setAdsCustomNiche,
    adsAudience,
    setAdsAudience,
    adsCustomAudience,
    setAdsCustomAudience,
    adsAspectRatio,
    setAdsAspectRatio,
    adsBatchSize,
    setAdsBatchSize,
    adsEngine,
    setAdsEngine,
    adsImages,
    setAdsImages,
    adsIsUploading,
    setAdsIsUploading,
    handleAdsFileUpload,
    handleAdsGenerate,
    activeCategory,
    setActiveCategory,
    templateTab,
    setTemplateTab,
    activeVideoCategory,
    setActiveVideoCategory,
    selectedTemplate,
    setSelectedTemplate,
    referenceImages,
    setReferenceImages,
    logoImage,
    setLogoImage,
    colorPaletteImage,
    setColorPaletteImage,
    handleCampaignTypeChange,
    isPostProcessing,
    setIsPostProcessing,
    editInstruction,
    setEditInstruction,
    showEditBar,
    setShowEditBar,
    showSidePanel,
    setShowSidePanel,
    panelTab,
    setPanelTab,
    generateMode,
    setGenerateMode,
    imageEngine,
    setImageEngine,
    videoEngine,
    setVideoEngine,
    videoDuration,
    setVideoDuration,
    generateAudio,
    setGenerateAudio,
    omniTask,
    setOmniTask,
    imageFormat,
    setImageFormat,
    imageCompression,
    setImageCompression,
    imageBackground,
    setImageBackground,
    pollMsg,
    setPollMsg,
    firstFrame,
    setFirstFrame,
    lastFrame,
    setLastFrame,
    previewTemplateIdx,
    setPreviewTemplateIdx,
    showPropertyDetails,
    setShowPropertyDetails,
    isGenerating,
    setIsGenerating,
    generatedImage,
    setGeneratedImage,
    promptText,
    showingScanPrompt,
    setPromptText: next => {
        const text = typeof next === 'function' ? next(promptText) : next;
        if (showingScanPrompt && !text.startsWith('/')) {
            handleUpdateSlidePrompt(0, text);
        } else {
            if (mobileCampaign) setCampaignPlan(null);
            setPromptText(text);
        }
    },
    selectedStyle,
    setSelectedStyle,
    brandColors,
    setBrandColors,
    isAnalyzing,
    setIsAnalyzing,
    brandLogoPreview,
    setBrandLogoPreview,
    zoomedImage,
    setZoomedImage,
    zoomedIndex,
    setZoomedIndex,
    inpaintOpen,
    setInpaintOpen,
    upscalingItems,
    setUpscalingItems,
    marketingCampaignType,
    setMarketingCampaignType,
    isSkillBackedCampaign,
    campaignPlan,
    setCampaignPlan,
    isPlanningCampaign,
    campaignSlideCount,
    setCampaignSlideCount,
    referenceRole,
    setReferenceRole,
    useBrandVault,
    setUseBrandVault,
    savedBrandIdentity,
    handlePlanCampaign,
    handleUpdateSlidePrompt,
    showGeneratorPanel,
    setShowGeneratorPanel,
    showTemplatePanel,
    setShowTemplatePanel,
    customTemplates,
    setCustomTemplates,
    showAddModal,
    setShowAddModal,
    templatesLoading,
    setTemplatesLoading,
    recipeData,
    setRecipeData,
    quality,
    setQuality,
    imageSize,
    setImageSize,
    specialIngredients,
    setSpecialIngredients,
    ingredientInput,
    setIngredientInput,
    addIngredient,
    removeIngredient,
    realEstateData,
    setRealEstateData,
    medicalData,
    setMedicalData,
    generationHistory,
    setGenerationHistory,
    gallerySearch,
    setGallerySearch,
    activeTag,
    setActiveTag,
    isGeneratingPrompt,
    setIsGeneratingPrompt,
    getRequiredCredits,
    getAvailableSizes,
    activeDurationOptions,
    getAspectRatio,
    downloadAsset,
    saveGeneratedAsTemplate,
    handleAddTemplate,
    handleDeleteCustom,
    handleUpscale,
    handleTemplateSelect,
    handleGeneratePrompt,
    handleFileUpload,
    handleBrandImage,
    handleEditImage,
    handleGenerate,
    normalizeImageForOpenAI,
    allTemplates,
    availableTemplates: allTemplates,
    filteredTemplates,
    allTags,
    openZoom,
    closeZoom,
    isPaidPlan,
    hasFreeGpt26Trial
  };
}
