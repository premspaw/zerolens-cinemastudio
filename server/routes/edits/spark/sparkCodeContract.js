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
