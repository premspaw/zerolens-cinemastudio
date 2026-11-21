import type { ChatMessageItem } from "./types";
import { generateBeats } from "./types";

export const REMOVED_SHOWCASE_IDS = new Set([
  "reel-procedural-dusk",
  "reel-2",
  "reel-3",
  "reel-4",
]);

export const SHOWCASE_REELS: ChatMessageItem[] = [
  {
    id: "reel-1",
    role: "assistant",
    topic: "Now Edit Reels with AI",
    text: "Zeroedits ready. 6 studio scenes planned with movable paper cards — 9:16, script-locked, ready for export.",
    beats: generateBeats("Now Edit Reels with AI", "15s"),
    format: "paperCard",
    timing: "15s",
    voice: "EN-IN",
    generationStatus: "ready",
  },
];

