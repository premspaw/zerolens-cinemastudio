import React from 'react';
import {
  CameraPlus,
  CheckCircle,
  Trash,
  TShirt,
  UserCircle,
  Broom,
  FolderOpen,
  PawPrint,
  Smiley,
  UserSquare,
  Sparkle,
} from '@phosphor-icons/react';
import { isExternalPromptText } from '../hooks/useAvatarStudioState';
import { cn } from '../../../lib/utils';

function ReferenceSlot({ title, preview, onUpload, onRemove, Icon = CameraPlus }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[11px] font-semibold text-[#C0C2B8]">
        <span className="truncate">{title}</span>
        {preview && <CheckCircle weight="fill" className="size-3.5 text-[#00FF87] shrink-0" />}
      </div>

      {preview ? (
        <div className="relative w-full h-24 rounded-2xl border border-[#D5FF40]/50 bg-[#08090D] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.6)]">
          <img src={preview} alt={title} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${title}`}
            title={`Remove ${title}`}
            className="absolute top-1.5 right-1.5 size-6 rounded-lg bg-black/80 hover:bg-red-600 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Trash weight="bold" className="size-3" />
          </button>
        </div>
      ) : (
        <label className="w-full h-24 rounded-2xl bg-gradient-to-b from-[#1A1E2B] to-[#0F121B] hover:from-[#222738] hover:to-[#131724] border border-white/[0.09] hover:border-[#D5FF40]/55 shadow-[0_4px_0_#06080C,0_10px_20px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.09)] active:translate-y-[1px] active:shadow-[0_2px_0_#06080C] flex flex-col items-center justify-center p-2 cursor-pointer transition-all text-center focus-within:ring-2 focus-within:ring-[#D5FF40]">
          <div className="size-9 rounded-xl bg-gradient-to-b from-[#E5FF73] to-[#BCE826] text-[#0A0B0E] shadow-[0_3px_0_#6E8B10,inset_0_1px_0_rgba(255,255,255,0.6)] flex items-center justify-center mb-1.5">
            <Icon weight="fill" className="size-[18px]" />
          </div>
          <span className="text-[11px] font-bold text-white">Upload</span>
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
  { id: 'animal', label: 'Animal', icon: PawPrint },
  { id: 'custom', label: 'Exact Prompt', icon: Sparkle },
];

const QUICK_IDEAS = {
  human: ['Minimal Techwear', 'Charcoal Suit', 'Leather Jacket', 'Casual Streetwear'],
  animal: ['Golden Retriever', 'Bengal Tiger', 'Cybernetic Wolf', 'Ginger Cat'],
  custom: ['3D Mascot Sheet', 'Anime Character Turnaround', 'Sci-Fi Armor Sheet'],
};

export function CharacterModePanel({
  studio,
  characterSubjectType = 'human',
  setCharacterSubjectType,
  wardrobeNotes,
  setWardrobeNotes,
  exactPromptMode = false,
  setExactPromptMode,
  onPickFromProjectBox,
}) {
  const isAnimal = characterSubjectType === 'animal';
  const isCustom = characterSubjectType === 'custom';
  const autoDetectedExternal = isExternalPromptText(wardrobeNotes);
  const isPurePromptActive = isCustom || exactPromptMode || autoDetectedExternal;
  const quickTags = QUICK_IDEAS[characterSubjectType] || QUICK_IDEAS.human;

  return (
    <div className="space-y-4 font-sans">
      {/* 1. Subject Type */}
      <section className="space-y-1.5">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#08090D] border border-white/[0.07]">
          {SUBJECT_MODES.map((mode) => {
            const Icon = mode.icon;
            const active = characterSubjectType === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setCharacterSubjectType?.(mode.id);
                  if (mode.id === 'custom') setExactPromptMode?.(true);
                  else setExactPromptMode?.(false);
                }}
                className={cn(
                  'py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                  active
                    ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] border border-transparent shadow-[0_2px_0_#6E8B10]'
                    : 'text-[#9CA3AF] hover:text-white border border-transparent'
                )}
              >
                <span className={cn('size-5 rounded-md flex items-center justify-center shrink-0', active ? 'bg-[#0A0B0E]/85 text-[#D5FF40] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]' : 'bg-gradient-to-b from-[#2A3042] to-[#171B28] text-[#D5FF40] shadow-[0_2px_0_#06080C,inset_0_1px_0_rgba(255,255,255,0.12)]')}><Icon weight="fill" className="size-3" /></span>
                <span className="truncate">{mode.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Optional Reference Photos */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white">
            Reference Photos <span className="text-[#7E828E] font-normal">(Optional)</span>
          </span>
          <button
            type="button"
            onClick={() => onPickFromProjectBox?.(!studio.refPreview ? 'front' : !studio.leftProfileRefPreview ? 'side' : 'wardrobe')}
            title="Pick from Project Box"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-b from-[#1C2536] to-[#111724] hover:from-[#232E42] border border-[#D5FF40]/40 shadow-[0_2px_0_#07090E] active:translate-y-[1px] text-[11px] font-bold text-white transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
          >
            <FolderOpen weight="fill" className="size-3.5 text-[#D5FF40]" />
            <span>Project Box</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <ReferenceSlot
            title={isAnimal ? 'Subject' : 'Face'}
            Icon={isAnimal ? PawPrint : Smiley}
            preview={studio.refPreview}
            onUpload={(file) => studio.uploadRef(file, 'character')}
            onRemove={() => studio.uploadRef(null, 'character')}
          />
          <ReferenceSlot
            title="Side"
            Icon={UserSquare}
            preview={studio.leftProfileRefPreview}
            onUpload={(file) => studio.uploadRef(file, 'left_profile')}
            onRemove={() => studio.uploadRef(null, 'left_profile')}
          />
          <ReferenceSlot
            title={isAnimal || isCustom ? 'Style' : 'Outfit'}
            preview={studio.wardrobeRefPreview}
            onUpload={(file) => studio.uploadRef(file, 'wardrobe')}
            onRemove={() => studio.uploadRef(null, 'wardrobe')}
            Icon={TShirt}
          />
        </div>
      </section>

      {/* 3. Prompt */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="char-wardrobe-notes" className="text-xs font-bold text-white">
            {isCustom ? 'Exact Prompt' : 'Character Prompt'}
          </label>

          <div className="flex items-center gap-2">
            {wardrobeNotes.trim() && isPurePromptActive && (
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30">
                Direct Prompt Only
              </span>
            )}
            {wardrobeNotes && (
              <button
                type="button"
                onClick={() => setWardrobeNotes('')}
                className="text-xs text-[#9CA3AF] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Broom weight="bold" className="size-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        <textarea
          id="char-wardrobe-notes"
          value={wardrobeNotes}
          onChange={(e) => setWardrobeNotes(e.target.value)}
          placeholder={
            isAnimal
              ? 'Describe the animal or paste an external prompt'
              : isCustom
              ? 'Paste any external prompt. Only your prompt will be sent.'
              : 'Describe character appearance and clothing, or paste a full prompt'
          }
          rows={6}
          className="w-full min-h-[156px] bg-[#08090D] border border-white/[0.09] rounded-xl p-3 text-xs sm:text-[13px] text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] transition-colors resize-y leading-relaxed text-pretty"
        />

        {!isPurePromptActive && (
          <div className="flex flex-wrap gap-1.5">
            {quickTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  setWardrobeNotes((prev) => (prev ? `${prev.trim()}, ${tag}` : tag))
                }
                className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#141720] hover:bg-[#1C202D] text-[#C0C2B8] hover:text-[#D5FF40] border border-white/[0.07] transition-colors cursor-pointer"
              >
                + {tag}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
