// Only intercept complete cleanup commands. Leave timed, negative and mixed edits to the agent.
export function cleanupTargets(text: string): string[] | null {
  const command = text.trim().toLowerCase().replace(/\s+/g, " ")
    .match(/^(?:(?:can|could) you )?(?:please )?(?:remove|cut|trim|delete|clean up|take out|tighten) (?:out )?(.+)$/);
  if (!command) return null;
  const targets = new Set<string>();
  const list = command[1].replace(/[.!?]+$/, "").replace(/ (only|cleanly)$/, "");
  for (const part of list.split(/, ?(?:and )?| and | or | & /)) {
    const item = part.replace(/^(?:(?:all|the|my|only|remaining) )+/, "");
    if (/^(?:fillers?|filler words?|u+h+m*s?|u+m+s?)$/.test(item)) targets.add("filler");
    else if (/^(?:silent pauses?|pauses?|silences?|dead air)$/.test(item)) targets.add("silence");
    else if (/^(?:double|repeated) words?$/.test(item)) targets.add("double_word");
    else if (/^retakes?$/.test(item)) targets.add("retake");
    else return null;
  }
  return [...targets];
}

// Derive pending work from the current clips so Undo and Redo need no separate cut history.
export function pendingCuts<T extends {start: number; end: number}>(
  cuts: T[], clips: {enabled: boolean; rawStart: number; rawEnd: number}[]
): T[] {
  return cuts.filter(cut => clips.some(clip => clip.enabled &&
    Math.min(cut.end, clip.rawEnd) - Math.max(cut.start, clip.rawStart) > 0.001));
}
