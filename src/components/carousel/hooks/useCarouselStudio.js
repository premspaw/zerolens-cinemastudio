import { useState, useRef, useEffect } from 'react';
import { useAppStore } from '../../../store';
import { getApiUrl } from '../../../config/apiConfig';
import {
  IMAGE_MODELS,
  DESIGN_SYSTEMS,
  LAYOUT_TEMPLATES,
  TYPOGRAPHY_SYSTEMS,
  ART_DIRECTIONS,
  DESIGN_INTENSITY,
  ICON_STYLES,
  TREND_MODES,
  VISUAL_ANCHORS,
  CTA_SPECIAL,
  QUALITY_CHECKER,
  buildVisualPrompt,
  STORY_PACING,
  CAROUSEL_CATEGORIES,
  CATEGORY_PRESETS,
  CAROUSEL_TYPES,
  _s
} from "../carouselConstants";

export function useCarouselStudio({ userId }) {
    const userProfile = useAppStore(s => s.userProfile);
    const brandVoice  = userProfile?.brand_voice || userProfile?.metadata?.brand_voice || null;

    // Session state (per-instance, not module-level)
    const sessionRef = useRef({
        selectedType: null,
        imageEngine: 'gpt-image',
        messages: [],
        carouselData: null,
        slideImages: [],
        activeSlide: 0,
    });
    
    const [selectedType,  setSelectedType]  = useState(sessionRef.current.selectedType);
    const [imageEngine,   setImageEngine]   = useState(sessionRef.current.imageEngine);
    const [messages,      setMessages]      = useState(sessionRef.current.messages);
    const [input,         setInput]         = useState('');
    const [isThinking,    setIsThinking]    = useState(false);
    const [carouselData,  setCarouselData]  = useState(sessionRef.current.carouselData);
    const [slideImages,   setSlideImages]   = useState(sessionRef.current.slideImages);
    const [brandName,     setBrandName]     = useState(''); // Bug 4: Added missing state
    const [activeCategory, setActiveCategory] = useState('all');
    const [isGenerating,  setIsGenerating]  = useState(false);
    const [genStatus,     setGenStatus]     = useState('');
    const [activeSlide,   setActiveSlide]   = useState(sessionRef.current.activeSlide);
    const [gptQueue,      setGptQueue]      = useState([]);
    const [gptPending,    setGptPending]    = useState(null);
    const [editingPrompt, setEditingPrompt] = useState('');
    const [showPromptEditor, setShowPromptEditor] = useState(false);
    const [showSlideEditor, setShowSlideEditor] = useState(false);
    // Art direction with persistence - load from localStorage or default
    const [artDirection, setArtDirection]       = useState(() => {
        const saved = localStorage.getItem('carousel_artDirection');
        return saved || 'cinematic';
    });
    const [hasManualArtDirection, setHasManualArtDirection] = useState(false); // Track if user clicked art direction
    
    // Save art direction to localStorage whenever it changes
    useEffect(() => {
        localStorage.setItem('carousel_artDirection', artDirection);
    }, [artDirection]);
    // Settings with localStorage persistence
    const [designIntensity, setDesignIntensity] = useState(() => {
        const saved = localStorage.getItem('carousel_designIntensity');
        return saved || 'balanced';
    });
    const [trendMode, setTrendMode]           = useState(null); // null = custom, or 'hormozi', 'apple', etc.
    const [iconStyle, setIconStyle]           = useState(() => {
        const saved = localStorage.getItem('carousel_iconStyle');
        return saved || 'outline';
    });
    const [typography, setTypography]         = useState(() => {
        const saved = localStorage.getItem('carousel_typography');
        return saved || 'cinematic';
    });
    
    // Persist all settings to localStorage
    useEffect(() => {
        localStorage.setItem('carousel_designIntensity', designIntensity);
    }, [designIntensity]);
    
    useEffect(() => {
        localStorage.setItem('carousel_iconStyle', iconStyle);
    }, [iconStyle]);
    
    useEffect(() => {
        localStorage.setItem('carousel_typography', typography);
    }, [typography]);
    const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
    const [useBrandVoice, setUseBrandVoice]   = useState(!!brandVoice?.brandName);
    const [genFailedAt, setGenFailedAt]       = useState(null); // { prompts, index, existingSlides, data } for retry

    const bottomRef = useRef(null);
    const abortRef  = useRef(null);

    // Map brandVoice flat keys → carousel brand object keys
    const normalizeBrand = (bv, fallback = {}) => ({
        ...fallback,
        name: bv?.brandName || fallback.name,
        color: bv?.brandColor || fallback.color,
        whatTheyDo: bv?.whatTheyDo || fallback.whatTheyDo,
        instagramHandle: bv?.instagramHandle,
        website: bv?.website,
        tagline: bv?.tagline || fallback.tagline,
        founderName: bv?.founderName || fallback.founderName,
        phoneNumber: bv?.phoneNumber || fallback.phoneNumber,
    });

    // Sync session cache (Bug 6: useRef instead of module-level _s)
    useEffect(() => { sessionRef.current.selectedType = selectedType; }, [selectedType]);
    useEffect(() => { sessionRef.current.imageEngine  = imageEngine;  }, [imageEngine]);
    useEffect(() => { sessionRef.current.messages     = messages;     }, [messages]);
    useEffect(() => { sessionRef.current.carouselData = carouselData; }, [carouselData]);
    useEffect(() => { sessionRef.current.slideImages  = slideImages;  }, [slideImages]);
    useEffect(() => { sessionRef.current.activeSlide  = activeSlide;  }, [activeSlide]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isThinking]);

    // ── Select carousel type ──────────────────────────────────────────────────

    const handleSelectType = (type) => {
        setSelectedType(type.id);
        setCarouselData(null);
        setSlideImages([]);
        setHasManualArtDirection(false); // Reset so Hermes can suggest art direction for new carousel
        setActiveSlide(0);
        setInput('');
        const bv = useBrandVoice ? brandVoice : null;
        const greeting = bv?.brandName
            ? `Building a **${type.label}** carousel for **${bv.brandName}**! Brand loaded. What topic should this carousel cover?`
            : `**${type.label}** — great choice! What's the topic or core message for this carousel?`;
        setMessages([{ role: 'assistant', text: greeting }]);
    };

    const handleSelectPreset = async (preset) => {
        const type = CAROUSEL_TYPES.find(t => t.id === preset.type) || CAROUSEL_TYPES[0];
        setSelectedType(type.id);
        setCarouselData(null);
        setSlideImages([]);
        setHasManualArtDirection(false);
        setActiveSlide(0);
        setInput('');
        
        // Setup initial messages
        const greeting = `Building a **${type.label}** carousel for **Your Brand** under **${activeCategory.toUpperCase()}** category! Let's start with your topic: "${preset.prompt}"`;
        const userMsg = { role: 'user', text: preset.prompt };
        setMessages([
            { role: 'assistant', text: greeting },
            userMsg
        ]);
        setIsThinking(true);

        try {
            const fullCarouselType = type;
            const resp = await fetch(getApiUrl('/api/hermes/chat'), {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({
                    message: preset.prompt,
                    userId: userId || 'anon',
                    sessionId: type.id,
                    carouselType: fullCarouselType,
                    artDirection: artDirection,
                    typography: typography,
                    designIntensity: designIntensity,
                    hasManualArtDirection: false,
                    brandName: brandName || 'Your Brand',
                })
            });
            const data = await resp.json();
            if (!resp.ok) throw new Error(data?.error || `Server error ${resp.status}`);

            if (data.type === 'brief' && data.creativeDirection) {
                const { creativeDirection, brief } = data;
                if (brief.brandName) setBrandName(brief.brandName);
                
                const carouselPayload = {
                    type: 'carousel',
                    carouselType: fullCarouselType,
                    brand: {
                        name: brief.brandName || 'Your Brand',
                        tagline: brief.topic,
                    },
                    slides: creativeDirection.slides.map((s, i) => ({
                        id: `slide-${i}`,
                        headline: s.headline,
                        body: s.body,
                        layout: i === 0 ? 'centered' : i === creativeDirection.slides.length - 1 ? 'cta' : 'split',
                    })),
                    visualDirection: {
                        artDirection: brief.artDirection,
                        emotionalGoal: brief.emotionalGoal,
                    },
                    cta: brief.cta,
                };

                setMessages(prev => [...prev, {
                    role: 'assistant',
                    text: `✨ **Creative Brief Ready!**\n\n**${brief.topic}** — ${brief.artDirection} aesthetic.\n\nGenerating slides now...`,
                }]);

                setTimeout(() => {
                    setCarouselData(carouselPayload);
                    setSlideImages([]);
                    setActiveSlide(0);
                    generateCarousel(carouselPayload);
                }, 500);
            } else {
                setMessages(prev => [...prev, { role: 'assistant', text: data.content }]);
            }
        } catch (err) {
            setMessages(prev => [...prev, { role: 'assistant', text: `⚠️ ${err.message}` }]);
        } finally {
            setIsThinking(false);
        }
    };

    // ── Chat with Hermes Agent ───────────────────────────────────────────────

    const handleSend = async () => {
        const text = input.trim();
        if (!text || isThinking || !selectedType || isGenerating) return;
        setInput('');

        const userMsg     = { role: 'user', text };
        const nextMessages = [...messages, userMsg];
        setMessages(nextMessages);
        setIsThinking(true);

        try {
            // Use Hermes Agent API for full agent experience
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout
            
            // Bug 1: Pass full context to Hermes backend
            const fullCarouselType = CAROUSEL_TYPES.find(t => t.id === selectedType);
            const resp = await fetch(getApiUrl('/api/hermes/chat'), {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({
                    message: text,
                    userId: userId || 'anon',
                    sessionId: selectedType,
                    // Pass creative direction context for better brief generation
                    carouselType: fullCarouselType,
                    artDirection: artDirection,
                    typography: typography,
                    designIntensity: designIntensity,
                    hasManualArtDirection: hasManualArtDirection,
                    brandName: brandName,
                }),
                signal: controller.signal,
            });
            clearTimeout(timeoutId);
            
            const data = await resp.json();
            if (!resp.ok) throw new Error(data?.error || `Server error ${resp.status}`);

            // Handle different agent response types
            if (data.type === 'brief' && data.creativeDirection) {
                // Agent generated a full creative brief - auto-populate and generate
                const { creativeDirection, brief } = data;
                
                // Update brand name from brief
                if (brief.brandName) {
                    setBrandName(brief.brandName);
                }
                
                // Update art direction if suggested AND user hasn't manually selected one
                if (brief.artDirection && ART_DIRECTIONS.some(a => a.id === brief.artDirection)) {
                    // Only use Hermes suggestion if user hasn't manually clicked an art direction button
                    if (!hasManualArtDirection && !trendMode) {
                        setArtDirection(brief.artDirection);
                        console.log('[Hermes] Auto-set art direction to:', brief.artDirection);
                    } else {
                        console.log('[Hermes] Preserving user art direction:', artDirection, '(ignoring suggestion:', brief.artDirection + ')');
                    }
                }
                
                // Build carousel data from creative direction
                // Include the selected carousel type so prompts reflect user's choice
                const currentCarouselType = CAROUSEL_TYPES.find(t => t.id === selectedType) || 
                    { id: 'classic-hook-cta', label: 'Classic Hook → CTA', emoji: '🎯' };
                
                const carouselPayload = {
                    type: 'carousel',
                    carouselType: currentCarouselType,
                    brand: {
                        name: brief.brandName || 'Your Brand',
                        tagline: brief.topic,
                    },
                    slides: creativeDirection.slides.map((s, i) => ({
                        id: `slide-${i}`,
                        headline: s.headline,
                        body: s.body,
                        layout: i === 0 ? 'centered' : i === creativeDirection.slides.length - 1 ? 'cta' : 'split',
                    })),
                    visualDirection: {
                        artDirection: brief.artDirection,
                        emotionalGoal: brief.emotionalGoal,
                    },
                    cta: brief.cta,
                };

                setMessages(prev => [...prev, {
                    role: 'assistant',
                    text: `✨ **Creative Brief Ready!**\n\n**${brief.topic}** — ${brief.artDirection} aesthetic for ${brief.audience}.\n\nGenerating ${carouselPayload.slides.length} slides now...`,
                }]);

                // Auto-generate the carousel
                setTimeout(() => {
                    setCarouselData(carouselPayload);
                    setSlideImages([]);
                    setActiveSlide(0);
                    generateCarousel(carouselPayload);
                }, 500);
                
            } else if (data.type === 'proposal') {
                // Agent is proposing a brief, waiting for confirmation
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    text: data.content,
                    brief: data.brief, // Store brief for later
                }]);
                
            } else {
                // Regular conversation response
                setMessages(prev => [...prev, { role: 'assistant', text: data.content, promptRecommendation: data.promptRecommendation }]);
            }
        } catch (err) {
            let errorMessage = err.message;
            if (err.name === 'AbortError') {
                errorMessage = 'Request timed out. The agent took too long to respond. Please try again.';
            }
            setMessages(prev => [...prev, { role: 'assistant', text: `⚠️ ${errorMessage}` }]);
        } finally {
            setIsThinking(false);
        }
    };

    // ── GPT Image: generate ONE slide, then wait for user approval ──────────

    const generateOneGptSlide = async (prompts, index, existingSlides, data) => {
        if (index >= prompts.length) {
            setGptQueue([]);
            setGptPending(null);
            setIsGenerating(false);
            setGenStatus('');
            setGenFailedAt(null);
            setMessages(prev => [...prev, {
                role: 'assistant',
                text: `🎉 All ${existingSlides.length} AI slides approved — download and post!`,
            }]);
            return;
        }
        setIsGenerating(true);
        setGenFailedAt(null);
        setGenStatus(`Generating slide ${index + 1} of ${prompts.length}…`);
        console.log(`%c[GPT Image] Slide ${index + 1}/${prompts.length} — slideId: ${prompts[index]?.slideId}`, 'color:#f472b6;font-weight:bold;font-size:13px');
        console.log('%cPROMPT:', 'color:#fb923c;font-weight:bold', '\n' + prompts[index]?.prompt);

        // Setup abort controller with 240s timeout (4 min)
        const controller = new AbortController();
        abortRef.current = controller;
        const timeoutId = setTimeout(() => controller.abort('timeout'), 240000);

        try {
            const resp = await fetch(getApiUrl('/api/carousel/generate-images'), {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ prompts: [prompts[index]], userId, brand: data.brand, model: imageEngine }),
                signal:  controller.signal,
            });
            clearTimeout(timeoutId);
            const result = await resp.json();
            if (!resp.ok) throw new Error(result?.error || `Server error ${resp.status}`);
            const newSlide = { ...result.slides[0], index };
            setGptPending({ slide: newSlide, index, prompts, data });
            setSlideImages(prev => {
                const updated = [...prev];
                updated[index] = newSlide;
                return updated;
            });
            setActiveSlide(index);
            
            // Show fallback message if GPT Image 2 was used instead of Nano Banana
            if (newSlide.fallback) {
                setMessages(prev => [...prev, { 
                    role: 'assistant', 
                    text: `⚡ Slide ${index + 1} used GPT Image 2 fallback (Nano Banana timed out)` 
                }]);
            }
        } catch (err) {
            clearTimeout(timeoutId);
            const isAbort = err.name === 'AbortError' || controller.signal.aborted;
            const isTimeout = controller.signal.reason === 'timeout';
            const errMsg = isTimeout
                ? `Slide ${index + 1} timed out after 2 min — try again`
                : isAbort
                    ? `Slide ${index + 1} cancelled`
                    : `Slide ${index + 1} failed: ${err.message}`;
            setMessages(prev => [...prev, { role: 'assistant', text: errMsg }]);
            // Save failed state for retry (unless user-cancelled)
            if (!isAbort || isTimeout) {
                setGenFailedAt({ prompts, index, existingSlides, data });
            }
        } finally {
            clearTimeout(timeoutId);
            abortRef.current = null;
            setIsGenerating(false);
            setGenStatus('');
        }
    };

    const cancelGeneration = () => {
        if (abortRef.current) {
            abortRef.current.abort();
            abortRef.current = null;
        }
        setIsGenerating(false);
        setGenStatus('');
        setGenFailedAt(null);
    };

    const retryGeneration = () => {
        if (!genFailedAt) return;
        const { prompts, index, existingSlides, data } = genFailedAt;
        setGenFailedAt(null);
        generateOneGptSlide(prompts, index, existingSlides, data);
    };

    const approveSlide = () => {
        if (!gptPending) return;
        const { index, prompts, data } = gptPending;
        setGptPending(null);
        generateOneGptSlide(prompts, index + 1, slideImages, data);
    };

    const regenSlide = () => {
        if (!gptPending) return;
        const { index, prompts, data } = gptPending;
        setGptPending(null);
        generateOneGptSlide(prompts, index, slideImages, data);
    };

    const regenerateWithEditedPrompt = async () => {
        if (!editingPrompt.trim() || !carouselData) return;
        const slideIdx = activeSlide;
        const slide = carouselData.slides[slideIdx] || { id: 'cta', headline: carouselData.brand?.ctaHeadline };
        const promptObj = { slideId: slide.id, headline: slide.headline || '', prompt: editingPrompt.trim() };
        setShowPromptEditor(false);
        setGptPending(null);
        setIsGenerating(true);
        setGenStatus(`Regenerating slide ${slideIdx + 1} with edited prompt…`);
        try {
            const resp = await fetch(getApiUrl('/api/carousel/generate-images'), {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompts: [promptObj], userId, brand: carouselData.brand }),
            });
            const result = await resp.json();
            if (!resp.ok) throw new Error(result?.error || `Server error ${resp.status}`);
            const newSlide = { ...result.slides[0], index: slideIdx };
            setSlideImages(prev => { const u = [...prev]; u[slideIdx] = newSlide; return u; });
            setMessages(prev => [...prev, { role: 'assistant', text: `✅ Slide ${slideIdx + 1} regenerated.` }]);
        } catch (err) {
            setMessages(prev => [...prev, { role: 'assistant', text: `Regen failed: ${err.message}` }]);
        } finally { setIsGenerating(false); setGenStatus(''); }
    };

    // ── Edit slide content (headline/body) ─────────────────────────────────
    const [editingSlideHeadline, setEditingSlideHeadline] = useState('');
    const [editingSlideBody, setEditingSlideBody] = useState('');

    const openSlideEditor = () => {
        const slideData = carouselData.slides[activeSlide];
        const isCTA = activeSlide === slideImages.length - 1;
        if (isCTA) {
            setEditingSlideHeadline(carouselData.brand?.ctaHeadline || '');
            setEditingSlideBody(carouselData.brand?.ctaBody || '');
        } else if (slideData) {
            setEditingSlideHeadline(slideData.headline || '');
            setEditingSlideBody(slideData.body || '');
        }
        setShowSlideEditor(true);
    };

    const saveSlideEdits = () => {
        const isCTA = activeSlide === slideImages.length - 1;
        if (isCTA) {
            setCarouselData(prev => ({
                ...prev,
                brand: { ...prev.brand, ctaHeadline: editingSlideHeadline, ctaBody: editingSlideBody }
            }));
        } else {
            setCarouselData(prev => {
                const newSlides = [...prev.slides];
                newSlides[activeSlide] = {
                    ...newSlides[activeSlide],
                    headline: editingSlideHeadline,
                    body: editingSlideBody
                };
                return { ...prev, slides: newSlides };
            });
        }
        setShowSlideEditor(false);
    };

    // ── Generate — branches on imageEngine ─────────────────────────────────

    const generateCarousel = async (dataOverride) => {
        const data = dataOverride || carouselData;
        if (!data?.brand || !data?.slides) return;

        setIsGenerating(true);
        setSlideImages([]);
        setGptPending(null);

        try {
            // ── AI Image Generation (GPT Image 2 or Nano Banana 2) ─────────────────
            const allSlides = [
                ...data.slides,
                { id: 'cta', headline: data.brand.ctaHeadline || 'Ready?' },
            ];
            const design = DESIGN_SYSTEMS[artDirection];
            const totalSlides = allSlides.length;
            const pacing = STORY_PACING.getIntensityForIndex(0, totalSlides, 'cinematic');

            const prompts = allSlides.map((slide, i) => {
                const isLast = i === totalSlides - 1;
                const slidePacing = STORY_PACING.getIntensityForIndex(i, totalSlides, 'cinematic');
                const prevContext = i > 0 ? {
                    lighting: design.lighting,
                    artDirection: artDirection,
                    phase: slidePacing.phase,
                    emotionalGoal: slidePacing.emotionalGoal,
                } : null;

                // Run quality check on slide content
                const isBgLight = design.bg?.includes('F') || design.bg?.includes('fff');
                const quality = QUALITY_CHECKER.validate({
                    headline: slide.headline,
                    body: slide.body,
                    bg: design.bg,
                    text: isBgLight ? '#111111' : '#ffffff',
                    layout: LAYOUT_TEMPLATES[slide.id] || LAYOUT_TEMPLATES.hero,
                }, { headline: 10, visual: 6, body: 5 });

                const brandForPrompt = normalizeBrand(useBrandVoice ? brandVoice : null, data.brand);
                console.log('[GPT2 Debug] useBrandVoice:', useBrandVoice, 'brandVoice:', brandVoice, 'brandForPrompt:', brandForPrompt);
                
                // Get carousel type: from data (Hermes) or from selectedType (manual)
                // data.carouselType is full object, selectedType is just ID string
                const fullCarouselType = data.carouselType || 
                    CAROUSEL_TYPES.find(t => t.id === selectedType) || 
                    { id: 'classic-hook-cta', label: 'Classic Hook → CTA', emoji: '🎯' };
                
                console.log('[Prompt] Carousel type:', fullCarouselType.label, '| ID:', fullCarouselType.id);
                
                return {
                    slideId:  slide.id,
                    headline: slide.headline || '',
                    quality:  quality,
                    prompt:   buildVisualPrompt({
                        carouselType: fullCarouselType,
                        slideId:      slide.id,
                        artDirection: artDirection,
                        designIntensity: designIntensity,
                        iconStyle:    iconStyle,
                        typography:   typography,
                        brand:        brandForPrompt,
                        slideContent: { ...slide, _index: i },
                        previousSlideContext: prevContext,
                        isLastSlide: isLast,
                        storyPacing: slidePacing,
                    }),
                };
            });
            setGptQueue(prompts);
            setIsGenerating(false);
            // Start with slide 0 only
            generateOneGptSlide(prompts, 0, [], data);
            return;
        } catch (err) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                text: `Generation failed: ${err.message}`,
            }]);
        } finally {
            setIsGenerating(false);
            setGenStatus('');
        }
    };

    // ── Download ──────────────────────────────────────────────────────────────

    const downloadSlide = (url, idx) => {
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(carouselData?.brand?.name || 'carousel').replace(/\s/g, '-')}-slide-${idx + 1}.png`;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    const downloadAll = async () => {
        for (const slide of slideImages) {
            await downloadSlide(slide.url, slide.index);
            await new Promise(r => setTimeout(r, 300));
        }
    };

    // ── Trend Mode handler — auto-sets art direction and related settings ──────
    const handleTrendModeSelect = (modeId) => {
        if (!modeId) {
            setTrendMode(null);
            return;
        }
        const mode = TREND_MODES.find(m => m.id === modeId);
        if (mode) {
            setTrendMode(modeId);
            setArtDirection(mode.style);
            setHasManualArtDirection(true); // Mark as manual so Hermes won't override
            // Auto-set intensity based on trend
            if (mode.id === 'hormozi' || mode.id === 'street') {
                setDesignIntensity('aggressive');
            } else if (mode.id === 'apple' || mode.id === 'minimal') {
                setDesignIntensity('minimal');
            } else {
                setDesignIntensity('balanced');
            }
            // Auto-set icon style
            if (mode.id === 'cyberpunk' || mode.id === 'ai-cinema') {
                setIconStyle('neon');
            } else if (mode.id === 'luxury') {
                setIconStyle('chrome');
            } else if (mode.id === 'apple' || mode.id === 'minimal') {
                setIconStyle('minimal');
            } else {
                setIconStyle('outline');
            }
        }
    };

    // ── Reset ─────────────────────────────────────────────────────────────────

    const reset = () => {
        setSelectedType(null);
        setCarouselData(null);
        setSlideImages([]);
        setActiveSlide(0);
        setMessages([]);
        setHasManualArtDirection(false);
        // Note: artDirection and other settings are preserved as user preferences
    };
    
    // ── Reset ALL settings to defaults (including persisted settings) ─────────
    const resetAllSettings = () => {
        localStorage.removeItem('carousel_artDirection');
        localStorage.removeItem('carousel_designIntensity');
        localStorage.removeItem('carousel_iconStyle');
        localStorage.removeItem('carousel_typography');
        setArtDirection('cinematic');
        setDesignIntensity('balanced');
        setIconStyle('outline');
        setTypography('cinematic');
        setHasManualArtDirection(false);
    };

    // ─── Render ───────────────────────────────────────────────────────────────

    const hasImages = slideImages.length > 0;
    const activeImg = slideImages.find(s => s.index === activeSlide)?.url || null;


  return {
    abortRef,
    activeCategory,
    activeImg,
    activeSlide,
    approveSlide,
    artDirection,
    bottomRef,
    brandName,
    brandVoice,
    cancelGeneration,
    carouselData,
    designIntensity,
    downloadAll,
    downloadSlide,
    editingPrompt,
    editingSlideBody,
    editingSlideHeadline,
    genFailedAt,
    genStatus,
    generateCarousel,
    generateOneGptSlide,
    gptPending,
    gptQueue,
    handleSelectPreset,
    handleSelectType,
    handleSend,
    handleTrendModeSelect,
    hasImages,
    hasManualArtDirection,
    iconStyle,
    imageEngine,
    input,
    isGenerating,
    isThinking,
    messages,
    openSlideEditor,
    regenSlide,
    regenerateWithEditedPrompt,
    reset,
    resetAllSettings,
    retryGeneration,
    saveSlideEdits,
    selectedType,
    sessionRef,
    setActiveCategory,
    setActiveSlide,
    setArtDirection,
    setBrandName,
    setCarouselData,
    setDesignIntensity,
    setEditingPrompt,
    setEditingSlideBody,
    setEditingSlideHeadline,
    setGenFailedAt,
    setGenStatus,
    setGptPending,
    setGptQueue,
    setHasManualArtDirection,
    setIconStyle,
    setImageEngine,
    setInput,
    setIsGenerating,
    setIsThinking,
    setMessages,
    setSelectedType,
    setShowAdvancedSettings,
    setShowPromptEditor,
    setShowSlideEditor,
    setSlideImages,
    setTrendMode,
    setTypography,
    setUseBrandVoice,
    showAdvancedSettings,
    showPromptEditor,
    showSlideEditor,
    slideImages,
    trendMode,
    typography,
    useBrandVoice,
    userId,
    userProfile
  };
}
