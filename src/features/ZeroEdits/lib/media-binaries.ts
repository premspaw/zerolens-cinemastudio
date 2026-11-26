import fs from "fs";
import path from "path";

function findOnPath(command: "ffmpeg" | "ffprobe"): string | null {
  const names = process.platform === "win32" ? [`${command}.exe`, command] : [command];
  const pathEntries = (process.env.PATH || "")
    .split(path.delimiter)
    .map((entry) => entry.trim().replace(/^"|"$/g, ""))
    .filter(Boolean);

  for (const directory of pathEntries) {
    for (const name of names) {
      const candidate = path.join(directory, name);
      if (fs.existsSync(candidate)) return candidate;
    }
  }

  return null;
}

import { createRequire } from "module";

const requireCjs = typeof import.meta?.url === "string" ? createRequire(import.meta.url) : null;

function findBundledStaticBinary(command: "ffmpeg" | "ffprobe"): string | null {
  try {
    if (!requireCjs) return null;
    if (command === "ffmpeg") {
      const p = requireCjs("ffmpeg-static");
      return typeof p === "string" && fs.existsSync(p) ? p : null;
    }
    const mod = requireCjs("ffprobe-static");
    const p = typeof mod === "string" ? mod : mod?.path;
    return typeof p === "string" && fs.existsSync(p) ? p : null;
  } catch {
    return null;
  }
}

export function getFfmpegPath(): string {
  return findOnPath("ffmpeg") || findBundledStaticBinary("ffmpeg") || "ffmpeg";
}

export function getFfprobePath(): string {
  return findOnPath("ffprobe") || findBundledStaticBinary("ffprobe") || "ffprobe";
}
