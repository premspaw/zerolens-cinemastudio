import fs from 'node:fs';
import path from 'node:path';
import { ANIMATION_TEMPLATES, ANIMATION_SECONDS, CURATED_TEMPLATE_ORDER, animationDraftPath } from '../../../src/config/animationTemplates.js';
import { FORMAT_DIRECTIONS, PIPELINE_A_TEMPLATES } from '../../routes/edits/spark/templateDefinitions.js';
import {
  getRegisteredTemplateManifests,
  getTemplateManifest
} from '../../routes/edits/templates/templateManifests.js';

const SKILL_ROOTS = [
  path.resolve(process.cwd(), 'server', 'skills'),
  path.resolve(process.cwd(), '.agents', 'skills'),
  path.resolve(process.cwd(), '.agent', 'skills')
];

// Exclude internal dev/infrastructure skills so Claude only sees creative/video/animation/editing/audio skills
const EXCLUDED_SKILLS = new Set([
  'supabase',
  'supabase-postgres-best-practices',
  'kie-chat-agents',
  'kie-models',
  'mediapipe-web-vision',
  'ui-skills',
  'ui-ux-pro-max',
  'shorts-system'
]);

const MAX_SKILL_CHARS = 28_000;

let skillCatalogCache = null;

function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { name: '', description: '' };
  const raw = match[1];
  const nameMatch = raw.match(/^name:\s*["']?(.+?)["']?\s*$/m);
  const descMatch = raw.match(/^description:\s*["']?(.+?)["']?\s*$/m);
  return {
    name: nameMatch ? nameMatch[1].trim() : '',
    description: descMatch ? descMatch[1].trim() : ''
  };
}

function classifySkill(id, description = '') {
  const lowerId = String(id || '').toLowerCase();
  if (/rive/.test(lowerId)) return 'animation';
  if (/ffmpeg/.test(lowerId)) return 'editing';
  const text = `${lowerId} ${description}`.toLowerCase();
  if (/(sfx|sound|earshot|audio|music)/.test(text)) return 'audio';
  if (/(edit|caption|hormozi|recut|talking-head|argon-video)/.test(text)) return 'editing';
  if (/(hyperframes|remotion|slideshow)/.test(text)) return 'hyperframes';
  if (/(ad|promo|ugc|carousel|product|brand-story|hero-product|gourmet)/.test(text)) return 'ads_ugc';
  if (/(cine|film|story|suspense|veo|seedance|real-estate|floorplan|property)/.test(text)) return 'cinema';
  return 'animation';
}

export function discoverCreativeSkills({ forceRefresh = false } = {}) {
  if (skillCatalogCache && !forceRefresh) return skillCatalogCache;

  const byId = new Map();
  for (const rootDir of SKILL_ROOTS) {
    if (!fs.existsSync(rootDir)) continue;
    let entries = [];
    try {
      entries = fs.readdirSync(rootDir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const id = entry.name;
      if (EXCLUDED_SKILLS.has(id) || byId.has(id)) continue;
      const skillPath = path.join(rootDir, id, 'SKILL.md');
      if (!fs.existsSync(skillPath)) continue;
      try {
        const raw = fs.readFileSync(skillPath, 'utf8');
        const meta = parseFrontmatter(raw);
        const description = meta.description || `ZeroLens creative skill: ${id}`;
        byId.set(id, {
          id,
          name: meta.name || id,
          category: classifySkill(id, description),
          description: description.slice(0, 260),
          filePath: skillPath
        });
      } catch {
        // skip unreadable skill
      }
    }
  }

  skillCatalogCache = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
  return skillCatalogCache;
}

export function getSkillToolDefinitions() {
  return [
    {
      name: 'list_creative_skills',
      description:
        'Lists ZeroLens\'s built-in studio creative skills & filmmaking/animation/editing/cinema/ad/UGC/audio playbooks (including make-the-film, film-storyteller, cine-director, rive-animation, ffmpeg-video-editor, real-estate-floorplan-director, clay-reel-director, anime-blitz-director, apple-keynote-motion, kurzgesagt-science-motion, vox-editorial-motion, hyperframes-editing, product-ad-commercial-director, ugc-product-director, sfx-director). Call this before planning a film, explainer, Rive animation, FFmpeg video edit, real estate floor-plan tour, commercial, or UGC reel so you can load the best skill with load_creative_skill.',
      inputSchema: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['all', 'animation', 'hyperframes', 'editing', 'cinema', 'ads_ugc', 'audio'],
            description: 'Filter by skill category. Default: "all"',
            default: 'all'
          },
          query: {
            type: 'string',
            description: 'Optional keyword filter (e.g. "rive", "ffmpeg", "clay", "anime", "vox", "ugc", "caption", "hyperframes").'
          }
        }
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: false
      },
      provided_tool_annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: false
      }
    },
    {
      name: 'load_creative_skill',
      description:
        'Loads the full studio playbook (SKILL.md) for a specific ZeroLens creative skill ID returned by list_creative_skills. Use this to get exact visual craft rules, motion timing, camera direction, color palettes, and HyperFrames/video-editing recipes before generating assets.',
      inputSchema: {
        type: 'object',
        properties: {
          skill_id: {
            type: 'string',
            description: 'Exact skill ID from list_creative_skills (e.g. "make-the-film", "film-storyteller", "cine-director", "rive-animation", "ffmpeg-video-editor", "clay-reel-director", "hyperframes-editing", "product-ad-commercial-director").'
          }
        },
        required: ['skill_id']
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: false
      },
      provided_tool_annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: false
      }
    },
    {
      name: 'prepare_animation',
      title: 'Prepare Animation in ZeroLens',
      description: 'Create a free link that opens a brief in ZeroLens Generate Motion with the chosen template and aspect ratio. Use for a draft or when the user wants to finish in the editor. Return the exact link. It contains the brief, so omit private data and media links. No generation, saving or charge.',
      inputSchema: {
        type: 'object',
        properties: {
          template_id: { type: 'string', enum: CURATED_TEMPLATE_ORDER },
          brief: { type: 'string', minLength: 1, maxLength: 1500, description: 'Plain animation brief including the subject, timing, scene order and on-screen wording.' },
          aspect_ratio: { type: 'string', enum: ['9:16', '16:9'], default: '9:16' },
          duration_sec: { type: 'integer', enum: ANIMATION_SECONDS, default: 15, description: 'Set the duration control to the requested length. Ask before changing an unsupported length.' },
        },
        required: ['template_id', 'brief'],
        additionalProperties: false
      },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    },
    {
      name: 'list_templates',
      title: 'Browse Animation Styles',
      description:
        'Lists all ZeroLens Edit Page animation templates (including Toon 3D, Apple Keynote, Vox Halftone, Kurzgesagt Cosmos, Desktop Stickman, Storybook Paper-Cut, Chalkboard, Logo 3D, Gourmet Dish, Mascot 3D, Device Mockup 3D, Newsroom, Kinetic Type, Data Chart, Map Story, and all 12 explainer-video styles). Pass template_id to retrieve that template\'s exact visual direction, color theme, and linked skill before rendering with render_motion_video.',
      inputSchema: {
        type: 'object',
        properties: {
          template_id: {
            type: 'string',
            description: 'Optional exact template ID (e.g. "desktopStickman", "kurzgesagtCosmos", "tededPaperCut", "voxHalftone", "appleKeynote", "toon3d") to return its full direction & theme.'
          },
          category: {
            type: 'string',
            description: 'Use "featured" for the Generate Motion picker and draft links. Otherwise filter by category, e.g. "Character & Story".'
          },
          query: {
            type: 'string',
            description: 'Optional keyword search across template labels and taglines.'
          }
        }
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: false
      },
      provided_tool_annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: false
      }
    }
  ];
}

export async function executeListCreativeSkills(args = {}) {
  const { category = 'all', query = '' } = args || {};
  const q = String(query || '').trim().toLowerCase();
  const cat = String(category || 'all').toLowerCase();

  let skills = discoverCreativeSkills();
  if (cat && cat !== 'all') {
    skills = skills.filter((s) => s.category === cat);
  }
  if (q) {
    skills = skills.filter(
      (s) =>
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
    );
  }

  return {
    total: skills.length,
    category: cat,
    skills: skills.map(({ id, name, category: c, description }) => ({
      id,
      name,
      category: c,
      description,
      resource_uri: `zerolens://skills/${id}`
    })),
    tip: 'Call load_creative_skill with any skill id above to read its complete studio playbook before generating.'
  };
}

export async function executeLoadCreativeSkill(args = {}) {
  const skillId = String(args?.skill_id || '').trim();
  if (!skillId || !/^[a-z0-9_-]{1,80}$/i.test(skillId)) {
    throw new Error('Invalid skill_id. Call list_creative_skills first to see valid IDs.');
  }

  const skills = discoverCreativeSkills();
  const found = skills.find((s) => s.id === skillId);
  if (!found) {
    throw new Error(`Skill "${skillId}" not found. Call list_creative_skills to see available skills.`);
  }

  let fullText = fs.readFileSync(found.filePath, 'utf8');
  const upstreamPath = path.join(path.dirname(found.filePath), 'upstream', 'SKILL.md');
  if (fs.existsSync(upstreamPath)) {
    try {
      const upstreamText = fs.readFileSync(upstreamPath, 'utf8').trim();
      if (upstreamText) {
        fullText = `${fullText.trim()}\n\n---\n\n${upstreamText}`;
      }
    } catch {
      // ignore unreadable upstream supplement
    }
  }
  const truncated = fullText.length > MAX_SKILL_CHARS;
  const content = truncated
    ? `${fullText.slice(0, MAX_SKILL_CHARS)}\n\n[...truncated at ${MAX_SKILL_CHARS} characters]`
    : fullText;

  return {
    skill_id: found.id,
    name: found.name,
    category: found.category,
    truncated,
    content
  };
}

export function prepareAnimation({ template_id, brief, aspect_ratio = '9:16', duration_sec = 15 } = {}) {
  const path = animationDraftPath(template_id, brief, aspect_ratio, duration_sec);
  const url = new URL(path, process.env.PUBLIC_APP_URL || 'https://zerolens.in');
  return {
    template: ANIMATION_TEMPLATES.find(item => item.id === template_id).label,
    aspect_ratio, duration_sec, draft_url: url.href, credits_used: 0,
  };
}

export async function executeListTemplates(args = {}) {
  // Legacy editor formats predate the manifest registry. Keep those selectable, too.
  const featured = ANIMATION_TEMPLATES.map(item => {
    const registered = getTemplateManifest(item.id);
    return registered || {
      ...item, samplePrompt: item.example, tagline: item.example,
      theme: PIPELINE_A_TEMPLATES[item.id] || null,
      direction: FORMAT_DIRECTIONS[item.id] || 'Build an illustrated story with one scene per beat. Use the Image Story editor template for native image generation.',
    };
  });
  const templateId = String(args?.template_id || '').trim();
  if (templateId) {
    const found = getTemplateManifest(templateId) || featured.find(item => item.id === templateId);
    if (!found) {
      throw new Error(`Template "${templateId}" not found. Call list_templates with no template_id to browse all templates.`);
    }
    return {
      template: {
        id: found.id,
        label: found.label,
        category: found.category,
        tagline: found.tagline,
        skill: found.skill || null,
        theme: found.theme || null,
        accent: found.accent,
        demo_duration_sec: found.demoDurationSec,
        sample_prompt: found.samplePrompt,
        direction: found.direction || ''
      },
      tip: 'Use this template\'s direction & theme to write a matching HyperFrames HTML composition and call render_motion_video.'
    };
  }

  const catFilter = String(args?.category || '').trim().toLowerCase();
  const q = String(args?.query || '').trim().toLowerCase();
  let list = [...featured, ...getRegisteredTemplateManifests().filter(item => !CURATED_TEMPLATE_ORDER.includes(item.id))];

  if (catFilter === 'featured') {
    list = featured;
  } else if (catFilter && catFilter !== 'all') {
    list = list.filter((t) => String(t.category || '').toLowerCase().includes(catFilter));
  }
  if (q) {
    list = list.filter(
      (t) =>
        String(t.id || '').toLowerCase().includes(q) ||
        String(t.label || '').toLowerCase().includes(q) ||
        String(t.tagline || '').toLowerCase().includes(q)
    );
  }

  return {
    total: list.length,
    categories: [...new Set(list.map((t) => t.category).filter(Boolean))],
    templates: list.map((t) => ({
      id: t.id,
      label: t.label,
      category: t.category,
      tagline: t.tagline,
      skill: t.skill || null,
      accent: t.accent,
      sample_prompt: t.samplePrompt
    })),
    tip: 'Call list_templates with template_id="<id>" to get the exact art direction and color palette for any template.'
  };
}
