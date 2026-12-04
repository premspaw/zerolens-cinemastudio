import { compatibleLandingVideo } from '../../config/landingMedia';
import { resolveUrl } from '../../config/apiConfig';

export const resolveLandingAsset = (url) => {
  if (!url) return '';
  const cleanUrl = typeof url === 'string' ? url : url?.default || '';
  if (!cleanUrl) return '';
  return compatibleLandingVideo(cleanUrl) || resolveUrl(cleanUrl);
};

const TAG_NORMALIZATION = {
  'ALL MIX': 'All Mix',
  'NEW TAG': 'Creator Reel',
  'FOOD INFLUNCER': 'Food Creator',
  'FOOD VLOG': 'Food Reel',
  VLOG: 'Creator Vlog',
  UGC: 'My Ad',
  'MY AD': 'My Ad',
  'MICRO DRAMA': 'Micro Drama',
  MICRODRAMA: 'Micro Drama',
  TRENDING: 'Trending',
  MARKETING: 'Marketing',
  'VIRAL REEL': 'Viral Reel',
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

function inferMediaType(src, explicitType) {
  if (explicitType === 'image' || explicitType === 'video') return explicitType;
  const clean = String(src || '').split('?')[0].toLowerCase();
  if (/\.(jpg|jpeg|png|webp|avif|gif)$/.test(clean)) return 'image';
  return 'video';
}

export function normalizeMediaList(items, fallbackTag, prefix) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => Boolean(item?.src && String(item.src).trim()))
    .map((item, idx) => {
      const name = cleanMediaLabel(item.name, `${fallbackTag} ${idx + 1}`);
      const tag = cleanMediaTag(item.tag, fallbackTag);
      const mediaType = inferMediaType(item.src, item.mediaType || item.type);
      return {
        id: `${prefix}-${idx}-${item.src}`,
        src: item.src,
        mediaType,
        poster: item.poster || item.thumbnail || null,
        tag,
        name,
        description: String(item.description || item.seoDescription || '').trim(),
        alt: String(item.alt || item.seoAlt || `${name} - ${tag} produced in ZeroLens AI Studio`).trim(),
        ctaUrl: String(item.ctaUrl || '').trim(),
        sourceLink: String(item.sourceLink || '').trim(),
        uploadedAt: item.uploadedAt || null,
        meta: item.meta || '9:16 · Studio Output',
      };
    });
}

export const HERO_HIGHLIGHTS = [
  'Just Talk, AI Edits Your Reels',
  'Instant Viral Reels & UGC Ads',
  'Trending Carousels & Brand Kit',
  'Make Micro Dramas & Avatars',
  'Zero Tech Skills, Just Clicks',
  'Pay As You Go Freedom',
];

export const LENS_CATEGORIES = [
  {
    id: 'all-mix',
    focal: '12mm',
    aperture: 'f/1.4',
    label: 'All Mix',
    shortDesc: 'Every studio format mixed together — reels, UGC ads, cinema & 4K creatives',
    featureId: 'edits',
    assetKey: 'allMixAssets',
    isAllMix: true,
    defaultTag: 'ALL MIX',
    seoRoute: '/',
  },
  {
    id: 'reels',
    focal: '18mm',
    aperture: 'f/1.4',
    label: 'Viral Short Reel',
    shortDesc: 'Auto-cut 9:16 hooks, kinetic captions & SFX',
    featureId: 'edits',
    assetKey: 'viralReelsAssets',
    legacyFallbackKey: 'gallery',
    defaultTag: 'VIRAL REEL',
    seoRoute: '/edits',
  },
  {
    id: 'ugc',
    focal: '24mm',
    aperture: 'f/1.8',
    label: 'My Ad · UGC',
    shortDesc: 'Creator demos, unboxings & ad hooks',
    featureId: 'ugc',
    assetKey: 'ugcAssets',
    defaultTag: 'MY AD',
    seoRoute: '/ugc',
  },
  {
    id: 'micro-drama',
    focal: '35mm',
    aperture: 'f/1.4',
    label: 'Micro Drama',
    shortDesc: 'Episodic stories, suspense & cinema scenes',
    featureId: 'cinematic-studio',
    assetKey: 'microDramaAssets',
    legacyFallbackKey: 'cinemaAssets',
    defaultTag: 'MICRO DRAMA',
    seoRoute: '/cinematic-studio',
  },
  {
    id: 'marketing',
    focal: '50mm',
    aperture: 'f/1.2',
    label: 'Marketing',
    shortDesc: 'Brand promos, commercials & carousels',
    featureId: 'marketing',
    assetKey: 'marketingAssets',
    legacyFallbackKey: 'productAssets',
    defaultTag: 'MARKETING',
    seoRoute: '/marketing',
  },
  {
    id: 'trending',
    focal: '70mm',
    aperture: 'f/1.6',
    label: 'Trending',
    shortDesc: 'Viral formats, remixes & motion templates',
    featureId: 'templates',
    assetKey: 'trendingAssets',
    defaultTag: 'TRENDING',
    seoRoute: '/templates',
  },
  {
    id: 'creatives',
    focal: '85mm',
    aperture: 'f/1.4',
    label: '4K Creatives',
    shortDesc: 'Editorial shoots, hero packshots & ads',
    featureId: 'image',
    assetKey: 'creativeAssets',
    legacyFallbackKey: 'productAssets',
    defaultTag: 'CREATIVE',
    seoRoute: '/image',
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
    imageSrc: '/media/landing/features/auto-edits.webp',
    imageAlt: 'Creator recording a talking-head reel in a modern studio',
    imagePosition: 'object-center',
    description: 'Drop raw talking-head footage and get jump cuts, captions, and motion graphics automatically.',
  },
  {
    id: 'image',
    title: '4K Product & Photo Studio',
    tag: 'AI Photos',
    imageSrc: '/media/landing/features/photo-studio.webp',
    imageAlt: '4K commercial product photography on dark slate',
    imagePosition: 'object-center',
    description: 'Create studio-lit product photography, model shoots, and campaign visuals in one step.',
  },
  {
    id: 'ugc',
    title: 'One-Click UGC Ads',
    tag: 'UGC Engine',
    imageSrc: '/media/landing/features/ugc-ads.webp',
    imageAlt: 'Natural-light creator showcasing a product in a UGC ad',
    imagePosition: 'object-top',
    description: 'Pair a character and product to generate scroll-stopping creator ads and unboxings fast.',
  },
  {
    id: 'cinematic-studio',
    title: 'Cinema Previs & Film',
    tag: 'Widescreen',
    imageSrc: '/media/landing/features/cinema-director.webp',
    imageAlt: 'Widescreen cinematic night avenue film frame',
    imagePosition: 'object-center',
    description: 'Control camera movement, lens framing, and lighting to direct full cinematic scenes.',
  },
  {
    id: 'remix',
    title: 'Remix & Object Swap',
    tag: 'Remix',
    imageSrc: '/media/landing/features/remix-swap.webp',
    imageAlt: 'Editorial fashion portrait with studio lighting',
    imagePosition: 'object-[center_20%]',
    description: 'Swap products, wardrobes, or scenes inside existing videos while keeping motion natural.',
  },
  {
    id: 'pricing',
    title: 'Pay As You Go Freedom',
    tag: 'No Lock-In',
    imageSrc: '/media/landing/features/pay-as-you-go.webp?v=2',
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
