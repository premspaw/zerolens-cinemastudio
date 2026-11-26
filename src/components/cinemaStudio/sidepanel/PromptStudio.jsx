import React, { useMemo, useRef } from 'react';
import { Sparkles, Loader2, Wand2, Video, Music, Check } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';

const TAG_REGEX = /(@(?:image|video|audio)\d+|@(?:first_frame|last_frame)|<(?:FIRST_FRAME|LAST_FRAME|START_FRAME|IMAGE_REF_\d+)>)/gi;

export function PromptStudio({
  placeholderText,
  handleAiWritePrompt,
  isAiWriting,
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
  const isMobileKeyboardOpen = useAppStore(state => state.isMobileKeyboardOpen);
  const highlightBackdropRef = useRef(null);

  const loadedTagSet = useMemo(() => {
    const set = new Set();
    (availableMentionItems || []).forEach((item) => {
      if (item?.name && item?.imageUrl) {
        const clean = String(item.name).toLowerCase();
        set.add(clean.startsWith('@') || clean.startsWith('<') ? clean : `@${clean}`);
      }
    });
    return set;
  }, [availableMentionItems]);

  const detectedTags = useMemo(() => {
    const text = String(localPrompt || '');
    const seen = new Map();
    let match;
    const re = new RegExp(TAG_REGEX.source, 'gi');
    while ((match = re.exec(text)) !== null) {
      const raw = match[0];
      const key = raw.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, { label: raw, loaded: loadedTagSet.has(key) });
      }
    }
    return Array.from(seen.values());
  }, [localPrompt, loadedTagSet]);

  const highlightedNodes = useMemo(() => {
    const text = String(localPrompt || '');
    if (!text) return null;
    const parts = text.split(TAG_REGEX);
    return parts.map((part, idx) => {
      if (!part) return null;
      const isTag = new RegExp(`^${TAG_REGEX.source}$`, 'i').test(part);
      if (!isTag) return <React.Fragment key={idx}>{part}</React.Fragment>;
      const isLoaded = loadedTagSet.has(part.toLowerCase());
      return (
        <span
          key={idx}
          className={cn(
            'rounded-[3px] px-[1px] -mx-[1px]',
            isLoaded
              ? 'bg-[#c8f135]/[0.12] text-[#d9ff52] shadow-[inset_0_-1px_0_rgba(200,241,53,0.45)]'
              : 'bg-amber-400/[0.10] text-amber-300 shadow-[inset_0_-1px_0_rgba(251,191,36,0.4)]'
          )}
        >
          {part}
        </span>
      );
    });
  }, [localPrompt, loadedTagSet]);

  const syncScroll = (e) => {
    if (highlightBackdropRef.current) {
      highlightBackdropRef.current.scrollTop = e.target.scrollTop;
      highlightBackdropRef.current.scrollLeft = e.target.scrollLeft;
    }
  };

  return (
    <div className="p-2.5 rounded-2xl bg-neutral-900/75 border border-white/[0.08] flex-1 flex flex-col gap-2 min-h-[170px]">
      <div className="flex items-center justify-between gap-2 shrink-0">
        <label className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-[#c8f135]" />
          <span>Scene Prompt</span>
        </label>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleAiWritePrompt}
            disabled={isAiWriting}
            className={cn(
              "px-2.5 py-1 rounded-full bg-neutral-950/90 hover:bg-neutral-800 border text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[#c8f135]/60 focus-visible:outline-none",
              String(localPrompt || '').trim()
                ? "border-[#c8f135]/35 text-neutral-100 hover:text-white hover:border-[#c8f135]/60"
                : "border-white/[0.08] text-neutral-400 hover:text-neutral-200"
            )}
            title={
              String(localPrompt || '').trim()
                ? "Expand your basic prompt with AI"
                : "Type a short idea or basic prompt first, then click Write with AI"
            }
          >
            {isAiWriting ? (
              <>
                <Loader2 className="size-2.5 animate-spin text-[#c8f135]" />
                <span>Writing…</span>
              </>
            ) : (
              <>
                <Sparkles className="size-2.5 text-[#c8f135]" />
                <span>Write with AI</span>
              </>
            )}
          </button>
          {isMobileKeyboardOpen && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                textareaRef?.current?.blur();
                if (document.activeElement && typeof document.activeElement.blur === 'function') {
                  document.activeElement.blur();
                }
              }}
              className="md:hidden px-2.5 py-1 rounded-full bg-[#c8f135] text-black text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Check className="size-2.5 stroke-[3]" />
              <span>Done</span>
            </button>
          )}
        </div>
      </div>

      {/* Single-Line Quick Tag Strip Above Prompt for Multi-Ref */}
      {panelTab === 'omni-multi' && (
        <div className="flex items-center flex-nowrap gap-1 overflow-x-auto no-scrollbar pb-0.5">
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
                "shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold transition-colors cursor-pointer border flex items-center gap-1",
                chip.loaded
                  ? "bg-[#c8f135]/15 text-[#d9ff52] border-[#c8f135]/45 hover:bg-[#c8f135]/25"
                  : "bg-neutral-950/70 text-neutral-400 hover:text-white border-white/[0.08]"
              )}
            >
              {chip.loaded && <span className="size-1.5 rounded-full bg-[#c8f135]" />}
              <span>{chip.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Responsive Prompt Box with Floating Autocomplete */}
      <div className="relative w-full flex-1 flex flex-col min-h-0">
        {mentionSearch !== null && (
          <div
            className="absolute bottom-full mb-2 left-0 right-0 bg-[#12141d] border border-zinc-700 rounded-2xl p-1.5 shadow-[0_25px_80px_rgba(0,0,0,1)] max-h-52 overflow-y-auto overscroll-contain custom-scrollbar z-[250]"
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
                  className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-semibold flex items-center gap-2 hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  {item.imageUrl ? (
                    <img src={item.imageUrl} className="size-5 rounded object-cover border border-white/20" alt={item.name} />
                  ) : item.isVideo ? (
                    <Video className="size-4 text-cyan-400" />
                  ) : item.isAudio ? (
                    <Music className="size-4 text-amber-400" />
                  ) : null}
                  <span className="text-[#c8f135] font-mono text-[11px]">@{item.name}</span>
                  <span className="text-[10px] text-zinc-500">({item.category})</span>
                </button>
              ));
            })()}
          </div>
        )}

        <div className="relative w-full flex-1 flex flex-col rounded-xl bg-neutral-950/85 border border-white/[0.08] focus-within:border-[#c8f135]/70 transition-colors overflow-hidden">
          <div className="relative w-full flex-1 min-h-[116px] flex flex-col">
            {/* Synchronized inline tag highlight layer (matches dark studio surface seamlessly) */}
            <div
              ref={highlightBackdropRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-y-auto overflow-x-hidden custom-scrollbar p-2.5 text-[16px] md:text-xs leading-relaxed whitespace-pre-wrap break-words text-neutral-100 select-none"
            >
              {highlightedNodes}
              {'\n'}
            </div>
            <textarea
              ref={textareaRef}
              value={localPrompt}
              onChange={handlePromptChange}
              onBlur={handlePromptBlur}
              onScroll={syncScroll}
              onSelect={updateCursorState}
              onKeyUp={updateCursorState}
              onMouseUp={updateCursorState}
              placeholder={placeholderText}
              rows={5}
              className="relative z-10 w-full flex-1 bg-transparent p-2.5 text-[16px] md:text-xs text-transparent placeholder-neutral-500 outline-none resize-none custom-scrollbar leading-relaxed caret-[#c8f135] selection:bg-[#c8f135]/25 selection:text-transparent min-h-[116px] select-text touch-manipulation"
            />
          </div>

          <div className="px-3 py-1.5 bg-black/30 border-t border-white/[0.05] flex items-center justify-between gap-2 text-[10px] select-none">
            <div className="flex items-center gap-1.5 min-w-0">
              {detectedTags.length > 0 ? (
                (() => {
                  const linkedCount = detectedTags.filter((t) => t.loaded).length;
                  const allLinked = linkedCount === detectedTags.length;
                  return (
                    <span
                      title={detectedTags.map((t) => t.label).join(', ')}
                      className={cn(
                        'inline-flex items-center gap-1.5 font-mono text-[10px] font-medium truncate',
                        allLinked ? 'text-[#c8f135]/90' : 'text-amber-300/90'
                      )}
                    >
                      <span className={cn('size-1.5 rounded-full shrink-0', allLinked ? 'bg-[#c8f135]' : 'bg-amber-400')} />
                      <span>
                        {linkedCount}/{detectedTags.length} {detectedTags.length === 1 ? 'ref' : 'refs'} linked
                      </span>
                    </span>
                  );
                })()
              ) : (
                <>
                  {firstPreview && (
                    <span className="flex items-center gap-1 text-cyan-300 font-medium shrink-0">
                      <span className="size-1.5 rounded-full bg-cyan-400" />
                      <span>Start Frame</span>
                    </span>
                  )}
                  {lastPreview && (
                    <span className="flex items-center gap-1 text-[#c8f135] font-medium shrink-0">
                      <span className="size-1.5 rounded-full bg-[#c8f135]" />
                      <span>End Frame</span>
                    </span>
                  )}
                  {!lastPreview && !firstPreview && (
                    <span className="text-neutral-500 truncate">
                      Type <code className="text-[#c8f135] font-mono">@</code> to tag references
                    </span>
                  )}
                </>
              )}
            </div>
            <span className="text-neutral-500 shrink-0 font-mono tabular-nums">
              {localPrompt.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
