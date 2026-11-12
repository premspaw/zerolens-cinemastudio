import React from 'react';
import { ImageIcon, Trash2, UploadCloud, Package, ChevronDown, Box, Sparkles } from 'lucide-react';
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
  setPropMaterial
}) {
  return (
    <div className="space-y-4 animate-in fade-in duration-200 font-sans">
      {/* 1. Prop Reference Photo / Drawing */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <ImageIcon className="w-3 h-3 text-[#D5FF40]" />
            <span>Prop Reference Photo / Drawing</span>
          </span>
          <span className="text-[8px] font-mono text-[#C0C2B8]/40">OPTIONAL</span>
        </label>

        {propRefPreview ? (
          <div className="relative w-full h-24 rounded-xl border border-[#D5FF40] bg-black overflow-hidden group">
            <img src={propRefPreview} alt="Prop Reference" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => { setPropRefPreview(''); setPropRefUrl(''); studio.uploadRef(null, 'prop'); }}
              className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/80 hover:bg-red-500 text-white transition-all cursor-pointer"
              title="Remove Reference"
            >
              <Trash2 className="w-3 h-3" />
            </button>
            <div className="absolute bottom-1.5 left-2 px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-md text-[8px] font-mono text-[#D5FF40]">
              Prop Reference Attached
            </div>
          </div>
        ) : (
          <label className="w-full h-20 border border-dashed border-white/20 hover:border-[#D5FF40]/60 bg-[#0C0C0E]/60 hover:bg-[#D5FF40]/5 rounded-xl flex items-center justify-center gap-3 p-3 cursor-pointer transition-all group">
            <UploadCloud className="w-5 h-5 text-white/30 group-hover:text-[#D5FF40] transition-colors" />
            <div className="text-left">
              <span className="text-[10px] font-bold text-white/80 group-hover:text-white block">
                Upload Prop Photo / Concept Sketch
              </span>
              <span className="text-[8px] text-[#C0C2B8]/40 font-mono">Guide prop silhouette, blade, bike, camera, or gadget form</span>
            </div>
            <input type="file" accept="image/*" className="hidden" onChange={handlePropRefUpload} />
          </label>
        )}
      </div>

      {/* 2. Prop Finish & Style Dropdown */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Package className="w-3 h-3 text-[#D5FF40]" />
            <span>Prop Finish & Style</span>
          </span>
          <span className="text-[8px] font-mono text-[#D5FF40]">FINISH</span>
        </label>
        <div className="relative">
          <select
            value={propStyle}
            onChange={(e) => setPropStyle(e.target.value)}
            className="w-full bg-[#0C0C0E]/80 border border-white/10 hover:border-white/20 rounded-xl px-3 py-2.5 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40]/60 transition-all font-medium pr-9"
          >
            {PROP_STYLES.map((style) => (
              <option key={style.id} value={style.id} className="bg-[#0C0C0E] text-white">
                {style.label} — {style.desc}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-white/40 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* 3. Prop Preset Inspiration Dropdown */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Box className="w-3 h-3 text-[#D5FF40]" />
            <span>Prop Preset Inspiration</span>
          </span>
          <span className="text-[8px] font-mono text-[#C0C2B8]/40">QUICK LOAD</span>
        </label>
        <div className="relative">
          <select
            value={selectedPropPreset}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedPropPreset(val);
              if (!val) {
                setPropDesc('');
                setPropName('');
                setPropMaterial('');
              } else {
                const found = PROP_SUGGESTIONS.find(item => item.name === val);
                if (found) {
                  setPropName(found.name);
                  setPropMaterial(found.material);
                  setPropDesc(found.desc);
                }
              }
            }}
            className="w-full bg-[#0C0C0E]/80 border border-white/10 hover:border-white/20 rounded-xl px-3 py-2.5 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40]/60 transition-all font-medium pr-9"
          >
            <option value="" className="bg-[#0C0C0E] text-[#C0C2B8]/60">
              Custom Prop Prompt (Blank / Paste from Claude or GPT)
            </option>
            {PROP_SUGGESTIONS.map((item) => (
              <option key={item.name} value={item.name} className="bg-[#0C0C0E] text-white">
                {item.name} ({item.material})
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-white/40 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* 4. Hero Prop Prompt & Specifications */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#D5FF40]" />
            <span>Prop Prompt & Specifications</span>
            <span className="text-[8px] px-1.5 py-0.2 rounded bg-[#D5FF40]/15 text-[#D5FF40] font-mono font-bold">
              CLAUDE / GPT READY
            </span>
          </label>
          <button
            type="button"
            onClick={() => {
              setPropDesc('');
              setSelectedPropPreset('');
            }}
            className="text-[9px] text-[#C0C2B8]/40 hover:text-white transition-colors cursor-pointer"
          >
            Clear
          </button>
        </div>

        <textarea
          value={propDesc}
          onChange={(e) => {
            setPropDesc(e.target.value);
            if (selectedPropPreset) setSelectedPropPreset('');
          }}
          placeholder="Paste prop prompt directly from Claude/GPT or describe specific details, mechanisms, wear, and engravings..."
          rows={3}
          className="w-full bg-[#0C0C0E]/80 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#D5FF40]/60 focus:ring-1 focus:ring-[#D5FF40]/40 transition-all resize-none leading-relaxed font-sans"
        />
      </div>

      {/* 4. Prop Name & Material Specs */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
            Prop Name / Title
          </label>
          <input
            type="text"
            value={propName}
            onChange={(e) => setPropName(e.target.value)}
            placeholder="e.g. Vintage Cruiser Bicycle"
            className="w-full bg-[#0C0C0E]/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#D5FF40]/60 transition-all font-medium"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
            Material & Finish
          </label>
          <input
            type="text"
            value={propMaterial}
            onChange={(e) => setPropMaterial(e.target.value)}
            placeholder="e.g. Chrome Plating & Enamel"
            className="w-full bg-[#0C0C0E]/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#D5FF40]/60 transition-all font-medium"
          />
        </div>
      </div>

      {/* Studio Isolation Guarantee Banner */}
      <div className="p-3 rounded-xl border border-white/10 bg-[#0C0C0E]/80 space-y-1">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#D5FF40]" />
          <span className="text-[9.5px] font-black text-white uppercase tracking-wider">
            Studio Prop Isolation Protocol Active
          </span>
        </div>
        <p className="text-[8.5px] text-[#C0C2B8]/60 leading-relaxed font-mono">
          Seamless Neutral Gray Studio Backdrop · Zero Hands / No Persons · Pure Isolated Prop Photography
        </p>
      </div>
    </div>
  );
}

