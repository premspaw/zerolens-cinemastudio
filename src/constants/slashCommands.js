/**
 * ZeroLens Slash Command Registry
 *
 * Cleanly divided into two dedicated scopes:
 * - `marketing`: Business, brand, product, social, food & local advertising commands
 *   (defaulting to the 15 essential commands, with 6 browsable/searchable categories).
 * - `personal`: Personal & creative photography, portrait, style & edit commands for Image Chat.
 *
 * Both scopes are recognized globally by `expandSlashPrompt`, so typing any valid
 * `/command` anywhere still works seamlessly while each tab's `/` menu stays focused.
 */

export const MARKETING_SLASH_CATEGORIES = [
  { id: 'featured', label: 'Essential' },
  { id: 'brand', label: 'Brand' },
  { id: 'product', label: 'Product' },
  { id: 'social', label: 'Social' },
  { id: 'food', label: 'Food' },
  { id: 'local', label: 'Local' },
  { id: 'advanced', label: 'Advanced' },
];

export const PERSONAL_SLASH_CATEGORIES = [
  { id: 'featured', label: 'Essential' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'travel', label: 'Travel' },
  { id: 'style', label: 'Style' },
  { id: 'memories', label: 'Memories' },
  { id: 'art', label: 'Art' },
  { id: 'everyday', label: 'Everyday' },
  { id: 'social', label: 'Social' },
];

const MARKETING_IMAGE_ANALYSIS_PREFIX =
  'Carefully analyze the uploaded reference image(s) first and identify the exact hero subject. Treat the selected preset below as the required output format: follow its layout, camera framing, background, typography, and visual hierarchy even when they differ from the reference photo. Preserve the identity and recognizable details of the uploaded dish/product, but you may change its crop, scale, placement, lighting, surface, props, and background to achieve the selected design. Do not simply reproduce the reference image or apply a generic ad treatment. Add only the text elements explicitly requested by the selected preset; keep any generated text short and legible.';

const MARKETING_NO_IMAGE_PREFIX =
  'Act as a senior commercial creative director and advertising designer. Produce a single finished, ready-to-publish marketing creative with clear visual hierarchy, studio-grade lighting, balanced negative space, and crisp, legible advertising headline and CTA typography.';

const PERSONAL_IMAGE_PREFIX =
  'Carefully preserve the exact facial identity, likeness, hair, and natural proportions of the person/subject in the uploaded photo(s), while applying the requested creative photography or art direction cleanly and naturally.';

export const MARKETING_SLASH_COMMANDS = [
  // 1. Brand Identity & Business
  {
    command: '/brand-kit',
    label: 'Brand Kit',
    desc: 'Complete brand identity, colours, fonts & visual style',
    category: 'brand',
    featured: true,
    directive:
      'Create a cohesive luxury brand identity presentation board (Brand Kit) featuring the logo/brand mark, curated color palette swatches, typography hierarchy preview, business stationery/packaging mockups, and brand visual mood on a clean studio layout.',
  },
  {
    command: '/brand-identity',
    label: 'Brand Identity',
    desc: 'Develop a professional brand identity showcase',
    category: 'brand',
    featured: false,
    directive:
      'Design a polished brand identity showcase demonstrating the logo mark, signature color story, clean grid typography, and real-world branded touchpoints with agency-grade restraint.',
  },
  {
    command: '/brand-guidelines',
    label: 'Brand Guidelines',
    desc: 'Create brand guidelines and visual design rules',
    category: 'brand',
    featured: false,
    directive:
      'Design a structured, editorial one-page brand guidelines sheet showcasing logo clear-space usage, primary/secondary brand palette blocks, headline/body typography specimen, and clean visual style direction.',
  },
  {
    command: '/brand-refresh',
    label: 'Brand Refresh',
    desc: 'Modernize an existing brand visual look',
    category: 'brand',
    featured: true,
    directive:
      'Modernize and elevate the existing brand into a sleek, contemporary visual identity—refining color balance, modern typography, crisp lighting, and premium commercial presentation while keeping core brand recognition intact.',
  },
  {
    command: '/logo-design',
    label: 'Logo Design',
    desc: 'Create refined logo concepts and variations',
    category: 'brand',
    featured: false,
    directive:
      'Present a clean, high-craft modern logo concept sheet on a minimal dark and light studio presentation surface with balanced negative space, crisp vector-like precision, and timeless brand memorability.',
  },
  {
    command: '/brand-story',
    label: 'Brand Story',
    desc: 'Editorial brand story and positioning creative',
    category: 'brand',
    featured: false,
    directive:
      'Craft an aspirational editorial brand story visual combining warm authentic lifestyle atmosphere, subtle brand positioning headline, and refined storytelling layout.',
  },
  {
    command: '/business-promo',
    label: 'Business Promo',
    desc: 'Promotional design for a business or service',
    category: 'brand',
    featured: true,
    directive:
      'Design a high-impact business promotional creative with a bold value-driven headline, crisp visual centerpiece, clean service highlights, and a clear call-to-action button/badge.',
  },
  {
    command: '/business-profile',
    label: 'Business Profile',
    desc: 'Professional business introduction creative',
    category: 'brand',
    featured: false,
    directive:
      'Create an executive business profile cover visual with trustworthy corporate-modern layout, crisp architectural or studio depth, clean brand introduction headline, and uncluttered negative space.',
  },

  // 2. Product Marketing & Advertising
  {
    command: '/product-ad',
    label: 'Product Ad',
    desc: 'Professional commercial product advertisement',
    category: 'product',
    featured: true,
    directive:
      'Create a scroll-stopping commercial product advertisement with sculpted studio lighting, rich material reflections, clear focal hierarchy, a punchy short advertising headline, key benefit line, and clean CTA.',
  },
  {
    command: '/product-hero',
    label: 'Product Hero',
    desc: 'Cinematic hero product shot for landing & ads',
    category: 'product',
    featured: true,
    directive:
      'Compose a dramatic cinematic hero product photograph on a refined studio plinth or textured surface with volumetric rim lighting, soft depth of field, and billboard-grade commercial polish.',
  },
  {
    command: '/product-showcase',
    label: 'Product Showcase',
    desc: 'Showcase key product features visually',
    category: 'product',
    featured: true,
    directive:
      'Design a crisp product feature showcase creative highlighting the hero product centrally with 3 clean, minimal callout labels pointing to standout materials, craftsmanship, or functional benefits.',
  },
  {
    command: '/product-poster',
    label: 'Product Poster',
    desc: 'Premium product advertising poster',
    category: 'product',
    featured: false,
    directive:
      'Create a gallery-grade commercial product advertising poster with dramatic lighting contrast, bold editorial headline typography, generous negative space, and a refined brand footer.',
  },
  {
    command: '/product-launch',
    label: 'Product Launch',
    desc: 'New product launch announcement campaign',
    category: 'product',
    featured: true,
    directive:
      'Produce an exciting new product launch campaign creative with dramatic spotlight reveal lighting, clean "NEW LAUNCH" or "INTRODUCING" editorial typography, crisp hero framing, and strong launch CTA.',
  },
  {
    command: '/product-campaign',
    label: 'Product Campaign',
    desc: 'Flagship commercial product campaign key visual',
    category: 'product',
    featured: false,
    directive:
      'Create a flagship agency-level product campaign key visual with cohesive art direction, atmospheric storytelling props that complement the product category, crisp headline typography, and premium brand presence.',
  },
  {
    command: '/product-lifestyle',
    label: 'Product Lifestyle',
    desc: 'Show product naturally in a lifestyle scene',
    category: 'product',
    featured: false,
    directive:
      'Place the product naturally in an aspirational, sunlit real-world lifestyle environment with authentic textures, shallow depth of field, warm editorial color grading, and subtle brand polish.',
  },
  {
    command: '/product-mockup',
    label: 'Product Mockup',
    desc: 'Place product into a realistic studio mockup',
    category: 'product',
    featured: false,
    directive:
      'Render a photorealistic commercial mockup scene with accurate perspective, natural contact shadows, crisp surface reflections, and clean minimalist studio styling.',
  },
  {
    command: '/product-benefits',
    label: 'Product Benefits',
    desc: 'Highlight product benefits cleanly with icons/copy',
    category: 'product',
    featured: false,
    directive:
      'Design a high-converting e-commerce benefit breakdown visual pairing the crisp hero product with 3 clean, readable benefit badges/callouts and balanced breathing room.',
  },
  {
    command: '/ecommerce-image',
    label: 'E-Commerce Image',
    desc: 'Clean high-converting online store product image',
    category: 'product',
    featured: true,
    directive:
      'Produce an ultra-clean, high-converting e-commerce listing hero image with true-to-life color accuracy, crisp shadow grounding, spotless studio backdrop, and sharp product detail.',
  },

  // 3. Social Media Marketing
  {
    command: '/instagram-post',
    label: 'Instagram Post',
    desc: 'Scroll-stopping Instagram promotional post',
    category: 'social',
    featured: true,
    directive:
      'Design a high-engagement Instagram feed promotional post with clean aesthetic framing, bold readable hook headline, cohesive color harmony, and modern social brand styling.',
  },
  {
    command: '/instagram-story',
    label: 'Instagram Story',
    desc: 'Vertical Instagram Story ad with safe zones',
    category: 'social',
    featured: false,
    directive:
      'Compose a vertical Instagram Story promotional design with clean top/bottom safe-zone margins, bold thumb-stopping visual centerpiece, concise hook headline, and swipe-up/link CTA cue.',
  },
  {
    command: '/social-campaign',
    label: 'Social Campaign',
    desc: 'Cohesive social media campaign creative',
    category: 'social',
    featured: false,
    directive:
      'Create a polished social media campaign creative tailored for paid and organic reach, combining strong visual focal contrast, clear brand messaging, and an unmistakable call-to-action.',
  },
  {
    command: '/facebook-ad',
    label: 'Facebook Ad',
    desc: 'Conversion-focused Facebook advertising creative',
    category: 'social',
    featured: false,
    directive:
      'Design a high-CTR Facebook feed advertising creative with instant visual clarity, benefit-led headline, clean offer highlight, and a crisp conversion-oriented CTA.',
  },
  {
    command: '/youtube-thumbnail',
    label: 'YouTube Thumbnail',
    desc: 'High-CTR professional YouTube thumbnail',
    category: 'social',
    featured: false,
    directive:
      'Create a high-click-through YouTube thumbnail composition with bold subject separation, expressive lighting contrast, 2–4 word oversized ultra-legible hook text, and zero visual clutter.',
  },
  {
    command: '/reels-cover',
    label: 'Reels Cover',
    desc: 'Clean vertical Instagram Reels cover image',
    category: 'social',
    featured: false,
    directive:
      'Design a clean, grid-aligned Instagram Reels cover with the hero subject and crisp centered title safely framed inside the central 1:1 crop zone and rich editorial lighting.',
  },
  {
    command: '/linkedin-post',
    label: 'LinkedIn Post',
    desc: 'Executive B2B LinkedIn visual creative',
    category: 'social',
    featured: false,
    directive:
      'Design a sharp, trustworthy LinkedIn business creative with clean editorial typography, modern corporate color restraint, clear insight/value headline, and uncluttered layout.',
  },
  {
    command: '/social-carousel',
    label: 'Social Carousel',
    desc: 'High-save Instagram/LinkedIn carousel cover slide',
    category: 'social',
    featured: true,
    directive:
      'Design a high-save social carousel cover slide with bold editorial hook headline, clean visual focal subject, subtle slide indicator cue, and refined modern spacing.',
  },
  {
    command: '/viral-poster',
    label: 'Viral Poster',
    desc: 'Attention-grabbing promotional social poster',
    category: 'social',
    featured: false,
    directive:
      'Create a bold, scroll-stopping promotional poster with punchy color contrast, dynamic focal energy, crisp oversized headline typography, and instant visual memorability.',
  },

  // 4. Food & Restaurant Marketing
  {
    command: '/food-ad',
    label: 'Food Ad',
    desc: 'Appetizing premium food & dish advertisement',
    category: 'food',
    featured: true,
    directive:
      'FOOD AD FORMAT: Create one polished, conversion-focused restaurant food advertisement. Make the uploaded dish the large hero, tightly framed at a flattering three-quarter angle on a dark warm stone or deep complementary backdrop; add directional golden side light, appetizing natural gloss, and restrained steam or ingredient accents only when plausible. Reserve a clean band of negative space for one short dish/offer headline and a small order CTA. Use a clear hierarchy: dish first, headline second, CTA third. This must read as a finished single-image food ad, not a menu, recipe card, collage, or plain food photograph. Preserve the dish identity from the reference; redesign the scene around it.',
  },
  {
    command: '/food-poster',
    label: 'Food Poster',
    desc: 'Restaurant promotional food poster',
    category: 'food',
    featured: false,
    directive:
      'FOOD POSTER FORMAT: Design a bold, graphic restaurant poster with the dish as a prominent cutout/hero in the center or lower two-thirds, a vivid solid or softly graded brand-color background, oversized short title at the top, and one compact offer/price badge plus an order CTA. Use energetic but tidy shapes or ingredient accents around the dish. Strong poster typography and graphic layout are essential; do not use the dark cinematic ad layout, menu columns, or a text-free photograph. Keep the uploaded dish recognizable and build a new poster composition around it.',
  },
  {
    command: '/menu-design',
    label: 'Menu Design',
    desc: 'Editorial restaurant menu feature layout',
    category: 'food',
    featured: false,
    directive:
      'MENU DESIGN FORMAT: Create a refined single-page restaurant menu feature, not an advertisement. Use a warm paper, linen, or subtle textured background; place a modest food image in one defined area and organize the rest into a clear editorial menu grid with a small section heading, dish name, concise description, and price. Use restrained serif/sans typography pairing, thin dividers, generous margins, and hospitality warmth. If the user supplied dish name, description, or price, use those; otherwise avoid inventing specific prices or factual claims and use minimal placeholder-free copy. Preserve the reference dish but make the menu structure unmistakable. No oversized offer badge or order-now CTA.',
  },
  {
    command: '/food-photography',
    label: 'Food Photography',
    desc: 'Michelin-grade studio food photography',
    category: 'food',
    featured: false,
    directive:
      'FOOD PHOTOGRAPHY FORMAT: Produce a premium editorial food photograph only. Let the uploaded dish fill the frame as a natural plated scene, with a believable tabletop, soft directional window light, delicate shadows, tactile ceramic/linen details, and shallow depth of field. Refine crop and lighting while preserving the actual dish. No typography, headline, price, badge, border, logo, promotional layout, or collage; this output should look like a restaurant editorial photograph, not a designed ad.',
  },
  {
    command: '/restaurant-promo',
    label: 'Restaurant Promo',
    desc: 'Restaurant offer & dining promotion creative',
    category: 'food',
    featured: true,
    directive:
      'RESTAURANT PROMO FORMAT: Create a hospitality-led restaurant promotion. Show the recognizable hero dish in the foreground while revealing a softly blurred, warmly lit dining-room atmosphere behind it. Set a concise welcoming headline in a reserved top area and a small reservation or delivery callout near the bottom. Use warm ambient light, natural wood or refined table details, and calm premium spacing. The result should communicate the restaurant experience, clearly distinct from a studio food ad, a graphic poster, a menu page, or a text-free photo.',
  },
  {
    command: '/cafe-branding',
    label: 'Cafe Branding',
    desc: 'Artisanal cafe & coffee shop marketing visual',
    category: 'food',
    featured: false,
    directive:
      'CAFE BRANDING FORMAT: Create a cohesive boutique cafe brand visual, not a generic restaurant ad. Build a sunlit natural-wood, stone, or marble cafe setting with tactile coffee/pastry details, warm cream and coffee tones, and understated editorial typography. Feature the uploaded food or drink as part of a styled cafe tabletop scene; reserve a discreet area for the cafe name or short brand line only if supplied. Favor quiet premium brand mood over offers, prices, badges, or loud promotional graphics.',
  },
  {
    command: '/food-launch',
    label: 'New Dish Launch',
    desc: 'New menu item or dish launch advertisement',
    category: 'food',
    featured: false,
    directive:
      'NEW DISH LAUNCH FORMAT: Make this feel like a launch announcement for a newly introduced dish. Feature the recognizable dish large against a contrasting spotlighted background, with a clear "NEW" or "NEW ON THE MENU" launch marker, a short dish name if supplied, and a compact try-it/order CTA. Use a few fresh ingredient accents as a frame, with theatrical but appetizing light and obvious text hierarchy. This should read as a launch campaign, not a generic food ad or menu layout.',
  },

  // 5. Local Business Marketing
  {
    command: '/small-business-ad',
    label: 'Small Business Ad',
    desc: 'Clean advertisement for any local business',
    category: 'local',
    featured: false,
    directive:
      'Design a trustworthy, high-converting local business advertisement with clear service positioning, welcoming real-world lighting, crisp headline, key value points, and local contact/visit CTA.',
  },
  {
    command: '/salon-promo',
    label: 'Salon Promo',
    desc: 'Beauty salon & spa promotional creative',
    category: 'local',
    featured: false,
    directive:
      'Create an elevated beauty salon & spa promotional visual with soft luminous editorial lighting, refined neutral/rose-gold palette, elegant serif/sans headline, and clean booking CTA.',
  },
  {
    command: '/real-estate-ad',
    label: 'Real Estate Ad',
    desc: 'Luxury property & listing advertising visual',
    category: 'local',
    featured: false,
    directive:
      'Produce a luxury architectural real estate marketing creative with golden-hour lighting, crisp perspective lines, refined property headline, key highlight details, and clean inquiry CTA.',
  },
  {
    command: '/gym-promo',
    label: 'Gym Promo',
    desc: 'Fitness studio & gym membership promotion',
    category: 'local',
    featured: false,
    directive:
      'Design a high-energy gym & fitness promotional creative with dramatic moody rim lighting, bold athletic typography, strong membership offer headline, and motivating join-now CTA.',
  },
  {
    command: '/clinic-promo',
    label: 'Clinic Promo',
    desc: 'Healthcare, dental or wellness clinic creative',
    category: 'local',
    featured: false,
    directive:
      'Create a calm, reassuring medical/dental clinic promotional design with bright clean daylight clarity, trustworthy clinical color harmony, clear care headline, and appointment booking CTA.',
  },
  {
    command: '/retail-promo',
    label: 'Retail Promo',
    desc: 'Retail store & boutique shop advertisement',
    category: 'local',
    featured: false,
    directive:
      'Design a stylish retail shop promotional creative showcasing featured merchandise with crisp boutique lighting, clear store offer headline, and shop-in-store/online CTA.',
  },
  {
    command: '/service-ad',
    label: 'Service Ad',
    desc: 'Professional service business advertisement',
    category: 'local',
    featured: false,
    directive:
      'Create a polished professional service advertisement communicating expertise and reliability through crisp editorial composition, benefit-led headline, and clear consultation CTA.',
  },
  {
    command: '/offer-poster',
    label: 'Offer Poster',
    desc: 'Discount, flash sale & special offer poster',
    category: 'local',
    featured: true,
    directive:
      'Design a clean, high-converting discount and special offer poster with punchy contrast, bold readable offer percentage/deal headline, unobstructed product spotlight, and urgent yet refined CTA.',
  },
  {
    command: '/grand-opening',
    label: 'Grand Opening',
    desc: 'Business launch & grand opening announcement',
    category: 'local',
    featured: false,
    directive:
      'Create a celebratory, upscale Grand Opening announcement poster with warm festive lighting, bold "GRAND OPENING" typography, clean venue/date space, and inviting visit CTA.',
  },

  // 6. Advanced Marketing Designs
  {
    command: '/premium-ad',
    label: 'Premium Ad',
    desc: 'Luxury commercial advertising aesthetic',
    category: 'advanced',
    featured: true,
    directive:
      'Compose an ultra-luxury commercial campaign advertisement with chiaroscuro sculptural lighting, rich obsidian/stone/silk textures, whisper-quiet editorial typography, and flagship luxury brand prestige.',
  },
  {
    command: '/minimal-ad',
    label: 'Minimal Ad',
    desc: 'Ultra-clean minimalist advertising design',
    category: 'advanced',
    featured: false,
    directive:
      'Design an Apple/Aesop-inspired minimalist advertisement with generous negative space, soft diffused architectural studio lighting, razor-sharp subject focus, and restrained modern sans-serif copy.',
  },
  {
    command: '/cinematic-ad',
    label: 'Cinematic Ad',
    desc: 'Widescreen cinema-grade commercial visual',
    category: 'advanced',
    featured: true,
    directive:
      'Create a cinema-grade commercial key visual with atmospheric volumetric lighting, rich anamorphic color grading, dramatic depth of field, and refined movie-poster-level headline typography.',
  },
  {
    command: '/editorial-design',
    label: 'Editorial Design',
    desc: 'High-fashion magazine-style advertising spread',
    category: 'advanced',
    featured: false,
    directive:
      'Design a high-fashion magazine editorial advertisement blending refined art photography, classic serif masthead/headline pairing, crisp margin grid, and curated luxury taste.',
  },
  {
    command: '/billboard-ad',
    label: 'Billboard Ad',
    desc: 'Bold outdoor billboard advertising layout',
    category: 'advanced',
    featured: false,
    directive:
      'Compose a high-impact outdoor billboard advertisement built for instant 3-second readability: oversized hero visual, maximum 4–6 word punchy headline, high contrast, and clean brand signature.',
  },
  {
    command: '/festive-campaign',
    label: 'Festive Campaign',
    desc: 'Seasonal & festival promotional creative',
    category: 'advanced',
    featured: false,
    directive:
      'Create a rich, tasteful festive campaign creative with warm celebratory ambient glow, subtle seasonal accents, refined festive greeting & offer typography, and crisp product focus.',
  },
  {
    command: '/before-after',
    label: 'Before & After',
    desc: 'Clean split before-and-after proof visual',
    category: 'advanced',
    featured: false,
    directive:
      'Build a crisp, balanced split-frame Before & After transformation creative with consistent lighting temperature, subtle clean divider, legible "BEFORE / AFTER" labels, and unmistakable result clarity.',
  },
  {
    command: '/infographic',
    label: 'Infographic',
    desc: 'Clean visual marketing infographic layout',
    category: 'advanced',
    featured: false,
    directive:
      'Design a modern, scannable marketing infographic with clean visual hierarchy, crisp minimal icons, structured data/feature blocks, generous spacing, and high-contrast readable typography.',
  },
  {
    command: '/typography-poster',
    label: 'Typography Poster',
    desc: 'Bold Swiss/modern typography-focused poster',
    category: 'advanced',
    featured: false,
    directive:
      'Create a striking modern typography-led design poster using bold Swiss grid hierarchy, expressive kinetic letterforms, curated accent color contrast, and refined visual balance.',
  },
];

export const PERSONAL_SLASH_COMMANDS = [
  // 0. Studio Reference Sheets (Essential top-of-menu hidden prompts)
  {
    command: '/character-sheet',
    label: 'Character Sheet',
    desc: 'Split close-up face + full-body outfit sheet on white studio backdrop',
    category: 'portrait',
    featured: true,
    recommendedAspectRatio: '16:9',
    skipDefaultPrefix: true,
    buildDirective: ({ hasReferenceImage }) =>
      hasReferenceImage
        ? [
            'Create an ultra-clean, photorealistic two-panel horizontal studio character reference sheet (side-by-side split diptych) of the EXACT person from the uploaded reference photo(s) on a seamless pure white studio background (#FFFFFF), with NO dividing lines, NO borders, NO frames, NO text, NO labels, and NO watermarks.',
            'LEFT HALF (~55% width): Tight front-facing extreme close-up beauty/identity portrait from the top of the head and full hair down to the upper chest and shoulders. Eyes centered and looking directly into the camera with a calm, neutral expression. Preserve 100% exact facial identity: identical bone structure, eye shape, eye color, eyebrows, nose, lips, jawline, skin tone, natural pores, freckles, hair texture, hairstyle, and exact accessories/collar details from the uploaded photo.',
            'RIGHT HALF (~45% width): Full-body head-to-toe front-facing standing studio shot of the EXACT same person wearing the EXACT same costume/outfit, layers, fabric textures, colors, accessories, and footwear from the uploaded photo, standing straight and relaxed facing the camera with a subtle soft contact shadow under the feet on the pure white seamless studio floor. (If the uploaded photo only shows the upper body, seamlessly continue the lower garment and shoes in the exact matching style, fabric, and palette without altering anything visible in the reference.)',
            'STRICT IDENTITY & COSTUME LOCK: Zero face alteration, zero beautification drift, zero age or ethnicity change, zero costume redesign. Both panels must depict the exact same person in the exact same outfit under crisp, even, flat high-key commercial studio flash lighting with sharp catchlights in the eyes and medium-format photographic clarity.',
          ].join(' ')
        : 'Create an ultra-clean, photorealistic two-panel horizontal studio character reference sheet on a seamless pure white background (#FFFFFF) with no borders or text: left half is a tight front-facing close-up face and shoulders identity portrait looking directly into the camera; right half is a full-body head-to-toe front-facing standing shot of the exact same person in the exact same outfit with crisp, even high-key studio flash lighting.',
  },
  {
    command: '/product-sheet',
    label: 'Product Sheet',
    desc: 'Clean studio product sheet on neutral gray background (1 or 2+ products)',
    category: 'everyday',
    featured: true,
    recommendedAspectRatio: '16:9',
    skipDefaultPrefix: true,
    buildDirective: ({ hasReferenceImage, referenceImageCount = 0 }) => {
      if (!hasReferenceImage) {
        return 'Create an ultra-clean commercial studio product reference sheet on a seamless matte neutral studio gray background (#DCDFE4) with soft diffused softbox lighting, crisp edge separation, subtle natural ground contact shadow, and zero text, badges, or props.';
      }
      if (referenceImageCount >= 2) {
        return [
          `Create an ultra-clean commercial studio product reference sheet featuring ALL ${referenceImageCount} uploaded products from the reference images cleanly arranged side-by-side on a single seamless matte neutral studio gray background (#DCDFE4).`,
          'COMPOSITION: Place each uploaded product upright, clearly separated with balanced spacing and harmonious real-world scale, completely unobstructed and fully visible from edge to edge, grounded by a soft realistic contact shadow directly beneath each item.',
          'STRICT ZERO-ALTERATION PRODUCT LOCK: Reproduce every single uploaded product with 100% photographic accuracy—preserve exact shape, silhouette, proportions, materials, finish, colors, caps/hardware, packaging geometry, brand logos, label layout, typography, and printed text with ZERO changes, ZERO redesign, ZERO missing or altered text, and ZERO hallucinated details.',
          'LIGHTING & CLEANLINESS: Even, diffused commercial studio softbox lighting with crisp material definition, deep f/11 front-to-back sharpness, pure uniform neutral studio gray backdrop (#DCDFE4), and NO extra props, NO hands, NO text overlays, NO borders, and NO watermarks.',
        ].join(' ');
      }
      return [
        'Create an ultra-clean commercial studio product reference sheet of the EXACT uploaded product on a seamless matte neutral studio gray background (#DCDFE4).',
        'COMPOSITION: Present the product clearly centered and fully visible from edge to edge in crisp front-facing studio hero framing with generous clean gray negative space around it and a soft, realistic ground contact shadow directly underneath.',
        'STRICT ZERO-ALTERATION PRODUCT LOCK: Reproduce the uploaded product with 100% photographic fidelity—preserve its exact silhouette, proportions, materials, surface finish, colors, hardware/cap/closure, brand logo, label layout, typography, and every printed detail with ZERO changes, ZERO redesign, ZERO color shift, and ZERO hallucinated markings.',
        'LIGHTING & CLEANLINESS: Even, diffused commercial softbox lighting with crisp highlights and clean edge separation against the uniform matte neutral gray background (#DCDFE4), tack-sharp focus across the entire product, and NO extra props, NO hands, NO text overlays, NO borders, and NO watermarks.',
      ].join(' ');
    },
  },
  // 1. Personal Photo & Portrait
  {
    command: '/portrait',
    label: 'Personal Portrait',
    desc: 'Professional personal portrait',
    category: 'portrait',
    featured: true,
    directive:
      'Transform into a refined professional personal portrait with flattering natural studio lighting, authentic skin texture, shallow 85mm depth of field, and clean composition.',
  },
  {
    command: '/profile-photo',
    label: 'Profile Photo',
    desc: 'Profile picture for social media',
    category: 'portrait',
    featured: true,
    directive:
      'Create a crisp, approachable social media profile photo centered cleanly for circular avatar framing, with balanced soft key light, pleasant background bokeh, and natural confidence.',
  },
  {
    command: '/professional-headshot',
    label: 'Professional Headshot',
    desc: 'Corporate-style headshot',
    category: 'portrait',
    featured: true,
    directive:
      'Produce an executive corporate headshot with tailored business attire, clean neutral studio backdrop, crisp catchlights in the eyes, balanced studio lighting, and polished realistic detail.',
  },
  {
    command: '/linkedin-photo',
    label: 'LinkedIn Photo',
    desc: 'Professional LinkedIn photograph',
    category: 'portrait',
    featured: false,
    directive:
      'Create a warm, trustworthy LinkedIn profile photograph with modern smart-business styling, softly blurred architectural office daylight backdrop, and natural authentic expression.',
  },
  {
    command: '/fashion-shoot',
    label: 'Fashion Shoot',
    desc: 'Fashion photography transformation',
    category: 'portrait',
    featured: false,
    directive:
      'Style as a high-fashion photography shoot with editorial wardrobe polish, dramatic sculpted lighting, confident pose framing, and refined magazine color grading.',
  },
  {
    command: '/photoshoot',
    label: 'Photoshoot',
    desc: 'Create a professional photoshoot look',
    category: 'portrait',
    featured: true,
    directive:
      'Elevate into a professional DSLR/medium-format photoshoot with balanced ambient and rim lighting, cohesive aesthetic location, crisp focus, and effortless candid energy.',
  },
  {
    command: '/outfit-change',
    label: 'Outfit Change',
    desc: 'Change clothing style',
    category: 'portrait',
    featured: true,
    directive:
      'Keep the person’s exact face, hair, body pose, and environment intact while seamlessly replacing their outfit with stylish, well-fitted clothing featuring realistic fabric folds and matching light.',
  },
  {
    command: '/background-change',
    label: 'Background Change',
    desc: 'Replace photo background',
    category: 'portrait',
    featured: true,
    directive:
      'Keep the subject completely sharp and faithful while cleanly replacing the background with an aesthetic, natural-looking setting with matched lighting direction, color temperature, and edge blending.',
  },
  {
    command: '/studio-portrait',
    label: 'Studio Portrait',
    desc: 'Professional studio portrait',
    category: 'portrait',
    featured: true,
    directive:
      'Transform into a magazine-grade studio portrait with soft key lighting, subtle rim separation, natural skin texture, shallow depth of field, and a clean matte studio backdrop.',
  },
  {
    command: '/cinematic-portrait',
    label: 'Cinematic Portrait',
    desc: 'Cinematic movie-style portrait',
    category: 'portrait',
    featured: true,
    directive:
      'Reimagine as an atmospheric 35mm movie-still portrait with dramatic practical lighting, natural shadow depth, subtle anamorphic bokeh, and rich theatrical color grading.',
  },
  {
    command: '/old-photo-restore',
    label: 'Old Photo Restore',
    desc: 'Restore old or damaged photographs',
    category: 'portrait',
    featured: false,
    directive:
      'Carefully restore this old or damaged photograph: repair scratches, creases, fading, and noise, recover natural facial detail and authentic color tones while keeping the original identity and era faithful.',
  },
  {
    command: '/photo-enhance',
    label: 'Photo Enhance',
    desc: 'Improve photo quality and clarity',
    category: 'portrait',
    featured: true,
    directive:
      'Professionally enhance the photograph: upgrade lighting balance, crisp focus, natural skin and fabric detail, and balanced color richness while keeping the subject and scene 100% authentic.',
  },

  // 2. Travel & Vacation
  {
    command: '/travel-poster',
    label: 'Travel Poster',
    desc: 'Create a travel destination poster',
    category: 'travel',
    featured: true,
    directive:
      'Design a stunning editorial travel destination poster combining the uploaded photo with rich scenic atmosphere, warm cinematic color palette, and clean refined destination title typography.',
  },
  {
    command: '/travel-diary',
    label: 'Travel Diary',
    desc: 'Turn travel photos into a travel diary',
    category: 'travel',
    featured: false,
    directive:
      'Transform into a warm editorial travel diary spread with candid film tones, tasteful date/location journal styling, cohesive warm light, and authentic wanderlust mood.',
  },
  {
    command: '/vacation-memories',
    label: 'Vacation Memories',
    desc: 'Create beautiful vacation memories',
    category: 'travel',
    featured: false,
    directive:
      'Enhance into a sun-drenched, nostalgic vacation memory photograph with golden natural light, vibrant coastal or scenic colors, and joyful candid atmosphere.',
  },
  {
    command: '/travel-postcard',
    label: 'Travel Postcard',
    desc: 'Create a travel postcard',
    category: 'travel',
    featured: false,
    directive:
      'Frame as a timeless illustrated/photographic travel postcard with crisp border balance, scenic golden-hour color grading, and classic tasteful destination lettering.',
  },
  {
    command: '/travel-collage',
    label: 'Travel Collage',
    desc: 'Combine multiple travel photos',
    category: 'travel',
    featured: false,
    directive:
      'Arrange the uploaded travel photos into a clean, cohesive editorial travel collage with unified color grading, balanced grid margins, and aesthetic storytelling flow.',
  },
  {
    command: '/destination-guide',
    label: 'Destination Guide',
    desc: 'Create a visual destination guide',
    category: 'travel',
    featured: false,
    directive:
      'Create a clean magazine-style visual destination guide highlighting the scenery with refined typography, crisp visual hierarchy, and aspirational travel photography.',
  },
  {
    command: '/travel-magazine',
    label: 'Travel Magazine',
    desc: 'Magazine-style travel photography',
    category: 'travel',
    featured: false,
    directive:
      'Style as a Condé Nast Traveler / National Geographic editorial feature photograph with sweeping composition, golden natural light, and refined serif magazine masthead framing.',
  },
  {
    command: '/cinematic-travel',
    label: 'Cinematic Travel',
    desc: 'Cinematic travel photography',
    category: 'travel',
    featured: true,
    directive:
      'Produce a breathtaking cinematic travel photograph with atmospheric golden-hour or blue-hour lighting, sweeping scenic depth, natural 35mm film color tones, and authentic subject integration.',
  },
  {
    command: '/passport-photo',
    label: 'Passport Photo',
    desc: 'Passport-style photograph (subject to official rules)',
    category: 'travel',
    featured: false,
    directive:
      'Format as a clean, evenly lit front-facing passport-style ID photograph against a plain solid light neutral background, natural neutral expression, clear shoulders-up framing, and zero harsh shadows.',
  },
  {
    command: '/trip-recap',
    label: 'Trip Recap',
    desc: 'Create a visual trip summary',
    category: 'travel',
    featured: false,
    directive:
      'Create a stylish visual trip recap poster/card summarizing the journey with cohesive editorial photo styling, warm travel color harmony, and clean minimal title typography.',
  },

  // 3. Fashion & Personal Style
  {
    command: '/outfit-ideas',
    label: 'Outfit Ideas',
    desc: 'Suggest different outfit combinations',
    category: 'style',
    featured: false,
    directive:
      'Visualize curated, stylish outfit combinations on the subject (preserving exact face and proportions) in a clean editorial styling sheet with natural studio lighting and realistic fabric textures.',
  },
  {
    command: '/style-me',
    label: 'Style Me',
    desc: 'Suggest a personal fashion style',
    category: 'style',
    featured: false,
    directive:
      'Act as a personal fashion stylist: dress the subject in a flattering, cohesive modern outfit tailored to their vibe and proportions, shot in crisp natural editorial daylight.',
  },
  {
    command: '/fashion-editorial',
    label: 'Fashion Editorial',
    desc: 'Fashion magazine-style photo',
    category: 'style',
    featured: true,
    directive:
      'Style as a high-fashion Vogue/GQ editorial photoshoot with tailored styling, sculptural architectural lighting, crisp medium-format film sharpness, and refined muted color grading.',
  },
  {
    command: '/wardrobe-refresh',
    label: 'Wardrobe Refresh',
    desc: 'Visualize different clothing combinations',
    category: 'style',
    featured: false,
    directive:
      'Present a fresh modern wardrobe upgrade for the subject with clean versatile pieces, elevated color coordination, realistic fabric draping, and soft studio lighting.',
  },
  {
    command: '/hairstyle-preview',
    label: 'Hairstyle Preview',
    desc: 'Preview different hairstyles',
    category: 'style',
    featured: false,
    directive:
      'Keep the person’s exact face, expression, clothing, and lighting identical while seamlessly previewing a flattering, realistic new hairstyle with natural hair strands and volume.',
  },
  {
    command: '/glasses-preview',
    label: 'Glasses Preview',
    desc: 'Preview different glasses styles',
    category: 'style',
    featured: false,
    directive:
      'Keep the person’s exact face, hair, and background unchanged while realistically fitting stylish eyewear/glasses with accurate bridge fit, subtle lens reflections, and natural shadows.',
  },
  {
    command: '/color-palette',
    label: 'Color Palette',
    desc: 'Suggest clothing colour combinations',
    category: 'style',
    featured: false,
    directive:
      'Create a personal style color-palette look showcasing the subject in flattering harmonized outfit tones paired with clean minimal color swatch accents along the margin.',
  },
  {
    command: '/lookbook',
    label: 'Lookbook',
    desc: 'Create a personal fashion lookbook',
    category: 'style',
    featured: false,
    directive:
      'Design a sleek personal fashion lookbook page with editorial full-body or 3/4 framing, crisp minimalist layout, refined studio light, and subtle lookbook typography.',
  },

  // 4. Family, Friends & Memories
  {
    command: '/family-portrait',
    label: 'Family Portrait',
    desc: 'Create a family portrait',
    category: 'memories',
    featured: false,
    directive:
      'Create a warm, timeless studio or golden-hour family portrait preserving every family member’s exact likeness and joyful natural expressions with cohesive soft lighting.',
  },
  {
    command: '/couple-portrait',
    label: 'Couple Portrait',
    desc: 'Romantic couple photography',
    category: 'memories',
    featured: false,
    directive:
      'Transform into a romantic, cinematic couple portrait with warm golden-hour rim light, soft dreamy bokeh, authentic emotion, and natural likeness preservation for both people.',
  },
  {
    command: '/birthday-poster',
    label: 'Birthday Poster',
    desc: 'Birthday celebration poster',
    category: 'memories',
    featured: false,
    directive:
      'Design a joyful, stylish birthday celebration poster featuring the uploaded photo cleanly with warm celebratory lighting, tasteful modern typography, and refined festive accents.',
  },
  {
    command: '/anniversary',
    label: 'Anniversary',
    desc: 'Anniversary photo design',
    category: 'memories',
    featured: false,
    directive:
      'Create an elegant romantic anniversary keepsake visual with warm candlelit/golden tones, timeless editorial framing, and tasteful anniversary typography.',
  },
  {
    command: '/wedding-memories',
    label: 'Wedding Memories',
    desc: 'Wedding memory collage',
    category: 'memories',
    featured: false,
    directive:
      'Craft an elegant editorial wedding memories keepsake layout with soft luminous film tones, refined cream/neutral spacing, and timeless romantic photography polish.',
  },
  {
    command: '/memory-collage',
    label: 'Memory Collage',
    desc: 'Combine memorable photographs',
    category: 'memories',
    featured: false,
    directive:
      'Combine the uploaded photos into a clean, heartwarming aesthetic memory collage with unified warm color grading, balanced frames, and uncluttered modern presentation.',
  },
  {
    command: '/photo-album',
    label: 'Photo Album',
    desc: 'Create a photo album',
    category: 'memories',
    featured: false,
    directive:
      'Present the uploaded photo(s) inside a refined, tactile fine-art photo album page layout with gentle natural shadows, clean margins, and warm archival photography tones.',
  },
  {
    command: '/greeting-card',
    label: 'Greeting Card',
    desc: 'Personalized greeting card',
    category: 'memories',
    featured: false,
    directive:
      'Design a warm, print-ready personalized greeting card featuring the uploaded photo with balanced framing, tasteful typography, and gentle aesthetic illustration accents.',
  },
  {
    command: '/festival-greeting',
    label: 'Festival Greeting',
    desc: 'Festival greeting with personal photo',
    category: 'memories',
    featured: false,
    directive:
      'Create a radiant, tasteful festival greeting creative featuring the uploaded personal photo with warm festive ambient glow, cultural elegance, and crisp celebratory typography.',
  },
  {
    command: '/then-and-now',
    label: 'Then & Now',
    desc: 'Compare old and recent photographs',
    category: 'memories',
    featured: false,
    directive:
      'Design a clean, nostalgic side-by-side "Then & Now" comparison layout unifying lighting balance and framing between the older and recent photos with minimal editorial labels.',
  },

  // 5. Creative & Artistic Photography
  {
    command: '/anime-style',
    label: 'Anime Style',
    desc: 'Transform into anime-inspired artwork',
    category: 'art',
    featured: true,
    directive:
      'Transform into a high-craft hand-painted anime film illustration with expressive cel-shaded lighting, vibrant atmospheric sky/background, crisp linework, and recognizable likeness.',
  },
  {
    command: '/cartoon-style',
    label: 'Cartoon Style',
    desc: 'Cartoon-style portrait',
    category: 'art',
    featured: false,
    directive:
      'Transform into a charming, vibrant stylized cartoon portrait with clean expressive line art, warm playful colors, lively shading, and clear likeness.',
  },
  {
    command: '/watercolor',
    label: 'Watercolor',
    desc: 'Watercolor painting effect',
    category: 'art',
    featured: false,
    directive:
      'Render as a delicate fine-art watercolor painting on textured cold-press cotton paper with soft pigment washes, expressive brushwork, and natural preserved likeness.',
  },
  {
    command: '/oil-painting',
    label: 'Oil Painting',
    desc: 'Classical oil painting style',
    category: 'art',
    featured: false,
    directive:
      'Transform into a museum-grade classical oil painting on canvas with rich Rembrandt-inspired chiaroscuro lighting, visible painterly brushstrokes, and timeless depth.',
  },
  {
    command: '/3d-avatar',
    label: '3D Avatar',
    desc: 'Create a 3D avatar',
    category: 'art',
    featured: true,
    directive:
      'Transform into a charming high-detail stylized 3D animated character avatar with soft subsurface skin lighting, expressive eyes, sculpted hair, and warm cinema studio render quality.',
  },
  {
    command: '/comic-book',
    label: 'Comic Book',
    desc: 'Comic-book-style transformation',
    category: 'art',
    featured: false,
    directive:
      'Reimagine as a dynamic graphic-novel comic book illustration with bold ink outlines, halftone texture accents, punchy color contrast, and dramatic action lighting.',
  },
  {
    command: '/fantasy-portrait',
    label: 'Fantasy Portrait',
    desc: 'Fantasy character portrait',
    category: 'art',
    featured: false,
    directive:
      'Transform into an epic cinematic fantasy character portrait with intricate mystical attire, atmospheric glowing embers or mist, dramatic volumetric lighting, and faithful facial likeness.',
  },
  {
    command: '/movie-poster',
    label: 'Movie Poster',
    desc: 'Turn your photograph into a movie poster',
    category: 'art',
    featured: true,
    directive:
      'Turn the photograph into an iconic theatrical cinema movie poster with dramatic key lighting, atmospheric depth, rich film color grading, bold title typography, and subtle billing block.',
  },
  {
    command: '/superhero',
    label: 'Superhero',
    desc: 'Superhero-inspired portrait',
    category: 'art',
    featured: false,
    directive:
      'Reimagine as a cinematic blockbuster superhero portrait with sleek sculpted armored suit details, dramatic rooftop or storm-lit rim lighting, epic composition, and exact facial likeness.',
  },
  {
    command: '/royal-portrait',
    label: 'Royal Portrait',
    desc: 'Royal photography style',
    category: 'art',
    featured: false,
    directive:
      'Transform into a majestic royal portrait with ornate regal attire, grand palatial warm lighting, rich velvet and gold textures, poised composition, and authentic likeness.',
  },

  // 6. Everyday Personal Use
  {
    command: '/organize-room',
    label: 'Organize Room',
    desc: 'Visualize a reorganized room',
    category: 'everyday',
    featured: false,
    directive:
      'Keep the exact room architecture, windows, and core furniture layout while visualizing a tidy, decluttered, neatly organized version with smart storage and calm natural daylight.',
  },
  {
    command: '/interior-design',
    label: 'Interior Design',
    desc: 'Redesign your room interior',
    category: 'everyday',
    featured: false,
    directive:
      'Redesign the room interior in an Architectural Digest modern-warm aesthetic while preserving window and wall structure—upgrading lighting, textures, furniture cohesion, and plants.',
  },
  {
    command: '/home-makeover',
    label: 'Home Makeover',
    desc: 'Visualize home improvements',
    category: 'everyday',
    featured: false,
    directive:
      'Visualize a realistic, tasteful home makeover preserving structural geometry while refreshing paint palette, fixtures, flooring polish, decor warmth, and natural daylight.',
  },
  {
    command: '/garden-design',
    label: 'Garden Design',
    desc: 'Improve garden appearance',
    category: 'everyday',
    featured: false,
    directive:
      'Visualize a lush, inviting landscaped garden redesign preserving the yard boundaries while adding layered greenery, stone pathways, warm evening/golden-hour light, and cozy outdoor seating.',
  },
  {
    command: '/desk-setup',
    label: 'Desk Setup',
    desc: 'Redesign your workspace',
    category: 'everyday',
    featured: false,
    directive:
      'Redesign into a clean, inspiring modern desk setup with cable-free minimalism, warm bias lighting, natural wood/matte accents, ergonomic layout, and crisp architectural photography.',
  },
  {
    command: '/gift-ideas',
    label: 'Gift Ideas',
    desc: 'Generate personalized gift ideas',
    category: 'everyday',
    featured: false,
    directive:
      'Create a stylish, curated personalized gift showcase featuring the uploaded photo/subject thoughtfully applied onto premium keepsake items with warm studio gift presentation.',
  },
  {
    command: '/pet-portrait',
    label: 'Pet Portrait',
    desc: 'Create artistic pet photography',
    category: 'everyday',
    featured: false,
    directive:
      'Create an adorable fine-art studio pet portrait preserving the pet’s exact fur markings, eyes, and expression with soft sculpted rim lighting and clean warm backdrop.',
  },
  {
    command: '/pet-cartoon',
    label: 'Pet Cartoon',
    desc: 'Turn your pet into cartoon artwork',
    category: 'everyday',
    featured: false,
    directive:
      'Transform the pet into an adorable Pixar/Disney-inspired stylized cartoon character preserving exact markings, ears, and personality with joyful colors and clean lighting.',
  },
  {
    command: '/personal-calendar',
    label: 'Personal Calendar',
    desc: 'Create a personalized calendar',
    category: 'everyday',
    featured: false,
    directive:
      'Design a clean, print-ready personalized monthly calendar page pairing the uploaded photo cleanly at the top with refined minimal calendar grid typography below.',
  },
  {
    command: '/wallpaper',
    label: 'Wallpaper',
    desc: 'Create a personal mobile or desktop wallpaper',
    category: 'everyday',
    featured: false,
    directive:
      'Create an ultra-clean aesthetic mobile/desktop wallpaper composition with harmonious color tones, unobstructed upper clock safe zone, soft atmospheric lighting, and crisp resolution.',
  },

  // 7. Personal Social Media Content
  {
    command: '/instagram-profile',
    label: 'Instagram Profile',
    desc: 'Create an Instagram profile aesthetic',
    category: 'social',
    featured: false,
    directive:
      'Style the photo with a cohesive, aspirational Instagram creator aesthetic—balanced warm-neutral color grading, crisp clarity, effortless lifestyle composition, and high visual polish.',
  },
  {
    command: '/instagram-story',
    label: 'Instagram Story',
    desc: 'Personal Instagram Story',
    category: 'social',
    featured: false,
    directive:
      'Compose a stylish vertical personal Instagram Story layout with clean top/bottom safe zones, warm editorial color tones, aesthetic framing, and subtle minimal caption breathing room.',
  },
  {
    command: '/whatsapp-status',
    label: 'WhatsApp Status',
    desc: 'WhatsApp status design',
    category: 'social',
    featured: false,
    directive:
      'Design a clean vertical WhatsApp Status visual with balanced focal framing, rich warm lighting, legible short mood/greeting typography, and zero clutter.',
  },
  {
    command: '/facebook-cover',
    label: 'Facebook Cover',
    desc: 'Facebook cover image',
    category: 'social',
    featured: false,
    directive:
      'Compose a wide, balanced Facebook cover banner with the key subject framed cleanly away from the bottom-left avatar zone, cohesive scenic or studio lighting, and refined finish.',
  },
  {
    command: '/youtube-profile',
    label: 'YouTube Profile',
    desc: 'YouTube profile picture',
    category: 'social',
    featured: false,
    directive:
      'Create a bold, high-recognition YouTube channel profile picture centered for circular crop, with crisp rim lighting, clean high-contrast backdrop, and expressive creator presence.',
  },
  {
    command: '/personal-brand',
    label: 'Personal Brand',
    desc: 'Develop a personal brand identity',
    category: 'social',
    featured: false,
    directive:
      'Craft an authoritative, modern personal brand visual combining executive editorial photography, cohesive signature color palette, clean negative space, and timeless creator positioning.',
  },
  {
    command: '/quote-poster',
    label: 'Quote Poster',
    desc: 'Create a poster with your favourite quote',
    category: 'social',
    featured: false,
    directive:
      'Design a minimalist, aesthetic quote poster pairing atmospheric photography or subtle texture with crisp, beautifully spaced editorial serif/sans quote typography.',
  },
  {
    command: '/social-avatar',
    label: 'Social Avatar',
    desc: 'Create a social media avatar',
    category: 'social',
    featured: false,
    directive:
      'Create a standout stylized social media avatar preserving recognizable facial features, centered cleanly for circular display, with crisp studio rim light and vibrant modern backdrop.',
  },
];

const MARKETING_COMMAND_MAP = new Map(
  MARKETING_SLASH_COMMANDS.map((item) => [item.command.toLowerCase(), item])
);
const PERSONAL_COMMAND_MAP = new Map(
  PERSONAL_SLASH_COMMANDS.map((item) => [item.command.toLowerCase(), item])
);

/**
 * Extract an active slash query if the user is typing a command at the start
 * of the prompt (e.g. "/", "/food", "/brand-k"). Returns `null` once a space
 * follows a completed token (e.g. "/food-ad spicy burger").
 */
export function getActiveSlashQuery(value) {
  const str = String(value || '');
  if (!str.startsWith('/')) return null;
  if (/\s/.test(str)) return null;
  return str.slice(1).toLowerCase();
}

export function getSlashCommandsByScope(scope = 'marketing') {
  return scope === 'personal' ? PERSONAL_SLASH_COMMANDS : MARKETING_SLASH_COMMANDS;
}

export function getSlashCategoriesByScope(scope = 'marketing') {
  return scope === 'personal' ? PERSONAL_SLASH_CATEGORIES : MARKETING_SLASH_CATEGORIES;
}

/**
 * Maps Marketing Studio's active category or Ads Studio niche to the best initial slash tab.
 */
export function mapMarketingContextToSlashCategory(activeCategory, adsNiche = '') {
  const niche = String(adsNiche || '').toLowerCase();
  if (activeCategory === 'food' || niche.includes('food') || niche.includes('beverage')) {
    return 'food';
  }
  if (activeCategory === 'realestate' || activeCategory === 'medical') {
    return 'local';
  }
  return 'featured';
}

/**
 * Detects a leading `/command` token from user input (e.g. "/food-ad spicy burger")
 * and expands it into a structured, high-craft generation prompt while preserving
 * any extra details the user typed after the command.
 *
 * Looks up in the active scope first (so overlapping commands like `/instagram-story`
 * match the current tab's intent), then falls back to the other catalog so any command
 * works anywhere.
 */
export function expandSlashPrompt(
  rawPrompt,
  { hasReferenceImage = false, referenceImageCount = 0, scope = 'marketing' } = {}
) {
  const text = String(rawPrompt || '').trim();
  if (!text.startsWith('/')) {
    return { expandedPrompt: text, matchedCommand: null, userNote: text };
  }

  const match = text.match(/^(\/[a-z0-9-]+)(?:\s+([\s\S]*))?$/i);
  if (!match) {
    return { expandedPrompt: text, matchedCommand: null, userNote: text };
  }

  const token = match[1].toLowerCase();
  const userNote = (match[2] || '').trim();

  let cmd = null;
  let isMarketingCmd = false;

  if (scope === 'personal') {
    if (PERSONAL_COMMAND_MAP.has(token)) {
      cmd = PERSONAL_COMMAND_MAP.get(token);
      isMarketingCmd = false;
    } else if (MARKETING_COMMAND_MAP.has(token)) {
      cmd = MARKETING_COMMAND_MAP.get(token);
      isMarketingCmd = true;
    }
  } else {
    if (MARKETING_COMMAND_MAP.has(token)) {
      cmd = MARKETING_COMMAND_MAP.get(token);
      isMarketingCmd = true;
    } else if (PERSONAL_COMMAND_MAP.has(token)) {
      cmd = PERSONAL_COMMAND_MAP.get(token);
      isMarketingCmd = false;
    }
  }

  if (!cmd) {
    return { expandedPrompt: text, matchedCommand: null, userNote };
  }

  const resolvedDirective =
    typeof cmd.buildDirective === 'function'
      ? cmd.buildDirective({ hasReferenceImage, referenceImageCount, userNote })
      : cmd.directive;

  const parts = [];

  if (cmd.skipDefaultPrefix) {
    parts.push(resolvedDirective);
  } else if (isMarketingCmd) {
    parts.push(hasReferenceImage ? MARKETING_IMAGE_ANALYSIS_PREFIX : MARKETING_NO_IMAGE_PREFIX);
    parts.push(`Preset (${cmd.command} — ${cmd.label}): ${resolvedDirective}`);
  } else {
    if (hasReferenceImage) {
      parts.push(PERSONAL_IMAGE_PREFIX);
    }
    parts.push(`Creative Direction (${cmd.command} — ${cmd.label}): ${resolvedDirective}`);
  }

  if (userNote) {
    parts.push(`Specific User Details: ${userNote}`);
  }

  return {
    expandedPrompt: parts.join('\n\n'),
    matchedCommand: cmd,
    userNote,
  };
}
