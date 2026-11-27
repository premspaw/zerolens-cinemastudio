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
  FolderOpen,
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
  onPickFromProjectBox,
}) {
  return (
    <div className="space-y-4 font-sans">
      {/* 1. Prop Reference (Optional) */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white flex items-center gap-1.5">
            <ImageSquare weight="duotone" className="size-4 text-[#D5FF40]" />
            <span>
              Prop Reference <span className="text-[#8E95A8] font-normal">(Optional)</span>
            </span>
          </span>
          <button
            type="button"
            onClick={() => onPickFromProjectBox?.('prop')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D5FF40] hover:text-[#E5FF73] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D5FF40] rounded"
          >
            <FolderOpen weight="bold" className="size-3.5" />
            <span>Pick from Project Box</span>
          </button>
        </div>

        {propRefPreview ? (
          <div className="relative w-full h-24 rounded-2xl border border-[#D5FF40]/60 bg-[#07090D] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.18)]">
            <img
              src={propRefPreview}
              alt="Prop Reference"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-2 right-2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => onPickFromProjectBox?.('prop')}
                aria-label="Replace prop reference from Project Box"
                title="Replace from Project Box"
                className="size-7 rounded-lg bg-black/80 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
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
              <span className="text-xs font-bold text-white block">
                Upload Prop Sketch or Photo
              </span>
              <span className="text-[11px] text-[#8E95A8] block truncate">
                Optional — or generate directly from prompt below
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

      {/* 2. Single-Line Finish & Preset */}
      <section className="grid grid-cols-2 gap-2 pt-1 border-t border-white/[0.06]">
        <div className="space-y-1 min-w-0">
          <label
            htmlFor="prop-style-select"
            className="text-[11px] font-bold text-white flex items-center gap-1 truncate"
          >
            <PaintBrushBroad weight="duotone" className="size-3.5 text-[#D5FF40] shrink-0" />
            <span className="truncate">Finish & Style</span>
          </label>
          <div className="relative">
            <select
              id="prop-style-select"
              value={propStyle}
              onChange={(e) => setPropStyle(e.target.value)}
              className="w-full bg-[#07090D] border border-white/[0.09] hover:border-white/20 shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-2.5 py-2 pr-7 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40] transition-colors truncate"
            >
              {PROP_STYLES.map((style) => (
                <option key={style.id} value={style.id} className="bg-[#12141C] text-white">
                  {style.label}
                </option>
              ))}
            </select>
            <CaretDown
              weight="bold"
              className="size-3.5 text-[#8E95A8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
          </div>
        </div>

        <div className="space-y-1 min-w-0">
          <label
            htmlFor="prop-preset-select"
            className="text-[11px] font-bold text-white flex items-center gap-1 truncate"
          >
            <Cube weight="duotone" className="size-3.5 text-[#D5FF40] shrink-0" />
            <span className="truncate">Prop Preset</span>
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
              className="w-full bg-[#07090D] border border-white/[0.09] hover:border-white/20 shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-2.5 py-2 pr-7 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40] transition-colors truncate"
            >
              <option value="" className="bg-[#12141C] text-[#9CA3AF]">
                Custom Prop
              </option>
              {PROP_SUGGESTIONS.map((item) => (
                <option key={item.name} value={item.name} className="bg-[#12141C] text-white">
                  {item.name}
                </option>
              ))}
            </select>
            <CaretDown
              weight="bold"
              className="size-3.5 text-[#8E95A8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
          </div>
        </div>
      </section>

      {/* 3. Expanded Prop Prompt Description */}
      <section className="space-y-1.5 pt-1 border-t border-white/[0.06]">
        <div className="flex items-center justify-between">
          <label
            htmlFor="prop-prompt-input"
            className="text-xs font-bold text-white flex items-center gap-1.5"
          >
            <Sparkle weight="duotone" className="size-3.5 text-[#D5FF40]" />
            <span>Prop Prompt Description</span>
          </label>
          {propDesc && (
            <button
              type="button"
              onClick={() => {
                setPropDesc('');
                setSelectedPropPreset('');
              }}
              className="text-xs text-[#8E95A8] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Broom weight="bold" className="size-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <textarea
          id="prop-prompt-input"
          value={propDesc}
          onChange={(e) => {
            setPropDesc(e.target.value);
            if (selectedPropPreset) setSelectedPropPreset('');
          }}
          placeholder="Describe object form, surface finish, engravings & wear — or paste any prop prompt from ChatGPT, Gemini, or Claude..."
          rows={6}
          className="w-full min-h-[148px] sm:min-h-[160px] bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] rounded-xl p-3 text-xs sm:text-[13px] text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors resize-y leading-relaxed text-pretty"
        />
      </section>

      {/* 4. Single-Line Name & Material */}
      <section className="grid grid-cols-2 gap-2">
        <div className="space-y-1 min-w-0">
          <label htmlFor="prop-name-input" className="text-[11px] font-bold text-white truncate block">
            Prop Name <span className="text-[#8E95A8] font-normal">(Optional)</span>
          </label>
          <input
            id="prop-name-input"
            type="text"
            value={propName}
            onChange={(e) => setPropName(e.target.value)}
            placeholder="Vintage 35mm Camera"
            className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-2.5 py-2 text-xs text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors"
          />
        </div>

        <div className="space-y-1 min-w-0">
          <label htmlFor="prop-material-input" className="text-[11px] font-bold text-white truncate block">
            Material <span className="text-[#8E95A8] font-normal">(Optional)</span>
          </label>
          <input
            id="prop-material-input"
            type="text"
            value={propMaterial}
            onChange={(e) => setPropMaterial(e.target.value)}
            placeholder="Brushed Aluminum"
            className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-2.5 py-2 text-xs text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors"
          />
        </div>
      </section>

      {/* Studio Isolation Info */}
      <div className="p-2.5 rounded-2xl bg-gradient-to-b from-[#151924] to-[#0E1119] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] flex items-center gap-2.5 text-xs">
        <ShieldCheck weight="fill" className="size-4 text-[#D5FF40] shrink-0" />
        <p className="text-[#9CA3AF] leading-snug text-pretty">
          Isolated neutral backdrop with zero hands or text for clean prop cutouts.
        </p>
      </div>
    </div>
  );
}
