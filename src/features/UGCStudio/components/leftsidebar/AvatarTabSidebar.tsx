import React from 'react';
import { Sparkles, Package, MapPin, Image as ImageIcon, X, User } from 'lucide-react';
import { useUGC } from '../../context/UGCContext';
import { resolveUrl } from '../../../../config/apiConfig';

export function AvatarTabSidebar() {
  const {
    getImageCost,
    thProductImg,
    setThProductImg,
    thLocationImg,
    setThLocationImg,
    styleRefImg,
    setStyleRefImg,
    thSpokespersonGender,
    setThSpokespersonGender,
    thSpokespersonRegion,
    setThSpokespersonRegion,
    thSpokespersonAge,
    setThSpokespersonAge,
    thSpokespersonOutfit,
    setThSpokespersonOutfit,
    thSpokespersonPose,
    setThSpokespersonPose,
    thSpokespersonShotType,
    setThSpokespersonShotType
  } = useUGC();

  return (
    <div className="space-y-4 font-sans">
      <div className="flex items-center justify-between w-full">
        <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-2">
          <Sparkles size={12} className="text-[#D5FF40]" /> AI Creator Studio
        </h2>
        <span className="text-[8px] font-black text-[#D5FF40] bg-[#D5FF40]/10 px-1.5 py-0.5 rounded border border-[#D5FF40]/20 uppercase tracking-widest font-mono">
          ⚡ {getImageCost()}
        </span>
      </div>

      {/* 3 Reference slots: Product / Stage / Style Ref */}
      <div className="grid grid-cols-3 gap-2">
        {/* Product */}
        <div className="space-y-1">
          <div className="relative group aspect-square bg-[#0C0C0E] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/50 transition-colors flex items-center justify-center">
            <input
              type="file"
              accept="image/*"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const f = e.target.files?.[0];
                if (f) setThProductImg({ file: f, url: URL.createObjectURL(f) });
              }}
              className="absolute inset-0 opacity-0 cursor-pointer z-10"
            />
            {thProductImg ? (
              <>
                <img src={resolveUrl(thProductImg.url)} alt="Product" className="w-full h-full object-cover transition-opacity duration-200 group-hover:opacity-0" />
                <button
                  onClick={ev => { ev.stopPropagation(); setThProductImg(null); }}
                  className="absolute inset-0 z-20 flex items-center justify-center bg-black/90 text-red-500 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto cursor-pointer"
                >
                  <X size={18} strokeWidth={2} />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#D5FF40] transition-colors">
                <Package size={18} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <p className="text-[7px] text-center font-black text-[#C0C2B8]/50 uppercase tracking-widest">Product</p>
        </div>

        {/* Location / Stage */}
        <div className="space-y-1">
          <div className="relative group aspect-square bg-[#0C0C0E] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/50 transition-colors flex items-center justify-center">
            <input
              type="file"
              accept="image/*"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const f = e.target.files?.[0];
                if (f) setThLocationImg({ file: f, url: URL.createObjectURL(f) });
              }}
              className="absolute inset-0 opacity-0 cursor-pointer z-10"
            />
            {thLocationImg ? (
              <>
                <img src={resolveUrl(thLocationImg.url)} alt="Location" className="w-full h-full object-cover transition-opacity duration-200 group-hover:opacity-0" />
                <button
                  onClick={ev => { ev.stopPropagation(); setThLocationImg(null); }}
                  className="absolute inset-0 z-20 flex items-center justify-center bg-black/90 text-red-500 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto cursor-pointer"
                >
                  <X size={18} strokeWidth={2} />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#D5FF40] transition-colors">
                <MapPin size={18} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <p className="text-[7px] text-center font-black text-[#C0C2B8]/50 uppercase tracking-widest">Stage</p>
        </div>

        {/* Style Ref */}
        <div className="space-y-1">
          <div className="relative group aspect-square bg-[#0C0C0E] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/50 transition-colors flex items-center justify-center">
            <input
              type="file"
              accept="image/*"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) setStyleRefImg({ file: f, url: URL.createObjectURL(f) });
              }}
              className="absolute inset-0 opacity-0 cursor-pointer z-10"
            />
            {styleRefImg ? (
              <>
                <img src={styleRefImg.url} alt="Style Ref" className="w-full h-full object-cover transition-opacity duration-200 group-hover:opacity-0" />
                <button
                  onClick={ev => { ev.stopPropagation(); setStyleRefImg(null); }}
                  className="absolute inset-0 z-20 flex items-center justify-center bg-black/90 text-red-500 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto cursor-pointer"
                >
                  <X size={18} strokeWidth={2} />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-[#C0C2B8]/40 group-hover:text-[#D5FF40] transition-colors">
                <ImageIcon size={18} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <p className="text-[7px] text-center font-black text-[#C0C2B8]/50 uppercase tracking-widest">Style Ref</p>
        </div>
      </div>

      {/* Dedicated AI Spokesperson Prompt Builder */}
      <div className="p-3 rounded-xl bg-[#0C0C0E] border border-white/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-black text-[#D5FF40] uppercase tracking-wider flex items-center gap-1">
            <User size={10} /> AI Character Prompt
          </span>
          <span className="text-[7px] text-[#C0C2B8]/50 font-mono uppercase">Ultra-Realistic</span>
        </div>

        {/* Gender + Age row */}
        <div className="grid grid-cols-2 gap-1.5">
          <div className="flex bg-black/40 p-0.5 rounded-lg border border-white/5">
            {(['female', 'male'] as const).map(g => (
              <button
                key={g}
                type="button"
                onClick={() => setThSpokespersonGender(g)}
                className={`flex-1 py-1 text-[8px] font-extrabold uppercase rounded-md transition-all cursor-pointer ${
                  thSpokespersonGender === g ? 'bg-[#D5FF40] text-black shadow-sm' : 'text-[#C0C2B8]/60 hover:text-white'
                }`}
              >
                {g === 'female' ? 'Female ♀' : 'Male ♂'}
              </button>
            ))}
          </div>
          <select
            value={thSpokespersonAge}
            onChange={e => setThSpokespersonAge(e.target.value as any)}
            className="bg-black/40 border border-white/5 rounded-lg px-2 py-1 text-[8px] font-bold text-white uppercase focus:outline-none cursor-pointer"
          >
            <option value="baby" className="bg-[#0C0C0E]">Baby 👶 (0-3 yrs)</option>
            <option value="child" className="bg-[#0C0C0E]">Child 🧒 (4-12 yrs)</option>
            <option value="teen" className="bg-[#0C0C0E]">Teenager 👧 (13-19 yrs)</option>
            <option value="20-25" className="bg-[#0C0C0E]">Age 20-25 👩</option>
            <option value="25-35" className="bg-[#0C0C0E]">Age 25-35 💼</option>
            <option value="35-45" className="bg-[#0C0C0E]">Age 35-45 👔</option>
            <option value="45-55" className="bg-[#0C0C0E]">Age 45-55 🕶️</option>
            <option value="55-65" className="bg-[#0C0C0E]">Age 55-65 👵</option>
            <option value="elderly" className="bg-[#0C0C0E]">Elderly / Old Woman 👵 (65+)</option>
          </select>
        </div>

        {/* Region / Ethnicity Dropdown */}
        <div className="space-y-1">
          <label className="text-[7.5px] font-bold uppercase tracking-wider text-[#C0C2B8]/60">Region / Ethnicity</label>
          <select
            value={thSpokespersonRegion}
            onChange={e => setThSpokespersonRegion(e.target.value as any)}
            className="w-full bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5 text-[8px] font-bold text-white uppercase focus:outline-none cursor-pointer"
          >
            <option value="south-indian" className="bg-[#0C0C0E]">South Indian 🇮🇳</option>
            <option value="north-indian" className="bg-[#0C0C0E]">North Indian 🇮🇳</option>
            <option value="pan-indian" className="bg-[#0C0C0E]">Pan-Indian 🇮🇳</option>
            <option value="english-british" className="bg-[#0C0C0E]">British / English 🇬🇧</option>
            <option value="american-global" className="bg-[#0C0C0E]">American / Global 🇺🇸</option>
            <option value="french-european" className="bg-[#0C0C0E]">European / French 🇫🇷</option>
            <option value="east-asian" className="bg-[#0C0C0E]">East Asian 🏮</option>
            <option value="middle-eastern" className="bg-[#0C0C0E]">Middle Eastern 🌙</option>
            <option value="latino" className="bg-[#0C0C0E]">Latino / Hispanic 🌎</option>
            <option value="african" className="bg-[#0C0C0E]">African 🌍</option>
          </select>
        </div>

        {/* Format */}
        <div className="space-y-1">
          <label className="text-[7.5px] font-bold uppercase tracking-wider text-[#C0C2B8]/60">Format & Layout</label>
          <div className="grid grid-cols-2 gap-1">
            {[
              { id: 'single', label: 'Portrait (Video)' },
              { id: 'character-sheet', label: 'Character Sheet' },
            ].map(s => (
              <button
                key={s.id}
                type="button"
                onClick={() => setThSpokespersonShotType(s.id as any)}
                className={`py-1 px-2 rounded-lg text-[7.5px] font-bold uppercase tracking-wider border transition-all text-center cursor-pointer ${
                  thSpokespersonShotType === s.id
                    ? 'bg-[#D5FF40]/15 border-[#D5FF40]/40 text-[#D5FF40]'
                    : 'bg-black/40 border-white/5 text-[#C0C2B8]/60 hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Outfit input */}
        <div className="space-y-1">
          <label className="text-[7.5px] font-bold uppercase tracking-wider text-[#C0C2B8]/60">
            Outfit & Wardrobe <span className="text-[#C0C2B8]/30 normal-case">(optional)</span>
          </label>
          <input
            type="text"
            value={thSpokespersonOutfit}
            onChange={e => setThSpokespersonOutfit(e.target.value)}
            placeholder="e.g. saree, blazer, hoodie, kurta…"
            className="w-full bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5 text-[8.5px] text-white placeholder:text-white/20 focus:outline-none focus:border-[#D5FF40]/40 font-sans"
          />
        </div>

        {/* Pose / vibe input */}
        <div className="space-y-1">
          <label className="text-[7.5px] font-bold uppercase tracking-wider text-[#C0C2B8]/60">
            Pose / Expression <span className="text-[#C0C2B8]/30 normal-case">(optional)</span>
          </label>
          <input
            type="text"
            value={thSpokespersonPose}
            onChange={e => setThSpokespersonPose(e.target.value)}
            placeholder="e.g. smiling, hands folded, confident…"
            className="w-full bg-black/40 border border-white/5 rounded-lg px-2.5 py-1.5 text-[8.5px] text-white placeholder:text-white/20 focus:outline-none focus:border-[#D5FF40]/40 font-sans"
          />
        </div>
      </div>
    </div>
  );
}

