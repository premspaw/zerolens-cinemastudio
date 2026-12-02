import type { Beat } from "../types";
import { getApiUrl } from "../../../config/apiConfig";

export function generateFullReelCode(
  beats: Beat[],
  timing: string,
  theme: any,
  topic: string
) {
  const totalSec = Number(timing.replace("s", "")) || 15;
  const numBeats = beats.length || 6;
  const sliceDur = totalSec / numBeats;

  const beatItems = beats.map((b, i) => {
    const bStart = typeof b.start === "number" ? b.start : +(i * sliceDur).toFixed(1);
    const bEnd = typeof b.end === "number" ? b.end : +((i + 1) * sliceDur).toFixed(1);
    return {
      id: b.id ?? i + 1,
      role: b.role || b.label || `BEAT 0${i + 1}`,
      start: bStart,
      end: bEnd,
      headline: (b.script || b.text || "").replace(/"/g, '\\"'),
      sub: b.visualDesc
        ? b.visualDesc.replace(/"/g, '\\"')
        : `Beat ${i + 1} of ${numBeats}`,
      badge: `${b.role || b.label || "BEAT"} • 0${i + 1}`,
      emoji:
        i === 0
          ? "🌱"
          : i === 1
          ? "💧"
          : i === 2
          ? "☀️"
          : i === 3
          ? "🌿"
          : i === 4
          ? "🌸"
          : "☕",
      color:
        i === 0
          ? "#D5FF40"
          : i === 1
          ? "#3B82F6"
          : i === 2
          ? "#D97706"
          : i === 3
          ? "#6B8E5A"
          : i === 4
          ? "#EC4899"
          : "#D5FF40",
    };
  });

  return `import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * FullReel${totalSec}s - Complete ${totalSec}-Second Video Reel Component
 * Topic: "${topic.replace(/"/g, '\\"')}"
 * 
 * Sequences all ${numBeats} beats across the full ${totalSec}s timeline (0:00 - 0:${totalSec}):
${beatItems
  .map(
    (b) =>
      ` * - ${b.badge} (${b.start}s - ${b.end}s): "${b.headline.slice(0, 35)}..."`
  )
  .join("\n")}
 */
export default function FullReel${totalSec}s() {
  const TOTAL_DURATION = ${totalSec};
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeBeatIndex, setActiveBeatIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  const theme = {
    bg: "${theme?.bg || "#0A0B0E"}",
    paper: "${theme?.paper || "#14161D"}",
    accent: "${theme?.accent || "#D5FF40"}",
    ink: "${theme?.textColor || "#FFFFFF"}",
    font: "'${theme?.font || "Poppins"}', sans-serif",
  };

  const beats = ${JSON.stringify(beatItems, null, 2)};
  const currentBeat = beats[activeBeatIndex] || beats[0];

  // Global ${totalSec}-second Timeline Clock
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = 50;
    const timer = setInterval(() => {
      setElapsed((prev) => {
        const next = prev + intervalMs / 1000;
        return next >= TOTAL_DURATION ? 0 : next;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isPlaying]);

  // Sync active beat to elapsed video timeline
  useEffect(() => {
    const matching = beats.findIndex((b) => elapsed >= b.start && elapsed < b.end);
    if (matching !== -1 && matching !== activeBeatIndex) {
      setActiveBeatIndex(matching);
    }
  }, [elapsed, activeBeatIndex]);

  const tornClip = "polygon(0% 2%, 4% 0.8%, 9% 2.2%, 14% 0.9%, 19% 2%, 24% 1%, 29% 2.1%, 34% 0.9%, 39% 2.2%, 44% 0.8%, 49% 2%, 54% 1%, 59% 2.2%, 64% 0.8%, 69% 2%, 74% 1%, 79% 2.3%, 84% 1%, 89% 2%, 94% 0.8%, 100% 2%, 100% 98%, 95% 99.2%, 90% 97.8%, 85% 99.1%, 80% 97.6%, 75% 99%, 70% 97.8%, 65% 99.2%, 60% 97.6%, 55% 99%, 50% 97.8%, 45% 99.2%, 40% 97.6%, 35% 98.9%, 30% 97.8%, 25% 99.2%, 20% 97.9%, 15% 99%, 10% 97.7%, 5% 99.1%, 0% 97.9%)";

  return (
    <div style={{ width: "100%", minHeight: "100vh", background: theme.bg, color: theme.ink, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px", fontFamily: theme.font }}>
      <div style={{ width: "100%", maxWidth: "400px", aspectRatio: "9 / 16", background: theme.paper, borderRadius: "26px", border: "2px solid #2A2E3D", boxShadow: "0 28px 60px rgba(0,0,0,0.5)", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "20px 18px" }}>
        
        {/* Top ${totalSec}s Global Timecode Header */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px", fontFamily: "monospace", fontSize: "11px", color: "#C0C2B8" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: isPlaying ? theme.accent : "#C0C2B8", display: "inline-block" }} />
              <span style={{ fontWeight: 700, color: "#FFFFFF" }}>
                0:{elapsed.toFixed(1).padStart(4, "0")} / 0:${totalSec.toFixed(1)}s REEL
              </span>
            </div>
            <button onClick={() => setIsPlaying(!isPlaying)} style={{ background: "#D5FF40", color: "#0A0B0E", border: "none", borderRadius: "100px", padding: "3px 10px", fontSize: "10px", fontFamily: "monospace", cursor: "pointer", fontWeight: 700 }}>
              {isPlaying ? "PAUSE" : "PLAY"}
            </button>
          </div>

          {/* ${numBeats}-Segment Full Reel Scrubber */}
          <div style={{ display: "flex", gap: "4px", width: "100%" }}>
            {beats.map((b, idx) => {
              const isActive = idx === activeBeatIndex;
              const isPast = idx < activeBeatIndex;
              const beatProg = isActive ? Math.min(1, Math.max(0, (elapsed - b.start) / (b.end - b.start))) : isPast ? 1 : 0;
              return (
                <div key={b.id} onClick={() => setElapsed(b.start)} style={{ flex: 1, height: "4px", borderRadius: "100px", background: isPast ? "#D5FF40" : "rgba(255,255,255,0.1)", overflow: "hidden", cursor: "pointer" }}>
                  {isActive && <div style={{ height: "100%", width: \`\${beatProg * 100}%\`, background: theme.accent, borderRadius: "100px" }} />}
                </div>
              );
            })}
          </div>
        </div>

        {/* Dynamic Card Transitioning Across All ${numBeats} Beats */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentBeat.id}
            initial={{ y: -240, opacity: 0, scale: 0.92 }}
            animate={{ y: [0, -6, 0], opacity: 1, scale: 1 }}
            exit={{ y: 220, opacity: 0, scale: 0.9 }}
            transition={{ opacity: { duration: 0.3 }, scale: { type: "spring", damping: 20, stiffness: 220 }, y: { duration: 3.2, repeat: Infinity, ease: "easeInOut" } }}
            style={{ width: "100%", height: "78%", background: "#1C1F2B", clipPath: tornClip, boxShadow: "0 18px 40px rgba(0,0,0,0.4)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "24px 20px", textAlign: "center", border: "1px solid #2A2E3D" }}
          >
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ background: currentBeat.color, color: "#0A0B0E", fontSize: "10px", letterSpacing: "0.2em", fontFamily: "Poppins, sans-serif", fontWeight: 800, padding: "6px 14px", borderRadius: "100px" }}>
              {currentBeat.badge}
            </motion.div>

            <div style={{ position: "relative", width: "110px", height: "110px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 18, repeat: Infinity, ease: "linear" }} style={{ position: "absolute", inset: 0, borderRadius: "50%", border: \`2px dashed \${currentBeat.color}66\` }} />
              <div style={{ width: "76px", height: "76px", borderRadius: "50%", background: \`radial-gradient(circle, rgba(213,255,64,0.15) 0%, \${currentBeat.color} 100%)\`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "36px" }}>
                <motion.span animate={{ y: [-2, 2, -2], rotate: [-4, 4, -4] }} transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}>{currentBeat.emoji}</motion.span>
              </div>
            </div>

            <div>
              <h2 style={{ fontSize: "25px", lineHeight: 1.08, margin: "0 0 6px", fontWeight: 600, color: "#FFFFFF" }}>{currentBeat.headline}</h2>
              <p style={{ fontSize: "12px", fontFamily: "Poppins, sans-serif", color: "#C0C2B8", margin: 0 }}>{currentBeat.sub}</p>
            </div>

            <div style={{ fontFamily: "monospace", fontSize: "9.5px", color: "#C0C2B8", background: "rgba(10,11,14,0.8)", padding: "4px 10px", borderRadius: "100px", border: "1px solid #2A2E3D" }}>
              TIMEFRAME: {currentBeat.start}s - {currentBeat.end}s ({sliceDur.toFixed(1)}s duration)
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Master Reel Footer */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: "monospace", fontSize: "10px", color: "#C0C2B8", borderTop: "1px solid #2A2E3D", paddingTop: "8px" }}>
          <span>${totalSec}s FULL VIDEO REEL</span>
          <span style={{ color: theme.accent, fontWeight: 700 }}>BEAT {activeBeatIndex + 1} OF ${numBeats}</span>
        </div>
      </div>
    </div>
  );
}
`;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  cachedTokens?: number;
  totalTokens: number;
  estimated?: boolean;
}

export function addTokenUsage(
  a?: TokenUsage | null,
  b?: TokenUsage | null
): TokenUsage | undefined {
  if (!a && !b) return undefined;
  if (!a) return b || undefined;
  if (!b) return a;
  return {
    promptTokens: (a.promptTokens || 0) + (b.promptTokens || 0),
    completionTokens: (a.completionTokens || 0) + (b.completionTokens || 0),
    cachedTokens: (a.cachedTokens || 0) + (b.cachedTokens || 0),
    totalTokens: (a.totalTokens || 0) + (b.totalTokens || 0),
    estimated: Boolean(a.estimated || b.estimated),
  };
}

export async function readGenerationResponse(response: Response, stage: string) {
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    // No JSON error body = the request never reached the route handler —
    // the API server is down or crashed on startup (e.g. after a code edit).
    if (!payload?.error && response.status >= 500) {
      throw new Error(`${stage} failed: the API server isn't responding properly (HTTP ${response.status}). Restart the server (npm run server) and check its console for a startup error, then retry.`);
    }
    throw new Error(payload?.error || `${stage} request failed (HTTP ${response.status}). Please retry.`);
  }
  return payload;
}

/**
 * Executes a long-running generation endpoint (/api/generate or /api/code)
 * using the server's async job + polling protocol (?async=1 -> 202 + jobId ->
 * GET /api/edits/jobs/:jobId) so requests never hit Cloudflare's 100s HTTP 524
 * origin timeout when accessed over a domain.
 */
export interface GenerationPollingOptions {
  onJobCreated?: (jobId: string) => void;
  resumeJobId?: string;
}

export async function fetchGenerationWithPolling(
  url: string,
  init: RequestInit,
  stage: string,
  pollBaseUrl = "/api/edits/jobs",
  onProgress?: (info: { stage?: string; progressText?: string; elapsedMs?: number }) => void,
  options?: GenerationPollingOptions
) {
  const resolvedUrl = url.startsWith("http") ? url : getApiUrl(url);
  const resolvedPollBaseUrl = pollBaseUrl.startsWith("http") ? pollBaseUrl : getApiUrl(pollBaseUrl);
  const asyncUrl = resolvedUrl.includes("?") ? `${resolvedUrl}&async=1` : `${resolvedUrl}?async=1`;
  const headers = new Headers(init.headers || {});
  headers.set("x-async-job", "1");

  // Resume the same silent reel after a lost connection or tab reload.
  let resumeKey = "";
  let savedJob = options?.resumeJobId || "";
  if (!savedJob && url === "/api/generate" && typeof init.body === "string") {
    try {
      const parsedBody = JSON.parse(init.body);
      if (parsedBody?.chainSilentAnimation) {
        const input = new TextEncoder().encode(JSON.stringify([headers.get("x-user-id"), init.body]));
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
        resumeKey = "zeroedits-job-" + Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
        savedJob = sessionStorage.getItem(resumeKey) || "";
      }
    } catch { /* Storage or JSON parse may be unavailable. */ }
  }
  const remember = (id: string) => {
    try {
      if (resumeKey && id) sessionStorage.setItem(resumeKey, id);
      else if (resumeKey) sessionStorage.removeItem(resumeKey);
    } catch { /* Polling also works without session storage. */ }
  };
  let jobId = savedJob;
  if (!jobId) {
    let response = await fetch(asyncUrl, { ...init, headers });
    let rawText = await response.text().catch(() => "");
    let initialPayload: any = null;
    try { initialPayload = rawText ? JSON.parse(rawText) : null; } catch { initialPayload = null; }

    // Retry once automatically on transient 500/502/503/504 proxy hiccups with no JSON error body
    if (!response.ok && !initialPayload?.error && [500, 502, 503, 504].includes(response.status)) {
      await new Promise((r) => setTimeout(r, 1500));
      response = await fetch(asyncUrl, { ...init, headers });
      rawText = await response.text().catch(() => "");
      try { initialPayload = rawText ? JSON.parse(rawText) : null; } catch { initialPayload = null; }
    }

    // Synchronous fallback if an older server or proxy returned a direct result
    if (response.status !== 202 || !initialPayload?.async || !initialPayload?.jobId) {
      if (!response.ok || !initialPayload?.success) {
        if (!initialPayload?.error && response.status >= 500) {
          const detail = rawText.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
          throw new Error(
            `${stage} failed (HTTP ${response.status})${detail ? `: ${detail}` : ": the API server did not return a JSON response. Please retry."}`
          );
        }
        throw new Error(initialPayload?.error || `${stage} request failed (HTTP ${response.status}). Please retry.`);
      }
      return initialPayload;
    }

    jobId = initialPayload.jobId;
    remember(jobId);
    try {
      options?.onJobCreated?.(jobId);
    } catch {}
  } else {
    try {
      options?.onJobCreated?.(jobId);
    } catch {}
  }
  const maxWaitMs = 30 * 60 * 1000;
  const startedAt = Date.now();
  let consecutivePollErrors = 0;
  let consecutiveNotFound = 0;

  while (Date.now() - startedAt < maxWaitMs) {
    if (init.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    const isHidden = typeof document !== "undefined" && document.hidden;
    const pollDelayMs = isHidden
      ? 3500
      : consecutivePollErrors > 0
      ? Math.min(4000, 1500 + consecutivePollErrors * 400)
      : 1500;
    await new Promise((resolve) => setTimeout(resolve, pollDelayMs));
    if (init.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    let pollRes: Response;
    let pollJson: any = null;
    try {
      pollRes = await fetch(`${resolvedPollBaseUrl}/${encodeURIComponent(jobId)}`, {
        method: "GET",
        cache: "no-store",
        signal: init.signal,
      });
      pollJson = await pollRes.json().catch(() => null);
    } catch (netErr: any) {
      if (netErr?.name === "AbortError" || init.signal?.aborted) {
        throw netErr;
      }
      // Mobile browsers suspend sockets while the tab/app is backgrounded — do not penalize backgrounded tabs!
      if (typeof document !== "undefined" && document.hidden) {
        await new Promise<void>((resolve) => {
          const onVis = () => {
            if (!document.hidden) {
              document.removeEventListener("visibilitychange", onVis);
              clearTimeout(fallbackTimer);
              resolve();
            }
          };
          const fallbackTimer = setTimeout(() => {
            document.removeEventListener("visibilitychange", onVis);
            resolve();
          }, 5000);
          document.addEventListener("visibilitychange", onVis);
        });
        consecutivePollErrors = 0;
        continue;
      }
      consecutivePollErrors += 1;
      if (consecutivePollErrors >= 30) {
        throw new Error(`${stage} failed: lost connection while waiting for result. Please retry.`);
      }
      continue;
    }

    if (!pollRes.ok || !pollJson?.success) {
      // 404 can briefly happen right after handoff across instances/R2; retry 3 times before giving up
      if (pollRes.status === 404) {
        consecutiveNotFound += 1;
        if (consecutiveNotFound >= 4) {
          remember("");
          throw new Error(`${stage} failed: the server restarted or the job expired. Please retry.`);
        }
        continue;
      }
      consecutivePollErrors += 1;
      if (consecutivePollErrors >= 24) {
        throw new Error(pollJson?.error || `${stage} polling failed (HTTP ${pollRes.status}). Please retry.`);
      }
      continue;
    }

    consecutivePollErrors = 0;
    consecutiveNotFound = 0;

    if (pollJson.status === "running") {
      onProgress?.({
        stage: pollJson.stage,
        progressText: pollJson.progressText || "",
        elapsedMs: typeof pollJson.elapsedMs === "number" ? pollJson.elapsedMs : Date.now() - startedAt,
      });
      continue;
    }

    remember("");
    const finalPayload = pollJson.result;
    const finalStatus = Number(pollJson.httpStatus) || (pollJson.status === "completed" ? 200 : 500);
    if (pollJson.status === "failed" || finalStatus >= 400 || !finalPayload?.success) {
      throw new Error(
        finalPayload?.error ||
          pollJson.error ||
          `${stage} request failed (HTTP ${finalStatus}). Please retry.`
      );
    }

    return finalPayload;
  }

  throw new Error(`${stage} is still awaiting a result. Please retry.`);
}

