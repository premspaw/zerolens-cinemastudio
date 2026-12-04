const BASE_URL = 'https://zerolens.in';

export const NOINDEX_ROUTES = new Set(['/admin', '/auth', '/settings', '/assets', '/mobile-record', '/app', '/forge']);

export const SEO_ROUTE_META = {
  '/': {
    title: 'AI Cinema Studio, UGC Ads & Reel Editor | ZeroLens',
    h1: 'AI Cinema Studio, UGC Video Ads & 9:16 Reel Editor',
    description:
      'ZeroLens is an AI cinema studio and video generator for cinematic camera controls, UGC product ads, consistent AI characters, and 9:16 reels. Pay-as-you-go.',
    canonical: `${BASE_URL}/`,
    priority: '1.0',
    changefreq: 'daily',
    highlights: [
      'AI Cinema Studio with camera pans, dollies, lens control, and multi-shot sequencing',
      'Consistent AI Influencer & Character Studio with locked face identity and voice',
      'AI UGC Video Ad & 360° Product Commercial Generator',
      'AI Reel Editor with auto jump cuts, Hormozi-style kinetic typography, and AI SFX',
      'Flexible pay-as-you-go credits with no forced monthly subscription lock-in',
    ],
  },
  '/cinematic-studio': {
    title: 'AI Cinematic Video Generator & Camera Studio | ZeroLens',
    h1: 'AI Cinematic Video Generator with Camera Controls',
    description:
      'Direct cinematic AI videos with camera pans, dollies, lens control, lighting, and multi-shot film sequencing in ZeroLens AI Cinema Studio.',
    canonical: `${BASE_URL}/cinematic-studio`,
    priority: '0.9',
    changefreq: 'weekly',
    highlights: [
      'Direct camera movements: dolly, crane, pan, orbit, and probe-lens macro shots',
      'Multi-shot film continuity with consistent characters, lighting, and color grading',
      'Export cinema-grade video sequences directly from your browser',
    ],
  },
  '/ugc': {
    title: 'AI UGC Video Generator for Brands & Ads | ZeroLens',
    h1: 'AI UGC Video Generator for Brands & Creators',
    description:
      'Turn a product link or photo into high-converting AI UGC video ads with AI creators, lip-synced voiceovers, hooks, and B-roll in minutes.',
    canonical: `${BASE_URL}/ugc`,
    priority: '0.9',
    changefreq: 'weekly',
    highlights: [
      'Generate scroll-stopping UGC creator video ads from a single product photo or brief',
      'Automatic viral 0–2s hooks, lip-synced narration, B-roll cutaways, and captions',
      'Pay-as-you-go credits ideal for D2C brands, agencies, and performance marketers',
    ],
  },
  '/ads-studio': {
    title: 'AI Product Commercial & 360° Ad Generator | ZeroLens',
    h1: 'AI Product Commercial & 360° Turntable Ad Studio',
    description:
      'Create studio-grade AI product commercials with 360° turntable spins, macro probe-lens shots, high-speed motion, and ad voiceovers.',
    canonical: `${BASE_URL}/ads-studio`,
    priority: '0.9',
    changefreq: 'weekly',
    highlights: [
      '5-beat commercial choreography: hook, 360° turntable, macro probe-lens, action, packshot',
      'Product-identity lock preserves logos, labels, and bottle/packaging geometry',
      'Sound-designed exports ready for Meta Ads, Instagram Reels, and YouTube Shorts',
    ],
  },
  '/ai-influencer': {
    title: 'Consistent AI Character & Influencer Studio | ZeroLens',
    h1: 'Consistent AI Character & Virtual Influencer Studio',
    description:
      'Build consistent virtual AI influencers with locked face identity, custom outfits, voices, and multi-scene short-form videos.',
    canonical: `${BASE_URL}/ai-influencer`,
    priority: '0.9',
    changefreq: 'weekly',
    highlights: [
      'Lock character face, wardrobe, and voice across unlimited scenes and reels',
      'Create daily short-form content, lookbooks, and sponsored product integrations',
      'No monthly subscription lock-in — pay only for what you generate',
    ],
  },
  '/edits': {
    title: 'AI Reel Editor & Kinetic Captions Studio | ZeroLens',
    h1: 'AI Reel Editor with Auto Jump Cuts & Kinetic Typography',
    description:
      'Auto-edit talking-head videos into viral 9:16 reels with jump cuts, Hormozi-style kinetic captions, animated B-roll, and AI sound effects.',
    canonical: `${BASE_URL}/edits`,
    priority: '0.9',
    changefreq: 'weekly',
    highlights: [
      'Automatic silence, filler-word, and false-start removal for crisp talking-head pacing',
      'Word-by-word Hormozi-style kinetic typography captions and pop animations',
      'Beat-synced sound effects, animated visual cutaways, and 1080x1920 MP4 export',
    ],
  },
  '/image': {
    title: '4K AI Image & Product Photography Studio | ZeroLens',
    h1: '4K AI Image & Editorial Product Photography Studio',
    description:
      'Generate photorealistic 4K product photography, fashion editorials, and consistent brand visuals with ZeroLens AI Image Studio.',
    canonical: `${BASE_URL}/image`,
    priority: '0.8',
    changefreq: 'weekly',
    highlights: [
      'Photorealistic 4K studio lighting, product packshots, and lifestyle scenes',
      'Consistent brand aesthetics across ads, ecommerce listings, and thumbnails',
    ],
  },
  '/avatar-studio': {
    title: 'AI Talking Avatar & Lip-Sync Video Studio | ZeroLens',
    h1: 'AI Talking Avatar & Lip-Sync Video Studio',
    description:
      'Create lifelike talking AI avatars with studio lip-sync, natural expressions, and custom brand backgrounds for ads, courses, and reels.',
    canonical: `${BASE_URL}/avatar-studio`,
    priority: '0.8',
    changefreq: 'weekly',
    highlights: [
      'Natural facial expressions and accurate audio-driven lip synchronization',
      'Produce spokesperson videos, explainers, and multilingual ads without a studio',
    ],
  },
  '/remix': {
    title: 'AI Motion Transfer & Object Swap | ZeroLens Remix',
    h1: 'ZeroLens Remix for Motion Transfer and Object Swap',
    description:
      'Remix existing video with motion transfer, character and location references, or object swaps. Choose Seedance 2.5, MAGI-2, or Omni Flash and check the Shorts estimate before rendering.',
    canonical: `${BASE_URL}/remix`,
    priority: '0.8',
    changefreq: 'weekly',
    highlights: [
      'Replace products, clothing, or props inside existing clips with matched lighting',
      'Repurpose winning ad creatives for new SKUs and seasonal campaigns in minutes',
    ],
  },
  '/ai': {
    title: 'AI Storyboard & Multi-Model Video Director | ZeroLens',
    h1: 'AI Storyboard Generator & Multi-Model Video Director',
    description:
      'Turn scripts into AI storyboards and generate text-to-video or image-to-video scenes across leading AI models in one workspace.',
    canonical: `${BASE_URL}/ai`,
    priority: '0.8',
    changefreq: 'weekly',
    highlights: [
      'Unified text-to-video and image-to-video workspace across leading AI models',
      'Prompt-to-storyboard orchestration with narration, SFX, and 9:16 export',
    ],
  },
  '/marketing': {
    title: 'AI Carousel Maker & Ad Creative Studio | ZeroLens',
    h1: 'AI Carousel Maker & Social Ad Creative Studio',
    description:
      'Produce scroll-stopping Instagram carousels, campaign visuals, and multi-format ad creatives from a single brand brief.',
    canonical: `${BASE_URL}/marketing`,
    priority: '0.8',
    changefreq: 'weekly',
    highlights: [
      'Generate multi-slide Instagram & LinkedIn carousels with locked brand typography',
      'Turn briefs into ready-to-publish campaign graphics and ad variations',
    ],
  },
  '/templates': {
    title: '9:16 AI Video & Motion Reel Templates | ZeroLens',
    h1: 'Viral 9:16 AI Video & Motion Reel Templates',
    description:
      'Render ready-made 9:16 video templates including paper-card explainers, claymation stories, anime blitz reels, and stick-figure animations.',
    canonical: `${BASE_URL}/templates`,
    priority: '0.8',
    changefreq: 'weekly',
    highlights: [
      'Paper-card explainers, 3D claymation dioramas, anime impact reels, and stick-figure stories',
      'Deterministic 60fps 1080x1920 MP4 rendering with beat-synced audio',
    ],
  },
  '/brand-voice': {
    title: 'AI Brand Voice, Voiceover & SFX Studio | ZeroLens',
    h1: 'AI Brand Voice, Narration & Sound Effects Studio',
    description:
      'Create studio-grade voiceovers, cloned brand voices, and beat-synced sound effects in English and Indian regional languages.',
    canonical: `${BASE_URL}/brand-voice`,
    priority: '0.7',
    changefreq: 'weekly',
    highlights: [
      'Studio narration and multilingual voiceovers tuned for short-form retention',
      'Context-aware sound effects and clean voice ducking for ads and reels',
    ],
  },
  '/script-writer': {
    title: 'AI Hook, Reel & UGC Ad Script Writer | ZeroLens',
    h1: 'AI Viral Hook, Reel & UGC Ad Script Writer',
    description:
      'Generate high-retention 0–2s hooks, short-form reel scripts, and UGC ad copy structured for Instagram Reels, TikTok, and Shorts.',
    canonical: `${BASE_URL}/script-writer`,
    priority: '0.7',
    changefreq: 'weekly',
    highlights: [
      'Structured 0–2s hooks, story beats, and CTA scripts tailored to your niche',
      'Send scripts directly to AI Reel Editor, UGC Studio, or Teleprompter',
    ],
  },
  '/mcp-connection': {
    title: 'AI Video MCP for ChatGPT & AI Agents | ZeroLens',
    h1: 'ZeroLens MCP Integration for ChatGPT & AI Agents',
    description:
      'Connect ZeroLens to ChatGPT and MCP-compatible AI agents to automate cinematic video, UGC ad, and 4K image generation.',
    canonical: `${BASE_URL}/mcp-connection`,
    priority: '0.8',
    changefreq: 'weekly',
    highlights: [
      'Native Model Context Protocol (MCP) server for ChatGPT and autonomous agents',
      'Trigger 4K images, product ads, and video renders directly from chat workflows',
    ],
  },
  '/motion-transfer': {
    title: 'AI Motion Transfer Studio: Character, Scene & Prop Swap | ZeroLens',
    h1: 'AI Motion Transfer Studio — Character, Location & Object Swap up to 30s',
    description:
      'Transfer full-body choreography, facial likeness, locations, and props across 4–30s videos in ZeroLens Motion Transfer Studio. Unlocked on Studio Master ($27 / ₹2,499) one-time packs.',
    canonical: `${BASE_URL}/remix`,
    priority: '0.9',
    changefreq: 'weekly',
    highlights: [
      '5-stage Motion Transfer pipeline for Character 1, Character 2, Location plates, and Props up to 30s',
      'Unlocked permanently on Studio Master ($27 / ₹2,499), Director, and Agency Max one-time packs',
    ],
  },
  '/yourvoice': {
    title: 'AI Voice Cloning, Multilingual Dubbing & TTS Studio | ZeroLens',
    h1: 'AI Voice Cloning, 29-Language Voice Dubbing & Studio TTS',
    description:
      'Generate studio TTS, clone brand voices in seconds, dub speech across 29+ global and Indian regional languages, and isolate vocals in ZeroLens Voice Studio.',
    canonical: `${BASE_URL}/yourvoice`,
    priority: '0.8',
    changefreq: 'weekly',
    highlights: [
      'Instant Voice Cloning and 29+ language Speech-to-Speech AI Voice Dubbing',
      'Supports global English, Spanish, Mandarin, Arabic, French plus Hindi, Kannada, Tamil, Telugu, and Malayalam',
    ],
  },
  '/pricing': {
    title: 'AI Video Generator Pricing (USD & INR) — ZeroLens vs Monthly Subscriptions',
    h1: 'Pay-As-You-Go AI Video Pricing — One-Time Credit Packs ($4–$109 / ₹299–₹9,999)',
    description:
      'Global pay-as-you-go AI video pricing in USD ($4–$109) and INR (₹299–₹9,999) with zero monthly lock-in. Includes +1,500 Agency Max bonus Shorts (11,500 total), Motion Transfer, UGC Ads, Reel Editor, Voice Cloning & AI Dubbing.',
    canonical: `${BASE_URL}/pricing`,
    priority: '0.9',
    changefreq: 'weekly',
    highlights: [
      'One-time credit packs ($4–$109 USD / ₹299–₹9,999 INR) valid up to 1 full year with zero auto-renewal',
      'Agency Max ($109 / ₹9,999) delivers 11,500 total Shorts (+1,500 extra free bonus Shorts) & VIP GPU lanes',
      'Compare ZeroLens one-time packs vs Higgsfield AI $9–$249/month expiring subscriptions',
    ],
  },
};

const EXTRA_SITEMAP_URLS = [
  { loc: `${BASE_URL}/blog`, priority: '0.9', changefreq: 'weekly' },
  { loc: `${BASE_URL}/blog/zerolens-vs-higgsfield-ai-pricing-comparison`, priority: '0.9', changefreq: 'weekly' },
  { loc: `${BASE_URL}/blog/higgsfield-genjutsu-alternative-zerolens-remix`, priority: '0.9', changefreq: 'weekly' },
  { loc: `${BASE_URL}/higgsfield-alternative`, priority: '0.9', changefreq: 'weekly' },
  { loc: `${BASE_URL}/ai-video-generator-india`, priority: '0.9', changefreq: 'weekly' },
  { loc: `${BASE_URL}/ai-reel-editor`, priority: '0.9', changefreq: 'weekly' },
  { loc: `${BASE_URL}/ecommerce-product-ads`, priority: '0.9', changefreq: 'weekly' },
  { loc: `${BASE_URL}/food`, priority: '0.8', changefreq: 'weekly' },
  { loc: `${BASE_URL}/fashion`, priority: '0.8', changefreq: 'weekly' },
  { loc: `${BASE_URL}/real-estate`, priority: '0.8', changefreq: 'weekly' },
  { loc: `${BASE_URL}/cinema`, priority: '0.8', changefreq: 'weekly' },
  { loc: `${BASE_URL}/privacy.html`, priority: '0.3', changefreq: 'monthly' },
  { loc: `${BASE_URL}/terms.html`, priority: '0.3', changefreq: 'monthly' },
  { loc: `${BASE_URL}/support.html`, priority: '0.4', changefreq: 'monthly' },
];

function escapeHtmlAttr(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const SHOWCASE_ASSET_POOLS = [
  { key: 'allMixAssets', category: 'All Mix Showcase', route: '/' },
  { key: 'viralReelsAssets', category: 'Viral Short Reel', route: '/edits' },
  { key: 'ugcAssets', category: 'My Ad · UGC', route: '/ugc' },
  { key: 'microDramaAssets', category: 'Micro Drama', route: '/cinematic-studio' },
  { key: 'marketingAssets', category: 'Marketing', route: '/marketing' },
  { key: 'trendingAssets', category: 'Trending', route: '/templates' },
  { key: 'creativeAssets', category: '4K Creatives', route: '/image' },
  { key: 'cinemaAssets', category: 'Cinema Studio', route: '/cinematic-studio' },
  { key: 'gallery', category: 'Studio Showcase', route: '/' },
];

const STATIC_POSTER_FALLBACKS = new Map([
  ['https://cdn.zerolens.in/landing-assets/IMG_5525.MP4', `${BASE_URL}/media/landing/brand-story-poster.webp`],
  ['https://cdn.zerolens.in/landing/assets/uploaded_1783622383095.mp4', `${BASE_URL}/media/landing/skin-care-poster.webp`],
  ['https://cdn.zerolens.in/landing/assets/uploaded_1783622460440.mp4', `${BASE_URL}/media/landing/gallery-0-poster.webp`],
  ['https://cdn.zerolens.in/landing/assets/uploaded_1783622487836.mp4', `${BASE_URL}/media/landing/gallery-1-poster.webp`],
  ['https://cdn.zerolens.in/landing/assets/uploaded_1783622589711.mp4', `${BASE_URL}/media/landing/gallery-2-poster.webp`],
  ['https://cdn.zerolens.in/landing/assets/uploaded_1783860814681.mp4', `${BASE_URL}/media/landing/gallery-3-poster.webp`],
  ['https://cdn.zerolens.in/landing/assets/uploaded_1783860851501.mp4', `${BASE_URL}/media/landing/gallery-4-poster.webp`],
  ['https://cdn.zerolens.in/landing/assets/uploaded_1783860835485.mp4', `${BASE_URL}/media/landing/gallery-5-poster.webp`],
  ['https://cdn.zerolens.in/landing/assets/uploaded_1783876275036.mp4', `${BASE_URL}/media/landing/gallery-6-poster.webp`],
  ['https://cdn.zerolens.in/landing/assets/uploaded_1783879817633.mp4', `${BASE_URL}/media/landing/gallery-7-poster.webp`],
]);

function toAbsoluteSeoUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${BASE_URL}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

export function extractSeoShowcaseVideos(landingAssets) {
  if (!landingAssets || typeof landingAssets !== 'object') return [];
  const seen = new Set();
  const videos = [];

  for (const pool of SHOWCASE_ASSET_POOLS) {
    const items = Array.isArray(landingAssets[pool.key]) ? landingAssets[pool.key] : [];
    for (const item of items) {
      const rawSrc = String(item?.src || '').trim();
      if (!rawSrc || seen.has(rawSrc)) continue;
      const cleanPath = rawSrc.split('?')[0].toLowerCase();
      if (item?.mediaType === 'image' || /\.(jpg|jpeg|png|webp|avif|gif)$/.test(cleanPath)) continue;
      // Skip legacy broken suffix URLs from XML sitemaps unless valid video URL
      if (cleanPath.endsWith('.mp4_')) continue;

      seen.add(rawSrc);
      const contentUrl = toAbsoluteSeoUrl(rawSrc);
      const thumbnailUrl =
        toAbsoluteSeoUrl(item?.poster || item?.thumbnail) ||
        STATIC_POSTER_FALLBACKS.get(rawSrc) ||
        `${BASE_URL}/og-image.jpg`;
      const name = String(item?.name || `${pool.category} AI Video`).trim();
      const description =
        String(item?.description || '').trim() ||
        `${name} — ${pool.category} generated inside ZeroLens AI Video Studio.`;
      const uploadDate =
        /^\d{4}-\d{2}-\d{2}/.test(String(item?.uploadedAt || ''))
          ? `${String(item.uploadedAt).slice(0, 10)}T00:00:00+05:30`
          : '2026-04-01T00:00:00+05:30';
      const targetRoute = String(item?.ctaUrl || pool.route || '/').startsWith('/')
        ? String(item?.ctaUrl || pool.route || '/')
        : pool.route;

      videos.push({
        name,
        description,
        contentUrl,
        thumbnailUrl,
        uploadDate,
        category: pool.category,
        route: targetRoute,
      });
    }
  }
  return videos;
}

function buildSsrFallbackHtml(routePath, meta, showcaseVideos = []) {
  const bullets = (meta.highlights || [])
    .map((h) => `<li>${escapeHtmlText(h)}</li>`)
    .join('');

  const videoCardsHtml =
    routePath === '/' && showcaseVideos.length > 0
      ? `<section aria-label="ZeroLens Showcase Videos" style="margin:2rem 0">` +
        `<h2 style="font-size:1.35rem;margin-bottom:.75rem;color:#fff">Featured AI Reels, Micro Dramas &amp; Commercials</h2>` +
        `<ul style="padding-left:1.25rem;color:#d4d4d4">` +
        showcaseVideos
          .slice(0, 12)
          .map(
            (v) =>
              `<li><a href="${escapeHtmlAttr(v.route)}" style="color:#c8f135">${escapeHtmlText(v.name)}</a> (${escapeHtmlText(v.category)}) — ${escapeHtmlText(v.description)}</li>`
          )
          .join('') +
        `</ul></section>`
      : '';

  return (
    `<main data-ssr-shell="true" style="max-width:960px;margin:0 auto;padding:10vh 24px 64px;color:#f5f5f5;font-family:Inter,Arial,sans-serif;line-height:1.65">` +
    `<p style="color:#c8f135;font-size:.8rem;letter-spacing:.18em;text-transform:uppercase">ZeroLens · AI Video Creation Studio</p>` +
    `<h1 style="max-width:820px;font-size:clamp(2.2rem,6vw,4.5rem);line-height:1.05;margin:1rem 0">${escapeHtmlText(meta.h1 || meta.title)}</h1>` +
    `<p style="max-width:680px;color:#c7c7c7;font-size:1.1rem">${escapeHtmlText(meta.description)}</p>` +
    (bullets ? `<ul style="margin:1.5rem 0;padding-left:1.25rem;color:#d4d4d4">${bullets}</ul>` : '') +
    videoCardsHtml +
    `<nav aria-label="ZeroLens Studios" style="display:flex;flex-wrap:wrap;gap:1rem;margin:2rem 0">` +
    `<a href="/cinematic-studio" style="color:#c8f135">AI Cinema &amp; Micro Drama Studio</a>` +
    `<a href="/ugc" style="color:#c8f135">UGC Video Ads</a>` +
    `<a href="/ads-studio" style="color:#c8f135">Product Commercials</a>` +
    `<a href="/edits" style="color:#c8f135">AI Reel Editor</a>` +
    `<a href="/marketing" style="color:#c8f135">Marketing Studio</a>` +
    `<a href="/templates" style="color:#c8f135">Trending Templates</a>` +
    `<a href="/ai-influencer" style="color:#c8f135">AI Influencer</a>` +
    `<a href="/pricing" style="color:#c8f135">Pricing</a>` +
    `<a href="/blog" style="color:#c8f135">Blog</a>` +
    `<a href="/blog/zerolens-vs-higgsfield-ai-pricing-comparison" style="color:#c8f135">ZeroLens vs Higgsfield Pricing</a>` +
    `<a href="/higgsfield-alternative" style="color:#c8f135">Higgsfield Alternative</a>` +
    `<a href="/ai-video-generator-india" style="color:#c8f135">AI Video Generator India</a>` +
    `<a href="/ai-reel-editor" style="color:#c8f135">AI Reel Editor Guide</a>` +
    `<a href="/ecommerce-product-ads" style="color:#c8f135">Ecommerce Product Ads</a>` +
    `</nav>` +
    `</main>`
  );
}

export function injectRouteSeoMeta(html, routePath, landingAssets = null) {
  const meta = SEO_ROUTE_META[routePath];
  if (!meta) return html;

  const showcaseVideos = extractSeoShowcaseVideos(landingAssets);

  const safeTitle = escapeHtmlText(meta.title);
  const safeAttrTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeCanonical = escapeHtmlAttr(meta.canonical);

  let out = html
    .replace(/<title>[^<]*<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${safeCanonical}" />`)
    .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${safeCanonical}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${safeAttrTitle}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`)
    .replace(/<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:url" content="${safeCanonical}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${safeAttrTitle}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${safeDesc}" />`);

  // Only preload the landing-page hero poster on '/' so studio/app tabs never fetch an unused preload
  if (routePath === '/' && !out.includes('/media/landing/gallery-0-poster.webp')) {
    out = out.replace(
      '</head>',
      `<link rel="preload" as="image" href="/media/landing/gallery-0-poster.webp" type="image/webp" fetchpriority="high" /></head>`
    );
  }

  // Inject VideoObject ItemList structured data so Google Video Search indexes all uploaded Lens videos
  const matchingVideos =
    routePath === '/'
      ? showcaseVideos.slice(0, 18)
      : showcaseVideos.filter((v) => v.route === routePath).slice(0, 12);

  if (matchingVideos.length > 0) {
    const videoListLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `ZeroLens ${meta.h1 || 'AI Video'} Showcase`,
      itemListElement: matchingVideos.map((v, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'VideoObject',
          name: v.name,
          description: v.description,
          thumbnailUrl: [v.thumbnailUrl],
          contentUrl: v.contentUrl,
          uploadDate: v.uploadDate,
          genre: v.category,
          publisher: {
            '@type': 'Organization',
            name: 'ZeroLens',
            logo: {
              '@type': 'ImageObject',
              url: `${BASE_URL}/zerolens-icon-512.png`,
            },
          },
        },
      })),
    });
    out = out.replace('</head>', `<script type="application/ld+json">${videoListLd}</script></head>`);
  }

  // Inject route-specific BreadcrumbList JSON-LD for sub-routes
  if (routePath !== '/') {
    const breadcrumbLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
        { '@type': 'ListItem', position: 2, name: meta.h1 || meta.title, item: meta.canonical },
      ],
    });
    out = out.replace('</head>', `<script type="application/ld+json">${breadcrumbLd}</script></head>`);
  }

  // Pre-render semantic HTML inside <div id="root"> so crawlers read full HTML immediately before JS hydrates
  const ssrHtml = buildSsrFallbackHtml(routePath, meta, showcaseVideos);
  out = out.replace('<div id="root"></div>', `<div id="root">${ssrHtml}</div>`);
  return out;
}

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateDynamicSitemapXml(landingAssets = null) {
  const lastmod = new Date().toISOString().slice(0, 10);
  const showcaseVideos = extractSeoShowcaseVideos(landingAssets);

  const videosByLoc = new Map();
  for (const v of showcaseVideos) {
    const homeLoc = `${BASE_URL}/`;
    if (!videosByLoc.has(homeLoc)) videosByLoc.set(homeLoc, []);
    if (videosByLoc.get(homeLoc).length < 25) {
      videosByLoc.get(homeLoc).push(v);
    }
    if (v.route && v.route !== '/' && SEO_ROUTE_META[v.route]) {
      const subLoc = SEO_ROUTE_META[v.route].canonical;
      if (!videosByLoc.has(subLoc)) videosByLoc.set(subLoc, []);
      if (videosByLoc.get(subLoc).length < 15) {
        videosByLoc.get(subLoc).push(v);
      }
    }
  }

  const routeEntries = Object.values(SEO_ROUTE_META).map((m) => ({
    loc: m.canonical,
    priority: m.priority || '0.8',
    changefreq: m.changefreq || 'weekly',
  }));
  const allEntries = [...new Map([...routeEntries, ...EXTRA_SITEMAP_URLS].map((entry) => [entry.loc, entry])).values()];
  const body = allEntries
    .map((u) => {
      const pageVideos = videosByLoc.get(u.loc) || [];
      const videoXml = pageVideos
        .map(
          (v) =>
            `    <video:video>\n` +
            `      <video:thumbnail_loc>${escapeXml(v.thumbnailUrl)}</video:thumbnail_loc>\n` +
            `      <video:title>${escapeXml(v.name)}</video:title>\n` +
            `      <video:description>${escapeXml(v.description)}</video:description>\n` +
            `      <video:content_loc>${escapeXml(v.contentUrl)}</video:content_loc>\n` +
            `      <video:publication_date>${escapeXml(v.uploadDate)}</video:publication_date>\n` +
            `      <video:family_friendly>yes</video:family_friendly>\n` +
            `    </video:video>`
        )
        .join('\n');
      return (
        `  <url>\n` +
        `    <loc>${u.loc}</loc>\n` +
        `    <lastmod>${lastmod}</lastmod>\n` +
        `    <changefreq>${u.changefreq}</changefreq>\n` +
        `    <priority>${u.priority}</priority>\n` +
        (videoXml ? `${videoXml}\n` : '') +
        `  </url>`
      );
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n${body}\n</urlset>\n`;
}
