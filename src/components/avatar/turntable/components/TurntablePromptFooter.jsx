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
      {error && (
        <div className="mx-4 mb-3 p-3 bg-red-950/50 border border-red-500/40 text-red-200 rounded-2xl flex items-start gap-2.5 z-30 shadow-xl font-sans">
          <span className="size-2 rounded-full bg-red-400 mt-1.5 shrink-0" />
          <div className="space-y-0.5 flex-1">
            <p className="text-xs font-bold text-red-300">Generation Notice</p>
            <p className="text-xs text-red-100/90 leading-relaxed">{error}</p>
          </div>
        </div>
      )}

      {!generating && activePrompt && (
        <div className="border-t border-white/[0.08] bg-[#080A0F]/90 backdrop-blur-xl z-20 font-sans">
          <button
            type="button"
            onClick={() => setPromptOpen(!promptOpen)}
            className="w-full flex items-center justify-between px-5 py-2.5 text-xs font-semibold text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-[#D5FF40]" />
              <span>Compiled Studio Prompt</span>
            </div>
            {promptOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>

          {promptOpen && (
            <div className="px-5 pb-3.5 pt-0.5">
              <div className="relative bg-[#0D1018] border border-white/[0.08] rounded-xl p-3 flex justify-between items-start">
                <p className="text-[#C0C2B8] font-mono text-[11px] leading-relaxed select-all pr-9 whitespace-pre-line max-h-36 overflow-y-auto custom-scrollbar">
                  {activePrompt}
                </p>
                <button
                  type="button"
                  onClick={copyPrompt}
                  aria-label="Copy compiled prompt"
                  className="absolute top-2.5 right-2.5 size-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-[#C0C2B8] hover:text-white flex items-center justify-center transition-colors border border-white/[0.08] cursor-pointer"
                  title="Copy Prompt"
                >
                  {copied ? (
                    <Check className="size-3.5 text-[#00FF87]" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
