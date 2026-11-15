import React from 'react';
import {
  ImageSquare,
  Trash,
  UploadSimple,
  PaintBrushBroad,
  CaretDown,
  Cube,
  Sparkle,
  ShieldCheck,
  Broom,
} from '@phosphor-icons/react';
import { PROP_STYLES, PROP_SUGGESTIONS } from '../avatarStudioConstants';

export function PropModePanel({
  propRefPreview,
  setPropRefPreview,
  setPropRefUrl,
  studio,
  handlePropRefUpload,
  propStyle,
  setPropStyle,
  selectedPropPreset,
  setSelectedPropPreset,
  propDesc,
  setPropDesc,
  propName,
  setPropName,
  propMaterial,
  setPropMaterial,
}) {
  return (
    <div className="space-y-4 font-sans">
      {/* 1. Prop Reference */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white flex items-center gap-1.5">
            <ImageSquare weight="duotone" className="size-4 text-[#D5FF40]" />
            Prop Reference
          </span>
          <span className="text-[11px] text-[#9CA3AF]">Optional</span>
        </div>

        {propRefPreview ? (
          <div className="relative w-full h-28 rounded-2xl border border-[#D5FF40]/70 bg-[#0A0B0E] overflow-hidden">
            <img
              src={propRefPreview}
              alt="Prop Reference"
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => {
                setPropRefPreview('');
                setPropRefUrl('');
                studio.uploadRef(null, 'prop');
              }}
              aria-label="Remove prop reference"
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
              <span className="text-xs font-semibold text-white block">
                Upload Prop Sketch or Photo
              </span>
              <span className="text-[11px] text-[#9CA3AF] block truncate">
                Guide object shape, silhouette, or details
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
      </div>

      {/* 2. Finish & Style */}
      <div className="space-y-1.5">
        <label
          htmlFor="prop-style-select"
          className="text-xs font-semibold text-white flex items-center gap-1.5"
        >
          <PaintBrushBroad weight="duotone" className="size-4 text-[#D5FF40]" />
          Finish & Style
        </label>
        <div className="relative">
          <select
            id="prop-style-select"
            value={propStyle}
            onChange={(e) => setPropStyle(e.target.value)}
            className="w-full bg-[#12141C] border border-[#242836] hover:border-[#3A4056] rounded-xl px-3.5 py-2.5 pr-9 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40] transition-colors"
          >
            {PROP_STYLES.map((style) => (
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

      {/* 3. Preset Inspiration */}
      <div className="space-y-1.5">
        <label
          htmlFor="prop-preset-select"
          className="text-xs font-semibold text-white flex items-center gap-1.5"
        >
          <Cube weight="duotone" className="size-4 text-[#D5FF40]" />
          Prop Preset
        </label>
        <div className="relative">
          <select
            id="prop-preset-select"
            value={selectedPropPreset}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedPropPreset(val);
              if (!val) {
                setPropDesc('');
                setPropName('');
                setPropMaterial('');
              } else {
                const found = PROP_SUGGESTIONS.find((item) => item.name === val);
                if (found) {
                  setPropName(found.name);
                  setPropMaterial(found.material);
                  setPropDesc(found.desc);
                }
              }
            }}
            className="w-full bg-[#12141C] border border-[#242836] hover:border-[#3A4056] rounded-xl px-3.5 py-2.5 pr-9 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40] transition-colors"
          >
            <option value="" className="bg-[#12141C] text-[#9CA3AF]">
              Custom Prop Prompt
            </option>
            {PROP_SUGGESTIONS.map((item) => (
              <option key={item.name} value={item.name} className="bg-[#12141C] text-white">
                {item.name} ({item.material})
              </option>
            ))}
          </select>
          <CaretDown
            weight="bold"
            className="size-4 text-[#9CA3AF] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
        </div>
      </div>

      {/* 4. Prop Prompt */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="prop-prompt-input"
            className="text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Sparkle weight="duotone" className="size-4 text-[#D5FF40]" />
            Prop Description
          </label>
          <button
            type="button"
            onClick={() => {
              setPropDesc('');
              setSelectedPropPreset('');
            }}
            className="text-xs text-[#9CA3AF] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Broom weight="bold" className="size-3.5" />
            Clear
          </button>
        </div>

        <textarea
          id="prop-prompt-input"
          value={propDesc}
          onChange={(e) => {
            setPropDesc(e.target.value);
            if (selectedPropPreset) setSelectedPropPreset('');
          }}
          placeholder="Describe object form, wear, engravings, and surface details"
          rows={3}
          className="w-full bg-[#12141C] border border-[#242836] rounded-xl p-3 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#D5FF40] transition-colors resize-none leading-relaxed"
        />
      </div>

      {/* 5. Name & Material */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <label htmlFor="prop-name-input" className="text-xs font-semibold text-white">
            Prop Name
          </label>
          <input
            id="prop-name-input"
            type="text"
            value={propName}
            onChange={(e) => setPropName(e.target.value)}
            placeholder="Vintage Bicycle"
            className="w-full bg-[#12141C] border border-[#242836] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#D5FF40] transition-colors"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="prop-material-input" className="text-xs font-semibold text-white">
            Material
          </label>
          <input
            id="prop-material-input"
            type="text"
            value={propMaterial}
            onChange={(e) => setPropMaterial(e.target.value)}
            placeholder="Chrome & Enamel"
            className="w-full bg-[#12141C] border border-[#242836] rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#D5FF40] transition-colors"
          />
        </div>
      </div>

      {/* Studio Isolation Info */}
      <div className="p-3.5 rounded-2xl border border-[#242836] bg-[#12141C] flex items-start gap-2.5 text-xs">
        <ShieldCheck weight="fill" className="size-4 text-[#D5FF40] shrink-0 mt-0.5" />
        <p className="text-[#9CA3AF] leading-relaxed">
          Isolated studio backdrop with zero hands or persons for clean prop cutouts.
        </p>
      </div>
    </div>
  );
}
