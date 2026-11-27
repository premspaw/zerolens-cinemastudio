import React from 'react';
import {
  CameraPlus,
  CheckCircle,
  Trash,
  TShirt,
  UserCircle,
  CalendarBlank,
  Ruler,
  Broom,
  FolderOpen,
  Cube,
  PawPrint,
  Sparkle,
} from '@phosphor-icons/react';

function ReferencePedestalCard({
  title,
  subtitle,
  preview,
  onUpload,
  onRemove,
  onPickFromBox,
  isOutfit = false,
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs font-semibold text-[#C0C2B8]">
        <span className="truncate">{title}</span>
        {preview ? (
          <CheckCircle weight="fill" className="size-3.5 text-[#00FF87] shrink-0" />
        ) : (
          <button
            type="button"
            onClick={onPickFromBox}
            title={`Pick ${title} from Project Box`}
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#D5FF40]/90 hover:text-[#D5FF40] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D5FF40] rounded shrink-0"
          >
            <FolderOpen weight="bold" className="size-3" />
            <span>Box</span>
          </button>
        )}
      </div>

      {preview ? (
        <div className="relative w-full h-24 rounded-2xl border border-[#D5FF40]/60 bg-[#07090D] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.18)] group">
          <img src={preview} alt={title} className="w-full h-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
          <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
            <button
              type="button"
              onClick={onPickFromBox}
              aria-label={`Replace ${title} from Project Box`}
              title="Replace from Project Box"
              className="size-6 rounded-lg bg-black/80 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <FolderOpen weight="bold" className="size-3" />
            </button>
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${title}`}
              title={`Remove ${title}`}
              className="size-6 rounded-lg bg-black/80 hover:bg-red-600 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash weight="bold" className="size-3" />
            </button>
          </div>
        </div>
      ) : (
        <label className="relative w-full h-24 rounded-2xl bg-gradient-to-b from-[#171B26] to-[#0E1119] hover:from-[#1D2230] hover:to-[#121621] border border-white/[0.09] hover:border-[#D5FF40]/55 shadow-[0_4px_0_#06080C,0_10px_22px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] active:translate-y-[1px] active:shadow-[0_2px_0_#06080C] flex flex-col items-center justify-center p-2 cursor-pointer transition-all text-center group">
          <div className="size-8 rounded-xl bg-[#090B10] border border-[#D5FF40]/30 shadow-[inset_0_2px_4px_rgba(0,0,0,0.8),0_2px_8px_rgba(213,255,64,0.12)] text-[#D5FF40] flex items-center justify-center mb-1 group-hover:scale-105 transition-transform">
            {isOutfit ? (
              <TShirt weight="duotone" className="size-4" />
            ) : (
              <CameraPlus weight="duotone" className="size-4" />
            )}
          </div>
          <span className="text-[11px] font-bold text-white leading-tight">{title}</span>
          <span className="text-[10px] text-[#8E95A8] mt-0.5 leading-tight">{subtitle}</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUpload(file);
              e.target.value = '';
            }}
          />
        </label>
      )}
    </div>
  );
}

const SUBJECT_MODES = [
  { id: 'human', label: 'Person', icon: UserCircle },
  { id: 'animal', label: 'Animal / Creature', icon: PawPrint },
  { id: 'custom', label: 'Custom Prompt', icon: Sparkle },
];

const QUICK_TAGS_BY_MODE = {
  human: [
    'Minimal Techwear',
    'Tailored Charcoal Suit',
    'Leather Bomber',
    'Wide Pleated Trousers',
    'Clean Sneakers',
  ],
  animal: [
    'Golden Retriever Puppy',
    'Majestic Bengal Tiger',
    'Cybernetic Wolf',
    'Baby Dragon with Iridescent Scales',
    'Fluffy Ginger Cat',
  ],
  custom: [
    '3-Panel Pixar Mascot Turnaround',
    'Anime Mecha Pilot Character Sheet',
    'Stylized Claymation Toy Sheet',
    'Sci-Fi Alien Explorer Sheet',
    'Fantasy Armored Knight Turnaround',
  ],
};

export function CharacterModePanel({
  studio,
  characterSubjectType = 'human',
  setCharacterSubjectType,
  characterName,
  setCharacterName,
  characterAge,
  setCharacterAge,
  characterHeight,
  setCharacterHeight,
  wardrobeNotes,
  setWardrobeNotes,
  onPickFromProjectBox,
}) {
  const isAnimal = characterSubjectType === 'animal';
  const isCustom = characterSubjectType === 'custom';
  const quickTags = QUICK_TAGS_BY_MODE[characterSubjectType] || QUICK_TAGS_BY_MODE.human;

  return (
    <div className="space-y-4 font-sans">
      {/* Subject Mode Switcher: Person | Animal / Creature | Custom Prompt */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white">Sheet Type</span>
          <span className="text-[10.5px] text-[#8E95A8]">Prompt-only or with reference</span>
        </div>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#07090D] border border-white/[0.08] shadow-[inset_0_2px_5px_rgba(0,0,0,0.8)]">
          {SUBJECT_MODES.map((mode) => {
            const Icon = mode.icon;
            const active = characterSubjectType === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setCharacterSubjectType?.(mode.id)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer truncate ${
                  active
                    ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] shadow-[0_2px_0_#6E8B10]'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <Icon weight={active ? 'fill' : 'duotone'} className="size-3.5 shrink-0" />
                <span className="truncate">{mode.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 1. Optional Reference Photos */}
      <section className="space-y-2 pt-1 border-t border-white/[0.06]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white">
            Reference Images <span className="text-[#8E95A8] font-normal">(Optional)</span>
          </span>
          <span className="text-[10.5px] text-[#8E95A8]">Upload or generate from prompt</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <ReferencePedestalCard
            title={isAnimal ? 'Subject' : 'Front'}
            subtitle="Optional Ref"
            preview={studio.refPreview}
            onUpload={(file) => studio.uploadRef(file, 'character')}
            onRemove={() => studio.uploadRef(null, 'character')}
            onPickFromBox={() => onPickFromProjectBox?.('front')}
          />
          <ReferencePedestalCard
            title="Side"
            subtitle="Optional"
            preview={studio.leftProfileRefPreview}
            onUpload={(file) => studio.uploadRef(file, 'left_profile')}
            onRemove={() => studio.uploadRef(null, 'left_profile')}
            onPickFromBox={() => onPickFromProjectBox?.('side')}
          />
          <ReferencePedestalCard
            title={isAnimal || isCustom ? 'Style / Gear' : 'Outfit'}
            subtitle="Optional"
            preview={studio.wardrobeRefPreview}
            onUpload={(file) => studio.uploadRef(file, 'wardrobe')}
            onRemove={() => studio.uploadRef(null, 'wardrobe')}
            onPickFromBox={() => onPickFromProjectBox?.('wardrobe')}
            isOutfit
          />
        </div>
      </section>

      {/* 2. Single-Row Optional Identity Specs */}
      <section className="space-y-1.5 pt-1 border-t border-white/[0.06]">
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1 min-w-0">
            <label
              htmlFor="char-name-input"
              className="text-[11px] font-medium text-[#9CA3AF] flex items-center gap-1 truncate"
            >
              <UserCircle weight="duotone" className="size-3.5 text-[#D5FF40] shrink-0" />
              <span className="truncate">Name</span>
            </label>
            <input
              id="char-name-input"
              type="text"
              value={characterName}
              onChange={(e) => setCharacterName(e.target.value)}
              placeholder={isAnimal ? 'Rex / Fenrir' : isCustom ? 'Optional' : 'Lead Character'}
              className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-2.5 py-2 text-xs text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors"
            />
          </div>

          <div className="space-y-1 min-w-0">
            <label
              htmlFor="char-age-input"
              className="text-[11px] font-medium text-[#9CA3AF] flex items-center gap-1 truncate"
            >
              <CalendarBlank weight="duotone" className="size-3.5 text-[#D5FF40] shrink-0" />
              <span className="truncate">{isAnimal ? 'Species' : isCustom ? 'Style' : 'Age'}</span>
            </label>
            <input
              id="char-age-input"
              type="text"
              value={characterAge}
              onChange={(e) => setCharacterAge(e.target.value)}
              placeholder={isAnimal ? 'Wolf / Cat' : isCustom ? '3D / Anime' : '26'}
              className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-2.5 py-2 text-xs text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors"
            />
          </div>

          <div className="space-y-1 min-w-0">
            <label
              htmlFor="char-height-input"
              className="text-[11px] font-medium text-[#9CA3AF] flex items-center gap-1 truncate"
            >
              <Ruler weight="duotone" className="size-3.5 text-[#D5FF40] shrink-0" />
              <span className="truncate">{isAnimal || isCustom ? 'Scale' : 'Height'}</span>
            </label>
            <input
              id="char-height-input"
              type="text"
              value={characterHeight}
              onChange={(e) => setCharacterHeight(e.target.value)}
              placeholder={isAnimal ? 'Medium' : isCustom ? '16:9 Sheet' : '175 cm'}
              className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-2.5 py-2 text-xs text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors"
            />
          </div>
        </div>
      </section>

      {/* 3. Expanded Character / Creature / External Prompt Box */}
      <section className="space-y-2 pt-1 border-t border-white/[0.06]">
        <div className="flex items-center justify-between">
          <label htmlFor="char-wardrobe-notes" className="text-xs font-bold text-white flex items-center gap-1.5">
            <Sparkle weight="duotone" className="size-3.5 text-[#D5FF40]" />
            <span>
              {isAnimal
                ? 'Animal / Creature Prompt'
                : isCustom
                ? 'Custom / External Character Sheet Prompt'
                : 'Character & Wardrobe Prompt'}
            </span>
          </label>
          {wardrobeNotes && (
            <button
              type="button"
              onClick={() => setWardrobeNotes('')}
              className="text-xs text-[#8E95A8] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Broom weight="bold" className="size-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <textarea
          id="char-wardrobe-notes"
          value={wardrobeNotes}
          onChange={(e) => setWardrobeNotes(e.target.value)}
          placeholder={
            isAnimal
              ? 'Describe the animal or creature (fur/scales, markings, eyes, collar/armor) or paste any prompt from ChatGPT, Gemini, or Claude...'
              : isCustom
              ? 'Paste your full prompt from ChatGPT, Gemini, or Claude — or describe any out-of-the-box character, mascot, robot, or creature sheet...'
              : 'Describe character appearance, clothing, silhouette & accessories — or paste a full character sheet prompt from ChatGPT, Gemini, or Claude...'
          }
          rows={6}
          className="w-full min-h-[148px] sm:min-h-[160px] bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] rounded-xl p-3 text-xs sm:text-[13px] text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors resize-y leading-relaxed text-pretty"
        />

        <div className="flex flex-wrap gap-1.5">
          {quickTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() =>
                setWardrobeNotes((prev) => (prev ? `${prev.trim()}, ${tag}` : tag))
              }
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-gradient-to-b from-[#1A1E2B] to-[#12151F] hover:from-[#23293A] hover:to-[#171B28] text-[#C0C2B8] hover:text-[#D5FF40] border border-white/[0.08] hover:border-[#D5FF40]/40 shadow-[0_2px_0_#06080C] active:translate-y-[1px] transition-all cursor-pointer"
            >
              + {tag}
            </button>
          ))}
        </div>
      </section>

      {/* 3-Panel Turnaround Rig Output Summary */}
      <div className="p-2.5 rounded-2xl bg-gradient-to-b from-[#151924] to-[#0E1119] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_4px_12px_rgba(0,0,0,0.35)] flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Cube weight="duotone" className="size-4 text-[#D5FF40] shrink-0" />
          <span className="text-white font-semibold">
            {isCustom ? 'Custom Sheet Output' : '3-Panel Turnaround Sheet'}
          </span>
        </div>
        <span className="text-[11px] font-medium text-[#8E95A8]">
          {isCustom ? '16:9 · 2K Ready' : 'Close-Up · Front · Back'}
        </span>
      </div>
    </div>
  );
}
