// ─────────────────────────────────────────────────────────────────────────────
// SHARED LLM PARSERS — extract JSON / code / text out of raw model responses.
// Template-free; every Pipeline A director (Wonder, Spark, Storyteller,
// Procedural, AI-Decides) parses model output through these.
// ─────────────────────────────────────────────────────────────────────────────

export function extractJsonObject(raw = '') {
  let text = String(raw || '').trim();
  if (!text) return null;
  // Strip Google search grounding citation annotations like [cite: 1, 2] or [1] or [1, 2, 3]
  text = text.replace(/\[cite:\s*[^\]]+\]/gi, '').replace(/\[(?:\d+\s*,\s*)*\d+\]/g, '');
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return null;
  const slice = candidate.slice(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(slice);
  } catch {
    try {
      const cleaned = slice.replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}

export function extractCodeBlock(raw = '') {
  const text = String(raw || '').trim();
  if (!text) return '';
  const fenced = text.match(/```(?:tsx|ts|typescript|jsx|js|javascript|react|html)?\s*([\s\S]*?)```/i);
  let code = fenced ? fenced[1].trim() : text;
  const doctypeIdx = code.search(/<!doctype\s+html/i);
  const importIdx = code.indexOf('import ');
  const exportIdx = code.indexOf('export default ');
  if (doctypeIdx > 0 && doctypeIdx < 400 && (importIdx === -1 || doctypeIdx < importIdx)) {
    code = code.slice(doctypeIdx).trim();
  } else if (importIdx > 0 && importIdx < 400) {
    code = code.slice(importIdx).trim();
  } else if (importIdx === -1 && exportIdx > 0 && exportIdx < 400) {
    code = code.slice(exportIdx).trim();
  }
  code = code.replace(/\bMath\.random\s*\(\s*\)/g, '((Math.sin(currentTime * 12.9898) + 1) * 0.5)');
  return code;
}

export function extractResponseOutputText(rawBody = '') {
  const trimmed = String(rawBody || '').trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed);
      if (typeof json.output_text === 'string' && json.output_text.trim()) {
        return json.output_text;
      }
      if (Array.isArray(json.choices) && json.choices[0]?.message?.content) {
        const c = json.choices[0].message.content;
        return typeof c === 'string' ? c : JSON.stringify(c);
      }
      if (Array.isArray(json.output)) {
        const chunks = [];
        for (const item of json.output) {
          if (item?.type === 'message' && Array.isArray(item.content)) {
            for (const block of item.content) {
              if ((block?.type === 'output_text' || block?.type === 'text') && typeof block.text === 'string') {
                chunks.push(block.text);
              }
            }
          }
        }
        if (chunks.length > 0) return chunks.join('');
      }
    } catch {}
  }

  // Parse SSE stream (event: response.output_text.delta / response.completed)
  const deltaChunks = [];
  let completedText = '';
  const lines = trimmed.split(/\r?\n/);

  for (const line of lines) {
    if (!line.startsWith('data:')) continue;
    const dataStr = line.slice(5).trim();
    if (!dataStr || dataStr === '[DONE]') continue;
    try {
      const evt = JSON.parse(dataStr);
      if (evt.type === 'response.output_text.delta' && typeof evt.delta === 'string') {
        deltaChunks.push(evt.delta);
      } else if (evt.type === 'response.output_text.done' && typeof evt.text === 'string') {
        completedText = evt.text;
      } else if (evt.type === 'response.completed' && Array.isArray(evt.response?.output)) {
        const msgChunks = [];
        for (const item of evt.response.output) {
          if (item?.type === 'message' && Array.isArray(item.content)) {
            for (const c of item.content) {
              if ((c?.type === 'output_text' || c?.type === 'text') && typeof c.text === 'string') {
                msgChunks.push(c.text);
              }
            }
          }
        }
        if (msgChunks.length > 0) completedText = msgChunks.join('');
      }
    } catch {}
  }

  return deltaChunks.length > 0 ? deltaChunks.join('') : completedText;
}

export function parseDataUri(dataUri = '') {
  const m = String(dataUri || '').match(/^data:([^;]+);base64,([\s\S]+)$/i);
  if (!m) return null;
  return { mimeType: m[1].trim(), data: m[2].trim() };
}
