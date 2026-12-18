import { NANO3_SHORTS } from '../../../config/nano3Pricing';
import {
  IMAGE_TEMPLATE_MODELS,
  getImageModelMeta,
  getImageGenerationCost,
} from '../../templates/templatesConstants';

/**
 * Shared configuration for the unified Image Result Lightbox used by
 * Marketing Studio and the standalone Image chat (and Image Template Remix).
 *
 * Re-edit runs on the same current-generation models as the Image chat
 * composer (NB3 · Sunburst 2.6 · Flare 2.6). Upscale runs on NB3
 * (gemini-nano-banana-3) at native 2K / 4K output size.
 */

export const NANO_3 = {
  id: 'gemini-nano-banana-3', label: 'Nano Banana 3', shortLabel: 'Nano 3',
  desc: 'Image generation and editing', cost: NANO3_SHORTS['1K'], reEditCost: NANO3_SHORTS['2K'],
};

export const NANO3_EDIT_RESOLUTIONS = [
  { value: '1K', label: '1K', cost: NANO3_SHORTS['1K'], hint: 'Fast 1K' },
  { value: '2K', label: '2K', cost: NANO3_SHORTS['2K'], hint: 'Balanced 2K' },
  { value: '3K', label: '3K', cost: NANO3_SHORTS['3K'], hint: '3K export' },
  { value: '4K', label: '4K', cost: NANO3_SHORTS['4K'], hint: 'Ultra 4K' },
];

export const NANO3_EDIT_ASPECTS = [
  { value: 'auto', label: 'Auto' },
  { value: '1:1', label: '1:1' },
  { value: '4:5', label: '4:5' },
  { value: '9:16', label: '9:16' },
  { value: '16:9', label: '16:9' },
  { value: '3:4', label: '3:4' },
  { value: '4:3', label: '4:3' },
];

export const LIGHTBOX_REEDIT_MODELS = IMAGE_TEMPLATE_MODELS.map((m) => ({
  ...m,
  reEditCost: m.id === NANO_3.id ? NANO3_SHORTS['2K'] : getImageGenerationCost(m.id, 'auto'),
}));

export const DEFAULT_LIGHTBOX_REEDIT_MODEL = NANO_3.id;

export const LIGHTBOX_UPSCALE_MODEL = {
  id: NANO_3.id,
  label: 'NB3',
};

// Must stay in sync with server/routes/imageRoutes.js upscale pricing.
export const LIGHTBOX_UPSCALE_OPTIONS = [
  { value: '2K', label: '2K', cost: 2, hint: 'Sharper detail · 2048px' },
  { value: '4K', label: '4K', cost: 5, hint: 'Print-ready · 4096px' },
];

export const BRUSH_EDIT_MODELS = [
  { id: NANO_3.id, label: 'NB3 · Nano Banana 3', cost: 2, desc: 'Precise mask-based inpainting' },
  { id: 'gpt-image-2.6-sunburst', label: 'Sunburst 2.6', cost: 3.5, desc: 'Highest fidelity masked edit' },
  { id: 'gpt-image-2.6-flare', label: 'Flare 2.6', cost: 2.5, desc: 'Fast masked edit' },
];

const GOOGLE_RATIOS = ['1:1', '16:9', '9:16', '3:4', '4:3'];

/** Normalise any aspect/size hint into a Google-supported ratio string. */
export function normalizeLightboxAspect(input) {
  if (!input) return '1:1';
  const raw = String(input).toLowerCase().trim().replace('/', ':');
  if (GOOGLE_RATIOS.includes(raw)) return raw;
  if (raw === '4:5' || raw === '2:3') return '3:4';
  if (raw === '21:9' || raw === '3:2') return '16:9';
  const m = raw.match(/^(\d+)\s*x\s*(\d+)$/);
  if (m) {
    const w = Number(m[1]);
    const h = Number(m[2]);
    if (!w || !h) return '1:1';
    const r = w / h;
    if (r > 1.6) return '16:9';
    if (r > 1.15) return '4:3';
    if (r < 0.62) return '9:16';
    if (r < 0.87) return '3:4';
    return '1:1';
  }
  return '1:1';
}

/** OpenAI gpt-image sizes that best match a ratio. */
export function openAISizeForAspect(aspect) {
  const a = normalizeLightboxAspect(aspect);
  if (a === '9:16' || a === '3:4') return '1024x1536';
  if (a === '16:9' || a === '4:3') return '1536x1024';
  return '1024x1024';
}

export function getReEditModelMeta(modelId) {
  if (modelId === NANO_3.id) return NANO_3;
  const meta = getImageModelMeta(modelId);
  return LIGHTBOX_REEDIT_MODELS.find((m) => m.id === meta.id) || LIGHTBOX_REEDIT_MODELS[0];
}

export function isVideoLightboxItem(item) {
  if (!item?.url) return false;
  if (item.type === 'video') return true;
  const u = String(item.url).toLowerCase();
  return u.includes('.mp4') || u.includes('.webm') || u.startsWith('data:video');
}

