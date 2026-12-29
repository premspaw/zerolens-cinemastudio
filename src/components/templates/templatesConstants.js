import { TrendingUp, Cake, Heart, Megaphone, Zap, Sparkles, Scissors } from 'lucide-react';
import { NANO3_SHORTS, nano3Resolution } from '../../config/nano3Pricing.js';

export const COLOR_GRADE_OPTIONS = [
  { id: 'original', label: 'Original' },
  { id: 'crisp_pop', label: 'Crisp Reel Pop' },
  { id: 'teal_orange', label: 'Teal & Orange' },
  { id: 'kodak_warm', label: 'Kodak Warm' },
  { id: 'moody_noir', label: 'Moody Dark' },
  { id: 'bw_editorial', label: 'B&W Editorial' },
];

export const HYBRID_EDIT_PRESETS_CLIENT = {
  parallax_3d_frozen: {
    id: 'parallax_3d_frozen',
    title: '3D Frozen-Time Parallax',
    subtitle: 'Upload one photo for a five-second parallax video with separate subject and background motion.',
    engine_mode: 'hybrid',
    media_type: 'video',
    default_grade: 'original',
    duration: '5s',
    min_slots: 1,
    max_slots: 1,
    accept: 'image/*',
    ai_credit_cost: 0,
    slots: [
      { key: 'slot_1', label: 'Your Photo', required: true, accept: 'image/*' },
    ],
    default_texts: {},
    text_fields: [],
  },
  memory_grid_year_recap: {
    id: 'memory_grid_year_recap',
    title: 'Memory Grid – Year Recap',
    subtitle: 'Add 6–30 photos (5 per group) for a rapid 9:16 year-in-review 2×3 collage (12.2s)',
    engine_mode: 'non_ai',
    media_type: 'video',
    default_grade: 'original',
    duration: '12.2s',
    min_slots: 6,
    max_slots: 30,
    accept: 'image/*',
    ai_credit_cost: 0,
    slots: [
      'JAN–FEB', 'MAR–APR', 'MAY–JUN', 'JUL–AUG', 'SEP–OCT', 'NOV–DEC',
    ].flatMap((month, gIdx) =>
      [1, 2, 3, 4, 5].map((num, pIdx) => ({
        key: `slot_${gIdx * 5 + pIdx + 1}`,
        label: num === 5 ? `${month} 5 (Final)` : `${month} ${num}`,
        required: gIdx * 5 + pIdx < 6,
        accept: 'image/*',
      }))
    ),
    default_texts: { headerText: 'my year 2026' },
    text_fields: [
      { key: 'headerText', label: 'Small Top Title', placeholder: 'e.g. my year 2026' },
    ],
  },
  infinite_memory_zoom: {
    id: 'infinite_memory_zoom',
    title: 'Infinite Memory Zoom',
    subtitle: 'Add 10 photos for a smooth continuous directional zoom-out video (16.5s)',
    engine_mode: 'non_ai',
    media_type: 'video',
    default_grade: 'original',
    min_slots: 10,
    max_slots: 10,
    accept: 'image/*',
    ai_credit_cost: 0,
    slots: Array.from({ length: 10 }, (_, i) => ({
      key: `slot_${i + 1}`,
      label: `Photo ${i + 1}`,
      required: true,
      accept: 'image/*',
    })),
    default_texts: { line1: 'my year', line2: 'in pictures' },
    text_fields: [
      { key: 'line1', label: 'Tagline Line 1', placeholder: 'my year' },
      { key: 'line2', label: 'Tagline Line 2', placeholder: 'in pictures' },
    ],
  },
  memory_zoom_collage: {
    id: 'memory_zoom_collage',
    title: 'Memory Zoom Collage',
    subtitle: 'Add 10 photos for a smooth picture-in-picture zoom collage (16.5s)',
    engine_mode: 'non_ai',
    media_type: 'video',
    default_grade: 'original',
    min_slots: 10,
    max_slots: 10,
    accept: 'image/*',
    ai_credit_cost: 0,
    slots: Array.from({ length: 10 }, (_, i) => ({
      key: `slot_${i + 1}`,
      label: `Photo ${i + 1}`,
      required: true,
      accept: 'image/*',
    })),
    default_texts: { line1: 'my year', line2: 'in pictures' },
    text_fields: [
      { key: 'line1', label: 'Tagline Line 1', placeholder: 'my year' },
      { key: 'line2', label: 'Tagline Line 2', placeholder: 'in pictures' },
    ],
  },
  infinite_photo_zoom: {
    id: 'infinite_photo_zoom',
    title: 'Infinite Keyframe Photo Zoom',
    subtitle: 'Viral nested photo zoom — each photo pops inside the frame & zooms in',
    engine_mode: 'non_ai',
    media_type: 'video',
    default_grade: 'crisp_pop',
    min_slots: 2,
    max_slots: 6,
    accept: 'image/*',
    ai_credit_cost: 2,
    slots: [
      { key: 'slot_1', label: 'Photo 1 (Start)', required: true, accept: 'image/*' },
      { key: 'slot_2', label: 'Photo 2 (Zoom Target 1)', required: true, accept: 'image/*' },
      { key: 'slot_3', label: 'Photo 3 (Zoom Target 2)', required: false, accept: 'image/*' },
      { key: 'slot_4', label: 'Photo 4 (Zoom Target 3)', required: false, accept: 'image/*' },
      { key: 'slot_5', label: 'Photo 5 (Zoom Target 4)', required: false, accept: 'image/*' },
      { key: 'slot_6', label: 'Photo 6 (Finale)', required: false, accept: 'image/*' },
    ],
    default_texts: { headline: '', subtext: '' },
    text_fields: [
      { key: 'headline', label: 'Optional Top Title', placeholder: 'Leave blank for clean zoom' },
      { key: 'subtext', label: 'Optional Bottom Caption', placeholder: 'e.g. Keyframe Zoom Trend' },
    ],
  },
  cinematic_grade_reel: {
    id: 'cinematic_grade_reel',
    title: 'Cinematic Film Grade Reel',
    subtitle: 'Pro LUT grade + 2.35:1 cinema bars + optional AI relight',
    engine_mode: 'hybrid',
    media_type: 'video',
    default_grade: 'teal_orange',
    min_slots: 1,
    max_slots: 1,
    accept: 'image/*,video/*',
    ai_credit_cost: 2,
    slots: [
      { key: 'hero', label: 'Your Photo or Video Clip', required: true },
    ],
    default_texts: { headline: 'CINEMA MODE', subtext: 'Teal & Orange • 24fps Look' },
    text_fields: [
      { key: 'headline', label: 'Cinema Title', placeholder: 'e.g. CINEMA MODE' },
      { key: 'subtext', label: 'Bottom Subtitle', placeholder: 'e.g. Shot on Phone' },
    ],
  },
  editorial_photo_edit: {
    id: 'editorial_photo_edit',
    title: 'Editorial Poster Photo Edit',
    subtitle: 'Instant magazine frame + film grade + optional AI studio polish',
    engine_mode: 'hybrid',
    media_type: 'image',
    default_grade: 'kodak_warm',
    min_slots: 1,
    max_slots: 1,
    accept: 'image/*',
    ai_credit_cost: 1.5,
    slots: [
      { key: 'hero', label: 'Your Photo', required: true },
    ],
    default_texts: { headline: 'VISUAL DIARY', subtext: 'EDITION 01 • ZERO LENS' },
    text_fields: [
      { key: 'headline', label: 'Magazine Headline', placeholder: 'e.g. VISUAL DIARY' },
      { key: 'subtext', label: 'Bottom Tagline', placeholder: 'e.g. EDITION 01' },
    ],
  },
};

export const SEED_TEMPLATES = [
  {
    id: 'seed-img-wax-crayon-storybook',
    title: 'Vintage Wax-Crayon Storybook',
    media_type: 'image',
    category: 'trending',
    engine_mode: 'ai',
    image_url: '/templates/images/wax-crayon-storybook.jpg',
    thumbnail_url: '/templates/images/wax-crayon-storybook.jpg',
    aspect_ratio: '9:16',
    use_template_as_reference: false,
    views_count: 2310000,
    likes_count: 169000,
    prompt: `Transform the uploaded photograph into a charming, handmade wax-crayon illustration with a nostalgic vintage storybook aesthetic.

Preserve the original subjects, recognisable facial features, hairstyles, expressions, clothing colours, poses, accessories and emotional interactions. Maintain the natural relationship between people, animals and essential objects.

ARTISTIC STYLE
Use authentic wax-crayon strokes, rough oil-pastel textures, expressive charcoal outlines and uneven hand-coloured shading. Create visible pigment gaps, overlapping scribbles, imperfect edges and textured colour fills that reveal the underlying paper grain.

CHARACTER DETAILS
Illustrate faces with simplified expressive eyes, delicate eyebrows, minimal nose details, warm rosy cheeks and subtle natural smiles. Maintain recognisable individual characteristics and believable body proportions.

COLOUR PALETTE
Preserve the original photograph's dominant colours while translating them into rich, warm, earthy crayon pigments. Use bold colour blocks, gentle tonal variations and minimal shading.

BACKGROUND
Completely remove unnecessary photographic scenery and replace it with warm ivory, lightly textured vintage drawing paper. Retain only the main subjects and essential props that communicate the original moment.

The finished illustration should feel personally hand-drawn, emotionally warm, artistic and slightly imperfect, like a cherished memory illustrated in a sketchbook.

Avoid photorealism, smooth digital painting, vector graphics, 3D rendering, oversized chibi features, excessive detailing, gradients and polished artificial outlines.

Generate strictly according to the user-selected aspect ratio {{aspect_ratio}}. Naturally adapt the composition without stretching, distorting or unnecessarily cropping the subjects.

Output a single finished crayon illustration only. No original photograph, comparison panels, text, borders, logos or watermarks.`,
  },
  {
    id: 'seed-img-golden-hour-flash-shoreline',
    title: 'Golden-Hour Shoreline Flash',
    media_type: 'image',
    category: 'trending',
    engine_mode: 'ai',
    image_url: '/templates/images/golden-hour-flash-shoreline.jpg',
    thumbnail_url: '/templates/images/golden-hour-flash-shoreline.jpg',
    aspect_ratio: '9:16',
    use_template_as_reference: false,
    views_count: 2790000,
    likes_count: 204000,
    prompt: `Transform the uploaded photograph into a luxurious golden-hour editorial photograph with glossy, sun-kissed skin and authentic direct-flash photography.

Preserve the exact facial identity, natural skin tone, facial features, hairstyle, body proportions, clothing, accessories, expression, pose and original surroundings of every subject.

LIGHTING
Recreate the aesthetic of a premium compact digital camera using direct on-camera flash during sunset. Illuminate the foreground subject with warm, flattering flash while keeping the background slightly underexposed. Create realistic light falloff, delicate shadows and beautiful separation between the subject and the environment.

GLOSSY SKIN
Create luminous, hydrated, glass-like skin with subtle golden highlights across the cheekbones, nose, forehead, lips, shoulders and collarbones. Add a delicate natural rosy flush and soft pearlescent reflections. Preserve realistic pores, fine skin texture, facial details and natural imperfections.

ENVIRONMENT
Transform the existing lighting into a dreamy late-evening atmosphere with peach, amber, burnt orange, dusty pink and muted lavender sunset tones. Where water is present, create realistic shimmering golden reflections. Preserve the original landscape, architecture and surroundings, naturally adapting the lighting to the uploaded location.

CAMERA AESTHETIC
Authentic early-2000s digital camera photography, direct flash, subtle film grain, gentle highlight bloom, slightly softened background, rich shadows, romantic summer nostalgia and premium fashion editorial colour grading.

Maintain photorealism throughout. Avoid excessive skin smoothing, artificial beauty filters, plastic skin, oily reflections, orange skin tones, exaggerated saturation, artificial lens flares or unrealistic HDR.

Do not change the outfit, introduce additional accessories, replace the location or add unrelated objects.

Generate the final photograph strictly according to the user-selected aspect ratio {{aspect_ratio}}, naturally recomposing the environment without distorting the subject.

Output one finished photograph only. No before-and-after comparison, text, typography, borders, logos or watermarks.`,
  },
  {
    id: 'seed-img-golden-hour-flash-rooftop',
    title: 'Golden-Hour Rooftop Flash',
    media_type: 'image',
    category: 'trending',
    engine_mode: 'ai',
    image_url: '/templates/images/golden-hour-flash-rooftop.jpg',
    thumbnail_url: '/templates/images/golden-hour-flash-rooftop.jpg',
    aspect_ratio: '9:16',
    use_template_as_reference: false,
    views_count: 2490000,
    likes_count: 183000,
    prompt: `Transform the uploaded photograph into a luxurious golden-hour editorial photograph with glossy, sun-kissed skin and authentic direct-flash photography.

Preserve the exact facial identity, natural skin tone, facial features, hairstyle, body proportions, clothing, accessories, expression, pose and original surroundings of every subject.

LIGHTING
Recreate the aesthetic of a premium compact digital camera using direct on-camera flash during sunset. Illuminate the foreground subject with warm, flattering flash while keeping the background slightly underexposed. Create realistic light falloff, delicate shadows and beautiful separation between the subject and the environment.

GLOSSY SKIN
Create luminous, hydrated, glass-like skin with subtle golden highlights across the cheekbones, nose, forehead, lips, shoulders and collarbones. Add a delicate natural rosy flush and soft pearlescent reflections. Preserve realistic pores, fine skin texture, facial details and natural imperfections.

ENVIRONMENT
Transform the existing lighting into a dreamy late-evening atmosphere with peach, amber, burnt orange, dusty pink and muted lavender sunset tones. Where water is present, create realistic shimmering golden reflections. Preserve the original landscape, architecture and surroundings, naturally adapting the lighting to the uploaded location.

CAMERA AESTHETIC
Authentic early-2000s digital camera photography, direct flash, subtle film grain, gentle highlight bloom, slightly softened background, rich shadows, romantic summer nostalgia and premium fashion editorial colour grading.

Maintain photorealism throughout. Avoid excessive skin smoothing, artificial beauty filters, plastic skin, oily reflections, orange skin tones, exaggerated saturation, artificial lens flares or unrealistic HDR.

Do not change the outfit, introduce additional accessories, replace the location or add unrelated objects.

Generate the final photograph strictly according to the user-selected aspect ratio {{aspect_ratio}}, naturally recomposing the environment without distorting the subject.

Output one finished photograph only. No before-and-after comparison, text, typography, borders, logos or watermarks.`,
  },
  {
    id: 'seed-img-golden-hour-flash-bloom',
    title: 'Golden-Hour Flash Bloom',
    media_type: 'image',
    category: 'trending',
    engine_mode: 'ai',
    image_url: '/templates/images/golden-hour-flash-bloom.jpg',
    thumbnail_url: '/templates/images/golden-hour-flash-bloom.jpg',
    aspect_ratio: '9:16',
    use_template_as_reference: false,
    views_count: 1960000,
    likes_count: 141000,
    prompt: `Transform the uploaded photograph into a luxurious golden-hour editorial photograph with glossy, sun-kissed skin and authentic direct-flash photography.

Preserve the exact facial identity, natural skin tone, facial features, hairstyle, body proportions, clothing, accessories, expression, pose and original surroundings of every subject.

LIGHTING
Recreate the aesthetic of a premium compact digital camera using direct on-camera flash during sunset. Illuminate the foreground subject with warm, flattering flash while keeping the background slightly underexposed. Create realistic light falloff, delicate shadows and beautiful separation between the subject and the environment.

GLOSSY SKIN
Create luminous, hydrated, glass-like skin with subtle golden highlights across the cheekbones, nose, forehead, lips, shoulders and collarbones. Add a delicate natural rosy flush and soft pearlescent reflections. Preserve realistic pores, fine skin texture, facial details and natural imperfections.

ENVIRONMENT
Transform the existing lighting into a dreamy late-evening atmosphere with peach, amber, burnt orange, dusty pink and muted lavender sunset tones. Where water is present, create realistic shimmering golden reflections. Preserve the original landscape, architecture and surroundings, naturally adapting the lighting to the uploaded location.

CAMERA AESTHETIC
Authentic early-2000s digital camera photography, direct flash, subtle film grain, gentle highlight bloom, slightly softened background, rich shadows, romantic summer nostalgia and premium fashion editorial colour grading.

Maintain photorealism throughout. Avoid excessive skin smoothing, artificial beauty filters, plastic skin, oily reflections, orange skin tones, exaggerated saturation, artificial lens flares or unrealistic HDR.

Do not change the outfit, introduce additional accessories, replace the location or add unrelated objects.

Generate the final photograph strictly according to the user-selected aspect ratio {{aspect_ratio}}, naturally recomposing the environment without distorting the subject.

Output one finished photograph only. No before-and-after comparison, text, typography, borders, logos or watermarks.`,
  },
  {
    id: 'seed-img-golden-hour-flash-closeup',
    title: 'Sun-Kissed Glossy Close-Up',
    media_type: 'image',
    category: 'trending',
    engine_mode: 'ai',
    image_url: '/templates/images/golden-hour-flash-closeup.jpg',
    thumbnail_url: '/templates/images/golden-hour-flash-closeup.jpg',
    aspect_ratio: '9:16',
    use_template_as_reference: false,
    views_count: 2380000,
    likes_count: 174000,
    prompt: `Transform the uploaded photograph into a luxurious golden-hour editorial photograph with glossy, sun-kissed skin and authentic direct-flash photography.

Preserve the exact facial identity, natural skin tone, facial features, hairstyle, body proportions, clothing, accessories, expression, pose and original surroundings of every subject.

LIGHTING
Recreate the aesthetic of a premium compact digital camera using direct on-camera flash during sunset. Illuminate the foreground subject with warm, flattering flash while keeping the background slightly underexposed. Create realistic light falloff, delicate shadows and beautiful separation between the subject and the environment.

GLOSSY SKIN
Create luminous, hydrated, glass-like skin with subtle golden highlights across the cheekbones, nose, forehead, lips, shoulders and collarbones. Add a delicate natural rosy flush and soft pearlescent reflections. Preserve realistic pores, fine skin texture, facial details and natural imperfections.

ENVIRONMENT
Transform the existing lighting into a dreamy late-evening atmosphere with peach, amber, burnt orange, dusty pink and muted lavender sunset tones. Where water is present, create realistic shimmering golden reflections. Preserve the original landscape, architecture and surroundings, naturally adapting the lighting to the uploaded location.

CAMERA AESTHETIC
Authentic early-2000s digital camera photography, direct flash, subtle film grain, gentle highlight bloom, slightly softened background, rich shadows, romantic summer nostalgia and premium fashion editorial colour grading.

Maintain photorealism throughout. Avoid excessive skin smoothing, artificial beauty filters, plastic skin, oily reflections, orange skin tones, exaggerated saturation, artificial lens flares or unrealistic HDR.

Do not change the outfit, introduce additional accessories, replace the location or add unrelated objects.

Generate the final photograph strictly according to the user-selected aspect ratio {{aspect_ratio}}, naturally recomposing the environment without distorting the subject.

Output one finished photograph only. No before-and-after comparison, text, typography, borders, logos or watermarks.`,
  },
  {
    id: 'seed-img-golden-hour-flash-editorial',
    title: 'Golden-Hour Flash Editorial',
    media_type: 'image',
    category: 'trending',
    engine_mode: 'ai',
    image_url: '/templates/images/golden-hour-flash-editorial.jpg',
    thumbnail_url: '/templates/images/golden-hour-flash-editorial.jpg',
    aspect_ratio: '9:16',
    use_template_as_reference: false,
    views_count: 2640000,
    likes_count: 192000,
    prompt: `Transform the uploaded photograph into a luxurious golden-hour editorial photograph with glossy, sun-kissed skin and authentic direct-flash photography.

Preserve the exact facial identity, natural skin tone, facial features, hairstyle, body proportions, clothing, accessories, expression, pose and original surroundings of every subject.

LIGHTING
Recreate the aesthetic of a premium compact digital camera using direct on-camera flash during sunset. Illuminate the foreground subject with warm, flattering flash while keeping the background slightly underexposed. Create realistic light falloff, delicate shadows and beautiful separation between the subject and the environment.

GLOSSY SKIN
Create luminous, hydrated, glass-like skin with subtle golden highlights across the cheekbones, nose, forehead, lips, shoulders and collarbones. Add a delicate natural rosy flush and soft pearlescent reflections. Preserve realistic pores, fine skin texture, facial details and natural imperfections.

ENVIRONMENT
Transform the existing lighting into a dreamy late-evening atmosphere with peach, amber, burnt orange, dusty pink and muted lavender sunset tones. Where water is present, create realistic shimmering golden reflections. Preserve the original landscape, architecture and surroundings, naturally adapting the lighting to the uploaded location.

CAMERA AESTHETIC
Authentic early-2000s digital camera photography, direct flash, subtle film grain, gentle highlight bloom, slightly softened background, rich shadows, romantic summer nostalgia and premium fashion editorial colour grading.

Maintain photorealism throughout. Avoid excessive skin smoothing, artificial beauty filters, plastic skin, oily reflections, orange skin tones, exaggerated saturation, artificial lens flares or unrealistic HDR.

Do not change the outfit, introduce additional accessories, replace the location or add unrelated objects.

Generate the final photograph strictly according to the user-selected aspect ratio {{aspect_ratio}}, naturally recomposing the environment without distorting the subject.

Output one finished photograph only. No before-and-after comparison, text, typography, borders, logos or watermarks.`,
  },
  {
    id: 'seed-img-japanese-manga-sticker',
    title: 'Japanese Manga Sticker',
    media_type: 'image',
    category: 'trending',
    engine_mode: 'ai',
    image_url: '/templates/images/japanese-manga-sticker.jpg',
    thumbnail_url: '/templates/images/japanese-manga-sticker.jpg',
    aspect_ratio: '9:16',
    use_template_as_reference: false,
    views_count: 2150000,
    likes_count: 148000,
    prompt: `Transform the uploaded reference photograph into a Japanese manga sticker-style artwork while keeping the original photographic environment completely realistic and in full colour.

Convert only the main human subjects into beautifully detailed, hand-drawn black-and-white Japanese manga characters. Preserve their recognisable facial identity, hairstyle, expressions, age, natural body proportions, clothing designs, accessories, poses, gestures and interactions exactly as in the uploaded photograph.

Use authentic manga pen-and-ink linework, delicate facial detailing, expressive eyes, fine hair strands, traditional screentone shading, subtle crosshatching, intricate fabric folds and soft ivory paper textures. Maintain a charming, nostalgic slice-of-life manga aesthetic.

Surround each illustrated subject with a slightly irregular, clean off-white die-cut sticker outline that follows their entire visible silhouette. Add subtle paper thickness and a delicate contact shadow to create a realistic handmade sticker effect.

Introduce a few small, playful, hand-drawn decorative stickers around the subjects, such as sparkling stars, tiny hearts, smiling suns, motion lines or other doodles that naturally complement the mood and environment of the uploaded photograph. Keep these elements minimal and aesthetically balanced.

Preserve the original background, scenery, architecture, objects, colours, lighting, shadows, perspective and photographic textures. Maintain a striking visual contrast between the monochrome manga characters and the authentic real-world environment.

Adapt naturally to any uploaded photograph, regardless of gender, number of subjects, location, clothing or pose. Do not introduce unrelated people, objects or scenery.

Generate the final composition strictly in the user-selected aspect ratio {{aspect_ratio}}, independently of the uploaded image or template preview dimensions. Recompose and naturally extend the surrounding environment wherever necessary without distorting or unnecessarily cropping the subjects.

Output a single finished artwork. No before-and-after comparison, split screen, captions, typography, watermarks, social media interface, excessive decorations, coloured manga characters, oversized chibi proportions or fully illustrated backgrounds.`,
  },
  {
    id: 'seed-img-japanese-chibi-sketchbook',
    title: 'Japanese Chibi Sketchbook',
    media_type: 'image',
    category: 'trending',
    engine_mode: 'ai',
    image_url: '/templates/images/japanese-chibi-sketchbook.jpg',
    thumbnail_url: '/templates/images/japanese-chibi-sketchbook.jpg',
    aspect_ratio: '9:16',
    use_template_as_reference: false,
    views_count: 1840000,
    likes_count: 126000,
    prompt: `Transform @Image1 into an adorable miniature hand-drawn Japanese chibi illustration with a warm, nostalgic sketchbook aesthetic.

Preserve the exact number of main subjects, their individual identities, hairstyles, skin tones, facial hair, clothing colours, accessories, facial expressions, body language, relative positions and interactions from the original photograph.

CHARACTER DESIGN
Create oversized rounded heads, tiny compact bodies, short limbs, miniature hands, expressive half-lidded cartoon eyes, tiny mouths, subtle peach blush marks and naturally playful expressions. Maintain each person's distinctive characteristics so they remain instantly recognisable.

ARTISTIC STYLE
Use imperfect dark chocolate-brown hand-drawn outlines, textured coloured pencils, soft crayon strokes, subtle watercolour washes, visible paper grain and warm muted pastel colours. Create an authentic handmade illustration with charming imperfections.

ENVIRONMENT
Simplify the original surroundings while preserving important objects and activities. Illustrate essential furniture, food, accessories and props as miniature hand-drawn elements. Replace unnecessary background details with warm ivory textured paper and subtle grounding pencil strokes.

COMPOSITION
Recompose the entire illustration naturally according to the user-selected aspect ratio of {{aspect_ratio}}. Maintain balanced spacing, appropriate subject scale and comfortable margins. Preserve all important characters and objects without stretching or awkward cropping.

Generate only the final transformed chibi illustration. Do not include the original photograph, comparison panels, borders, captions, text or watermarks.`,
  },
  {
    id: 'seed-walk-into-2027',
    title: 'Walk Into 2027',
    media_type: 'video',
    category: 'trending',
    engine_mode: 'r2v_variable',
    badge: 'CHARACTER SHEET',
    video_url: '/templates/walk-into-2027-demo.mp4',
    thumbnail_url: '/templates/walk-into-2027-poster.jpg',
    default_grade: 'original',
    duration: '10s',
    aspect_ratio: '9:16',
    credit_cost: 83,
    views_count: 5200000,
    likes_count: 342000,
    default_texts: {
      r2v_config: {
        slotLabel: 'Upload Your Photo',
        slotHint: 'Clear, well-lit, front-facing photo. Your own outfit will be preserved.',
        slotType: 'face',
        defaultEngine: 'omni_flash_1_2',
        faceLock: true,
        characterSheet: true,
        templateKey: 'midnight-2027-v1',
      },
    },
    prompt:
      'One continuous photoreal vertical night tracking shot on a broad empty cracked asphalt lot. Huge freestanding weathered gold metal 2026 fills the background. {{face}} walks toward the lens, opens a silver flip-top lighter, flicks it over the right shoulder, a line of fire races along a pavement crack to 2026, erupts in a huge orange fireball, and reveals blazing flaming 2027 behind them as they finish waist-up with direct eye contact.',
  },
  {
    id: 'seed-fashion-week-wink',
    title: 'Fashion Week Front Row Wink',
    media_type: 'video',
    category: 'trending',
    engine_mode: 'r2v_variable',
    badge: 'CHARACTER SHEET',
    video_url: '/templates/fashion-week-wink-demo.mp4',
    thumbnail_url: '/templates/fashion-week-wink-poster.jpg',
    default_grade: 'original',
    duration: '10s',
    aspect_ratio: '9:16',
    credit_cost: 38,
    views_count: 4800000,
    likes_count: 315000,
    default_texts: {
      r2v_config: {
        slotLabel: 'Upload Your Photo',
        slotHint: 'Clear, well-lit, front-facing photo (or switch to Sheet if you already have a character sheet).',
        slotType: 'face',
        defaultEngine: 'omni_flash_1_2',
        faceLock: true,
        characterSheet: true,
        templateKey: 'fashion-week-front-row-v1',
      },
    },
    prompt: '',
  },
  {
    id: 'seed-r2v-face-lock-example',
    title: 'Golden Hour Street Portrait (Face-Locked R2V)',
    media_type: 'video',
    category: 'trending',
    engine_mode: 'r2v_variable',
    badge: 'MAYA R2V',
    video_url: '/templates/parallax-3d-frozen-demo.mp4',
    thumbnail_url: '/templates/parallax-3d-frozen-poster.jpg',
    default_grade: 'original',
    duration: '10s',
    aspect_ratio: '9:16',
    credit_cost: 80,
    views_count: 3400000,
    likes_count: 218000,
    default_texts: {
      r2v_config: {
        slotLabel: 'Upload Face',
        slotType: 'face',
        defaultEngine: 'vivix_film',
        faceLock: true,
      },
    },
    prompt:
      'A cinematic 9:16 vertical reel of {{face}} walking slowly through a sunlit golden-hour European street, warm backlight rim glow, shallow 85mm depth of field, smooth gimbal push-in camera movement, natural confident glance toward the lens, crisp filmic color grading.',
  },
  {
    id: 'seed-parallax-3d-frozen',
    title: '3D Frozen-Time Parallax',
    media_type: 'video',
    category: 'editing_tips',
    engine_mode: 'hybrid',
    edit_preset: 'parallax_3d_frozen',
    video_url: '/templates/parallax-3d-frozen-demo.mp4',
    thumbnail_url: '/templates/parallax-3d-frozen-poster.jpg',
    default_grade: 'original',
    duration: '5s',
    aspect_ratio: '9:16',
    credit_cost: 4,
    views_count: 1920000,
    likes_count: 134000,
    prompt: 'Upload 1 photo to reconstruct a frozen 3D moment with layered camera motion.',
  },
  {
    id: 'seed-memory-grid-year-recap',
    title: 'Memory Grid – Year Recap',
    media_type: 'video',
    category: 'editing_tips',
    engine_mode: 'non_ai',
    edit_preset: 'memory_grid_year_recap',
    video_url: '/templates/memory-grid-year-recap-demo.mp4',
    thumbnail_url: '/templates/memory-grid-year-recap-poster.jpg',
    default_grade: 'original',
    duration: '12.2s',
    aspect_ratio: '9:16',
    credit_cost: 0,
    views_count: 2850000,
    likes_count: 168000,
    prompt: 'Add 6–18 gallery photos for a crisp 9:16 2×3 year recap collage with smooth cubic ease-out transitions and animated outro.',
  },
  {
    id: 'seed-infinite-memory-zoom',
    title: 'Infinite Memory Zoom',
    media_type: 'video',
    category: 'editing_tips',
    engine_mode: 'non_ai',
    edit_preset: 'infinite_memory_zoom',
    video_url: 'https://cdn.zerolens.in/templates/videos/infinite-memory-zoom-demo.mp4',
    thumbnail_url: 'https://cdn.zerolens.in/templates/thumbnails/infinite-memory-zoom-poster.jpg',
    default_grade: 'original',
    duration: '16.5s',
    aspect_ratio: '4:3',
    credit_cost: 0,
    views_count: 4100000,
    likes_count: 245000,
    prompt: 'Add 10 photos for a smooth continuous directional zoom-out video — ready to post in seconds.',
  },
];

export const DEFAULT_TEMPLATE_CATEGORY = 'trending';

export const CATEGORIES = [
  { id: 'trending', label: 'Trending', icon: TrendingUp, color: 'text-amber-400' },
  { id: 'editing_tips', label: 'Editing Templates', icon: Scissors, color: 'text-[#D5FF40]' },
  { id: 'birthday', label: 'Happy Birthday', icon: Cake, color: 'text-pink-400' },
  { id: 'wedding', label: 'Wedding & Romance', icon: Heart, color: 'text-rose-400' },
  { id: 'marketing', label: 'Marketing & Ads', icon: Megaphone, color: 'text-cyan-400' },
  { id: 'viral', label: 'Viral & Reels', icon: Zap, color: 'text-purple-400' },
  { id: 'portrait', label: 'Portrait & Style', icon: Sparkles, color: 'text-emerald-400' },
];

export const DEFAULT_IMAGE_TEMPLATE_MODEL = 'gemini-nano-banana-3';
export const MAX_USER_REFERENCE_IMAGES = 9;

export const DEFAULT_VIDEO_TEMPLATE_PROMPT =
  'Recreate this viral video style with cinematic lighting, crisp motion, and realistic subject preservation';
export const DEFAULT_IMAGE_TEMPLATE_PROMPT =
  'Recreate this trending aesthetic using the uploaded person photo with realistic likeness and crisp lighting';

export const VIEW_PRESETS = ['300K', '577K', '1M', '1.5M', '2.5M', '5M', '10M'];

export function formatCompactCount(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '0';
  if (num >= 1_000_000) {
    const m = num / 1_000_000;
    return `${m >= 10 ? Math.round(m) : Number(m.toFixed(1))}M`;
  }
  if (num >= 1_000) {
    const k = num / 1_000;
    return `${k >= 100 ? Math.round(k) : Number(k.toFixed(1))}K`;
  }
  return String(Math.round(num));
}

export function parseCompactCount(input) {
  if (typeof input === 'number' && Number.isFinite(input) && input > 0) {
    return Math.round(input);
  }
  const raw = String(input || '').trim().replace(/,/g, '').toUpperCase();
  if (!raw) return null;
  const match = raw.match(/^(\d+(?:\.\d+)?)\s*([KMB])?$/);
  if (!match) return null;
  const base = parseFloat(match[1]);
  if (!Number.isFinite(base) || base <= 0) return null;
  const suffix = match[2];
  if (suffix === 'B') return Math.round(base * 1_000_000_000);
  if (suffix === 'M') return Math.round(base * 1_000_000);
  if (suffix === 'K') return Math.round(base * 1_000);
  return Math.round(base);
}

function hashTemplateSeed(seedStr) {
  const str = String(seedStr || 'zerolens-template');
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Returns formatted views & likes for any template.
 * Uses uploader-specified counts if set; otherwise deterministically generates
 * viral counts (>300K–2.4M views like 577K / 1.2M, and >=10K likes).
 */
export function getTemplateSocialStats(template) {
  const seed = hashTemplateSeed(template?.id || template?.title || 'template');
  const parsedViews =
    parseCompactCount(template?.views_count) ||
    parseCompactCount(template?.views_label);

  let viewsCount = parsedViews;
  if (!viewsCount) {
    // Spread deterministically between 315K and 2.35M (includes 300K-980K and 1.1M-2.35M)
    const bucket = seed % 10;
    if (bucket < 6) {
      viewsCount = 315_000 + (seed % 665_000); // 315K – 980K (e.g. 577K)
    } else {
      viewsCount = 1_050_000 + (seed % 1_300_000); // 1.05M – 2.35M
    }
  }

  const parsedLikes =
    parseCompactCount(template?.likes_count) ||
    parseCompactCount(template?.likes_label);

  let likesCount = parsedLikes;
  if (!likesCount) {
    // Realistic 2.8% – 6.2% like ratio, always >= 10,000 likes
    const ratio = 0.028 + ((seed % 35) / 1000);
    likesCount = Math.max(10_200 + (seed % 8_500), Math.round(viewsCount * ratio));
  }

  return {
    viewsCount,
    likesCount,
    viewsLabel: template?.views_label || formatCompactCount(viewsCount),
    likesLabel: template?.likes_label || formatCompactCount(likesCount),
  };
}

export const IMAGE_TEMPLATE_MODELS = [
  {
    id: 'gemini-nano-banana-3',
    label: 'Nano Banana 3',
    shortLabel: 'NB3',
    badge: '1K–4K',
    provider: 'Google',
    cost: NANO3_SHORTS['1K'],
    supportsAdvanced: false,
    supportsNano3Options: true,
    desc: 'Latest Google Nano Banana 3 · 1K, 2K, 3K & 4K',
  },
  {
    id: 'gpt-image-2.6-flare',
    label: 'GPT Flare 2.6',
    shortLabel: 'Flare',
    badge: 'Fast',
    provider: 'OpenAI',
    cost: 1.5,
    supportsAdvanced: true,
    desc: 'Fast GPT Image 2.6 generation',
  },
  {
    id: 'gpt-image-2.6-sunburst',
    label: 'GPT Sunburst 2.6',
    shortLabel: 'Sunburst',
    badge: 'Pro',
    provider: 'OpenAI',
    cost: 2.5,
    supportsAdvanced: true,
    desc: 'High-fidelity GPT Image 2.6 remix & lighting',
  },
];

export const DEFAULT_IMAGE_QUALITY = 'low';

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
  'nano-banana-2': 'gemini-nano-banana-3',
  'nano-banana-2.1': 'gemini-nano-banana-3',
  'gemini-nano-banana-2.1': 'gemini-nano-banana-3',
  'gemini-3.1-flash-image': 'gemini-nano-banana-3',
  'gemini-3.1-flash-image-preview': 'gemini-nano-banana-3',
  'nano-banana-3': 'gemini-nano-banana-3',
  nb2: 'gemini-nano-banana-3',
  nb3: 'gemini-nano-banana-3',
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
  if (modelMeta.id === 'gemini-nano-banana-3') {
    const q = String(quality || '').toLowerCase();
    const res = !q || q === 'auto' ? '1K' : nano3Resolution({ quality: q });
    return NANO3_SHORTS[res] ?? modelMeta.cost;
  }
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
