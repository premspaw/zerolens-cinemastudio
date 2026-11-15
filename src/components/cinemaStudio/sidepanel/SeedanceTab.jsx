import React from 'react';
import {
  Sparkles, Video, Music, Image as ImageIcon, Film, Upload,
  Plus, X, Volume2, VolumeX, Loader2
} from 'lucide-react';
import { cn } from '../../../lib/utils';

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
  handleVertexMcpEnhancePrompt,
  isMcpEnhancing,
  handleAstraWritePrompt,
  isAstraWriting,
  localPrompt,
  handlePromptChange,
  handlePromptBlur,
  updateCursorState,
  textareaRef,
  generateAudio,
  setGenerateAudio,
  showRefBoard,
  setShowRefBoard
}) {
  return (
    <div className="space-y-3.5">
      {/* Dynamic Reference Gallery Dock */}
      <div className={cn("space-y-2.5 p-3 rounded-2xl bg-black/40 border border-white/[0.08] backdrop-blur-xl relative transition-all", seedanceAddMenuOpen ? "z-30" : "z-10")}>
        <div className="flex items-center justify-between pb-1 border-b border-white/5">
          <span className="text-[9.5px] font-black uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
            <Sparkles className="size-3 text-[#c8f135]" />
            <span>{panelTab === 'seedance-2.5' ? 'Seedance 2.5 Multimodal References' : 'Reference Assets'}</span>
          </span>
          <span className="text-[8.5px] font-mono tabular-nums text-neutral-500">
            {activeSeedanceItems.length > 0 ? `${activeSeedanceItems.length} Loaded` : 'Optional'} · Max {panelTab === 'seedance-2.5' ? '30 Images' : '9 Images'}
          </span>
        </div>

        {/* Growing Row of Squircle Thumbnails */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {activeSeedanceItems.map((item) => {
            const isCompact = activeSeedanceItems.length > 8;
            const isMicro = activeSeedanceItems.length > 16;
            const sizeClass = isMicro
              ? "size-9 sm:size-10 rounded-lg text-[6.5px]"
              : isCompact
              ? "size-11 sm:size-12 rounded-xl text-[7px]"
              : "size-14 sm:size-16 rounded-2xl text-[7.5px]";

            return (
              <div
                key={item.id}
                className={cn(
                  "relative group overflow-hidden border border-white/20 bg-black/70 shadow-md flex items-center justify-center shrink-0 cursor-pointer transition-all",
                  sizeClass
                )}
                onClick={() => insertTagAtCursor(item.tag)}
                title={`Click to insert ${item.tag} into prompt`}
              >
                {item.type === 'video' ? (
                  <div className="relative w-full h-full">
                    <video src={item.url} className="w-full h-full object-cover" muted playsInline />
                    <div className="absolute top-0.5 left-0.5 p-0.5 rounded bg-black/70 text-cyan-400">
                      <Video size={8} />
                    </div>
                  </div>
                ) : item.type === 'audio' ? (
                  <div className="flex flex-col items-center justify-center w-full h-full bg-emerald-950/40 p-1">
                    <Music size={14} className="text-emerald-400 animate-pulse" />
                  </div>
                ) : (
                  <img src={item.url} alt={item.label} className="w-full h-full object-cover" />
                )}

                {/* Remove Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    item.onRemove();
                  }}
                  aria-label={`Remove ${item.tag}`}
                  className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/85 text-neutral-300 hover:text-white hover:bg-rose-600 transition-opacity opacity-100 md:opacity-0 md:group-hover:opacity-100 z-10 shadow-sm cursor-pointer"
                  title={`Remove ${item.tag}`}
                >
                  <X size={9} />
                </button>

                {/* Tag Pill */}
                <div className="absolute inset-x-0.5 bottom-0.5 py-0.2 px-0.5 rounded bg-black/80 font-mono font-bold text-center text-[#c8f135] truncate border border-white/10 text-[7px]">
                  {item.tag}
                </div>
              </div>
            );
          })}

          {/* The (+) Add Asset Button */}
          {activeSeedanceItems.length < (panelTab === 'seedance-2.5' ? 38 : 17) && (
            <div className="relative z-40">
              <button
                type="button"
                onClick={() => setSeedanceAddMenuOpen(!seedanceAddMenuOpen)}
                aria-label="Add Reference Asset"
                className={cn(
                  "border border-dashed border-white/20 hover:border-[#c8f135]/80 bg-white/[0.02] hover:bg-white/[0.06] flex flex-col items-center justify-center gap-0.5 text-neutral-400 hover:text-white transition-colors cursor-pointer shrink-0 group",
                  activeSeedanceItems.length > 16
                    ? "size-9 sm:size-10 rounded-lg"
                    : activeSeedanceItems.length > 8
                    ? "size-11 sm:size-12 rounded-xl"
                    : "size-14 sm:size-16 rounded-2xl"
                )}
                title="Add Reference Asset"
              >
                <div className="size-5 rounded-full bg-white/[0.06] group-hover:bg-[#c8f135]/20 border border-white/10 group-hover:border-[#c8f135]/40 flex items-center justify-center transition-colors">
                  <Plus size={12} className="text-neutral-400 group-hover:text-[#c8f135]" />
                </div>
              </button>

              {/* Dropdown Menu when (+) is clicked */}
              {seedanceAddMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-[240] bg-black/40"
                    onClick={() => setSeedanceAddMenuOpen(false)}
                  />
                  <div 
                    className="absolute left-0 top-full mt-2 z-[250] w-64 max-w-[calc(100vw-32px)] bg-[#12141d] border border-zinc-700 rounded-2xl p-1.5 shadow-[0_25px_80px_rgba(0,0,0,1)] space-y-1"
                    style={{ backgroundColor: '#12141d' }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSeedanceAddMenuOpen(false);
                        const maxImages = panelTab === 'seedance-2.5' ? 30 : 9;
                        const emptyIdx = seedanceImages.findIndex((img, i) => i < maxImages && !img);
                        if (emptyIdx !== -1) seedanceImageRefs[emptyIdx]?.current?.click();
                      }}
                      className="w-full px-2 py-1.5 rounded-xl text-left text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <ImageIcon size={13} className="text-amber-400" />
                      <span className="tabular-nums">Upload Image ({seedanceImages.filter(Boolean).length}/{panelTab === 'seedance-2.5' ? 30 : 9})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSeedanceAddMenuOpen(false);
                        const maxImages = panelTab === 'seedance-2.5' ? 30 : 9;
                        const emptyIdx = seedanceImages.findIndex((img, i) => i < maxImages && !img);
                        setGalleryPickerSlot({ type: 'seedance_image', slotIdx: emptyIdx !== -1 ? emptyIdx : 0 });
                      }}
                      className="w-full px-2 py-1.5 rounded-xl text-left text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <Film size={13} className="text-amber-400" />
                      <span>Image from Gallery</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSeedanceAddMenuOpen(false);
                        const emptyIdx = seedanceVideos.findIndex(v => !v);
                        if (emptyIdx !== -1) seedanceVideoRefs[emptyIdx]?.current?.click();
                      }}
                      className="w-full px-2 py-1.5 rounded-xl text-left text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <Video size={13} className="text-cyan-400" />
                      <span>Upload Driving Video (2-15s)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSeedanceAddMenuOpen(false);
                        const emptyIdx = seedanceVideos.findIndex(v => !v);
                        setGalleryPickerSlot({ type: 'seedance_video', slotIdx: emptyIdx !== -1 ? emptyIdx : 0 });
                      }}
                      className="w-full px-2 py-1.5 rounded-xl text-left text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-2 transition-all cursor-pointer"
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
                      className="w-full px-2 py-1.5 rounded-xl text-left text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <Music size={13} className="text-emerald-400" />
                      <span>Upload Audio Track (1-3)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSeedanceAddMenuOpen(false);
                        seedanceFirstFrameInputRef.current?.click();
                      }}
                      className="w-full px-2 py-1.5 rounded-xl text-left text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-2 transition-all cursor-pointer"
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
                      className="w-full px-2 py-1.5 rounded-xl text-left text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-2 transition-all cursor-pointer"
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

        {/* Dedicated Expanded Audio References Row */}
        {seedanceAudios.some(Boolean) && (
          <div className="pt-2 border-t border-white/5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono tabular-nums text-emerald-400 font-bold flex items-center gap-1">
                <Music size={11} /> Audio References ({seedanceAudios.filter(Boolean).length}/3)
              </span>
            </div>
            <div className="space-y-1.5">
              {seedanceAudios.map((audUrl, idx) => {
                if (!audUrl) return null;
                return (
                  <div key={`audio_preview_${idx}`} className="flex items-center justify-between p-2 rounded-xl bg-emerald-950/30 border border-emerald-500/20 text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => insertTagAtCursor(`@audio${idx + 1}`)}
                        className="px-1.5 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-mono text-[9px] font-bold cursor-pointer shrink-0"
                        title="Insert tag into prompt"
                      >
                        @audio{idx + 1}
                      </button>
                      <span className="text-neutral-300 text-[10px] truncate">Audio Track {idx + 1}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <audio src={audUrl} controls className="h-6 w-32 scale-90" />
                      <button
                        type="button"
                        onClick={() => handleClearSeedanceAudio(idx)}
                        aria-label={`Remove Audio Track ${idx + 1}`}
                        className="p-1 rounded-lg hover:bg-rose-500/20 text-neutral-400 hover:text-rose-400 transition-colors cursor-pointer"
                        title="Remove Audio"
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

      {/* Dedicated Clean Prompt Box */}
      <div className="space-y-2 p-3 rounded-2xl bg-black/40 border border-white/[0.08] backdrop-blur-xl relative z-0">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-black uppercase tracking-wider text-neutral-400">
            Prompt
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleVertexMcpEnhancePrompt}
              disabled={isMcpEnhancing}
              className="px-2 py-0.5 rounded-lg bg-neutral-800/80 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white text-[9px] font-bold flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
              title="Enhance with Gemini MCP"
            >
              {isMcpEnhancing ? (
                <>
                  <Loader2 className="size-2.5 animate-spin text-[#c8f135]" />
                  <span>Enhancing</span>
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
              className="px-2 py-0.5 rounded-lg bg-neutral-800/80 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white text-[9px] font-bold flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
              title="Write prompt with Astra AI"
            >
              {isAstraWriting ? (
                <>
                  <Loader2 className="size-2.5 animate-spin text-[#c8f135]" />
                  <span>Writing</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-2.5 text-neutral-300" />
                  <span>Astra AI</span>
                </>
              )}
            </button>
          </div>
        </div>

        <textarea
          ref={textareaRef}
          value={localPrompt}
          onChange={handlePromptChange}
          onBlur={handlePromptBlur}
          onSelect={updateCursorState}
          onKeyUp={updateCursorState}
          onMouseUp={updateCursorState}
          placeholder="Describe what happens in your scene. Type @ to reference loaded images, videos, or audio"
          rows={5}
          className="w-full bg-transparent p-2 text-xs text-white placeholder-neutral-500 outline-none resize-none custom-scrollbar leading-relaxed font-medium caret-[#c8f135] selection:bg-[#c8f135]/30 selection:text-white min-h-[100px] border border-white/5 rounded-xl"
        />

        {/* Bottom Inner Prompt Row */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setShowRefBoard(!showRefBoard)}
            className="text-[9.5px] font-mono text-zinc-400 hover:text-white flex items-center gap-1 transition-colors"
          >
            <span>@ Reference Vault</span>
          </button>

          <button
            type="button"
            onClick={() => setGenerateAudio(!generateAudio)}
            className={cn(
              "flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[9.5px] font-bold transition-all",
              generateAudio
                ? "bg-[#c8f135]/20 border-[#c8f135]/40 text-[#c8f135]"
                : "bg-white/[0.04] border-white/10 text-zinc-400 hover:text-white"
            )}
          >
            {generateAudio ? <Volume2 size={11} /> : <VolumeX size={11} />}
            <span>{generateAudio ? 'SFX ON' : 'Audio OFF'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

