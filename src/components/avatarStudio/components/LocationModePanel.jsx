import React from 'react';
import { Trash, UploadSimple, Broom, FolderOpen } from '@phosphor-icons/react';
import {
  LOCATION_LIGHTING_CHOICES,
  LOCATION_QUICK_INSPIRATIONS,
} from '../avatarStudioConstants';
import { isExternalPromptText } from '../hooks/useAvatarStudioState';
import { cn } from '../../../lib/utils';

export function LocationModePanel({
  locationRefPreview,
  setLocationRefPreview,
  setLocationRefUrl,
  studio,
  handleLocationRefUpload,
  locationLighting,
  setLocationLighting,
  locationDesc,
  setLocationDesc,
  exactPromptMode = false,
  setExactPromptMode,
  onPickFromProjectBox,
}) {
  const autoDetectedExternal = isExternalPromptText(locationDesc);
  const isPurePromptActive = exactPromptMode || autoDetectedExternal;

  return (
    <div className="space-y-5 font-sans">
      {/* 1. Optional Mood Reference */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white">
            Reference Image <span className="text-[#7E828E] font-normal">(Optional)</span>
          </span>
          <button
            type="button"
            onClick={() => onPickFromProjectBox?.('location')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5FF40] hover:text-[#E5FF73] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D5FF40] rounded"
          >
            <FolderOpen weight="bold" className="size-3.5" />
            <span>Project Box</span>
          </button>
        </div>

        {locationRefPreview ? (
          <div className="relative w-full h-24 rounded-xl border border-[#D5FF40]/50 bg-[#08090D] overflow-hidden">
            <img
              src={locationRefPreview}
              alt="Location Reference"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-2 right-2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => onPickFromProjectBox?.('location')}
                aria-label="Replace location reference from Project Box"
                title="Replace from Project Box"
                className="size-7 rounded-md bg-black/80 hover:bg-[#D5FF40] text-white hover:text-[#0A0B0E] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              >
                <FolderOpen weight="bold" className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocationRefPreview('');
                  setLocationRefUrl('');
                  studio.uploadRef(null, 'character');
                }}
                aria-label="Remove location reference"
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
              <span className="text-xs font-semibold text-white block">Upload Location Photo</span>
              <span className="text-[11px] text-[#7E828E] block truncate">
                Optional mood or layout reference
              </span>
            </div>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleLocationRefUpload}
            />
          </label>
        )}
      </section>

      {/* 2. Location Prompt */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="location-prompt-input" className="text-xs font-bold text-white">
            Location Prompt
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !exactPromptMode;
                setExactPromptMode?.(next);
                if (next) setLocationLighting?.('auto');
              }}
              className={cn(
                'text-[10.5px] font-semibold px-2 py-0.5 rounded-md border transition-colors cursor-pointer',
                isPurePromptActive
                  ? 'bg-[#D5FF40]/15 text-[#D5FF40] border-[#D5FF40]/35'
                  : 'bg-[#141720] text-[#9CA3AF] hover:text-white border-white/[0.08]'
              )}
              title="Send only your prompt without extra lighting or scene settings"
            >
              {isPurePromptActive ? 'Direct Prompt Only' : 'Exact Prompt'}
            </button>

            {locationDesc && (
              <button
                type="button"
                onClick={() => setLocationDesc('')}
                className="text-xs text-[#9CA3AF] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Broom weight="bold" className="size-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        <textarea
          id="location-prompt-input"
          value={locationDesc}
          onChange={(e) => setLocationDesc(e.target.value)}
          placeholder="Describe your location, or paste any external prompt. External prompts run directly with zero extra settings."
          rows={6}
          className="w-full min-h-[160px] bg-[#08090D] border border-white/[0.09] rounded-xl p-3 text-xs sm:text-[13px] text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors resize-y leading-relaxed text-pretty"
        />

        {!locationDesc.trim() && (
          <div className="flex flex-wrap gap-1.5">
            {LOCATION_QUICK_INSPIRATIONS.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => setLocationDesc(item.prompt)}
                className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#141720] hover:bg-[#1C202D] text-[#C0C2B8] hover:text-[#D5FF40] border border-white/[0.07] transition-colors cursor-pointer"
              >
                {item.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 3. Optional Lighting (Hidden when Direct/External Prompt is active) */}
      {!isPurePromptActive && (
        <section className="space-y-1.5">
          <span className="text-xs font-bold text-white block">
            Lighting <span className="text-[#7E828E] font-normal">(Optional)</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {LOCATION_LIGHTING_CHOICES.map((mood) => {
              const active = locationLighting === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => setLocationLighting(mood.id)}
                  className={cn(
                    'px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                    active
                      ? 'bg-[#1C202D] text-[#D5FF40] border-[#D5FF40]/45'
                      : 'bg-[#141720] text-[#9CA3AF] hover:text-white border-white/[0.07]'
                  )}
                >
                  {mood.label}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
