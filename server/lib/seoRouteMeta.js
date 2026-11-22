const BASE_URL = 'https://zerolens.in';

export const NOINDEX_ROUTES = new Set(['/auth', '/settings', '/assets', '/mobile-record']);

export const SEO_ROUTE_META = {
  '/': {
    title: 'ZeroLens | AI Reel Editor, Kinetic Typography, UGC Ads & Cinema Studio',
    description:
      'Create kinetic typography reels, AI talking-head edits, UGC video ads, AI cinema scenes, avatars, 4K images, remix swaps, and brand voiceovers with ZeroLens.',
    canonical: `${BASE_URL}/`,
  },
  '/edits': {
    title: 'AI Reel Editor & Kinetic Typography | ZeroLens',
    description:
      'Turn raw talking-head clips and scripts into viral 9:16 reels with auto jump cuts, Hormozi-style kinetic captions, and AI sound effects.',
    canonical: `${BASE_URL}/edits`,
  },
  '/ai': {
    title: 'AI Video & Story Director | ZeroLens',
    description:
      'Direct multi-scene AI videos, storyboards, and motion reels from a single prompt using ZeroLens AI Studio.',
    canonical: `${BASE_URL}/ai`,
  },
  '/image': {
    title: '4K AI Image Studio & Product Photography | ZeroLens',
    description:
      'Generate studio-grade 4K product photos, brand visuals, and editorial portraits with ZeroLens AI Image Studio.',
    canonical: `${BASE_URL}/image`,
  },
  '/ugc': {
    title: 'AI UGC Video Ad Generator | ZeroLens',
    description:
      'Create high-converting UGC creator video ads with AI actors, scripts, voiceovers, and B-roll in minutes.',
    canonical: `${BASE_URL}/ugc`,
  },
  '/avatar-studio': {
    title: 'AI Avatar Studio & Talking Avatars | ZeroLens',
    description:
      'Build lifelike talking AI avatars with lip-synced voiceovers and custom backgrounds for ads, courses, and reels.',
    canonical: `${BASE_URL}/avatar-studio`,
  },
  '/cinematic-studio': {
    title: 'AI Cinema Studio & Film Director | ZeroLens',
    description:
      'Direct cinematic scenes, camera moves, lighting, and multi-shot film sequences with ZeroLens AI Cinema Studio.',
    canonical: `${BASE_URL}/cinematic-studio`,
  },
  '/marketing': {
    title: 'AI Marketing & Carousel Studio | ZeroLens',
    description:
      'Design high-retention social media carousels, ad creatives, and campaign visuals powered by ZeroLens AI.',
    canonical: `${BASE_URL}/marketing`,
  },
  '/ads-studio': {
    title: 'AI Product Ads & Commercial Studio | ZeroLens',
    description:
      'Turn any product photo into a high-speed commercial video ad with 360 turntable shots, macro angles, and voiceover.',
    canonical: `${BASE_URL}/ads-studio`,
  },
  '/templates': {
    title: 'AI Video & Reel Templates | ZeroLens',
    description:
      'Browse ready-to-render 9:16 reel templates, paper-card explainers, claymation stories, and anime blitz formats.',
    canonical: `${BASE_URL}/templates`,
  },
  '/remix': {
    title: 'AI Video & Object Remix Swap | ZeroLens',
    description:
      'Swap products, outfits, subjects, or backgrounds inside existing images and videos with ZeroLens Remix.',
    canonical: `${BASE_URL}/remix`,
  },
  '/ai-influencer': {
    title: 'AI Influencer Creator Studio | ZeroLens',
    description:
      'Create consistent virtual AI influencers with custom faces, outfits, voices, and daily short-form reels.',
    canonical: `${BASE_URL}/ai-influencer`,
  },
  '/mcp-connection': {
    title: 'ZeroLens MCP Integration for ChatGPT & AI Agents | ZeroLens',
    description:
      'Connect ZeroLens AI Studio to ChatGPT and MCP-compatible AI agents for automated image and video generation.',
    canonical: `${BASE_URL}/mcp-connection`,
  },
  '/brand-voice': {
    title: 'AI Brand Voice & Voice Cloning Studio | ZeroLens',
    description:
      'Generate studio-quality narration, voiceovers, and consistent brand voices in multiple languages.',
    canonical: `${BASE_URL}/brand-voice`,
  },
  '/script-writer': {
    title: 'AI Reel & Ad Script Writer | ZeroLens',
    description:
      'Write high-retention hooks, short-form reel scripts, and UGC ad copy tailored to your brand.',
    canonical: `${BASE_URL}/script-writer`,
  },
  '/pricing': {
    title: 'Pricing & Pay-As-You-Go Credits | ZeroLens',
    description:
      'Simple pay-as-you-go credit packs for AI video generation, reel editing, 4K images, and UGC ads on ZeroLens.',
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
