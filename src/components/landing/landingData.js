import { compatibleLandingVideo } from '../../config/landingMedia';
import { resolveUrl } from '../../config/apiConfig';

export const resolveLandingAsset = (url) => {
  if (!url) return '';
  const cleanUrl = typeof url === 'string' ? url : url?.default || '';
  if (!cleanUrl) return '';
  return compatibleLandingVideo(cleanUrl) || resolveUrl(cleanUrl);
};

const TAG_NORMALIZATION = {
  'NEW TAG': 'Creator Reel',
  'FOOD INFLUNCER': 'Food Creator',
  'FOOD VLOG': 'Food Reel',
  VLOG: 'Creator Vlog',
  UGC: 'UGC Ad',
  PRODUCT: 'Product Shoot',
  CINEMA: 'Cinema',
  CINEMATIC: 'Cinema',
  FASHION: 'Fashion',
  'TALKING HEAD': 'Talking Head',
  LIFESTYLE: 'Lifestyle',
  UNBOXING: 'Unboxing',
  TESTIMONIAL: 'Testimonial',
  'MACRO DETAIL': 'Macro Detail',
  'HERO SHOT': 'Hero Shot',
};

const NAME_NORMALIZATION = {
  'Product shoe case': 'Product Showcase',
  'Create movie': 'Cinematic Scene',
  'Food vlog': 'Food Creator Reel',
  'FOOD VLog': 'Food Creator Reel',
  'fashion Creator': 'Fashion Creator',
  Product: 'Product Commercial',
};

export function cleanMediaLabel(value, fallback = 'Studio Reel') {
  const trimmed = String(value || '').trim();
  if (!trimmed) return fallback;
  if (NAME_NORMALIZATION[trimmed]) return NAME_NORMALIZATION[trimmed];
  return trimmed
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function cleanMediaTag(value, fallback = 'Studio') {
  const trimmed = String(value || '').trim();
  if (!trimmed) return fallback;
  const upper = trimmed.toUpperCase();
  if (TAG_NORMALIZATION[upper]) return TAG_NORMALIZATION[upper];
  return cleanMediaLabel(trimmed, fallback);
}

export function normalizeMediaList(items, fallbackTag, prefix) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => Boolean(item?.src && String(item.src).trim()))
    .map((item, idx) => ({
      id: `${prefix}-${idx}-${item.src}`,
      src: item.src,
      poster: item.poster || item.thumbnail || null,
      tag: cleanMediaTag(item.tag, fallbackTag),
      name: cleanMediaLabel(item.name, `${fallbackTag} ${idx + 1}`),
      meta: item.meta || '9:16 · Studio Output',
    }));
}

export const HERO_HIGHLIGHTS = [
  'Just Talk, AI Edits Your Reels',
  'Instant Viral Reels & UGC Ads',
  'Trending Carousels & Brand Kit',
  'Make Cinematic Movies & Avatars',
  'Zero Tech Skills, Just Clicks',
  'Pay As You Go Freedom',
];

export const LENS_CATEGORIES = [
  {
    id: 'reels',
    focal: '18mm',
    aperture: 'f/1.4',
    label: 'Viral Reels & Shorts',
    shortDesc: 'Auto-cut 9:16 hooks & captions',
    featureId: 'edits',
    assetKey: 'gallery',
  },
  {
    id: 'ugc',
    focal: '24mm',
    aperture: 'f/1.8',
    label: 'UGC Video Ads',
    shortDesc: 'Creator demos & ad hooks',
    featureId: 'ugc',
    assetKey: 'ugcAssets',
  },
  {
    id: 'cinema',
    focal: '35mm',
    aperture: 'f/1.4',
    label: 'Cinema Studio',
    shortDesc: 'Widescreen previs & camera moves',
    featureId: 'cinematic-studio',
    assetKey: 'cinemaAssets',
  },
  {
    id: 'marketing',
    focal: '50mm',
    aperture: 'f/1.2',
    label: 'Marketing & Brand',
    shortDesc: 'Commercials & product promos',
    featureId: 'marketing',
    assetKey: 'productAssets',
  },
  {
    id: 'image',
    focal: '85mm',
    aperture: 'f/1.4',
    label: '4K Image Studio',
    shortDesc: 'Editorial shoots & packshots',
    featureId: 'image',
    assetKey: 'productAssets',
  },
];

export const STUDIO_STATS = [
  { value: '1 Click', label: 'Idea to Output', detail: 'Prompt to export' },
  { value: '60 Sec', label: 'Average Gen Time', detail: 'Fast cloud render' },
  { value: 'Zero', label: 'Crew or Studio', detail: '100% in browser' },
  { value: '∞', label: 'Creative Variations', detail: 'Reels, ads & posts' },
  { value: '4K', label: 'Cinema & Shoots', detail: 'Studio-grade light' },
  { icon: 'platforms', label: 'Every Platform', detail: 'Reels & widescreen' },
];

export const DIFFERENTIATORS = [
  {
    id: 'edits',
    title: 'Auto AI Reel Edits',
    tag: 'Auto Edit',
    imageSrc: '/media/landing/features/auto-edits.jpg',
    imageAlt: 'Creator recording a talking-head reel in a modern studio',
    imagePosition: 'object-center',
    description: 'Drop raw talking-head footage and get jump cuts, captions, and motion graphics automatically.',
  },
  {
    id: 'image',
    title: '4K Product & Photo Studio',
    tag: 'AI Photos',
    imageSrc: '/media/landing/features/photo-studio.jpg',
    imageAlt: '4K commercial product photography on dark slate',
    imagePosition: 'object-center',
    description: 'Create studio-lit product photography, model shoots, and campaign visuals in one step.',
  },
  {
    id: 'ugc',
    title: 'One-Click UGC Ads',
    tag: 'UGC Engine',
    imageSrc: '/media/landing/features/ugc-ads.jpg',
    imageAlt: 'Natural-light creator showcasing a product in a UGC ad',
    imagePosition: 'object-top',
    description: 'Pair a character and product to generate scroll-stopping creator ads and unboxings fast.',
  },
  {
    id: 'cinematic-studio',
    title: 'Cinema Previs & Film',
    tag: 'Widescreen',
    imageSrc: '/media/landing/features/cinema-director.jpg',
    imageAlt: 'Widescreen cinematic night avenue film frame',
    imagePosition: 'object-center',
    description: 'Control camera movement, lens framing, and lighting to direct full cinematic scenes.',
  },
  {
    id: 'remix',
    title: 'Remix & Object Swap',
    tag: 'Remix',
    imageSrc: '/media/landing/features/remix-swap.jpg',
    imageAlt: 'Editorial fashion portrait with studio lighting',
    imagePosition: 'object-[center_20%]',
    description: 'Swap products, wardrobes, or scenes inside existing videos while keeping motion natural.',
  },
  {
    id: 'pricing',
    title: 'Pay As You Go Freedom',
    tag: 'No Lock-In',
    imageSrc: '/media/landing/features/pay-as-you-go.jpg?v=2',
    imageAlt: 'Matte-black contactless Shorts credit card, smoked-glass tokens, and unlocked padlock on dark slate',
    imagePosition: 'object-center',
    description: 'One universal balance across every studio with zero monthly subscription commitment.',
  },
];

export const UGC_STEPS = [
  { n: '01', label: 'Pick Character' },
  { n: '02', label: 'Drop Product' },
  { n: '03', label: 'Choose Format' },
  { n: '04', label: 'Auto Script' },
  { n: '05', label: 'Export Ready Ad' },
];
