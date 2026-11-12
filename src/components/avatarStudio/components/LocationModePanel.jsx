import React from 'react';
import { ImageIcon, Trash2, UploadCloud, Film, ChevronDown, Sun, Compass, Sparkles } from 'lucide-react';
import { LOCATION_STYLES, LOCATION_LIGHTING_CHOICES, LOCATION_QUICK_INSPIRATIONS } from '../avatarStudioConstants';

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
  setLocationName
}) {
  return (
    <div className="space-y-4 animate-in fade-in duration-200 font-sans">
      {/* 1. Reference Image / Mood Board */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <ImageIcon className="w-3 h-3 text-[#D5FF40]" />
            <span>Reference Image / Mood</span>
          </span>
          <span className="text-[8px] font-mono text-[#C0C2B8]/40">OPTIONAL</span>
        </label>

        {locationRefPreview ? (
          <div className="relative w-full h-24 rounded-xl border border-[#D5FF40] bg-black overflow-hidden group">
            <img src={locationRefPreview} alt="Location Mood Reference" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => { setLocationRefPreview(''); setLocationRefUrl(''); studio.uploadRef(null, 'character'); }}
              className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/80 hover:bg-red-500 text-white transition-all cursor-pointer"
              title="Remove Reference"
            >
              <Trash2 className="w-3 h-3" />
            </button>
            <div className="absolute bottom-1.5 left-2 px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-md text-[8px] font-mono text-[#D5FF40]">
              Mood / Style Reference Attached
            </div>
          </div>
        ) : (
          <label className="w-full h-20 border border-dashed border-white/20 hover:border-[#D5FF40]/60 bg-[#0C0C0E]/60 hover:bg-[#D5FF40]/5 rounded-xl flex items-center justify-center gap-3 p-3 cursor-pointer transition-all group">
            <UploadCloud className="w-5 h-5 text-white/30 group-hover:text-[#D5FF40] transition-colors" />
            <div className="text-left">
              <span className="text-[10px] font-bold text-white/80 group-hover:text-white block">
                Upload Mood / Reference Image
              </span>
              <span className="text-[8px] text-[#C0C2B8]/40 font-mono">Guide architecture, palette, or lighting atmosphere</span>
            </div>
            <input type="file" accept="image/*" className="hidden" onChange={handleLocationRefUpload} />
          </label>
        )}
      </div>

      {/* 2. Visual Render Style Dropdown */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Film className="w-3 h-3 text-[#D5FF40]" />
            <span>Visual Render Style</span>
          </span>
          <span className="text-[8px] font-mono text-[#D5FF40]">AESTHETIC</span>
        </label>
        <div className="relative">
          <select
            value={locationStyle}
            onChange={(e) => setLocationStyle(e.target.value)}
            className="w-full bg-[#0C0C0E]/80 border border-white/10 hover:border-white/20 rounded-xl px-3 py-2.5 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40]/60 transition-all font-medium pr-9"
          >
            {LOCATION_STYLES.map((style) => (
              <option key={style.id} value={style.id} className="bg-[#0C0C0E] text-white">
                {style.label} — {style.desc}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-white/40 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* 3. Atmospheric Lighting Mood Dropdown */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Sun className="w-3 h-3 text-[#D5FF40]" />
            <span>Atmospheric Lighting Mood</span>
          </span>
          <span className="text-[8px] font-mono text-[#C0C2B8]/40">OPTIONAL OVERRIDE</span>
        </label>
        <div className="relative">
          <select
            value={locationLighting}
            onChange={(e) => setLocationLighting(e.target.value)}
            className="w-full bg-[#0C0C0E]/80 border border-white/10 hover:border-white/20 rounded-xl px-3 py-2.5 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40]/60 transition-all font-medium pr-9"
          >
            {LOCATION_LIGHTING_CHOICES.map((mood) => (
              <option key={mood.id} value={mood.id} className="bg-[#0C0C0E] text-white">
                {mood.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-white/40 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* 4. Location Inspiration Preset Dropdown */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Compass className="w-3 h-3 text-[#D5FF40]" />
            <span>Location Preset Inspiration</span>
          </span>
          <span className="text-[8px] font-mono text-[#C0C2B8]/40">QUICK LOAD</span>
        </label>
        <div className="relative">
          <select
            value={selectedLocationPreset}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedLocationPreset(val);
              if (!val) {
                setLocationDesc('');
                setLocationName('');
              } else {
                const found = LOCATION_QUICK_INSPIRATIONS.find(item => item.name === val);
                if (found) {
                  setLocationDesc(found.prompt);
                  setLocationName(found.name);
                }
              }
            }}
            className="w-full bg-[#0C0C0E]/80 border border-white/10 hover:border-white/20 rounded-xl px-3 py-2.5 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-[#D5FF40]/60 transition-all font-medium pr-9"
          >
            <option value="" className="bg-[#0C0C0E] text-[#C0C2B8]/60">
              Custom Prompt (Blank / Paste from Claude or GPT)
            </option>
            {LOCATION_QUICK_INSPIRATIONS.map((item) => (
              <option key={item.name} value={item.name} className="bg-[#0C0C0E] text-white">
                {item.name}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-white/40 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* 5. Hero Prompt Input */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#D5FF40]" />
            <span>Location Prompt</span>
            <span className="text-[8px] px-1.5 py-0.2 rounded bg-[#D5FF40]/15 text-[#D5FF40] font-mono font-bold">
              CLAUDE / GPT READY
            </span>
          </label>
          <button
            type="button"
            onClick={() => {
              setLocationDesc('');
              setSelectedLocationPreset('');
            }}
            className="text-[9px] text-[#C0C2B8]/40 hover:text-white transition-colors cursor-pointer"
          >
            Clear
          </button>
        </div>

        <textarea
          value={locationDesc}
          onChange={(e) => {
            setLocationDesc(e.target.value);
            if (selectedLocationPreset) setSelectedLocationPreset('');
          }}
          placeholder="Paste your location prompt directly from Claude, GPT, or Gemini (e.g. Abandoned Brutalist observatory on a foggy mountain peak at twilight, glowing amber interior lights, rain-soaked concrete)..."
          rows={4}
          className="w-full bg-[#0C0C0E]/80 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#D5FF40]/60 focus:ring-1 focus:ring-[#D5FF40]/40 transition-all resize-none leading-relaxed font-sans"
        />
      </div>

      {/* Optional Location Title */}
      <div className="space-y-1">
        <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
          Location Title / Identifier <span className="text-[#C0C2B8]/30 font-normal font-mono">(Optional)</span>
        </label>
        <input
          type="text"
          value={locationName}
          onChange={(e) => setLocationName(e.target.value)}
          placeholder="e.g. Neo-Tokyo Rain Alley"
          className="w-full bg-[#0C0C0E]/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#D5FF40]/60 transition-all font-medium"
        />
      </div>

      {/* Strict No-Human Location Scout Guarantee Banner */}
      <div className="p-3 rounded-xl border border-emerald-500/20 bg-emerald-950/20 space-y-1">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[9.5px] font-black text-emerald-300 uppercase tracking-wider">
            Cinematic Location Scout Protocol Active
          </span>
        </div>
        <p className="text-[8.5px] text-emerald-100/60 leading-relaxed font-mono">
          Strict Negative Prompt Active: 100% pure cinematic establishing shot. Absolutely NO humans, persons, pedestrians, or silhouettes will be generated.
        </p>
      </div>
    </div>
  );
}

