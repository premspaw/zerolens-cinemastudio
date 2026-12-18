import React from 'react';
import { Cpu, Copy, Check, ArrowUpRight } from 'lucide-react';
import { getMcpServerUrl } from '../../pages/mcpMedia';

export default function SettingsMcpTab({ handleCopyMcp, copiedMcpKey }) {
  const serverUrl = getMcpServerUrl(window.location);

  return (
    <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-black/40 border border-white/[0.08] backdrop-blur-xl space-y-5 sm:space-y-6 font-['Poppins',sans-serif]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[9px] sm:text-[10px] font-mono text-[#D5FF40] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#D5FF40]/10 border border-[#D5FF40]/30">
              Model Context Protocol v2.0
            </span>
          </div>
          <h3 className="text-base sm:text-xl font-black uppercase text-white tracking-tight flex items-center gap-2">
            <Cpu className="w-5 h-5 text-[#D5FF40]" />
            <span>ChatGPT &amp; Claude Connectors</span>
          </h3>
          <p className="text-xs text-[#C0C2B8] mt-1 max-w-2xl leading-relaxed">
            Connect your chat app, upload a video or voiceover and copy a prompt to start editing.
          </p>
        </div>

        <a
          href="/mcp-connection" target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D5FF40] px-4 text-xs font-bold text-black hover:bg-[#C0EC2B] focus-visible:ring-2 focus-visible:ring-white"
        >
          Open MCP Settings <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>

      {/* Public Links Cards */}
      <div className="space-y-3">
        <h4 className="text-xs font-black uppercase tracking-wider text-white">Public Connection Links</h4>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* 1. ChatGPT OpenAPI Link */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.02] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <span>🌐</span> Legacy OpenAPI Actions
              </span>
              <button
                type="button"
                onClick={() => handleCopyMcp(`${serverUrl}/openapi.json`, 'openapi_spec')}
                className="text-[10px] font-bold text-[#D5FF40] hover:underline flex items-center gap-1 cursor-pointer"
              >
                {copiedMcpKey === 'openapi_spec' ? <Check size={11} /> : <Copy size={11} />}
                <span>{copiedMcpKey === 'openapi_spec' ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
            <code className="block p-2 rounded-lg bg-black/60 text-emerald-300 font-mono text-[10px] sm:text-[11px] truncate select-all">
              {serverUrl}/openapi.json
            </code>
            <p className="text-[10px] text-[#C0C2B8]">For existing OpenAPI integrations only. Use MCP Settings for ChatGPT.</p>
          </div>

          {/* 2. Claude Desktop Remote SSE */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.02] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <span>⚡</span> Legacy SSE Connector
              </span>
              <button
                type="button"
                onClick={() => handleCopyMcp(`${serverUrl}/sse`, 'sse_url')}
                className="text-[10px] font-bold text-[#D5FF40] hover:underline flex items-center gap-1 cursor-pointer"
              >
                {copiedMcpKey === 'sse_url' ? <Check size={11} /> : <Copy size={11} />}
                <span>{copiedMcpKey === 'sse_url' ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
            <code className="block p-2 rounded-lg bg-black/60 text-amber-300 font-mono text-[10px] sm:text-[11px] truncate select-all">
              {serverUrl}/sse
            </code>
            <p className="text-[10px] text-[#C0C2B8]">Use only with a client that explicitly requests an SSE endpoint.</p>
          </div>

          {/* 3. Streamable HTTP MCP (MCP 2.0) */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.02] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                <span>🚀</span> ChatGPT &amp; Claude MCP Connector
              </span>
              <button
                type="button"
                onClick={() => handleCopyMcp(serverUrl, 'streamable_url')}
                className="text-[10px] font-bold text-[#D5FF40] hover:underline flex items-center gap-1 cursor-pointer"
              >
                {copiedMcpKey === 'streamable_url' ? <Check size={11} /> : <Copy size={11} />}
                <span>{copiedMcpKey === 'streamable_url' ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
            <code className="block p-2 rounded-lg bg-black/60 text-cyan-300 font-mono text-[10px] sm:text-[11px] truncate select-all">
              {serverUrl}
            </code>
            <p className="text-[10px] text-[#C0C2B8]">Use this server URL with ChatGPT Plugins, Claude or Antigravity.</p>
          </div>

          {/* 4. Direct REST Action API */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.02] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-fuchsia-400 flex items-center gap-1.5">
                <span>🛠️</span> Direct Tool Execution API
              </span>
              <button
                type="button"
                onClick={() => handleCopyMcp(`${serverUrl}/action/`, 'action_url')}
                className="text-[10px] font-bold text-[#D5FF40] hover:underline flex items-center gap-1 cursor-pointer"
              >
                {copiedMcpKey === 'action_url' ? <Check size={11} /> : <Copy size={11} />}
                <span>{copiedMcpKey === 'action_url' ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
            <code className="block p-2 rounded-lg bg-black/60 text-fuchsia-300 font-mono text-[10px] sm:text-[11px] truncate select-all">
              {serverUrl}/action/:toolName
            </code>
            <p className="text-[10px] text-[#C0C2B8]">Trigger any studio tool via standard JSON POST from your scripts or n8n.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

