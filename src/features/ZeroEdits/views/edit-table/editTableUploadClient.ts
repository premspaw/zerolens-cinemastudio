import { getApiUrl } from "../../../../config/apiConfig";
import {
  extractCompactAudioWavInBrowser,
  probeLocalVideoMetadata,
} from "./browserAudioExtractor";

const PENDING_BG_R2_UPLOADS = new Map<string, Promise<void>>();

/**
 * If a fast laptop upload is still syncing its raw video to R2 in the background,
 * Export MP4 awaits this promise cleanly so the server always has the source video ready.
 */
export async function waitForPendingR2Sync(runId: string): Promise<void> {
  const p = PENDING_BG_R2_UPLOADS.get(runId);
  if (p) {
    try { await p; } catch {}
  }
}

export interface UploadEditTableClipsParams {
  files: File[];
  userId: string;
  onProgressText?: (text: string) => void;
}

/**
 * Uploads 1..5 Edit Table clips directly from the browser to Cloudflare R2 via
 * per-user presigned PUT URLs (0 MB through Express), then invokes /api/edit-table/ingest-r2.
 * Falls back transparently to multipart /api/edit-table/ingest when R2 is not configured.
 */
/**
 * Polls a Redis-backed Edit Table background job until completion or failure.
 * Tolerates transient network hiccups so long 5-minute ingests & MP4 exports never time out.
 */
export async function pollEditTableJob(
  jobId: string,
  onProgress?: (step: string, progress: number) => void,
  timeoutMs = 10 * 60 * 1000
): Promise<any> {
  const startedAt = Date.now();
  let consecutiveErrors = 0;

  while (Date.now() - startedAt < timeoutMs) {
    await new Promise((r) => setTimeout(r, 1200));
    try {
      const res = await fetch(getApiUrl(`/api/edit-table/jobs/${encodeURIComponent(jobId)}`), {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.job) {
        if (res.status === 404) {
          throw new Error("Job expired on server. Please try again.");
        }
        consecutiveErrors += 1;
        if (consecutiveErrors >= 6) {
          throw new Error(data?.error || "Lost connection while polling job.");
        }
        continue;
      }
      consecutiveErrors = 0;
      const job = data.job;
      if (job.step) {
        onProgress?.(`${job.step} (${job.progress || 0}%)`, Number(job.progress) || 0);
      }
      if (job.status === "completed") {
        return job.result;
      }
      if (job.status === "failed") {
        throw new Error(job.error || "Background processing failed.");
      }
    } catch (err: any) {
      if (/expired|failed|Lost connection/i.test(String(err?.message || ""))) {
        throw err;
      }
      consecutiveErrors += 1;
      if (consecutiveErrors >= 6) {
        throw new Error(err?.message || "Network error while checking job progress.");
      }
    }
  }
  throw new Error("Processing timed out after 10 minutes.");
}

function putFileWithProgress(
  url: string,
  file: File,
  contentType: string,
  onPercent?: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onPercent?.(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Direct cloud upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Direct cloud upload network error"));
    xhr.ontimeout = () => reject(new Error("Direct cloud upload timed out"));
    xhr.send(file);
  });
}

export async function uploadEditTableClips({
  files,
  userId,
  onProgressText,
}: UploadEditTableClipsParams): Promise<any> {
  const chosen = files.slice(0, 5);
  const presignRes = await fetch(getApiUrl("/api/edit-table/r2-presign"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userId,
      files: chosen.map((f) => ({ name: f.name, size: f.size, type: f.type || "video/mp4" })),
    }),
  }).catch(() => null);

  if (presignRes && presignRes.status === 413) {
    const errBody = await presignRes.json().catch(() => null);
    throw new Error(errBody?.error || "Total upload exceeds 500 MB cap.");
  }

  const presign = presignRes && presignRes.ok ? await presignRes.json().catch(() => null) : null;

  if (
    presign?.success &&
    presign?.r2Enabled &&
    Array.isArray(presign.uploads) &&
    presign.uploads.length === chosen.length
  ) {
    // Fast Laptop Path (1 clip <= 150 MB): extract 16kHz WAV locally in browser -> instant captions in ~3s,
    // while raw video syncs directly to Cloudflare R2 in the background (0 server FFmpeg ingest load!).
    if (chosen.length === 1) {
      const file = chosen[0];
      const slot = presign.uploads[0];
      onProgressText?.("Extracting audio on your device for instant captions...");
      const [meta, wavBlob] = await Promise.all([
        probeLocalVideoMetadata(file).catch(() => null),
        extractCompactAudioWavInBrowser(file).catch(() => null),
      ]);

      if (meta && wavBlob) {
        // Kick off background direct-to-R2 raw upload (non-blocking)
        const bgSyncPromise = (async () => {
          try {
            await putFileWithProgress(slot.uploadUrl, file, slot.contentType || file.type || "video/mp4");
            await fetch(getApiUrl("/api/edit-table/attach-r2-raw"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                runId: presign.runId,
                userId,
                r2Key: slot.key,
                publicUrl: slot.publicUrl,
              }),
            });
          } finally {
            PENDING_BG_R2_UPLOADS.delete(presign.runId);
          }
        })();
        PENDING_BG_R2_UPLOADS.set(presign.runId, bgSyncPromise);

        onProgressText?.(`Syncing captions (${(wavBlob.size / (1024 * 1024)).toFixed(1)} MB audio)...`);
        const fastForm = new FormData();
        fastForm.append("audio", wavBlob, "speech.wav");
        fastForm.append("runId", presign.runId);
        fastForm.append("userId", userId);
        fastForm.append("filename", file.name);
        fastForm.append("duration", String(meta.duration));
        fastForm.append("width", String(meta.width));
        fastForm.append("height", String(meta.height));
        fastForm.append("sizeBytes", String(file.size));

        const fastRes = await fetch(getApiUrl("/api/edit-table/fast-transcribe"), {
          method: "POST",
          body: fastForm,
        });
        const fastData = await fastRes.json().catch(() => null);
        if (fastRes.ok && fastData?.success) {
          return fastData;
        }
      }
    }

    const uploadedR2Files: Array<{ key: string; name: string }> = [];
    for (let i = 0; i < chosen.length; i++) {
      const file = chosen[i];
      const slot = presign.uploads[i];
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      onProgressText?.(`Uploading clip ${i + 1}/${chosen.length} to cloud (${sizeMb} MB) · 0%`);
      await putFileWithProgress(
        slot.uploadUrl,
        file,
        slot.contentType || file.type || "video/mp4",
        (pct) => {
          onProgressText?.(`Uploading clip ${i + 1}/${chosen.length} to cloud (${sizeMb} MB) · ${pct}%`);
        }
      );
      uploadedR2Files.push({ key: slot.key, name: file.name });
    }

    onProgressText?.("Syncing captions & preparing timeline...");
    const r2IngestRes = await fetch(getApiUrl("/api/edit-table/ingest-r2"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId,
        runId: presign.runId,
        r2Files: uploadedR2Files,
        autoPruneSilences: false,
        async: true,
      }),
    });
    const data = await r2IngestRes.json();
    if (!r2IngestRes.ok || !data?.success) {
      throw new Error(data?.error || "Cloud video ingest failed");
    }
    if (data.async && data.jobId) {
      return pollEditTableJob(data.jobId, (step) => onProgressText?.(step));
    }
    return data;
  }

  // Fallback when R2 is not configured locally
  const form = new FormData();
  for (const f of chosen) form.append("videos", f);
  form.append("userId", userId);
  form.append("autoPruneSilences", "false");

  const res = await fetch(getApiUrl("/api/edit-table/ingest"), {
    method: "POST",
    body: form,
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "Video upload failed");
  }
  return data;
}
