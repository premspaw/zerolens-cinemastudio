// server/routes/edits/subrouters/editTableHtmlOverlays.js
// AI Beat-Matched Transparent HTML/SVG Overlay Generator (video-use + Z Animator patterns).
// Reads the speaker's actual spoken transcript, chooses the best teaching moments, and authors
// custom transparent HTML/SVG/CSS overlays (Minimal Educational, Chalkboard Diagram, or AI Illustrated Visual)
// driven deterministically by playhead time via postMessage.
// Strict ZeroLens Law: File must remain <= 600 lines.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { callUnifiedDirectorLLM } from '../shared/llm.js';
import { extractJsonObject } from '../shared/llmParsers.js';
import { generateSceneImageNanoBanana } from '../shared/imageEngine.js';

export const OVERLAY_TEMPLATES = {
  minimal_edu: {
    id: 'minimal_edu',
    name: 'Paper Card',
    styleGuide:
      'ZeroLens Universal Paper Card editorial aesthetic (universal-reel-skill): warm ivory archival paper card (#FFFEFB with subtle faint grid rgba(20,20,19,0.05), 1.5px solid rgba(20,20,19,0.14), rounded 18px, warm paper shadow, slight -0.6deg tilt, ink #141413, Georgia/Instrument Serif display headline) with signal orange (#E4491B at 32% opacity) highlighter sweep behind ONE key spoken word, cobalt (#2563EB) secondary accent, and a semantic animated ink SVG component chosen from the spoken line (counting stat card, growing bar/line chart, ticking checklist, or hand-drawn ink flow diagram). NEVER use dark neon glass for Paper Card.',
  },
  chalkboard_edu: {
    id: 'chalkboard_edu',
    name: 'Manim Studio',
    styleGuide:
      '3Blue1Brown Manim Community Edition aesthetic (manim-video skill): deep #1C1C1C translucent blackboard canvas (rgba(24,26,32,0.94), subtle border rgba(88,196,221,0.32)), opacity-layered coordinate axes/grid (0.18), classic Manim palette (#58C4DD BLUE primary, #83C167 GREEN secondary, #F7D046 YELLOW accent, crisp monospace labels), geometry-before-algebra smooth Create/Write stroke draw-on curves, vectors, geometric shapes, and step-by-step concept transformations.',
  },
  illustrated_card: {
    id: 'illustrated_card',
    name: 'Story Art',
    styleGuide:
      'ZeroLens Story Art Editorial Card: sleek floating picture-in-picture visual card with bespoke generated illustration matching the exact spoken concept, subtle Ken Burns zoom, and crisp headline pill.',
  },
};

function buildTimedTranscript(words = []) {
  const clean = (Array.isArray(words) ? words : [])
    .map((w) => ({
      word: String(w?.word || w?.text || '').trim(),
      start: Number(w?.editStart ?? w?.start ?? 0),
      end: Number(w?.editEnd ?? w?.end ?? 0),
    }))
    .filter((w) => w.word && Number.isFinite(w.start));

  const lines = [];
  let cur = [];
  for (let i = 0; i < clean.length; i++) {
    const w = clean[i];
    const prev = cur[cur.length - 1];
    const gap = prev ? w.start - prev.end : 0;
    if (cur.length > 0 && (gap >= 0.45 || cur.length >= 10 || /[.?!]$/.test(prev.word))) {
      lines.push(
        `[${cur[0].start.toFixed(1)}s-${cur[cur.length - 1].end.toFixed(1)}s] ${cur.map((x) => x.word).join(' ')}`
      );
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length > 0) {
    lines.push(
      `[${cur[0].start.toFixed(1)}s-${cur[cur.length - 1].end.toFixed(1)}s] ${cur.map((x) => x.word).join(' ')}`
    );
  }
  return { clean, lines };
}

/**
 * Wraps an AI-authored HTML/SVG fragment in a transparent, seek-safe iframe document.
 * Driven deterministically by `{ type: 'seek', localSec, durationSec }` messages from EditTableStageCanvas.
 */
export function buildSeekableOverlayDoc(innerHtml, placement = 'above_head') {
  const alignCss =
    placement === 'below_chin'
      ? 'align-items:flex-end;padding:12px 14px 22% 14px;'
      : 'align-items:flex-start;padding:14px 14px 12px 14px;';

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    background: transparent !important;
    font-family: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  #stage {
    width: 100%; height: 100%;
    display: flex; justify-content: center; ${alignCss}
  }
  #card-wrap {
    width: 100%; max-width: 310px;
    opacity: var(--enter, 1);
    transform: translateY(calc((1 - var(--enter, 1)) * 12px)) scale(calc(0.94 + var(--enter, 1) * 0.06));
    will-change: transform, opacity;
  }
  .draw-path {
    stroke-dasharray: 420;
    stroke-dashoffset: calc(420 * (1 - var(--draw, 1)));
  }
  .bar-grow {
    transform-origin: bottom center;
    transform: scaleY(var(--draw, 1));
  }
  .step-1 { opacity: var(--s1, 1); transform: translateY(calc((1 - var(--s1, 1)) * 6px)); }
  .step-2 { opacity: var(--s2, 1); transform: translateY(calc((1 - var(--s2, 1)) * 6px)); }
  .step-3 { opacity: var(--s3, 1); transform: translateY(calc((1 - var(--s3, 1)) * 6px)); }
</style>
</head>
<body>
  <div id="stage"><div id="card-wrap">${innerHtml}</div></div>
  <script>
    function applyTime(localSec, dur) {
      var d = Math.max(0.5, Number(dur) || 3.5);
      var t = Math.max(0, Number(localSec) || 0);
      var enter = Math.min(1, t / 0.28);
      var exit = t > d - 0.22 ? Math.max(0, (d - t) / 0.22) : 1;
      var ease = 1 - Math.pow(1 - enter, 3);
      var draw = Math.min(1, Math.max(0, (t - 0.12) / Math.min(1.4, d * 0.55)));
      var drawEase = 1 - Math.pow(1 - draw, 3);
      var r = document.documentElement.style;
      r.setProperty('--enter', (ease * exit).toFixed(4));
      r.setProperty('--draw', drawEase.toFixed(4));
      r.setProperty('--p', Math.min(1, t / d).toFixed(4));
      r.setProperty('--s1', Math.min(1, Math.max(0, (t - 0.12) / 0.25)).toFixed(4));
      r.setProperty('--s2', Math.min(1, Math.max(0, (t - 0.45) / 0.25)).toFixed(4));
      r.setProperty('--s3', Math.min(1, Math.max(0, (t - 0.80) / 0.25)).toFixed(4));
      if (typeof window.__onOverlayTick === 'function') {
        try { window.__onOverlayTick(t, d); } catch (e) {}
      }
    }
    window.addEventListener('message', function(ev) {
      if (ev && ev.data && ev.data.type === 'seek') {
        applyTime(ev.data.localSec, ev.data.durationSec);
      }
    });
    applyTime(0.9, 3.5);
  </script>
</body>
</html>`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildIllustratedCardHtml({ headline, badge, subtext, imageUrl }) {
  return `<div style="border-radius:18px;overflow:hidden;border:1px solid rgba(255,255,255,0.18);background:rgba(15,18,27,0.92);backdrop-filter:blur(12px);box-shadow:0 16px 38px rgba(0,0,0,0.65);">
    <div style="position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;background:#0A0C12;">
      <img src="${escapeHtml(imageUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;transform:scale(calc(1 + var(--p,0.3) * 0.08));" />
      <div style="position:absolute;inset:0;background:linear-gradient(to top, rgba(10,12,18,0.88) 0%, transparent 55%);"></div>
      <div style="position:absolute;top:8px;left:8px;background:#D5FF40;color:#0A0B0E;font-weight:900;font-size:10px;padding:2px 7px;border-radius:6px;letter-spacing:0.05em;">${escapeHtml(badge || 'VISUAL')}</div>
    </div>
    <div style="padding:10px 12px;">
      <div style="color:#FFFFFF;font-size:13px;font-weight:800;line-height:1.2;">${escapeHtml(headline)}</div>
      ${subtext ? `<div style="color:#A8AEC0;font-size:10.5px;margin-top:3px;line-height:1.3;">${escapeHtml(subtext)}</div>` : ''}
    </div>
  </div>`;
}

function buildPaperCardFallbackHtml({ headline, badge, steps = [], subtext = '' }) {
  const safeSteps = (Array.isArray(steps) && steps.length ? steps : [subtext || headline]).slice(0, 3);
  const wordsArr = String(headline || 'Key Idea').trim().split(/\s+/);
  const highlightIdx = Math.max(0, wordsArr.length - 1);
  const headlineHtml = wordsArr
    .map((w, idx) =>
      idx === highlightIdx
        ? `<span style="position:relative;display:inline-block;padding:0 4px;"><span style="position:absolute;inset:2px -2px 1px -2px;background:rgba(228,73,27,0.28);border-radius:4px;transform-origin:left center;transform:scaleX(var(--draw,1));"></span><span style="position:relative;">${escapeHtml(w)}</span></span>`
        : escapeHtml(w)
    )
    .join(' ');

  const numMatch = `${headline} ${subtext} ${safeSteps.join(' ')}`.match(/(\d+(?:\.\d+)?\s*(?:%|x|X|k|K|M|s|min)?)/);
  const hasNumber = Boolean(numMatch);

  return `<div style="border-radius:18px;border:1.5px solid rgba(20,20,19,0.16);background:#FFFEFB;background-image:linear-gradient(to right,rgba(20,20,19,0.045) 1px,transparent 1px),linear-gradient(to bottom,rgba(20,20,19,0.045) 1px,transparent 1px);background-size:16px 16px;padding:12px 14px;box-shadow:0 16px 34px -8px rgba(10,12,18,0.55);transform:rotate(-0.6deg);color:#141413;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
      <span style="font-size:9px;font-weight:800;letter-spacing:0.08em;color:#E4491B;background:rgba(228,73,27,0.12);padding:2px 7px;border-radius:999px;text-transform:uppercase;">${escapeHtml(badge || 'KEY NOTE')}</span>
      <svg width="28" height="14" viewBox="0 0 28 14" fill="none"><path class="draw-path" d="M2 11 C8 11, 12 3, 18 6 C22 8, 24 3, 26 2" stroke="#2563EB" stroke-width="2.2" stroke-linecap="round"/></svg>
    </div>
    <div style="font-family:Georgia,'Instrument Serif',serif;color:#141413;font-size:16px;font-weight:700;line-height:1.18;margin-bottom:8px;">${headlineHtml}</div>
    ${
      hasNumber
        ? `<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:10px;background:#F5F1E8;border:1px solid rgba(20,20,19,0.1);border-radius:12px;padding:8px 10px;">
            <div>
              <div style="font-family:Georgia,serif;font-size:22px;font-weight:800;color:#E4491B;line-height:1;">${escapeHtml(numMatch[1])}</div>
              <div style="font-size:10px;color:#57534E;font-weight:600;margin-top:3px;">${escapeHtml(safeSteps[0] || subtext)}</div>
            </div>
            <svg width="72" height="36" viewBox="0 0 72 36" fill="none">
              <rect class="bar-grow" x="4" y="18" width="12" height="16" rx="3" fill="#CBD5E1"/>
              <rect class="bar-grow" x="22" y="12" width="12" height="22" rx="3" fill="#2563EB"/>
              <rect class="bar-grow" x="40" y="6" width="12" height="28" rx="3" fill="#E4491B"/>
              <rect class="bar-grow" x="58" y="2" width="12" height="32" rx="3" fill="#141413"/>
            </svg>
          </div>`
        : `<div style="display:flex;flex-direction:column;gap:5px;">
            ${safeSteps
              .map(
                (st, i) => `<div class="step-${i + 1}" style="display:flex;align-items:center;gap:7px;background:#F5F1E8;border:1px solid rgba(20,20,19,0.09);border-radius:10px;padding:5px 8px;">
                  <span style="width:16px;height:16px;border-radius:5px;background:${i === 0 ? '#E4491B' : '#2563EB'};color:#FFFEFB;font-size:9.5px;font-weight:900;display:grid;place-items:center;flex-shrink:0;">✓</span>
                  <span style="color:#141413;font-size:11px;font-weight:600;line-height:1.25;">${escapeHtml(st)}</span>
                </div>`
              )
              .join('')}
          </div>`
    }
  </div>`;
}

function buildManimFallbackHtml({ headline, badge, steps = [] }) {
  const safeSteps = (Array.isArray(steps) && steps.length ? steps : [headline]).slice(0, 3);
  return `<div style="border-radius:16px;border:1px solid rgba(88,196,221,0.35);background:rgba(24,26,32,0.94);background-image:linear-gradient(to right,rgba(88,196,221,0.09) 1px,transparent 1px),linear-gradient(to bottom,rgba(88,196,221,0.09) 1px,transparent 1px);background-size:18px 18px;backdrop-filter:blur(12px);padding:12px 14px;box-shadow:0 16px 36px rgba(0,0,0,0.68);font-family:'JetBrains Mono','Menlo',monospace;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
      <span style="font-size:9px;font-weight:800;letter-spacing:0.08em;color:#58C4DD;text-transform:uppercase;">${escapeHtml(badge || 'CONCEPT')}</span>
      <span style="font-size:9px;font-weight:700;color:#83C167;">→ VISUAL</span>
    </div>
    <div style="color:#FFFFFF;font-size:13px;font-weight:800;line-height:1.25;margin-bottom:8px;">${escapeHtml(headline)}</div>
    <svg viewBox="0 0 260 54" style="width:100%;height:50px;margin-bottom:6px;overflow:visible;" fill="none">
      <line x1="12" y1="46" x2="248" y2="46" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
      <line x1="12" y1="6" x2="12" y2="46" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
      <path class="draw-path" d="M18 42 C68 40, 122 30, 174 16 C206 8, 228 6, 244 6" stroke="#58C4DD" stroke-width="2.6" stroke-linecap="round"/>
      <line class="draw-path" x1="174" y1="16" x2="174" y2="46" stroke="#F7D046" stroke-width="1.2" stroke-dasharray="3 3"/>
      <circle class="step-2" cx="174" cy="16" r="4.5" fill="#F7D046"/>
      <circle class="step-3" cx="244" cy="6" r="4" fill="#83C167"/>
    </svg>
    <div style="display:flex;flex-direction:column;gap:4px;">
      ${safeSteps
        .map(
          (st, i) => `<div class="step-${i + 1}" style="display:flex;align-items:center;gap:6px;font-size:10.5px;color:#E2E8F0;">
            <span style="color:${i === 0 ? '#58C4DD' : i === 1 ? '#F7D046' : '#83C167'};font-weight:800;">0${i + 1}</span>
            <span style="line-height:1.25;">${escapeHtml(st)}</span>
          </div>`
        )
        .join('')}
    </div>
  </div>`;
}

function buildFallbackEducationalHtml({ headline, badge, steps = [], subtext = '', templateId = 'minimal_edu' }) {
  if (templateId === 'chalkboard_edu') {
    return buildManimFallbackHtml({ headline, badge, steps });
  }
  return buildPaperCardFallbackHtml({ headline, badge, steps, subtext });
}

function sanitizeOverlayHtml(rawHtml) {
  const str = String(rawHtml || '').trim();
  if (!str) return '';
  // Strip any external scripts/iframes/handlers while keeping safe inline HTML + SVG + CSS
  return str
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*["'][^"']*["']/gi, '')
    .trim();
}

/**
 * Main AI Beat-Matched Overlay Generator.
 * Analyzes the spoken transcript, plans topic-specific visuals (never generic revenue/gold shapes),
 * and returns ready-to-render `TalkingPointAnimation` items with `htmlOverlay`.
 */
export async function generateBeatMatchedHtmlOverlays({
  deps,
  runsRoot,
  runId,
  words = [],
  durationSec = 20,
  templateId = 'minimal_edu',
  targetStartSec = null,
  targetEndSec = null,
  userInstruction = '',
}) {
  const safeTemplate = OVERLAY_TEMPLATES[templateId] ? templateId : 'minimal_edu';
  const tpl = OVERLAY_TEMPLATES[safeTemplate];
  const { lines } = buildTimedTranscript(words);
  const singleBeatMode = Number.isFinite(targetStartSec);
  const dur = Math.max(3, Number(durationSec) || 20);

  const systemPrompt = `You are a Z Animator & video-use Motion Graphics Director creating transparent HTML/SVG educational overlays for a talking-head video.

CRITICAL RULES:
1. Read the speaker's actual timed transcript carefully. Every overlay MUST directly illustrate what the speaker is explaining in that exact timestamp window. Ignore ASR typos or filler words; infer the real intended concept cleanly.
2. NEVER output generic business filler like "REVENUE GROWTH +3.4X" or unrelated shapes unless the speaker literally talks about revenue.
3. Visual style for this session: ${tpl.styleGuide}
4. Each overlay sits in a compact 310px-wide transparent floating card near the top of the video frame (never full-screen opaque background, never covering the speaker's face or bottom captions).
5. Use CSS variables driven by video playhead time:
   - class="draw-path" on SVG <path>/<line>/<polyline> for smooth draw-on animation
   - class="step-1", "step-2", "step-3" for sequential element reveals
   - var(--draw) and var(--p) for smooth progress animations
6. Keep inline HTML+SVG clean, compact (< 2200 chars per beat), zero <script> tags, zero external URLs.

Return ONLY valid JSON:
{
  "summary": "1 short plain sentence describing what overlays were created",
  "overlays": [
    {
      "startSec": 1.2,
      "endSec": 4.8,
      "headline": "Short 2-4 word topic title",
      "metric": "Short 1-word tag or real number from speech",
      "subtext": "Short 4-8 word takeaway",
      "placement": "above_head",
      "imagePrompt": "Only needed for illustrated_card: clean minimalist educational editorial illustration of the exact spoken concept, no text, dark studio friendly",
      "steps": ["Short visual step 1", "Short visual step 2", "Short visual step 3"],
      "htmlSnippet": "<div style='...'>...bespoke inline SVG diagram + clean typography matching the exact spoken topic...</div>"
    }
  ]
}`;

  const userPrompt = [
    `Video duration: ${dur.toFixed(1)}s`,
    `Selected template: ${tpl.name} (${safeTemplate})`,
    singleBeatMode
      ? `Generate 1 bespoke overlay strictly for the beat around ${Number(targetStartSec).toFixed(1)}s to ${Number(targetEndSec || Number(targetStartSec) + 3.5).toFixed(1)}s.`
      : `Analyze the full transcript and generate 3 to 4 well-spaced overlays (at least 3.5s apart) for the clearest teaching/story beats.`,
    userInstruction ? `Creator note: ${userInstruction}` : '',
    lines.length > 0
      ? `Timed Transcript:\n${lines.slice(0, 60).join('\n')}`
      : `No transcript words available; create 1 clean visual overlay based on: ${userInstruction || 'Key Concept'}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  let parsed = null;
  try {
    const llmRes = await callUnifiedDirectorLLM({
      deps,
      systemPrompt,
      userPrompt,
      temperature: 0.45,
      maxTokens: 3200,
    });
    parsed = extractJsonObject(llmRes?.text || '');
  } catch (err) {
    console.warn('[EditTableHtmlOverlays] LLM call failed, using deterministic educational fallback:', err?.message);
  }

  let rawItems = Array.isArray(parsed?.overlays) ? parsed.overlays : [];

  // Clean multi-beat fallback if LLM returned nothing (always matches actual spoken phrases)
  if (rawItems.length === 0) {
    const parseLine = (l) => {
      const m = l.match(/^\[(\d+(?:\.\d+)?)s-(\d+(?:\.\d+)?)s\]\s*(.+)$/);
      return m ? { start: Number(m[1]), end: Number(m[2]), text: m[3].trim() } : null;
    };
    const parsedLines = lines.map(parseLine).filter(Boolean);
    const chosenLines = singleBeatMode
      ? [
          parsedLines.find((x) => x.start >= Number(targetStartSec) - 1.5) || {
            start: Math.max(0, Number(targetStartSec)),
            end: Math.min(dur, Number(targetStartSec) + 3.6),
            text: userInstruction || 'Key Concept',
          },
        ]
      : parsedLines.length > 0
      ? parsedLines.filter((_, idx) => idx === 0 || idx === Math.floor(parsedLines.length / 2) || idx === parsedLines.length - 1).slice(0, 3)
      : [{ start: Math.min(1, Math.max(0, dur - 3.5)), end: Math.min(dur, 4.6), text: userInstruction || 'Key Concept' }];

    rawItems = chosenLines.map((seg, idx) => {
      const segStart = singleBeatMode ? Math.max(0, Number(targetStartSec)) : seg.start;
      const segEnd = Math.min(dur, Math.max(segStart + 2.8, seg.end + 0.8));
      const cleanText = seg.text || userInstruction || 'Key Concept';
      const title = (idx === 0 && userInstruction ? userInstruction : cleanText).split(/\s+/).slice(0, 4).join(' ');
      return {
        startSec: segStart,
        endSec: segEnd,
        headline: title,
        metric: safeTemplate === 'chalkboard_edu' ? 'MANIM' : safeTemplate === 'illustrated_card' ? 'STORY ART' : 'KEY NOTE',
        subtext: cleanText.slice(0, 52),
        placement: 'above_head',
        steps: [
          cleanText.split(/\s+/).slice(0, 5).join(' ') || title,
          cleanText.split(/\s+/).slice(5, 11).join(' ') || '',
        ].filter(Boolean),
        imagePrompt: `Clean modern minimalist editorial illustration representing: ${title}`,
      };
    });
  }

  const finalOverlays = [];
  for (let i = 0; i < Math.min(5, rawItems.length); i++) {
    const item = rawItems[i];
    const startSec = +Math.max(0, Math.min(dur - 0.8, Number(item.startSec) || 0)).toFixed(2);
    const endSec = +Math.min(dur, Math.max(startSec + 1.8, Number(item.endSec) || startSec + 3.6)).toFixed(2);
    const headline = String(item.headline || 'Key Concept').trim().slice(0, 38);
    const metric = String(item.metric || 'CONCEPT').trim().slice(0, 14).toUpperCase();
    const subtext = String(item.subtext || '').trim().slice(0, 64);
    const placement = item.placement === 'below_chin' ? 'below_chin' : 'above_head';

    let imageUrl = null;
    let innerHtml = '';

    if (safeTemplate === 'illustrated_card') {
      const imgPrompt = String(
        item.imagePrompt || `Minimalist clean editorial educational illustration of ${headline}, dark studio lighting, no text, no watermarks`
      ).trim();
      try {
        const imgRes = await generateSceneImageNanoBanana({
          deps,
          prompt: imgPrompt,
          aspectRatio: '16:9',
        });
        if (imgRes?.dataUri) {
          const m = imgRes.dataUri.match(/^data:image\/(\w+);base64,(.+)$/);
          if (m && runId && runsRoot) {
            const safeRunId = String(runId).replace(/[^a-zA-Z0-9_-]/g, '');
            const runFolder = path.join(runsRoot, safeRunId);
            fs.mkdirSync(runFolder, { recursive: true });
            const fname = `overlay_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.png`;
            fs.writeFileSync(path.join(runFolder, fname), Buffer.from(m[2], 'base64'));
            imageUrl = `/api/edit-table/asset/${safeRunId}/${fname}`;
          } else {
            imageUrl = imgRes.dataUri;
          }
        }
      } catch (imgErr) {
        console.warn('[EditTableHtmlOverlays] Image generation fallback:', imgErr?.message);
      }

      if (imageUrl) {
        innerHtml = buildIllustratedCardHtml({ headline, badge: metric, subtext, imageUrl });
      }
    }

    if (!innerHtml) {
      const sanitized = sanitizeOverlayHtml(item.htmlSnippet);
      innerHtml =
        sanitized && sanitized.length > 40
          ? sanitized
          : buildFallbackEducationalHtml({ headline, badge: metric, steps: item.steps, subtext, templateId: safeTemplate });
    }

    finalOverlays.push({
      startSec,
      endSec,
      template: safeTemplate,
      headline,
      metric,
      subtext,
      placement,
      ...(imageUrl ? { imageUrl } : {}),
      htmlOverlay: buildSeekableOverlayDoc(innerHtml, placement),
    });
  }

  return {
    summary:
      parsed?.summary ||
      `Generated ${finalOverlays.length} ${tpl.name} overlay${finalOverlays.length > 1 ? 's' : ''} matched to your script.`,
    overlays: finalOverlays,
  };
}
