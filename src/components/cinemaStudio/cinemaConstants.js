import { sanitizeUserErrorMessage } from '../../utils/errorSanitizer';

/* ─── URL NORMALIZATION & DEDUPLICATION HELPERS ─────────────────── */
export const getNormalizedPath = (url) => {
  if (!url || typeof url !== 'string') return '';
  let target = url;
  if (target.includes('/api/proxy-image')) {
    try {
      const u = new URL(target.startsWith('http') ? target : `http://localhost${target}`);
      const decoded = u.searchParams.get('url');
      if (decoded) {
        target = decoded;
      }
    } catch (_) {
      // Ignore URL parsing errors for proxy queries
    }
  }
  try {
    if (target.startsWith('http://') || target.startsWith('https://')) {
      return new URL(target).pathname;
    }
  } catch (_) {
    // Ignore URL parsing errors for absolute paths
  }
  if (target.startsWith('/')) {
    return target;
  }
  if (!target.includes(':') && !target.startsWith('data:') && !target.startsWith('blob:')) {
    return '/' + target;
  }
  return target;
};

export const deduplicateGallery = (items) => {
  if (!Array.isArray(items)) return [];
  const seenPaths = new Set();
  const result = [];
  for (const item of items) {
    if (!item || !item.url) continue;
    const path = getNormalizedPath(item.url);
    if (!path) continue;
    if (seenPaths.has(path)) {
      const existingIdx = result.findIndex(r => getNormalizedPath(r.url) === path);
      if (existingIdx !== -1) {
        const existing = result[existingIdx];
        const isExistingTemp = typeof existing.id === 'number';
        const isCurrentTemp = typeof item.id === 'number';
        if (isExistingTemp && !isCurrentTemp) {
          result[existingIdx] = { ...existing, ...item };
        } else {
          result[existingIdx] = { ...item, ...existing };
        }
      }
      continue;
    }
    seenPaths.add(path);
    result.push(item);
  }
  return result;
};

export const cleanErrorMessage = (msg, engineCtx = 'generation') => {
  if (!msg) return '';
  return sanitizeUserErrorMessage(msg, engineCtx);
};

/* ─── VARIATION & SUGGESTIONS OPTIONS ────────────────────────────── */
export const VARIATIONS_OPTIONS = [
  { value: 1, label: '1 Generation', desc: 'Single credit cost' },
  { value: 2, label: '2 Variations', desc: 'Double variation batch' },
  { value: 3, label: '3 Variations', desc: 'Triple variation batch' },
  { value: 4, label: '4 Variations', desc: 'Quadruple variation batch' },
];

export const SUGGESTIONS = [
  { label: "Volcanic Chase", prompt: "A hyper-cinematic sweep over a boiling volcanic landscape, follow-shot behind a metallic sci-fi drone dodging eruptions, high-octane lens flares, slow motion, UE5 style." },
  { label: "Neon Alley Noir", prompt: "Golden hour turning into deep rain-soaked night in Neo Tokyo, slow camera pan along a dark neon-lit alleyway, reflection of neon signs in a puddle, moody cyberpunk noir." },
  { label: "Product Macro", prompt: "Extreme macro camera glide over a brushed titanium watch bezel, dark studio backdrop, soft mist floating, professional volumetric lighting, high-contrast luxury advertising." },
  { label: "Ocean Sunrise", prompt: "Aerial cinematic drone rising from crashing ocean waves at sunrise, golden light scattering through sea spray, slow dolly motion, IMAX quality, ultra-wide lens." },
  { label: "Sci-Fi Corridor", prompt: "First-person tracking shot through a massive sci-fi spaceship corridor, holographic displays on walls, steam vents, emergency red lighting, Blade Runner aesthetic." },
  { label: "Forest Spirit", prompt: "Ethereal tracking shot through an ancient enchanted forest, bioluminescent mushrooms, floating fireflies, mystical fog, Studio Ghibli meets reality, golden hour backlight." },
];

export const LOADING_MESSAGES = [
  "🎬 Directing virtual actors...",
  "📐 Positioning camera dollies...",
  "🌇 Setting cinematic color grading...",
  "🔥 Volumetric smoke rendering...",
  "📸 Optimizing focal depth...",
  "⚡ Prime cinematic rendering active...",
  "🎥 Composing the perfect frame...",
  "🌟 Adding lens flare magic...",
];

export const ENGINES = [
  { id: 'vortex-3.0',                    label: 'Flash Pro',       icon: '🌀', desc: 'Wan 3.0 · 4 Slots · Up to 30s (5.8–23⚡/s)', cost: 11.5 },
  { id: 'omni-flash',                    label: 'Omni Flash 1.1',  icon: '✨', desc: 'Google Gemini Omni Flash 1.1 — Multimodal Camera & Voice (5⚡/s)', cost: 5 },
  { id: 'seedance-2.5',                  label: 'Seedance 2.5',    icon: '⚡', desc: 'ByteDance — 8⚡/s (480p) / 10⚡/s (720p)', cost: 10 },
  { id: 'seedance-fast',                 label: 'Seedance Fast',   icon: '🚀', desc: 'ByteDance — 5⚡/s (480p) / 12⚡/s (720p)', cost: 5 },
  { id: 'seedace',                       label: 'Seedance 2.0',    icon: '🎯', desc: 'ByteDance — 15⚡/s (720p) / 35⚡/s (1080p)', cost: 15 },
  { id: 'seedance-mini',                 label: 'Seedance Mini',   icon: '🧊', desc: 'ByteDance — 5⚡/s (480p) / 7⚡/s (720p)', cost: 7 },
  { id: 'kling/v3-turbo-image-to-video', label: 'Kling V3 Turbo',  icon: '🔥', desc: 'Kling — 9.8⚡/s (720p) / 12.3⚡/s (1080p)', cost: 9.8 },
];

export const IMAGE_ENGINES = [
  { id: 'gpt-image-2.5-sunburst', label: 'GPT 2.5 Sunburst', icon: '☀️', desc: 'OpenAI 2.5 — Editing precision & highest quality — 2.5⚡ flat rate', cost: 2.5 },
  { id: 'gpt-image-2.5-flare',    label: 'GPT 2.5 Flare',    icon: '✨', desc: 'OpenAI 2.5 — Ultra-fast everyday image gen — 1.5⚡ flat rate',       cost: 1.5 },
  { id: 'nano-banana-2-lite',     label: 'NB2 Lite',         icon: '⚡', desc: 'Google ultra-fast lite engine — 0.5⚡ flat rate',                    cost: 0.5 },
  { id: 'nano-banana-2',          label: 'NB2',              icon: '🎨', desc: 'Google highest-fidelity photo gen — 1⚡ flat rate',                  cost: 1 },
  { id: 'nano-banana-pro',        label: 'NB2 Pro',          icon: '💎', desc: 'Google maximum fidelity image engine — 3⚡ flat rate',               cost: 3 },
  { id: 'gpt-image-2',            label: 'GPT Image Pro',    icon: '🤖', desc: 'OpenAI layout & text design — 2⚡ flat rate',                         cost: 2 },
];

export const STYLE_OPTIONS = [
  { value: 'cinematic',      label: 'Cinematic',      icon: '🎬', desc: 'Dramatic lighting, anamorphic flair' },
  { value: 'photorealistic', label: 'Photorealistic', icon: '📸', desc: 'Hyper-detailed camera shot, 8k' },
  { value: 'anime',          label: 'Anime / 2D',     icon: '🌸', desc: 'Japanese animation, vibrant colors' },
  { value: '3d-render',      label: '3D Render',      icon: '👾', desc: 'Unreal Engine 5 depth, Raytraced' },
];

export const ASPECT_OPTIONS = [
  { value: '16:9', label: 'Widescreen',  desc: 'YouTube, cinematic', w: 28, h: 16 },
  { value: '9:16', label: 'Portrait',    desc: 'Reels, TikTok, Shorts', w: 16, h: 28 },
  { value: '1:1',  label: 'Square',      desc: 'Instagram, social',   w: 22, h: 22 },
];

export const RESOLUTION_OPTIONS = [
  { value: '480p', label: '480p', desc: 'Standard definition — fastest generation' },
  { value: '720p', label: '720p', desc: 'Standard definition — faster generation' },
  { value: '1080p', label: '1080p', desc: 'Full HD — recommended quality' },
  { value: '4k', label: '4K', desc: 'Ultra HD — cinematic sharpness' }
];

export const DURATION_OPTIONS = [
  { value: 5,  label: '5 Seconds',  desc: 'Quick burst — ideal for ads' },
  { value: 8,  label: '8 Seconds',  desc: 'Standard — cinematic shots' },
  { value: 10, label: '10 Seconds', desc: 'Extended — full scenes' },
  { value: 15, label: '15 Seconds', desc: 'Extended scene — maximum duration' },
];

export const SEEDANCE_DURATION_OPTIONS = [
  { value: 3,  label: '3 Seconds',  desc: 'Ultra-fast micro clip' },
  { value: 4,  label: '4 Seconds',  desc: 'Quick burst — dynamic movement' },
  { value: 5,  label: '5 Seconds',  desc: 'Standard burst — ideal for ads' },
  { value: 6,  label: '6 Seconds',  desc: 'Extended burst — smooth scene' },
  { value: 10, label: '10 Seconds', desc: 'Narrative length — extended motion' },
  { value: 15, label: '15 Seconds', desc: 'Full scene — maximum duration' },
];

export const OMNI_DURATION_OPTIONS = [
  { value: 4,  label: '4 Seconds',  desc: 'Quick cut — fast-paced narrative' },
  { value: 6,  label: '6 Seconds',  desc: 'Standard — balanced movement' },
  { value: 10, label: '10 Seconds', desc: 'Long sequence — extended motion' },
  { value: 15, label: '15 Seconds', desc: 'Maximum duration — full cinematic action' },
];

export const VEO_DURATION_OPTIONS = [
  { value: 4,  label: '4 Seconds',  desc: 'Quick cut — fast-paced narrative' },
  { value: 6,  label: '6 Seconds',  desc: 'Standard — balanced movement' },
  { value: 8,  label: '8 Seconds',  desc: 'Extended — maximum duration' },
];

export const CAMERA_MOVEMENTS = [
  { value: 'none',        label: 'Static / None',  icon: '📷', desc: 'No active camera movement' },
  { value: 'zoom-in',     label: 'Zoom In',        icon: '🔍', desc: 'Slow camera push forward' },
  { value: 'zoom-out',    label: 'Zoom Out',       icon: '🔎', desc: 'Camera pull back' },
  { value: 'pan-left',    label: 'Pan Left',       icon: '⬅️', desc: 'Horizontal sweep left' },
  { value: 'pan-right',   label: 'Pan Right',      icon: '➡️', desc: 'Horizontal sweep right' },
  { value: 'tilt-up',     label: 'Tilt Up',        icon: '⬆️', desc: 'Vertical upward tilt' },
  { value: 'tilt-down',   label: 'Tilt Down',      icon: '⬇️', desc: 'Vertical downward tilt' },
  { value: 'orbit-left',  label: 'Orbit Left',     icon: '🔄', desc: 'Circular sweep around' },
  { value: 'crane-up',    label: 'Crane Up',       icon: '🚁', desc: 'Rising vertical shot' },
];

export const LENS_MODELS = [
  { id: 'cooke', label: 'Cooke S4/i', desc: 'Warm, Soft, Organic, Beautiful skin tones', aesthetic: 'warm, soft, organic skin tones with gentle highlight roll-off and classic Cooke look' },
  { id: 'signature', label: 'ARRI Signature Prime', desc: 'Modern, Clean, Premium, Blockbuster look', aesthetic: 'modern, clean, ultra-premium cinematic blockbuster look with natural highlights' },
  { id: 'zeiss', label: 'Zeiss Master Prime', desc: 'Very sharp, High contrast, Clinical', aesthetic: 'clinical sharpness, extremely high contrast, and zero aberration' },
  { id: 'panavision', label: 'Panavision Primo', desc: 'Classic Hollywood look', aesthetic: 'classic Hollywood look with soft highlights and vintage Panavision character' },
  { id: 'atlas', label: 'Atlas Orion Anamorphic', desc: 'Blue lens flares, Widescreen feel', aesthetic: 'cinematic widescreen anamorphic lens flare style with streak blue flares' },
  { id: 'hawk', label: 'Hawk Anamorphic', desc: 'Epic blockbuster style', aesthetic: 'epic blockbuster anamorphic lens style with unique vertical oval bokeh' }
];

export const CAMERA_OPTICS = {
  arri: [
    { label: '14mm Prime (Extreme Wide)', lens: '14mm', angle: 'extreme_wide' },
    { label: '21mm Prime (Wide Shot)', lens: '21mm', angle: 'wide' },
    { label: '35mm Prime (Medium Shot)', lens: '35mm', angle: 'medium' },
    { label: '50mm Prime (Cowboy Shot)', lens: '50mm', angle: 'cowboy' },
    { label: '85mm Portrait Prime (Close Up)', lens: '85mm', angle: 'closeup' },
    { label: '100mm Macro Prime (Extreme Close)', lens: '100mm', angle: 'extreme_closeup' },
    { label: '18mm Prime (Low Angle)', lens: '18mm', angle: 'low_angle' },
    { label: '35mm Prime (High Angle)', lens: '35mm', angle: 'high_angle' },
    { label: '12mm Drone Lens (Aerial View)', lens: '12mm', angle: 'drone' },
    { label: '18mm POV Lens (First-Person)', lens: '18mm', angle: 'pov' },
    { label: '35mm Dutch Tilt Lens (Tilted Shot)', lens: '35mm', angle: 'dutch' },
    { label: '50mm Over-Shoulder Lens (OTS)', lens: '50mm', angle: 'ots' },
    { label: '12mm Top-Down Lens (Eagle POV)', lens: '12mm', angle: 'eagle_pov' }
  ],
  sony: [
    { label: '16mm Anamorphic (Extreme Wide)', lens: '16mm Anamorphic', angle: 'extreme_wide' },
    { label: '28mm Anamorphic (Wide Shot)', lens: '28mm Anamorphic', angle: 'wide' },
    { label: '50mm Anamorphic (Medium Shot)', lens: '50mm Anamorphic', angle: 'medium' },
    { label: '75mm Anamorphic (Cowboy Shot)', lens: '75mm Anamorphic', angle: 'cowboy' },
    { label: '85mm Anamorphic (Close Up)', lens: '85mm Anamorphic', angle: 'closeup' },
    { label: '135mm Prime (Extreme Close)', lens: '135mm', angle: 'extreme_closeup' },
    { label: '24mm Prime (Low Angle)', lens: '24mm', angle: 'low_angle' },
    { label: '50mm Anamorphic (High Angle)', lens: '50mm Anamorphic', angle: 'high_angle' },
    { label: '16mm Anamorphic (Drone View)', lens: '16mm Anamorphic', angle: 'drone' },
    { label: '24mm POV Lens (First-Person)', lens: '24mm', angle: 'pov' },
    { label: '50mm Anamorphic (Dutch Tilt)', lens: '50mm Anamorphic', angle: 'dutch' },
    { label: '75mm Anamorphic (Over-Shoulder)', lens: '75mm Anamorphic', angle: 'ots' }
  ],
  red: [
    { label: '12mm Prime (Extreme Wide)', lens: '12mm', angle: 'extreme_wide' },
    { label: '18mm Prime (Wide Shot)', lens: '18mm', angle: 'wide' },
    { label: '50mm Prime (Medium Shot)', lens: '50mm', angle: 'medium' },
    { label: '85mm Prime (Cowboy Shot)', lens: '85mm', angle: 'cowboy' },
    { label: '85mm Prime (Close Up)', lens: '85mm', angle: 'closeup' },
    { label: '150mm Macro Prime (Extreme Close)', lens: '150mm Macro', angle: 'extreme_closeup' },
    { label: '24mm Prime (Low Angle)', lens: '24mm', angle: 'low_angle' },
    { label: '50mm Prime (High Angle)', lens: '50mm', angle: 'high_angle' },
    { label: '12mm Drone Lens (Aerial View)', lens: '12mm', angle: 'drone' },
    { label: '24mm POV Lens (First-Person)', lens: '24mm', angle: 'pov' },
    { label: '35mm Dutch Tilt Lens (Tilted Shot)', lens: '35mm', angle: 'dutch' },
    { label: '85mm Over-Shoulder Lens (OTS)', lens: '85mm', angle: 'ots' }
  ],
  imax: [
    { label: '15mm IMAX Lens (Extreme Wide)', lens: '15mm IMAX', angle: 'extreme_wide' },
    { label: '18mm IMAX Lens (Wide Shot)', lens: '18mm IMAX', angle: 'wide' },
    { label: '30mm IMAX Lens (Medium Shot)', lens: '30mm IMAX', angle: 'medium' },
    { label: '65mm IMAX Lens (Cowboy Shot)', lens: '65mm IMAX', angle: 'cowboy' },
    { label: '65mm IMAX Lens (Close Up)', lens: '65mm IMAX', angle: 'closeup' },
    { label: '65mm IMAX Lens (Extreme Close)', lens: '65mm IMAX', angle: 'extreme_closeup' },
    { label: '30mm IMAX Lens (Low Angle)', lens: '30mm IMAX', angle: 'low_angle' },
    { label: '30mm IMAX Lens (High Angle)', lens: '30mm IMAX', angle: 'high_angle' },
    { label: '65mm Over-Shoulder IMAX Lens (OTS)', lens: '65mm IMAX', angle: 'ots' }
  ],
  iphone: [
    { label: '13mm Ultra Wide (Extreme Wide)', lens: '13mm Ultra Wide', angle: 'extreme_wide' },
    { label: '24mm Main Lens (Wide Shot)', lens: '24mm Main', angle: 'wide' },
    { label: '24mm Main Lens (Medium Shot)', lens: '24mm Main', angle: 'medium' },
    { label: '77mm Telephoto (Cowboy Shot)', lens: '77mm Telephoto', angle: 'cowboy' },
    { label: '77mm Telephoto (Close Up)', lens: '77mm Telephoto', angle: 'closeup' },
    { label: '77mm Macro (Extreme Close)', lens: '77mm Macro', angle: 'extreme_closeup' },
    { label: '24mm Main Lens (Low Angle)', lens: '24mm Main', angle: 'low_angle' },
    { label: '24mm Main Lens (High Angle)', lens: '24mm Main', angle: 'high_angle' },
    { label: '24mm Main Lens (Drone View)', lens: '24mm Main', angle: 'drone' },
    { label: '13mm Ultra Wide (POV First-Person)', lens: '13mm Ultra Wide', angle: 'pov' },
    { label: '24mm Main Lens (Dutch Tilt)', lens: '24mm Main', angle: 'dutch' },
    { label: '24mm Main Lens (Over-Shoulder)', lens: '24mm Main', angle: 'ots' }
  ],
  gopro: [
    { label: '12mm SuperView (Extreme Wide)', lens: '12mm SuperView', angle: 'extreme_wide' },
    { label: '14mm Wide (Wide Shot)', lens: '14mm Wide', angle: 'wide' },
    { label: '14mm Wide (Medium Shot)', lens: '14mm Wide', angle: 'medium' },
    { label: '14mm Wide (Cowboy Shot)', lens: '14mm Wide', angle: 'cowboy' },
    { label: '14mm Wide (Low Angle)', lens: '14mm Wide', angle: 'low_angle' },
    { label: '14mm Wide (High Angle)', lens: '14mm Wide', angle: 'high_angle' },
    { label: '12mm SuperView (Drone View)', lens: '12mm SuperView', angle: 'drone' },
    { label: '12mm SuperView (POV First-Person)', lens: '12mm SuperView', angle: 'pov' },
    { label: '14mm Wide (Dutch Tilt)', lens: '14mm Wide', angle: 'dutch' },
    { label: '14mm Wide (Over-Shoulder)', lens: '14mm Wide', angle: 'ots' }
  ],
  vhs: [
    { label: 'Auto Zoom (Standard VHS)', lens: 'Auto Zoom', angle: 'medium' }
  ],
  dslr: [
    { label: '24mm Wide-Angle Prime (Wide)', lens: '24mm', angle: 'wide' },
    { label: '35mm Street Prime (Medium)', lens: '35mm', angle: 'medium' },
    { label: '50mm Portrait Prime (Cowboy)', lens: '50mm', angle: 'cowboy' },
    { label: '85mm Portrait Prime (Close Up)', lens: '85mm', angle: 'closeup' },
    { label: '70-200mm Zoom (Extreme Close)', lens: '70-200mm', angle: 'extreme_closeup' }
  ],
  blackmagic: [
    { label: '16mm Cinema Prime (Extreme Wide)', lens: '16mm', angle: 'extreme_wide' },
    { label: '24mm Cinema Prime (Wide)', lens: '24mm', angle: 'wide' },
    { label: '35mm Cinema Prime (Medium)', lens: '35mm', angle: 'medium' },
    { label: '85mm Cinema Prime (Cowboy)', lens: '85mm', angle: 'cowboy' },
    { label: '85mm Cinema Prime (Close Up)', lens: '85mm', angle: 'closeup' },
    { label: '100mm Macro Prime (Extreme Close)', lens: '100mm Macro', angle: 'extreme_closeup' },
    { label: '35mm Cinema Prime (Low Angle)', lens: '35mm', angle: 'low_angle' },
    { label: '50mm Cinema Prime (High Angle)', lens: '50mm', angle: 'high_angle' },
    { label: '16mm Cinema Prime (Drone View)', lens: '16mm', angle: 'drone' },
    { label: '24mm POV Lens (First-Person)', lens: '24mm', angle: 'pov' },
    { label: '35mm Dutch Tilt Lens (Tilted)', lens: '35mm', angle: 'dutch' },
    { label: '85mm Over-Shoulder Lens (OTS)', lens: '85mm', angle: 'ots' }
  ],
  hasselblad: [
    { label: '21mm XCD Prime (Extreme Wide)', lens: '21mm XCD', angle: 'extreme_wide' },
    { label: '30mm XCD Prime (Wide)', lens: '30mm XCD', angle: 'wide' },
    { label: '45mm XCD Prime (Medium)', lens: '45mm XCD', angle: 'medium' },
    { label: '90mm XCD Prime (Cowboy)', lens: '90mm XCD', angle: 'cowboy' },
    { label: '90mm XCD Prime (Close Up)', lens: '90mm XCD', angle: 'closeup' },
    { label: '120mm Macro XCD (Extreme Close)', lens: '120mm Macro XCD', angle: 'extreme_closeup' },
    { label: '45mm XCD Prime (Low Angle)', lens: '45mm XCD', angle: 'low_angle' },
    { label: '45mm XCD Prime (High Angle)', lens: '45mm XCD', angle: 'high_angle' },
    { label: '45mm XCD Prime (Dutch Tilt)', lens: '45mm XCD', angle: 'dutch' },
    { label: '90mm Over-Shoulder XCD Lens (OTS)', lens: '90mm XCD', angle: 'ots' }
  ],
  fujifilm: [
    { label: '18mm Film Prime (Wide)', lens: '18mm', angle: 'wide' },
    { label: '23mm Film Prime (Medium)', lens: '23mm', angle: 'medium' },
    { label: '35mm Film Prime (Cowboy)', lens: '35mm', angle: 'cowboy' },
    { label: '56mm Film Prime (Close Up)', lens: '56mm', angle: 'closeup' }
  ],
  disposable: [
    { label: 'Fixed 32mm Plastic Lens', lens: 'Fixed 32mm', angle: 'medium' }
  ]
};

