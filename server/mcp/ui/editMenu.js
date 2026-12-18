import { EDIT_SHORTCUTS, editRequest, filterShortcuts, templateChoices } from '../../../src/config/editShortcuts.js';
import { MEDIA_MIME } from './mediaResult.js';

export const MENU_URI = 'ui://zerolens/edit-shortcuts-v2.html';
export const editMenuTool = {
  name: 'show_edit_menu',
  title: 'Show Edits and Animations',
  description: 'Show editing shortcuts or the animation template picker. Use section "animations" when asked to choose a style or browse animation templates. No files are changed and no credits are used.',
  inputSchema: { type: 'object', properties: { section: { type: 'string', enum: ['edits', 'animations'] } }, additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  _meta: { ui: { resourceUri: MENU_URI } },
};

export const editChoices = EDIT_SHORTCUTS.map(item => ({
  id: item.id, label: item.label, text: editRequest(item),
}));

export function menuChoices(section) {
  if (section === 'animations') return { section, templates: templateChoices.map(({ id, label }) => ({ id, label })) };
  return { section: 'edits', shortcuts: editChoices.map(({ id, label }) => ({ shortcut: '/' + id, label })) };
}

// Standalone iframe script. Only the explicitly reviewed message goes back to chat.
function mountMenu(items, templates, filter) {
  const byId = id => document.getElementById(id);
  const search = byId('search');
  const list = byId('choices');
  const draft = byId('draft');
  const submit = byId('submit');
  const status = byId('status');
  const post = data => window.parent.postMessage({ jsonrpc: '2.0', ...data }, '*');
  let active = 0, visible = items, pending, timer;
  let animations = false;
  function showSection(isAnimation) {
    animations = isAnimation;
    active = 0;
    search.value = '';
    search.placeholder = animations ? 'Find a style, like Clay 3D' : 'Try /split or /zoom';
    byId('edits').setAttribute('aria-pressed', String(!animations));
    byId('animations').setAttribute('aria-pressed', String(animations));
    byId('intent').hidden = !animations;
    byId('review').hidden = true;
    render();
  }
  byId('edits').onclick = () => { showSection(false); search.focus(); };
  byId('animations').onclick = () => { showSection(true); search.focus(); };
  byId('as-draft').onchange = () => { byId('review').hidden = true; };
  function choose(item) {
    if (item.id === 'templates') {
      showSection(true);
      search.focus();
      return;
    }
    draft.value = animations && byId('as-draft').checked ? item.draft : item.text;
    status.textContent = '';
    byId('review').hidden = false;
    draft.focus();
    draft.select();
  }
  function render() {
    visible = filter(animations ? templates : items, '/' + search.value.trim().replace(/^\//, ''));
    list.replaceChildren();
    visible.forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = 'choice-' + item.id;
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', String(index === active));
      button.tabIndex = -1;
      button.append(item.label);
      const code = document.createElement('span');
      code.textContent = animations ? '↗' : '/' + item.id;
      button.append(code);
      button.onclick = () => choose(item);
      list.append(button);
    });
    if (visible.length) {
      search.setAttribute('aria-activedescendant', list.children[active].id);
      list.scrollTop = Math.max(0, list.children[active].offsetTop - 88);
    } else {
      search.removeAttribute('aria-activedescendant');
      list.textContent = animations ? 'No matching templates. Try Clay or Map.' : 'No matching edits. Try /split or /trim.';
    }
  }
  search.oninput = () => { active = 0; render(); };
  search.onkeydown = event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      search.value = '';
      active = 0;
      render();
    } else if (visible.length && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      active = (active + (event.key === 'ArrowUp' ? -1 : 1) + visible.length) % visible.length;
      render();
    } else if (event.key === 'Enter' && visible[active]) {
      event.preventDefault();
      choose(visible[active]);
    }
  };
  function finish(ok) {
    clearTimeout(timer);
    pending = null;
    submit.disabled = false;
    status.textContent = ok ? 'Sent to chat.' : 'Check the conversation. If the message is missing, copy and paste it into chat.';
  }
  submit.onclick = async () => {
    const text = draft.value.trim();
    if (!text || pending) return;
    const id = pending = 'send-' + Date.now();
    submit.disabled = true;
    status.textContent = 'Sending to chat';
    timer = setTimeout(() => finish(false), 10000);
    if (window.openai?.sendFollowUpMessage) {
      try {
        await window.openai.sendFollowUpMessage({ prompt: text });
        if (pending === id) finish(true);
      } catch { if (pending === id) finish(false); }
    } else {
      post({ id, method: 'ui/message', params: { role: 'user', content: [{ type: 'text', text }] } });
    }
  };
  window.addEventListener('message', event => {
    const msg = event.data;
    if (event.source !== window.parent || msg?.jsonrpc !== '2.0') return;
    if (msg.id === 'init' && msg.result) {
      post({ method: 'ui/notifications/initialized', params: {} });
      new ResizeObserver(() => post({
        method: 'ui/notifications/size-changed', params: { height: document.body.offsetHeight }
      })).observe(document.body);
    } else if (msg.method === 'ui/notifications/tool-result' && msg.params?.structuredContent?.section === 'animations' && !animations && !search.value && byId('review').hidden) {
      showSection(true);
    } else if (pending && msg.id === pending) {
      finish(!!msg.result && !msg.result.isError);
    }
  });
  showSection(window.openai?.toolOutput?.section === 'animations');
  post({ id: 'init', method: 'ui/initialize', params: {
    protocolVersion: '2026-01-26', appInfo: { name: 'ZeroLens', version: '1.0.0' }, appCapabilities: {}
  } });
}

export function editMenuResource() {
  const items = JSON.stringify(editChoices).replaceAll('<', '\\u003c');
  const templates = JSON.stringify(templateChoices).replaceAll('<', '\\u003c');
  return {
    uri: MENU_URI,
    mimeType: MEDIA_MIME,
    _meta: {
      ui: { domain: new URL(process.env.PUBLIC_APP_URL || 'https://zerolens.in').origin, prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } },
      'openai/widgetDescription': 'Choose an edit or animation template and review a message before sending it to chat.',
    },
    text: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ZeroLens Editing Shortcuts</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:16px;background:#10121a;color:white;font:14px/1.5 system-ui}
h2{font-size:16px;margin:0}p{color:#c0c2b8;margin:4px 0 10px}
input,textarea,button{font:inherit;border-radius:10px;color:inherit}
#search,textarea{display:block;width:100%;background:#0a0b0e;padding:10px;border:1px solid #414659}
nav{display:flex;gap:6px;margin-bottom:10px}nav button{flex:1;background:#242631}
nav [aria-pressed=true]{background:#303d18;color:#d5ff40}#intent{margin:8px 0 12px}#as-draft{accent-color:#d5ff40}
:focus-visible{outline:2px solid #d5ff40;outline-offset:-2px}
#choices{position:relative;max-height:194px;overflow:auto;margin-top:8px;overscroll-behavior:contain}
button{cursor:pointer;border:none;font-weight:600;padding:10px;min-height:44px}
#choices button{width:100%;display:flex;justify-content:space-between;background:transparent}
#choices button:hover,#choices [aria-selected=true]{background:#252d20;color:#d5ff40}
span{font:13px/1.7 monospace;color:#c0c2b8}#review{margin-top:12px}textarea{resize:vertical;margin:6px 0 10px}
#submit{background:#d5ff40;color:#0a0b0e;padding-inline:18px}#submit:disabled{opacity:.6}
#status{color:#c0c2b8;margin-top:6px}
</style><body>
<h2>ZeroLens Studio</h2>
<p>Pick a shortcut or a style. Edit the example before sending.</p>
<nav><button id="edits" type="button">Editing Shortcuts</button><button id="animations" type="button">Animation Templates</button></nav>
<div id="intent" hidden><label><input type="checkbox" id="as-draft"> Get a draft link to finish in ZeroLens</label></div>
<input id="search" role="combobox" aria-expanded="true" aria-controls="choices" aria-label="Search edits" autocomplete="off" placeholder="Try /split or /zoom">
<div id="choices" role="listbox" aria-label="Editing shortcuts"></div>
<div id="review" hidden>
<label for="draft">Your message</label>
<textarea id="draft" rows="4"></textarea>
<button id="submit" type="button">Send to Chat</button>
<div role="status" id="status"></div>
</div>
<script>(${mountMenu.toString()})(${items}, ${templates}, ${filterShortcuts.toString()});</script></body></html>`,
  };
}
