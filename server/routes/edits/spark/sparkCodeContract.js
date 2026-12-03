// ─────────────────────────────────────────────────────────────────────────────
// SPARK CODE CONTRACT — validation + deterministic repair for LLM TSX.
// Every Spark template's generated code must pass this before preview/render:
// default-exported GeneratedReel, currentTime-driven, no timers/random/network.
// ─────────────────────────────────────────────────────────────────────────────
import ts from 'typescript';
import { validateClayReelHtml } from '../../clayPipelineRenderer.js';
import { validateToon3dSpec } from '../templates/toon3d/toon3dFallback.js';

export function stripTechnicalHudFromSparkCode(code = '') {
  const src = String(code || '');
  if (!src) return src;
  // Remove technical/debug HUD text inside JSX/SVG text nodes while preserving valid JSX syntax
  const hudTokenRx = />([^<>{}]*\b(?:FBM(?:\s*[×x*]\s*\d+)?|mulberry32|ORGANIC\s+SURFACE|PARALLAX\s*\d*(?:\.\d+)?x?|60\s*FPS|30\s*FPS|SEED\s*\/\/|TELEMETRY|0\d\s*\/\s*(?:HOOK|SCENE|BEAT|PHASE)|SCENE\s*0\d|CLAY\s*3D\s*STOP[\s-]*MOTION|PROCEDURAL\s*GENERATIVE|PAPER[\s-]*CUT\s*DIORAMA)\b[^<>{}]*)</gi;
  const cleaned = src.replace(hudTokenRx, '><');
  return sparkCodeSyntaxError(cleaned) ? src : cleaned;
}

export function sparkCodeContractError(code = '') {
  const src = String(code || '');
  if (!src.trim()) return 'Empty code returned';
  if (/^\s*<!doctype\s+html/i.test(src) || /^\s*<html[\s>]/i.test(src) || /<script\s+id=["']storyboard["']/i.test(src)) {
    if (/data-z8-nitrogen=["']1["']/.test(src) || (/window\.renderAt\s*=/.test(src) && /<canvas[^>]+id=["']c["']/.test(src))) {
      if (!/window\.renderFrame\s*=/.test(src) && !/window\.renderAt\s*=/.test(src)) {
        return 'Z8 Nitrogen HTML must expose window.renderAt(t) / window.renderFrame(t)';
      }
      if (/\bMath\.random\s*\(|\bfetch\s*\(|\bXMLHttpRequest\b|\blocalStorage\b/.test(src)) {
        return 'Z8 Nitrogen HTML must be deterministic and network-free';
      }
      return null;
    }
    if (/@toon3d\/toonkit/.test(src)) {
      const m = src.match(/<script\s+id=["']storyboard["'][^>]*>([\s\S]*?)<\/script>/i);
      if (!m?.[1]) return 'Missing Toon3D storyboard JSON script block';
      try {
        const check = validateToon3dSpec(JSON.parse(m[1]));
        return check.ok ? null : check.errors[0] || 'Invalid Toon3D storyboard spec';
      } catch (e) {
        return `Invalid Toon3D storyboard JSON: ${e.message}`;
      }
    }
    const htmlCheck = validateClayReelHtml(src);
    return htmlCheck.passed ? null : htmlCheck.violations[0] || 'Invalid reel.html contract';
  }
  const hasDefaultExport =
    /\bexport\s+default\s+/.test(src) ||
    /\bmodule\.exports\s*=/.test(src);
  if (!hasDefaultExport) return 'Code must export default function GeneratedReel';
  if (!/currentTime/.test(src)) return 'GeneratedReel must be driven by currentTime';
  const banned = [
    [/\bMath\.random\s*\(/, 'Math.random is not deterministic'],
    [/\bDate\.now\s*\(/, 'Date.now is not deterministic'],
    [/\bperformance\.now\s*\(/, 'performance.now is not deterministic'],
    [/\bsetInterval\s*\(|\bsetTimeout\s*\(/, 'Timers desynchronize from the timeline'],
    [/\brequestAnimationFrame\s*\(/, 'requestAnimationFrame desynchronizes from the timeline'],
    [/\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b/, 'Network access is forbidden in render code'],
    [/\blocalStorage\b|\bsessionStorage\b/, 'localStorage is forbidden in render code'],
    [/@keyframes\b/, 'CSS keyframe animation desynchronizes from the timeline'],
    [/\/\/\s*TODO\b/i, 'Placeholder code is forbidden'],
    [/<img[^>]+src\s*=\s*["']https?:/i, 'External images are forbidden in render code'],
  ];
  for (const [rx, message] of banned) if (rx.test(src)) return message;
  const imports = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
  const allowedImports = new Set(['react', 'lucide-react', 'framer-motion', 'motion', 'motion/react', 'three', './clay-kit', 'clay-kit']);
  const badImport = imports.find((name) => !allowedImports.has(name));
  if (badImport) return `Unsupported import in render code: ${badImport}`;
  return null;
}

export function repairSparkCodeSyntax(code = '') {
  let src = String(code || '').trim();
  if (!src) return src;
  // Never prepend React imports to standalone HTML documents
  if (/^\s*<!doctype\s+html/i.test(src) || /^\s*<html[\s>]/i.test(src) || /<script\s+id=["']storyboard["']/i.test(src)) {
    return src;
  }
  // Repair unescaped single quotes inside single-quoted strings (e.g. 'HE DOESN'T' -> 'HE DOESN\'T')
  src = src.replace(/([a-zA-Z])'([a-zA-Z])/g, (_m, a, b) => a + "\\'" + b);
  // Repair unescaped JS template literal expressions placed inside string quotes in JSX attributes:
  src = src.replace(/\b([a-zA-Z0-9_-]+)=(['"])((?:(?!\2)[\s\S])*?\$\{[^'"]*?\}(?:(?!\2)[\s\S])*?)\2/g, (_m, attr, _q, val) => `${attr}={\`${val}\`}`);
  // Fix premature .map(...).join(...) on point arrays that are subsequently accessed via .map()
  src = src.replace(/\.map\(\s*p\s*=>\s*p\.join\([^)]+\)\s*\)\.join\([^)]+\);/g, ';');
  // If GeneratedReel is defined without `export default`, append `export default GeneratedReel;`
  if (!/\bexport\s+default\s+/.test(src)) {
    if (/\b(?:function|const|let|var)\s+GeneratedReel\b/.test(src)) {
      src = `${src}\nexport default GeneratedReel;`;
    } else if (/\b(?:function|const|let|var)\s+(SparkStoryReel|GeneratedComponent|FullReel)\b/.test(src)) {
      const m = src.match(/\b(?:function|const|let|var)\s+(SparkStoryReel|GeneratedComponent|FullReel)\b/);
      if (m?.[1]) src = `${src}\nexport default ${m[1]};`;
    }
  }
  // If ClayKit components/helpers are used but not imported or declared, prepend import
  const usesClayKit = /\b(ClayDefs|ClayText|PillCaption|ClayCounter|WaveLayer|GroundShadow)\b/.test(src);
  const hasClayImportOrDecl = /\bfrom\s+['"][^'"]*clay-kit['"]|\bfunction\s+ClayDefs\b|\bconst\s+ClayDefs\b/.test(src);
  if (usesClayKit && !hasClayImportOrDecl) {
    src = `import { ClayDefs, ClayText, PillCaption, ClayCounter, WaveLayer, GroundShadow, clamp, easeOutBack, easeInOut, easeOut, prog, fract, rnd, spring, scroll, drift } from './clay-kit';\n${src}`;
  }
  // Guarantee React import if missing
  if (!/\bimport\s+React\b/.test(src)) {
    src = `import React from 'react';\n${src}`;
  }
  return src;
}

export function sparkCodeSyntaxError(code = '') {
  const trimmed = repairSparkCodeSyntax(String(code || '').trim());
  if (!trimmed) return 'Empty code returned';
  const isHtmlDoc = /^\s*<!doctype\s+html/i.test(trimmed) || /^\s*<html[\s>]/i.test(trimmed) || /<script\s+id=["']storyboard["']/i.test(trimmed);
  if (isHtmlDoc) {
    return sparkCodeContractError(trimmed);
  }
  if (!/\bexport\s+default\s+/m.test(trimmed) && !/function\s+GeneratedReel/m.test(trimmed)) {
    return 'Missing export default function GeneratedReel';
  }
  const contractError = sparkCodeContractError(trimmed);
  if (contractError) return contractError;
  try {
    const result = ts.transpileModule(trimmed, {
      compilerOptions: {
        jsx: ts.JsxEmit.React,
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.ESNext,
      },
      reportDiagnostics: true,
    });
    const errors = (result.diagnostics || []).filter(
      (d) => d.category === ts.DiagnosticCategory.Error
    );
    if (errors.length > 0) {
      const first = errors[0];
      const msg = ts.flattenDiagnosticMessageText(first.messageText, '\n');
      let lineInfo = '';
      if (first.file && typeof first.start === 'number') {
        const pos = first.file.getLineAndCharacterOfPosition(first.start);
        lineInfo = ` (line ${pos.line + 1}:${pos.character + 1})`;
      }
      return `TSX syntax error${lineInfo}: ${msg}`;
    }
    return null;
  } catch (err) {
    return err?.message || 'Transpile check failed';
  }
}

/**
 * Lightweight visual-density quality gate for Pipeline A TSX animations.
 * Catches sparse / single-layer stub scenes so POST /api/code can automatically
 * trigger a `high`-thinking retry with explicit 5-layer depth feedback.
 */
export function sparkVisualDensityError(code = '', storyboard = null, format = '') {
  const src = String(code || '').trim();
  if (!src) return 'Generated code is empty';
  // Standalone HTML pipelines (motion3d / toon3d / clayHtml) have their own validators
  if (/^\s*<!doctype\s+html/i.test(src) || /^\s*<html[\s>]/i.test(src) || /<script\s+id=["']storyboard["']/i.test(src)) {
    return null;
  }
  // Canvas / Three.js WebGL scenes draw procedurally via imperative calls
  const usesThreeOrCanvas = /\bwindow\.THREE\b|\bTHREE\.\w+|\bgetContext\s*\(\s*['"](?:2d|webgl2?)['"]\s*\)/.test(src);
  if (usesThreeOrCanvas) {
    const drawCallCount = (src.match(/\b(Mesh|Group|ShaderMaterial|fillRect|stroke|arc|bezierCurveTo|lineTo|beginPath|BufferGeometry)\b/g) || []).length;
    if (drawCallCount < 4) {
      return `Sparse 3D/Canvas scene (only ${drawCallCount} geometry/draw primitives). Build a full 5-layer depth stack with 6-8 visual elements per beat.`;
    }
    return null;
  }

  const svgPrimitives = (src.match(/<(?:path|circle|ellipse|rect|polygon|polyline|line)\b/gi) || []).length;
  const layerGroups = (src.match(/<g\b/gi) || []).length;
  const gradientDefs = (src.match(/<(?:linearGradient|radialGradient)\b/gi) || []).length;
  const htmlLayoutDivs = (src.match(/<(?:div|section|article|header|footer|h1|h2|p|span)\b/gi) || []).length;
  const beats = Array.isArray(storyboard?.beats) ? storyboard.beats : [];

  // Editorial / newsroom / minimal templates can compose crisp typographic HTML/CSS + clean SVG lines/icons
  const isCleanEditorialFormat =
    format === 'newsroom' ||
    format === 'vox' ||
    format === 'appleKeynote' ||
    format === 'chalkboard' ||
    format === 'universalExplainer' ||
    format === 'minimal' ||
    format === 'paperCard' ||
    Boolean(storyboard?.customStyleMode && /\b(newsroom|vox|apple|keynote|chalkboard|newspaper|broadsheet|no\s+decorative)\b/i.test(`${storyboard?.title || ''} ${storyboard?.customStyle?.artDirection || ''}`));

  if (!isCleanEditorialFormat && svgPrimitives < 10) {
    return `Sparse single-layer visual (only ${svgPrimitives} SVG primitives). Render a 5-layer depth stack (sky+halo, ghosted far backdrop, detailed midground set pieces, cast+props, foreground framing) with 6-8 visual elements per beat.`;
  }
  if (isCleanEditorialFormat && svgPrimitives + htmlLayoutDivs < 8) {
    return `Sparse editorial layout. Render structured newspaper columns, masthead rules, cards, icons, and connecting arrows.`;
  }
  if (!isCleanEditorialFormat && layerGroups < 3 && gradientDefs < 2) {
    return `Insufficient visual depth layering (${layerGroups} <g> groups, ${gradientDefs} gradients). Construct distinct background, far backdrop, midground, cast/prop, and foreground layers.`;
  }
  if (beats.length > 1) {
    // Strip the standard BEATS.findIndex(b => currentTime >= b.start ...) lookup line before checking scene dispatch
    // so a single-frame component that only reads `BEATS[activeIdx].headline` NEVER sneaks past this gate!
    const srcWithoutBeatLookup = src.replace(/findIndex\s*\([^)]*currentTime[^)]*\)/g, '');
    const caseMatches = srcWithoutBeatLookup.match(/\bcase\s+(?:\d+|['"][^'"]+['"])\s*:/g) || [];
    const eqMatches =
      srcWithoutBeatLookup.match(
        /\b(?:activeIdx|beatIndex|sceneIndex|shotIndex|actIndex|currentBeatIndex|[\w.]*(?:layout|archetype|heroKey|sceneType))\s*===\s*(?:\d+|['"][^'"]+['"])/g
      ) || [];
    const rangeMatches =
      srcWithoutBeatLookup.match(/\b(?:activeIdx|beatIndex|sceneIndex|shotIndex)\s*(?:<|<=|>|>=)\s*\d+/g) || [];
    const namedSceneDefs = new Set(
      (srcWithoutBeatLookup.match(/\b(?:function|const)\s+(?:Beat\d+\w*|Scene\d+\w*|Shot\d+\w*|\w+Archetype\w*|\w+Scene)\b/g) || [])
    );
    const hasSceneArrayMap =
      /\b(?:SCENES|BEAT_SCENES|SCENE_RENDERERS|SHOT_RENDERERS|ARCHETYPES)\s*=\s*\[/.test(srcWithoutBeatLookup) &&
      /\b(?:SCENES|BEAT_SCENES|SCENE_RENDERERS|SHOT_RENDERERS|ARCHETYPES)\s*\[/.test(srcWithoutBeatLookup);

    const distinctBranchScore = Math.max(
      caseMatches.length,
      eqMatches.length + rangeMatches.length,
      namedSceneDefs.size,
      hasSceneArrayMap ? 5 : 0
    );
    const minRequiredBranches = beats.length <= 4 ? Math.max(2, beats.length - 1) : Math.min(5, Math.max(3, Math.ceil(beats.length * 0.4)));
    if (distinctBranchScore < minRequiredBranches) {
      return `Single-frame / single-card repetition detected across ${beats.length} beats (found only ${distinctBranchScore} distinct scene branches, need >= ${minRequiredBranches}). Do NOT render one persistent card or static frame across all beats — implement distinct per-beat scene compositions/archetypes via switch(activeIdx) or switch(activeBeat.layout)!`;
    }
  }
  if (format === 'fable_cutout_story') {
    const hasLightHairlineOutline = /#(?:dcdad2|e[0-9a-f]e[0-9a-f][d-f][0-9a-f]|eae8e0|f[0-5][f0-5][0-9a-f][e-f][0-9a-f]|e5e3db|e2e0d8)/i.test(src) || /stroke\s*[:=]\s*["'{][^"'}]*#[d-f][0-9a-f][d-f][0-9a-f][c-f][0-9a-f]/i.test(src);
    if (!hasLightHairlineOutline && svgPrimitives < 24) {
      return 'Fable cutout story missing crisp light hairline outlines (#DCDAD2-#EAE8E0) and layered cutout cast density.';
    }
  }
  return null;
}
