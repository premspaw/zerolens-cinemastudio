// server/routes/edits/subrouters/editTableCaptionAss.js
// Burns the SAME Caption Studio look into exported MP4s (mirrors src/features/ZeroEdits/lib/captions/styles.ts
// + CaptionLayerOverlay page grouping): same fonts, case, word grouping, active-word colour cycling.
// Strict ZeroLens Law: File must remain <= 600 lines.

const STYLES = {
  hormozi: { font: 'Montserrat', bold: 1, ratio: 0.095, upper: true, strip: true, ls: 0, stroke: 0.14, maxWords: 3, maxChars: 22, text: '#FFFFFF', active: ['#FFE600', '#27F06B', '#FF3B3B'], outline: '#000000' },
  beast: { font: 'Luckiest Guy', bold: 0, ratio: 0.15, upper: true, strip: true, ls: 0.01, stroke: 0.2, maxWords: 1, maxChars: 18, text: '#FFFFFF', active: ['#FFFFFF', '#FFE600', '#3DF0FF', '#FF5A5A'], outline: '#000000', progressive: true },
  pinterest: { font: 'DM Serif Display', bold: 0, ratio: 0.115, upper: false, strip: false, ls: -0.01, stroke: 0, maxWords: 6, maxChars: 34, text: '#FFFFFF', active: ['#FFFFFF'], outline: '#000000' },
  pill: { font: 'Poppins', bold: 1, ratio: 0.08, upper: false, strip: true, ls: -0.01, stroke: 0, maxWords: 4, maxChars: 26, text: '#FFFFFF', active: ['#FFFFFF'], outline: '#000000', capsule: '#FF4A1C' },
  neon: { font: 'Bebas Neue', bold: 0, ratio: 0.13, upper: true, strip: true, ls: 0.04, stroke: 0, maxWords: 4, maxChars: 24, text: '#8A8F99', active: ['#FFFFFF'], outline: '#000000', glow: '#00F0FF' },
  cinzel: { font: 'Cinzel', bold: 1, ratio: 0.1, upper: true, strip: true, ls: 0.1, stroke: 0, maxWords: 3, maxChars: 20, text: '#F3E9D2', active: ['#F5D58A'], outline: '#000000' },
  editorial: { font: 'Bodoni Moda', bold: 0, italic: 1, ratio: 0.125, upper: false, strip: false, ls: -0.015, stroke: 0, maxWords: 5, maxChars: 30, text: '#FFFFFF', active: ['#FFFFFF'], outline: '#000000' },
  trailer: { font: 'Anton', bold: 0, ratio: 0.17, upper: true, strip: true, ls: 0.04, stroke: 0, maxWords: 2, maxChars: 16, text: '#F4F4F4', active: ['#FF4A1C'], outline: '#000000' },
  clean: { font: 'Inter', bold: 0, ratio: 0.052, upper: false, strip: false, ls: -0.005, stroke: 0, maxWords: 7, maxChars: 44, text: '#FFFFFF', active: ['#FFFFFF'], outline: '#000000' },
  whisper: { font: 'Jost', bold: 0, ratio: 0.058, upper: true, strip: true, ls: 0.28, stroke: 0, maxWords: 4, maxChars: 26, text: '#FFFFFF', active: ['#FFFFFF'], outline: '#000000' },
};

const DEFAULT_YPCT = { hormozi: 62, beast: 55, pinterest: 68, pill: 70, neon: 50, cinzel: 55, editorial: 66, trailer: 50, clean: 78, whisper: 50 };

function toAssColor(hex) {
  const m = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(m)) return '&H00FFFFFF&';
  return `&H00${m.slice(4, 6)}${m.slice(2, 4)}${m.slice(0, 2)}&`.toUpperCase();
}

function assTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  const cs = Math.min(99, Math.round((s - Math.floor(s)) * 100));
  return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function esc(t) {
  return String(t || '').replace(/\\/g, '').replace(/[{}]/g, '').replace(/\r?\n/g, ' ');
}

// Same page grouping as CaptionLayerOverlay.buildCaptionPages
function buildPages(words, maxWords, maxChars) {
  const pages = [];
  let cur = [];
  const flush = () => {
    if (cur.length) {
      pages.push({ words: cur, start: cur[0].start, end: cur[cur.length - 1].end });
      cur = [];
    }
  };
  for (const w of words) {
    const prev = cur[cur.length - 1];
    const chars = cur.reduce((n, x) => n + x.text.length + 1, 0) + w.text.length;
    if (cur.length && (cur.length >= maxWords || chars > maxChars || (prev && w.start - prev.end > 0.6))) flush();
    cur.push(w);
    if (/[.?!]$/.test(w.text)) flush();
  }
  flush();
  for (let i = 0; i < pages.length; i++) {
    const n = pages[i + 1];
    pages[i].end = n && n.start - pages[i].end < 1.2 ? n.start : pages[i].end + 0.25;
  }
  return pages;
}

/**
 * Builds an .ass file string reproducing the chosen Caption Studio preset.
 * `editedWords` use edit-timeline times (editStart/editEnd).
 */
export function buildCaptionStudioAss({ editedWords = [], styleId = 'hormozi', sizeScale = 0.5, yPercent, outW = 720, outH = 1280 }) {
  const cfg = STYLES[styleId] || STYLES.hormozi;
  const words = (editedWords || [])
    .map((w) => {
      const start = Number(w.editStart ?? w.start);
      const end = Number(w.editEnd ?? w.end);
      return { text: String(w.word || w.text || '').trim(), start, end: Number.isFinite(end) ? end : start + 0.3 };
    })
    .filter((w) => w.text && Number.isFinite(w.start))
    .sort((a, b) => a.start - b.start);
  if (!words.length) return '';

  const scale = Math.max(0.35, Math.min(2, Number(sizeScale) || 0.5));
  const fontSize = Math.round(Math.min(outW, outH) * cfg.ratio * 0.8 * scale);
  const outlinePx = cfg.stroke ? Math.max(2, Math.round(fontSize * cfg.stroke * 0.55)) : 2;
  const spacing = (cfg.ls * fontSize).toFixed(1);
  const yPct = Number.isFinite(Number(yPercent)) ? Number(yPercent) : (DEFAULT_YPCT[styleId] || 62);
  const posX = Math.round(outW / 2);
  const posY = Math.round((Math.max(10, Math.min(95, yPct)) / 100) * outH);
  const maxLineW = Math.round(outW * 0.9);
  const marginLR = Math.round((outW - maxLineW) / 2);

  const header = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${outW}`,
    `PlayResY: ${outH}`,
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,${cfg.font},${fontSize},${toAssColor(cfg.text)},&H000000FF&,${toAssColor(cfg.outline)},&H96000000&,${cfg.bold ? -1 : 0},${cfg.italic ? -1 : 0},0,0,100,100,${spacing},0,1,${outlinePx},${cfg.stroke ? 3 : 2},5,${marginLR},${marginLR},0,1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  const label = (t) => {
    let s = cfg.strip ? t.replace(/[.,!?;:]+$/g, '') : t;
    if (cfg.upper) s = s.toUpperCase();
    return esc(s);
  };

  const pages = buildPages(words, cfg.maxWords, cfg.maxChars);
  const rawEvents = [];
  pages.forEach((page, pageIdx) => {
    page.words.forEach((w, activeIdx) => {
      const segStart = w.start;
      const nextW = page.words[activeIdx + 1];
      const segEnd = nextW ? nextW.start : page.end;
      if (segEnd - segStart < 0.02) return;
      const visible = cfg.progressive ? page.words.slice(0, activeIdx + 1) : page.words;
      const text = visible
        .map((vw, i) => {
          const isActive = i === activeIdx;
          const base = label(vw.text);
          if (!isActive) return base;
          const accent = toAssColor(cfg.active[(pageIdx + i) % cfg.active.length]);
          let tag = `\\c${accent}`;
          if (cfg.capsule) tag += `\\3c${toAssColor(cfg.capsule)}\\bord${Math.round(fontSize * 0.2)}\\shad0`;
          else if (cfg.glow) tag += `\\3c${toAssColor(cfg.glow)}\\bord${Math.round(fontSize * 0.12)}\\blur4`;
          return `{${tag}}${base}{\\c${toAssColor(cfg.text)}\\3c${toAssColor(cfg.outline)}\\bord${outlinePx}\\blur0}`;
        })
        .join(' ');
      rawEvents.push({ start: segStart, end: segEnd, text });
    });
  });

  // Strictly enforce non-overlapping dialogue times so libass never renders double captions
  const events = [];
  for (let i = 0; i < rawEvents.length; i++) {
    const ev = rawEvents[i];
    const nextEv = rawEvents[i + 1];
    const end = nextEv ? Math.min(ev.end, nextEv.start) : ev.end;
    if (end - ev.start < 0.02) continue;
    events.push(`Dialogue: 0,${assTime(ev.start)},${assTime(end)},Default,,0,0,0,,{\\an5\\pos(${posX},${posY})}${ev.text}`);
  }

  return events.length ? [...header, ...events, ''].join('\n') : '';
}
