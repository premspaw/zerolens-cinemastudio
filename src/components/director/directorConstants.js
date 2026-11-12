import { resolveUrl } from '../../config/apiConfig';

export const HERMES_API = 'http://localhost:8642';

// Supported Director Personas
export const DIRECTORS = [
    { name: 'Christopher Nolan', focus: 'Structure & Scale', mood: 'Epic, Practical, Grand' },
    { name: 'Denis Villeneuve', focus: 'Atmosphere & Minimalism', mood: 'Monumental, Brutalist, Serene' },
    { name: 'David Fincher', focus: 'Precision & Low-Key', mood: 'Clinical, Calculated, High Contrast' },
    { name: 'Roger Deakins', focus: 'Natural Light & Composition', mood: 'Organic, Soft Golden, Realistic' },
    { name: 'Wong Kar-wai', focus: 'Color & Melancholy', mood: 'Step-printed, Saturated, Romantic' },
];

// Visual Art & Film Aesthetic Presets
export const VISUAL_STYLES = [
    {
        id: 'ultra-realistic',
        name: 'Ultra Realistic',
        badge: '8K IMAX RAW',
        icon: '📸',
        desc: 'Hyper-detailed 8K ultra realistic, natural skin pores, IMAX 70mm lens, authentic lighting',
        promptTokens: '8K ultra-realistic photograph, IMAX 70mm lens, authentic skin texture with microscopic pores, natural volumetric lighting, cinematic depth of field, RAW uncompressed clarity, zero AI plastic smoothing, hyper-detailed optical fidelity'
    },
    {
        id: 'photorealistic',
        name: 'Photorealistic Cinema',
        badge: 'Arri Alexa 35',
        icon: '🎬',
        desc: 'ARRI Alexa 35 cinema camera, Master Prime lenses, naturalistic cinematic lighting',
        promptTokens: 'Photorealistic cinematic feature film, shot on ARRI Alexa 35 with Master Prime lenses, organic film grain, naturalistic lighting ratios, authentic color science, 24fps motion cadence, lifelike human features'
    },
    {
        id: 'cinematic-film',
        name: '35mm Vintage Film',
        badge: 'Kodak Vision3',
        icon: '🎞️',
        desc: '35mm anamorphic film, Kodak Vision3 500T, subtle halation, warm analog grain',
        promptTokens: '35mm anamorphic film, Kodak Vision3 500T 5219 film stock, subtle halation around highlights, gentle film gate weave, warm rich shadows, authentic analog grain texture, Panavision C-series lenses'
    },
    {
        id: 'anime-2d',
        name: 'Anime 2D',
        badge: 'Studio Ghibli',
        icon: '🌸',
        desc: 'Hand-drawn Japanese anime, Makoto Shinkai / Studio Ghibli, luminous watercolor backgrounds',
        promptTokens: 'Hand-drawn Japanese anime aesthetic, Studio Ghibli and Makoto Shinkai visual style, luminous painterly skies, delicate linework, vibrant watercolor atmospheric backgrounds, emotional anime lighting'
    },
    {
        id: 'anime-3d',
        name: 'Anime 3D / CGI',
        badge: 'Arcane & Octane',
        icon: '⚡',
        desc: 'Stylized 3D anime CGI, Arcane / Spider-Verse cel-shading, dynamic octane render',
        promptTokens: 'Stylized 3D anime CGI, Arcane League of Legends and Spider-Verse aesthetic, hand-painted texture mapping over 3D models, dynamic cel-shading, high-energy lighting accents, octane render'
    },
    {
        id: 'cyberpunk',
        name: 'Cyberpunk & Neon',
        badge: 'Blade Runner',
        icon: '🌆',
        desc: 'Cyberpunk neon aesthetic, wet reflective asphalt, volumetric haze, futuristic tech',
        promptTokens: 'Cyberpunk neon aesthetic, Blade Runner 2049 visual style, wet reflective asphalt, volumetric atmospheric fog, vibrant cyan and magenta holographic glow, high-tech dystopian urban architecture'
    },
    {
        id: 'claymation',
        name: 'Claymation / Stop Motion',
        badge: 'Aardman & Laika',
        icon: '🏺',
        desc: 'Handmade plasticine clay, artisan fingerprint textures, tactile stop-motion lighting',
        promptTokens: 'Authentic handmade claymation stop-motion animation, plasticine clay surface textures with visible artisan fingerprint indentations, miniature studio lighting, 12fps tactile physical stop-motion charm, Laika studio aesthetic'
    },
    {
        id: 'pixar-3d',
        name: 'Cartoon / Pixar 3D',
        badge: 'Pixar & Disney',
        icon: '🧸',
        desc: 'Pixar / Disney 3D animation, expressive cartoon proportions, subsurface scattering, vibrant',
        promptTokens: 'Pixar Disney 3D animation style, expressive cartoon facial anatomy, subsurface scattering skin and fur, glossy vibrant lighting, charming tactile materials, Renderman studio quality'
    },
    {
        id: 'dark-fantasy',
        name: 'Dark Fantasy / Gothic',
        badge: 'Elden Ring',
        icon: '🗡️',
        desc: 'Gothic dark fantasy, Guillermo del Toro / Elden Ring mood, dramatic chiaroscuro',
        promptTokens: 'Dark fantasy gothic aesthetic, Guillermo del Toro and Elden Ring mood, dramatic chiaroscuro lighting, brooding mist, ornate baroque armor and stonework, oil painting texture, rich muted earth tones'
    },
    {
        id: 'retro-synthwave',
        name: 'Retro Synthwave 80s',
        badge: 'VHS Analog',
        icon: '📼',
        desc: '1980s retro synthwave, scanlines, analog VHS distortion, magenta/cyan laser glow',
        promptTokens: '1980s retro synthwave aesthetic, CRT scanlines, subtle analog VHS chromatic aberration, neon wireframe grids, sunset laser beams, Outrun aesthetic, nostalgic magenta glow'
    },
    {
        id: 'vintage-film',
        name: '1970s Technicolor',
        badge: 'Vintage 70s',
        icon: '🌻',
        desc: '1970s Technicolor cinema, warm amber hues, retro Panavision flare, nostalgic grain',
        promptTokens: '1970s Technicolor vintage cinema, warm saturated hues, golden brown and amber palettes, classic Panavision flare, retro wardrobe styling, authentic nostalgic film patina'
    },
    {
        id: 'minimalist-editorial',
        name: 'Minimalist Editorial',
        badge: 'Vogue & Luxury',
        icon: '🏛️',
        desc: 'Vogue high-fashion editorial, clean brutalist geometry, high-contrast studio softbox',
        promptTokens: 'Minimalist high-fashion editorial, clean brutalist architectural composition, stark negative space, high-contrast studio softbox lighting, monochromatic luxury palette, crisp geometric silhouettes'
    },
    {
        id: 'watercolor',
        name: 'Watercolor & Ink',
        badge: 'Traditional Art',
        icon: '🎨',
        desc: 'Expressive watercolor & sumi-e ink wash, textured cotton paper, soft pigment bleed',
        promptTokens: 'Expressive traditional watercolor and Japanese sumi-e ink wash, wet-on-wet pigment bleeding, textured cold-press cotton paper, soft ethereal color transitions, fine calligraphic line accents'
    },
    {
        id: 'comic-noir',
        name: 'Graphic Novel Noir',
        badge: 'Sin City Noir',
        icon: '🦇',
        desc: 'High-contrast graphic novel noir, Frank Miller Sin City, deep inky shadows, stark white',
        promptTokens: 'High-contrast graphic novel noir, Frank Miller Sin City style, deep inky black shadows, sharp stark white highlights, selective single-color accents, gritty cross-hatch ink details'
    }
];

// AI Story & Director Intelligence Reasoning Engines
export const AI_DIRECTOR_MODELS = [
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', badge: 'Ultra Fast & Sharp', provider: 'Google', desc: 'Next-gen multimodal reasoning, zero lag, precise script breakdown' },
    { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro', badge: 'Deep Narrative', provider: 'Google', desc: 'Complex storytelling, subtext, high cinematic intelligence' },
    { id: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash', badge: 'Fast & Reliable', provider: 'Google', desc: 'Solid multimodal speed and structured JSON output' },
    { id: 'gpt-6-astra', name: 'Astra AI Director', badge: 'ChatGPT 6 Cinema', provider: 'Astra Neural', desc: 'Experiential Labs flagship director agent with autonomous memory' },
    { id: 'gpt-4o', name: 'OpenAI GPT-4o', badge: 'Omni Vision', provider: 'OpenAI', desc: 'High visual prompt refinement and dialogue rhythm' },
    { id: 'claude-3-5-sonnet', name: 'Claude 3.5 Sonnet', badge: 'Screenplay Master', provider: 'Anthropic', desc: 'Nuanced dialogue, pacing, and human character depth' },
];

export const COMMERCIAL_PRESETS = [
    {
        title: '60s Luxury Timepiece Ad',
        duration: '60 sec',
        aspectRatio: '16:9',
        visualStyle: 'ultra-realistic',
        goal: 'Commercial',
        charName: 'Alex Vance',
        locName: 'Rainy Tokyo Alley',
        wardrobeName: 'Cyber Black Trench Coat',
        wardrobeTraits: 'Tailored matte-black heavy cotton, high lapel, rain droplets on shoulders',
        propName: 'ChronoMaster Swiss Watch',
        propTraits: 'Brushed titanium case, emerald luminous dial, submerged in water',
        script: `A 60-second cinematic commercial for ChronoMaster Swiss watch.
Opening with macro detail of watch dial (@prop_chronomaster_swiss_watch) submerged in water, water drops beading on sapphire glass.
Cut to a sharp-dressed protagonist (@char_alex_vance) in trench coat (@wardrobe_cyber_black_trench_coat) walking through a rain-slicked Tokyo street (@loc_rainy_tokyo_alley).
He raises his wrist under glowing neon lights, checking the time. A subtle reflection in a puddle reveals a sleek sports car waiting.
Camera slowly pushes in as emerald luminous hands tick with absolute precision. Final hero product close-up.`
    },
    {
        title: '30s Cyberpunk Action Teaser',
        duration: '30 sec',
        aspectRatio: '16:9',
        visualStyle: 'cyberpunk',
        goal: 'Cinematic Movie',
        charName: 'Kaelen',
        locName: 'Neon Megacity Rooftop',
        wardrobeName: 'Tactical Leather Duster',
        wardrobeTraits: 'Dark distressed leather, reinforced shoulder armor, cybernetic seams',
        propName: 'Holo Wrist Gauntlet',
        propTraits: 'Emitting pulsating blue holographic data matrix in mid-air',
        script: `A 30-second teaser for a sci-fi thriller.
Establishing wide shot of neon skyscrapers in a foggy cyberpunk metropolis (@loc_neon_megacity_rooftop).
The camera swoops down to rooftop level where our protagonist (@char_kaelen) stands in a tactical duster (@wardrobe_tactical_leather_duster).
As sirens wail in the distance, he ignites his wrist device (@prop_holo_wrist_gauntlet).
Cut to intense close-up of his eyes reflecting blue holographic data. Camera orbits as high-speed drones pass overhead.`
    },
    {
        title: '30s Luxury Fragrance Commercial',
        duration: '30 sec',
        aspectRatio: '9:16',
        visualStyle: 'minimalist-editorial',
        goal: 'Commercial',
        charName: 'Elena Rostova',
        locName: 'Sunlit Minimalist Penthouse',
        wardrobeName: 'Silk Champagne Gown',
        wardrobeTraits: 'Flowing satin champagne silk, open back, catching golden warm light',
        propName: 'Crystal Aura Flacon',
        propTraits: 'Faceted prismatic crystal perfume bottle with golden mist diffuser',
        script: `A 30-second luxury fragrance commercial formatted for mobile reels.
Golden hour sunlight streaming through floor-to-ceiling windows in a minimalist modern penthouse (@loc_sunlit_minimalist_penthouse).
An elegant crystal perfume bottle (@prop_crystal_aura_flacon) on marble pedestal catching sunlight.
Protagonist (@char_elena_rostova) in champagne gown (@wardrobe_silk_champagne_gown) spritzes the mist in slow-motion, delicate droplets suspended in golden light.
Cinematic camera slow push-in with soft focus bokeh and ethereal light flare.`
    },
    {
        title: '15s High-Energy Tech Reveal',
        duration: '15 sec',
        aspectRatio: '16:9',
        visualStyle: 'ultra-realistic',
        goal: 'Commercial',
        charName: 'Dev',
        locName: 'Dark Infinity Studio',
        wardrobeName: 'Minimalist Matte Hoodie',
        wardrobeTraits: 'Seamless charcoal technical weave fabric with clean architectural lines',
        propName: 'Titanium Blade Laptop',
        propTraits: 'Ultra-thin matte titanium chassis with iridescent edge illumination',
        script: `A 15-second ultra-crisp hardware reveal.
Camera starts in complete blackness, suddenly edge rim light illuminates an ultra-thin matte titanium laptop (@prop_titanium_blade_laptop).
Protagonist (@char_dev) in matte hoodie (@wardrobe_minimalist_matte_hoodie) opens the screen with one finger. A burst of vibrant color waves emanates from the display.
Dynamic fast push-in to keyboard tactile motion, ending on hero angled silhouette.`
    }
];

// Helper to capture a screenshot/frame from a video element or video URL
export async function captureVideoLastFrame(videoSource, timeOffsetSeconds = 0.5) {
    return new Promise((resolve) => {
        try {
            if (videoSource instanceof HTMLVideoElement) {
                const canvas = document.createElement('canvas');
                canvas.width = videoSource.videoWidth || 1280;
                canvas.height = videoSource.videoHeight || 720;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(videoSource, 0, 0, canvas.width, canvas.height);
                try {
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
                    resolve(dataUrl);
                    return;
                } catch (canvasErr) {
                    console.warn('[FrameCapture] Canvas read error (CORS):', canvasErr);
                    resolve(videoSource.src || null);
                    return;
                }
            }

            if (typeof videoSource === 'string') {
                const video = document.createElement('video');
                video.crossOrigin = 'anonymous';
                video.src = resolveUrl(videoSource);
                video.muted = true;
                video.playsInline = true;

                video.onloadedmetadata = () => {
                    const seekTime = Math.max(0, (video.duration || 5) - timeOffsetSeconds);
                    video.currentTime = seekTime;
                };

                video.onseeked = () => {
                    try {
                        const canvas = document.createElement('canvas');
                        canvas.width = video.videoWidth || 1280;
                        canvas.height = video.videoHeight || 720;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
                        resolve(dataUrl);
                    } catch (e) {
                        console.warn('[FrameCapture] Canvas tainted, returning URL fallback:', e);
                        resolve(videoSource);
                    }
                };

                video.onerror = () => {
                    console.warn('[FrameCapture] Video element error, using URL fallback');
                    resolve(videoSource);
                };

                video.load();
                return;
            }
            resolve(null);
        } catch (err) {
            console.error('[FrameCapture] Unexpected error:', err);
            resolve(null);
        }
    });
}
