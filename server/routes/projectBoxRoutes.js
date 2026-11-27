// server/routes/projectBoxRoutes.js
// Clean, cloud-backed Project Box API (Cloudflare R2 manifest + R2 image CDN + local fallback).
// Strictly IMAGES ONLY (Characters, Character Sheets, Locations, Props, Wardrobe) per Movie/Project.

import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createUtilityAuth } from '../utils/utilityAuth.js';

const ALLOWED_CATEGORIES = new Set([
  'character',
  'character_sheet',
  'location',
  'prop',
  'wardrobe',
]);

const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v|avi|mkv)(\?|$)/i;

function sanitizeUserId(raw) {
  const clean = String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return clean || null;
}

function normalizeCategory(raw) {
  const c = String(raw || 'character').trim().toLowerCase();
  if (ALLOWED_CATEGORIES.has(c)) return c;
  if (c === 'characters') return 'character';
  if (c === 'sheet' || c === 'sheets' || c === 'character-sheet') return 'character_sheet';
  if (c === 'locations' || c === 'scene' || c === 'scenes') return 'location';
  if (c === 'props') return 'prop';
  if (c === 'outfits' || c === 'outfit') return 'wardrobe';
  return 'character';
}

function getLocalManifestPath(userId) {
  const dir = path.join(process.cwd(), 'workspace', 'project-box');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `${userId}.json`);
}

function getR2ManifestKey(userId) {
  return `users/${userId}/project-box/manifest.json`;
}

async function readManifest(userId, storageService) {
  // 1. Try Cloudflare R2 first (authoritative cross-device cloud store)
  if (storageService && typeof storageService.readFromR2 === 'function') {
    try {
      const raw = await storageService.readFromR2(getR2ManifestKey(userId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.projects)) {
          return parsed;
        }
      }
    } catch (_) {
      // Missing manifest on R2 for new user -> fall through to local / empty
    }
  }

  // 2. Local fallback
  const localPath = getLocalManifestPath(userId);
  if (fs.existsSync(localPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(localPath, 'utf-8'));
      if (parsed && Array.isArray(parsed.projects)) return parsed;
    } catch (_) {}
  }

  return { version: 2, projects: [] };
}

async function writeManifest(userId, manifest, storageService) {
  const clean = {
    version: 2,
    updatedAt: Date.now(),
    projects: Array.isArray(manifest.projects) ? manifest.projects : [],
  };
  const json = JSON.stringify(clean, null, 2);

  // Write local copy atomically
  try {
    const localPath = getLocalManifestPath(userId);
    fs.writeFileSync(localPath, json, 'utf-8');
  } catch (err) {
    console.warn('[PROJECT-BOX] Local manifest write warning:', err?.message || err);
  }

  // Persist to Cloudflare R2
  if (storageService && typeof storageService.writeToR2 === 'function') {
    try {
      await storageService.writeToR2(getR2ManifestKey(userId), json, 'application/json', 'no-store');
    } catch (err) {
      console.warn('[PROJECT-BOX] R2 manifest write warning:', err?.message || err);
    }
  }

  return clean;
}

export default function createProjectBoxRouter(deps = {}) {
  const router = express.Router();
  const { requireAuth, storageService, uploadImageToSupabase } = deps;
  if (typeof requireAuth === 'function') {
    router.use(createUtilityAuth(requireAuth));
  }

  const resolveUid = (req) => {
    if (req.utilityUser?.id) return sanitizeUserId(req.utilityUser.id);
    if (typeof requireAuth === 'function') return null;
    return sanitizeUserId(req.query?.userId || req.body?.userId || req.user?.id || req.headers['x-user-id']);
  };

  // GET /api/project-box?userId=...
  router.get('/', async (req, res) => {
    try {
      const userId = resolveUid(req);
      if (!userId) return res.status(400).json({ error: 'userId is required.' });
      const manifest = await readManifest(userId, storageService);
      return res.json({ success: true, projects: manifest.projects });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to load Project Box.' });
    }
  });

  // POST /api/project-box/projects — Create a new movie/short-film project
  router.post('/projects', async (req, res) => {
    try {
      const userId = resolveUid(req);
      if (!userId) return res.status(400).json({ error: 'userId is required.' });
      const title = String(req.body?.title || '').trim().slice(0, 120);
      const description = String(req.body?.description || '').trim().slice(0, 400);
      if (!title) return res.status(400).json({ error: 'Project title is required.' });

      const manifest = await readManifest(userId, storageService);
      const now = Date.now();
      const project = {
        id: `proj_${now}_${crypto.randomBytes(3).toString('hex')}`,
        title,
        description,
        createdAt: now,
        updatedAt: now,
        items: [],
      };
      manifest.projects.unshift(project);
      await writeManifest(userId, manifest, storageService);
      return res.json({ success: true, project, projects: manifest.projects });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to create project.' });
    }
  });

  // PATCH /api/project-box/projects/:projectId — Rename / update project
  router.patch('/projects/:projectId', async (req, res) => {
    try {
      const userId = resolveUid(req);
      if (!userId) return res.status(400).json({ error: 'userId is required.' });
      const { projectId } = req.params;
      const manifest = await readManifest(userId, storageService);
      const proj = manifest.projects.find((p) => p.id === projectId);
      if (!proj) return res.status(404).json({ error: 'Project not found.' });

      if (typeof req.body?.title === 'string' && req.body.title.trim()) {
        proj.title = req.body.title.trim().slice(0, 120);
      }
      if (typeof req.body?.description === 'string') {
        proj.description = req.body.description.trim().slice(0, 400);
      }
      proj.updatedAt = Date.now();
      await writeManifest(userId, manifest, storageService);
      return res.json({ success: true, project: proj, projects: manifest.projects });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to update project.' });
    }
  });

  // DELETE /api/project-box/projects/:projectId — Delete a project
  router.delete('/projects/:projectId', async (req, res) => {
    try {
      const userId = resolveUid(req);
      if (!userId) return res.status(400).json({ error: 'userId is required.' });
      const { projectId } = req.params;
      const manifest = await readManifest(userId, storageService);
      manifest.projects = manifest.projects.filter((p) => p.id !== projectId);
      await writeManifest(userId, manifest, storageService);
      return res.json({ success: true, projects: manifest.projects });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to delete project.' });
    }
  });

  // POST /api/project-box/projects/:projectId/items — Add a reference IMAGE (no videos)
  router.post('/projects/:projectId/items', async (req, res) => {
    try {
      const userId = resolveUid(req);
      if (!userId) return res.status(400).json({ error: 'userId is required.' });
      const { projectId } = req.params;
      const { imageData, url, name = '', category = 'character', notes = '' } = req.body || {};

      const cleanCat = normalizeCategory(category);
      let finalUrl = '';

      if (typeof imageData === 'string' && imageData.startsWith('data:')) {
        const match = imageData.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
        if (!match) {
          return res.status(400).json({ error: 'Project Box accepts JPG, PNG, or WebP reference images only (no videos).' });
        }
        const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
        const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length > 25 * 1024 * 1024) {
          return res.status(400).json({ error: 'Reference image must be 25 MB or smaller.' });
        }

        const key = `users/${userId}/project-box/${projectId}/${cleanCat}/${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
        if (storageService && typeof storageService.uploadToR2 === 'function') {
          finalUrl = await storageService.uploadToR2(buffer, key, mimeType);
        } else if (typeof uploadImageToSupabase === 'function') {
          finalUrl = await uploadImageToSupabase(buffer, userId, mimeType, projectId, 'project-box', '1:1', name || 'Project Reference');
        } else {
          return res.status(503).json({ error: 'Cloud storage is not configured.' });
        }
      } else if (typeof url === 'string' && /^https?:\/\//i.test(url.trim())) {
        if (VIDEO_EXT_RE.test(url.trim())) {
          return res.status(400).json({ error: 'Project Box stores reference images only (videos are not allowed).' });
        }
        finalUrl = url.trim();
      } else {
        return res.status(400).json({ error: 'Provide an image upload or valid image URL.' });
      }

      const manifest = await readManifest(userId, storageService);
      let proj = manifest.projects.find((p) => p.id === projectId);
      if (!proj) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      // Deduplicate by URL within the project
      const existing = proj.items.find((it) => it.url === finalUrl);
      if (existing) {
        return res.json({ success: true, item: existing, project: proj, projects: manifest.projects });
      }

      const item = {
        id: `pb_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        category: cleanCat,
        name: String(name || '').trim().slice(0, 80) || `${cleanCat.replace('_', ' ')} ${proj.items.length + 1}`,
        url: finalUrl,
        notes: String(notes || '').trim().slice(0, 300),
        createdAt: Date.now(),
      };

      proj.items.unshift(item);
      proj.updatedAt = Date.now();
      await writeManifest(userId, manifest, storageService);
      return res.json({ success: true, item, project: proj, projects: manifest.projects });
    } catch (err) {
      console.error('[PROJECT-BOX] Add item error:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to add reference image.' });
    }
  });

  // DELETE /api/project-box/projects/:projectId/items/:itemId
  router.delete('/projects/:projectId/items/:itemId', async (req, res) => {
    try {
      const userId = resolveUid(req);
      if (!userId) return res.status(400).json({ error: 'userId is required.' });
      const { projectId, itemId } = req.params;
      const manifest = await readManifest(userId, storageService);
      const proj = manifest.projects.find((p) => p.id === projectId);
      if (!proj) return res.status(404).json({ error: 'Project not found.' });

      proj.items = proj.items.filter((it) => it.id !== itemId);
      proj.updatedAt = Date.now();
      await writeManifest(userId, manifest, storageService);
      return res.json({ success: true, project: proj, projects: manifest.projects });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to remove reference image.' });
    }
  });

  return router;
}

