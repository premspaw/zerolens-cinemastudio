import React, { useState } from 'react';
import {
  Sparkles, Video, Music, Image as ImageIcon, Film, Upload, X
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';
import { ReferenceBundleDeck } from './ReferenceBundleDeck';

export function SeedanceTab({
  panelTab,
  activeSeedanceItems = [],
  seedanceAddMenuOpen,
  setSeedanceAddMenuOpen,
  insertTagAtCursor,
  seedanceImages = [],
  seedanceImageRefs = [],
  seedanceVideos = [],
  seedanceVideoRefs = [],
  seedanceAudios = [],
  seedanceAudioRefs = [],
  seedanceFirstFrameInputRef,
  seedanceLastFrameInputRef,
  setGalleryPickerSlot,
  handleClearSeedanceAudio,
  handleAiWritePrompt,
  isAiWriting,
  localPrompt,
  handlePromptChange,
  handlePromptBlur,
  updateCursorState,
  textareaRef,
  showRefBoard,
  setShowRefBoard,
  renderPromptStudio
}) {
  const [bundleOpen, setBundleOpen] = useState(false);
  const isMobileKeyboardOpen = useAppStore(state => state.isMobileKeyboardOpen);
  const maxImages = panelTab === 'seedance-2.5' ? 30 : 9;
  const maxTotal = panelTab === 'seedance-2.5' ? 38 : 17;
  const hasAssets = activeSeedanceItems.length > 0;

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Reference Assets Card — Strict 4-Col Framer Stack Deck (never overflows horizontally or vertically) */}
      <div className={cn("p-2.5 rounded-2xl bg-neutral-900/75 border border-white/[0.08] space-y-2 relative transition-all shrink-0", (seedanceAddMenuOpen || bundleOpen) ? "z-30" : "z-10")}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5 truncate">
            <Sparkles className="size-3.5 text-[#c8f135] shrink-0" />
            <span className="truncate">{panelTab === 'seedance-2.5' ? 'Multimodal References' : 'Reference Assets'}</span>
          </span>
          <span className="text-[10px] font-mono tabular-nums text-neutral-400 shrink-0">
            {hasAssets ? `${activeSeedanceItems.length} loaded` : 'Optional'}
          </span>
        </div>

        {/* Strict 4-Column Framer Stacked Deck */}
        <ReferenceBundleDeck
          items={activeSeedanceItems}
          maxTotal={maxTotal}
          emptyLabel="Add Assets"
          bundleOpen={bundleOpen}
          setBundleOpen={setBundleOpen}
          onInsertTag={(tag) => insertTagAtCursor(tag)}
          onAddClick={() => {
            setBundleOpen(false);
            setSeedanceAddMenuOpen(!seedanceAddMenuOpen);
          }}
        />

        {/* Add Reference Dropdown Menu — anchored flush to card edges so it never overflows */}
        {seedanceAddMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-[240] bg-black/40"
              onClick={() => setSeedanceAddMenuOpen(false)}
            />
            <div
              className="absolute left-0 right-0 top-full mt-2 z-[250] bg-neutral-900 border border-white/[0.12] rounded-2xl p-1.5 shadow-2xl space-y-1"
            >
              <button
                type="button"
                onClick={() => {
                  setSeedanceAddMenuOpen(false);
                  const emptyIdx = seedanceImages.findIndex((img, i) => i < maxImages && !img);
                  if (emptyIdx !== -1) seedanceImageRefs[emptyIdx]?.current?.click();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] flex items-center gap-2 transition-colors cursor-pointer"
              >
                <ImageIcon size={13} className="text-amber-400" />
                <span className="tabular-nums">Upload Image ({seedanceImages.filter(Boolean).length}/{maxImages})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeedanceAddMenuOpen(false);
                  useAppStore.getState().openProjectVault('character');
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-[#d9ff52] hover:text-white hover:bg-[#c8f135]/15 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Film size={13} className="text-[#c8f135]" />
                <span>Pick from Project Box</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeedanceAddMenuOpen(false);
                  const emptyIdx = seedanceVideos.findIndex(v => !v);
                  if (emptyIdx !== -1) seedanceVideoRefs[emptyIdx]?.current?.click();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Video size={13} className="text-cyan-400" />
                <span>Upload Driving Video (2–15s)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeedanceAddMenuOpen(false);
                  const emptyIdx = seedanceVideos.findIndex(v => !v);
                  setGalleryPickerSlot({ type: 'seedance_video', slotIdx: emptyIdx !== -1 ? emptyIdx : 0 });
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Film size={13} className="text-cyan-400" />
                <span>Video from Gallery</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeedanceAddMenuOpen(false);
                  const emptyIdx = seedanceAudios.findIndex(a => !a);
                  if (emptyIdx !== -1) seedanceAudioRefs[emptyIdx]?.current?.click();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Music size={13} className="text-emerald-400" />
                <span>Upload Audio Track (1–3)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeedanceAddMenuOpen(false);
                  seedanceFirstFrameInputRef.current?.click();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Upload size={13} className="text-[#c8f135]" />
                <span>Upload Start Frame</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeedanceAddMenuOpen(false);
                  seedanceLastFrameInputRef.current?.click();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Upload size={13} className="text-[#c8f135]" />
                <span>Upload End Frame</span>
              </button>
            </div>
          </>
        )}

        {/* Audio References List */}
        {seedanceAudios.some(Boolean) && (
          <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
            <span className="text-[10px] font-mono tabular-nums text-emerald-400 font-semibold flex items-center gap-1">
              <Music size={11} /> Audio Tracks ({seedanceAudios.filter(Boolean).length}/3)
            </span>
            <div className="space-y-1.5">
              {seedanceAudios.map((audUrl, idx) => {
                if (!audUrl) return null;
                return (
                  <div key={`audio_preview_${idx}`} className="flex items-center justify-between p-2 rounded-xl bg-emerald-950/30 border border-emerald-500/20 text-xs gap-2">
                    <button
                      type="button"
                      onClick={() => insertTagAtCursor(`@audio${idx + 1}`)}
                      className="px-2 py-0.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-mono text-[10px] font-bold cursor-pointer shrink-0"
                    >
                      @audio{idx + 1}
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <audio src={audUrl} controls className="h-6 w-32 scale-90" />
                      <button
                        type="button"
                        onClick={() => handleClearSeedanceAudio(idx)}
                        aria-label={`Remove Audio Track ${idx + 1}`}
                        className="p-1 rounded-lg hover:bg-rose-500/20 text-neutral-400 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Prompt Card with inline @tag highlights & live @ mention autocomplete */}
      {renderPromptStudio ? (
        <div className="flex-1 flex flex-col gap-1.5 min-h-0">
          {renderPromptStudio(
            'Describe what happens in your scene. Type @ to tag loaded images, videos, or audio'
          )}
          <div className="flex items-center justify-between px-1 text-[10px]">
            <button
              type="button"
              onClick={() => setShowRefBoard(!showRefBoard)}
              className="font-mono text-neutral-400 hover:text-[#c8f135] transition-colors cursor-pointer"
            >
              @ Reference Vault
            </button>
          </div>
        </div>
      ) : (
        <div className="p-2.5 rounded-2xl bg-neutral-900/75 border border-white/[0.08] flex-1 flex flex-col gap-2 min-h-[170px] relative z-0">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <label className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-[#c8f135]" />
              <span>Scene Prompt</span>
            </label>
          </div>
          <textarea
            ref={textareaRef}
            value={localPrompt}
            onChange={handlePromptChange}
            onBlur={handlePromptBlur}
            onSelect={updateCursorState}
            onKeyUp={updateCursorState}
            onMouseUp={updateCursorState}
            placeholder="Describe what happens in your scene. Type @ to tag loaded images, videos, or audio"
            rows={5}
            className="w-full flex-1 bg-neutral-950/85 border border-white/[0.08] focus:border-[#c8f135]/70 rounded-xl p-2.5 text-[16px] md:text-xs text-white placeholder-neutral-500 outline-none resize-none custom-scrollbar leading-relaxed caret-[#c8f135] min-h-[120px] select-text touch-manipulation transition-colors"
          />
        </div>
      )}
    </div>
  );
}
