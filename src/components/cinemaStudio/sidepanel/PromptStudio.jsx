import React from 'react';
import { Sparkles, Loader2, Wand2, Video, Music } from 'lucide-react';
import { cn } from '../../../lib/utils';

export function PromptStudio({
  placeholderText,
  handleVertexMcpEnhancePrompt,
  isMcpEnhancing,
  handleAstraWritePrompt,
  isAstraWriting,
  mentionSearch,
  availableMentionItems = [],
  selectMention,
  textareaRef,
  localPrompt = '',
  handlePromptChange,
  handlePromptBlur,
  updateCursorState,
  lastPreview,
  firstPreview,
  panelTab,
  omniMultiImages = [],
  omniMultiVideos = [],
  insertTagAtCursor
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-[10px] font-black uppercase tracking-[0.16em] text-neutral-400 flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-[#c8f135]" />
          <span>Creative Scene Prompt</span>
        </label>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleVertexMcpEnhancePrompt}
            disabled={isMcpEnhancing}
            className="px-2 py-0.5 rounded-lg bg-neutral-800/80 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white text-[9px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
            title="Use Google Cloud Vertex AI Gemini MCP to expand into a production-ready cinematic prompt"
          >
            {isMcpEnhancing ? (
              <>
                <Loader2 className="size-2.5 animate-spin text-[#c8f135]" />
                <span>Expanding</span>
              </>
            ) : (
              <>
                <Sparkles className="size-2.5 text-[#c8f135]" />
                <span>Gemini MCP</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleAstraWritePrompt}
            disabled={isAstraWriting}
            className="px-2 py-0.5 rounded-lg bg-neutral-800/80 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white text-[9px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none"
            title="Use Astra to understand your complete scenario and write a cinematic prompt"
          >
            {isAstraWriting ? (
              <>
                <Loader2 className="size-2.5 animate-spin text-[#c8f135]" />
                <span>Writing</span>
              </>
            ) : (
              <>
                <Wand2 className="size-2.5 text-neutral-300" />
                <span>Astra AI Write</span>
              </>
            )}
          </button>
          <span className="text-[9px] font-mono text-neutral-500 hidden sm:inline">
            Type <code className="text-[#c8f135]">@</code> to tag
          </span>
        </div>
      </div>

      {/* Responsive Prompt Box with Floating Autocomplete */}
      <div className="relative w-full">
        {mentionSearch !== null && (
          <div 
            className="absolute bottom-full mb-2 left-0 right-0 bg-[#12141d] border border-zinc-700 rounded-2xl p-1.5 shadow-[0_25px_80px_rgba(0,0,0,1)] max-h-56 overflow-y-auto custom-scrollbar z-[250]"
            style={{ backgroundColor: '#12141d' }}
          >
            {(() => {
              const query = (mentionSearch || '').trim().toLowerCase();
              const matched = availableMentionItems.filter(item => 
                !query || 
                (item.name && item.name.toLowerCase().includes(query)) || 
                (item.category && item.category.toLowerCase().includes(query))
              );

              if (matched.length === 0) {
                return (
                  <div className="p-3 text-center text-[10px] text-zinc-500 font-mono">
                    No reference items found
                  </div>
                );
              }

              return matched.map((item, idx) => (
                <button
                  key={item.id || idx}
                  type="button"
                  onClick={() => selectMention(item)}
                  className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-semibold flex items-center gap-2 hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-all cursor-pointer"
                >
                  {item.imageUrl ? (
                    <img src={item.imageUrl} className="size-5 rounded object-cover border border-white/20" alt={item.name} />
                  ) : item.isVideo ? (
                    <Video className="size-4 text-cyan-400" />
                  ) : item.isAudio ? (
                    <Music className="size-4 text-amber-400" />
                  ) : null}
                  <span className="text-[#c8f135] font-mono text-[11px]">@{item.name}</span>
                  <span className="text-[9px] text-zinc-500">({item.category})</span>
                </button>
              ));
            })()}
          </div>
        )}

        <div className="relative w-full rounded-2xl bg-black/50 border border-white/15 focus-within:border-[#c8f135]/70 transition-all overflow-hidden shadow-inner backdrop-blur-2xl group">
          <textarea
            ref={textareaRef}
            value={localPrompt}
            onChange={handlePromptChange}
            onBlur={handlePromptBlur}
            onSelect={updateCursorState}
            onKeyUp={updateCursorState}
            onMouseUp={updateCursorState}
            placeholder={placeholderText}
            rows={6}
            className="w-full bg-transparent p-3 sm:p-4 text-xs text-white placeholder-zinc-500 outline-none resize-none custom-scrollbar leading-relaxed font-medium caret-[#c8f135] selection:bg-[#c8f135]/30 selection:text-white min-h-[120px] sm:min-h-[180px] max-h-[380px]"
          />

          {/* Bottom Reference Status Bar */}
          <div className="px-3.5 py-1.5 bg-black/40 border-t border-white/5 flex items-center justify-between text-[9px] font-mono select-none">
            <div className="flex items-center gap-2 truncate">
              {lastPreview && (
                <span className="flex items-center gap-1 text-[#c8f135] font-bold">
                  <span className="size-1.5 rounded-full bg-[#c8f135] animate-pulse" />
                  <span>End Frame Active</span>
                </span>
              )}
              {firstPreview && (
                <span className="flex items-center gap-1 text-cyan-300 font-bold">
                  <span className="size-1.5 rounded-full bg-cyan-400 animate-pulse" />
                  <span>Start Frame Active</span>
                </span>
              )}
              {!lastPreview && !firstPreview && (
                <span className="text-neutral-500 font-sans">
                  {panelTab === 'omni-multi' ? "Type @ to reference slots (@image1, @video1)" : "Write your cinematic scene prompt"}
                </span>
              )}
            </div>
            <span className="text-neutral-500 shrink-0 font-medium tabular-nums">
              {localPrompt.length} chars
            </span>
          </div>
        </div>
      </div>

      {/* Multi-Reference Quick Tag Helper Chips */}
      {panelTab === 'omni-multi' && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[9px] font-black uppercase tracking-wider text-neutral-500">Quick Tags:</span>
          {[
            { label: '@image1', tag: '@image1', loaded: !!omniMultiImages[0] },
            { label: '@image2', tag: '@image2', loaded: !!omniMultiImages[1] },
            { label: '@image3', tag: '@image3', loaded: !!omniMultiImages[2] },
            { label: '@image4', tag: '@image4', loaded: !!omniMultiImages[3] },
            { label: '@video1', tag: '@video1', loaded: !!omniMultiVideos[0] },
            { label: '@video2', tag: '@video2', loaded: !!omniMultiVideos[1] },
            { label: '@video3', tag: '@video3', loaded: !!omniMultiVideos[2] },
          ].map((chip) => (
            <button
              key={chip.tag}
              type="button"
              onClick={() => insertTagAtCursor(chip.tag)}
              className={cn(
                "px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold transition-colors cursor-pointer border flex items-center gap-1",
                chip.loaded
                  ? "bg-[#c8f135]/20 text-[#c8f135] border-[#c8f135]/50 hover:bg-[#c8f135]/30"
                  : "bg-white/[0.04] text-neutral-400 hover:text-white hover:bg-white/[0.08] border-white/10"
              )}
            >
              {chip.loaded && <span className="size-1.5 rounded-full bg-[#c8f135] animate-pulse" />}
              <span>{chip.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

