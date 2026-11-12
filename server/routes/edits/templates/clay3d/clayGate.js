// ─────────────────────────────────────────────────────────────────────────────
// Clay 3D pipeline — quality gate for Spark-generated clay code.
// Rejects only the true failure mode (one static hero for the whole reel).
// Every legitimate per-beat dispatch style is accepted — bespoke LLM scenes
// are never discarded for the generic template when they do switch per beat.
// ─────────────────────────────────────────────────────────────────────────────

export function sparkClayRichnessError(code = '', storyboard = null) {
  if (!code) return 'Clay code is empty';
  if (!/viewBox=/.test(code)) return 'Clay code must render a single root SVG with a viewBox';
  if (!/easeOutBack/.test(code) || !/squash/i.test(code)) return 'Clay code must use easeOutBack entrances with squash-and-stretch';
  if (!/blink|eyeBlink/i.test(code)) return 'Clay hero must have a living hold (blinking/breathing), not a static shape';
  const beats = storyboard?.beats || storyboard?.scenes?.map((s) => ({ heroKey: s?.hero?.heroKey || s?.hero?.object })) || [];
  const distinctHeroes = [...new Set(beats.map((b) => b?.heroKey).filter(Boolean))];
  if (beats.length > 1) {
    // The scene must actually CHANGE per beat. Accept every legitimate
    // dispatch style a strong model uses — switch on heroKey/activeIdx,
    // renderer maps, per-beat conditionals, indexed scene components — and
    // reject only code with NO per-beat selection at all (one static hero
    // for the whole reel). Merely embedding the BEATS JSON does not count:
    // a non-constant beat index must drive the rendering.
    const dispatchRx =
      /switch\s*\(\s*[\w.]*[Hh]ero[Kk]ey|switch\s*\(\s*(activeIdx|activeBeat|beatIndex|sceneIndex|currentBeat)|switch\s*\(\s*activeBeat\.|heroRenderers?\s*\[|HEROES\s*\[|scenes?\s*\[\s*(activeIdx|activeBeat|beatIndex)\s*\]|renderers?\s*\[\s*(activeIdx|activeBeat|beatIndex)\s*\]|activeIdx\s*===|activeBeat\.heroKey\s*===|beatIndex\s*===|sceneIndex\s*===|activeBeat\s*\?|activeIdx\s*\?/;
    if (!dispatchRx.test(code)) {
      return 'Clay code never dispatches on the active beat/hero — one static hero would play for the whole reel. Dispatch per beat (switch on heroKey/activeIdx or a hero renderer map)';
    }
  }
  if (distinctHeroes.length > 1) {
    const heroCaseHits = distinctHeroes.filter((k) => new RegExp(`case\\s+['"]${k}['"]|['"]${k}['"]\\s*:`).test(code)).length;
    const idxCaseHits = (code.match(/case\s+\d+\s*:/g) || []).length;
    const conditionalHits = (code.match(/activeIdx\s*===|activeBeat\.heroKey\s*===|beatIndex\s*===|sceneIndex\s*===/g) || []).length;
    const mapHits = /heroRenderers?\s*\[|HEROES\s*\[|renderers?\s*\[/.test(code) ? 2 : 0;
    if (heroCaseHits < 2 && idxCaseHits < 2 && conditionalHits < 1 && mapHits < 2) {
      return `Clay code draws fewer than 2 of the ${distinctHeroes.length} distinct storyboard heroes (${distinctHeroes.join(', ')})`;
    }
  } else if (beats.length > 1 && !(/heroKey/.test(code) || /switch\s*\(/.test(code) || /activeIdx/.test(code))) {
    return 'Clay code must select the active beat (activeIdx/switch/heroKey), not render one static scene';
  }
  return null;
}

// True when the code genuinely selects and renders different visual scenes per beat from currentTime —
// i.e. it is a real multi-beat animation even if it misses a richness nicety.
export function clayHasBeatSelection(code = '') {
  const hasTimeline = /findIndex\s*\(/.test(code) && /currentTime/.test(code) && /(activeIdx|activeBeat|beatIndex|sceneIndex|currentBeat)/.test(code);
  if (!hasTimeline) return false;
  const dispatchRx =
    /switch\s*\(\s*[\w.]*[Hh]ero[Kk]ey|switch\s*\(\s*(activeIdx|activeBeat|beatIndex|sceneIndex|currentBeat)|switch\s*\(\s*activeBeat\.|heroRenderers?\s*\[|HEROES\s*\[|scenes?\s*\[\s*(activeIdx|activeBeat|beatIndex)\s*\]|renderers?\s*\[\s*(activeIdx|activeBeat|beatIndex)\s*\]|activeIdx\s*===|activeBeat\.heroKey\s*===|beatIndex\s*===|sceneIndex\s*===|activeIdx\s*%\s*\d+/;
  return dispatchRx.test(code);
}
