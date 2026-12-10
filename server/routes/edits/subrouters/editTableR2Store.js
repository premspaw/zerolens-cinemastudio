// server/routes/edits/subrouters/editTableR2Store.js
// Per-User Cloudflare R2 Storage, Quota Enforcement, Direct Presigned Uploads,
// FFmpeg Concurrency Guard, and Automatic Local Disk Janitor for Edit Table.
// Strict ZeroLens Law: File must remain <= 600 lines.

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import {
  isR2Configured,
  createPublicR2UploadUrl,
  createR2ReadUrl,
  downloadPrivateR2ToFile,
  uploadToGCS,
  listAssetsGCS,
  deleteAssetFromStorage,
} from '../../../../services/storageService.js';
import {
  MAX_EDIT_TABLE_CLIPS,
  MAX_EDIT_TABLE_TOTAL_BYTES,
} from './editTableMediaHelpers.js';

const MAX_USER_ACTIVE_R2_MB = Number(process.env.EDIT_TABLE_MAX_USER_R2_MB || 750);
const LOCAL_RUN_TTL_MS = Number(process.env.EDIT_TABLE_LOCAL_TTL_MIN || 120) * 60 * 1000;
const MAX_CONCURRENT_FFMPEG = Math.max(1, Number(process.env.EDIT_TABLE_MAX_FFMPEG_CONCURRENCY || 2));

let activeFfmpegJobs = 0;
const ffmpegWaiters = [];
let janitorStarted = false;

export function sanitizeUserId(raw) {
  const cleaned = String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || 'guest';
}

export function sanitizeRunId(raw) {
  return String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function buildUserUploadPrefix(userId) {
  return `zeroedits/uploads/${sanitizeUserId(userId)}/`;
}

export function buildRunRawKey(userId, runId, index, originalName = 'clip.mp4') {
  const safeExt = (path.extname(originalName) || '.mp4').replace(/[^.a-zA-Z0-9]/g, '').slice(0, 8) || '.mp4';
  const safeBase = path
    .basename(originalName, path.extname(originalName))
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 28) || 'clip';
  return `zeroedits/uploads/${sanitizeUserId(userId)}/${sanitizeRunId(runId)}/raw/${index}_${safeBase}${safeExt}`;
}

export function buildRunProxyKey(userId, runId) {
  return `zeroedits/uploads/${sanitizeUserId(userId)}/${sanitizeRunId(runId)}/proxy.mp4`;
}

export function buildRunExportKey(userId, runId) {
  return `zeroedits/exports/${sanitizeUserId(userId)}/${sanitizeRunId(runId)}/final_${Date.now()}.mp4`;
}

/**
 * Concurrency semaphore so multiple 5-min video FFmpeg jobs never overwhelm server CPU/RAM.
 */
export async function withFfmpegSlot(fn) {
  if (activeFfmpegJobs >= MAX_CONCURRENT_FFMPEG) {
    await new Promise((resolve) => ffmpegWaiters.push(resolve));
  }
  activeFfmpegJobs += 1;
  try {
    return await fn();
  } finally {
    activeFfmpegJobs = Math.max(0, activeFfmpegJobs - 1);
    const next = ffmpegWaiters.shift();
    if (next) next();
  }
}

/**
 * Enforces per-user active R2 storage cap by pruning the user's oldest raw upload folders
 * when adding incomingBytes would exceed MAX_USER_ACTIVE_R2_MB.
 */
export async function enforceUserR2Quota(userId, incomingBytes = 0, preserveRunId = '') {
  if (!isR2Configured()) return { pruned: 0, totalMb: 0 };
  try {
    const prefix = buildUserUploadPrefix(userId);
    const existing = await listAssetsGCS(prefix);
    if (!Array.isArray(existing) || existing.length === 0) return { pruned: 0, totalMb: 0 };

    const parsed = existing.map((item) => {
      const mb = parseFloat(String(item.size || '0').replace(/[^0-9.]/g, '')) || 0;
      return { key: String(item.id || item.name || ''), mb, date: String(item.date || '') };
    });

    let totalMb = parsed.reduce((sum, x) => sum + x.mb, 0);
    const incomingMb = incomingBytes / (1024 * 1024);
    if (totalMb + incomingMb <= MAX_USER_ACTIVE_R2_MB) {
      return { pruned: 0, totalMb: Number(totalMb.toFixed(1)) };
    }

    // Oldest keys first (runId embeds timestamp: et-<ms>-<rand>)
    const sorted = parsed
      .filter((x) => x.key && (!preserveRunId || !x.key.includes(`/${preserveRunId}/`)))
      .sort((a, b) => a.key.localeCompare(b.key));

    let pruned = 0;
    for (const item of sorted) {
      if (totalMb + incomingMb <= MAX_USER_ACTIVE_R2_MB) break;
      const ok = await deleteAssetFromStorage(item.key).catch(() => false);
      if (ok) {
        totalMb = Math.max(0, totalMb - item.mb);
        pruned += 1;
      }
    }
    if (pruned > 0) {
      console.log(`[EditTable-R2] Pruned ${pruned} old object(s) for user=${sanitizeUserId(userId)} to stay under ${MAX_USER_ACTIVE_R2_MB}MB cap.`);
    }
    return { pruned, totalMb: Number(totalMb.toFixed(1)) };
  } catch (err) {
    console.warn('[EditTable-R2] Quota check warning:', err?.message || err);
    return { pruned: 0, totalMb: 0 };
  }
}

/**
 * Generates direct browser -> R2 presigned PUT URLs for 1..5 clips (zero Express bandwidth).
 */
export async function createEditTablePresignedUploads({ userId, files = [] }) {
  if (!isR2Configured()) {
    return { r2Enabled: false };
  }
  const safeFiles = Array.isArray(files) ? files.slice(0, MAX_EDIT_TABLE_CLIPS) : [];
  if (safeFiles.length === 0) {
    throw Object.assign(new Error('Drop 1 to 5 video clips to upload.'), { status: 400 });
  }

  const totalBytes = safeFiles.reduce((acc, f) => acc + Math.max(0, Number(f?.size) || 0), 0);
  if (totalBytes > MAX_EDIT_TABLE_TOTAL_BYTES) {
    throw Object.assign(
      new Error(`Total upload (${(totalBytes / (1024 * 1024)).toFixed(1)} MB) exceeds 500 MB cap.`),
      { status: 413 }
    );
  }

  const safeUser = sanitizeUserId(userId);
  const runId = `et-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

  await enforceUserR2Quota(safeUser, totalBytes, runId);

  const uploads = [];
  for (let i = 0; i < safeFiles.length; i++) {
    const f = safeFiles[i] || {};
    const name = String(f.name || `clip_${i + 1}.mp4`);
    const contentType = String(f.type || 'video/mp4').startsWith('video/') ? String(f.type) : 'video/mp4';
    const key = buildRunRawKey(safeUser, runId, i, name);
    const signed = await createPublicR2UploadUrl({ key, contentType, expiresIn: 900 });
    if (!signed?.uploadUrl) {
      return { r2Enabled: false };
    }
    uploads.push({
      index: i,
      name,
      contentType,
      key: signed.key,
      uploadUrl: signed.uploadUrl,
      publicUrl: signed.publicUrl,
    });
  }

  return { r2Enabled: true, userId: safeUser, runId, uploads };
}

/**
 * Streams an R2 object directly to a local temp file without buffering the whole video in RAM.
 */
export async function downloadR2KeyToFile(key, destinationPath) {
  const readUrl = await createR2ReadUrl({ key, expiresIn: 900 });
  if (!readUrl) throw new Error(`R2 read URL unavailable for key: ${key}`);

  const resp = await fetch(readUrl);
  if (!resp.ok || !resp.body) {
    throw new Error(`Failed to stream R2 object (${resp.status}) for ${key}`);
  }
  fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
  const nodeStream = typeof resp.body?.pipe === 'function' ? resp.body : Readable.fromWeb(resp.body);
  await pipeline(nodeStream, fs.createWriteStream(destinationPath));
  return destinationPath;
}

/**
 * Uploads a local MP4 (editing proxy or final export) to R2 under the user's namespace.
 * Returns { r2Key, publicUrl, downloadUrl } or null when R2 is not configured.
 */
export async function uploadLocalVideoToR2({ filePath, r2Key, downloadName = null }) {
  if (!isR2Configured() || !filePath || !fs.existsSync(filePath)) return null;
  const buf = fs.readFileSync(filePath);
  const publicUrl = await uploadToGCS(buf, r2Key, 'video/mp4');
  const downloadUrl = downloadName
    ? await createR2ReadUrl({ key: r2Key, contentType: 'video/mp4', downloadName, expiresIn: 3600 })
    : null;
  return { r2Key, publicUrl, downloadUrl: downloadUrl || publicUrl };
}

/**
 * Ensures local raw_video.mp4 exists before FFmpeg export — if the local disk janitor
 * already swept it to save server disk, re-hydrates it transparently from R2.
 */
export async function ensureLocalRawVideoFromR2({ runFolder, rawVideoPath }) {
  if (fs.existsSync(rawVideoPath)) return true;
  const statePath = path.join(runFolder, 'edit_table.json');
  if (!fs.existsSync(statePath)) return false;
  const partial = `${rawVideoPath}.${crypto.randomUUID()}.partial`;
  try {
    const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    if (state.privateRawKey) {
      await downloadPrivateR2ToFile(state.privateRawKey, partial);
    } else {
      const key = state.r2ProxyKey || (state.r2RawKeys?.length === 1 && state.r2RawKeys[0]);
      if (!key) return false;
      await downloadR2KeyToFile(key, partial);
    }
    if (!fs.existsSync(rawVideoPath)) fs.renameSync(partial, rawVideoPath);
    return true;
  } catch (err) {
    console.warn('[EditTable-R2] Could not restore source:', err.message);
    return false;
  } finally {
    fs.rmSync(partial, { force: true });
  }
}

/**
 * Deletes raw uploaded R2 source clips once the merged proxy is safely stored in R2
 * (avoids storing duplicate raw + proxy copies for multi-clip uploads).
 */
export async function cleanupRedundantRawR2Keys(rawKeys = []) {
  if (!isR2Configured() || !Array.isArray(rawKeys) || rawKeys.length === 0) return;
  for (const key of rawKeys) {
    if (!key) continue;
    await deleteAssetFromStorage(key).catch(() => {});
  }
}

/**
 * Streams an array of user-scoped R2 keys into temporary local files for FFmpeg concat.
 */
export async function downloadR2BatchForIngest({ userId, runId, r2Files = [], uploadTmpDir }) {
  const safeItems = Array.isArray(r2Files) ? r2Files.slice(0, MAX_EDIT_TABLE_CLIPS) : [];
  if (safeItems.length === 0) {
    throw Object.assign(new Error('No uploaded R2 clips provided.'), { status: 400 });
  }
  const expectedPrefix = buildUserUploadPrefix(userId);
  fs.mkdirSync(uploadTmpDir, { recursive: true });
  const downloaded = [];
  for (let i = 0; i < safeItems.length; i++) {
    const item = safeItems[i];
    const key = String(item?.key || '').trim();
    if (!key.startsWith(expectedPrefix)) {
      throw Object.assign(new Error('Invalid R2 upload key scope.'), { status: 403 });
    }
    const ext = path.extname(item?.name || key) || '.mp4';
    const tmpPath = path.join(uploadTmpDir, `${runId}_r2_${i}${ext}`);
    await downloadR2KeyToFile(key, tmpPath);
    downloaded.push({ path: tmpPath, originalname: item?.name || path.basename(key), key });
  }
  return downloaded;
}

/**
 * Persists Edit Table state/words JSON files cleanly inside runFolder.
 */
export function writeEditTableRunState(runFolder, initialState) {
  fs.writeFileSync(path.join(runFolder, 'edit_table.json'), JSON.stringify(initialState, null, 2), 'utf8');
  if (Array.isArray(initialState.words) && initialState.words.length > 0) {
    fs.writeFileSync(
      path.join(runFolder, 'words.json'),
      JSON.stringify({ version: 1, runId: initialState.runId, duration: initialState.metadata?.duration || 0, words: initialState.words }, null, 2),
      'utf8'
    );
  }
  if (!fs.existsSync(path.join(runFolder, 'state.json'))) {
    fs.writeFileSync(path.join(runFolder, 'state.json'), JSON.stringify(initialState, null, 2), 'utf8');
  }
}

/**
 * Resolves the userId for an existing Edit Table run (from request body or persisted state).
 */
export function resolveRunUserId(runFolder, fallbackUserId) {
  let uid = sanitizeUserId(fallbackUserId);
  if (uid === 'guest' && fs.existsSync(path.join(runFolder, 'edit_table.json'))) {
    try { uid = sanitizeUserId(JSON.parse(fs.readFileSync(path.join(runFolder, 'edit_table.json'), 'utf8'))?.userId); } catch {}
  }
  return uid;
}

/**
 * Background local disk janitor: sweeps stale Edit Table run folders (older than LOCAL_RUN_TTL_MS)
 * so Railway / Express container disk never fills up even under heavy 5-minute video usage.
 */
export function startEditTableDiskJanitor(runsRoot) {
  if (janitorStarted || !runsRoot) return;
  janitorStarted = true;

  const sweep = () => {
    try {
      if (!fs.existsSync(runsRoot)) return;
      const now = Date.now();
      const entries = fs.readdirSync(runsRoot, { withFileTypes: true });
      for (const ent of entries) {
        if (!ent.isDirectory() || !ent.name.startsWith('et-')) continue;
        const fullDir = path.join(runsRoot, ent.name);
        const stat = fs.statSync(fullDir);
        if (now - stat.mtimeMs > LOCAL_RUN_TTL_MS) {
          // Keep tiny JSON state if R2 proxy exists so re-export still works; delete large MP4s
          const files = fs.readdirSync(fullDir);
          let hasR2State = false;
          for (const f of files) {
            if (f === 'edit_table.json') {
              try {
                const st = JSON.parse(fs.readFileSync(path.join(fullDir, f), 'utf8'));
                if (st?.r2ProxyKey || (st?.rawLibraryOnly && Array.isArray(st?.r2RawKeys) && st.r2RawKeys.length > 0)) hasR2State = true;
              } catch {}
            }
          }
          if (hasR2State) {
            for (const f of files) {
              if (/\.(mp4|mov|webm|wav|mp3)$/i.test(f)) {
                try { fs.unlinkSync(path.join(fullDir, f)); } catch {}
              }
            }
          } else {
            try { fs.rmSync(fullDir, { recursive: true, force: true }); } catch {}
          }
        }
      }
    } catch {}
  };

  setInterval(sweep, 30 * 60 * 1000).unref();
  setTimeout(sweep, 15_000).unref();
}
