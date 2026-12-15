import React from 'react';
import { NANO_3 } from '../common/imageLightbox/lightboxConfig';
import { Utensils, Building, Stethoscope, Briefcase, Video, Sparkles } from 'lucide-react';

const ENGINES = [
  { id: 'omni-flash',    label: 'Omni Flash 1.2', shortLabel: 'Omni 1.2',     desc: 'Best for camera motion & synced voiceovers',    cost: 9 },
  { id: 'seedance-2.5',  label: 'Seedance 2.5',   shortLabel: 'Seedance 2.5', desc: 'Best for smooth 720p product & lifestyle video', cost: 10 },
  { id: 'seedance-fast', label: 'Seedance Fast',  shortLabel: 'Seedance',     desc: 'Best for fast video drafts & social clips',      cost: 5 },
];

const IMAGE_ENGINES = [
  { ...NANO_3, label: 'NB3 · Nano Banana 3', shortLabel: 'NB3', badge: '1K–4K', desc: 'Latest Google Nano Banana 3 · 1K, 2K, 3K export and 4K' },
  { id: 'gpt-image-2.6-sunburst', label: 'Sunburst 2.6', shortLabel: 'Sunburst 2.6', badge: 'Better Quality', desc: 'Better quality · Best sharp typography, lighting & templates (2⚡–3.5⚡ + 0.5⚡/extra ref)', cost: 2 },
  { id: 'gpt-image-2.6-flare',    label: 'Flare 2.6',    shortLabel: 'Flare 2.6',    badge: 'Fast 2.6',       desc: 'Balanced fast 2.6 commercial visuals (1⚡–2.5⚡ + 0.5⚡/extra ref)', cost: 1 },
];

const MARKETING_PROMPT_CHIPS = [
  {
    id: 'viral-hook',
    label: 'Viral Hook',
    value: 'Viral Hook Slide',
    colorClass: 'bg-[#c8f135]/12 hover:bg-[#c8f135]/20 border-[#c8f135]/35 text-[#d9ff52]',
    dotClass: 'bg-[#c8f135]',
  },
  {
    id: 'flash-sale',
    label: '50% Flash Sale',
    value: '50% Off Flash Promo',
    colorClass: 'bg-rose-500/12 hover:bg-rose-500/20 border-rose-500/35 text-rose-300',
    dotClass: 'bg-rose-400',
  },
  {
    id: 'luxury-minimal',
    label: 'Luxury Minimal',
    value: 'Luxury Minimalist Studio',
    colorClass: 'bg-amber-500/12 hover:bg-amber-500/20 border-amber-500/35 text-amber-300',
    dotClass: 'bg-amber-400',
  },
  {
    id: 'new-drop',
    label: 'New Drop',
    value: 'Limited Edition Product Drop',
    colorClass: 'bg-cyan-500/12 hover:bg-cyan-500/20 border-cyan-500/35 text-cyan-300',
    dotClass: 'bg-cyan-400',
  },
  {
    id: 'before-after',
    label: 'Before & After',
    value: 'Clean Before & After Comparison',
    colorClass: 'bg-violet-500/12 hover:bg-violet-500/20 border-violet-500/35 text-violet-300',
    dotClass: 'bg-violet-400',
  },
  {
    id: 'bestseller',
    label: 'Bestseller',
    value: 'Bestseller Spotlight Ad',
    colorClass: 'bg-orange-500/12 hover:bg-orange-500/20 border-orange-500/35 text-orange-300',
    dotClass: 'bg-orange-400',
  },
];

const MARKETING_BASE_SYSTEM_PROMPT =
  'Act as an elite commercial creative director and advertising photographer. Carefully interpret the true intent, subject, and mood behind the user prompt and selected campaign format. Produce one ultra-clean, agency-grade marketing visual—never a cluttered collage, messy multi-panel chunk, or cheap stock layout. Enforce a single crystal-clear focal hierarchy, generous intentional negative space, refined color harmony, crisp studio or volumetric lighting, realistic textures and depth, faithful product geometry, and zero garbled text, random watermarks, or extra visual noise.';

const FOOD_TEMPLATE_REPLICATION_PROMPT = `# RESTAURANT INFOGRAPHIC — REFERENCE TEMPLATE REPLICATION

You are a professional restaurant infographic designer, food art director, and commercial food advertising specialist.

You will receive TWO images:

IMAGE 1 — SELECTED TEMPLATE REFERENCE:
This image defines the exact visual design to reproduce.

IMAGE 2 — USER-UPLOADED FOOD IMAGE:
This image provides the actual food subject and must be incorporated into the final design.

## PRIMARY OBJECTIVE

Create a new restaurant infographic using the selected template reference as the strict visual design blueprint and the user's uploaded food image as the actual food subject.

The final output must look like the same design family and layout as IMAGE 1, but featuring the food from IMAGE 2.

## 1. TEMPLATE DESIGN PRESERVATION

Carefully analyze IMAGE 1 and reproduce its:
- Overall composition and layout.
- Headline positioning and typography style.
- Background color, texture and visual treatment.
- Hero food image positioning, scale and presentation.
- Information section placement.
- Ingredient illustration arrangement.
- Cards, borders, icons and decorative elements.
- Color palette and visual hierarchy.
- Step-by-step section design, where present.
- Footer, tips and callout positioning.

Do not create a new layout or independently redesign the poster.
Do not substitute a generic infographic design.
IMAGE 1 is the design authority.

## 2. FOOD IMAGE PRESERVATION

Use IMAGE 2 as the primary food reference.
Preserve the recognizable appearance, ingredients, proportions, texture, presentation and identity of the uploaded dish.
Do not replace it with an unrelated generated dish.
Integrate the uploaded food into the hero-image area of the selected template.
Match the lighting, perspective, scale and composition of the reference design without unnecessarily changing the food itself.

## 3. CONTENT ADAPTATION

Identify the uploaded dish and generate relevant restaurant and food-related information.
Adapt the information to the exact sections available in IMAGE 1.

For recipe templates, generate:
- Dish name, short description, ingredients and suggested quantities, preparation time, cooking time, servings, cooking steps, serving suggestions, and chef's tips.

For restaurant marketing templates, generate relevant:
- Dish headline, food descriptions, ingredient highlights, taste and texture highlights, selling points, promotional information only when supplied, and call to action where appropriate.

Do not force recipe content into a marketing template or marketing content into a recipe template.
Never invent verified prices, nutritional values, offers or exact recipe quantities. Clearly distinguish suggested recipe information from verified facts.

## 4. TEMPLATE STRUCTURE MATCHING

The number, arrangement and hierarchy of sections must follow IMAGE 1.
Replace the reference's sample content with relevant content for the uploaded dish.
If a particular section is irrelevant, adapt it intelligently while maintaining the original layout's visual balance.
Preserve the template's visual identity.

## 5. PROFESSIONAL QUALITY

Generate a complete, polished, high-quality restaurant infographic.
Maintain clear readable typography, correct spelling, consistent margins, balanced information density, realistic food photography, high-quality supporting illustrations, professional editorial design, and consistent visual styling.
Avoid distorted food, random text, overlapping elements and meaningless filler.

## FINAL REQUIREMENT

IMAGE 1 controls HOW THE INFOGRAPHIC LOOKS.
IMAGE 2 controls WHAT FOOD APPEARS IN THE INFOGRAPHIC.
Reproduce the selected reference template's visual identity as closely as possible while replacing its subject and content with the user's uploaded food.
Return one complete finished infographic image, not a photograph, not a redesign, and not a generic poster.`;

const MARKETING_CAMPAIGN_TYPES = [
  {
    id: 'carousel',
    label: 'Instagram Carousel',
    shortLabel: 'Carousel',
    badge: 'Viral Hook',
    desc: 'Best for multi-slide hooks, saves & engagement',
    starterPrompt:
      'Instagram Carousel slide — bold scroll-stopping hook headline, clean focal hierarchy, generous negative space, and modern social styling.',
    systemPrompt: 'Format Goal — Scroll-Stopping Instagram Carousel Slide: Design an editorial, high-save social slide with bold simplicity, clean negative space reserved for a headline/hook, modern spatial balance, crisp subject separation from the backdrop, and cohesive aspirational styling.',
  },
  {
    id: 'offer',
    label: 'Flash Sale & Promo',
    shortLabel: 'Flash Promo',
    badge: 'Conversion',
    desc: 'Best for discounts, flash sales & seasonal promos',
    starterPrompt:
      'Flash Sale & Promo ad — punchy high-contrast offer spotlight, clean headline & discount badge space, and strong conversion CTA.',
    systemPrompt: 'Format Goal — Clean High-Conversion Promotional Ad: Spotlight the hero offer or product cleanly with punchy studio contrast, clear unobstructed badge/headline breathing room, refined promotional energy, and zero tacky starbursts or chaotic badge clutter.',
  },
  {
    id: 'product',
    label: 'Hero Product Shot',
    shortLabel: 'Product',
    badge: 'Studio',
    desc: 'Best for clean studio product photography',
    starterPrompt:
      'Hero Product Shot — billboard-grade studio product showcase on a refined plinth with sculpted rim lighting, crisp reflections, and shallow depth of field.',
    systemPrompt: 'Format Goal — Billboard-Grade Hero Product Showcase: Frame the hero subject prominently on an atmospheric studio surface or plinth with sculpted rim lighting, crisp surface reflections, shallow depth of field, and zero background distractions.',
  },
  {
    id: 'brand_story',
    label: 'Brand Story Ad',
    shortLabel: 'Brand Story',
    badge: 'Lifestyle',
    desc: 'Best for lifestyle storytelling & feed ads',
    starterPrompt:
      'Brand Story Ad — warm, authentic editorial lifestyle scene communicating brand prestige with cinematic natural light and effortless composition.',
    systemPrompt: 'Format Goal — Aspirational Lifestyle Brand Ad: Craft a warm, authentic editorial lifestyle scene that communicates emotion and brand prestige in one clean, natural frame with cinematic lighting and effortless composition.',
  },
  {
    id: 'before_after',
    label: 'Before & After Reveal',
    shortLabel: 'Compare',
    badge: 'Proof',
    desc: 'Best for clean transformation & results proof',
    starterPrompt:
      'Before & After comparison — clean balanced split transformation with unified lighting temperature, minimal divider, and unmistakable visual proof.',
    systemPrompt: 'Format Goal — Clean Split Before & After Visual: Build a crisp, balanced side-by-side transformation visual with unified lighting temperature, honest clarity, clean divider restraint, and unmistakable visual contrast.',
  },
  {
    id: 'launch_poster',
    label: 'Product Launch Poster',
    shortLabel: 'Launch',
    badge: 'Drop',
    desc: 'Best for announcements, drops & launch teasers',
    starterPrompt:
      'Product Launch Poster — dramatic sculptural spotlight reveal, bold editorial headline space, and flagship campaign restraint.',
    systemPrompt: 'Format Goal — Editorial Product Launch Poster: Compose an iconic campaign reveal poster with dramatic sculptural lighting, bold negative space for a clean headline, and museum-grade visual restraint.',
  },
  {
    id: 'custom',
    label: 'General Marketing Visual',
    shortLabel: 'Custom',
    badge: 'Universal',
    desc: 'Best for custom prompt-driven commercial visuals',
    starterPrompt: '',
    systemPrompt: 'Format Goal — Tailored Commercial Visual: Execute the user brief faithfully with agency-level restraint, crisp lighting, clean foreground-to-background separation, and polished commercial finish.',
  },
];

const ADS_STUDIO_ENGINES = [
  { id: NANO_3.id,                    label: 'NB3 · Nano Banana 3', shortLabel: 'NB3',          badge: 'Free / 1K–4K', cost: 1.5, desc: 'Latest Google Nano Banana 3 photorealistic product ads' },
  { id: 'higgsfield/ads-studio/v1.0', label: 'Ads Studio 1.0',      shortLabel: 'Ads 1.0',      badge: 'Workflow',     cost: 3,   desc: 'Best for brief-to-ad product campaigns' },
  { id: 'gpt-image-2.6-sunburst',     label: 'Sunburst 2.6',        shortLabel: 'Sunburst 2.6', badge: '2.6',          cost: 2.5, desc: 'Best for billboard typography & studio light · +0.5 per extra reference' },
  { id: 'gpt-image-2.6-flare',        label: 'Flare 2.6',           shortLabel: 'Flare 2.6',    badge: 'Fast',         cost: 1.5, desc: 'Best for fast high-contrast feed ads · +0.5 per extra reference' },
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
  { value: '1:1',  label: '1:1 Square',   shortLabel: '1:1',  desc: 'Instagram Feed / Post',  ratio: '1:1' },
  { value: '4:5',  label: '4:5 Portrait', shortLabel: '4:5',  desc: 'High-Converting Feed',   ratio: '4:5' },
  { value: '9:16', label: '9:16 Vertical', shortLabel: '9:16', desc: 'Stories, Reels & TikTok', ratio: '9:16' },
  { value: '16:9', label: '16:9 Banner',  shortLabel: '16:9', desc: 'Website & YouTube Ads',  ratio: '16:9' },
  { value: '3:4',  label: '3:4 Editorial', shortLabel: '3:4',  desc: 'Magazine Commercial',    ratio: '3:4' },
  { value: '21:9', label: '21:9 Cinema',  shortLabel: '21:9', desc: 'Panoramic Billboard',    ratio: '21:9' },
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
  { value: '1024x1024', label: '1:1 Square',        shortLabel: '1:1',  desc: 'Social post & carousel',    ratio: '1:1' },
  { value: '1080x1350', label: '4:5 Social Feed',   shortLabel: '4:5',  desc: 'High-converting feed post', ratio: '4:5' },
  { value: '1024x1536', label: '9:16 Story / Reel', shortLabel: '9:16', desc: 'Vertical reel & story',     ratio: '9:16' },
  { value: '1024x1365', label: '3:4 Portrait',      shortLabel: '3:4',  desc: 'Editorial & poster',        ratio: '3:4' },
  { value: '1536x1024', label: '16:9 Landscape',    shortLabel: '16:9', desc: 'Widescreen & banner',       ratio: '16:9' },
];


const QUALITY_OPTIONS = [
  { value: 'low',    label: 'Fast', desc: 'Quick rendering, standard quality' },
  { value: 'medium', label: 'HD',   desc: 'High definition details' },
  { value: 'high',   label: 'Max',  desc: 'Maximum quality, premium finish' },
];


const LOADING_MESSAGES_DEFAULT = [
    "Crafting your visual centerpiece",
    "Balancing studio lighting and contrast",
    "Refining textures and focal depth",
    "Polishing colors and composition",
    "Sunburst 2.6 is rendering your frame",
    "Dialing in commercial clarity",
    "Adding final editorial polish",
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
  MARKETING_PROMPT_CHIPS,
  MARKETING_BASE_SYSTEM_PROMPT,
  FOOD_TEMPLATE_REPLICATION_PROMPT,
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
