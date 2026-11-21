import { Flame, TrendingUp, Cake, Heart, Megaphone, Zap, Sparkles } from 'lucide-react';

export const SEED_TEMPLATES = [];

export const CATEGORIES = [
  { id: 'all', label: 'All Templates', icon: Flame, color: 'text-[#D5FF40]' },
  { id: 'trending', label: 'Trending', icon: TrendingUp, color: 'text-amber-400' },
  { id: 'birthday', label: 'Happy Birthday', icon: Cake, color: 'text-pink-400' },
  { id: 'wedding', label: 'Wedding & Romance', icon: Heart, color: 'text-rose-400' },
  { id: 'marketing', label: 'Marketing & Ads', icon: Megaphone, color: 'text-cyan-400' },
  { id: 'viral', label: 'Viral & Reels', icon: Zap, color: 'text-purple-400' },
  { id: 'portrait', label: 'Portrait & Style', icon: Sparkles, color: 'text-emerald-400' },
];

export const DEFAULT_IMAGE_TEMPLATE_MODEL = 'gpt-image-2.6-flare';
export const MAX_USER_REFERENCE_IMAGES = 9;

export const IMAGE_TEMPLATE_MODELS = [
  {
    id: 'gpt-image-2.6-flare',
    label: 'Flare 2.6',
    shortLabel: 'Flare',
    badge: 'Fast',
    provider: 'OpenAI',
    cost: 1.5,
    supportsAdvanced: true,
    desc: 'Fast 2.6 generation, transparent & GIF support',
  },
  {
    id: 'gpt-image-2.6-sunburst',
    label: 'Sunburst 2.6',
    shortLabel: 'Sunburst',
    badge: '2.6',
    provider: 'OpenAI',
    cost: 2.5,
    supportsAdvanced: true,
    desc: 'Best photo + prompt remix, transparency & GIFs',
  },
  {
    id: 'nano-banana-2',
    label: 'NB2 2.1',
    shortLabel: 'NB2',
    badge: '2K',
    provider: 'Google',
    cost: 1,
    supportsAdvanced: false,
    desc: 'Photorealistic multi-reference · Standard 2K',
  },
];

export const DEFAULT_IMAGE_QUALITY = 'auto';

export const IMAGE_QUALITIES = [
  { value: 'auto', label: 'Auto', shortLabel: 'Auto', hint: 'Default balanced quality', delta: 0 },
  { value: 'low', label: 'Low', shortLabel: 'Low', hint: 'Fast draft (-0.5⚡)', delta: -0.5 },
  { value: 'medium', label: 'Medium', shortLabel: 'Med', hint: 'Standard detail', delta: 0 },
  { value: 'high', label: 'High', shortLabel: 'High', hint: 'Sharp detail (+0.5⚡)', delta: 0.5 },
  { value: 'xhigh', label: 'Extra', shortLabel: 'Extra', hint: 'Max fidelity (+1⚡)', delta: 1 },
];

export const DEFAULT_IMAGE_OUTPUT_FORMAT = 'png';

export const IMAGE_OUTPUT_FORMATS = [
  { value: 'png', label: 'PNG', hint: 'Static image' },
  { value: 'gif', label: 'GIF', hint: 'Animated' },
  { value: 'webp', label: 'WebP', hint: 'Compact' },
  { value: 'jpeg', label: 'JPEG', hint: 'Opaque photo' },
];

export const DEFAULT_IMAGE_BACKGROUND = 'auto';

export const IMAGE_BACKGROUNDS = [
  { value: 'auto', label: 'Auto', hint: 'Default' },
  { value: 'opaque', label: 'Opaque', hint: 'Solid bg' },
  { value: 'transparent', label: 'Transparent', hint: 'No bg (α)' },
];

export const IMAGE_ASPECT_RATIOS = [
  { value: '9:16', label: '9:16', hint: 'Reel / Story', size: '1024x1536' },
  { value: '3:4', label: '3:4', hint: 'Portrait', size: '1024x1536' },
  { value: '1:1', label: '1:1', hint: 'Square', size: '1024x1024' },
  { value: '16:9', label: '16:9', hint: 'Landscape', size: '1536x1024' },
];

const LEGACY_MODEL_ALIASES = {
  'gpt-image-2.5-sunburst': 'gpt-image-2.6-sunburst',
  'gpt-image-2.5-flare': 'gpt-image-2.6-flare',
  'nano-banana-2.1': 'nano-banana-2',
  nb2: 'nano-banana-2',
};

export function getImageModelMeta(modelId) {
  const normalized = LEGACY_MODEL_ALIASES[modelId] || modelId;
  return (
    IMAGE_TEMPLATE_MODELS.find((m) => m.id === normalized) ||
    IMAGE_TEMPLATE_MODELS.find((m) => m.id === DEFAULT_IMAGE_TEMPLATE_MODEL) ||
    IMAGE_TEMPLATE_MODELS[0]
  );
}

export function getImageQualityMeta(quality) {
  const q = String(quality || DEFAULT_IMAGE_QUALITY).toLowerCase();
  const normalized = q === 'extra' || q === 'max' ? 'xhigh' : q;
  return IMAGE_QUALITIES.find((item) => item.value === normalized) || IMAGE_QUALITIES[0];
}

export function getImageGenerationCost(modelId, quality = DEFAULT_IMAGE_QUALITY) {
  const modelMeta = getImageModelMeta(modelId);
  if (!modelMeta.supportsAdvanced) {
    return modelMeta.cost;
  }
  const qMeta = getImageQualityMeta(quality);
  return Math.max(0.5, Number((modelMeta.cost + qMeta.delta).toFixed(2)));
}

/**
 * Compresses mobile camera / gallery images client-side so multi-reference
 * uploads (up to 9 images) remain fast and lightweight on mobile networks.
 */
export function compressImageFileToDataUrl(file, maxDim = 1280, quality = 0.88) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const rawDataUrl = reader.result;
      if (typeof rawDataUrl !== 'string') {
        reject(new Error('Invalid image data'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          const { naturalWidth: w, naturalHeight: h } = img;
          if (!w || !h || (w <= maxDim && h <= maxDim && file.size <= 900 * 1024)) {
            resolve(rawDataUrl);
            return;
          }
          const scale = Math.min(1, maxDim / Math.max(w, h));
          const targetW = Math.max(1, Math.round(w * scale));
          const targetH = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const outMime = file.type === 'image/png' && file.size < 1.5 * 1024 * 1024 ? 'image/png' : 'image/jpeg';
          resolve(canvas.toDataURL(outMime, quality));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
