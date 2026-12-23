// Inlined in the sandboxed MCP Apps resource. No session credentials enter the iframe.
export function mediaBridge(kind) {
  const byId = id => document.getElementById(id);
  const media = byId('generated-' + kind);
  const status = byId('status-tag');
  const link = byId('btn-download');
  let generationId, timer, attempts = 0, pendingId, finished = false;
  const post = message => window.parent.postMessage({ jsonrpc: '2.0', ...message }, '*');

  function checkStatus() {
    const args = { generation_id: generationId };
    if (window.openai?.callTool) {
      window.openai.callTool('check_generation', args).then(render).catch(pollLater);
    } else {
      pendingId = 'status-' + attempts;
      post({ id: pendingId, method: 'tools/call', params: { name: 'check_generation', arguments: args } });
    }
  }

  function pollLater() {
    clearTimeout(timer);
    if (finished || !generationId || kind !== 'video') return;
    if (++attempts <= 120) timer = setTimeout(checkStatus, 5000);
    else status.textContent = 'Ask for a status update in chat';
  }

  function render(raw) {
    const data = raw?.structuredContent || raw;
    if (!data || finished || (generationId && data.generation_id && generationId !== data.generation_id)) return;
    generationId ||= data.generation_id;
    if (data.prompt) byId('prompt-display').textContent = data.prompt;
    const engine = data.model || data.engine;
    if (engine) byId('model-badge').textContent = engine === 'ffmpeg-editor' ? 'Video edit'
      : ['hyperframes-motion', 'template-animation'].includes(engine) ? 'Animation' : engine;
    if (data.status === 'awaiting_approval') {
      status.textContent = 'Awaiting approval';
      byId('prompt-display').textContent = data.action + ' · ' + data.credits_required + ' Shorts credits. No credits spent.';
      return;
    }
    if (data.aspect_ratio) byId('aspect-tag').textContent = data.aspect_ratio;
    if (data.credits_used != null) byId('credits-tag').textContent = data.credits_used + ' coins';
    if (kind === 'video') {
      if (data.duration) byId('duration-tag').textContent = data.duration + 's';
      if (data.resolution) byId('res-tag').textContent = data.resolution;
    }
    if (data.status === 'failed' || raw.isError) {
      finished = true;
      clearTimeout(timer);
      status.textContent = data.refunded ? 'Failed · Refunded' : 'Failed';
      byId('prompt-display').textContent = data.error || 'Check the generation status in chat.';
      return;
    }
    const rawOriginalList = Array.isArray(data.original_urls) ? data.original_urls
      : (Array.isArray(data.urls) ? data.urls : [data.original_url || data.result_url || data.url || data.video_url || data.image_url]);
    const rawPreviewList = Array.isArray(data.preview_urls) ? data.preview_urls
      : (data.preview_url ? [data.preview_url] : rawOriginalList);
    const safeOriginals = rawOriginalList.filter(url => typeof url === 'string' && /^https:\/\//i.test(url));
    const safePreviews = rawPreviewList.filter(url => typeof url === 'string' && /^https:\/\//i.test(url));
    const safe = safeOriginals.length ? safeOriginals : safePreviews;
    if (!safe.length) {
      if (kind === 'video' && generationId) {
        status.textContent = 'Rendering…';
        pollLater();
      }
      return;
    }
    finished = true;
    clearTimeout(timer);
    status.textContent = 'Ready';
    media.parentElement.hidden = false;
    link.hidden = false;
    let current = 0;
    function show(index) {
      current = index;
      const originalSrc = safe[current];
      const previewSrc = safePreviews[current] || originalSrc;
      link.href = originalSrc;
      if (kind === 'image' && previewSrc !== originalSrc) {
        media.src = previewSrc;
        const hiRes = new Image();
        hiRes.decoding = 'async';
        hiRes.onload = () => {
          if (current === index) media.src = originalSrc;
        };
        hiRes.src = originalSrc;
      } else {
        media.src = originalSrc;
      }
      media.onerror = () => { status.textContent = 'Preview unavailable · Open original'; };
      if (safe.length > 1) status.textContent = (current + 1) + ' / ' + safe.length;
    }
    show(0);
    if (kind === 'image' && safe.length > 1) {
      const next = document.createElement('button');
      next.textContent = 'Next image';
      next.className = 'btn btn-secondary';
      next.onclick = () => show((current + 1) % safe.length);
      link.parentElement.prepend(next);
    }
  }

  window.addEventListener('message', event => {
    const msg = event.data;
    if (event.source !== window.parent || msg?.jsonrpc !== '2.0') return;
    if (msg.id === 'initialize' && msg.result) {
      post({ method: 'ui/notifications/initialized', params: {} });
      new ResizeObserver(() => post({
        method: 'ui/notifications/size-changed', params: { height: document.body.offsetHeight }
      })).observe(document.body);
    } else if (msg.method === 'ui/notifications/tool-result') {
      render(msg.params);
    } else if (pendingId && msg.id === pendingId) {
      pendingId = null;
      if (msg.error) status.textContent = 'Ask for a status update in chat';
      else render(msg.result);
    }
  });
  window.addEventListener('openai:set_globals', event => render(event.detail?.globals?.toolOutput));
  render(window.openai?.toolOutput);
  post({ id: 'initialize', method: 'ui/initialize', params: {
    protocolVersion: '2026-01-26', appInfo: { name: 'ZeroLens Studio', version: '1.0.0' },
    appCapabilities: { availableDisplayModes: ['inline'] }
  } });
}
