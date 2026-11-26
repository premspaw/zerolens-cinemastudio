// server/pipeline-b/media/assSubtitleBuilder.js — SubStation Alpha (.ass) Subtitle Builder for Pipeline B

function formatAssTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.min(99, Math.round((safe - Math.floor(safe)) * 100));
  return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function escapeAssText(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/\{/g, '(').replace(/\}/g, ')').replace(/\r?\n/g, ' ');
}

function hexToAssBgr(hex, fallback = '&H0022E6FF&') {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return fallback;
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  return `&H00${b}${g}${r}&`.toUpperCase();
}

function resolveAssStylePreset(styleId = '', accentHex = '') {
  const id = String(styleId || '').toLowerCase().trim();
  const customHighlight = accentHex ? hexToAssBgr(accentHex, '') : '';
  if (id.includes('beast') || id.includes('impact') || id.includes('punch')) {
    return { font: 'Impact', primary: '&H00FFFFFF', highlight: customHighlight || '&H0000EAFF&', outline: 8, shadow: 4, borderStyle: 1, back: '&H80000000', upper: true, bold: -1, italic: 0 };
  }
  if (id.includes('minimal') || id.includes('clean') || id.includes('apple') || id.includes('editorial')) {
    return { font: 'DejaVu Sans', primary: '&H00F8FAFC', highlight: customHighlight || '&H0040FFD5&', outline: 3, shadow: 2, borderStyle: 1, back: '&H64000000', upper: false, bold: -1, italic: 0 };
  }
  if (id.includes('cinema') || id.includes('film') || id.includes('serif')) {
    return { font: 'Liberation Serif', primary: '&H00F5F5F5', highlight: customHighlight || '&H0000D7FF&', outline: 2, shadow: 3, borderStyle: 1, back: '&H70000000', upper: false, bold: 0, italic: -1 };
  }
  if (id.includes('pill') || id.includes('box') || id.includes('karaoke') || id.includes('podcast') || id.includes('neon')) {
    return { font: 'DejaVu Sans', primary: '&H00FFFFFF', highlight: customHighlight || '&H0040FFD5&', outline: 4, shadow: 0, borderStyle: 3, back: '&HB4121218', upper: true, bold: -1, italic: 0 };
  }
  return { font: 'DejaVu Sans', primary: '&H00FFFFFF', highlight: customHighlight || '&H0022E6FF&', outline: 6, shadow: 3, borderStyle: 1, back: '&H80000000', upper: true, bold: -1, italic: 0 };
}

export function buildAssFromStateOrOverrides({ state, captionOverrides }) {
  // Pipeline B default: NO burned-in captions — Caption Studio renders captions cleanly from words.json.
  // Only burn ASS captions if explicitly requested via captionOverrides.burnCaptions === true.
  if (captionOverrides?.burnCaptions !== true || captionOverrides?.hideCaptions === true) return '';
  const rawWords = Array.isArray(captionOverrides?.words) && captionOverrides.words.length > 0
    ? captionOverrides.words
    : (Array.isArray(state?.editPlan?.editWords) && state.editPlan.editWords.length > 0
        ? state.editPlan.editWords
        : (Array.isArray(state?.editPlan?.words) ? state.editPlan.words : []));
  const rawCaptions = Array.isArray(state?.manifest?.captions) && state.manifest.captions.length > 0
    ? state.manifest.captions
    : (Array.isArray(state?.editPlan?.captions) ? state.editPlan.captions : []);

  const isWide = String(captionOverrides?.aspectRatio || '').trim() === '16:9';
  const playResX = isWide ? 1920 : 1080;
  const playResY = isWide ? 1080 : 1920;
  const scale = Math.max(0.6, Math.min(1.6, Number(captionOverrides?.captionSizeScale) || 1));
  const yPct = Number.isFinite(Number(captionOverrides?.captionYPercent))
    ? Math.max(15, Math.min(92, Number(captionOverrides.captionYPercent)))
    : 84.6;
  const marginV = Math.max(50, Math.min(playResY - 120, Math.round(((100 - yPct) / 100) * playResY)));
  const fontSize = Math.round((isWide ? 60 : 74) * scale);
  const preset = resolveAssStylePreset(captionOverrides?.captionStyleId, captionOverrides?.accentColor);

  const lines = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${playResX}`,
    `PlayResY: ${playResY}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,${preset.font},${fontSize},${preset.primary},&H0000D7FF,&H00000000,${preset.back},${preset.bold},${preset.italic},0,0,100,100,0,0,${preset.borderStyle},${preset.outline},${preset.shadow},2,60,60,${marginV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  const events = [];
  if (rawWords.length > 0) {
    const cleanWords = rawWords
      .filter((w) => w && String(w.word || w.text || '').trim())
      .map((w) => ({
        word: String(w.word || w.text || '').trim(),
        start: Number(w.start) || 0,
        end: Math.max((Number(w.start) || 0) + 0.08, Number(w.end) || (Number(w.start) || 0) + 0.35),
      }));
    for (let i = 0; i < cleanWords.length; i += 3) {
      const group = cleanWords.slice(i, i + 3);
      for (let activeIdx = 0; activeIdx < group.length; activeIdx++) {
        const w = group[activeIdx];
        const nextW = group[activeIdx + 1];
        const segEnd = nextW ? Math.max(w.start + 0.06, Math.min(w.end, nextW.start)) : w.end;
        const styledText = group
          .map((item, j) => {
            const label = escapeAssText(preset.upper ? item.word.toUpperCase() : item.word);
            return j === activeIdx
              ? `{\\c${preset.highlight}}${label}{\\c${preset.primary}&}`
              : label;
          })
          .join(' ');
        events.push(`Dialogue: 0,${formatAssTime(w.start)},${formatAssTime(segEnd)},Default,,0,0,0,,${styledText}`);
      }
    }
  } else if (rawCaptions.length > 0) {
    for (const c of rawCaptions) {
      const text = Array.isArray(c.words) ? c.words.join(' ') : String(c.text || '');
      if (!text.trim()) continue;
      const st = Number(c.start) || 0;
      const en = Math.max(st + 0.25, Number(c.end) || st + 1.5);
      const label = escapeAssText(preset.upper ? text.toUpperCase() : text);
      events.push(`Dialogue: 0,${formatAssTime(st)},${formatAssTime(en)},Default,,0,0,0,,${label}`);
    }
  }

  if (events.length === 0) return '';
  return [...lines, ...events, ''].join('\n');
}

