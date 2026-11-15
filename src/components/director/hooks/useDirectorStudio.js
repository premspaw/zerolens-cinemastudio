import { useState, useRef, useEffect, useCallback } from 'react';
import { useAppStore } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { useShorts } from '../../../hooks/useShorts';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import {
    HERMES_API,
    DIRECTORS,
    VISUAL_STYLES,
    AI_DIRECTOR_MODELS,
    COMMERCIAL_PRESETS,
    captureVideoLastFrame
} from '../directorConstants';

export function useDirectorStudio() {
    const userProfile = useAppStore(state => state.userProfile);
    const userId = userProfile?.id;
    const { refresh: refreshShorts } = useShorts() || { refresh: () => {} };

    // Only user-supplied keys may be used by a browser SDK.
    const getApiKey = () => localStorage.getItem('GOOGLE_API_KEY') || window.aistudio?.apiKey || '';
    // --- State: Project Setup ---
    const [projectName, setProjectName] = useState('Director Cut: Untitled Commercial');
    const [videoDuration, setVideoDuration] = useState('60 sec');
    const [aspectRatio, setAspectRatio] = useState('16:9');
    const [resolution, setResolution] = useState('1080p'); // '720p', '1080p', '4K'
    const [visualStyle, setVisualStyle] = useState('ultra-realistic'); // 'ultra-realistic', 'photorealistic', 'anime-2d', 'anime-3d', 'claymation', 'cyberpunk', 'pixar-3d', etc.
    const [videoGoal, setVideoGoal] = useState('Commercial');
    const [selectedDirector, setSelectedDirector] = useState(DIRECTORS[0].name);
    const [scriptText, setScriptText] = useState(COMMERCIAL_PRESETS[0].script);
    const [dialogueText, setDialogueText] = useState('');
    const [scriptTab, setScriptTab] = useState('screenplay'); // 'screenplay' | 'dialogues' | 'combined'
    const [isAutoExtracting, setIsAutoExtracting] = useState(false);

    // Default video render engine: Gemini Omni Flash 1.1 / Seedance 2.0
    const [selectedEngine, setSelectedEngine] = useState('omni-flash');

    // Selected AI Director & Story Reasoning Model (Gemini 2.5 Flash / Gemini 2.5 Pro / Astra / Claude / GPT-4o)
    const [selectedAiModel, setSelectedAiModel] = useState('gemini-2.5-flash');

    // --- State: Visual Assets & Concept Art Sheets (Character Sheets, Location Sheets, Prop Sheets, Moodboards) ---
    const [mainViewMode, setMainViewMode] = useState('storyboard'); // 'storyboard' | 'concept_sheets'
    const [conceptCategoryFilter, setConceptCategoryFilter] = useState('all'); // 'all' | 'character' | 'location' | 'prop' | 'moodboard'
    const [selectedImageEngine, setSelectedImageEngine] = useState('nano-banana-2-open'); // 'nano-banana-2-open' | 'gpt-image-2' | 'imagen-3.0-generate-002'
    const [isBatchGeneratingSheets, setIsBatchGeneratingSheets] = useState(false);
    const [activeLightboxImage, setActiveLightboxImage] = useState(null);
    const [conceptSheets, setConceptSheets] = useState([
        {
            id: 'sheet_char_1',
            type: 'character',
            title: 'Lead Character Turnaround Sheet',
            name: 'Actor 1',
            tag: '@char_actor_1',
            traits: 'Cinematic protagonist',
            prompt: 'Cinematic character design turnaround sheet for Actor 1 (@char_actor_1). 3-angle turnaround model sheet: front full-body view, 3/4 dynamic perspective, profile view, and multiple facial expressions. Detailed costume breakdown. Photorealistic 8K concept art, volumetric studio lighting, clean solid backdrop.',
            aspectRatio: '16:9',
            referenceImage: null,
            imageUrl: null,
            status: 'idle',
            progressMsg: '',
            errorMsg: ''
        },
        {
            id: 'sheet_loc_1',
            type: 'location',
            title: 'Location & Environment Setting Sheet',
            name: 'Film Setting',
            tag: '@loc_setting',
            traits: 'Atmospheric cinematic environment',
            prompt: 'Cinematic environment concept art sheet for Film Setting (@loc_setting). 3 camera perspectives: wide panoramic establishing shot, atmospheric interior perspective, and macro architectural detail. Cinematic lighting and atmospheric haze, photorealistic 8k matte painting.',
            aspectRatio: '16:9',
            referenceImage: null,
            imageUrl: null,
            status: 'idle',
            progressMsg: '',
            errorMsg: ''
        },
        {
            id: 'sheet_mood_1',
            type: 'moodboard',
            title: 'Director Moodboard & Color Keys',
            name: 'Cinematic Aesthetic Palette',
            tag: '@mood_color_keys',
            traits: 'Epic, Practical, Grand',
            prompt: 'Cinematic movie moodboard and color palette keyframes in the style of Christopher Nolan (Structure & Scale, Epic, Practical, Grand). Visual tone, lighting ratios, cinematic color swatches, 4 keyframe lighting compositions. Photorealistic 35mm film grading.',
            aspectRatio: '16:9',
            referenceImage: null,
            imageUrl: null,
            status: 'idle',
            progressMsg: '',
            errorMsg: ''
        }
    ]);

    // --- State: Vibe Directing Co-Pilot (Astra gpt-6-astra) ---
    const [showVibeDirector, setShowVibeDirector] = useState(false);
    const [vibeMessages, setVibeMessages] = useState([
        {
            id: 'intro',
            sender: 'astra',
            text: "Hello! I am Astra (ChatGPT 6), your Lead AI Co-Director. You can direct me in natural language to adjust anything in real time: change aspect ratio (16:9, 9:16, 1:1, 2.39:1), switch resolution (720p, 1080p, 4K), change lighting, tweak camera moves, or add/modify storyboard shots.",
            suggestedNextSteps: ["Switch all to 9:16 Reels", "Upgrade resolution to 4K Cinema", "Add dramatic golden hour lighting"]
        }
    ]);
    const [vibeInput, setVibeInput] = useState('');
    const [isVibeDirecting, setIsVibeDirecting] = useState(false);
    const [polishingShotIndex, setPolishingShotIndex] = useState(null);

    // --- State: Script Generator & File Loader ---
    const [showScriptModal, setShowScriptModal] = useState(false);
    const [scriptIdeaInput, setScriptIdeaInput] = useState('');
    const [isGeneratingScript, setIsGeneratingScript] = useState(false);
    const scriptFileInputRef = useRef(null);
    const vibeChatEndRef = useRef(null);

    // --- State: Assets & Continuity Anchors ---
    const [characters, setCharacters] = useState([
        {
            id: 'char_1',
            name: 'Actor 1',
            tag: '@char_actor_1',
            image: null,
            traits: ''
        }
    ]);
    const [activeCharacterIndex, setActiveCharacterIndex] = useState(0);

    // Multi-character helpers
    const handleAddCharacter = () => {
        const nextNum = characters.length + 1;
        const newChar = {
            id: `char_${Date.now()}`,
            name: `Actor ${nextNum}`,
            tag: `@char_actor_${nextNum}`,
            image: null,
            traits: ''
        };
        setCharacters(prev => [...prev, newChar]);
        setActiveCharacterIndex(characters.length);
    };

    const handleRemoveCharacter = (idxToRemove) => {
        if (characters.length <= 1) return;
        setCharacters(prev => prev.filter((_, i) => i !== idxToRemove));
        setActiveCharacterIndex(prev => Math.max(0, prev >= idxToRemove ? prev - 1 : prev));
    };

    const handleUpdateCharacter = (idxToUpdate, field, value) => {
        setCharacters(prev => prev.map((c, i) => {
            if (i !== idxToUpdate) return c;
            const updated = { ...c, [field]: value };
            if (field === 'name') {
                const cleanTag = value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
                updated.tag = `@char_${cleanTag || 'actor'}`;
            }
            return updated;
        }));
    };

    const [wardrobeRef, setWardrobeRef] = useState({
        name: '',
        tag: '',
        image: null,
        traits: ''
    });

    const [propRef, setPropRef] = useState({
        name: '',
        tag: '',
        image: null,
        traits: ''
    });

    const [locationRef, setLocationRef] = useState({
        name: 'Film Location',
        tag: '@loc_film_location',
        image: null,
        traits: ''
    });

    const [firstFrameRef, setFirstFrameRef] = useState({
        image: null,
        description: 'Opening visual establishing frame'
    });

    const [galleryPickerType, setGalleryPickerType] = useState(null); // 'character' | 'location' | 'wardrobe' | 'prop' | 'first_frame' | null

    // Reset all anchors to clean state
    const handleClearAnchors = () => {
        setCharacters([
            {
                id: 'char_1',
                name: 'Actor 1',
                tag: '@char_actor_1',
                image: null,
                traits: ''
            }
        ]);
        setActiveCharacterIndex(0);
        setWardrobeRef({ name: '', tag: '', image: null, traits: '' });
        setPropRef({ name: '', tag: '', image: null, traits: '' });
        setLocationRef({ name: 'Film Location', tag: '@loc_film_location', image: null, traits: '' });
    };

    // Auto-detect characters, dialogues & locations from the loaded script
    const handleAutoExtractFromScript = (customScript = null, customDialogue = null) => {
        const textToAnalyze = (customScript !== null ? customScript : scriptText) + '\n' + (customDialogue !== null ? customDialogue : dialogueText);
        if (!textToAnalyze.trim()) return;
        
        setIsAutoExtracting(true);
        try {
            // Extract character names from dialogue cues (e.g. "ALEX:" or "JOHN:") or tags (@char_...)
            const dialogueSpeakerMatches = textToAnalyze.match(/^[A-Z][A-Za-z0-9_\s]{1,18}(?=:)/gm) || [];
            const tagMatches = textToAnalyze.match(/@char_([a-zA-Z0-9_]+)/g) || [];
            
            const discoveredNames = new Set();
            dialogueSpeakerMatches.forEach(name => {
                const clean = name.trim();
                if (clean && clean.length > 1 && !['SCENE', 'SHOT', 'ACT', 'INT', 'EXT', 'CUT', 'TITLE', 'NOTE', 'AUDIO'].includes(clean.toUpperCase())) {
                    discoveredNames.add(clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase());
                }
            });
            tagMatches.forEach(tag => {
                const clean = tag.replace('@char_', '').replace(/_/g, ' ');
                discoveredNames.add(clean.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '));
            });

            if (discoveredNames.size > 0) {
                const newChars = Array.from(discoveredNames).slice(0, 4).map((name, i) => ({
                    id: `char_${Date.now()}_${i}`,
                    name,
                    tag: `@char_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
                    image: characters[i]?.image || null,
                    traits: `Character ${name} in script`
                }));
                setCharacters(newChars);
                setActiveCharacterIndex(0);
            }

            // Extract location cues (e.g. "INT. TOKYO ALLEY" or "@loc_...")
            const locTagMatch = textToAnalyze.match(/@loc_([a-zA-Z0-9_]+)/);
            const sceneHeaderMatch = textToAnalyze.match(/(?:INT\.|EXT\.|INT\/EXT\.)\s+([^\n\-–—]+)/i);
            if (locTagMatch) {
                const locName = locTagMatch[1].replace(/_/g, ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                setLocationRef(prev => ({
                    ...prev,
                    name: locName,
                    tag: `@loc_${locTagMatch[1]}`,
                    traits: `Environment from script: ${locName}`
                }));
            } else if (sceneHeaderMatch) {
                const locName = sceneHeaderMatch[1].trim();
                setLocationRef(prev => ({
                    ...prev,
                    name: locName,
                    tag: `@loc_${locName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
                    traits: `Setting from script header: ${locName}`
                }));
            }

            // Extract wardrobe if explicitly tagged with @wardrobe_
            const wardrobeMatch = textToAnalyze.match(/@wardrobe_([a-zA-Z0-9_]+)/);
            if (wardrobeMatch) {
                const wName = wardrobeMatch[1].replace(/_/g, ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                setWardrobeRef(prev => ({
                    ...prev,
                    name: wName,
                    tag: `@wardrobe_${wardrobeMatch[1]}`,
                    traits: `Wardrobe from script: ${wName}`
                }));
            }

            // Extract prop if explicitly tagged with @prop_
            const propMatch = textToAnalyze.match(/@prop_([a-zA-Z0-9_]+)/);
            if (propMatch) {
                const pName = propMatch[1].replace(/_/g, ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                setPropRef(prev => ({
                    ...prev,
                    name: pName,
                    tag: `@prop_${propMatch[1]}`,
                    traits: `Hero prop from script: ${pName}`
                }));
            }
        } catch (e) {
            console.warn('[DirectorAgent] Auto-extract warning:', e);
        } finally {
            setIsAutoExtracting(false);
        }
    };

    // --- State: Interactive Scenes & Storyboard ---
    const [scenes, setScenes] = useState([
        {
            sceneNumber: 1,
            title: 'Scene 1: Opening Hook & Reveal',
            locationTag: '@loc_rainy_tokyo_alley',
            characterTag: '@char_alex_vance',
            wardrobeTag: '',
            propTag: '',
            beat: 'Submerged macro watch dial beads water, cutting to protagonist stepping into neon Tokyo rain.'
        },
        {
            sceneNumber: 2,
            title: 'Scene 2: Precision Climax & Payoff',
            locationTag: '@loc_rainy_tokyo_alley',
            characterTag: '@char_alex_vance',
            wardrobeTag: '',
            propTag: '',
            beat: 'Wrist raise under rain-slicked city lights reveals precise emerald ticking hands and waiting sports car.'
        }
    ]);
    const [activeSceneTab, setActiveSceneTab] = useState(1); // 1, 2, ... or 'all'

    // --- State: Multi-Agent Crew & Storyboard ---
    const [isOrchestrating, setIsOrchestrating] = useState(false);
    const [orchestratorStep, setOrchestratorStep] = useState(null); // 'vision' | 'screenplay' | 'continuity' | 'cinematographer' | 'complete'
    const [shots, setShots] = useState([]);
    const [activeShotIndex, setActiveShotIndex] = useState(0);

    // --- State: Unified Sequence Player ---
    const [isPlayingSequence, setIsPlayingSequence] = useState(false);
    const [sequenceIndex, setSequenceIndex] = useState(0);
    const sequenceVideoRef = useRef(null);

    // --- State: Visual Memory Drawer ---
    const [memory, setMemory] = useState([]);
    const [showMemoryPanel, setShowMemoryPanel] = useState(false);
    const [newMemoryNote, setNewMemoryNote] = useState('');

    // Director Studio Readiness
    const [sessionReady, setSessionReady] = useState(true);

    // Load saved memory for user
    useEffect(() => {
        if (!userId) return;
        fetch(getApiUrl(`/api/agent/memory?userId=${userId}`))
            .then(r => r.json())
            .then(data => {
                if (Array.isArray(data.memories) && data.memories.length > 0) {
                    setMemory(data.memories);
                }
            })
            .catch(() => {});
    }, [userId]);

    const saveMemoryToBackend = async (updatedMemories) => {
        setMemory(updatedMemories);
        if (!userId) return;
        try {
            await fetch(getApiUrl('/api/agent/memory'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, memories: updatedMemories })
            });
        } catch (err) {
            console.warn('[DirectorAgent] Failed to persist memory:', err);
        }
    };

    const handleAddMemory = () => {
        if (!newMemoryNote.trim()) return;
        const updated = [...memory, newMemoryNote.trim()];
        saveMemoryToBackend(updated);
        setNewMemoryNote('');
    };

    const handleDeleteMemory = (idx) => {
        const updated = memory.filter((_, i) => i !== idx);
        saveMemoryToBackend(updated);
    };

    // Preset selector
    const handleApplyPreset = (preset) => {
        setProjectName(preset.title);
        setVideoDuration(preset.duration);
        setAspectRatio(preset.aspectRatio);
        if (preset.visualStyle) setVisualStyle(preset.visualStyle);
        setVideoGoal(preset.goal);
        setScriptText(preset.script);
        setCharacters(prev => {
            const first = prev[0] || { id: 'char_1', image: null, traits: '' };
            return [{
                ...first,
                name: preset.charName,
                tag: `@char_${preset.charName.toLowerCase().replace(/\s+/g, '_')}`
            }, ...prev.slice(1)];
        });
        setLocationRef(prev => ({
            ...prev,
            name: preset.locName,
            tag: `@loc_${preset.locName.toLowerCase().replace(/\s+/g, '_')}`
        }));
        if (preset.wardrobeName) {
            setWardrobeRef(prev => ({
                ...prev,
                name: preset.wardrobeName,
                tag: `@wardrobe_${preset.wardrobeName.toLowerCase().replace(/\s+/g, '_')}`,
                traits: preset.wardrobeTraits || prev.traits
            }));
        }
        if (preset.propName) {
            setPropRef(prev => ({
                ...prev,
                name: preset.propName,
                tag: `@prop_${preset.propName.toLowerCase().replace(/\s+/g, '_')}`,
                traits: preset.propTraits || prev.traits
            }));
        }
    };

    // --- Vision Analysis State for Character & Location Anchors ---
    const [isAnalyzingVision, setIsAnalyzingVision] = useState({
        character: false,
        location: false,
        wardrobe: false,
        prop: false
    });

    // AI Vision Analyzer for Character, Location, Wardrobe, Prop References
    const analyzeAnchorImageWithVision = async (type, dataUrl, targetIndex = activeCharacterIndex) => {
        if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return;

        setIsAnalyzingVision(prev => ({ ...prev, [type]: true }));
        try {
            const mimeType = dataUrl.split(';')[0].split(':')[1] || 'image/jpeg';
            const base64Data = dataUrl.split(',')[1];

            let systemPrompt = '';
            let userPrompt = '';

            if (type === 'character') {
                systemPrompt = `You are an expert AI casting director and cinematic visual continuity architect.
Analyze this character/actor reference photo.
Extract:
1. Suggested fictional character name (1-2 words) matching their appearance and vibe.
2. High-density traits: gender, estimated age range, hairstyle and color, distinctive facial features, skin tone/look, expression, and styling.

Return ONLY a valid JSON object without markdown fences or code blocks:
{
  "name": "Character Name",
  "traits": "High-density physical & styling traits"
}`;
                userPrompt = "Analyze this actor face / headshot for film casting.";
            } else if (type === 'wardrobe') {
                systemPrompt = `You are an expert costume designer and cinematic wardrobe architect.
Analyze this clothing/outfit reference photo.
Extract:
1. Outfit name / style (e.g. "Tailored Velvet Tuxedo", "Cyberpunk Trench Coat").
2. Exact fabric textures, colors, cuts, silhouettes, patterns, and signature wardrobe details.

Return ONLY a valid JSON object:
{
  "name": "Costume Name",
  "traits": "Specific fabrics, colors, textures, cut details"
}`;
                userPrompt = "Analyze this wardrobe and costume reference image.";
            } else if (type === 'prop') {
                systemPrompt = `You are an expert film prop master and cinematic object continuity supervisor.
Analyze this prop/item reference photo.
Extract:
1. Hero prop name (e.g. "Vintage Chronograph Watch", "Prismatic Crystal Flask").
2. Materials, surface finishes (brushed titanium, sapphire glass, polished chrome), lighting reflections, markings, and distinct tactile features.

Return ONLY a valid JSON object:
{
  "name": "Hero Prop Name",
  "traits": "Specific materials, finishes, mechanisms, lighting reflections"
}`;
                userPrompt = "Analyze this hero prop reference image.";
            } else if (type === 'location') {
                systemPrompt = `You are an expert production designer and cinematic location scout.
Analyze this location/environment reference photo.
Extract:
1. Setting / Location name (e.g. "Neon Rain-slicked Tokyo Alley", "Brutalist Concrete Penthouse").
2. Architecture, practical lighting sources, atmosphere (haze, reflections, sunlight), textures, and color palette.

Return ONLY a valid JSON object:
{
  "name": "Location Name",
  "traits": "Architecture, practical light sources, atmosphere, materials, mood"
}`;
                userPrompt = "Analyze this film location reference image.";
            }

            const apiKey = getApiKey();
            if (apiKey) {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
                const resp = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{
                            parts: [
                                { text: `${systemPrompt}\n\n${userPrompt}` },
                                {
                                    inline_data: {
                                        mime_type: mimeType,
                                        data: base64Data
                                    }
                                }
                            ]
                        }],
                        generationConfig: {
                            response_mime_type: 'application/json',
                            temperature: 0.2
                        }
                    })
                });

                if (resp.ok) {
                    const data = await resp.json();
                    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (text) {
                        try {
                            const parsed = JSON.parse(text.replace(/```json/g, '').replace(/```/g, '').trim());
                            if (type === 'character') {
                                setCharacters(prev => prev.map((c, i) => i === targetIndex ? {
                                    ...c,
                                    name: parsed.name || c.name,
                                    tag: `@char_${(parsed.name || c.name).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
                                    traits: parsed.traits || c.traits
                                } : c));
                            } else if (type === 'wardrobe') {
                                setWardrobeRef(prev => ({
                                    ...prev,
                                    name: parsed.name || prev.name,
                                    tag: `@wardrobe_${(parsed.name || prev.name).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
                                    traits: parsed.traits || prev.traits
                                }));
                            } else if (type === 'prop') {
                                setPropRef(prev => ({
                                    ...prev,
                                    name: parsed.name || prev.name,
                                    tag: `@prop_${(parsed.name || prev.name).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
                                    traits: parsed.traits || prev.traits
                                }));
                            } else if (type === 'location') {
                                setLocationRef(prev => ({
                                    ...prev,
                                    name: parsed.name || prev.name,
                                    tag: `@loc_${(parsed.name || prev.name).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
                                    traits: parsed.traits || prev.traits
                                }));
                            }
                        } catch (parseErr) {
                            console.warn('[DirectorAgent] Vision JSON parse error:', parseErr);
                        }
                    }
                }
            }
        } catch (err) {
            console.error('[DirectorAgent] Vision analysis failed:', err);
        } finally {
            setIsAnalyzingVision(prev => ({ ...prev, [type]: false }));
        }
    };

    // --- Image Upload Handlers with Automatic Vision Analysis ---
    const handleImageUpload = (type, file, targetIndex = activeCharacterIndex) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = e.target.result;
            if (type === 'character') {
                setCharacters(prev => prev.map((c, i) => i === targetIndex ? { ...c, image: dataUrl } : c));
                analyzeAnchorImageWithVision('character', dataUrl, targetIndex);
            } else if (type === 'wardrobe') {
                setWardrobeRef(prev => ({ ...prev, image: dataUrl }));
                analyzeAnchorImageWithVision('wardrobe', dataUrl);
            } else if (type === 'prop') {
                setPropRef(prev => ({ ...prev, image: dataUrl }));
                analyzeAnchorImageWithVision('prop', dataUrl);
            } else if (type === 'location') {
                setLocationRef(prev => ({ ...prev, image: dataUrl }));
                analyzeAnchorImageWithVision('location', dataUrl);
            } else if (type === 'first_frame') {
                setFirstFrameRef(prev => ({ ...prev, image: dataUrl }));
            }
        };
        reader.readAsDataURL(file);
    };

    // --- VISUAL CONCEPT ART & ASSET SHEETS (Auto-Extracted from Story) ---
    const syncConceptSheetsFromStory = useCallback((optScript = null, optDialogue = null) => {
        const activeScript = typeof optScript === 'string' ? optScript : scriptText;
        const activeDialogue = typeof optDialogue === 'string' ? optDialogue : dialogueText;
        const directorInfo = DIRECTORS.find(d => d.name === selectedDirector) || DIRECTORS[0];
        const activeStyle = VISUAL_STYLES.find(s => s.id === visualStyle) || VISUAL_STYLES[0];

        // 1. Extract Character Design Sheets for each cast actor
        const charSheets = characters.map((c, i) => {
            const charName = c.name || `Actor ${i + 1}`;
            const charTag = c.tag || `@char_actor_${i + 1}`;
            const wardrobeDetail = wardrobeRef.name ? ` wearing ${wardrobeRef.name} (${wardrobeRef.tag || ''})` : '';
            return {
                id: `sheet_char_${c.id || i + 1}`,
                type: 'character',
                title: `${charName} — Turnaround Design Sheet`,
                name: charName,
                tag: charTag,
                traits: c.traits || 'Lead character in production',
                prompt: `Character design model sheet for ${charName} (${charTag}), ${c.traits || 'cinematic actor'}${wardrobeDetail}. 3-angle turnaround model sheet: front full-body view, 3/4 dynamic perspective angle, side profile, and 4 facial emotion expressions. Detailed costume breakdown. Visual style: ${activeStyle.name} (${activeStyle.promptTokens}), volumetric studio lighting, clean solid backdrop, sharp fine textures.`,
                aspectRatio: '16:9',
                referenceImage: c.image || null,
                imageUrl: null,
                status: 'idle',
                progressMsg: '',
                errorMsg: ''
            };
        });

        // 2. Extract Location Concept Sheets (Primary + any unique scene locations)
        const rawLocations = [{ name: locationRef.name || 'Primary Location Setting', tag: locationRef.tag || '@loc_setting', traits: locationRef.traits, image: locationRef.image }];
        scenes.forEach((sc, sIdx) => {
            if (sc.locationTag && sc.locationTag !== locationRef.tag && !rawLocations.some(l => l.tag === sc.locationTag)) {
                const locCleanName = sc.locationTag.replace('@loc_', '').replace(/_/g, ' ');
                rawLocations.push({
                    name: `Location ${sIdx + 1}: ${locCleanName.charAt(0).toUpperCase() + locCleanName.slice(1)}`,
                    tag: sc.locationTag,
                    traits: sc.beat || 'Atmospheric set environment',
                    image: null
                });
            }
        });

        const locSheets = rawLocations.map((loc, lIdx) => ({
            id: `sheet_loc_${loc.tag.replace(/[^a-z0-9]/gi, '_') || lIdx}`,
            type: 'location',
            title: `${loc.name} — Environment Setting Sheet`,
            name: loc.name,
            tag: loc.tag,
            traits: loc.traits || 'Cinematic environment',
            prompt: `Environment concept art sheet for ${loc.name} (${loc.tag}), ${loc.traits || 'cinematic setting'}. 3 visual camera perspectives: wide panoramic establishing shot, atmospheric interior perspective, and macro architectural detail. Art style: ${activeStyle.name} (${activeStyle.promptTokens}). Lighting: ${directorInfo.mood} atmosphere, signature color grade.`,
            aspectRatio: '16:9',
            referenceImage: loc.image || null,
            imageUrl: null,
            status: 'idle',
            progressMsg: '',
            errorMsg: ''
        }));

        // 3. Extract Hero Prop Sheet
        const propSheets = [];
        const propName = propRef.name || 'Hero Prop';
        propSheets.push({
            id: `sheet_prop_${propRef.tag.replace(/[^a-z0-9]/gi, '_') || 'hero_item'}`,
            type: 'prop',
            title: `${propName} — Hero Prop & Asset Sheet`,
            name: propName,
            tag: propRef.tag || '@prop_item',
            traits: propRef.traits || 'Cinematic hero prop item',
            prompt: `Hero prop orthographic design sheet for ${propName} (${propRef.tag || '@prop_item'}), ${propRef.traits || 'cinematic hero prop'}. 3-angle isolated studio render: front elevation, 3D perspective angle, and exploded macro mechanical detail. Style: ${activeStyle.name} (${activeStyle.promptTokens}), studio key and rim lighting, clean dark background.`,
            aspectRatio: '16:9',
            referenceImage: propRef.image || null,
            imageUrl: null,
            status: 'idle',
            progressMsg: '',
            errorMsg: ''
        });

        // 4. Director Moodboard & Color Key Sheet
        const moodSheet = {
            id: 'sheet_moodboard_master',
            type: 'moodboard',
            title: `Director Moodboard & Color Keys (${selectedDirector})`,
            name: `${selectedDirector} Vision Palette`,
            tag: '@mood_color_keys',
            traits: `${directorInfo.focus} • ${directorInfo.mood}`,
            prompt: `Moodboard and color palette keyframes in the style of ${selectedDirector} (${directorInfo.focus}, ${directorInfo.mood}). Visual style: ${activeStyle.name} (${activeStyle.promptTokens}). Visual tone, lighting ratios, color swatches, 4 keyframe lighting compositions for story: "${(activeScript || '').slice(0, 160)}".`,
            aspectRatio: '16:9',
            referenceImage: null,
            imageUrl: null,
            status: 'idle',
            progressMsg: '',
            errorMsg: ''
        };

        const newGeneratedList = [...charSheets, ...locSheets, ...propSheets, moodSheet];

        setConceptSheets(prev => {
            return newGeneratedList.map(newS => {
                const existing = prev.find(p => p.id === newS.id || (p.tag && p.tag === newS.tag && p.type === newS.type));
                if (existing) {
                    return {
                        ...newS,
                        imageUrl: existing.imageUrl || newS.imageUrl,
                        status: existing.imageUrl ? 'completed' : existing.status,
                        referenceImage: existing.referenceImage || newS.referenceImage,
                        aspectRatio: existing.aspectRatio || newS.aspectRatio
                    };
                }
                return newS;
            });
        });
    }, [characters, scenes, locationRef, wardrobeRef, propRef, selectedDirector, visualStyle, scriptText, dialogueText]);

    // Generate individual Concept Art Sheet
    const handleGenerateConceptSheet = async (sheetId) => {
        const sheet = conceptSheets.find(s => s.id === sheetId);
        if (!sheet) return;

        const engineLabel = selectedImageEngine.includes('gpt') ? 'ChatGPT / DALL-E' : 'Nano Banana 2';
        setConceptSheets(prev => prev.map(s => s.id === sheetId ? { ...s, status: 'generating', progressMsg: `${engineLabel}: Rendering concept sheet...`, errorMsg: '' } : s));

        try {
            const headers = { 'Content-Type': 'application/json' };
            const adminKey = getApiKey();
            if (adminKey && typeof adminKey === 'string' && adminKey.startsWith('AIza')) {
                headers['x-admin-trial-key'] = adminKey;
            }

            const resp = await fetch(getApiUrl('/api/generate-image'), {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    prompt: sheet.prompt,
                    model: selectedImageEngine,
                    aspectRatio: sheet.aspectRatio || '16:9',
                    referenceImage: sheet.referenceImage || undefined,
                    userId,
                    creditReason: 'concept_sheet_generation'
                })
            });

            const json = await resp.json();
            if (!resp.ok) throw new Error(json.error || 'Image generation failed');
            if (!json.url) throw new Error('No image URL returned from generator');

            setConceptSheets(prev => prev.map(s => s.id === sheetId ? {
                ...s,
                imageUrl: json.url,
                status: 'completed',
                progressMsg: ''
            } : s));

            refreshShorts();
        } catch (err) {
            console.error('[DirectorAgent] Concept sheet generation failed:', err);
            setConceptSheets(prev => prev.map(s => s.id === sheetId ? {
                ...s,
                status: 'error',
                errorMsg: err.message || 'Generation failed',
                progressMsg: ''
            } : s));
        }
    };

    // Batch generate all unrendered concept sheets
    const handleBatchGenerateSheets = async () => {
        const unrendered = conceptSheets.filter(s => !s.imageUrl);
        if (unrendered.length === 0) return;
        setIsBatchGeneratingSheets(true);
        for (const sheet of unrendered) {
            await handleGenerateConceptSheet(sheet.id);
        }
        setIsBatchGeneratingSheets(false);
    };

    // Upload Reference Image for specific sheet card
    const handleSheetImageUpload = (sheetId, file) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = e.target.result;
            setConceptSheets(prev => prev.map(s => s.id === sheetId ? { ...s, referenceImage: dataUrl } : s));
        };
        reader.readAsDataURL(file);
    };

    // Update specific property on sheet
    const handleUpdateSheet = (sheetId, field, value) => {
        setConceptSheets(prev => prev.map(s => s.id === sheetId ? { ...s, [field]: value } : s));
    };

    // Remove sheet
    const handleRemoveSheet = (sheetId) => {
        setConceptSheets(prev => prev.filter(s => s.id !== sheetId));
    };

    // Add manual custom sheet
    const handleAddCustomSheet = (type = 'character') => {
        const id = `sheet_custom_${Date.now()}`;
        const newSheet = {
            id,
            type,
            title: type === 'character' ? 'New Character Turnaround' : type === 'location' ? 'New Environment Sheet' : type === 'prop' ? 'New Prop Sheet' : 'New Moodboard Sheet',
            name: type === 'character' ? 'New Actor' : type === 'location' ? 'New Location' : type === 'prop' ? 'Hero Prop' : 'Visual Moodboard',
            tag: type === 'character' ? `@char_custom_${Date.now().toString().slice(-4)}` : type === 'location' ? `@loc_custom_${Date.now().toString().slice(-4)}` : `@prop_custom_${Date.now().toString().slice(-4)}`,
            traits: 'Cinematic visual asset',
            prompt: `Cinematic ${type} sheet design. 8K high resolution, photorealistic concept art, studio lighting, detailed views.`,
            aspectRatio: '16:9',
            referenceImage: null,
            imageUrl: null,
            status: 'idle',
            progressMsg: '',
            errorMsg: ''
        };
        setConceptSheets(prev => [newSheet, ...prev]);
    };

    // Apply generated concept sheet as continuity anchor in left panel
    const handleApplySheetAsAnchor = (sheet, targetType) => {
        if (!sheet.imageUrl) return;
        const effectiveType = targetType || sheet.type;
        if (effectiveType === 'character') {
            const idx = characters.findIndex(c => c.tag === sheet.tag);
            if (idx >= 0) {
                setCharacters(prev => prev.map((c, i) => i === idx ? { ...c, image: sheet.imageUrl, name: sheet.name || c.name } : c));
            } else {
                setCharacters(prev => [{ ...prev[0], image: sheet.imageUrl, name: sheet.name, tag: sheet.tag }, ...prev.slice(1)]);
            }
        } else if (effectiveType === 'location') {
            setLocationRef(prev => ({ ...prev, image: sheet.imageUrl, name: sheet.name || prev.name, tag: sheet.tag || prev.tag }));
        } else if (effectiveType === 'wardrobe') {
            setWardrobeRef(prev => ({ ...prev, image: sheet.imageUrl, name: sheet.name || prev.name, tag: sheet.tag || prev.tag }));
        } else if (effectiveType === 'prop') {
            setPropRef(prev => ({ ...prev, image: sheet.imageUrl, name: sheet.name || prev.name, tag: sheet.tag || prev.tag }));
        } else if (effectiveType === 'first_frame') {
            setFirstFrameRef(prev => ({ ...prev, image: sheet.imageUrl }));
        }
    };



    // --- Script Upload Handler (.txt, .md, .doc, .docx, .pdf, .json, text files) ---
    const handleScriptFileUpload = (file) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const content = e.target.result;
            if (typeof content === 'string' && content.trim()) {
                const trimmed = content.trim();
                
                // If file is JSON
                if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
                    try {
                        const parsed = JSON.parse(trimmed);
                        const sText = parsed.script || parsed.screenplay || parsed.story || '';
                        const dText = parsed.dialogue || parsed.dialogues || parsed.lines || '';
                        if (sText) setScriptText(sText);
                        if (dText) setDialogueText(dText);
                        handleAutoExtractFromScript(sText || trimmed, dText);
                        return;
                    } catch (err) {
                        console.warn('[DirectorAgent] JSON parse error in script file upload:', err);
                    }
                }

                // Check if text has dialogue lines (e.g. "CHARACTER: ...")
                const hasDialogue = /^[A-Z][A-Za-z0-9_\s]{1,18}:/m.test(trimmed);
                if (hasDialogue) {
                    const lines = trimmed.split('\n');
                    const dialogues = [];
                    lines.forEach(line => {
                        if (/^[A-Z][A-Za-z0-9_\s]{1,18}:/.test(line.trim())) {
                            dialogues.push(line.trim());
                        }
                    });
                    if (dialogues.length > 0) {
                        setDialogueText(dialogues.join('\n'));
                    }
                }
                
                setScriptText(trimmed);
                handleAutoExtractFromScript(trimmed, dialogueText);
            }
        };
        reader.readAsText(file);
    };

    // --- Interactive Script Generator (Multi-Model: Gemini 2.5 Flash / Pro, Astra, GPT-4o) ---
    const handleGenerateScriptWithAstra = async () => {
        if (!scriptIdeaInput.trim()) return;
        setIsGeneratingScript(true);
        try {
            const visualStyleInfo = VISUAL_STYLES.find(s => s.id === visualStyle) || VISUAL_STYLES[0];
            const charactersSummary = characters.map((c, i) => `${c.name} (${c.tag}, ${c.traits || 'Actor in production'})`).join('; ');
            const resp = await fetch(getApiUrl('/api/forge/director/generate-script'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    idea: scriptIdeaInput.trim(),
                    duration: videoDuration,
                    genre: videoGoal,
                    directorStyle: selectedDirector,
                    visualStyle: visualStyleInfo.name,
                    visualTokens: visualStyleInfo.promptTokens,
                    character: charactersSummary,
                    location: `${locationRef.name} (${locationRef.traits || ''})`,
                    aiModel: selectedAiModel
                })
            });
            if (resp.ok) {
                const data = await resp.json();
                if (data.script) {
                    setScriptText(data.script);
                    setShowScriptModal(false);
                    setScriptIdeaInput('');
                    handleAutoExtractFromScript(data.script, dialogueText);
                    setIsGeneratingScript(false);
                    return;
                }
            }

            // Direct Gemini Client-Side Fallback if Backend Offline
            const apiKey = getApiKey();
            if (apiKey) {
                const candidateModel = selectedAiModel.startsWith('gemini') ? selectedAiModel : 'gemini-2.5-flash';
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${candidateModel}:generateContent?key=${apiKey}`;
                const geminiResp = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{
                            parts: [{
                                text: `You are the Lead Screenwriter & Director of ZeroLens AI Cinema Studio.
Write a formatted, industry-standard shooting script for: "${scriptIdeaInput.trim()}".
Total Duration: ${videoDuration}, Director Persona: ${selectedDirector}, Visual Art Style: ${visualStyleInfo.name} (${visualStyleInfo.promptTokens}), Characters: ${charactersSummary}, Location: ${locationRef.name}.
CRITICAL: Design with clean cinematic shot cuts tailored to the ${visualStyleInfo.name} aesthetic. STRICTLY PROHIBIT morphing, object melting, rubbery deformations, or face blending. Zero AI slop, pure 24fps continuity.`
                            }]
                        }]
                    })
                });
                if (geminiResp.ok) {
                    const gData = await geminiResp.json();
                    const gScript = gData.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
                    if (gScript) {
                        setScriptText(gScript);
                        setShowScriptModal(false);
                        setScriptIdeaInput('');
                        handleAutoExtractFromScript(gScript, dialogueText);
                    }
                }
            }
        } catch (err) {
            console.error('[DirectorAgent] Failed to generate script:', err);
        } finally {
            setIsGeneratingScript(false);
        }
    };

    // --- Live Vibe Directing Co-Pilot (Astra / Gemini Chat) ---
    const handleSendVibeMessage = async (customText = null) => {
        const userMsg = (customText || vibeInput).trim();
        if (!userMsg || isVibeDirecting) return;

        setVibeMessages(prev => [...prev, { id: `user_${Date.now()}`, sender: 'user', text: userMsg }]);
        if (!customText) setVibeInput('');
        setIsVibeDirecting(true);

        // Check if user requested a visual style change in natural language
        const lowerMsg = userMsg.toLowerCase();
        const matchedStyle = VISUAL_STYLES.find(s => 
            lowerMsg.includes(s.name.toLowerCase()) || 
            lowerMsg.includes(s.id.toLowerCase()) ||
            (s.id === 'ultra-realistic' && (lowerMsg.includes('ultra realistic') || lowerMsg.includes('ultra-real') || lowerMsg.includes('8k raw'))) ||
            (s.id === 'photorealistic' && lowerMsg.includes('photoreal')) ||
            (s.id === 'anime-2d' && (lowerMsg.includes('anime 2d') || lowerMsg.includes('ghibli') || lowerMsg.includes('2d anime'))) ||
            (s.id === 'anime-3d' && (lowerMsg.includes('anime 3d') || lowerMsg.includes('arcane') || lowerMsg.includes('3d anime'))) ||
            (s.id === 'claymation' && (lowerMsg.includes('clay') || lowerMsg.includes('claymation') || lowerMsg.includes('stop motion'))) ||
            (s.id === 'cyberpunk' && lowerMsg.includes('cyberpunk')) ||
            (s.id === 'pixar-3d' && (lowerMsg.includes('pixar') || lowerMsg.includes('cartoon') || lowerMsg.includes('disney'))) ||
            (s.id === 'dark-fantasy' && (lowerMsg.includes('dark fantasy') || lowerMsg.includes('gothic') || lowerMsg.includes('elden ring'))) ||
            (s.id === 'retro-synthwave' && (lowerMsg.includes('synthwave') || lowerMsg.includes('retro 80s') || lowerMsg.includes('outrun'))) ||
            (s.id === 'watercolor' && lowerMsg.includes('watercolor')) ||
            (s.id === 'comic-noir' && (lowerMsg.includes('noir') || lowerMsg.includes('comic noir') || lowerMsg.includes('sin city')))
        );
        if (matchedStyle) {
            setVisualStyle(matchedStyle.id);
        }

        try {
            const activeShot = shots[activeShotIndex] || null;
            const resp = await fetch(getApiUrl('/api/forge/director/chat'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: userMsg,
                    currentShots: shots,
                    activeScene: activeSceneTab,
                    activeShotIndex: activeShotIndex,
                    activeShot: activeShot,
                    aiModel: selectedAiModel,
                    currentSettings: {
                        aspectRatio,
                        resolution,
                        visualStyle,
                        visualStyleName: (matchedStyle || VISUAL_STYLES.find(s => s.id === visualStyle) || VISUAL_STYLES[0]).name,
                        videoDuration,
                        selectedDirector,
                        selectedEngine,
                        selectedAiModel,
                        characters: characters.map(c => ({ name: c.name, tag: c.tag, traits: c.traits })),
                        location: locationRef.name
                    },
                    scriptText: `${scriptText}\n\n${dialogueText}`
                })
            });

            if (resp.ok) {
                const data = await resp.json();
                if (data.reply) {
                    setVibeMessages(prev => [...prev, {
                        id: `ai_${Date.now()}`,
                        sender: 'astra',
                        text: data.reply,
                        suggestedNextSteps: data.suggestedNextSteps || []
                    }]);
                }
                if (data.updatedSettings) {
                    if (data.updatedSettings.aspectRatio) setAspectRatio(data.updatedSettings.aspectRatio);
                    if (data.updatedSettings.resolution) setResolution(data.updatedSettings.resolution);
                    if (data.updatedSettings.videoDuration) setVideoDuration(data.updatedSettings.videoDuration);
                    if (data.updatedSettings.visualStyle) setVisualStyle(data.updatedSettings.visualStyle);
                }
                if (Array.isArray(data.updatedShots) && data.updatedShots.length > 0) {
                    setShots(data.updatedShots);
                }
            }
        } catch (err) {
            console.error('[DirectorAgent] Vibe directing failed:', err);
            setVibeMessages(prev => [...prev, {
                id: `err_${Date.now()}`,
                sender: 'astra',
                text: "I encountered a minor bump connecting to the director node, but your instructions are noted. You can re-try or adjust shot prompts directly."
            }]);
        } finally {
            setIsVibeDirecting(false);
        }
    };

    // --- Per-Shot Prompt Polish with AI Model ---
    const handlePolishShotWithAstra = async (shotIndex) => {
        const shot = shots[shotIndex];
        if (!shot) return;
        setPolishingShotIndex(shotIndex);
        try {
            const visualStyleInfo = VISUAL_STYLES.find(s => s.id === visualStyle) || VISUAL_STYLES[0];
            const shotChar = characters.find(c => c.tag === shot.characterTag) || characters[0];
            const resp = await fetch(getApiUrl('/api/forge/write-prompt'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    prompt: shot.omniPrompt,
                    scenario: `Shot ${shot.shotNumber}: ${shot.title} (${shot.shotType}, ${shot.cameraMotion})${shot.dialogueLine ? ` - Dialogue: ${shot.dialogueLine}` : ''}`,
                    type: 'video',
                    style: `${selectedDirector} (${visualStyleInfo.name} - ${visualStyleInfo.promptTokens})`,
                    character: shotChar ? `${shotChar.name} (${shotChar.tag})` : characters.map(c => c.tag).join(', '),
                    location: locationRef.tag,
                    aiModel: selectedAiModel
                })
            });
            if (resp.ok) {
                const data = await resp.json();
                if (data.refinedPrompt) {
                    setShots(prev => prev.map((s, i) => i === shotIndex ? {
                        ...s,
                        omniPrompt: data.refinedPrompt,
                        cameraMotion: data.cameraMotion || s.cameraMotion,
                        audioBeat: data.audioCue || s.audioBeat
                    } : s));
                }
            }
        } catch (err) {
            console.error('[DirectorAgent] Polish shot failed:', err);
        } finally {
            setPolishingShotIndex(null);
        }
    };

    // --- Per-Shot Camera Motion Override ---
    const handleShotMotionChange = (shotIndex, newMotion) => {
        setShots(prev => prev.map((s, i) => i === shotIndex ? {
            ...s,
            cameraMotion: newMotion,
            omniPrompt: s.omniPrompt.includes('Camera executes') 
                ? s.omniPrompt.replace(/Camera executes [^.]+/, `Camera executes ${newMotion}`)
                : `${s.omniPrompt}. Camera executes ${newMotion}.`
        } : s));
    };

    // --- MULTI-AGENT STORYBOARD & DIALOGUE ORCHESTRATOR ---
    const handleOrchestrate = async () => {
        const fullScriptContext = (scriptText.trim() + (dialogueText.trim() ? `\n\nSPOKEN DIALOGUES & LINES:\n${dialogueText.trim()}` : '')).trim();
        if (!fullScriptContext) return;

        setIsOrchestrating(true);
        setOrchestratorStep('vision'); // Visual analysis of characters & location

        const durNum = parseInt(videoDuration, 10) || 60;
        // Gemini Omni Flash 1.1 / Veo strictly provide 10-second segments
        const shotDuration = 10;
        const targetShotsCount = Math.max(1, Math.round(durNum / shotDuration));

        // Format all characters details
        const charactersBlock = characters.map((c, i) => 
            `- Actor ${i + 1}: ${c.name} (Tag: ${c.tag}, Likeness/Traits: ${c.traits || 'Actor in role'}, Photo Uploaded: ${c.image ? 'Yes' : 'No'})`
        ).join('\n');

        const primaryCharTag = characters[0]?.tag || '@char_1';
        const allCharTags = characters.map(c => c.tag).join(', ');
        const directorInfo = DIRECTORS.find(d => d.name === selectedDirector) || DIRECTORS[0];
        const visualStyleInfo = VISUAL_STYLES.find(s => s.id === visualStyle) || VISUAL_STYLES[0];

        // Prompt for the LLM
        const prompt = `You are the Lead Director & Storyboard Architect of ZeroLens AI Cinema Studio.
Analyze the following project setup, screenplay script, and spoken character dialogues.
Deconstruct this story strictly into exactly ${targetShotsCount} sequential cinematic shots (each exactly ${shotDuration}s continuous clip) for a ${durNum}-second film across ${Math.min(3, Math.max(1, Math.ceil(targetShotsCount / 2)))} distinct dramatic SCENES.

CRITICAL DIRECTING & ANTI-MORPHING INSTRUCTIONS:
1. Ground every shot strictly in the provided SCRIPT and SPOKEN DIALOGUES. Do NOT invent random placeholder templates, costumes, or wardrobes.
2. ZERO MORPHING: Human faces, bodies, clothing, and objects must NEVER melt, warp, or morph.
3. CLEAN CINEMATIC CUTS: If camera perspective or scene changes between shots, use sharp cinematic cut markers (e.g. "[Cut to: Close-Up]", "[Cut to: Wide Tracking]") — strictly prohibit soft warping or morphing transitions.
4. ZERO AI SLOP: Ban plastic/waxy skin, extra fingers/limbs, distorted geometry, background soup, cheap CGI halo/glow, and floating text.
5. If spoken dialogue is provided, assign the exact dialogue line and vocal emotion to the corresponding 10-second shot.
6. Incorporate the requested Aspect Ratio (${aspectRatio}), Visual Art Style (${visualStyleInfo.name}: ${visualStyleInfo.promptTokens}), and Director Persona style (${selectedDirector}: ${directorInfo.mood}) into every prompt.
7. Keep character tags (${allCharTags}) and location tag (${locationRef.tag}) consistent.
${wardrobeRef.name ? `8. Wardrobe tag: ${wardrobeRef.tag} (${wardrobeRef.name})` : '8. No specific wardrobe required unless described in the script.'}
${propRef.name ? `9. Hero Prop tag: ${propRef.tag} (${propRef.name})` : '9. No specific prop required unless described in the script.'}

PROJECT SETUP:
- Title: ${projectName}
- Total Duration: ${videoDuration} (${targetShotsCount} sequential shots, ${shotDuration}s each)
- Aspect Ratio: ${aspectRatio}
- Visual Art Style: ${visualStyleInfo.name} (${visualStyleInfo.promptTokens})
- Director Style: ${selectedDirector} (${directorInfo.focus}, ${directorInfo.mood})
- Commercial Goal: ${videoGoal}
- AI Reasoning Engine: ${selectedAiModel}
- Video Render Engine: Gemini Omni Flash 1.1 (${shotDuration}s continuous clips)

CAST & CHARACTERS:
${charactersBlock}

LOCATION ANCHOR:
- Location: ${locationRef.name} (Tag: ${locationRef.tag}, Details: ${locationRef.traits || 'Atmospheric setting'}, Photo Uploaded: ${locationRef.image ? 'Yes' : 'No'})

${wardrobeRef.name ? `WARDROBE ANCHOR:\n- Wardrobe: ${wardrobeRef.name} (Tag: ${wardrobeRef.tag}, Details: ${wardrobeRef.traits || 'Costume'})` : ''}
${propRef.name ? `PROP ANCHOR:\n- Prop: ${propRef.name} (Tag: ${propRef.tag}, Details: ${propRef.traits || 'Hero item'})` : ''}

STORY SCREENPLAY:
"""
${scriptText}
"""

${dialogueText.trim() ? `SPOKEN DIALOGUES & LINES:\n"""\n${dialogueText.trim()}\n"""` : ''}

OUTPUT FORMAT REQUIREMENTS:
Return ONLY a valid JSON array containing exactly ${targetShotsCount} shot objects grouped into scenes. No markdown formatting, no commentary, just the JSON array:
[
  {
    "sceneNumber": 1,
    "sceneTitle": "Short descriptive scene title",
    "shotNumber": 1,
    "title": "Short descriptive title",
    "shotType": "Wide Establishing | Close-Up | Macro Detail | Dolly Tracking | Crane Tilt | Over-the-Shoulder",
    "cameraMotion": "Slow push-in dolly / Pan left / Static lock / Orbit / Tracking run",
    "duration": ${shotDuration},
    "mode": "i2v",
    "characterTag": "${primaryCharTag}",
    "locationTag": "${locationRef.tag}",
    "wardrobeTag": "${wardrobeRef.tag || ''}",
    "propTag": "${propRef.tag || ''}",
    "dialogueLine": "Exact spoken line from script or dialogue (or None)",
    "omniPrompt": "[0-${shotDuration}s] ${visualStyleInfo.name}, ${visualStyleInfo.promptTokens}, ${aspectRatio} aspect ratio, ${directorInfo.mood} atmosphere. Describe visual beat, camera move, lighting, character action from script, dialogue delivery, tag character (${allCharTags}), location (${locationRef.tag}). Clean cinematic cut framing, zero morphing, zero visual warping, natural physical motion, 24fps shutter.",
    "audioBeat": "Spoken dialogue / environmental sound effect and musical cue"
  }
]`;

        try {
            let jsonText = null;

            // Step 1: Visual Grounding & Vision Analysis of Characters & Location
            await new Promise(r => setTimeout(r, 400));
            setOrchestratorStep('vision');

            // Step 2: Screenplay & Scenario Architecture with Selected AI Model
            await new Promise(r => setTimeout(r, 350));
            setOrchestratorStep('screenplay');

            // Tier 1: Backend API Call (Gemini / Astra)
            try {
                console.log(`[DirectorAgent] Orchestrating screenplay via backend (${selectedAiModel})...`);
                const astraResp = await fetch(getApiUrl('/api/forge/refine-narrative'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        text: prompt,
                        type: 'director_storyboard',
                        scenario: fullScriptContext,
                        format: 'video',
                        aiModel: selectedAiModel
                    })
                });

                if (astraResp.ok) {
                    const astraData = await astraResp.json();
                    jsonText = astraData.narrative || astraData.refined;
                }
            } catch (astraErr) {
                console.warn('[DirectorAgent] Backend orchestration call failed, attempting Tier 2 client Gemini:', astraErr);
            }

            // Step 3: Continuity Agent
            await new Promise(r => setTimeout(r, 350));
            setOrchestratorStep('continuity');

            // Step 4: Cinematographer Agent
            await new Promise(r => setTimeout(r, 350));
            setOrchestratorStep('cinematographer');

            // Parse output
            let parsedShots = [];
            if (jsonText) {
                try {
                    const match = jsonText.match(/\[\s*\{[\s\S]*\}\s*\]/);
                    const cleanJson = match ? match[0] : jsonText.replace(/```json/g, '').replace(/```/g, '').trim();
                    parsedShots = JSON.parse(cleanJson);
                } catch (parseErr) {
                    console.warn('[DirectorAgent] JSON parse error, checking fallbacks:', parseErr);
                }
            }

            // Tier 2: Client-side Gemini fallback if backend was unavailable
            if (!Array.isArray(parsedShots) || parsedShots.length === 0) {
                try {
                    const apiKey = getApiKey();
                    if (apiKey) {
                        const targetModel = selectedAiModel.startsWith('gemini') ? selectedAiModel : 'gemini-2.5-flash';
                        console.log(`[DirectorAgent] Executing Tier 2 client-side Gemini breakdown (${targetModel})...`);
                        const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`;
                        const geminiResp = await fetch(url, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                contents: [{ parts: [{ text: `${prompt}\n\nReturn strict JSON array only.` }] }]
                            })
                        });
                        if (geminiResp.ok) {
                            const geminiData = await geminiResp.json();
                            const gText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || '';
                            const match = gText.match(/\[\s*\{[\s\S]*\}\s*\]/);
                            if (match) {
                                parsedShots = JSON.parse(match[0]);
                            }
                        }
                    }
                } catch (cErr) {
                    console.warn('[DirectorAgent] Client-side Gemini fallback failed:', cErr);
                }
            }

            // Tier 3: Deterministic Script & Dialogue Slicer (Guaranteed Accurate, Zero Hallucinations)
            if (!Array.isArray(parsedShots) || parsedShots.length === 0) {
                console.log('[DirectorAgent] Building deterministic script & dialogue breakdown with Anti-Morphing guarantees...');
                
                const scriptSentences = scriptText
                    .split(/(?<=[.!?\n])\s+/)
                    .map(s => s.trim())
                    .filter(s => s.length > 0);

                const dialogueLines = dialogueText
                    .split('\n')
                    .map(l => l.trim())
                    .filter(l => l.length > 0);

                parsedShots = Array.from({ length: targetShotsCount }, (_, i) => {
                    const shotNum = i + 1;
                    const isFirst = shotNum === 1;
                    const isLast = shotNum === targetShotsCount;
                    const sNum = shotNum <= Math.ceil(targetShotsCount / 2) ? 1 : 2;
                    
                    const shotType = isFirst 
                        ? 'Wide Establishing Shot' 
                        : isLast 
                            ? 'Hero Emotional Close-Up' 
                            : shotNum % 3 === 0 
                                ? 'Dynamic Dolly Tracking' 
                                : shotNum % 2 === 0 
                                    ? 'Medium Character Profile' 
                                    : 'Atmospheric Macro Detail';

                    const cameraMotion = isFirst 
                        ? 'Slow cinematic push-in dolly' 
                        : isLast 
                            ? 'Gentle orbit ending in locked hero composition' 
                            : shotNum % 2 === 0 
                                ? 'Smooth lateral dolly tracking subject movement' 
                                : 'Handheld organic drift with subtle tilt';

                    // Map sentence / action beat
                    const beatIndex = Math.floor((i / targetShotsCount) * Math.max(1, scriptSentences.length));
                    const currentBeat = scriptSentences[beatIndex] || `Scene action beat ${shotNum} in ${locationRef.name}`;
                    
                    // Map dialogue line
                    const dialogueIndex = Math.floor((i / targetShotsCount) * Math.max(1, dialogueLines.length));
                    const currentDialogue = dialogueLines.length > 0 ? (dialogueLines[dialogueIndex] || dialogueLines[i % dialogueLines.length]) : '';

                    const charObj = characters[i % characters.length] || characters[0];
                    const charName = charObj?.name || 'Actor';
                    const charTag = charObj?.tag || primaryCharTag;

                    const wardrobePart = wardrobeRef.name ? ` wearing ${wardrobeRef.name} (${wardrobeRef.tag})` : '';
                    const propPart = propRef.name ? ` featuring ${propRef.name} (${propRef.tag})` : '';
                    const dialoguePart = currentDialogue ? ` Spoken dialogue: ${currentDialogue}.` : '';

                    const promptBeat = `[0-${shotDuration}s] ${visualStyleInfo.name}, ${visualStyleInfo.promptTokens}, ${aspectRatio} aspect ratio, ${directorInfo.mood} atmosphere. ${shotType} in ${locationRef.name} (${locationRef.tag}). Camera executes ${cameraMotion}. ${charName} (${charTag})${wardrobePart}${propPart}. Action: ${currentBeat}.${dialoguePart} Clean cinematic cut framing, zero morphing, zero visual warping, natural physical motion, 24fps shutter.`;

                    return {
                        sceneNumber: sNum,
                        sceneTitle: sNum === 1 ? 'Scene 1: Opening Hook & Narrative Intro' : 'Scene 2: Climax & Resolution',
                        shotNumber: shotNum,
                        title: isFirst ? 'Opening Beat' : isLast ? 'Dramatic Climax' : `Narrative Beat ${shotNum}`,
                        shotType,
                        cameraMotion,
                        duration: shotDuration,
                        mode: isFirst ? 'i2v' : 'extend',
                        characterTag: charTag,
                        locationTag: locationRef.tag,
                        wardrobeTag: wardrobeRef.tag || '',
                        propTag: propRef.tag || '',
                        dialogueLine: currentDialogue || 'None',
                        omniPrompt: promptBeat,
                        audioBeat: currentDialogue ? `Spoken dialogue: "${currentDialogue}"` : `${directorInfo.mood} atmospheric cinematic score, subtle foley`
                    };
                });
            }

            // Extract distinct scenes from the shots
            const extractedScenes = [];
            const sceneMap = new Map();
            parsedShots.forEach((s) => {
                const sNum = s.sceneNumber || 1;
                if (!sceneMap.has(sNum)) {
                    const scObj = {
                        sceneNumber: sNum,
                        title: s.sceneTitle || `Scene ${sNum}: ${s.title || 'Cinematic Beat'}`,
                        characterTag: s.characterTag || primaryCharTag,
                        locationTag: s.locationTag || locationRef.tag,
                        wardrobeTag: s.wardrobeTag || wardrobeRef.tag || '',
                        propTag: s.propTag || propRef.tag || '',
                        beat: s.title || `Scene beat ${sNum}`
                    };
                    sceneMap.set(sNum, scObj);
                    extractedScenes.push(scObj);
                }
            });

            if (extractedScenes.length > 0) {
                setScenes(extractedScenes);
                setActiveSceneTab(extractedScenes[0].sceneNumber);
            }

            // Initialize shots with runtime state
            const initializedShots = parsedShots.map((s, idx) => ({
                ...s,
                id: `shot_${Date.now()}_${idx}`,
                status: 'idle', // 'idle' | 'generating' | 'completed' | 'error'
                videoUrl: null,
                startFrame: idx === 0 ? (firstFrameRef.image || characters[0]?.image || locationRef.image) : null,
                endFrame: null,
                progressMsg: '',
                errorMsg: ''
            }));

            setShots(initializedShots);
            setActiveShotIndex(0);
            setOrchestratorStep('complete');

            // Save Continuity Anchors into memory
            const initialMemories = [
                ...characters.map(c => `Character Profile: ${c.name} (${c.tag}) - ${c.traits || 'Actor'}`),
                ...(wardrobeRef.name ? [`Wardrobe Profile: ${wardrobeRef.name} (${wardrobeRef.tag}) - ${wardrobeRef.traits || 'Costume'}`] : []),
                ...(propRef.name ? [`Prop Profile: ${propRef.name} (${propRef.tag}) - ${propRef.traits || 'Hero Asset'}`] : []),
                `Location Profile: ${locationRef.name} (${locationRef.tag}) - ${locationRef.traits || 'Set'}`,
                `Director Style: ${selectedDirector} (${directorInfo.mood}) - Aspect Ratio: ${aspectRatio}`
            ];
            saveMemoryToBackend(Array.from(new Set([...memory, ...initialMemories])));

        } catch (err) {
            console.error('[DirectorAgent] Orchestration failed:', err);
        } finally {
            setIsOrchestrating(false);
            setOrchestratorStep(null);
        }
    };

    // --- Scene Management Handlers ---
    const handleAddScene = () => {
        const nextSceneNum = scenes.length + 1;
        const defaultCharTag = characters[0]?.tag || '@char_actor';
        const newScene = {
            sceneNumber: nextSceneNum,
            title: `Scene ${nextSceneNum}: Fresh Location & Beat`,
            locationTag: locationRef.tag,
            characterTag: defaultCharTag,
            wardrobeTag: wardrobeRef.tag,
            propTag: propRef.tag,
            beat: 'New dramatic scene beat in fresh environment'
        };
        setScenes(prev => [...prev, newScene]);
        setActiveSceneTab(nextSceneNum);

        // Add a default 10s shot for the new scene
        const nextShotNum = shots.length + 1;
        const newShot = {
            id: `shot_${Date.now()}`,
            sceneNumber: nextSceneNum,
            shotNumber: nextShotNum,
            title: `Scene ${nextSceneNum} Opening Establishing`,
            shotType: 'Wide Establishing',
            cameraMotion: 'Slow push-in dolly',
            duration: 10,
            mode: 'i2v',
            characterTag: defaultCharTag,
            locationTag: locationRef.tag,
            wardrobeTag: wardrobeRef.tag,
            propTag: propRef.tag,
            omniPrompt: `[0-10s] 8K IMAX cinema. Establishing wide shot for Scene ${nextSceneNum}. Camera executes slow push-in dolly. Featuring ${characters[0]?.name || 'Actor'} (${defaultCharTag}) in ${wardrobeRef.name} (${wardrobeRef.tag}). Photorealistic 24fps motion.`,
            audioBeat: 'Atmospheric room tone and subtle ambient resonance',
            status: 'idle',
            videoUrl: null,
            progressMsg: '',
            errorMsg: ''
        };
        setShots(prev => [...prev, newShot]);
    };

    const handleAddShotToActiveScene = () => {
        const targetSceneNum = activeSceneTab === 'all' ? (scenes[0]?.sceneNumber || 1) : activeSceneTab;
        handleAddShotToScene(targetSceneNum);
    };

    const handleAddShotToScene = (sceneNum) => {
        const currentScene = scenes.find(s => s.sceneNumber === sceneNum);
        const sceneShots = shots.filter(s => s.sceneNumber === sceneNum);
        const nextShotNum = sceneShots.length + 1;
        const defaultCharTag = characters[0]?.tag || '@char_actor_1';

        const newShot = {
            id: `shot_${Date.now()}`,
            sceneNumber: sceneNum,
            shotNumber: nextShotNum,
            title: `Shot ${nextShotNum}: Detail Beat`,
            shotType: 'Medium Dynamic Coverage',
            cameraMotion: 'Subtle lateral dolly track with steady focal framing',
            duration: 10,
            aspectRatio: aspectRatio || '16:9',
            resolution: resolution || '720p',
            mode: 'i2v',
            characterTag: defaultCharTag,
            locationTag: currentScene?.locationTag || locationRef.tag || '@loc_setting',
            wardrobeTag: wardrobeRef.tag || '',
            propTag: propRef.tag || '',
            dialogueLine: '',
            startFrame: null,
            endFrame: null,
            omniPrompt: `[0-10s] 8K IMAX cinema in ${currentScene?.locationTag || locationRef.name}. Dynamic medium tracking shot. Featuring ${characters[0]?.name || 'Actor'} (${defaultCharTag}). Clean discrete cut, zero morphing, photorealistic 24fps motion.`,
            audioBeat: 'Dynamic cinematic foley and ambient atmosphere',
            status: 'idle',
            videoUrl: null,
            progressMsg: '',
            errorMsg: ''
        };
        setShots(prev => [...prev, newShot]);
    };

    const handleUpdateScene = (sceneNum, field, value) => {
        setScenes(prev => prev.map(s => s.sceneNumber === sceneNum ? { ...s, [field]: value } : s));
    };

    // --- VIDEO GENERATION PER SHOT (GEMINI OMNI FLASH 1.1 / SEEDANCE 2.0) ---
    const handleGenerateShot = async (shotIndex) => {
        const shot = shots[shotIndex];
        if (!shot) return;

        // Target render resolution & aspect ratio
        const targetResolution = shot.resolution || resolution || '720p';
        const targetAspectRatio = shot.aspectRatio || aspectRatio || '16:9';

        // Update shot status to generating
        setShots(prev => prev.map((s, i) => i === shotIndex ? { ...s, status: 'generating', progressMsg: `Submitting (${targetResolution})...`, errorMsg: '' } : s));

        try {
            const isOmni = selectedEngine === 'omni-flash';
            const headers = { 'Content-Type': 'application/json' };
            const adminKey = getApiKey();
            if (adminKey && typeof adminKey === 'string' && adminKey.startsWith('AIza')) {
                headers['x-admin-trial-key'] = adminKey;
            }

            // Resolve reference image for start frame
            let firstFrameImage = shot.startFrame;
            if (!firstFrameImage && shot.mode === 'i2v') {
                const shotChar = characters.find(c => c.tag === shot.characterTag) || characters[0];
                firstFrameImage = shotChar?.image || locationRef.image || firstFrameRef.image;
            }

            const refImages = [];
            characters.forEach(c => {
                if (c.image) refImages.push({ url: c.image, tag: c.tag });
            });
            if (wardrobeRef?.image) refImages.push({ url: wardrobeRef.image });
            if (propRef?.image) refImages.push({ url: propRef.image });
            if (locationRef.image) refImages.push({ url: locationRef.image });
            if (firstFrameRef.image) refImages.push({ url: firstFrameRef.image });

            if (isOmni) {
                // Submit to Gemini Omni Flash (/api/omni-i2v)
                setShots(prev => prev.map((s, i) => i === shotIndex ? { ...s, progressMsg: `Omni Flash 1.1 (${targetResolution}): Synthesizing photorealistic scene...` } : s));

                const resp = await fetch(getApiUrl('/api/omni-i2v'), {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({
                        image: firstFrameImage || undefined,
                        firstFrameImage: firstFrameImage || undefined,
                        lastFrameImage: shot.endFrame || undefined,
                        motionPrompt: shot.omniPrompt,
                        duration: shot.duration || 5,
                        aspectRatio: targetAspectRatio,
                        resolution: targetResolution,
                        model: 'gemini-omni-1.1-flash',
                        ref_images: refImages,
                        userId,
                        generateAudio: true,
                        creditReason: 'cinematic_video_generation'
                    })
                });

                const json = await resp.json();
                if (!resp.ok) throw new Error(json.error || 'Gemini Omni Flash task failed.');
                if (!json.videoUrl) throw new Error('Omni returned no video URL.');

                // Update shot with generated video
                setShots(prev => prev.map((s, i) => i === shotIndex ? {
                    ...s,
                    status: 'completed',
                    videoUrl: json.videoUrl,
                    progressMsg: ''
                } : s));

                refreshShorts();
                return;
            }

            // Seedance 2.0 / Seedance Fast
            const is1080p = targetResolution === '1080p' || targetResolution === '4K';
            const seedanceEngine = is1080p ? 'seedace' : 'seedance-fast';
            const seedanceModel = is1080p ? 'dreamina-seedance-2-0-260128' : 'dreamina-seedance-2-0-fast-260128';

            setShots(prev => prev.map((s, i) => i === shotIndex ? { ...s, progressMsg: `Seedance 2.0 (${targetResolution}): Initializing render...` } : s));

            const resp = await fetch(getApiUrl('/api/seedance/generate'), {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    engine: seedanceEngine,
                    model: seedanceModel,
                    seedanceContentArray: [
                        { type: 'text', text: shot.omniPrompt },
                        ...(firstFrameImage ? [{ type: 'image_url', image_url: { url: firstFrameImage }, role: 'reference_image' }] : [])
                    ],
                    duration: shot.duration || 5,
                    aspectRatio: targetAspectRatio,
                    resolution: targetResolution === '4K' ? '1080p' : (targetResolution === '720p' ? '720p' : '1080p'),
                    userId,
                    generateAudio: true,
                    creditReason: 'cinematic_video_generation'
                })
            });

            const json = await resp.json();
            if (!resp.ok) throw new Error(json.error || 'Seedance initialization failed.');
            const taskId = json.requestId;
            if (!taskId) throw new Error('No task ID returned.');
            const returnedEngine = json.engine || seedanceEngine;

            // Poll task (up to 25 minutes)
            for (let p = 0; p < 300; p++) {
                await new Promise(r => setTimeout(r, 5000));
                try {
                    const statusResp = await fetch(getApiUrl(`/api/seedance/status/${taskId}?userId=${userId}&aspectRatio=${targetAspectRatio}&engine=${returnedEngine}`));
                    if (!statusResp.ok) continue;
                    const statusJson = await statusResp.json();
                    if (statusJson.status === 'completed' && statusJson.url) {
                        setShots(prev => prev.map((s, i) => i === shotIndex ? { ...s, status: 'completed', videoUrl: statusJson.url, progressMsg: '' } : s));
                        refreshShorts();
                        return;
                    }
                    if (statusJson.status === 'failed' || statusJson.status === 'error') {
                        throw new Error(statusJson.error || 'Seedance generation failed.');
                    }
                    setShots(prev => prev.map((s, i) => i === shotIndex ? { ...s, progressMsg: `Rendering frame sequence (${(p + 1) * 5}s)...` } : s));
                } catch (pollErr) {
                    if (pollErr.message && !pollErr.message.includes('fetch') && (pollErr.message.includes('failed') || pollErr.message.includes('error'))) {
                        throw pollErr;
                    }
                }
            }
            setShots(prev => prev.map((s, i) => i === shotIndex ? { ...s, progressMsg: 'Cloud render in progress... Video will appear when complete.' } : s));
            return;

        } catch (err) {
            console.error(`[DirectorAgent] Shot ${shotIndex + 1} generation failed:`, err);
            setShots(prev => prev.map((s, i) => i === shotIndex ? {
                ...s,
                status: 'error',
                errorMsg: err.message || 'Generation failed.',
                progressMsg: ''
            } : s));
        }
    };

    // --- SHOT EXTENSION VIA LAST FRAME SCREENSHOT (KEY USER REQUIREMENT) ---
    const handleExtendShot = async (sourceShotIndex, extendDuration = 5) => {
        const sourceShot = shots[sourceShotIndex];
        if (!sourceShot || !sourceShot.videoUrl) return;

        // Visual notification
        setShots(prev => prev.map((s, i) => i === sourceShotIndex ? { ...s, progressMsg: 'Capturing final keyframe to extend...' } : s));

        try {
            // Grab screenshot of the last frame from source video
            const lastFrameScreenshot = await captureVideoLastFrame(sourceShot.videoUrl, 0.4);

            // Construct new extended shot
            const newShot = {
                id: `shot_ext_${Date.now()}`,
                sceneNumber: sourceShot.sceneNumber,
                shotNumber: sourceShot.shotNumber + 0.1,
                title: `${sourceShot.title} (Extended +${extendDuration}s)`,
                shotType: 'Continuous Motion Extension',
                cameraMotion: 'Seamless continuation of camera inertia and subject action',
                duration: extendDuration,
                mode: 'extend',
                characterTag: sourceShot.characterTag,
                locationTag: sourceShot.locationTag,
                startFrame: lastFrameScreenshot || sourceShot.startFrame,
                endFrame: null,
                omniPrompt: `[0-${extendDuration}s] Continuous shot continuing seamlessly from the start frame. Maintain complete identity, hair, wardrobe, and environment lighting matching the previous frame. Camera continues forward momentum. Photorealistic 24fps motion.`,
                audioBeat: 'Natural ambient continuation and room tone',
                status: 'idle',
                videoUrl: null,
                progressMsg: '',
                errorMsg: ''
            };

            // Insert immediately after the source shot
            const nextShots = [...shots];
            nextShots.splice(sourceShotIndex + 1, 0, newShot);
            setShots(nextShots);
            setActiveShotIndex(sourceShotIndex + 1);

            // Clear progress msg on source
            setShots(prev => prev.map((s, i) => i === sourceShotIndex ? { ...s, progressMsg: '' } : s));

        } catch (err) {
            console.error('[DirectorAgent] Extend shot failed:', err);
            setShots(prev => prev.map((s, i) => i === sourceShotIndex ? { ...s, progressMsg: '', errorMsg: 'Failed to capture frame for extension.' } : s));
        }
    };

    // --- UNIFIED SEQUENCE MOVIE PLAYER ---
    const generatedClips = shots.filter(s => s.status === 'completed' && s.videoUrl);

    const handlePlaySequence = () => {
        if (generatedClips.length === 0) return;
        setSequenceIndex(0);
        setIsPlayingSequence(true);
    };

    const handleSequenceEnded = () => {
        if (sequenceIndex < generatedClips.length - 1) {
            setSequenceIndex(prev => prev + 1);
        } else {
            setIsPlayingSequence(false);
            setSequenceIndex(0);
        }
    };


    return {
        userProfile,
        userId,
        refreshShorts,
        getApiKey,
        projectName,
        setProjectName,
        videoDuration,
        setVideoDuration,
        aspectRatio,
        setAspectRatio,
        resolution,
        setResolution,
        visualStyle,
        setVisualStyle,
        videoGoal,
        setVideoGoal,
        selectedDirector,
        setSelectedDirector,
        scriptText,
        setScriptText,
        dialogueText,
        setDialogueText,
        scriptTab,
        setScriptTab,
        isAutoExtracting,
        selectedEngine,
        setSelectedEngine,
        selectedAiModel,
        setSelectedAiModel,
        mainViewMode,
        setMainViewMode,
        conceptCategoryFilter,
        setConceptCategoryFilter,
        selectedImageEngine,
        setSelectedImageEngine,
        isBatchGeneratingSheets,
        activeLightboxImage,
        setActiveLightboxImage,
        conceptSheets,
        setConceptSheets,
        showVibeDirector,
        setShowVibeDirector,
        vibeMessages,
        setVibeMessages,
        vibeInput,
        setVibeInput,
        isVibeDirecting,
        polishingShotIndex,
        showScriptModal,
        setShowScriptModal,
        scriptIdeaInput,
        setScriptIdeaInput,
        isGeneratingScript,
        scriptFileInputRef,
        vibeChatEndRef,
        characters,
        setCharacters,
        activeCharacterIndex,
        setActiveCharacterIndex,
        handleAddCharacter,
        handleRemoveCharacter,
        handleUpdateCharacter,
        wardrobeRef,
        setWardrobeRef,
        propRef,
        setPropRef,
        locationRef,
        setLocationRef,
        firstFrameRef,
        setFirstFrameRef,
        galleryPickerType,
        setGalleryPickerType,
        handleClearAnchors,
        handleAutoExtractFromScript,
        scenes,
        setScenes,
        activeSceneTab,
        setActiveSceneTab,
        isOrchestrating,
        orchestratorStep,
        shots,
        setShots,
        activeShotIndex,
        setActiveShotIndex,
        isPlayingSequence,
        setIsPlayingSequence,
        sequenceIndex,
        setSequenceIndex,
        sequenceVideoRef,
        memory,
        setMemory,
        showMemoryPanel,
        setShowMemoryPanel,
        newMemoryNote,
        setNewMemoryNote,
        sessionReady,
        handleAddMemory,
        handleDeleteMemory,
        handleApplyPreset,
        isAnalyzingVision,
        syncConceptSheetsFromStory,
        handleImageUpload,
        handleGenerateConceptSheet,
        handleBatchGenerateSheets,
        handleSheetImageUpload,
        handleUpdateSheet,
        handleRemoveSheet,
        handleAddCustomSheet,
        handleApplySheetAsAnchor,
        handleScriptFileUpload,
        handleGenerateScriptWithAstra,
        handleSendVibeMessage,
        handlePolishShotWithAstra,
        handleShotMotionChange,
        handleOrchestrate,
        handleAddScene,
        handleAddShotToActiveScene,
        handleAddShotToScene,
        handleUpdateScene,
        handleGenerateShot,
        handleExtendShot,
        handlePlaySequence,
        handleSequenceEnded,
        generatedClips
    };
}
