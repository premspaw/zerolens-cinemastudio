import React from 'react';
import { Utensils, Building, Stethoscope, Briefcase, Video, Sparkles } from 'lucide-react';

const ENGINES = [
  { id: 'omni-flash',                    label: 'Omni Flash 1.1',  icon: '✨', desc: 'Google Gemini Omni Flash 1.1 — Multimodal Camera & Voice (5⚡/s)', cost: 5 },
  { id: 'seedance-2.5',                  label: 'Seedance 2.5',    icon: '⚡', desc: 'ByteDance — 8⚡/s (480p) / 10⚡/s (720p)', cost: 10 },
  { id: 'seedance-fast',                 label: 'Seedance Fast',   icon: '🚀', desc: 'ByteDance — 5⚡/s (480p/720p)', cost: 5 },
  { id: 'seedace',                       label: 'Seedance 2.0',    icon: '🎯', desc: 'ByteDance — 15⚡/s (720p) / 35⚡/s (1080p)', cost: 15 },
];

const IMAGE_ENGINES = [
  { id: 'gpt-image-2.5-sunburst', label: 'GPT 2.5 Sunburst', icon: '☀️', desc: 'OpenAI 2.5 — Editing precision & highest quality — 2.5⚡', cost: 2.5 },
  { id: 'gpt-image-2.5-flare',    label: 'GPT 2.5 Flare',    icon: '✨', desc: 'OpenAI 2.5 — Ultra-fast everyday image gen — 1.5⚡',       cost: 1.5 },
  { id: 'nano-banana-2',          label: 'Nano Banana 2',    icon: '🎨', desc: 'Google highest-fidelity photo gen — 1⚡ flat rate',          cost: 1 },
  { id: 'nano-banana-pro',        label: 'Nano Banana Pro',  icon: '💎', desc: 'Google maximum fidelity image engine — 3⚡ flat rate',       cost: 3 },
  { id: 'gpt-image-2',            label: 'GPT Image Pro',    icon: '🤖', desc: 'OpenAI layout & text design — 2⚡ flat rate',                 cost: 2 },
];

const MARKETING_CAMPAIGN_TYPES = [
  {
    id: 'carousel',
    label: 'Instagram Carousel (Viral)',
    icon: '🎠',
    badge: 'Viral Hook',
    desc: 'Trending Instagram carousel slide, hooks viewers, high conversion & saves',
    systemPrompt: 'Think like you are a biggest carousel, trending Instagram carousel maker, and which goes viral. Create a high-converting, visually arresting, scroll-stopping Instagram carousel slide designed to drive viral engagement, high saves, and shares. Ensure clean negative space for typography, modern editorial layout, dynamic visual hierarchy, and stunning commercial aesthetics.',
  },
  {
    id: 'offer',
    label: 'Special Offer / Flash Promo',
    icon: '🏷️',
    badge: 'High Conversion',
    desc: 'High-converting discount, promotional sale, seasonal offer campaign',
    systemPrompt: 'Think like an elite commercial advertising director. Create a high-converting promotional offer marketing visual for a special promotional sale or discount. Include bold commercial visual impact, clear focal space for discount text and call-to-action badges, vibrant promotional energy, and premium brand aesthetics.',
  },
  {
    id: 'product',
    label: 'Hero Product Showcase',
    icon: '📦',
    badge: 'Studio Commercial',
    desc: 'Commercial product photography with premium lighting and studio background',
    systemPrompt: 'Think like a master commercial product photographer and brand advertising specialist. Showcase this product as a hero commercial subject with luxury studio lighting, crisp textures, elegant reflections, volumetric depth, and billboard-grade commercial aesthetics.',
  },
  {
    id: 'brand_story',
    label: 'Brand Story / Social Ad',
    icon: '🚀',
    badge: 'Lifestyle Branding',
    desc: 'Engaging brand lifestyle visual for social feeds and digital ads',
    systemPrompt: 'Think like a creative brand strategist and viral social media marketer. Produce an aspirational, authentic brand lifestyle visual that tells a powerful story, evokes emotion, and positions the brand as premium and culturally relevant.',
  },
  {
    id: 'custom',
    label: 'General Marketing Visual',
    icon: '✨',
    badge: 'Universal',
    desc: 'Standard commercial visual based strictly on your prompt description',
    systemPrompt: 'Think like a professional commercial marketing designer. Create a high-impact, professional advertising visual with refined composition, high contrast, balanced color harmony, and commercial marketing aesthetics.',
  },
];

const ADS_STUDIO_ENGINES = [
  { id: 'higgsfield/ads-studio/v1.0', label: 'Ads Studio 1.0', icon: '⚡', badge: '1.0 Workflow', cost: 3, desc: 'Brief-to-ad commercial creative workflow with product preservation' },
  { id: 'openai-2.5-sunburst', label: 'Studio Sunburst 2.5', icon: '☀️', badge: 'Billboard Pro', cost: 2.5, desc: 'Highest fidelity advertising typography and lighting' },
  { id: 'openai-2.5-flare', label: 'Studio Flare 2.5', icon: '✨', badge: 'Ultra-Fast', cost: 1.5, desc: 'Fast, high-contrast commercial social feed ads' },
  { id: 'nano-banana-pro', label: 'Nano Banana Pro', icon: '💎', badge: '4K Studio', cost: 1, desc: 'Google 4K photorealistic studio rendering' },
];

const ADS_NICHES = [
  'Beauty & Skincare',
  'Tech & Gadgets',
  'Fashion & Apparel',
  'Food & Beverage',
  'Fitness & Wellness',
  'Luxury Goods & Watches',
  'Home & Furniture',
  'SaaS & Digital Apps'
];

const ADS_TARGET_AUDIENCES = [
  'Gen Z Trendsetters',
  'Busy Working Professionals',
  'High-Net-Worth Luxury',
  'Fitness Enthusiasts',
  'Eco-Conscious Shoppers',
  'Moms & Families'
];

const ADS_ASPECT_RATIOS = [
  { value: '1:1', label: '1:1 Square', desc: 'Instagram Feed / Post', ratio: '1:1' },
  { value: '4:5', label: '4:5 Portrait', desc: 'High-Converting Feed', ratio: '4:5' },
  { value: '9:16', label: '9:16 Vertical', desc: 'Stories, Reels & TikTok', ratio: '9:16' },
  { value: '16:9', label: '16:9 Banner', desc: 'Website & YouTube Ads', ratio: '16:9' },
  { value: '3:4', label: '3:4 Editorial', desc: 'Magazine Commercial', ratio: '3:4' },
  { value: '21:9', label: '21:9 Cinema', desc: 'Panoramic Billboard', ratio: '21:9' },
];

const ADS_PROMPT_PRESETS = [
  {
    label: 'Luxury Minimal',
    prompt: 'Minimalist luxury hero advertisement. The product floats elegantly over polished dark slate and soft water ripples. Dramatic volumetric rim lighting, subtle morning mist, ultra-clean commercial composition.'
  },
  {
    label: 'Viral Social Pop',
    prompt: 'Bold vibrant commercial ad. Punchy candy-colored pastel background with high contrast shadows. Dynamic floating elements, energetic studio strobe lights, crisp billboard clarity.'
  },
  {
    label: 'Organic Lifestyle',
    prompt: 'Warm golden hour lifestyle advertisement. The product placed naturally on a raw light oak wooden surface next to fresh botanical flora. Soft sun flare, organic textures, editorial magazine aesthetic.'
  },
  {
    label: 'Cyber Studio',
    prompt: 'Futuristic commercial visual with sleek neon cyber accents. Dark reflective obsidian surface, moody anamorphic blue and violet backlight, ultra-sharp reflections, 8K commercial product showcase.'
  }
];

const DURATION_OPTIONS = [
  { value: 5,  label: '5 Seconds',  desc: 'Quick burst — ideal for ads' },
  { value: 8,  label: '8 Seconds',  desc: 'Standard — cinematic shots' },
  { value: 10, label: '10 Seconds', desc: 'Extended — full scenes' },
  { value: 15, label: '15 Seconds', desc: 'Extended scene — maximum duration' },
];

const SEEDANCE_DURATION_OPTIONS = [
  { value: 5,  label: '5 Seconds',  desc: 'Quick burst — ideal for ads' },
  { value: 10, label: '10 Seconds', desc: 'Standard narrative length' },
  { value: 15, label: '15 Seconds', desc: 'Extended scene — maximum duration' },
];

const VEO_DURATION_OPTIONS = [
  { value: 4,  label: '4 Seconds',  desc: 'Quick cut — fast-paced narrative' },
  { value: 6,  label: '6 Seconds',  desc: 'Standard — balanced movement' },
  { value: 8,  label: '8 Seconds',  desc: 'Extended — maximum duration' },
];

const OMNI_DURATION_OPTIONS = [
  { value: 4,  label: '4 Seconds',  desc: 'Quick cut — fast-paced narrative' },
  { value: 6,  label: '6 Seconds',  desc: 'Standard — balanced movement' },
  { value: 10, label: '10 Seconds', desc: 'Long sequence — extended motion' },
  { value: 15, label: '15 Seconds', desc: 'Maximum duration — full cinematic action' },
];

const SIZE_OPTIONS = [
  { value: '1024x1024', label: '1:1 Square (Feed)',       desc: '1:1 social post & carousel', ratio: '1:1' },
  { value: '1024x1365', label: '3:4 Editorial Portrait',  desc: '3:4 magazine & commercial',  ratio: '3:4' },
  { value: '1080x1350', label: '4:5 Social Portrait',      desc: '4:5 high-converting feed',   ratio: '4:5' },
  { value: '1024x1792', label: '9:16 Story / Reel',        desc: '9:16 vertical video & story', ratio: '9:16' },
  { value: '1792x1024', label: '16:9 Landscape',           desc: '16:9 widescreen & website', ratio: '16:9' },
];


const QUALITY_OPTIONS = [
  { value: 'low',    label: 'Fast', desc: 'Quick rendering, standard quality' },
  { value: 'medium', label: 'HD',   desc: 'High definition details' },
  { value: 'high',   label: 'Max',  desc: 'Maximum quality, premium finish' },
];


const LOADING_MESSAGES_DEFAULT = [
    "✨ Crafting your culinary masterpiece…",
    "🍽️ Plating the perfect shot…",
    "🎨 Mixing colors and flavors…",
    "📸 Setting up the studio lighting…",
    "🌿 Adding the final garnish…",
    "🔥 Turning up the heat on your brand…",
    "💫 Sprinkling some magic…",
    "🍜 Your dish is almost camera-ready…",
    "🖌️ Painting with pixels…",
    "⚡ GPT Image 2 is cooking something special…",
    "🌟 Composing the perfect frame…",
    "🍣 Slicing, plating, perfecting…",
];

const LOADING_MESSAGES_REALESTATE = [
    "🏠 Staging your dream property…",
    "📐 Measuring the perfect angle…",
    "🌇 Setting up the golden hour lighting…",
    "🏡 Polishing every corner…",
    "🪟 Framing the perfect view…",
    "✨ Adding the finishing touches…",
    "🛋️ Furnishing with pixels…",
    "🌳 Landscaping the surroundings…",
    "📸 Capturing kerb appeal…",
    "🔑 Your listing is almost ready…",
];

const LOADING_MESSAGES = LOADING_MESSAGES_DEFAULT;


const CATEGORIES = [
    { id: 'food', label: 'Food & Beverage', icon: Utensils, color: 'text-orange-400', bg: 'bg-orange-400/10' },
    { id: 'realestate', label: 'Real Estate', icon: Building, color: 'text-blue-400', bg: 'bg-blue-400/10' },
    { id: 'medical', label: 'Medical', icon: Stethoscope, color: 'text-teal-400', bg: 'bg-teal-400/10' },
    { id: 'other', label: 'Others', icon: Briefcase, color: 'text-purple-400', bg: 'bg-purple-400/10' },
];

// GPT Image 2 cost in ₹ with 50% margin
const USD_TO_INR = 84;
const getGenerateCostINR = (quality, size) => {
    const isSquare = size === '1024x1024' || size === '2048x2048' || size === 'auto';
    let usd = 0.041;
    if (quality === 'low') {
        usd = isSquare ? 0.006 : 0.005;
    } else if (quality === 'medium') {
        usd = isSquare ? 0.053 : 0.041;
    } else if (quality === 'high') {
        usd = isSquare ? 0.211 : 0.165;
    }
    const usdWithMargin = usd * 1.5;
    return (usdWithMargin * USD_TO_INR).toFixed(2);
};

const TEMPLATES = { food: [], restaurant: [], realestate: [], medical: [], other: [] };

const VIDEO_CATEGORIES = [
    { id: 'product', label: 'Product', icon: Sparkles, color: 'text-lime-400' },
    { id: 'food', label: 'Food', icon: Utensils, color: 'text-orange-400' },
    { id: 'realestate', label: 'Real Estate', icon: Building, color: 'text-blue-400' },
    { id: 'brand', label: 'Brand', icon: Briefcase, color: 'text-purple-400' },
    { id: 'other', label: 'Others', icon: Video, color: 'text-pink-400' },
];

const VIDEO_TEMPLATES = {
    product: [
        { id: 'vt_product_1', name: 'Product Reveal', imageUrl: 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?w=400', prompt: 'Cinematic product reveal video. Slow motion camera push-in. Product rotates gracefully on a dark studio background. Dramatic lighting, volumetric fog, 4K quality.', aspect: '9/16' },
        { id: 'vt_product_2', name: 'Lifestyle Showcase', imageUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400', prompt: 'Lifestyle product video. Person using the product in a natural setting. Shallow depth of field, warm golden hour lighting, smooth tracking shot.', aspect: '16/9' },
    ],
    food: [
        { id: 'vt_food_1', name: 'Food Sizzle Reel', imageUrl: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400', prompt: 'Mouthwatering food video. Slow motion pour, steam rising, sizzle sounds. Close-up macro shots transitioning to full dish reveal. Warm studio lighting, 4K cinematic.', aspect: '9/16' },
        { id: 'vt_food_2', name: 'Chef Plating', imageUrl: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400', prompt: 'Chef plating video. Hands carefully arranging dish. Top-down and side angle shots. Restaurant ambiance lighting, elegant and professional.', aspect: '1/1' },
    ],
    realestate: [
        { id: 'vt_re_1', name: 'Property Tour', imageUrl: 'https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=400', prompt: 'Luxury property tour video. Smooth drone flyover transitioning to interior walkthrough. Golden hour exterior, warm interior lighting. Professional real estate cinematic.', aspect: '16/9' },
        { id: 'vt_re_2', name: 'Aerial Showcase', imageUrl: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=400', prompt: 'Aerial real estate showcase. Sweeping drone shot around property. Sunrise lighting, ultra-wide angle, slow smooth movement. 4K cinematic quality.', aspect: '16/9' },
    ],
    brand: [
        { id: 'vt_brand_1', name: 'Brand Intro', imageUrl: 'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?w=400', prompt: 'Dynamic brand intro video. Logo reveal with particle effects. Bold colors, modern typography animation, energetic camera movement. Corporate cinematic style.', aspect: '16/9' },
        { id: 'vt_brand_2', name: 'Social Story', imageUrl: 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=400', prompt: 'Instagram story style brand video. Vertical format, trendy transitions, vibrant colors. Quick cuts, bold text overlays, modern social media aesthetic.', aspect: '9/16' },
    ],
    other: [],
};

const LS_KEY = 'marketing_custom_templates';


export {
  ENGINES,
  IMAGE_ENGINES,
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
  LOADING_MESSAGES_REALESTATE,
  LOADING_MESSAGES,
  CATEGORIES,
  USD_TO_INR,
  getGenerateCostINR,
  TEMPLATES,
  VIDEO_CATEGORIES,
  VIDEO_TEMPLATES,
  LS_KEY
};
