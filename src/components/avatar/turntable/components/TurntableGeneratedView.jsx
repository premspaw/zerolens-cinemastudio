import React, { useState, useEffect } from 'react';
import {
  Maximize2,
  Wand2,
  FolderPlus,
  CheckCircle2,
  Loader2,
  Download,
  X,
  Check,
} from 'lucide-react';
import { resolveUrl } from '../../../../config/apiConfig';
import { cn } from '../../../../lib/utils';

export default function TurntableGeneratedView({
  generatedImage,
  activeMode,
  effectiveCategory,
  defaultSaveName,
  setIsExpanded,
  setInpaintOpen,
  saveToProjectBox,
  savingToProjectBox,
  savedToProjectBoxOk,
  activeProjectTitle,
  downloadImage,
}) {
  const [showNameBar, setShowNameBar] = useState(false);
  const [customAssetName, setCustomAssetName] = useState('');

  useEffect(() => {
    setShowNameBar(false);
    setCustomAssetName('');
  }, [generatedImage]);

  const resolvedMode =
    effectiveCategory === 'location'
      ? 'location'
      : effectiveCategory === 'prop'
      ? 'prop'
      : effectiveCategory === 'character_sheet' || effectiveCategory === 'character'
      ? 'character'
      : activeMode;

  const fieldLabel =
    resolvedMode === 'location'
      ? 'Location Name'
      : resolvedMode === 'prop'
      ? 'Prop Name'
      : 'Character Name';

  const placeholderName =
    defaultSaveName ||
    (resolvedMode === 'location'
      ? 'Location 1'
      : resolvedMode === 'prop'
      ? 'Prop 1'
      : 'Character 1');

  const handleConfirmSave = (e) => {
    e?.preventDefault?.();
    const targetCategory =
      resolvedMode === 'location'
        ? 'location'
        : resolvedMode === 'prop'
        ? 'prop'
        : 'character_sheet';
    const chosenName = customAssetName.trim() || placeholderName;
    saveToProjectBox?.(generatedImage, chosenName, targetCategory);
    setShowNameBar(false);
  };

  return (
    <div className="z-20 w-full max-w-5xl flex flex-col items-center gap-3.5 font-sans">
      <div className="relative w-full max-h-[60dvh] rounded-2xl overflow-hidden border border-white/[0.12] bg-[#08090C] flex items-center justify-center">
        <img
          src={resolveUrl(generatedImage)}
          alt={
            resolvedMode === 'location'
              ? 'Generated Location'
              : resolvedMode === 'prop'
              ? 'Generated Prop'
              : 'Generated Character Sheet'
          }
          className="max-w-full max-h-[60dvh] w-auto h-auto object-contain object-center"
        />

        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          aria-label="Inspect Fullscreen"
          className="absolute top-3 right-3 size-9 rounded-lg bg-[#141720]/90 hover:bg-[#D5FF40] text-white hover:text-[#0A0B0E] transition-colors flex items-center justify-center border border-white/15 cursor-pointer"
          title="Fullscreen"
        >
          <Maximize2 className="size-4" />
        </button>
      </div>

      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#10131C]/90 border border-white/[0.08] text-[11px] text-[#9CA3AF]">
        <span className="px-1.5 py-0.5 rounded-md bg-[#D5FF40]/15 text-[#D5FF40] text-[10px] font-bold uppercase tracking-wider shrink-0">
          Note
        </span>
        <span className="text-pretty">
          Make your best assets here to create your best videos — save this sheet to keep your look consistent in every shot.
        </span>
      </div>

      {showNameBar && !savedToProjectBoxOk && (
        <form
          onSubmit={handleConfirmSave}
          className="w-full max-w-xl rounded-xl border border-[#D5FF40]/40 bg-[#12151E] p-2.5 flex flex-col sm:flex-row sm:items-center gap-2 select-auto"
        >
          <label className="text-xs font-semibold text-[#D5FF40] shrink-0 px-1">
            {fieldLabel}
          </label>
          <input
            type="text"
            autoFocus
            value={customAssetName}
            onChange={(e) => setCustomAssetName(e.target.value)}
            placeholder={placeholderName}
            className="flex-1 min-w-0 bg-[#08090D] border border-white/[0.12] rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-[#7E828E] focus:outline-none focus:border-[#D5FF40]"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="submit"
              disabled={savingToProjectBox}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#D5FF40] hover:bg-[#C0EC2B] px-3.5 py-1.5 text-xs font-bold text-[#0A0B0E] cursor-pointer"
            >
              {savingToProjectBox ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Check className="size-3.5" />
              )}
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => setShowNameBar(false)}
              aria-label="Cancel"
              className="size-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white/80 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </form>
      )}

      <div className="w-full max-w-xl flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            if (!savedToProjectBoxOk && !savingToProjectBox) {
              setShowNameBar((prev) => !prev);
            }
          }}
          disabled={savingToProjectBox || savedToProjectBoxOk}
          className={cn(
            'flex-1 min-w-[160px] flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold transition-colors cursor-pointer',
            savedToProjectBoxOk
              ? 'bg-emerald-500/20 border border-emerald-400/50 text-[#00FF87]'
              : 'bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E]'
          )}
        >
          {savingToProjectBox ? (
            <Loader2 className="size-4 animate-spin" />
          ) : savedToProjectBoxOk ? (
            <CheckCircle2 className="size-4" />
          ) : (
            <FolderPlus className="size-4" />
          )}
          <span className="truncate">
            {savedToProjectBoxOk
              ? `Saved in ${activeProjectTitle || 'Project'}`
              : activeProjectTitle
              ? `Save to ${activeProjectTitle}`
              : 'Save to Project'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setInpaintOpen(true)}
          className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-[#141720] hover:bg-[#1B1F2B] border border-white/[0.1] text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <Wand2 className="size-3.5 text-[#D5FF40]" />
          <span>Retouch</span>
        </button>

        <button
          type="button"
          onClick={downloadImage}
          aria-label="Download Image"
          className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-[#141720] hover:bg-[#1B1F2B] border border-white/[0.1] text-white hover:text-[#D5FF40] text-xs font-semibold transition-colors cursor-pointer"
        >
          <Download className="size-3.5" />
          <span>Download</span>
        </button>
      </div>
    </div>
  );
}
