import { getApiUrl } from "../../../../config/apiConfig";
import { probeLocalVideoMetadata } from "./browserAudioExtractor";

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
  let pollDelayMs = 1200;

  while (Date.now() - startedAt < timeoutMs) {
    await new Promise((r) => setTimeout(r, pollDelayMs));
    let data;
    let response: Response;
    try {
      response = await fetch(getApiUrl(`/api/edit-table/jobs/${encodeURIComponent(jobId)}`), { cache: "no-store" });
      if (response.status !== 404 && !response.ok) {
        const errorBody = await response.json().catch(() => null);
        throw new Error(errorBody?.error || `Could not check job progress (${response.status}).`);
      }
      data = await response.json();
    } catch (err) {
      consecutiveErrors += 1;
      if (consecutiveErrors >= 12) throw err;
      pollDelayMs = Math.min(5000, 1200 * 2 ** Math.min(consecutiveErrors - 1, 2));
      onProgress?.("Checking export status; retrying connection...", 0);
      continue;
    }
    if (response.status === 404) throw new Error("Job expired on server. Please try again.");
    if (!data?.job) throw new Error(data?.error || "Invalid job response.");
    consecutiveErrors = 0;
    pollDelayMs = 1200;
    const job = data.job;
    if (job.step) onProgress?.(`${job.step} (${job.progress || 0}%)`, Number(job.progress) || 0);
    if (job.status === "completed") return job.result;
    if (job.status === "failed") throw new Error(job.error || "Background processing failed.");
  }
  throw new Error(`Processing timed out after ${Math.round(timeoutMs / 60000)} minutes.`);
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
  if (chosen.length === 1) {
    // A timeline project needs its source, not speech analysis. Keep the single
    // raw file intact and move it into a project after the upload completes.
    const library = await uploadRawClipsToLibrary({ files: chosen, userId, onProgressText });
    onProgressText?.("Adding raw video to the timeline...");
    try {
      const res = await fetch(getApiUrl("/api/edit-table/library-clip/open"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runId: library.runId, sourceClipId: library.sourceClips?.[0]?.id, userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || "Could not add the raw video to the timeline.");
      const state = data.editTableState || {};
      return {
        ...data,
        metadata: state.metadata,
        sourceClips: state.sourceClips,
        clips: state.clips,
        words: state.words,
        silences: state.silences,
        editorialCuts: state.editorialCuts,
        capsuleMotion: state.capsuleMotion,
        audioSyncComplete: state.audioSyncComplete === true,
      };
    } catch (error) {
      // The temporary upload is not an edited project, so do not retain it.
      void fetch(getApiUrl("/api/edit-table/library-clip/discard"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runId: library.runId, sourceClipId: library.sourceClips?.[0]?.id, userId }),
      }).catch(() => {});
      throw error;
    }
  }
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

  if (presignRes && !presignRes.ok) {
    const errBody = await presignRes.json().catch(() => null);
    const totalBytes = chosen.reduce((sum, file) => sum + file.size, 0);
    const smallUploadFallbackLimit = 30 * 1024 * 1024;
    // Keep large uploads direct-to-R2, but let a small clip proceed through the
    // existing multipart endpoint if cloud signing is temporarily unavailable.
    if (presignRes.status >= 500 && totalBytes <= smallUploadFallbackLimit) {
      onProgressText?.("Cloud upload is unavailable; sending this small clip through the app server...");
    } else {
      throw new Error(errBody?.error || "Could not prepare secure video upload.");
    }
  }

  const presign = presignRes && presignRes.ok ? await presignRes.json().catch(() => null) : null;

  if (
    presign?.success &&
    presign?.r2Enabled &&
    Array.isArray(presign.uploads) &&
    presign.uploads.length === chosen.length
  ) {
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

    onProgressText?.("Preparing raw clips on the timeline...");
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

/** Stores raw clips in the small clip gallery without running FFmpeg or transcription. */
export async function uploadRawClipsToLibrary({
  files,
  userId,
  onProgressText,
}: UploadEditTableClipsParams): Promise<any> {
  const chosen = files.slice(0, 5);
  if (!chosen.length) throw new Error("Choose at least one video clip.");
  onProgressText?.("Reading clip details on your device...");
  const metadata = await Promise.all(chosen.map(async (file) => ({
    name: file.name,
    sizeBytes: file.size,
    ...(await probeLocalVideoMetadata(file)),
  })));
  if (metadata.reduce((sum, clip) => sum + clip.duration, 0) > 300) {
    throw new Error("Raw clip library uploads can total up to 5 minutes at a time.");
  }

  const presignRes = await fetch(getApiUrl("/api/edit-table/r2-presign"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userId,
      files: chosen.map((file) => ({ name: file.name, size: file.size, type: file.type || "video/mp4" })),
    }),
  });
  const presign = await presignRes.json().catch(() => ({}));
  if (!presignRes.ok || !presign?.success) {
    throw new Error(presign?.error || "Could not prepare secure video upload.");
  }

  if (presign.r2Enabled && Array.isArray(presign.uploads) && presign.uploads.length === chosen.length) {
    const uploadedPct = chosen.map(() => 0);
    await Promise.all(chosen.map(async (file, index) => {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      await putFileWithProgress(
        presign.uploads[index].uploadUrl,
        file,
        presign.uploads[index].contentType || file.type || "video/mp4",
        (pct) => {
          uploadedPct[index] = pct;
          const totalPct = Math.round(uploadedPct.reduce((sum, value) => sum + value, 0) / uploadedPct.length);
          onProgressText?.(`Uploading raw clips to library (${sizeMb} MB each) · ${totalPct}%`);
        }
      );
    }));
    onProgressText?.("Saving clip details...");
    const res = await fetch(getApiUrl("/api/edit-table/library-register"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        runId: presign.runId,
        userId,
        sourceClips: metadata.map((clip, index) => ({
          ...clip,
          r2Key: presign.uploads[index].key,
          publicUrl: presign.uploads[index].publicUrl,
        })),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) throw new Error(data?.error || "Could not save clips to the library.");
    return data;
  }

  const form = new FormData();
  chosen.forEach((file) => form.append("videos", file));
  form.append("userId", userId);
  form.append("sourceMetadata", JSON.stringify(metadata));
  onProgressText?.("Uploading raw clips to library...");
  const res = await fetch(getApiUrl("/api/edit-table/library-upload"), { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) throw new Error(data?.error || "Could not save clips to the library.");
  return data;
}
