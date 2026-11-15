import React from 'react';
import { Utensils, Building, Stethoscope, Briefcase, Video, Sparkles } from 'lucide-react';

const ENGINES = [
  { id: 'omni-flash',    label: 'Omni Flash 1.1', desc: 'Best for camera motion & synced voiceovers',    cost: 5 },
  { id: 'seedance-2.5',  label: 'Seedance 2.5',   desc: 'Best for smooth 720p product & lifestyle video', cost: 10 },
  { id: 'seedance-fast', label: 'Seedance Fast',  desc: 'Best for fast video drafts & social clips',      cost: 5 },
  { id: 'seedace',       label: 'Seedance 2.0',   desc: 'Best for crisp 1080p cinematic ads',             cost: 15 },
];

const IMAGE_ENGINES = [
  { id: 'gpt-image-2.5-sunburst', label: 'GPT 2.5 Sunburst', desc: 'Best for precision edits & studio lighting',  cost: 2.5 },
  { id: 'gpt-image-2.5-flare',    label: 'GPT 2.5 Flare',    desc: 'Best for fast everyday marketing visuals',    cost: 1.5 },
  { id: 'nano-banana-2',          label: 'Nano Banana 2',    desc: 'Best for photorealistic product shots',       cost: 1 },
  { id: 'nano-banana-pro',        label: 'Nano Banana Pro',  desc: 'Best for ultra-sharp luxury detail',          cost: 3 },
  { id: 'gpt-image-2',            label: 'GPT Image Pro',    desc: 'Best for posters, layouts & clean text',      cost: 2 },
];

const MARKETING_BASE_SYSTEM_PROMPT =
  'Act as an elite commercial creative director and advertising photographer. Carefully interpret the true intent, subject, and mood behind the user prompt and selected campaign format. Produce one ultra-clean, agency-grade marketing visual—never a cluttered collage, messy multi-panel chunk, or cheap stock layout. Enforce a single crystal-clear focal hierarchy, generous intentional negative space, refined color harmony, crisp studio or volumetric lighting, realistic textures and depth, faithful product geometry, and zero garbled text, random watermarks, or extra visual noise.';

const MARKETING_CAMPAIGN_TYPES = [
  {
    id: 'carousel',
    label: 'Instagram Carousel (Viral)',
    badge: 'Viral Hook',
    desc: 'Best for multi-slide hooks, saves & engagement',
    systemPrompt: 'Format Goal — Scroll-Stopping Instagram Carousel Slide: Design an editorial, high-save social slide with bold simplicity, clean negative space reserved for a headline/hook, modern spatial balance, crisp subject separation from the backdrop, and cohesive aspirational styling.',
  },
  {
    id: 'offer',
    label: 'Special Offer / Flash Promo',
    badge: 'High Conversion',
    desc: 'Best for discounts, flash sales & seasonal promos',
    systemPrompt: 'Format Goal — Clean High-Conversion Promotional Ad: Spotlight the hero offer or product cleanly with punchy studio contrast, clear unobstructed badge/headline breathing room, refined promotional energy, and zero tacky starbursts or chaotic badge clutter.',
  },
  {
    id: 'product',
    label: 'Hero Product Showcase',
    badge: 'Studio Commercial',
    desc: 'Best for clean studio product photography',
    systemPrompt: 'Format Goal — Billboard-Grade Hero Product Showcase: Frame the hero subject prominently on an atmospheric studio surface or plinth with sculpted rim lighting, crisp surface reflections, shallow depth of field, and zero background distractions.',
  },
  {
    id: 'brand_story',
    label: 'Brand Story / Social Ad',
    badge: 'Lifestyle Branding',
    desc: 'Best for lifestyle storytelling & feed ads',
    systemPrompt: 'Format Goal — Aspirational Lifestyle Brand Ad: Craft a warm, authentic editorial lifestyle scene that communicates emotion and brand prestige in one clean, natural frame with cinematic lighting and effortless composition.',
  },
  {
    id: 'custom',
    label: 'General Marketing Visual',
    badge: 'Universal',
    desc: 'Best for custom prompt-driven commercial visuals',
    systemPrompt: 'Format Goal — Tailored Commercial Visual: Execute the user brief faithfully with agency-level restraint, crisp lighting, clean foreground-to-background separation, and polished commercial finish.',
  },
];

const ADS_STUDIO_ENGINES = [
  { id: 'higgsfield/ads-studio/v1.0', label: 'Ads Studio 1.0',      badge: '1.0 Workflow',  cost: 3,   desc: 'Best for brief-to-ad product campaigns' },
  { id: 'openai-2.5-sunburst',        label: 'Studio Sunburst 2.5', badge: 'Billboard Pro', cost: 2.5, desc: 'Best for billboard typography & studio light' },
  { id: 'openai-2.5-flare',           label: 'Studio Flare 2.5',    badge: 'Ultra-Fast',    cost: 1.5, desc: 'Best for fast high-contrast feed ads' },
  { id: 'nano-banana-pro',            label: 'Nano Banana Pro',     badge: '4K Studio',     cost: 1,   desc: 'Best for 4K photorealistic product ads' },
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
  MARKETING_BASE_SYSTEM_PROMPT,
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
