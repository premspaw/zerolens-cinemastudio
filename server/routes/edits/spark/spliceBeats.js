/**
 * Splices an updated BEATS array into an existing Spark/Pipeline A TSX code component.
 * Preserves the Hook (Scene 1) and all untouched scenes, updating only the recreated scene's
 * seconds, headline, script, and visual parameters in milliseconds without requiring an LLM full-reel re-synthesis.
 */
export function spliceSparkCodeBeats(code, nextBeats) {
  if (!code || typeof code !== 'string') return code || '';
  if (!Array.isArray(nextBeats) || nextBeats.length === 0) return code;

  // Match const BEATS = [ or BEATS = [ or BEATS: any[] = [
  const match = code.match(/(?:(?:const|let|var)\s+)?BEATS(?:\s*:\s*[^=]+)?\s*=\s*\[/);
  if (!match || typeof match.index !== 'number') {
    return code;
  }

  const openBracketIdx = match.index + match[0].length - 1;
  let depth = 0;
  let inString = null;
  let escape = false;
  let closeBracketIdx = -1;

  for (let i = openBracketIdx; i < code.length; i++) {
    const char = code[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (char === '\\') {
      escape = true;
      continue;
    }
    if (inString) {
      if (char === inString) {
        inString = null;
      }
      continue;
    }
    if (char === '"' || char === "'" || char === '`') {
      inString = char;
      continue;
    }
    if (char === '[') {
      depth++;
    } else if (char === ']') {
      depth--;
      if (depth === 0) {
        closeBracketIdx = i;
        break;
      }
    }
  }

  if (closeBracketIdx === -1) return code;

  const serialized = JSON.stringify(
    nextBeats.map((b, idx) => ({
      ...b,
      id: b.id || idx + 1,
      label: b.label || `Scene ${idx + 1}`,
      start: typeof b.start === 'number' ? b.start : 0,
      end: typeof b.end === 'number' ? b.end : (b.start || 0) + 3,
      durNum:
        typeof b.durNum === 'number'
          ? b.durNum
          : Math.max(0.5, +((b.end || 3) - (b.start || 0)).toFixed(2)),
      duration: b.duration || `${(b.durNum || 3).toFixed(1)}s`,
      headline: b.headline ?? `SCENE ${idx + 1}`,
      script: b.script ?? '',
      visualDesc: b.visualDesc || '',
      motion: b.motion || '',
      camera: b.camera || 'static-lock',
      palettePreset: b.palettePreset || 'morning_pastoral',
      ...(b.paletteTokens ? { paletteTokens: b.paletteTokens } : {}),
      castIds: Array.isArray(b.castIds) ? b.castIds : [],
      cameraFraming: b.cameraFraming || 'Wide',
      heroKey: b.heroKey || '',
      world: b.world || '',
      props: Array.isArray(b.props) ? b.props : [],
      motionBeats: Array.isArray(b.motionBeats) ? b.motionBeats : [],
      transition: b.transition || 'cross-dissolve',
    })),
    null,
    2
  );

  let updated = code.slice(0, openBracketIdx) + serialized + code.slice(closeBracketIdx + 1);

  // Update TOTAL_DURATION if defined in code
  const maxEnd = Math.max(...nextBeats.map((b) => (typeof b.end === 'number' ? b.end : 0)), 15);
  updated = updated.replace(
    /(const\s+TOTAL_DURATION\s*=\s*)\d+(\.\d+)?/g,
    `$1${maxEnd}`
  );

  return updated;
}

