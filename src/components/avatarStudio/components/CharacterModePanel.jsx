import React from 'react';
import { UploadCloud, CheckCircle2, Trash2, Shirt, User, Calendar, Ruler } from 'lucide-react';

export function CharacterModePanel({
  studio,
  characterName,
  setCharacterName,
  characterAge,
  setCharacterAge,
  characterHeight,
  setCharacterHeight,
  wardrobeNotes,
  setWardrobeNotes
}) {
  return (
    <div className="space-y-5 animate-in fade-in duration-200 font-sans">
      {/* 1. Photo Placeholders (Front Profile, Side Profile, Wardrobe) */}
      <div className="space-y-2">
        <label className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center justify-between">
          <span>Identity & Wardrobe Placeholders</span>
          <span className="text-[8px] font-mono text-[#C0C2B8]/50">ATTACH PHOTOS</span>
        </label>

        <div className="grid grid-cols-3 gap-2">
          {/* Placeholder 1: Front Profile */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-bold text-white/70 flex items-center justify-between">
              <span>Front Profile</span>
              {studio.refPreview && <CheckCircle2 className="w-2.5 h-2.5 text-[#D5FF40]" />}
            </span>

            {studio.refPreview ? (
              <div className="relative w-full h-28 rounded-xl border border-[#D5FF40] bg-black overflow-hidden group">
                <img 
                  src={studio.refPreview} 
                  alt="Front Profile" 
                  className="w-full h-full object-cover" 
                />
                <button
                  type="button"
                  onClick={() => studio.uploadRef(null, 'character')}
                  className="absolute top-1 right-1 p-1 rounded-md bg-black/80 hover:bg-red-500/80 text-white/70 hover:text-white transition-all cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <label className="w-full h-28 border border-dashed border-white/20 hover:border-[#D5FF40]/60 bg-[#0C0C0E]/60 hover:bg-[#D5FF40]/5 rounded-xl flex flex-col items-center justify-center p-2 cursor-pointer transition-all text-center group">
                <UploadCloud className="w-5 h-5 text-white/30 group-hover:text-[#D5FF40] transition-colors mb-1" />
                <span className="text-[9px] font-bold text-white/70 group-hover:text-white">
                  Upload Front
                </span>
                <span className="text-[7px] text-[#C0C2B8]/40 font-mono mt-0.5">Face Close-up</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) studio.uploadRef(file, 'character');
                  }}
                />
              </label>
            )}
          </div>

          {/* Placeholder 2: Side Profile */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-bold text-white/70 flex items-center justify-between">
              <span>Side Profile</span>
              {studio.leftProfileRefPreview && <CheckCircle2 className="w-2.5 h-2.5 text-[#D5FF40]" />}
            </span>

            {studio.leftProfileRefPreview ? (
              <div className="relative w-full h-28 rounded-xl border border-[#D5FF40] bg-black overflow-hidden group">
                <img 
                  src={studio.leftProfileRefPreview} 
                  alt="Side Profile" 
                  className="w-full h-full object-cover" 
                />
                <button
                  type="button"
                  onClick={() => studio.uploadRef(null, 'left_profile')}
                  className="absolute top-1 right-1 p-1 rounded-md bg-black/80 hover:bg-red-500/80 text-white/70 hover:text-white transition-all cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <label className="w-full h-28 border border-dashed border-white/20 hover:border-[#D5FF40]/60 bg-[#0C0C0E]/60 hover:bg-[#D5FF40]/5 rounded-xl flex flex-col items-center justify-center p-2 cursor-pointer transition-all text-center group">
                <UploadCloud className="w-5 h-5 text-white/30 group-hover:text-[#D5FF40] transition-colors mb-1" />
                <span className="text-[9px] font-bold text-white/70 group-hover:text-white">
                  Upload Side
                </span>
                <span className="text-[7px] text-[#C0C2B8]/40 font-mono mt-0.5">90° Profile</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) studio.uploadRef(file, 'left_profile');
                  }}
                />
              </label>
            )}
          </div>

          {/* Placeholder 3: Wardrobe */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-bold text-white/70 flex items-center justify-between">
              <span>Wardrobe</span>
              {studio.wardrobeRefPreview && <CheckCircle2 className="w-2.5 h-2.5 text-[#D5FF40]" />}
            </span>

            {studio.wardrobeRefPreview ? (
              <div className="relative w-full h-28 rounded-xl border border-[#D5FF40] bg-black overflow-hidden group">
                <img 
                  src={studio.wardrobeRefPreview} 
                  alt="Wardrobe" 
                  className="w-full h-full object-cover" 
                />
                <button
                  type="button"
                  onClick={() => studio.uploadRef(null, 'wardrobe')}
                  className="absolute top-1 right-1 p-1 rounded-md bg-black/80 hover:bg-red-500/80 text-white/70 hover:text-white transition-all cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <label className="w-full h-28 border border-dashed border-white/20 hover:border-[#D5FF40]/60 bg-[#0C0C0E]/60 hover:bg-[#D5FF40]/5 rounded-xl flex flex-col items-center justify-center p-2 cursor-pointer transition-all text-center group">
                <Shirt className="w-5 h-5 text-white/30 group-hover:text-[#D5FF40] transition-colors mb-1" />
                <span className="text-[9px] font-bold text-white/70 group-hover:text-white">
                  Upload Outfit
                </span>
                <span className="text-[7px] text-[#C0C2B8]/40 font-mono mt-0.5">Clothes / Style</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) studio.uploadRef(file, 'wardrobe');
                  }}
                />
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Character Details (Name, Age, Height) */}
      <div className="space-y-3">
        <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
          Character Specs
        </label>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="space-y-1">
            <span className="text-[9px] font-bold text-white/60 flex items-center gap-1">
              <User className="w-2.5 h-2.5 text-[#D5FF40]" /> Name
            </span>
            <input
              type="text"
              value={characterName}
              onChange={(e) => setCharacterName(e.target.value)}
              placeholder="e.g. Rohan Mehra"
              className="w-full bg-[#0C0C0E]/80 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#D5FF40]/60 focus:ring-1 focus:ring-[#D5FF40]/40 transition-all font-medium"
            />
          </div>

          <div className="space-y-1">
            <span className="text-[9px] font-bold text-white/60 flex items-center gap-1">
              <Calendar className="w-2.5 h-2.5 text-[#D5FF40]" /> Age
            </span>
            <input
              type="text"
              value={characterAge}
              onChange={(e) => setCharacterAge(e.target.value)}
              placeholder="e.g. 26"
              className="w-full bg-[#0C0C0E]/80 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#D5FF40]/60 focus:ring-1 focus:ring-[#D5FF40]/40 transition-all font-medium"
            />
          </div>

          <div className="space-y-1">
            <span className="text-[9px] font-bold text-white/60 flex items-center gap-1">
              <Ruler className="w-2.5 h-2.5 text-[#D5FF40]" /> Height
            </span>
            <input
              type="text"
              value={characterHeight}
              onChange={(e) => setCharacterHeight(e.target.value)}
              placeholder="e.g. 5'9&quot; / 175cm"
              className="w-full bg-[#0C0C0E]/80 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#D5FF40]/60 focus:ring-1 focus:ring-[#D5FF40]/40 transition-all font-medium"
            />
          </div>
        </div>
      </div>

      {/* Wardrobe & Appearance Description */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-black uppercase tracking-wider text-white/50">
            Wardrobe & Style Details
          </label>
          <button
            type="button"
            onClick={() => setWardrobeNotes('')}
            className="text-[9px] text-[#C0C2B8]/40 hover:text-white transition-colors cursor-pointer"
          >
            Clear
          </button>
        </div>

        <textarea
          value={wardrobeNotes}
          onChange={(e) => setWardrobeNotes(e.target.value)}
          placeholder="Describe clothing, shoes, hairstyle, or accessory specifics (e.g. White ribbed tank top, black pleated wide trousers, skate sneakers)..."
          rows={3}
          className="w-full bg-[#0C0C0E]/80 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#D5FF40]/60 focus:ring-1 focus:ring-[#D5FF40]/40 transition-all resize-none leading-relaxed font-sans"
        />

        <div className="flex flex-wrap gap-1 pt-0.5">
          {[
            'White Tank Top',
            'Burgundy Dress',
            'Plaid Flannel',
            'Wide Black Trousers',
            'Sneakers'
          ].map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setWardrobeNotes(prev => prev ? `${prev.trim()}, ${tag}` : tag);
              }}
              className="text-[9px] font-bold px-2 py-0.5 rounded-md bg-white/5 hover:bg-[#D5FF40]/15 hover:text-[#D5FF40] text-white/60 border border-white/5 hover:border-[#D5FF40]/30 transition-all cursor-pointer"
            >
              + {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Turnaround Specs Indicator */}
      <div className="p-3 rounded-xl border border-white/10 bg-[#0C0C0E]/60 flex items-center justify-between text-[9px]">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#D5FF40] animate-pulse" />
          <span className="text-white/80 font-bold uppercase tracking-wider">Character Turnaround Sheet</span>
        </div>
        <span className="text-[#C0C2B8]/40 font-mono">Close-up · Front · Back</span>
      </div>
    </div>
  );
}

