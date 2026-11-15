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
}) {
  return (
    <div className="space-y-4 font-sans">
      {/* 1. Reference Image */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white flex items-center gap-1.5">
            <ImageSquare weight="duotone" className="size-4 text-[#D5FF40]" />
            Mood Reference
          </span>
          <span className="text-[11px] text-[#9CA3AF]">Optional</span>
        </div>

        {locationRefPreview ? (
          <div className="relative w-full h-28 rounded-2xl border border-[#D5FF40]/70 bg-[#0A0B0E] overflow-hidden">
            <img
              src={locationRefPreview}
              alt="Location Reference"
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => {
                setLocationRefPreview('');
                setLocationRefUrl('');
                studio.uploadRef(null, 'character');
              }}
              aria-label="Remove location reference"
              className="absolute top-2 right-2 size-7 rounded-lg bg-black/80 hover:bg-red-600 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash weight="bold" className="size-3.5" />
            </button>
          </div>
        ) : (
          <label className="w-full border border-dashed border-[#2E3446] hover:border-[#D5FF40]/60 bg-[#12141C] hover:bg-[#181C26] rounded-2xl flex items-center gap-3 p-3.5 cursor-pointer transition-colors group">
            <div className="size-9 rounded-xl bg-[#D5FF40]/10 text-[#D5FF40] flex items-center justify-center shrink-0">
              <UploadSimple weight="bold" className="size-4" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-white block">Upload Mood Image</span>
              <span className="text-[11px] text-[#9CA3AF] block truncate">
                Guide architecture, color, or atmosphere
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
      </div>

      {/* 2. Render Style */}
      <div className="space-y-1.5">
        <label
          htmlFor="location-style-select"
          className="text-xs font-semibold text-white flex items-center gap-1.5"
        >
          <FilmSlate weight="duotone" className="size-4 text-[#D5FF40]" />
          Visual Style
        </label>
        <div className="relative">
          <select
            id="location-style-select"
            value={locationStyle}
            onChange={(e) => setLocationStyle(e.target.value)}
            className="w-full bg-[#12141C] border border-[#242836] hover:border-[#3A4056] rounded-xl px-3.5 py-2.5 pr-9 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40] transition-colors"
          >
            {LOCATION_STYLES.map((style) => (
              <option key={style.id} value={style.id} className="bg-[#12141C] text-white">
                {style.label} - {style.desc}
              </option>
            ))}
          </select>
          <CaretDown
            weight="bold"
            className="size-4 text-[#9CA3AF] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
        </div>
      </div>

      {/* 3. Lighting Mood */}
      <div className="space-y-1.5">
        <label
          htmlFor="location-lighting-select"
          className="text-xs font-semibold text-white flex items-center gap-1.5"
        >
          <SunHorizon weight="duotone" className="size-4 text-[#D5FF40]" />
          Lighting Mood
        </label>
        <div className="relative">
          <select
            id="location-lighting-select"
            value={locationLighting}
            onChange={(e) => setLocationLighting(e.target.value)}
            className="w-full bg-[#12141C] border border-[#242836] hover:border-[#3A4056] rounded-xl px-3.5 py-2.5 pr-9 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40] transition-colors"
          >
            {LOCATION_LIGHTING_CHOICES.map((mood) => (
              <option key={mood.id} value={mood.id} className="bg-[#12141C] text-white">
                {mood.label}
              </option>
            ))}
          </select>
          <CaretDown
            weight="bold"
            className="size-4 text-[#9CA3AF] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
        </div>
      </div>

      {/* 4. Preset Inspiration */}
      <div className="space-y-1.5">
        <label
          htmlFor="location-preset-select"
          className="text-xs font-semibold text-white flex items-center gap-1.5"
        >
          <MapTrifold weight="duotone" className="size-4 text-[#D5FF40]" />
          Location Preset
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
            className="w-full bg-[#12141C] border border-[#242836] hover:border-[#3A4056] rounded-xl px-3.5 py-2.5 pr-9 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40] transition-colors"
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
            className="size-4 text-[#9CA3AF] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
        </div>
      </div>

      {/* 5. Location Prompt */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="location-prompt-input"
            className="text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Sparkle weight="duotone" className="size-4 text-[#D5FF40]" />
            Location Prompt
          </label>
          <button
            type="button"
            onClick={() => {
              setLocationDesc('');
              setSelectedLocationPreset('');
            }}
            className="text-xs text-[#9CA3AF] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Broom weight="bold" className="size-3.5" />
            Clear
          </button>
        </div>

        <textarea
          id="location-prompt-input"
          value={locationDesc}
          onChange={(e) => {
            setLocationDesc(e.target.value);
            if (selectedLocationPreset) setSelectedLocationPreset('');
          }}
          placeholder="Describe the environment, architecture, weather, and lighting"
          rows={4}
          className="w-full bg-[#12141C] border border-[#242836] rounded-xl p-3 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#D5FF40] transition-colors resize-none leading-relaxed"
        />
      </div>

      {/* Location Title */}
      <div className="space-y-1.5">
        <label htmlFor="location-title-input" className="text-xs font-semibold text-white">
          Location Name <span className="text-[#9CA3AF] font-normal">(Optional)</span>
        </label>
        <input
          id="location-title-input"
          type="text"
          value={locationName}
          onChange={(e) => setLocationName(e.target.value)}
          placeholder="e.g. Neo-Tokyo Rain Alley"
          className="w-full bg-[#12141C] border border-[#242836] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#D5FF40] transition-colors"
        />
      </div>

      {/* Protocol Info */}
      <div className="p-3.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 flex items-start gap-2.5 text-xs">
        <ShieldCheck weight="fill" className="size-4 text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-emerald-100/80 leading-relaxed">
          Clean establishing shot mode: generates pure environments with no people or silhouettes.
        </p>
      </div>
    </div>
  );
}
