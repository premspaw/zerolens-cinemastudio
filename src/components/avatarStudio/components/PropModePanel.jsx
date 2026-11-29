import React from 'react';
import { Trash, UploadSimple, Broom, FolderOpen } from '@phosphor-icons/react';
import { PROP_SUGGESTIONS } from '../avatarStudioConstants';
import { isExternalPromptText } from '../hooks/useAvatarStudioState';
import { cn } from '../../../lib/utils';

export function PropModePanel({
  propRefPreview,
  setPropRefPreview,
  setPropRefUrl,
  studio,
  handlePropRefUpload,
  propDesc,
  setPropDesc,
  exactPromptMode = false,
  setExactPromptMode,
  onPickFromProjectBox,
}) {
  const autoDetectedExternal = isExternalPromptText(propDesc);
  const isPurePromptActive = exactPromptMode || autoDetectedExternal;

  return (
    <div className="space-y-5 font-sans">
      {/* 1. Optional Prop Reference */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white">
            Prop Reference <span className="text-[#7E828E] font-normal">(Optional)</span>
          </span>
          <button
            type="button"
            onClick={() => onPickFromProjectBox?.('prop')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5FF40] hover:text-[#E5FF73] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D5FF40] rounded"
          >
            <FolderOpen weight="bold" className="size-3.5" />
            <span>Project Box</span>
          </button>
        </div>

        {propRefPreview ? (
          <div className="relative w-full h-24 rounded-xl border border-[#D5FF40]/50 bg-[#08090D] overflow-hidden">
            <img src={propRefPreview} alt="Prop Reference" className="w-full h-full object-cover" />
            <div className="absolute top-2 right-2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => onPickFromProjectBox?.('prop')}
                aria-label="Replace prop reference from Project Box"
                title="Replace from Project Box"
                className="size-7 rounded-md bg-black/80 hover:bg-[#D5FF40] text-white hover:text-[#0A0B0E] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              >
                <FolderOpen weight="bold" className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPropRefPreview('');
                  setPropRefUrl('');
                  studio.uploadRef(null, 'prop');
                }}
                aria-label="Remove prop reference"
                className="size-7 rounded-md bg-black/80 hover:bg-red-600 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash weight="bold" className="size-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <label className="w-full rounded-xl bg-[#141720] hover:bg-[#191D28] border border-white/[0.08] hover:border-[#D5FF40]/50 flex items-center gap-3 p-3 cursor-pointer transition-colors">
            <div className="size-8 rounded-lg bg-[#08090D] border border-white/[0.08] text-[#D5FF40] flex items-center justify-center shrink-0">
              <UploadSimple weight="bold" className="size-4" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-white block">Upload Prop Photo</span>
              <span className="text-[11px] text-[#7E828E] block truncate">
                Optional product or sketch reference
              </span>
            </div>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePropRefUpload}
            />
          </label>
        )}
      </section>

      {/* 2. Prop Prompt */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="prop-prompt-input" className="text-xs font-bold text-white">
            Prop Prompt
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setExactPromptMode?.(!exactPromptMode)}
              className={cn(
                'text-[10.5px] font-semibold px-2 py-0.5 rounded-md border transition-colors cursor-pointer',
                isPurePromptActive
                  ? 'bg-[#D5FF40]/15 text-[#D5FF40] border-[#D5FF40]/35'
                  : 'bg-[#141720] text-[#9CA3AF] hover:text-white border-white/[0.08]'
              )}
              title="Send only your prompt without extra wrapper settings"
            >
              {isPurePromptActive ? 'Direct Prompt Only' : 'Exact Prompt'}
            </button>

            {propDesc && (
              <button
                type="button"
                onClick={() => setPropDesc('')}
                className="text-xs text-[#9CA3AF] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Broom weight="bold" className="size-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        <textarea
          id="prop-prompt-input"
          value={propDesc}
          onChange={(e) => setPropDesc(e.target.value)}
          placeholder="Describe the object and materials, or paste any external prompt"
          rows={6}
          className="w-full min-h-[160px] bg-[#08090D] border border-white/[0.09] rounded-xl p-3 text-xs sm:text-[13px] text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors resize-y leading-relaxed text-pretty"
        />

        {!propDesc.trim() && (
          <div className="flex flex-wrap gap-1.5">
            {PROP_SUGGESTIONS.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => setPropDesc(item.desc)}
                className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#141720] hover:bg-[#1C202D] text-[#C0C2B8] hover:text-[#D5FF40] border border-white/[0.07] transition-colors cursor-pointer"
              >
                {item.name}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
