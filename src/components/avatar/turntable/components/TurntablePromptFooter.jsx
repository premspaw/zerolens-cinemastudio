import React from 'react';
import { Sparkles, ChevronUp, ChevronDown, Check, Copy } from 'lucide-react';

export default function TurntablePromptFooter({
  error,
  generating,
  activePrompt,
  promptOpen,
  setPromptOpen,
  copied,
  copyPrompt,
}) {
  return (
    <>
      {/* ── Error Banner ────────────────────────────────────────────────────── */}
      {error && (
        <div className="mx-4 mb-3 p-3 bg-red-950/40 border border-red-500/40 text-red-200 rounded-xl flex items-start gap-2.5 z-30 shadow-2xl font-['Poppins',sans-serif]">
          <div className="w-2 h-2 rounded-full bg-red-400 mt-1 shrink-0 animate-ping" />
          <div className="space-y-0.5 flex-1">
            <p className="text-[9px] font-black uppercase tracking-wider text-red-300">Notice</p>
            <p className="text-xs font-medium leading-relaxed opacity-90">{error}</p>
          </div>
        </div>
      )}

      {/* ── Collapsible Compiled Prompt Footer ───────────────────────────────── */}
      {!generating && activePrompt && (
        <div className="border-t border-white/10 bg-black/80 backdrop-blur-xl z-20 font-['Poppins',sans-serif]">
          <button
            type="button"
            onClick={() => setPromptOpen(!promptOpen)}
            className="w-full flex items-center justify-between px-5 py-2.5 text-[9px] font-black uppercase tracking-wider text-white/60 hover:text-white transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-[#D5FF40]" />
              <span>Prompt Used</span>
            </div>
            {promptOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          
          {promptOpen && (
            <div className="px-5 pb-3 pt-0.5 space-y-2">
              <div className="relative bg-zinc-950/80 border border-white/10 rounded-xl p-3 flex justify-between items-start">
                <p className="text-white/70 font-mono text-[9px] leading-relaxed select-all pr-8 whitespace-pre-line">
                  {activePrompt}
                </p>
                <button
                  type="button"
                  onClick={copyPrompt}
                  className="absolute top-2 right-2 p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition-all border border-white/5 cursor-pointer"
                  title="Copy Prompt"
                >
                  {copied ? <Check className="w-3 h-3 text-[#D5FF40]" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

