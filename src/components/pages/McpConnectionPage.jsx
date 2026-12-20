import React, { useEffect, useRef, useState } from 'react';
import { AudioLines, Check, Copy, ExternalLink, Film, Loader2, PlugZap, Upload, X } from 'lucide-react';
import { getApiUrl } from '../../config/apiConfig';
import { cn } from '../../lib/utils';
import EditShortcutField from '../common/EditShortcutField';
import { templateChoices } from '../../config/editShortcuts';
import { buildMcpPrompts, getMcpServerUrl, MEDIA_FORMATS, MCP_UPLOAD_MB, uploadMcpMedia } from './mcpMedia';

// Official brand logos (crisp inline SVGs — always sharp on mobile & desktop)
function ClaudeLogo({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#D97757" />
      <path
        d="M12 4.5v15M4.5 12h15M6.7 6.7l10.6 10.6M17.3 6.7L6.7 17.3"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2.2" fill="#D97757" />
    </svg>
  );
}

function ChatGptLogo({ className = 'w-5 h-5' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-md bg-black border border-white/15 p-0.5 shrink-0',
        className
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-full h-full" fill="#FFFFFF">
        <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
      </svg>
    </span>
  );
}

function MetaLogo({ className = 'w-5 h-5' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center overflow-hidden rounded-md bg-white shrink-0',
        className
      )}
      aria-hidden="true"
    >
      <img
        src="/icons/cinema/engines/muse-2-logo.png?v=1"
        alt="Meta Muse"
        className="w-full h-full object-cover"
      />
    </span>
  );
}

function AntigravityGoogleLogo({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#FFFFFF" />
      <path
        d="M19.2 12.2c0-.5-.05-1-.14-1.45H12v2.85h4.05a3.46 3.46 0 0 1-1.5 2.27v1.88h2.43c1.42-1.31 2.22-3.24 2.22-5.55Z"
        fill="#4285F4"
      />
      <path
        d="M12 19.5c2.03 0 3.73-.67 4.98-1.82l-2.43-1.88c-.67.45-1.54.72-2.55.72-1.96 0-3.62-1.32-4.21-3.1H5.28v1.94A7.5 7.5 0 0 0 12 19.5Z"
        fill="#34A853"
      />
      <path
        d="M7.79 13.42a4.5 4.5 0 0 1 0-2.84V8.64H5.28a7.5 7.5 0 0 0 0 6.72l2.51-1.94Z"
        fill="#FBBC05"
      />
      <path
        d="M12 7.48c1.1 0 2.09.38 2.87 1.12l2.15-2.15C15.72 5.24 14.03 4.5 12 4.5a7.5 7.5 0 0 0-6.72 4.14l2.51 1.94c.59-1.78 2.25-3.1 4.21-3.1Z"
        fill="#EA4335"
      />
    </svg>
  );
}

const linkStyle = 'inline-flex items-center gap-1 font-semibold text-[#D5FF40] hover:underline focus-visible:ring-2 focus-visible:ring-[#D5FF40]';
const WORKING_PROMPTS = [
  { label: 'Balance Prompt', prompt: 'Check my ZeroLens credit balance and account usage.' },
  { label: 'Image Prompt', prompt: 'Plan a 9:16 cinematic photo of a sunlit mountain highway road trip with ZeroLens. Ask before spending credits.' },
  { label: 'Video Prompt', prompt: 'Plan a 5-second ZeroLens video of ocean waves at golden hour. Ask before spending credits.' },
];

const CLIENTS = [
  {
    id: 'chatgpt', label: 'ChatGPT', Logo: ChatGptLogo,
    steps: <>
      On ChatGPT web, open <a className={linkStyle} href="https://chatgpt.com/plugins" target="_blank" rel="noopener noreferrer">Plugins <ExternalLink size={12} /></a> → + → <strong>Add custom MCP server</strong>. Name it ZeroLens, paste the URL, choose OAuth and create the plugin. Install it and sign in with the same ZeroLens account.
    </>,
    note: <>Missing that option? Custom servers require an eligible workspace and permission. Ask your admin or use an available ZeroLens plugin. <a className={linkStyle} href="https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt" target="_blank" rel="noopener noreferrer">Check access <ExternalLink size={12} /></a></>,
  },
  {
    id: 'claude', label: 'Claude', Logo: ClaudeLogo,
    steps: <>In Claude, go to Connectors → + Add → <strong>Add custom connector</strong>. Paste this URL and continue. Select Connect and sign in with your ZeroLens account.</>,
    note: <>On a managed workspace, an owner may need to add the connector first. <a className={linkStyle} href="https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp" target="_blank" rel="noopener noreferrer">Claude setup guide <ExternalLink size={12} /></a></>,
  },
  {
    id: 'meta-muse', label: 'Meta Muse', Logo: MetaLogo,
    steps: <>
      Open Meta Muse and say <strong>&ldquo;Connect ZeroLens MCP.&rdquo;</strong> Paste this live MCP URL (<code className="text-[#D5FF40]">https://zerolens.in/api/mcp</code>) and sign in on the secure connect link Muse gives you — never paste API keys in chat. Muse verifies by checking your ZeroLens credit balance.
    </>,
    note: <>Uses the ZeroLens Meta Muse skill (<code className="text-white/80">zerolens-mcp</code>) with slash commands like <code className="text-white/80">/ugc</code>, <code className="text-white/80">/product</code>, <code className="text-white/80">/cinema</code>, <code className="text-white/80">/voiceover</code>, <code className="text-white/80">/edit</code>, and <code className="text-white/80">/marketing</code>. Not in Muse&rsquo;s built-in Connectors list yet — saying &ldquo;Connect ZeroLens MCP&rdquo; is the direct route.</>,
  },
  {
    id: 'antigravity', label: 'Antigravity', Logo: AntigravityGoogleLogo,
    steps: <>Open Antigravity → MCP Servers → Manage MCP Servers → <strong>View raw config</strong>. Merge the ZeroLens entry into your config, refresh and sign in with your ZeroLens account.</>,
  },
];

const TEST_PROMPT = 'Show me my recent ZeroLens projects without spending any credits.';
const MENU_PROMPT = 'ZeroLens, show me the video editing shortcuts.';

function CopyButton({ text, label, primary = false, disabled = false }) {
  const [state, setState] = useState('idle');
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('manual');
    }
  }
  return (
    <div className="min-w-0 shrink-0">
      <button type="button" disabled={disabled} onClick={copy} aria-live="polite" className={cn(
        'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-bold cursor-pointer focus-visible:ring-2 focus-visible:ring-white active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40',
        primary ? 'border-[#D5FF40] bg-[#D5FF40] text-[#0A0B0E] hover:bg-[#C0EC2B]' : 'border-white/15 bg-white/5 text-white hover:border-[#D5FF40]/60'
      )}>
        {state === 'copied' ? <Check size={15} /> : <Copy size={15} />}
        {state === 'copied' ? 'Copied' : label}
      </button>
      {state === 'manual' && (
        <label className="mt-2 block text-xs text-[#C0C2B8]">
          Select and copy manually
          <textarea readOnly value={text} autoFocus onFocus={e => e.target.select()} className="mt-1 block w-full rounded-lg bg-black p-2 text-white" />
        </label>
      )}
    </div>
  );
}

function Step({ number, title, children }) {
  return (
    <section className="grid min-w-0 grid-cols-[28px_minmax(0,1fr)] gap-3 sm:gap-4">
      <span className="grid size-7 place-items-center rounded-full bg-[#D5FF40]/10 text-sm font-bold tabular-nums text-[#D5FF40]">{number}</span>
      <div className="min-w-0 space-y-3">
        <h2 className="text-base font-bold leading-7 text-white">{title}</h2>
        {children}
      </div>
    </section>
  );
}

function MediaPicker({ kind, media, onChange }) {
  const input = useRef(null);
  const request = useRef(null);
  const busy = media?.busy;
  const [error, setError] = useState('');
  useEffect(() => () => request.current?.abort(), []);

  const isVideo = kind === 'video';
  const Icon = isVideo ? Film : AudioLines;
  const formats = Object.keys(MEDIA_FORMATS[kind]);
  const label = isVideo ? 'Video' : 'Audio';

  async function upload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const controller = new AbortController();
    request.current = controller;
    setError('');
    onChange({ busy: true });
    try {
      const url = await uploadMcpMedia(kind, file, getApiUrl('/api/upload-asset'), controller.signal);
      if (!controller.signal.aborted) onChange({ name: file.name, url });
    } catch (err) {
      if (controller.signal.aborted) return;
      onChange(null);
      setError(err instanceof TypeError ? 'Upload failed. Check your connection and retry.' : err.message);
    }
  }

  return (
    <div className="min-w-0">
      <input hidden ref={input} type="file" aria-label={label + ' file'} accept={formats.map(ext => '.' + ext).join(',')} onChange={upload} />
      {media?.url ? (
        <div className="flex items-center justify-between gap-1 rounded-xl border border-[#D5FF40]/35 bg-[#D5FF40]/5 py-2 pl-3 pr-1">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D5FF40]" role="status"><Check size={14} />{label} uploaded</div>
            <a className="mt-1 block truncate text-xs text-white underline underline-offset-2" href={media.url} target="_blank" rel="noopener noreferrer">{media.name}</a>
          </div>
          <button type="button" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-neutral-300 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#D5FF40]" aria-label={'Remove ' + kind + ' from prompts'} title="Remove from prompts" onClick={() => onChange(null)}><X size={17} /></button>
        </div>
      ) : (
        <button type="button" disabled={busy} aria-busy={busy} aria-label={(busy ? 'Uploading ' : 'Upload ') + label}
          aria-description={formats.join(', ').toUpperCase() + ', up to ' + MCP_UPLOAD_MB + ' MB'}
          onClick={() => input.current?.click()} className="flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-xl border border-dashed border-white/25 bg-white/[0.03] px-3 text-left hover:border-[#D5FF40] hover:bg-[#D5FF40]/5 focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:cursor-wait">
          <Icon className="size-5 shrink-0 text-[#D5FF40]" />
          <span className="flex-1" aria-live="polite">
            <span className="block text-sm font-bold text-white">{busy ? 'Uploading ' + kind : 'Upload ' + label}</span>
            <span className="text-[11px] uppercase text-neutral-400">{formats.join(' · ')}</span>
          </span>
          {busy ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Upload size={15} />}
        </button>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-rose-300">{error}</p>}
    </div>
  );
}

export default function McpConnectionPage() {
  const [client, setClient] = useState(CLIENTS[0]);
  const [media, setMedia] = useState({});
  const [selection, setSelection] = useState(null);
  const [templateId, setTemplateId] = useState('');
  const [draft, setDraft] = useState(null);
  const uploading = media.video?.busy || media.audio?.busy;
  const prompts = buildMcpPrompts({ video: media.video?.url, audio: media.audio?.url });
  const command = prompts.find(prompt => prompt.id === selection) || prompts[0];
  const animation = ['animate', 'templates', 'draft', 'voiceover'].includes(command.id);
  const template = animation && templateChoices.find(item => item.id === templateId);
  const suggested = !template ? command.text
    : command.id === 'voiceover' ? 'Use the ZeroLens ' + template.label + ' style. ' + command.text
    : command.id === 'draft' ? template.draft : template.text;
  const message = draft ?? suggested;
  const copyText = [message.trim(), ...command.links].join('\n');
  const isConfig = client.id === 'antigravity';
  const isChatGPT = client.id === 'chatgpt';
  const serverUrl = getMcpServerUrl(window.location);
  const connection = isConfig ? JSON.stringify({ mcpServers: { zerolens: { serverUrl } } }, null, 2) : serverUrl;

  return (
    <div className="min-h-dvh bg-[#0A0B0E] px-4 pb-28 pt-6 text-white sm:px-8 sm:pt-9">
      <main className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D5FF40]">
            <PlugZap size={16} /> MCP Settings
          </div>
          <h1 className="text-balance text-2xl font-black tracking-tight sm:text-3xl">Connect to MCP</h1>
          <p className="text-pretty text-sm text-[#C0C2B8]">Edit a clip or make an animation with {client.label}. Get a video in chat or open an animation brief in ZeroLens. Your open editing timeline stays unchanged.</p>
        </header>

        <div role="group" aria-label="Choose your chat app" className="grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-[#12141C] p-1">
          {CLIENTS.map(item => (
            <button key={item.id} type="button" aria-pressed={client.id === item.id} onClick={() => setClient(item)} className={cn(
              'flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs font-bold focus-visible:ring-2 focus-visible:ring-[#D5FF40] sm:flex-row sm:gap-2',
              item.id === client.id ? 'border-[#D5FF40]/50 bg-[#D5FF40]/10 text-white' : 'border-transparent text-[#C0C2B8] hover:bg-white/5'
            )}>
              <item.Logo className="size-5 shrink-0" />{item.label}
            </button>
          ))}
        </div>

        <div className="space-y-6 text-pretty text-[13px] leading-relaxed text-[#C0C2B8] [&_strong]:text-white">
          <Step number="1" title={'Connect ZeroLens to ' + client.label}>
            <div className={cn('flex flex-col gap-2', !isConfig && 'sm:flex-row sm:items-center')}>
              <pre className="min-w-0 flex-1 select-all overflow-x-auto rounded-xl border border-white/10 bg-[#12141C] p-3 font-mono text-xs leading-5 text-[#D5FF40]">{connection}</pre>
              <CopyButton key={client.id} text={connection} label={isConfig ? 'Copy Config' : 'Copy Server URL'} primary />
            </div>
            <p>{client.steps}</p>
            {client.note && <p className="text-xs leading-5 text-neutral-400">{client.note}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>Already connected? Ask {client.label} to list your ZeroLens projects.</p>
              <CopyButton text={TEST_PROMPT} label="Copy Test Prompt" />
            </div>
          </Step>

          <Step number="2" title="Upload Your Media Here">
            <p>Choose a clip to edit, a voiceover to animate or both to mix sound. Skip this step for a text animation. We add the file links to the prompts below.</p>
            <p id="mcp-link-privacy" className="text-xs leading-5"><strong>Anyone with the link can open your upload.</strong> Use shareable files only, up to {MCP_UPLOAD_MB} MB each. Removing a link from a prompt leaves the upload online.</p>
            <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-describedby="mcp-link-privacy" aria-label="Upload media">
              {['video', 'audio'].map(kind => (
                <MediaPicker key={kind} kind={kind} media={media[kind]} onChange={value => {
                  setMedia(previous => ({ ...previous, [kind]: value }));
                  // Preserve a user's chosen shortcut and wording while files attach.
                  if (draft?.trimStart().startsWith('/')) setDraft(null);
                }} />
              ))}
            </div>
          </Step>

          <Step number="3" title={'Send a Prompt in ' + client.label}>
            <p>Type <strong>/</strong> below to choose an edit. Adjust the wording, then copy the message. {isChatGPT ? 'In ChatGPT, type @, select ZeroLens and paste it.' : 'Enable ZeroLens in your chat and paste it.'} Check the cost before approving.</p>
            {uploading ? <p role="status">Preparing your prompt with the uploaded links.</p> : (
              <div className="space-y-3 rounded-2xl border border-white/10 bg-[#12141C] p-3 focus-within:border-[#D5FF40]/50">
                {animation && (
                  <div className="space-y-2 border-b border-white/10 pb-3">
                    <label className="flex flex-wrap items-center gap-2 font-semibold text-white">
                      Animation Template
                      <select value={templateId} className="min-h-11 min-w-0 flex-auto cursor-pointer rounded-lg border border-white/15 bg-[#0A0B0E] px-2 text-sm focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
                        onChange={event => {
                          setTemplateId(event.target.value);
                          if (command.id === 'templates' && event.target.value) setSelection('animate');
                          setDraft(null);
                        }}>
                        <option value="">Choose a style</option>
                        {templateChoices.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                      </select>
                    </label>
                    {command.id !== 'voiceover' && (
                      <label className="flex min-h-9 cursor-pointer items-center gap-2">
                        <input type="checkbox" className="size-4 accent-[#D5FF40]" checked={command.id === 'draft'}
                          onChange={event => { setSelection(event.target.checked ? 'draft' : 'animate'); setDraft(null); }} />
                        Get a draft link to finish in ZeroLens
                      </label>
                    )}
                    <p className="text-xs leading-5 text-neutral-400">
                      {command.id === 'draft' ? 'The link opens Generate Motion without spending credits. Anyone with it can read the brief.' : 'Choose a style first, then replace the example with your idea.'}
                    </p>
                  </div>
                )}
                <EditShortcutField
                  aria-label="Editing request" commands={prompts} value={message}
                  suggested={draft === null} onChange={setDraft}
                  onPick={id => { setSelection(id); setDraft(null); if (id === 'templates') setTemplateId(''); }}
                  rows={4} placeholder="Describe your edit or type /"
                  className="resize-y bg-transparent text-sm leading-6 text-white focus-visible:outline-none"
                />
                {command.missing && <p className="text-xs text-[#C0C2B8]">Upload {command.missing} above or use a file already shared in chat.</p>}
                {command.links.map(link => <p key={link} className="select-all text-xs text-[#C0C2B8] [overflow-wrap:anywhere]">{link}</p>)}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                  <span className="text-xs font-semibold text-[#D5FF40]">{command.label}</span>
                  <CopyButton key={copyText} text={copyText} disabled={!message.trim() || message.trimStart().startsWith('/')} label="Copy Prompt" primary />
                </div>
              </div>
            )}
            {!isConfig && (
              <div className="flex flex-wrap items-center gap-3">
                <p className="min-w-[12rem] flex-1">In <a href={isChatGPT ? 'https://chatgpt.com/' : 'https://claude.ai/new'} target="_blank" rel="noopener noreferrer" className={linkStyle}>{client.label} <ExternalLink size={13} /></a>, ask “{MENU_PROMPT}” Use / inside the ZeroLens panel or choose from the list in chat.</p>
                <CopyButton text={MENU_PROMPT} label="Copy Menu Request" />
              </div>
            )}
          </Step>

          <Step number="4" title="Get Your Result">
            <p>Open a draft link to review the brief in <strong>Generate Motion</strong>. Transcripts appear in chat. For video, ask in the same chat for the MP4 link. Download it and use <strong>AI Reel Editor → Edit Your Footage → Choose Raw Videos</strong> to edit it further.</p>
            <CopyButton text={prompts.find(item => item.id === 'status').text} label="Copy Status Prompt" />
          </Step>
        </div>

        <details className="border-t border-white/10 pt-4 text-sm">
          <summary className="cursor-pointer py-2 font-bold focus-visible:ring-2 focus-visible:ring-[#D5FF40]">More ZeroLens Prompts</summary>
          {WORKING_PROMPTS.map(item => (
            <div key={item.label} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 py-3">
              <p className="min-w-[12rem] flex-1 text-xs leading-5 text-[#C0C2B8]">{item.prompt}</p>
              <CopyButton text={item.prompt} label={'Copy ' + item.label} />
            </div>
          ))}
        </details>
      </main>
    </div>
  );
}
