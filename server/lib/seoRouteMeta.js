const BASE_URL = 'https://zerolens.in';

export const NOINDEX_ROUTES = new Set(['/auth', '/settings', '/assets', '/mobile-record']);

export const SEO_ROUTE_META = {
  '/': {
    title: 'ZeroLens | Cinematic AI Video Studio, UGC Ads & AI Reel Editor',
    description:
      'Create cinematic AI videos with camera controls, consistent AI characters, UGC product ads, and kinetic typography reels in one studio. Pay-as-you-go credits, no lock-in.',
    canonical: `${BASE_URL}/`,
  },
  '/cinematic-studio': {
    title: 'AI Cinema Studio & Camera Controls | ZeroLens',
    description:
      'Direct cinematic AI videos with camera pans, dollies, lens control, lighting, and multi-shot film sequencing in ZeroLens Cinema Studio.',
    canonical: `${BASE_URL}/cinematic-studio`,
  },
  '/ugc': {
    title: 'AI UGC Video Ad Generator & Creator Ads | ZeroLens',
    description:
      'Turn a product link or photo into high-converting UGC video ads with AI creators, lip-synced voiceovers, hooks, and B-roll in minutes.',
    canonical: `${BASE_URL}/ugc`,
  },
  '/ads-studio': {
    title: 'AI Product Commercial & 360° Ad Studio | ZeroLens',
    description:
      'Create studio-grade product commercials with 360° turntable spins, macro probe-lens shots, high-speed motion, and ad voiceovers.',
    canonical: `${BASE_URL}/ads-studio`,
  },
  '/ai-influencer': {
    title: 'Consistent AI Character & Influencer Studio | ZeroLens',
    description:
      'Build consistent virtual AI influencers with locked face identity, custom outfits, voices, and multi-scene short-form videos.',
    canonical: `${BASE_URL}/ai-influencer`,
  },
  '/edits': {
    title: 'AI Reel Editor & Kinetic Typography | ZeroLens',
    description:
      'Auto-edit talking-head videos into viral 9:16 reels with jump cuts, Hormozi-style kinetic captions, animated B-roll, and AI sound effects.',
    canonical: `${BASE_URL}/edits`,
  },
  '/image': {
    title: '4K AI Image & Editorial Product Studio | ZeroLens',
    description:
      'Generate photorealistic 4K product photography, fashion editorials, and consistent brand visuals with ZeroLens AI Image Studio.',
    canonical: `${BASE_URL}/image`,
  },
  '/avatar-studio': {
    title: 'AI Talking Avatar & Lip-Sync Studio | ZeroLens',
    description:
      'Create lifelike talking AI avatars with studio lip-sync, natural expressions, and custom brand backgrounds for ads, courses, and reels.',
    canonical: `${BASE_URL}/avatar-studio`,
  },
  '/remix': {
    title: 'AI Video Swap, Outfit & Object Remix | ZeroLens',
    description:
      'Swap products, outfits, subjects, or backgrounds inside existing images and videos while preserving lighting and motion.',
    canonical: `${BASE_URL}/remix`,
  },
  '/ai': {
    title: 'Multi-Model AI Video & Story Director | ZeroLens',
    description:
      'Generate text-to-video and image-to-video storyboards across top AI video models in one unified creative workspace.',
    canonical: `${BASE_URL}/ai`,
  },
  '/marketing': {
    title: 'AI Marketing, Carousels & Ad Creative Studio | ZeroLens',
    description:
      'Produce scroll-stopping social carousels, campaign visuals, and multi-format ad creatives from a single brand brief.',
    canonical: `${BASE_URL}/marketing`,
  },
  '/templates': {
    title: 'Viral 9:16 AI Video & Reel Templates | ZeroLens',
    description:
      'Render ready-made 9:16 video templates including paper-card explainers, claymation stories, anime blitz reels, and stick-figure animations.',
    canonical: `${BASE_URL}/templates`,
  },
  '/brand-voice': {
    title: 'AI Brand Voice, Voiceover & SFX Studio | ZeroLens',
    description:
      'Create studio-grade voiceovers, cloned brand voices, and beat-synced sound effects in English and regional languages.',
    canonical: `${BASE_URL}/brand-voice`,
  },
  '/script-writer': {
    title: 'AI Viral Hook, Reel & UGC Script Writer | ZeroLens',
    description:
      'Generate high-retention 0–2s hooks, short-form reel scripts, and UGC ad copy structured for Instagram Reels, TikTok, and Shorts.',
    canonical: `${BASE_URL}/script-writer`,
  },
  '/mcp-connection': {
    title: 'ZeroLens MCP for ChatGPT & AI Agents | ZeroLens',
    description:
      'Connect ZeroLens to ChatGPT and MCP-compatible AI agents to automate cinematic video, UGC ad, and 4K image generation.',
    canonical: `${BASE_URL}/mcp-connection`,
  },
  '/pricing': {
    title: 'Pay-As-You-Go AI Video Credits & Pricing | ZeroLens',
    description:
      'Flexible pay-as-you-go credits for AI cinema, UGC ads, reel editing, and 4K images on ZeroLens—no forced monthly lock-in.',
    canonical: `${BASE_URL}/pricing`,
  },
};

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

export function injectRouteSeoMeta(html, routePath) {
  const meta = SEO_ROUTE_META[routePath];
  if (!meta) return html;

  const safeTitle = escapeHtmlText(meta.title);
  const safeAttrTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeCanonical = escapeHtmlAttr(meta.canonical);

  return html
    .replace(/<title>[^<]*<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${safeCanonical}" />`)
    .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${safeCanonical}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${safeAttrTitle}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`)
    .replace(/<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:url" content="${safeCanonical}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${safeAttrTitle}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${safeDesc}" />`);
}
