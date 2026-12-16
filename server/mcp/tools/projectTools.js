function safeParseJson(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return null;
  }
}

function buildProjectBoxPayload(project) {
  const rawAssets = Array.isArray(project?.assets) ? project.assets : [];
  const lookAssets = rawAssets.filter((a) => a?.kind === 'Images' && a?.url);
  const shotAssets = rawAssets.filter((a) => a?.kind === 'Videos' && !a?.finalCut && a?.url);
  const finalVideos = rawAssets.filter((a) => a?.kind === 'Videos' && a?.finalCut && a?.url);
  const audioAssets = rawAssets.filter((a) => a?.kind === 'Audio' && a?.url);

  const mentionHandles = {};
  const indexedLook = lookAssets.map((asset, idx) => {
    const tag = `@image${idx + 1}`;
    mentionHandles[tag] = asset.url;
    if (asset.assetRole === 'character-bible' || asset.assetRole === 'character-sheet') {
      const charKey = `@${String(asset.characterId || `character-${idx + 1}`).replace(/^@/, '')}`;
      if (!mentionHandles[charKey]) mentionHandles[charKey] = asset.url;
    }
    if (asset.assetRole === 'location-reference' && asset.locationId) {
      const locKey = `@${String(asset.locationId).replace(/^@/, '')}`;
      if (!mentionHandles[locKey]) mentionHandles[locKey] = asset.url;
    }
    if (asset.assetRole === 'product-reference') {
      if (!mentionHandles['@product']) mentionHandles['@product'] = asset.url;
    }
    if (asset.beatId != null) {
      const beatKey = `@beat-${asset.beatId}`;
      if (!mentionHandles[beatKey]) mentionHandles[beatKey] = asset.url;
    }
    return {
      tag,
      id: asset.id,
      title: asset.title || `Image ${idx + 1}`,
      role: asset.assetRole || asset.referenceType || 'reference',
      badge: asset.badge || '',
      beat_id: asset.beatId ?? null,
      character_id: asset.characterId ?? null,
      location_id: asset.locationId ?? null,
      url: asset.url,
    };
  });

  return {
    type: 'ai_studio_project',
    project_id: project.storyId || project.activeStoryId,
    name: project.topic || project.plan?.title || 'AI Studio Project',
    template_id: project.templateId ?? null,
    template_name: project.templateName || 'No Template',
    video_engine: project.videoEngine || 'happywan-standard',
    resolution: project.resolution || '720p',
    aspect_ratio: project.aspectRatio || '9:16',
    duration_sec: Number(project.totalDuration) || 0,
    status: project.status || 'draft',
    updated_at: project.updatedAt || new Date(Number(project.clientUpdatedAt) || Date.now()).toISOString(),
    project_box: {
      plan: {
        script: project.script || project.plan?.voiceover || '',
        story_arc: project.storyArc || project.plan?.storyArc || '',
        beats: (Array.isArray(project.beats) ? project.beats : []).map((b) => ({
          id: b.id,
          label: b.label,
          duration: b.duration,
          visual: b.visual || b.text || '',
          camera: b.cameraMove || '',
          spoken_lines: Array.isArray(b.spokenLines) ? b.spokenLines : [],
        })),
      },
      look: {
        characters: Array.isArray(project.characters) ? project.characters : [],
        locations: Array.isArray(project.plan?.locations) ? project.plan.locations : [],
        assets: indexedLook,
      },
      shots: shotAssets.map((a) => ({
        id: a.id,
        title: a.title,
        url: a.url,
        duration: a.duration || null,
        video_engine: a.videoEngine || project.videoEngine || '',
        resolution: a.resolution || project.resolution || '',
        beat_ids: a.beatIds || (a.beatId != null ? [a.beatId] : []),
      })),
      video: finalVideos.map((a) => ({
        id: a.id,
        title: a.title,
        url: a.url,
        duration: a.duration || Number(project.totalDuration) || null,
        badge: a.badge || 'FINAL CUT',
      })),
      audio: audioAssets.map((a) => ({
        id: a.id,
        title: a.title,
        url: a.url,
        role: a.assetRole || 'voice-reference',
      })),
    },
    mention_handles: mentionHandles,
    total_assets: rawAssets.length,
    assets: rawAssets.slice(0, 50).map((a) => ({
      id: a.id,
      name: a.title || a.name || 'Asset',
      type: String(a.kind || 'image').toLowerCase(),
      role: a.assetRole || '',
      url: a.url,
      prompt: a.prompt || '',
      created_at: a.createdAt || null,
    })),
  };
}

async function loadPipelineCProjectFromR2(projectId, user, deps) {
  const storage = deps?.storageService;
  if (!storage?.isR2Configured?.() || typeof storage.readFromR2 !== 'function') return null;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(String(projectId || ''))) return null;
  const key = `users/${user.id}/pipeline-c/projects/${projectId}.json`;
  try {
    const project = safeParseJson(await storage.readFromR2(key));
    if (project && project.ownerUserId === user.id && project.pipeline === 'pipeline-c') {
      return project;
    }
  } catch {
    // Check active.json fallback below
  }
  try {
    const active = safeParseJson(await storage.readFromR2(`users/${user.id}/pipeline-c/active.json`));
    if (active && active.ownerUserId === user.id && active.pipeline === 'pipeline-c' && (active.storyId || active.activeStoryId) === projectId) {
      return active;
    }
  } catch {
    // Not found
  }
  return null;
}

/**
 * Resolves @-mentions (e.g. "@image1", "@character-1", "@location-1", "@beat-1", "@product")
 * against an AI Studio Project Box so MCP tools can pass them directly to generate_video / generate_image.
 */
export async function resolveProjectMentionReferences(projectId, mentions = [], user, deps) {
  if (!projectId || !user?.id || !Array.isArray(mentions) || !mentions.length) return [];
  const project = await loadPipelineCProjectFromR2(projectId, user, deps);
  if (!project) return [];
  const box = buildProjectBoxPayload(project);
  const handles = box.mention_handles || {};
  const urls = [];
  for (const token of mentions) {
    const clean = String(token || '').trim();
    if (/^https?:\/\//i.test(clean)) {
      urls.push(clean);
      continue;
    }
    const key = clean.startsWith('@') ? clean : `@${clean}`;
    const hit = handles[key] || handles[key.toLowerCase()];
    if (hit) urls.push(hit);
  }
  return [...new Set(urls)];
}

export function getProjectToolDefinitions() {
  return [
    {
      name: 'list_projects',
      description: 'List existing ZeroLens AI Studio projects (Pipeline C stories with Plan/Look/Shots/Video boxes) and creative asset folders.',
      inputSchema: {
        type: 'object',
        properties: {
          limit: {
            type: 'number',
            description: 'Maximum number of projects to return. Default: 20',
            default: 20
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
      name: 'get_project',
      description: 'Retrieve the full Project Box (Plan script/beats, Look cast/locations/keyframes with @image1/@character-1/@location-1/@beat-1 mention handles, Shots clips, Video final cut, and Audio tracks) for an AI Studio project or asset folder.',
      inputSchema: {
        type: 'object',
        properties: {
          project_id: {
            type: 'string',
            description: 'The storyId or folder name of the project to retrieve.'
          },
          limit: {
            type: 'number',
            description: 'Maximum number of assets to retrieve. Default: 20',
            default: 20
          }
        },
        required: ['project_id']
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

/**
 * Handle execution of list_projects tool
 */
export async function executeListProjects(args, user, deps) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const { supabaseAdmin, supabase, storageService } = deps;
  const dbClient = supabaseAdmin || supabase;
  const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);

  const projectsMap = new Map();
  // Always include the default project
  projectsMap.set('default', {
    id: 'default',
    type: 'asset_folder',
    name: 'Default Project',
    asset_count: 0,
    last_updated: new Date().toISOString()
  });

  // 1. Load AI Studio (Pipeline C) saved projects from R2
  if (storageService?.isR2Configured?.() && typeof storageService.listAssetsGCS === 'function') {
    try {
      const prefix = `users/${user.id}/pipeline-c/projects/`;
      const objects = await storageService.listAssetsGCS(prefix);
      const keys = (Array.isArray(objects) ? objects : [])
        .map((item) => item?.name)
        .filter((k) => typeof k === 'string' && k.startsWith(prefix) && /^[A-Za-z0-9_-]+\.json$/.test(k.slice(prefix.length)))
        .slice(0, 40);
      const loaded = await Promise.allSettled(keys.map(async (k) => safeParseJson(await storageService.readFromR2(k))));
      for (const item of loaded) {
        if (item.status !== 'fulfilled' || !item.value) continue;
        const p = item.value;
        const sid = p.storyId || p.activeStoryId;
        if (!sid || p.ownerUserId !== user.id || p.pipeline !== 'pipeline-c') continue;
        projectsMap.set(sid, {
          id: sid,
          type: 'ai_studio_project',
          name: p.topic || p.plan?.title || 'AI Studio Project',
          template: p.templateName || 'No Template',
          video_engine: p.videoEngine || 'happywan-standard',
          duration_sec: Number(p.totalDuration) || 0,
          status: p.status || 'draft',
          asset_count: Array.isArray(p.assets) ? p.assets.length : 0,
          last_updated: p.updatedAt || new Date(Number(p.clientUpdatedAt) || Date.now()).toISOString(),
        });
      }
    } catch (r2Err) {
      console.warn('[MCP Projects] R2 AI Studio project list warning:', r2Err.message);
    }
  }

  // 2. Load Supabase asset-folder projects
  if (dbClient) {
    try {
      const { data: assets, error } = await dbClient
        .from('assets')
        .select('id, metadata, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(200);

      if (!error && assets) {
        assets.forEach((asset) => {
          const pId = asset.metadata?.projectId || asset.metadata?.project_id || asset.metadata?.folder || 'default';
          const existing = projectsMap.get(pId);
          if (existing) {
            existing.asset_count += 1;
            if (new Date(asset.created_at) > new Date(existing.last_updated)) {
              existing.last_updated = asset.created_at;
            }
          } else {
            projectsMap.set(pId, {
              id: pId,
              type: 'asset_folder',
              name: pId === 'default' ? 'Default Project' : (pId.charAt(0).toUpperCase() + pId.slice(1).replace(/[-_]/g, ' ')),
              asset_count: 1,
              last_updated: asset.created_at
            });
          }
        });
      }
    } catch (err) {
      console.warn('[MCP Projects] Error listing user assets for projects:', err.message);
    }
  }

  const projectList = Array.from(projectsMap.values())
    .sort((a, b) => Date.parse(b.last_updated || 0) - Date.parse(a.last_updated || 0))
    .slice(0, limit);

  return {
    user_id: user.id,
    total_projects: projectList.length,
    projects: projectList
  };
}

/**
 * Handle execution of get_project tool
 */
export async function executeGetProject(args, user, deps) {
  if (!user || !user.id) {
    throw new Error('Authentication required: user context missing.');
  }

  const { project_id, limit = 20 } = args;
  if (!project_id) {
    throw new Error('Missing project_id parameter.');
  }

  // 1. Check AI Studio (Pipeline C) Project Box in R2 first
  const aiProject = await loadPipelineCProjectFromR2(project_id, user, deps);
  if (aiProject) {
    return buildProjectBoxPayload(aiProject);
  }

  const { supabaseAdmin, supabase } = deps;
  const dbClient = supabaseAdmin || supabase;
  const maxAssets = Math.min(Math.max(Number(limit) || 20, 1), 50);

  let assetsList = [];

  if (dbClient) {
    try {
      const { data: assets, error } = await dbClient
        .from('assets')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (!error && assets) {
        const filtered = assets.filter((a) => {
          const pId = a.metadata?.projectId || a.metadata?.project_id || a.metadata?.folder || 'default';
          return pId === project_id || (project_id === 'default' && (!pId || pId === 'default'));
        });

        assetsList = filtered.slice(0, maxAssets).map((a) => ({
          id: a.id,
          name: a.name,
          type: a.type || 'image',
          url: a.url,
          prompt: a.metadata?.prompt || a.prompt || '',
          model: a.model || a.metadata?.engine || '',
          aspect_ratio: a.metadata?.aspect || a.metadata?.aspectRatio || '16:9',
          created_at: a.created_at
        }));
      }
    } catch (err) {
      console.warn('[MCP Projects] Error retrieving project assets:', err.message);
    }
  }

  return {
    project_id,
    name: project_id === 'default' ? 'Default Project' : (project_id.charAt(0).toUpperCase() + project_id.slice(1).replace(/[-_]/g, ' ')),
    total_assets: assetsList.length,
    assets: assetsList
  };
}
