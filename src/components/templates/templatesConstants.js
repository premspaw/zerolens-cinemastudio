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

export const DEFAULT_IMAGE_TEMPLATE_MODEL = 'gpt-image-2.5-sunburst';
export const MAX_USER_REFERENCE_IMAGES = 9;

export const IMAGE_TEMPLATE_MODELS = [
  {
    id: 'gpt-image-2.5-sunburst',
    label: 'Sunburst',
    shortLabel: 'Sunburst',
    badge: 'Default',
    provider: 'OpenAI',
    cost: 2.5,
    desc: 'Best photo + prompt remix & re-editing',
  },
  {
    id: 'gpt-image-2.5-flare',
    label: 'Flare',
    shortLabel: 'Flare',
    badge: 'Fast',
    provider: 'OpenAI',
    cost: 1.5,
    desc: 'Fast reference remix & styling',
  },
  {
    id: 'nano-banana-2',
    label: 'Nano Banana 2.1',
    shortLabel: 'NB 2.1',
    badge: '2K',
    provider: 'Google',
    cost: 1,
    desc: 'Photorealistic multi-reference · Standard 2K',
  },
];

export const IMAGE_ASPECT_RATIOS = [
  { value: '9:16', label: '9:16', hint: 'Reel / Story', size: '1024x1536' },
  { value: '3:4', label: '3:4', hint: 'Portrait', size: '1024x1536' },
  { value: '1:1', label: '1:1', hint: 'Square', size: '1024x1024' },
  { value: '16:9', label: '16:9', hint: 'Landscape', size: '1536x1024' },
];

export function getImageModelMeta(modelId) {
  return (
    IMAGE_TEMPLATE_MODELS.find((m) => m.id === modelId) ||
    IMAGE_TEMPLATE_MODELS[0]
  );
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

