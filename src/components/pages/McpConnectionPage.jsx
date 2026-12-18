import React, { useState } from 'react';
import {
  Copy,
  Check,
  ChevronDown,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';
import { useAppStore } from '../../store';
import { cn } from '../../lib/utils';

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

const WORKING_PROMPTS = [
  {
    label: 'Check Balance',
    prompt: 'Check my ZeroLens Shorts balance and account usage.',
  },
  {
    label: 'Generate Image',
    prompt: 'Use ZeroLens to generate a 9:16 cinematic photo of a sunlit mountain highway road trip.',
  },
  {
    label: 'Generate Video',
    prompt: 'Use ZeroLens to generate a 5-second cinematic video of ocean waves at golden hour.',
  },
  {
    label: 'List Projects',
    prompt: 'Show my recent ZeroLens projects.',
  },
];

export default function McpConnectionPage() {
  const [activeClient, setActiveClient] = useState('claude'); // 'claude' | 'chatgpt' | 'antigravity'
  const [copiedKey, setCopiedKey] = useState(null);
  const [openStep, setOpenStep] = useState(1);

  const showToast = useAppStore((state) => state.showToast);

  const baseOrigin =
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
      ? window.location.origin
      : 'https://zerolens.in';

  const mcpConnectorUrl = `${baseOrigin}/mcp`;
  const openApiUrl = `${baseOrigin}/openapi.json`;

  const antigravityConfig = JSON.stringify(
    {
      mcpServers: {
        zerolens: {
          serverUrl: mcpConnectorUrl,
        },
      },
    },
    null,
    2
  );

  const copyText = (text, key, toastLabel = 'Copied!') => {
    if (!text) return;
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    showToast?.(toastLabel, 'success');
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const clientTabs = [
    {
      id: 'claude',
      label: 'Claude',
      badge: 'Live',
      Logo: ClaudeLogo,
    },
    {
      id: 'chatgpt',
      label: 'ChatGPT',
      badge: 'MCP Live',
      Logo: ChatGptLogo,
    },
    {
      id: 'antigravity',
      label: 'Antigravity',
      badge: 'Google',
      Logo: AntigravityGoogleLogo,
    },
  ];

  const stepsByClient = {
    claude: [
      {
        num: 1,
        title: 'Copy the ZeroLens Connector Link',
        body: 'Tap the Copy Link button above to copy your ZeroLens MCP URL (https://zerolens.in/mcp).',
      },
      {
        num: 2,
        title: 'Add Connector inside Claude',
        body: 'Open Claude (web or desktop app) → go to Settings → Connectors → click Add Custom Connector. Give it the name "ZeroLens" and paste the copied link.',
      },
      {
        num: 3,
        title: 'Sign in with ZeroLens & Start Creating',
        body: 'Click Connect, sign in with your ZeroLens account, and approve access. You can now generate images, videos, and check your projects directly inside Claude.',
      },
    ],
    chatgpt: [
      {
        num: 1,
        title: 'Copy the ZeroLens MCP Connector URL',
        body: 'Tap Copy Link above to copy https://zerolens.in/mcp. Do NOT paste /openapi.json into ChatGPT MCP Connectors — /openapi.json is only for legacy Custom GPT Actions.',
      },
      {
        num: 2,
        title: 'Add ZeroLens in ChatGPT Apps & Connectors',
        body: 'In ChatGPT, open Settings → Apps & Connectors (or Developer Mode → Create App / Connector), enter name "ZeroLens", paste https://zerolens.in/mcp as the MCP Server URL, and choose OAuth authentication.',
      },
      {
        num: 3,
        title: 'Sign in with ZeroLens & Use All Tools + Skills',
        body: 'Click Create / Connect and sign in with your ZeroLens account. ChatGPT immediately gets all 19 ZeroLens tools and 50+ studio creative skills (filmmaking, ads, UGC, Rive/HyperFrames motion graphics, voiceover, SFX, and FFmpeg editing).',
      },
    ],
    antigravity: [
      {
        num: 1,
        title: 'Copy the MCP Server Config',
        body: 'Copy the ZeroLens server config snippet above (uses https://zerolens.in/mcp — no local setup required).',
      },
      {
        num: 2,
        title: 'Paste in Antigravity MCP Settings',
        body: 'In Google Antigravity, open MCP Servers → Manage MCP Servers → View raw config (mcp_config.json) → paste the snippet and save.',
      },
      {
        num: 3,
        title: 'Sign in & Use ZeroLens Tools',
        body: 'Click Refresh in Antigravity and sign in with your ZeroLens account when prompted. All ZeroLens image, video, and project tools will appear automatically.',
      },
    ],
  };

  const activeSteps = stepsByClient[activeClient] || stepsByClient.claude;

  return (
    <div className="w-full h-full min-h-screen bg-[#0A0B0E] text-white px-4 py-6 sm:p-8 pb-28 overflow-y-auto custom-scrollbar">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* ── CLEAN HEADER ── */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D5FF40]/12 border border-[#D5FF40]/30 text-[#D5FF40] text-[10px] font-black uppercase tracking-wider">
            <Sparkles size={11} />
            <span>Free for All Users</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Connect ZeroLens MCP
          </h1>
          <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
            Copy one link, paste it in Claude, ChatGPT, or Google Antigravity, sign in with your ZeroLens account, and create images &amp; videos directly from chat.
          </p>
        </div>

        {/* ── CLIENT SELECTOR TABS (Claude / ChatGPT / Antigravity) ── */}
        <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#12141C] border border-white/[0.08]">
          {clientTabs.map(({ id, label, badge, Logo }) => {
            const active = activeClient === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveClient(id);
                  setOpenStep(1);
                }}
                className={cn(
                  'py-2.5 px-2 sm:px-3 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer border',
                  active
                    ? 'bg-[#D5FF40]/12 border-[#D5FF40]/50 text-white shadow-sm'
                    : 'bg-transparent border-transparent text-[#A1A1AA] hover:text-white hover:bg-white/[0.04]'
                )}
              >
                <Logo className="w-5 h-5 shrink-0" />
                <div className="text-left min-w-0">
                  <span className="text-xs font-black block leading-tight truncate">{label}</span>
                  <span
                    className={cn(
                      'text-[9px] font-mono uppercase tracking-wider hidden sm:block',
                      active ? 'text-[#D5FF40]' : 'text-white/40'
                    )}
                  >
                    {badge}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* ── PRIMARY COPY CARD ── */}
        <div className="p-4 sm:p-5 rounded-3xl bg-[#12141C] border border-white/[0.08] space-y-4">
          {activeClient === 'claude' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <ClaudeLogo className="w-6 h-6 shrink-0" />
                  <div>
                    <h2 className="text-sm sm:text-base font-black text-white">
                      Claude Connector URL
                    </h2>
                    <p className="text-[11px] text-[#A1A1AA]">
                      Paste this link in Claude → Settings → Connectors
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold shrink-0">
                  <CheckCircle2 size={11} /> Working
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="flex-1 px-3.5 py-3 rounded-xl bg-[#0A0B0E] border border-[#2A2E3D] font-mono text-xs sm:text-sm text-[#D5FF40] select-all truncate">
                  {mcpConnectorUrl}
                </div>
                <button
                  type="button"
                  data-zl-action="generate"
                  onClick={() => copyText(mcpConnectorUrl, 'claude_url', 'Connector link copied!')}
                  className="px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'claude_url' ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedKey === 'claude_url' ? 'Copied!' : 'Copy Link'}</span>
                </button>
              </div>
            </>
          )}

          {activeClient === 'chatgpt' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <ChatGptLogo className="w-6 h-6 shrink-0" />
                  <div>
                    <h2 className="text-sm sm:text-base font-black text-white">
                      ChatGPT MCP Connector URL
                    </h2>
                    <p className="text-[11px] text-[#A1A1AA]">
                      Paste this link in ChatGPT → Settings → Apps &amp; Connectors (same tools &amp; skills as Claude)
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold shrink-0">
                  <CheckCircle2 size={11} /> Working
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="flex-1 px-3.5 py-3 rounded-xl bg-[#0A0B0E] border border-[#2A2E3D] font-mono text-xs sm:text-sm text-[#D5FF40] select-all truncate">
                  {mcpConnectorUrl}
                </div>
                <button
                  type="button"
                  data-zl-action="generate"
                  onClick={() => copyText(mcpConnectorUrl, 'gpt_mcp', 'ChatGPT MCP link copied!')}
                  className="px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'gpt_mcp' ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedKey === 'gpt_mcp' ? 'Copied!' : 'Copy Link'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[#A1A1AA]">
                <span>Legacy Custom GPT Actions (OpenAPI only): <code className="text-white/85">{openApiUrl}</code></span>
                <button
                  type="button"
                  onClick={() => copyText(openApiUrl, 'gpt_openapi', 'OpenAPI link copied!')}
                  className="text-[#D5FF40] font-bold hover:underline shrink-0 cursor-pointer"
                >
                  {copiedKey === 'gpt_openapi' ? 'Copied' : 'Copy OpenAPI'}
                </button>
              </div>
            </>
          )}

          {activeClient === 'antigravity' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <AntigravityGoogleLogo className="w-6 h-6 shrink-0" />
                  <div>
                    <h2 className="text-sm sm:text-base font-black text-white">
                      Google Antigravity MCP Config
                    </h2>
                    <p className="text-[11px] text-[#A1A1AA]">
                      Paste into Antigravity → MCP Servers → Raw Config
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-zl-action="generate"
                  onClick={() => copyText(antigravityConfig, 'agy_cfg', 'Antigravity config copied!')}
                  className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'agy_cfg' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'agy_cfg' ? 'Copied!' : 'Copy Config'}</span>
                </button>
              </div>

              <pre className="p-3.5 rounded-xl bg-[#0A0B0E] border border-[#2A2E3D] font-mono text-xs text-[#D5FF40] overflow-x-auto leading-relaxed">
                {antigravityConfig}
              </pre>
            </>
          )}
        </div>

        {/* ── EXPANDABLE STEP-BY-STEP GUIDE ── */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-black uppercase tracking-wider text-[#A1A1AA] px-1">
            Step-by-Step Setup
          </h3>
          <div className="space-y-2">
            {activeSteps.map((step) => {
              const isOpen = openStep === step.num;
              return (
                <div
                  key={step.num}
                  className={cn(
                    'rounded-2xl border transition overflow-hidden',
                    isOpen
                      ? 'bg-[#12141C] border-[#D5FF40]/40'
                      : 'bg-[#12141C]/60 border-white/[0.07] hover:border-white/15'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setOpenStep(isOpen ? null : step.num)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          'w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0',
                          isOpen
                            ? 'bg-[#D5FF40] text-[#0A0B0E]'
                            : 'bg-white/10 text-white/80'
                        )}
                      >
                        {step.num}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-white truncate">
                        {step.title}
                      </span>
                    </div>
                    <ChevronDown
                      size={15}
                      className={cn(
                        'text-[#94A3B8] shrink-0 transition-transform',
                        isOpen && 'rotate-180 text-[#D5FF40]'
                      )}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pl-[52px] text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                      {step.body}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── BASIC WORKING COMMANDS (TAP TO COPY) ── */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#A1A1AA] flex items-center gap-1.5">
              <MessageSquare size={12} className="text-[#D5FF40]" />
              <span>Try These Prompts After Connecting</span>
            </h3>
            <span className="text-[10px] text-white/40">Tap to copy</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {WORKING_PROMPTS.map((item, idx) => {
              const key = `prompt_${idx}`;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => copyText(item.prompt, key, 'Prompt copied!')}
                  className="p-3.5 rounded-2xl bg-[#12141C] border border-white/[0.08] hover:border-[#D5FF40]/45 text-left space-y-1.5 transition cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#D5FF40]">
                      {item.label}
                    </span>
                    <span className="text-[10px] text-white/50 group-hover:text-white flex items-center gap-1">
                      {copiedKey === key ? <Check size={11} className="text-[#D5FF40]" /> : <Copy size={11} />}
                      {copiedKey === key ? 'Copied' : 'Copy'}
                    </span>
                  </div>
                  <p className="text-xs text-white/85 leading-relaxed">
                    &ldquo;{item.prompt}&rdquo;
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
