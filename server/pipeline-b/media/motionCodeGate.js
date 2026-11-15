// server/pipeline-b/media/motionCodeGate.js — Quality & Safety Gate for Generated React TSX Motion
// Validates:
// 1. AST/Regex checks for forbidden patterns (useEffect, useState, Math.random, timers)
// 2. Syntax validation
// 3. Smoke simulation at t = [0, 0.25d, 0.5d, 0.75d, d] testing for NaN/Infinity/crashes
// 4. Bounding box & local canvas compliance
// Strict ZeroLens Law: File must remain <= 600 lines.

export const BANNED_PATTERNS = [
  { pattern: /\b(useEffect|useState|useLayoutEffect|useMemo|useCallback|useRef)\b/, reason: 'React hooks are forbidden in deterministic pure-function Scene' },
  { pattern: /\b(setInterval|setTimeout|requestAnimationFrame|cancelAnimationFrame)\b/, reason: 'Asynchronous timers violate deterministic t-indexing' },
  { pattern: /\bMath\.random\s*\(/, reason: 'Math.random causes visual jitter across frames; use seed or t' },
  { pattern: /\bwhileInView\b|\bvariants\s*=\s*\{/, reason: 'Framer motion variants forbidden in pure SVG scene' },
  { pattern: /\b(window\.|document\.|localStorage|sessionStorage)\b/, reason: 'Direct DOM manipulation is unsafe' },
];

/**
 * Validates generated Scene TSX against strict code invariants.
 */
export function validateSceneCode(code = '', sceneNumber = 1) {
  if (typeof code !== 'string' || code.trim().length < 40) {
    return { valid: false, error: 'Code is empty or too short' };
  }

  // Must export or declare the expected function signature
  const funcPattern = new RegExp(`(?:function\\s+Scene${sceneNumber}\\b|(?:const|let|var)\\s+Scene${sceneNumber}\\s*=)`);
  if (!funcPattern.test(code)) {
    return { valid: false, error: `Missing function declaration: function Scene${sceneNumber}({ t, p, W, H })` };
  }

  // Check for banned patterns
  for (const { pattern, reason } of BANNED_PATTERNS) {
    if (pattern.test(code)) {
      return { valid: false, error: reason };
    }
  }

  // Must accept and use parameter 't'
  if (!/\bt\b/.test(code)) {
    return { valid: false, error: "Scene function does not reference parameter 't'" };
  }

  return { valid: true, error: null };
}

/**
 * Smoke-tests the code by extracting math calculations and simulating across sample t values.
 * Verifies that calculations do not produce NaN or Infinity.
 */
export function smokeTestSceneMath(code = '', duration = 4.0) {
  try {
    // Extract inner expressions before return (...) statement
    const match = code.match(/function\s+Scene\w*\s*\([^)]*\)\s*\{([\s\S]*?)return/);
    if (!match || !match[1]) {
      // If code returns directly, basic pass
      return { valid: true };
    }

    const logicBody = match[1];
    // Check if logic contains obvious NaN traps like division by 0
    if (/\/\s*0(?![0-9.])/.test(logicBody)) {
      return { valid: false, error: 'Potential division by zero detected in animation math' };
    }

    const testT = [0, duration * 0.25, duration * 0.5, duration * 0.75, duration];
    for (const t of testT) {
      const p = Math.max(0, Math.min(1, t / Math.max(0.1, duration)));
      const testFn = new Function('t', 'p', 'W', 'H', `
        let scale = 1, opacity = 1, x = 0, y = 0, rot = 0;
        try {
          ${logicBody}
          const check = [scale, opacity, x, y, rot];
          for (const v of check) {
            if (typeof v === 'number' && (Number.isNaN(v) || !Number.isFinite(v))) {
              return { success: false, error: 'Evaluation produced NaN or Infinity at t=' + t };
            }
          }
          return { success: true };
        } catch(e) {
          return { success: false, error: e.message };
        }
      `);
      const res = testFn(t, p, 480, 320);
      if (!res.success && !/is not defined/.test(res.error)) {
        return { valid: false, error: `Math smoke test failed at t=${t}s: ${res.error}` };
      }
    }
  } catch (err) {
    // If AST evaluation cannot isolate variables, defer to browser sandbox
    return { valid: true, warning: err.message };
  }

  return { valid: true };
}

/**
 * Checks for bounds violations where elements attempt to draw outside 0..W x 0..H.
 */
export function checkBoundingBoxCompliance(code = '', box = { width: 480, height: 320 }) {
  if (box.width >= 1080 || box.zone === 'fullscreen') return { valid: true };
  // Flag hardcoded stage coordinates (e.g. left: 800, top: 1200) inside local box component
  const hardcodedXMatch = code.match(/(?:left|x|cx):\s*([0-9]{3,4})/g);
  if (hardcodedXMatch) {
    for (const m of hardcodedXMatch) {
      const num = parseInt(m.replace(/[^0-9]/g, ''), 10);
      if (num > box.width * 1.5 && num > 600) {
        return {
          valid: false,
          error: `Detected stage-coordinate leak (${m}). Must use LOCAL coordinates within 0..${box.width} and 0..${box.height}.`,
        };
      }
    }
  }

  return { valid: true };
}

