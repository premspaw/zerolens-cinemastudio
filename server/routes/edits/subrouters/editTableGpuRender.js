import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fetchGpuWorker, isRemoteGpuWorkerConfigured, gpuWorkerFailure } from '../../../lib/gpuAcceleration.js';
import { createR2ReadUrl, createPrivateR2ReadUrl } from '../../../../services/storageService.js';

async function getSourceUrl(runFolder) {
  const stateFile = path.join(runFolder, 'edit_table.json');
  if (!fs.existsSync(stateFile)) return null;
  const state = JSON.parse(await fs.promises.readFile(stateFile, 'utf8'));
  if (state.privateRawKey) return createPrivateR2ReadUrl({ key: state.privateRawKey });
  const key = state.r2ProxyKey || (state.r2RawKeys?.length === 1 && state.r2RawKeys[0]);
  return key ? createR2ReadUrl({ key }) : null;
}

export async function offloadEditTableToModalGpu({ runFolder, rawVideoPath, outputPath, ...timeline }) {
  // Not configured = a deliberate CPU-only deployment. Stay silent and let the caller render locally.
  if (!isRemoteGpuWorkerConfigured()) return null;
  if (!process.env.GPU_RENDER_WORKER_SECRET?.trim()) {
    return gpuWorkerFailure(
      'GPU_RENDER_WORKER_URL is set but GPU_RENDER_WORKER_SECRET is empty — every /render/* call would be rejected with 401.',
      { endpointPath: '/render/edit-table' },
    );
  }
  const form = new FormData();
  const url = await getSourceUrl(runFolder).catch(() => null);
  if (url) {
    form.append('r2ReadUrl', url);
  } else if (fs.existsSync(rawVideoPath)) {
    try {
      form.append('rawVideo', await fs.openAsBlob(rawVideoPath), 'source.mp4');
    } catch (err) {
      // No source = nothing to render remotely. Previously this returned null (silent CPU render);
      // GPU is configured, so a source we cannot read is a failure the operator must see.
      return gpuWorkerFailure(
        `/render/edit-table could not read the source video (${err.message}).`,
        { endpointPath: '/render/edit-table' },
      );
    }
  } else {
    return gpuWorkerFailure(
      `/render/edit-table found neither an R2 read URL nor a local raw video at ${rawVideoPath}.`,
      { endpointPath: '/render/edit-table' },
    );
  }

  const urls = [
    ...timeline.clips.map(c => c.aiVideoUrl),
    ...timeline.animations.map(a => a.imageUrl),
    ...timeline.sfxCues.map(cue => cue.audioUrl),
  ];
  const names = new Set();
  for (const value of urls) {
    const name = String(value || '').match(/\/api\/edit-table\/asset\/[\w-]+\/([\w.-]+)(?:[?#].*)?$/)?.[1];
    if (name && /^(?:maya_|overlay_|sfx_)[\w.-]+\.(mp4|png|mp3|wav)$/i.test(name)) names.add(name);
  }
  // A timeline can reference an asset that is no longer on disk (deleted, failed write, partially
  // restored run). `fs.openAsBlob` throws on a missing file — and it throws *before* fetchGpuWorker,
  // so the whole offload aborts with no [GPU-WORKER] log line and the export silently renders on CPU.
  // Both local renderers already skip unresolvable assets (editTableMayaBridge.js:186,
  // editTableSfxEngine.js:198), so skipping here yields the same cut minus the same asset.
  const missingAssets = [];
  for (const name of names) {
    try {
      form.append('assets', await fs.openAsBlob(path.join(runFolder, name)), name);
    } catch {
      missingAssets.push(name);
    }
  }
  if (missingAssets.length > 0) {
    console.warn(
      `[GPU-WORKER] /render/edit-table skipping ${missingAssets.length} asset(s) missing from the run folder: ` +
        `${missingAssets.slice(0, 8).join(', ')}${missingAssets.length > 8 ? ', …' : ''}`,
    );
  }
  form.append('payload', JSON.stringify(timeline));
  const response = await fetchGpuWorker('/render/edit-table', { body: form, timeoutMs: 570000 });
  // null only when the worker is unconfigured or GPU_RENDER_STRICT=0.
  if (!response) return null;
  if (!response.body || !response.headers.get('content-type')?.startsWith('video/mp4')) {
    await response.body?.cancel();
    return gpuWorkerFailure(
      `/render/edit-table returned "${response.headers.get('content-type') || 'no content-type'}" instead of video/mp4.`,
      { endpointPath: '/render/edit-table' },
    );
  }
  const metadata = JSON.parse(response.headers.get('x-edit-table-result') || 'null');
  if (!(metadata?.duration > 0 && metadata?.sizeBytes > 0)) {
    await response.body.cancel();
    return gpuWorkerFailure(
      `/render/edit-table returned an MP4 without a usable x-edit-table-result header (${JSON.stringify(metadata)}).`,
      { endpointPath: '/render/edit-table' },
    );
  }
  fs.mkdirSync(runFolder, { recursive: true });
  const partial = outputPath + '.partial';
  try {
    // The global fetch implementation returns a Web ReadableStream, while
    // some Node fetch adapters return a classic Node stream (e.g. PassThrough).
    // Readable.fromWeb rejects the latter, so normalize both response types.
    const nodeStream = typeof response.body.pipe === 'function'
      ? response.body
      : Readable.fromWeb(response.body);
    await pipeline(nodeStream, fs.createWriteStream(partial));
    const downloaded = fs.statSync(partial).size;
    if (downloaded !== metadata.sizeBytes) {
      // A truncated transfer is a real failure: the partial file is dropped by the `finally` below
      // and the caller must not treat a half-rendered MP4 as "the GPU was never configured".
      return gpuWorkerFailure(
        `/render/edit-table download truncated (${downloaded} of ${metadata.sizeBytes} bytes).`,
        { endpointPath: '/render/edit-table' },
      );
    }
    fs.renameSync(partial, outputPath);
  } finally {
    fs.rmSync(partial, { force: true });
  }
  return { ...metadata, gpuAccelerated: response.headers.get('x-gpu-nvenc') === '1', renderProvider: 'modal' };
}
