const ZEROLENS_WORKFLOWS = [
  {
    id: 'home',
    type: 'studio-route',
    path: '/',
    title: 'ZeroLens Home',
    description: 'Overview of the ZeroLens AI Video Studio for ads, UGC, and cinematic content.'
  },
  {
    id: 'ugc',
    type: 'studio-route',
    path: '/ugc',
    title: 'UGC Video Studio',
    description: 'Create AI-generated UGC product ads and creator-style social videos.'
  },
  {
    id: 'edits',
    type: 'studio-route',
    path: '/edits',
    title: 'ZeroEdits & Reels',
    description: 'Edit talking-head videos, motion-as-code reels, captions, and sound effects.'
  },
  {
    id: 'avatar',
    type: 'studio-route',
    path: '/avatar-character',
    title: 'Avatar Character',
    description: 'Create 2K character sheets, location plates, and isolated studio props.'
  },
  {
    id: 'cinematic-studio',
    type: 'studio-route',
    path: '/cinematic-studio',
    title: 'Cinematic Studio',
    description: 'Build multi-shot cinematic previsualization, camera blocking, and film scenes.'
  },
  {
    id: 'marketing',
    type: 'studio-route',
    path: '/marketing',
    title: 'Marketing Studio',
    description: 'Develop commercial ad concepts, carousels, and brand campaigns.'
  },
  {
    id: 'ads-studio',
    type: 'studio-route',
    path: '/ads-studio',
    title: 'Product Ads Studio',
    description: 'Create keyframe-to-keyframe product commercials from a product photo or brief.'
  },
  {
    id: 'templates',
    type: 'studio-route',
    path: '/templates',
    title: 'Video Templates',
    description: 'Browse reusable video and image generation templates.'
  },
  {
    id: 'pricing',
    type: 'studio-route',
    path: '/pricing',
    title: 'Pricing & Shorts Credits',
    description: 'View ZeroLens plans and Shorts credit packages.'
  },
  {
    id: 'food',
    type: 'public-page',
    path: '/food',
    title: 'AI Food Video Generator',
    description: 'Restaurant ads, dish showcases, and menu reels for food brands.'
  },
  {
    id: 'fashion',
    type: 'public-page',
    path: '/fashion',
    title: 'AI Fashion Video Generator',
    description: 'Lookbook reels, apparel product drops, and lifestyle fashion videos.'
  },
  {
    id: 'real-estate',
    type: 'public-page',
    path: '/real-estate',
    title: 'AI Real Estate Videos',
    description: 'Property walkthrough concepts and listing campaign videos.'
  },
  {
    id: 'cinema',
    type: 'public-page',
    path: '/cinema',
    title: 'AI Cinema Studio',
    description: 'Previsualization, film promos, and music video concepts.'
  }
];

const WORKFLOW_BY_ID = new Map(ZEROLENS_WORKFLOWS.map((item) => [item.id, item]));

export function createWebMcpTools({ onNavigateTab, win } = {}) {
  const browserWindow = win || (typeof window !== 'undefined' ? window : undefined);

  return [
    {
      name: 'search_zerolens_workflows',
      description: 'Search ZeroLens AI video workflows, studio tools, and public industry pages by keyword.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Search keyword such as food, fashion, ugc, reels, cinema, ads, or pricing.'
          }
        },
        required: ['query'],
        additionalProperties: false
      },
      async execute({ query }) {
        const needle = String(query || '').trim().toLowerCase();
        const origin = browserWindow?.location?.origin || 'https://zerolens.in';
        const matches = ZEROLENS_WORKFLOWS.filter(
          (item) =>
            !needle ||
            item.id.includes(needle) ||
            item.title.toLowerCase().includes(needle) ||
            item.description.toLowerCase().includes(needle)
        ).map((item) => ({
          ...item,
          url: `${origin}${item.path}`
        }));

        return JSON.stringify({ query: needle, count: matches.length, results: matches });
      }
    },
    {
      name: 'navigate_zerolens',
      description: 'Navigate to a ZeroLens studio workspace or public industry page.',
      inputSchema: {
        type: 'object',
        properties: {
          destination: {
            type: 'string',
            enum: ZEROLENS_WORKFLOWS.map((item) => item.id),
            description: 'Target workspace or page identifier.'
          }
        },
        required: ['destination'],
        additionalProperties: false
      },
      async execute({ destination }) {
        const target = WORKFLOW_BY_ID.get(String(destination || '').toLowerCase());
        if (!target) {
          return JSON.stringify({ error: `Unknown destination: ${destination}` });
        }

        if (target.type === 'studio-route' && typeof onNavigateTab === 'function') {
          onNavigateTab(target.id);
        } else if (browserWindow?.location?.assign) {
          browserWindow.location.assign(target.path);
        }

        return JSON.stringify({
          navigated: true,
          id: target.id,
          path: target.path,
          title: target.title
        });
      }
    },
    {
      name: 'get_zerolens_info',
      description: 'Retrieve ZeroLens studio overview, current path, workflows, and agent discovery endpoints.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false
      },
      async execute() {
        const origin = browserWindow?.location?.origin || 'https://zerolens.in';
        const currentPath = browserWindow?.location?.pathname || '/';
        return JSON.stringify({
          name: 'ZeroLens AI Studio',
          origin,
          currentPath,
          workflows: ZEROLENS_WORKFLOWS.map((item) => ({
            id: item.id,
            title: item.title,
            url: `${origin}${item.path}`
          })),
          discovery: {
            mcpServerCard: `${origin}/.well-known/mcp/server-card.json`,
            a2aAgentCard: `${origin}/.well-known/agent-card.json`,
            apiCatalog: `${origin}/.well-known/api-catalog`,
            authGuide: `${origin}/auth.md`,
            llmsTxt: `${origin}/llms.txt`
          }
        });
      }
    }
  ];
}

/**
 * Register ZeroLens WebMCP tools on document.modelContext (or navigator.modelContext fallback)
 * using an AbortController signal for clean lifecycle teardown.
 */
export function registerWebMcpTools({
  doc = typeof document !== 'undefined' ? document : undefined,
  nav = typeof navigator !== 'undefined' ? navigator : undefined,
  win = typeof window !== 'undefined' ? window : undefined,
  onNavigateTab
} = {}) {
  const modelContext =
    (doc && typeof doc.modelContext?.registerTool === 'function' && doc.modelContext) ||
    (nav && typeof nav.modelContext?.registerTool === 'function' && nav.modelContext) ||
    null;

  if (!modelContext) {
    return () => {};
  }

  const controller = new AbortController();
  const tools = createWebMcpTools({ onNavigateTab, win });

  for (const tool of tools) {
    try {
      Promise.resolve(modelContext.registerTool(tool, { signal: controller.signal })).catch((err) => {
        if (err?.name !== 'AbortError') {
          console.warn(`[WebMCP] Failed to register ${tool.name}:`, err?.message || err);
        }
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.warn(`[WebMCP] Failed to register ${tool.name}:`, err?.message || err);
      }
    }
  }

  return () => {
    controller.abort();
  };
}

