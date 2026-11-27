import React from 'react';
import {
  ImageSquare,
  Trash,
  UploadSimple,
  FilmSlate,
  CaretDown,
  SunHorizon,
  MapTrifold,
  Sparkle,
  ShieldCheck,
  Broom,
  FolderOpen,
} from '@phosphor-icons/react';
import {
  LOCATION_STYLES,
  LOCATION_LIGHTING_CHOICES,
  LOCATION_QUICK_INSPIRATIONS,
} from '../avatarStudioConstants';

export function LocationModePanel({
  locationRefPreview,
  setLocationRefPreview,
  setLocationRefUrl,
  studio,
  handleLocationRefUpload,
  locationStyle,
  setLocationStyle,
  locationLighting,
  setLocationLighting,
  selectedLocationPreset,
  setSelectedLocationPreset,
  locationDesc,
  setLocationDesc,
  locationName,
  setLocationName,
  onPickFromProjectBox,
}) {
  return (
    <div className="space-y-4 font-sans">
      {/* 1. Mood Reference (Optional) */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white flex items-center gap-1.5">
            <ImageSquare weight="duotone" className="size-4 text-[#D5FF40]" />
            <span>
              Mood Reference <span className="text-[#8E95A8] font-normal">(Optional)</span>
            </span>
          </span>
          <button
            type="button"
            onClick={() => onPickFromProjectBox?.('location')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5FF40] hover:text-[#E5FF73] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D5FF40] rounded"
          >
            <FolderOpen weight="bold" className="size-3.5" />
            <span>Pick from Project Box</span>
          </button>
        </div>

        {locationRefPreview ? (
          <div className="relative w-full h-24 rounded-2xl border border-[#D5FF40]/60 bg-[#07090D] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.18)]">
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
                className="size-7 rounded-lg bg-black/80 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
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
                className="size-7 rounded-lg bg-black/80 hover:bg-red-600 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash weight="bold" className="size-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <label className="w-full rounded-2xl bg-gradient-to-b from-[#171B26] to-[#0E1119] hover:from-[#1D2230] hover:to-[#121621] border border-white/[0.09] hover:border-[#D5FF40]/55 shadow-[0_4px_0_#06080C,0_10px_22px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] active:translate-y-[1px] active:shadow-[0_2px_0_#06080C] flex items-center gap-3 p-3 cursor-pointer transition-all group">
            <div className="size-8 rounded-xl bg-[#090B10] border border-[#D5FF40]/30 shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] text-[#D5FF40] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <UploadSimple weight="bold" className="size-4" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-white block">Upload Mood Frame</span>
              <span className="text-[11px] text-[#8E95A8] block truncate">
                Optional — or generate directly from prompt below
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

      {/* 2. Single-Line Row: Visual Style + Lighting Mood + Scene Preset */}
      <section className="grid grid-cols-3 gap-2 pt-1 border-t border-white/[0.06]">
        <div className="space-y-1 min-w-0">
          <label
            htmlFor="location-style-select"
            className="text-[11px] font-bold text-white flex items-center gap-1 truncate"
          >
            <FilmSlate weight="duotone" className="size-3.5 text-[#D5FF40] shrink-0" />
            <span className="truncate">Visual Style</span>
          </label>
          <div className="relative">
            <select
              id="location-style-select"
              value={locationStyle}
              onChange={(e) => setLocationStyle(e.target.value)}
              className="w-full bg-[#07090D] border border-white/[0.09] hover:border-white/20 shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-2.5 py-2 pr-6 text-[11px] text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40] transition-colors truncate"
            >
              {LOCATION_STYLES.map((style) => (
                <option key={style.id} value={style.id} className="bg-[#12141C] text-white">
                  {style.label}
                </option>
              ))}
            </select>
            <CaretDown
              weight="bold"
              className="size-3 text-[#8E95A8] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
            />
          </div>
        </div>

        <div className="space-y-1 min-w-0">
          <label
            htmlFor="location-lighting-select"
            className="text-[11px] font-bold text-white flex items-center gap-1 truncate"
          >
            <SunHorizon weight="duotone" className="size-3.5 text-[#D5FF40] shrink-0" />
            <span className="truncate">Lighting Mood</span>
          </label>
          <div className="relative">
            <select
              id="location-lighting-select"
              value={locationLighting}
              onChange={(e) => setLocationLighting(e.target.value)}
              className="w-full bg-[#07090D] border border-white/[0.09] hover:border-white/20 shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-2.5 py-2 pr-6 text-[11px] text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40] transition-colors truncate"
            >
              {LOCATION_LIGHTING_CHOICES.map((mood) => (
                <option key={mood.id} value={mood.id} className="bg-[#12141C] text-white">
                  {mood.label}
                </option>
              ))}
            </select>
            <CaretDown
              weight="bold"
              className="size-3 text-[#8E95A8] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
            />
          </div>
        </div>

        <div className="space-y-1 min-w-0">
          <label
            htmlFor="location-preset-select"
            className="text-[11px] font-bold text-white flex items-center gap-1 truncate"
          >
            <MapTrifold weight="duotone" className="size-3.5 text-[#D5FF40] shrink-0" />
            <span className="truncate">Scene Preset</span>
          </label>
          <div className="relative">
            <select
              id="location-preset-select"
              value={selectedLocationPreset}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedLocationPreset(val);
                if (!val) {
                  setLocationDesc('');
                  setLocationName('');
                } else {
                  const found = LOCATION_QUICK_INSPIRATIONS.find((item) => item.name === val);
                  if (found) {
                    setLocationDesc(found.prompt);
                    setLocationName(found.name);
                  }
                }
              }}
              className="w-full bg-[#07090D] border border-white/[0.09] hover:border-white/20 shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-2.5 py-2 pr-6 text-[11px] text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40] transition-colors truncate"
            >
              <option value="" className="bg-[#12141C] text-[#9CA3AF]">
                Custom Prompt
              </option>
              {LOCATION_QUICK_INSPIRATIONS.map((item) => (
                <option key={item.name} value={item.name} className="bg-[#12141C] text-white">
                  {item.name}
                </option>
              ))}
            </select>
            <CaretDown
              weight="bold"
              className="size-3 text-[#8E95A8] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
            />
          </div>
        </div>
      </section>

      {/* 3. Expanded Location Prompt Description */}
      <section className="space-y-1.5 pt-1 border-t border-white/[0.06]">
        <div className="flex items-center justify-between">
          <label
            htmlFor="location-prompt-input"
            className="text-xs font-bold text-white flex items-center gap-1.5"
          >
            <Sparkle weight="duotone" className="size-3.5 text-[#D5FF40]" />
            <span>Location Prompt Description</span>
          </label>
          {locationDesc && (
            <button
              type="button"
              onClick={() => {
                setLocationDesc('');
                setSelectedLocationPreset('');
              }}
              className="text-xs text-[#8E95A8] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Broom weight="bold" className="size-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <textarea
          id="location-prompt-input"
          value={locationDesc}
          onChange={(e) => {
            setLocationDesc(e.target.value);
            if (selectedLocationPreset) setSelectedLocationPreset('');
          }}
          placeholder="Describe architecture, spatial depth, weather & atmosphere — or paste any location prompt from ChatGPT, Gemini, or Claude..."
          rows={6}
          className="w-full min-h-[152px] sm:min-h-[168px] bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] rounded-xl p-3 text-xs sm:text-[13px] text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors resize-y leading-relaxed text-pretty"
        />
      </section>

      {/* Location Title */}
      <section className="space-y-1">
        <label htmlFor="location-title-input" className="text-xs font-bold text-white">
          Location Name <span className="text-[#8E95A8] font-normal">(Optional)</span>
        </label>
        <input
          id="location-title-input"
          type="text"
          value={locationName}
          onChange={(e) => setLocationName(e.target.value)}
          placeholder="Neo-Tokyo Rain Alley"
          className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors"
        />
      </section>

      {/* Clean Establishing Shot Info */}
      <div className="p-2.5 rounded-2xl bg-gradient-to-b from-[#151924] to-[#0E1119] border border-emerald-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] flex items-center gap-2.5 text-xs">
        <ShieldCheck weight="fill" className="size-4 text-[#00FF87] shrink-0" />
        <p className="text-[#C0C2B8] leading-snug text-pretty">
          Renders clean 16:9 establishing plates with zero people or silhouettes.
        </p>
      </div>
    </div>
  );
}
