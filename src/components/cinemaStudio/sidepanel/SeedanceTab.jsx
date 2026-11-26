import React, { useState } from 'react';
import {
  Sparkles, Video, Music, Image as ImageIcon, Film, Upload,
  Plus, X, Loader2, Wand2, Check
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';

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
  const visibleSeedanceItems = activeSeedanceItems.slice(0, 3);
  const bundledSeedanceItems = activeSeedanceItems.slice(3);

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Reference Assets Card — Fixed-height single row + 3D Stacked Bundle (never expands vertically) */}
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

        {/* Fixed Single-Row Thumbnails + Stacked Bundle Deck + Add Button */}
        <div className="flex items-center gap-2 flex-nowrap">
          {visibleSeedanceItems.map((item) => (
            <div
              key={item.id}
              className="relative group overflow-hidden border border-white/15 bg-neutral-950 flex items-center justify-center shrink-0 cursor-pointer transition-all hover:border-[#c8f135]/60 size-16 rounded-xl"
              onClick={() => insertTagAtCursor(item.tag)}
              title={`Insert ${item.tag}`}
            >
              {item.type === 'video' ? (
                <div className="relative w-full h-full">
                  <video src={item.url} className="w-full h-full object-cover" muted playsInline />
                  <div className="absolute top-1 left-1 p-0.5 rounded bg-black/75 text-cyan-400">
                    <Video size={8} />
                  </div>
                </div>
              ) : item.type === 'audio' ? (
                <div className="flex flex-col items-center justify-center w-full h-full bg-emerald-950/40 p-1">
                  <Music size={14} className="text-emerald-400" />
                </div>
              ) : (
                <img src={item.url} alt={item.label} className="w-full h-full object-cover" />
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  item.onRemove();
                }}
                aria-label={`Remove ${item.tag}`}
                className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/85 text-white hover:bg-rose-600 flex items-center justify-center transition-colors z-10 cursor-pointer"
              >
                <X size={9} />
              </button>

              <div className="absolute inset-x-0.5 bottom-0.5 py-0.2 px-0.5 rounded bg-black/80 font-mono font-bold text-center text-[#c8f135] truncate text-[7.5px]">
                {item.tag}
              </div>
            </div>
          ))}

          {/* Stacked Bundle Deck for overflow items (>3) */}
          {bundledSeedanceItems.length > 0 && (
            <button
              type="button"
              onClick={() => setBundleOpen((v) => !v)}
              title={`View all ${activeSeedanceItems.length} bundled references`}
              className="relative size-16 shrink-0 cursor-pointer group focus-visible:outline-none"
            >
              <div className="absolute inset-0 rounded-xl bg-neutral-800 border border-white/15 translate-x-1 -translate-y-1 rotate-3 transition-transform group-hover:translate-x-1.5 group-hover:rotate-6" />
              <div className="absolute inset-0 rounded-xl bg-neutral-900 border border-[#c8f135]/30 -translate-x-0.5 -translate-y-0.5 -rotate-2 transition-transform group-hover:-rotate-3" />
              <div className="relative size-full rounded-xl overflow-hidden border border-[#c8f135]/55 bg-neutral-950 flex flex-col items-center justify-center">
                {bundledSeedanceItems[0]?.type !== 'video' && bundledSeedanceItems[0]?.type !== 'audio' && bundledSeedanceItems[0]?.url && (
                  <img
                    src={bundledSeedanceItems[0].url}
                    alt="Bundled"
                    className="absolute inset-0 w-full h-full object-cover opacity-35"
                  />
                )}
                <span className="relative z-10 text-sm font-black text-[#d9ff52] font-mono tabular-nums leading-none">
                  +{bundledSeedanceItems.length}
                </span>
                <span className="relative z-10 mt-0.5 text-[8.5px] font-bold uppercase tracking-wider text-neutral-200">
                  Bundle
                </span>
              </div>
            </button>
          )}

          {activeSeedanceItems.length < maxTotal && (
            <div className="relative z-40 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setBundleOpen(false);
                  setSeedanceAddMenuOpen(!seedanceAddMenuOpen);
                }}
                aria-label={hasAssets ? 'Add More Assets' : 'Add Reference Asset'}
                className={cn(
                  "border border-dashed border-white/20 hover:border-[#c8f135]/70 bg-neutral-950/60 hover:bg-neutral-900 flex flex-col items-center justify-center gap-1 text-neutral-300 hover:text-white transition-colors cursor-pointer shrink-0 px-2 rounded-xl",
                  !hasAssets ? "w-28 h-16" : "size-16"
                )}
              >
                <div className="size-5 rounded-full bg-[#c8f135]/15 border border-[#c8f135]/35 flex items-center justify-center shrink-0">
                  <Plus size={12} className="text-[#c8f135]" />
                </div>
                <span className="text-[9.5px] font-semibold text-neutral-300 leading-tight text-center">
                  {hasAssets ? 'Add' : 'Add Assets'}
                </span>
              </button>

              {seedanceAddMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-[240] bg-black/40"
                    onClick={() => setSeedanceAddMenuOpen(false)}
                  />
                  <div
                    className="absolute left-0 top-full mt-2 z-[250] w-64 max-w-[calc(100vw-32px)] bg-neutral-900 border border-white/[0.12] rounded-2xl p-1.5 shadow-2xl space-y-1"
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
            </div>
          )}
        </div>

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
        {/* Floating Bundle Popover — shows all references without expanding SidePanel height */}
        {bundleOpen && activeSeedanceItems.length > 0 && (
          <>
            <div className="fixed inset-0 z-[230] bg-black/40" onClick={() => setBundleOpen(false)} />
            <div className="absolute left-0 right-0 top-full mt-2 z-[240] rounded-2xl bg-[#0E111A] border border-white/[0.14] shadow-2xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  All References ({activeSeedanceItems.length})
                </span>
                <button
                  type="button"
                  onClick={() => setBundleOpen(false)}
                  className="p-1 rounded-lg hover:bg-white/10 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 max-h-52 overflow-y-auto custom-scrollbar pr-0.5">
                {activeSeedanceItems.map((item) => (
                  <div
                    key={`bundle_${item.id}`}
                    onClick={() => {
                      insertTagAtCursor(item.tag);
                      setBundleOpen(false);
                    }}
                    className="relative aspect-square rounded-xl overflow-hidden border border-white/15 bg-neutral-950 cursor-pointer hover:border-[#c8f135]/60"
                  >
                    {item.type === 'video' ? (
                      <video src={item.url} className="w-full h-full object-cover" muted playsInline />
                    ) : item.type === 'audio' ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-emerald-950/40">
                        <Music size={14} className="text-emerald-400" />
                      </div>
                    ) : (
                      <img src={item.url} alt={item.label || item.tag} className="w-full h-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        item.onRemove();
                      }}
                      aria-label={`Remove ${item.tag}`}
                      className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/85 text-white hover:bg-rose-600 flex items-center justify-center cursor-pointer"
                    >
                      <X size={9} />
                    </button>
                    <div className="absolute inset-x-0.5 bottom-0.5 py-0.5 px-1 rounded bg-black/80 font-mono font-bold text-center text-[#c8f135] truncate text-[7.5px]">
                      {item.tag}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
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
