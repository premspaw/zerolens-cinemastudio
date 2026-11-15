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
  Sparkle,
} from '@phosphor-icons/react';

function ReferenceCard({ title, subtitle, preview, onUpload, onRemove, isOutfit = false }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs font-medium text-[#C0C2B8]">
        <span>{title}</span>
        {preview && <CheckCircle weight="fill" className="size-3.5 text-[#D5FF40]" />}
      </div>

      {preview ? (
        <div className="relative w-full h-28 rounded-2xl border border-[#D5FF40]/70 bg-[#0A0B0E] overflow-hidden">
          <img src={preview} alt={title} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${title}`}
            title={`Remove ${title}`}
            className="absolute top-1.5 right-1.5 size-7 rounded-lg bg-black/80 hover:bg-red-600 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Trash weight="bold" className="size-3.5" />
          </button>
        </div>
      ) : (
        <label className="w-full h-28 border border-dashed border-[#2E3446] hover:border-[#D5FF40]/60 bg-[#12141C] hover:bg-[#181C26] rounded-2xl flex flex-col items-center justify-center p-2 cursor-pointer transition-colors text-center group">
          <div className="size-8 rounded-xl bg-[#D5FF40]/10 text-[#D5FF40] flex items-center justify-center mb-1.5">
            {isOutfit ? (
              <TShirt weight="duotone" className="size-4" />
            ) : (
              <CameraPlus weight="duotone" className="size-4" />
            )}
          </div>
          <span className="text-xs font-semibold text-white">{title}</span>
          <span className="text-[11px] text-[#9CA3AF] mt-0.5">{subtitle}</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUpload(file);
            }}
          />
        </label>
      )}
    </div>
  );
}

export function CharacterModePanel({
  studio,
  characterName,
  setCharacterName,
  characterAge,
  setCharacterAge,
  characterHeight,
  setCharacterHeight,
  wardrobeNotes,
  setWardrobeNotes,
}) {
  return (
    <div className="space-y-5 font-sans">
      {/* 1. Reference Photos */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">Reference Photos</span>
          <span className="text-[11px] text-[#9CA3AF]">Front, side, and outfit</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <ReferenceCard
            title="Front"
            subtitle="Face close-up"
            preview={studio.refPreview}
            onUpload={(file) => studio.uploadRef(file, 'character')}
            onRemove={() => studio.uploadRef(null, 'character')}
          />
          <ReferenceCard
            title="Side"
            subtitle="90 deg angle"
            preview={studio.leftProfileRefPreview}
            onUpload={(file) => studio.uploadRef(file, 'left_profile')}
            onRemove={() => studio.uploadRef(null, 'left_profile')}
          />
          <div className="col-span-2 sm:col-span-1">
            <ReferenceCard
              title="Outfit"
              subtitle="Optional"
              preview={studio.wardrobeRefPreview}
              onUpload={(file) => studio.uploadRef(file, 'wardrobe')}
              onRemove={() => studio.uploadRef(null, 'wardrobe')}
              isOutfit
            />
          </div>
        </div>
      </div>

      {/* 2. Character Details */}
      <div className="space-y-2.5">
        <span className="block text-xs font-semibold text-white">Character Details</span>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="space-y-1">
            <label
              htmlFor="char-name-input"
              className="text-xs text-[#9CA3AF] flex items-center gap-1"
            >
              <UserCircle weight="duotone" className="size-3.5 text-[#D5FF40]" />
              Name
            </label>
            <input
              id="char-name-input"
              type="text"
              value={characterName}
              onChange={(e) => setCharacterName(e.target.value)}
              placeholder="Rohan Mehra"
              className="w-full bg-[#12141C] border border-[#242836] rounded-xl px-3 py-2 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#D5FF40] transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="char-age-input"
              className="text-xs text-[#9CA3AF] flex items-center gap-1"
            >
              <CalendarBlank weight="duotone" className="size-3.5 text-[#D5FF40]" />
              Age
            </label>
            <input
              id="char-age-input"
              type="text"
              value={characterAge}
              onChange={(e) => setCharacterAge(e.target.value)}
              placeholder="26"
              className="w-full bg-[#12141C] border border-[#242836] rounded-xl px-3 py-2 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#D5FF40] transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="char-height-input"
              className="text-xs text-[#9CA3AF] flex items-center gap-1"
            >
              <Ruler weight="duotone" className="size-3.5 text-[#D5FF40]" />
              Height
            </label>
            <input
              id="char-height-input"
              type="text"
              value={characterHeight}
              onChange={(e) => setCharacterHeight(e.target.value)}
              placeholder="175 cm"
              className="w-full bg-[#12141C] border border-[#242836] rounded-xl px-3 py-2 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#D5FF40] transition-colors"
            />
          </div>
        </div>
      </div>

      {/* 3. Wardrobe & Style */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="char-wardrobe-notes" className="text-xs font-semibold text-white">
            Wardrobe & Style
          </label>
          <button
            type="button"
            onClick={() => setWardrobeNotes('')}
            className="text-xs text-[#9CA3AF] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Broom weight="bold" className="size-3.5" />
            Clear
          </button>
        </div>

        <textarea
          id="char-wardrobe-notes"
          value={wardrobeNotes}
          onChange={(e) => setWardrobeNotes(e.target.value)}
          placeholder="Describe clothing, hairstyle, shoes, or accessories"
          rows={3}
          className="w-full bg-[#12141C] border border-[#242836] rounded-xl p-3 text-xs text-white placeholder:text-[#6B7280] focus:outline-none focus:border-[#D5FF40] transition-colors resize-none leading-relaxed"
        />

        <div className="flex flex-wrap gap-1.5">
          {[
            'White Tank Top',
            'Burgundy Dress',
            'Plaid Flannel',
            'Wide Black Trousers',
            'Sneakers',
          ].map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setWardrobeNotes((prev) => (prev ? `${prev.trim()}, ${tag}` : tag));
              }}
              className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#181C26] hover:bg-[#D5FF40]/15 hover:text-[#D5FF40] text-[#C0C2B8] border border-[#242836] hover:border-[#D5FF40]/40 transition-colors cursor-pointer"
            >
              + {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Turnaround Info */}
      <div className="p-3 rounded-2xl border border-[#242836] bg-[#12141C] flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Sparkle weight="fill" className="size-4 text-[#D5FF40] shrink-0" />
          <span className="text-white font-medium">Turnaround Sheet</span>
        </div>
        <span className="text-[#9CA3AF]">Close-up, Front, Back</span>
      </div>
    </div>
  );
}
