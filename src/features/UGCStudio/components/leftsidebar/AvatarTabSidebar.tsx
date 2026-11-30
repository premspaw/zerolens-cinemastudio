import React from 'react';
import { X, User, ArrowRight } from 'lucide-react';
import { useUGC } from '../../context/UGCContext';
import { resolveUrl } from '../../../../config/apiConfig';
import {
  Ugc3DPersonIcon,
  Ugc3DProductIcon,
  Ugc3DStageIcon,
  Ugc3DRefsStackIcon,
} from '../UGC3DIcons';

export function AvatarTabSidebar() {
  const {
    getImageCost,
    thProductImg,
    setThProductImg,
    thLocationImg,
    setThLocationImg,
    styleRefImg,
    setStyleRefImg,
    thGeneratedImg,
    setCharacterImg,
    setActiveTab,
    fetchImageAsBlob,
    showToast,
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

  const handleUseAvatarInUgc = async () => {
    if (!thGeneratedImg) return;
    try {
      const blob = await fetchImageAsBlob(thGeneratedImg);
      const file = new File([blob], `custom-avatar-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' });
      setCharacterImg({ url: thGeneratedImg, file });
      setActiveTab('ugc');
      showToast?.('Custom avatar set as Person in UGC Studio', 'success');
    } catch {
      setCharacterImg({ url: thGeneratedImg, file: new File([], 'custom-avatar.jpg', { type: 'image/jpeg' }) });
      setActiveTab('ugc');
      showToast?.('Custom avatar set as Person in UGC Studio', 'success');
    }
  };

  return (
    <div className="space-y-3 font-sans">
      <section className="rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#151822]/95 to-[#0B0D14]/95 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_28px_rgba(0,0,0,0.4)] space-y-2.5">
        <div className="flex items-center justify-between w-full">
          <h2 className="text-xs font-semibold tracking-tight text-white flex items-center gap-2">
            <Ugc3DPersonIcon className="size-6" />
            <span>AI Creator Studio</span>
          </h2>
          <span className="text-[10px] font-semibold tabular-nums text-[#D5FF40] bg-[#D5FF40]/10 px-2 py-0.5 rounded-lg border border-[#D5FF40]/25 font-mono">
            {getImageCost()}⚡
          </span>
        </div>

        {/* 3 Reference slots: Product / Stage / Style Ref */}
        <div className="grid grid-cols-3 gap-2">
          {/* Product */}
          <div className="space-y-1.5">
            <div className="relative group h-20 sm:h-auto sm:aspect-square bg-gradient-to-b from-[#131722] to-[#080A10] border border-white/[0.09] rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/45 transition-all flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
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
                  <img src={resolveUrl(thProductImg.url)} alt="Product" className="w-full h-full object-contain p-1" />
                  <button
                    type="button"
                    onClick={ev => { ev.stopPropagation(); ev.preventDefault(); setThProductImg(null); }}
                    aria-label="Remove product image"
                    className="absolute top-1 right-1 z-20 size-5 rounded-full bg-black/80 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                </>
              ) : (
                <Ugc3DProductIcon className="size-9 group-hover:scale-105" />
              )}
            </div>
            <p className="text-[10.5px] text-center font-medium text-neutral-300">Product</p>
          </div>

          {/* Location / Stage */}
          <div className="space-y-1.5">
            <div className="relative group h-20 sm:h-auto sm:aspect-square bg-gradient-to-b from-[#131722] to-[#080A10] border border-white/[0.09] rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/45 transition-all flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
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
                  <img src={resolveUrl(thLocationImg.url)} alt="Stage" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={ev => { ev.stopPropagation(); ev.preventDefault(); setThLocationImg(null); }}
                    aria-label="Remove stage image"
                    className="absolute top-1 right-1 z-20 size-5 rounded-full bg-black/80 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                </>
              ) : (
                <Ugc3DStageIcon className="size-9 group-hover:scale-105" />
              )}
            </div>
            <p className="text-[10.5px] text-center font-medium text-neutral-300">Stage</p>
          </div>

          {/* Style Ref */}
          <div className="space-y-1.5">
            <div className="relative group h-20 sm:h-auto sm:aspect-square bg-gradient-to-b from-[#131722] to-[#080A10] border border-white/[0.09] rounded-xl overflow-hidden cursor-pointer hover:border-[#D5FF40]/45 transition-all flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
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
                  <img src={styleRefImg.url} alt="Style Ref" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={ev => { ev.stopPropagation(); ev.preventDefault(); setStyleRefImg(null); }}
                    aria-label="Remove style reference image"
                    className="absolute top-1 right-1 z-20 size-5 rounded-full bg-black/80 text-neutral-200 hover:text-white hover:bg-red-500 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                </>
              ) : (
                <Ugc3DRefsStackIcon className="size-9 group-hover:scale-105" />
              )}
            </div>
            <p className="text-[10.5px] text-center font-medium text-neutral-300">Style</p>
          </div>
        </div>
      </section>

      {/* Dedicated AI Spokesperson Prompt Builder */}
      <div className="p-3 rounded-2xl bg-gradient-to-b from-[#151822]/90 to-[#0B0D14]/90 border border-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#c8f135] flex items-center gap-1.5">
            <User className="size-3.5" /> AI Character Prompt
          </span>
          <span className="text-[10px] text-neutral-400 font-medium">Photoreal</span>
        </div>

        {/* Gender + Age row */}
        <div className="grid grid-cols-2 gap-1.5">
          <div className="flex bg-neutral-950 p-0.5 rounded-lg border border-white/[0.07]">
            {(['female', 'male'] as const).map(g => (
              <button
                key={g}
                type="button"
                onClick={() => setThSpokespersonGender(g)}
                className={`flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer capitalize ${
                  thSpokespersonGender === g ? 'bg-white text-neutral-950 font-semibold' : 'text-neutral-400 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
          <select
            value={thSpokespersonAge}
            onChange={e => setThSpokespersonAge(e.target.value as any)}
            aria-label="Creator Age"
            className="bg-neutral-950 border border-white/[0.08] rounded-lg px-2 py-1.5 text-[11px] font-medium text-neutral-200 focus:outline-none cursor-pointer"
          >
            <option value="baby" className="bg-neutral-950">Baby (0-3 yrs)</option>
            <option value="child" className="bg-neutral-950">Child (4-12 yrs)</option>
            <option value="teen" className="bg-neutral-950">Teenager (13-19 yrs)</option>
            <option value="20-25" className="bg-neutral-950">Age 20-25</option>
            <option value="25-35" className="bg-neutral-950">Age 25-35</option>
            <option value="35-45" className="bg-neutral-950">Age 35-45</option>
            <option value="45-55" className="bg-neutral-950">Age 45-55</option>
            <option value="55-65" className="bg-neutral-950">Age 55-65</option>
            <option value="elderly" className="bg-neutral-950">Elderly (65+)</option>
          </select>
        </div>

        {/* Region / Ethnicity Dropdown */}
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-neutral-400">Region / Ethnicity</label>
          <select
            value={thSpokespersonRegion}
            onChange={e => setThSpokespersonRegion(e.target.value as any)}
            className="w-full bg-neutral-950 border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-neutral-200 focus:outline-none cursor-pointer"
          >
            <option value="south-indian" className="bg-neutral-950">South Indian</option>
            <option value="north-indian" className="bg-neutral-950">North Indian</option>
            <option value="pan-indian" className="bg-neutral-950">Pan-Indian</option>
            <option value="english-british" className="bg-neutral-950">British / English</option>
            <option value="american-global" className="bg-neutral-950">American / Global</option>
            <option value="french-european" className="bg-neutral-950">European / French</option>
            <option value="east-asian" className="bg-neutral-950">East Asian</option>
            <option value="middle-eastern" className="bg-neutral-950">Middle Eastern</option>
            <option value="latino" className="bg-neutral-950">Latino / Hispanic</option>
            <option value="african" className="bg-neutral-950">African</option>
          </select>
        </div>

        {/* Format */}
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-neutral-400">Format &amp; Layout</label>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'single', label: 'Portrait (Video)' },
              { id: 'character-sheet', label: 'Character Sheet' },
            ].map(s => (
              <button
                key={s.id}
                type="button"
                onClick={() => setThSpokespersonShotType(s.id as any)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border transition-colors text-center cursor-pointer ${
                  thSpokespersonShotType === s.id
                    ? 'bg-[#c8f135]/15 border-[#c8f135]/40 text-[#c8f135]'
                    : 'bg-neutral-950 border-white/[0.07] text-neutral-400 hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Outfit input */}
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-neutral-400">
            Outfit &amp; Wardrobe <span className="text-neutral-500">(optional)</span>
          </label>
          <input
            type="text"
            value={thSpokespersonOutfit}
            onChange={e => setThSpokespersonOutfit(e.target.value)}
            placeholder="e.g. saree, blazer, hoodie, kurta"
            className="w-full bg-neutral-950 border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-600 focus:outline-none focus:border-[#c8f135]/40"
          />
        </div>

        {/* Pose / vibe input */}
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-neutral-400">
            Pose / Expression <span className="text-neutral-500">(optional)</span>
          </label>
          <input
            type="text"
            value={thSpokespersonPose}
            onChange={e => setThSpokespersonPose(e.target.value)}
            placeholder="e.g. smiling, studio lighting, confident"
            className="w-full bg-neutral-950 border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-600 focus:outline-none focus:border-[#c8f135]/40"
          />
        </div>
      </div>

      {thGeneratedImg && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#D5FF40]/30 bg-[#D5FF40]/[0.06] p-2">
          <img
            src={resolveUrl(thGeneratedImg)}
            alt="Generated Custom Avatar"
            className="size-11 rounded-xl object-cover border border-white/15 shrink-0"
          />
          <button
            type="button"
            onClick={() => void handleUseAvatarInUgc()}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#D5FF40] hover:bg-[#e5ff78] text-[#08090C] text-xs font-bold transition-colors cursor-pointer"
          >
            <span>Use as UGC Person</span>
            <ArrowRight className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

