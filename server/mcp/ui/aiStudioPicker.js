import { MEDIA_MIME } from './mediaResult.js';

export const AI_STUDIO_PICKER_URI = 'ui://zerolens/ai-studio-picker.html';

export const AI_STUDIO_TEMPLATES = Object.freeze([
  {
    id: 'productAd',
    category: 'ai_video',
    badge: 'Product Ad',
    label: 'Product Ad',
    subtitle: 'Character-led cinematic product spot with hook, macro & packshot',
    accent: '#D5FF40',
    glow: 'rgba(213,255,64,0.22)',
    bg: 'linear-gradient(135deg,#1a2210 0%,#0f131a 100%)',
    previewVideoUrl: '',
    previewImageUrl: '',
    promptTemplate: 'Make a Product Ad video (template: productAd) using ZeroLens AI Studio. Duration: 20s, Model: Muse. Ask me for my product photo and brief if not attached yet.',
  },
  {
    id: 'zack3d',
    category: 'ai_video',
    badge: '3D Explainer',
    label: 'Zack D 3D',
    subtitle: 'Curiosity-led stylized 3D explainer with tactile clay/plastic visuals',
    accent: '#38BDF8',
    glow: 'rgba(56,189,248,0.22)',
    bg: 'linear-gradient(135deg,#0c2130 0%,#0f131a 100%)',
    previewVideoUrl: '',
    previewImageUrl: '',
    promptTemplate: 'Make a Zack D 3D explainer video (template: zack3d) using ZeroLens AI Studio. Duration: 20s, Model: Muse. Topic: ',
  },
  {
    id: 'microDrama',
    category: 'ai_video',
    badge: 'Story',
    label: 'Micro Drama',
    subtitle: 'Character-driven short story with grounded photoreal acting & stakes',
    accent: '#F472B6',
    glow: 'rgba(244,114,182,0.22)',
    bg: 'linear-gradient(135deg,#2a1021 0%,#0f131a 100%)',
    previewVideoUrl: '',
    previewImageUrl: '',
    promptTemplate: 'Make a Micro Drama short film (template: microDrama) using ZeroLens AI Studio. Duration: 30s, Model: Muse. Story idea: ',
  },
  {
    id: 'collageBroll',
    category: 'ai_video',
    badge: 'Editorial',
    label: 'Collage B-Roll',
    subtitle: 'Halftone paper-collage assemble-from-empty visual metaphors',
    accent: '#F59E0B',
    glow: 'rgba(245,158,11,0.22)',
    bg: 'linear-gradient(135deg,#2b1b0a 0%,#0f131a 100%)',
    previewVideoUrl: '',
    previewImageUrl: '',
    promptTemplate: 'Make a Collage B-Roll video (template: collageBroll) using ZeroLens AI Studio. Script or voiceover topic: ',
  },
  {
    id: 'ugc_product',
    category: 'ugc',
    badge: 'UGC Ad',
    label: 'UGC Product Ad',
    subtitle: 'Creator-led product demo, hook & payoff ready for Reels/TikTok',
    accent: '#A78BFA',
    glow: 'rgba(167,139,250,0.22)',
    bg: 'linear-gradient(135deg,#1d1233 0%,#0f131a 100%)',
    previewVideoUrl: '',
    previewImageUrl: '',
    promptTemplate: 'Create a UGC Product Ad video in ZeroLens UGC Studio. Ask me for my product photo, creator style, and target duration (15s/30s).',
  },
  {
    id: 'ugc_unboxing',
    category: 'ugc',
    badge: 'ASMR / B-Roll',
    label: 'UGC Unboxing & ASMR',
    subtitle: 'Calm first-person hands-only unboxing, texture lab & crisp SFX',
    accent: '#34D399',
    glow: 'rgba(52,211,153,0.22)',
    bg: 'linear-gradient(135deg,#0c261f 0%,#0f131a 100%)',
    previewVideoUrl: '',
    previewImageUrl: '',
    promptTemplate: 'Create a UGC Unboxing & ASMR B-Roll montage (SFX-only, no music) in ZeroLens UGC Studio. Ask me for my product photo.',
  },
  {
    id: 'custom_film',
    category: 'ai_video',
    badge: 'Custom',
    label: 'No Template (Custom)',
    subtitle: 'Direct an original film from your own story, script & references',
    accent: '#94A3B8',
    glow: 'rgba(148,163,184,0.18)',
    bg: 'linear-gradient(135deg,#1a1e28 0%,#0f131a 100%)',
    previewVideoUrl: '',
    previewImageUrl: '',
    promptTemplate: 'Direct a custom video in ZeroLens AI Studio (No Template). Duration: 20s, Model: Muse. Idea: ',
  },
  {
    id: 'img_product_hero',
    category: 'image_style',
    badge: 'Image',
    label: 'Product Hero Shot',
    subtitle: 'Studio lighting packshot with crisp reflections & editorial props',
    accent: '#FBBF24',
    glow: 'rgba(251,191,36,0.22)',
    bg: 'linear-gradient(135deg,#2a210c 0%,#0f131a 100%)',
    previewVideoUrl: '',
    previewImageUrl: '',
    promptTemplate: 'Generate a studio Product Hero Shot image in ZeroLens using Nano Banana 2. Product: ',
  },
  {
    id: 'img_3d_stylized',
    category: 'image_style',
    badge: 'Image',
    label: 'Stylized 3D Render',
    subtitle: 'Tactile clay/vinyl 3D scene with sculpted rim lighting & depth',
    accent: '#60A5FA',
    glow: 'rgba(96,165,250,0.22)',
    bg: 'linear-gradient(135deg,#10203a 0%,#0f131a 100%)',
    previewVideoUrl: '',
    previewImageUrl: '',
    promptTemplate: 'Generate a stylized 3D render image in ZeroLens using Nano Banana 2. Subject: ',
  },
  {
    id: 'img_cinematic',
    category: 'image_style',
    badge: 'Image',
    label: 'Cinematic Film Still',
    subtitle: 'Photoreal 35mm movie frame with natural skin & dramatic light',
    accent: '#FB7185',
    glow: 'rgba(251,113,133,0.22)',
    bg: 'linear-gradient(135deg,#2b121b 0%,#0f131a 100%)',
    previewVideoUrl: '',
    previewImageUrl: '',
    promptTemplate: 'Generate a cinematic photoreal 35mm film still in ZeroLens using Nano Banana 2. Scene: ',
  },
]);

export const aiStudioPickerTool = {
  name: 'show_ai_video_templates',
  title: 'Browse AI Video, UGC & Image Templates',
  description: 'Open an interactive visual card picker inside the chat to choose an AI Video template (Product Ad, Zack D 3D, Micro Drama, Collage B-Roll, Custom), a UGC Ad format, or an Image Style. Read-only, uses no credits.',
  inputSchema: {
    type: 'object',
    properties: {
      category: {
        type: 'string',
        enum: ['all', 'ai_video', 'ugc', 'image_style'],
        description: 'Optional initial tab to display. Defaults to "all".',
      },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  provided_tool_annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  _meta: {
    ui: { resourceUri: AI_STUDIO_PICKER_URI },
    'openai/outputTemplate': AI_STUDIO_PICKER_URI,
  },
};

export function aiStudioPickerResult(category = 'all') {
  const safeCat = ['all', 'ai_video', 'ugc', 'image_style'].includes(category) ? category : 'all';
  const items = safeCat === 'all'
    ? AI_STUDIO_TEMPLATES
    : AI_STUDIO_TEMPLATES.filter((t) => t.category === safeCat);
  return {
    category: safeCat,
    templates: items.map(({ id, category: cat, label, badge, subtitle }) => ({
      id, category: cat, label, badge, subtitle,
    })),
  };
}

function getAllowedOrigins() {
  const domain = new URL(process.env.PUBLIC_APP_URL || 'https://zerolens.in').origin;
  const set = new Set([domain, 'https://cdn.zerolens.in', 'https://storage.googleapis.com']);
  for (const val of [
    process.env.GCS_CDN_BASE_URL || 'https://pub-05a4fe33e706492e8d437c36f9a8aa94.r2.dev',
    process.env.R2_PUBLIC_URL,
    process.env.SUPABASE_URL,
  ]) {
    if (val && URL.canParse(val) && new URL(val).protocol === 'https:') {
      set.add(new URL(val).origin);
    }
  }
  return { domain, origins: [...set] };
}

export function getAiStudioPickerHtml() {
  const payload = JSON.stringify(AI_STUDIO_TEMPLATES).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>ZeroLens Templates</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;background:#0a0b0e;color:#f8fafc;padding:14px}
  .head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;flex-wrap:wrap}
  .title{font-size:14px;font-weight:700;letter-spacing:-0.01em;display:flex;align-items:center;gap:6px}
  .dot{width:8px;height:8px;border-radius:99px;background:#d5ff40}
  .tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
  .tab{border:1px solid rgba(255,255,255,.12);background:#14161d;color:#cbd5e1;font-size:11.5px;font-weight:600;padding:6px 11px;border-radius:99px;cursor:pointer;transition:.15s}
  .tab:hover{border-color:rgba(213,255,64,.45);color:#fff}
  .tab[aria-pressed="true"]{background:#d5ff40;color:#0a0b0e;border-color:#d5ff40}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:10px}
  .card{display:flex;flex-direction:column;border:1px solid rgba(255,255,255,.1);border-radius:14px;background:#12141c;overflow:hidden;text-align:left;cursor:pointer;transition:transform .15s,border-color .15s;color:inherit}
  .card:hover{transform:translateY(-2px);border-color:var(--accent,#d5ff40)}
  .preview{position:relative;height:84px;width:100%;display:flex;align-items:flex-end;justify-content:space-between;padding:8px 10px;background:var(--bg);overflow:hidden}
  .preview video,.preview img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .preview::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 80% 20%,var(--glow),transparent 65%);pointer-events:none}
  .badge{position:relative;z-index:1;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;padding:3px 7px;border-radius:6px;background:rgba(10,11,14,.78);border:1px solid rgba(255,255,255,.14);color:var(--accent,#d5ff40)}
  .body{padding:10px;display:flex;flex-direction:column;gap:4px;flex:1}
  .name{font-size:12.5px;font-weight:700;color:#fff;line-height:1.25}
  .desc{font-size:11px;color:#94a3b8;line-height:1.35;flex:1}
  .cta{margin-top:6px;font-size:11px;font-weight:700;color:var(--accent,#d5ff40);display:flex;align-items:center;justify-content:space-between}
  .status{margin-top:10px;font-size:11.5px;color:#d5ff40;min-height:16px}
</style>
</head>
<body>
  <div class="head">
    <div class="title"><span class="dot"></span><span>Choose a ZeroLens Template</span></div>
  </div>
  <div class="tabs" role="tablist" aria-label="Template categories">
    <button class="tab" data-cat="all" aria-pressed="true">All</button>
    <button class="tab" data-cat="ai_video" aria-pressed="false">AI Video</button>
    <button class="tab" data-cat="ugc" aria-pressed="false">UGC Ads</button>
    <button class="tab" data-cat="image_style" aria-pressed="false">Image Styles</button>
  </div>
  <div id="grid" class="grid"></div>
  <div id="status" class="status" role="status" aria-live="polite"></div>
<script>
(function(){
  const ITEMS = ${payload};
  let activeCat = 'all';
  const grid = document.getElementById('grid');
  const status = document.getElementById('status');
  const tabs = Array.from(document.querySelectorAll('.tab'));

  function post(data){
    window.parent.postMessage({ jsonrpc: '2.0', ...data }, '*');
  }

  function render(){
    const list = activeCat === 'all' ? ITEMS : ITEMS.filter(i => i.category === activeCat);
    grid.innerHTML = '';
    list.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card';
      btn.style.setProperty('--accent', item.accent || '#d5ff40');
      btn.style.setProperty('--glow', item.glow || 'rgba(213,255,64,0.2)');
      btn.style.setProperty('--bg', item.bg || '#14161d');

      const prev = document.createElement('div');
      prev.className = 'preview';
      if (item.previewVideoUrl) {
        const v = document.createElement('video');
        v.src = item.previewVideoUrl;
        v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
        prev.appendChild(v);
      } else if (item.previewImageUrl) {
        const img = document.createElement('img');
        img.src = item.previewImageUrl;
        img.alt = item.label;
        prev.appendChild(img);
      }
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = item.badge;
      prev.appendChild(badge);

      const body = document.createElement('div');
      body.className = 'body';
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = item.label;
      const desc = document.createElement('div');
      desc.className = 'desc';
      desc.textContent = item.subtitle;
      const cta = document.createElement('div');
      cta.className = 'cta';
      cta.innerHTML = '<span>Select &amp; Start</span><span>→</span>';

      body.append(name, desc, cta);
      btn.append(prev, body);
      btn.onclick = () => {
        status.textContent = 'Selected ' + item.label + ' — sending to chat…';
        post({
          id: Date.now(),
          method: 'ui/message',
          params: {
            role: 'user',
            content: [{ type: 'text', text: item.promptTemplate }]
          }
        });
      };
      grid.appendChild(btn);
    });
  }

  tabs.forEach(tab => {
    tab.onclick = () => {
      activeCat = tab.dataset.cat || 'all';
      tabs.forEach(t => t.setAttribute('aria-pressed', String(t === tab)));
      render();
    };
  });

  window.addEventListener('message', (event) => {
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.method === 'ui/notifications/tool-result') {
      const cat = msg.params?.structuredContent?.category;
      if (cat && ['all', 'ai_video', 'ugc', 'image_style'].includes(cat)) {
        activeCat = cat;
        tabs.forEach(t => t.setAttribute('aria-pressed', String(t.dataset.cat === cat)));
        render();
      }
    }
  });

  render();
})();
</script>
</body>
</html>`;
}

export function aiStudioPickerResource() {
  const { domain, origins } = getAllowedOrigins();
  return {
    uri: AI_STUDIO_PICKER_URI,
    name: 'ZeroLens AI Video & UGC Template Picker',
    mimeType: MEDIA_MIME,
    text: getAiStudioPickerHtml(),
    _meta: {
      ui: { domain, prefersBorder: true, csp: { connectDomains: [], resourceDomains: origins } },
      'openai/ui': { availableDisplayModes: ['inline'] },
      'openai/widgetCSP': { connect_domains: [], resource_domains: origins },
      'openai/widgetDescription': 'Visual card picker for ZeroLens AI Video templates (Product Ad, Zack D 3D, Micro Drama, Collage B-Roll, Custom), UGC formats, and Image Styles.',
    },
  };
}
