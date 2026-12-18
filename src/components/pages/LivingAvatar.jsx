import React, { useState, useEffect } from 'react';
import CoinIcon from '../common/CoinIcon';
import { AnimatePresence, motion } from 'framer-motion';
import {
  UserFocus,
  PawPrint,
  CameraPlus,
  TShirt,
  Trash,
  FolderOpen,
  Sparkle,
  SpinnerGap,
  ClockCounterClockwise,
  Lightning,
  CaretDown,
  Check,
  Shuffle,
  Broom,
  SlidersHorizontal,
  MonitorPlay,
  ArrowClockwise,
} from '@phosphor-icons/react';
import {
  Maximize2,
  FolderPlus,
  CheckCircle2,
  Loader2,
  Download,
  X,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import AvatarGallery from '../avatar/AvatarGallery';
import { resolveUrl } from '../../config/apiConfig';
import { cn } from '../../lib/utils';
import {
  useAiInfluencerState,
  HUMAN_TIERS,
  ANIMAL_TIERS,
  ANIMAL_BODY_COLOR_PRESETS,
  INDIAN_ELEMENT_GROUPS,
  INDIAN_QUICK_PRESETS,
} from '../livingAvatar/hooks/useAiInfluencerState';

export default function LivingAvatar() {
  const s = useAiInfluencerState();
  const [mobilePane, setMobilePane] = useState('controls');
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (s.generating || s.generatedImage) {
      setMobilePane('preview');
    }
  }, [s.generating, s.generatedImage]);

  const handleMouseMove = (e) => {
    if (!s.generatedImage) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -8;
    setTilt({ x, y });
  };

  return (
    <div className="flex flex-col h-full bg-[#080A0F] text-white overflow-hidden font-sans">
      {/* Mobile Pane Switcher (< lg) */}
      <div className="lg:hidden px-3 py-2 border-b border-white/[0.08] bg-[#0B0D14] shrink-0">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#07090D] border border-white/[0.08] shadow-[inset_0_2px_5px_rgba(0,0,0,0.8)]">
          <button
            type="button"
            onClick={() => setMobilePane('controls')}
            className={cn(
              'py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
              mobilePane === 'controls'
                ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] shadow-[0_2px_0_#769412]'
                : 'text-[#9CA3AF] hover:text-white'
            )}
          >
            <SlidersHorizontal weight="bold" className="size-4" />
            <span>Configure</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={cn(
              'py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
              mobilePane === 'preview'
                ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] shadow-[0_2px_0_#769412]'
                : 'text-[#9CA3AF] hover:text-white'
            )}
          >
            <MonitorPlay weight="bold" className="size-4" />
            <span>Sheet Preview</span>
          </button>
        </div>
      </div>

      {/* Main Split Layout: Full-height Left Side Panel + Right Preview Stage */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* LEFT PANEL: Full-height 3D AI Influencer Controls */}
        <aside
          className={cn(
            mobilePane === 'controls' ? 'flex' : 'hidden',
            'lg:flex w-full lg:w-[440px] border-r border-white/[0.08] bg-gradient-to-b from-[#10131D] to-[#0A0C12] shadow-[12px_0_36px_rgba(0,0,0,0.45)] flex-col flex-1 lg:flex-none min-h-0 shrink-0 z-10'
          )}
        >
          {/* Side Panel Top Header: Human / Animal Mode + Tier Selector */}
          <div className="shrink-0 px-4 py-3 border-b border-white/[0.08] bg-gradient-to-b from-[#131722]/95 to-[#0B0D13]/95 space-y-2.5">
            {/* Human vs Animal Segmented 3D Toggle */}
            <div
              role="tablist"
              aria-label="AI Influencer Character Mode"
              className="flex w-full items-center gap-1 p-1 rounded-2xl bg-[#07090D] border border-white/[0.07] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={s.isHuman}
                onClick={() => {
                  if (!s.isHuman) s.setTier('normal');
                }}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer',
                  s.isHuman
                    ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] border-t border-white/60 shadow-[0_3px_0_#769412]'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.05]'
                )}
              >
                <UserFocus weight={s.isHuman ? 'fill' : 'duotone'} className="size-4" />
                <span>Human</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!s.isHuman}
                onClick={() => {
                  if (s.isHuman) s.setTier('cats');
                }}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer',
                  !s.isHuman
                    ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] border-t border-white/60 shadow-[0_3px_0_#769412]'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.05]'
                )}
              >
                <PawPrint weight={!s.isHuman ? 'fill' : 'duotone'} className="size-4" />
                <span>Animal</span>
              </button>
            </div>

            {/* Tier Pills */}
            <div className="flex flex-wrap gap-1.5">
              {(s.isHuman ? HUMAN_TIERS : ANIMAL_TIERS).map((t) => {
                const active = s.tier === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => s.setTier(t.id)}
                    className={cn(
                      'flex-1 min-w-[78px] px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border',
                      active
                        ? 'bg-[#D5FF40]/15 border-[#D5FF40]/60 text-[#D5FF40] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                        : 'bg-[#0C0F16] border-white/[0.08] text-[#9CA3AF] hover:text-white hover:border-white/20'
                    )}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Configuration Form */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
            {/* 1. Identity Photo + Up to 3 Item References */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Identity & Item References</span>
                <span className="text-[11px] text-[#8E95A8]">Optional · 1 face + 3 items</span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {/* Identity Photo Slot */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#C0C2B8]">
                    <span>Identity</span>
                    <button
                      type="button"
                      onClick={() => s.handlePickFromProjectBox('identity')}
                      className="text-[#D5FF40] hover:underline cursor-pointer"
                      title="Pick Identity Photo from Project Box"
                    >
                      Box
                    </button>
                  </div>
                  {s.identityImage ? (
                    <div className="relative h-20 rounded-xl border border-[#D5FF40]/65 bg-[#07090D] overflow-hidden">
                      <img src={s.identityImage} alt="Identity" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => s.setIdentityImage('')}
                        aria-label="Remove identity photo"
                        className="absolute top-1 right-1 size-6 rounded-md bg-black/80 hover:bg-red-600 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Trash weight="bold" className="size-3" />
                      </button>
                    </div>
                  ) : (
                    <label className="h-20 rounded-xl bg-gradient-to-b from-[#171B26] to-[#0E1119] hover:border-[#D5FF40]/55 border border-white/[0.09] shadow-[0_3px_0_#06080C] flex flex-col items-center justify-center p-1 cursor-pointer transition-all text-center">
                      <CameraPlus weight="duotone" className="size-4 text-[#D5FF40] mb-1" />
                      <span className="text-[10px] font-bold text-white leading-tight">Photo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void s.handleIdentityUpload(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>

                {/* 3 Item / Clothing Reference Slots */}
                {[0, 1, 2].map((idx) => {
                  const preview = s.itemImages[idx];
                  return (
                    <div key={idx} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#8E95A8]">
                        <span>Item {idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => s.handlePickFromProjectBox(idx)}
                          className="text-[#D5FF40]/90 hover:text-[#D5FF40] cursor-pointer"
                          title={`Pick Item ${idx + 1} from Project Box`}
                        >
                          Box
                        </button>
                      </div>
                      {preview ? (
                        <div className="relative h-20 rounded-xl border border-[#D5FF40]/55 bg-[#07090D] overflow-hidden">
                          <img src={preview} alt={`Item ${idx + 1}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => void s.handleItemUpload(idx, null)}
                            aria-label={`Remove item ${idx + 1}`}
                            className="absolute top-1 right-1 size-6 rounded-md bg-black/80 hover:bg-red-600 text-white flex items-center justify-center cursor-pointer"
                          >
                            <Trash weight="bold" className="size-3" />
                          </button>
                        </div>
                      ) : (
                        <label className="h-20 rounded-xl bg-gradient-to-b from-[#151924] to-[#0D1017] hover:border-[#D5FF40]/45 border border-white/[0.08] shadow-[0_3px_0_#06080C] flex flex-col items-center justify-center p-1 cursor-pointer transition-all text-center">
                          <TShirt weight="duotone" className="size-4 text-[#8E95A8] mb-1" />
                          <span className="text-[10px] font-semibold text-[#C0C2B8] leading-tight">Add</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void s.handleItemUpload(idx, f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 2. Live Appearance Options Catalog */}
            <section className="space-y-2.5 pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white">Appearance Traits</span>
                  {s.totalSelectedTraits > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-[#D5FF40]/15 border border-[#D5FF40]/35 text-[10.5px] font-bold text-[#D5FF40] tabular-nums">
                      {s.totalSelectedTraits} selected
                    </span>
                  )}
                </div>
                {s.totalSelectedTraits > 0 && (
                  <button
                    type="button"
                    onClick={s.resetAllSelections}
                    className="text-[11px] font-semibold text-[#8E95A8] hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Broom weight="bold" className="size-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {s.loadingCatalog ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#8E95A8] rounded-2xl bg-[#0A0D14] border border-white/[0.07]">
                  <SpinnerGap weight="bold" className="size-4 animate-spin text-[#D5FF40]" />
                  <span>Loading appearance catalog</span>
                </div>
              ) : s.catalogError ? (
                <div className="p-3 rounded-2xl bg-red-950/30 border border-red-500/30 flex items-center justify-between gap-2 text-xs text-red-200">
                  <span className="truncate">{s.catalogError}</span>
                  <button
                    type="button"
                    onClick={s.fetchOptions}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    <ArrowClockwise weight="bold" className="size-3" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Category Pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                    {s.visibleCategories.map((cat) => {
                      const isActive = s.activeCategory?.key === cat.key;
                      const chosenCount = (s.selection[cat.key] || []).length;
                      return (
                        <button
                          key={cat.key}
                          type="button"
                          onClick={() => s.setActiveCategoryKey(cat.key)}
                          className={cn(
                            'shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border flex items-center gap-1.5',
                            isActive
                              ? 'bg-[#D5FF40] text-[#090B0F] border-[#D5FF40]'
                              : chosenCount > 0
                              ? 'bg-[#D5FF40]/12 text-[#D5FF40] border-[#D5FF40]/40'
                              : 'bg-[#0C0F16] text-[#9CA3AF] hover:text-white border-white/[0.08]'
                          )}
                        >
                          <span>{cat.label}</span>
                          {chosenCount > 0 && (
                            <span
                              className={cn(
                                'text-[10px] font-extrabold px-1 rounded tabular-nums',
                                isActive ? 'bg-black/15 text-[#090B0F]' : 'bg-[#D5FF40]/20 text-[#D5FF40]'
                              )}
                            >
                              {chosenCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Category Options Grid */}
                  {s.activeCategory && (
                    <div className="p-3 rounded-2xl bg-[#07090D] border border-white/[0.08] shadow-[inset_0_2px_8px_rgba(0,0,0,0.8)] space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-white">
                          {s.activeCategory.label}{' '}
                          <span className="text-[#8E95A8] font-medium">
                            (max {s.activeCategory.max || 1})
                          </span>
                        </span>
                        {(s.selection[s.activeCategory.key] || []).length > 0 && (
                          <button
                            type="button"
                            onClick={() => s.clearCategorySelection(s.activeCategory.key)}
                            className="text-[#8E95A8] hover:text-white font-semibold cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 max-h-[270px] overflow-y-auto pr-1 custom-scrollbar">
                        {s.activeCategory.options.map((opt) => {
                          const selected = (s.selection[s.activeCategory.key] || []).includes(opt.key);
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => s.toggleOption(s.activeCategory, opt)}
                              className={cn(
                                'group rounded-xl overflow-hidden border transition-all cursor-pointer text-left flex flex-col shadow-[0_3px_0_#05070B]',
                                selected
                                  ? 'border-[#D5FF40] bg-[#D5FF40]/14 shadow-[0_3px_0_#59700B,0_0_18px_rgba(213,255,64,0.2)] -translate-y-[1px]'
                                  : 'border-white/[0.09] bg-[#10141E] hover:border-white/25 hover:bg-[#151A28]'
                              )}
                            >
                              {opt.img ? (
                                <div className="relative aspect-square w-full overflow-hidden bg-[#06080C]">
                                  <img
                                    src={opt.img}
                                    alt={opt.label}
                                    referrerPolicy="no-referrer"
                                    loading="lazy"
                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                  {selected && (
                                    <span className="absolute top-1.5 right-1.5 size-5 rounded-full bg-[#D5FF40] text-[#090B0F] flex items-center justify-center shadow-md">
                                      <Check weight="bold" className="size-3" />
                                    </span>
                                  )}
                                </div>
                              ) : opt.color ? (
                                <div className="relative h-12 w-full flex items-center justify-center bg-gradient-to-b from-[#121622] to-[#090B11]">
                                  <span
                                    className="size-7 rounded-full border-2 border-white/30 shadow-[inset_0_2px_4px_rgba(255,255,255,0.35),0_4px_10px_rgba(0,0,0,0.6)]"
                                    style={{ backgroundColor: opt.color }}
                                  />
                                  {selected && (
                                    <span className="absolute top-1.5 right-1.5 size-4 rounded-full bg-[#D5FF40] text-[#090B0F] flex items-center justify-center">
                                      <Check weight="bold" className="size-2.5" />
                                    </span>
                                  )}
                                </div>
                              ) : null}

                              <div className="px-2 py-1.5 flex items-center justify-between gap-1 bg-[#0C0F17]">
                                <span
                                  className={cn(
                                    'text-[10.5px] font-bold leading-tight line-clamp-1',
                                    selected ? 'text-[#D5FF40]' : 'text-[#D1D5DB]'
                                  )}
                                >
                                  {opt.label}
                                </span>
                                {selected && !opt.img && !opt.color && (
                                  <Check weight="bold" className="size-3 text-[#D5FF40] shrink-0" />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* 2.5 Indian Elements (Custom Attire, Accents & Regional Presets) */}
            <section className="space-y-2.5 pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white">Indian Elements</span>
                  {s.selectedIndianElements.length > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-[10.5px] font-bold text-amber-300 tabular-nums">
                      {s.selectedIndianElements.length} active
                    </span>
                  )}
                </div>
                {s.selectedIndianElements.length > 0 && (
                  <button
                    type="button"
                    onClick={s.clearIndianElements}
                    className="text-[11px] font-semibold text-[#8E95A8] hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Broom weight="bold" className="size-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {/* 1-Click Regional Presets */}
              <div className="flex flex-wrap gap-1.5">
                {INDIAN_QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => s.applyIndianPreset(preset)}
                    className="px-2.5 py-1 rounded-xl bg-gradient-to-b from-amber-500/15 to-amber-500/5 hover:from-amber-500/25 hover:to-amber-500/10 border border-amber-400/35 text-[11px] font-bold text-amber-200 transition-all cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Visual Sample Cards (White Background Studio Thumbnails) */}
              <div className="grid grid-cols-3 gap-2">
                {INDIAN_ELEMENT_GROUPS.flatMap((g) => g.items)
                  .filter((item) => item.img)
                  .map((item) => {
                    const active = s.selectedIndianElements.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => s.toggleIndianElement(item.id)}
                        className={cn(
                          'group rounded-xl overflow-hidden border transition-all cursor-pointer text-left flex flex-col shadow-[0_3px_0_#05070B]',
                          active
                            ? 'border-[#D5FF40] bg-[#D5FF40]/14 shadow-[0_3px_0_#59700B,0_0_18px_rgba(213,255,64,0.2)] -translate-y-[1px]'
                            : 'border-white/[0.1] bg-[#10141E] hover:border-white/30'
                        )}
                      >
                        <div className="relative aspect-square w-full overflow-hidden bg-white p-1.5 flex items-center justify-center">
                          <img
                            src={item.img}
                            alt={item.label}
                            loading="lazy"
                            className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                          />
                          {active && (
                            <span className="absolute top-1.5 right-1.5 size-5 rounded-full bg-[#D5FF40] text-[#090B0F] flex items-center justify-center shadow-md">
                              <Check weight="bold" className="size-3" />
                            </span>
                          )}
                        </div>
                        <div className="px-2 py-1.5 bg-[#0C0F17] flex items-center justify-between gap-1">
                          <span
                            className={cn(
                              'text-[10.5px] font-bold leading-tight truncate',
                              active ? 'text-[#D5FF40]' : 'text-[#D1D5DB]'
                            )}
                          >
                            {item.label}
                          </span>
                        </div>
                      </button>
                    );
                  })}
              </div>

              {/* Additional Attire & Jewelry Toggle Chips */}
              <div className="p-3 rounded-2xl bg-[#07090D] border border-white/[0.08] shadow-[inset_0_2px_8px_rgba(0,0,0,0.8)] space-y-2.5">
                {INDIAN_ELEMENT_GROUPS.map((group) => {
                  const chipItems = group.items.filter((item) => !item.img);
                  if (chipItems.length === 0) return null;
                  return (
                    <div key={group.id} className="space-y-1.5">
                      <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[#8E95A8]">
                        {group.label}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {chipItems.map((item) => {
                          const active = s.selectedIndianElements.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => s.toggleIndianElement(item.id)}
                              className={cn(
                                'px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border flex items-center gap-1',
                                active
                                  ? 'bg-[#D5FF40] text-[#090B0F] border-[#D5FF40] shadow-[0_2px_0_#6E8B10]'
                                  : 'bg-[#10141E] text-[#D1D5DB] hover:text-white border-white/[0.08] hover:border-white/25'
                              )}
                            >
                              {active && <Check weight="bold" className="size-3 shrink-0" />}
                              <span>{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 3. Animal-Only Controls (Body Color, Variation Index, Insect Species) */}
            {!s.isHuman && (
              <section className="space-y-3 pt-2 border-t border-white/[0.06]">
                <span className="block text-xs font-bold text-white">Animal Controls</span>

                {/* Body Color */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9CA3AF] font-medium">Body Color</span>
                    {s.bodyColor && (
                      <button
                        type="button"
                        onClick={() => s.setBodyColor('')}
                        className="text-[11px] text-[#8E95A8] hover:text-white cursor-pointer"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ANIMAL_BODY_COLOR_PRESETS.map((c) => {
                      const active = s.bodyColor.toLowerCase() === c.hex.toLowerCase();
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => s.setBodyColor(c.hex)}
                          title={c.label}
                          className={cn(
                            'size-7 rounded-lg border transition-transform cursor-pointer',
                            active
                              ? 'border-[#D5FF40] scale-110 ring-2 ring-[#D5FF40]/40'
                              : 'border-white/20 hover:scale-105'
                          )}
                          style={{ backgroundColor: c.hex }}
                        />
                      );
                    })}
                    <input
                      type="color"
                      value={s.bodyColor || '#D9A066'}
                      onChange={(e) => s.setBodyColor(e.target.value)}
                      aria-label="Custom body color"
                      className="size-7 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Variation Index & Pinned Insect Species */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label htmlFor="ai-inf-var-idx" className="text-xs font-medium text-[#9CA3AF]">
                      Variation Index
                    </label>
                    <input
                      id="ai-inf-var-idx"
                      type="number"
                      min={0}
                      max={2147483647}
                      value={s.variationIndex}
                      onChange={(e) => s.setVariationIndex(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
                      className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-3 py-2 text-xs text-white tabular-nums focus:outline-none focus:border-[#D5FF40]"
                    />
                  </div>

                  {s.tier === 'insects' && (
                    <div className="space-y-1">
                      <label htmlFor="ai-inf-species" className="text-xs font-medium text-[#9CA3AF]">
                        Pinned Species ID
                      </label>
                      <input
                        id="ai-inf-species"
                        type="text"
                        maxLength={64}
                        value={s.pinnedSpecies}
                        onChange={(e) => s.setPinnedSpecies(e.target.value)}
                        placeholder="Optional ID"
                        className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-3 py-2 text-xs text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40]"
                      />
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* 4. Name, Brief & Seed */}
            <section className="space-y-2.5 pt-2 border-t border-white/[0.06]">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="ai-inf-name" className="text-xs font-bold text-white">
                    Character Name
                  </label>
                  <input
                    id="ai-inf-name"
                    type="text"
                    value={s.characterName}
                    onChange={(e) => s.setCharacterName(e.target.value)}
                    placeholder="Optional label"
                    className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-3 py-2 text-xs text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="ai-inf-seed" className="text-xs font-bold text-white">
                    Seed <span className="text-[#8E95A8] font-normal">(Optional)</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id="ai-inf-seed"
                      type="number"
                      min={1}
                      max={1000000}
                      value={s.seed}
                      onChange={(e) => s.setSeed(e.target.value)}
                      placeholder="Auto"
                      className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_5px_rgba(0,0,0,0.75)] rounded-xl px-3 py-2 text-xs text-white tabular-nums placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40]"
                    />
                    <button
                      type="button"
                      onClick={s.randomizeSeed}
                      aria-label="Randomize seed"
                      title="Generate random seed"
                      className="size-8 shrink-0 rounded-xl bg-[#151926] hover:bg-[#1E2436] border border-white/[0.1] text-[#D5FF40] flex items-center justify-center cursor-pointer"
                    >
                      <Shuffle weight="bold" className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="ai-inf-brief" className="text-xs font-bold text-white">
                  Character Brief <span className="text-[#8E95A8] font-normal">(Optional)</span>
                </label>
                <textarea
                  id="ai-inf-brief"
                  value={s.brief}
                  onChange={(e) => s.setBrief(e.target.value)}
                  maxLength={4000}
                  rows={2}
                  placeholder="Optional direction for outfit, vibe, pose, or styling"
                  className="w-full bg-[#07090D] border border-white/[0.09] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] rounded-xl p-2.5 text-xs text-white placeholder:text-[#5B6275] focus:outline-none focus:border-[#D5FF40] resize-none leading-relaxed"
                />
              </div>
            </section>
          </div>

          {/* Sticky Bottom Generate Bar */}
          <div className="p-3.5 sm:p-4 border-t border-white/[0.08] bg-gradient-to-b from-[#11141E] to-[#090B10] shadow-[0_-10px_30px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.07)] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#8E95A8] px-1">
              <span className="font-semibold text-[#C0C2B8]">Higgsfield AI Influencer</span>
              <span className="tabular-nums">2K · 16:9 · Close-Up + Full Body</span>
            </div>

            <button data-zl-action="generate"
              type="button"
              onClick={() => void s.handleGenerate()}
              disabled={s.generating}
              className={cn(
                'w-full py-3 px-4 rounded-xl text-sm font-extrabold transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                s.generating
                  ? 'bg-[#161924] border border-white/[0.08] text-[#6B7280] cursor-not-allowed'
                  : 'bg-gradient-to-b from-[#E5FF73] via-[#D5FF40] to-[#BCE826] hover:brightness-105 text-[#090B0F] border-t border-white/65 shadow-[0_4px_0_#6E8B10,0_12px_28px_rgba(213,255,64,0.28)] active:translate-y-[2px] active:shadow-[0_2px_0_#6E8B10] cursor-pointer'
              )}
            >
              {s.generating ? (
                <>
                  <SpinnerGap weight="bold" className="size-4 animate-spin" />
                  <span>Generating AI Influencer Sheet</span>
                </>
              ) : (
                <>
                  <Sparkle weight="fill" className="size-4 text-[#090B0F]" />
                  <span>Generate Influencer Sheet</span>
                  <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-black/15 text-[#090B0F] tabular-nums">
                    {s.requiredCredits} cr
                  </span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* RIGHT PANEL: Full-height 3D Preview Stage with Overlay Action Dock */}
        <main
          className={cn(
            mobilePane === 'preview' ? 'flex' : 'hidden',
            'lg:flex flex-1 flex-col min-h-0 bg-[#06080C] p-3 sm:p-4 pt-[68px] sm:pt-[68px] overflow-hidden relative'
          )}
        >
          {/* Floating Overlay Bar: Active Project + Project Box + History + Shorts */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-40">
            <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-[#090B10]/85 backdrop-blur-xl border border-white/[0.1] shadow-[0_10px_30px_rgba(0,0,0,0.6)]">
              {s.cloudProjects.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setProjectDropdownOpen((v) => !v)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#1A1F2E] to-[#111520] border border-white/[0.1] shadow-[0_3px_0_#06080C] text-xs font-semibold text-white cursor-pointer"
                  >
                    <span className="size-2 rounded-full bg-[#00FF87] shadow-[0_0_8px_#00FF87]" />
                    <span className="max-w-[125px] truncate">
                      {s.activeCloudProject?.title || 'Select Project'}
                    </span>
                    <CaretDown weight="bold" className="size-3.5 text-[#9CA3AF]" />
                  </button>

                  {projectDropdownOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setProjectDropdownOpen(false)}
                      />
                      <div className="absolute left-0 mt-2 w-56 rounded-2xl bg-[#111520] border border-white/[0.12] shadow-2xl p-1.5 z-50">
                        <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8E95A8]">
                          Active Project Box
                        </div>
                        <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-0.5">
                          {s.cloudProjects.map((proj) => {
                            const selected = proj.id === s.activeCloudProject?.id;
                            return (
                              <button
                                key={proj.id}
                                type="button"
                                onClick={() => {
                                  s.handleSelectCloudProject(proj.id);
                                  setProjectDropdownOpen(false);
                                }}
                                className={cn(
                                  'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer text-left',
                                  selected
                                    ? 'bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/35'
                                    : 'text-[#C0C2B8] hover:text-white hover:bg-white/[0.05] border border-transparent'
                                )}
                              >
                                <span className="truncate">{proj.title}</span>
                                <span className="flex items-center gap-1 shrink-0">
                                  <span className="text-[11px] text-[#8E95A8] tabular-nums">
                                    {(proj.items || []).length}
                                  </span>
                                  {selected && <Check weight="bold" className="size-3.5 text-[#D5FF40]" />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={s.handleOpenProjectBox}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#1C2536] to-[#111724] hover:from-[#232E42] hover:to-[#151D2D] border border-[#D5FF40]/40 hover:border-[#D5FF40]/75 shadow-[0_3px_0_#07090E] text-white text-xs font-bold transition-all cursor-pointer"
              >
                <FolderOpen weight="duotone" className="size-4 text-[#D5FF40]" />
                <span>Project Box</span>
                <span className="text-[11px] font-extrabold px-1.5 rounded-md bg-[#D5FF40]/20 text-[#D5FF40] tabular-nums">
                  {s.projectAssetCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => s.setIsGalleryOpen(true)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#1A1E2B] to-[#11141D] border border-white/[0.1] shadow-[0_3px_0_#06080C] text-white text-xs font-semibold cursor-pointer"
              >
                <ClockCounterClockwise weight="bold" className="size-4 text-[#D5FF40]" />
                <span className="hidden sm:inline">History</span>
                <span className="text-[11px] font-bold px-1.5 rounded-md bg-white/[0.08] tabular-nums">
                  {s.gallery.length}
                </span>
              </button>

              <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#07090D] border border-amber-400/25 shadow-[inset_0_2px_5px_rgba(0,0,0,0.8)]">
                <CoinIcon size={16} />
                <span className="text-xs font-bold text-amber-200 tabular-nums">{s.userCredits}</span>
                <span className="text-[11px] text-[#8E95A8] hidden sm:inline">Coins</span>
              </div>
            </div>
          </div>

          {/* 3D Stage Card */}
          <div
            className="flex-1 flex flex-col items-center justify-center rounded-3xl overflow-hidden relative bg-gradient-to-b from-[#111520] via-[#0B0E15] to-[#06080D] border border-white/[0.1] shadow-[0_24px_70px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] p-4 sm:p-6"
            style={{ perspective: '1400px' }}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setTilt({ x: 0, y: 0 })}
          >
            {/* 3D Studio Floor Grid & Overhead Rim Light */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
              <div
                className="absolute -top-28 left-1/2 -translate-x-1/2 w-[680px] h-[300px] rounded-full opacity-75"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(213,255,64,0.14) 0%, rgba(0,255,135,0.04) 45%, transparent 72%)',
                }}
              />
              <div
                className="absolute inset-x-[-25%] bottom-[-32%] h-[72%] opacity-[0.15]"
                style={{
                  transform: 'perspective(760px) rotateX(68deg)',
                  backgroundImage:
                    'linear-gradient(to right, rgba(213,255,64,0.38) 1px, transparent 1px), linear-gradient(to bottom, rgba(213,255,64,0.28) 1px, transparent 1px)',
                  backgroundSize: '56px 56px',
                  maskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
                  WebkitMaskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
                }}
              />
            </div>

            {/* STATE 1: Generating */}
            {s.generating && (
              <div className="z-20 flex flex-col items-center text-center gap-4 p-8 rounded-3xl bg-[#0D1018]/90 border border-[#D5FF40]/35 backdrop-blur-xl max-w-md w-full shadow-2xl">
                <div className="relative size-20 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-dashed border-[#D5FF40]/40 animate-spin" />
                  <div className="size-10 rounded-2xl bg-[#D5FF40]/15 border border-[#D5FF40]/60 flex items-center justify-center">
                    <Sparkle weight="fill" className="size-5 text-[#D5FF40]" />
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-white">Synthesizing 2K AI Influencer Sheet</p>
                  <p className="text-xs text-[#9CA3AF]">
                    Rendering close-up portrait and full-body 16:9 turnaround via Higgsfield
                  </p>
                </div>
              </div>
            )}

            {/* STATE 2: Generated Sheet */}
            {!s.generating && s.generatedImage && (
              <div className="z-20 w-full max-w-4xl flex flex-col items-center gap-4">
                <div
                  className="relative w-full max-h-[58dvh] rounded-3xl overflow-hidden border border-[#D5FF40]/45 bg-[#06080C] shadow-[0_28px_80px_rgba(0,0,0,0.85),0_0_40px_rgba(213,255,64,0.12)] flex items-center justify-center transition-transform duration-200 ease-out"
                  style={{
                    transform: `rotateX(${tilt.y}deg) rotateY(${tilt.x}deg)`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <img
                    src={resolveUrl(s.generatedImage)}
                    alt="AI Influencer Character Sheet"
                    className="max-w-full max-h-[58dvh] w-auto h-auto object-contain"
                  />
                  <div className="absolute top-3.5 left-3.5 flex items-center gap-2 bg-[#090B10]/85 backdrop-blur-md border border-white/[0.14] px-3 py-1 rounded-xl">
                    <span className="size-2 rounded-full bg-[#D5FF40]" />
                    <span className="text-[11px] font-bold text-white capitalize">
                      AI Influencer · {s.lastMeta?.tier || s.tier}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => s.setIsExpanded(true)}
                    aria-label="Inspect full screen"
                    className="absolute top-3.5 right-3.5 size-9 rounded-xl bg-[#090B10]/85 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] flex items-center justify-center border border-white/20 transition-colors cursor-pointer"
                  >
                    <Maximize2 className="size-4" />
                  </button>
                </div>

                {/* Action Dock */}
                <div className="w-full max-w-2xl flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void s.saveGeneratedToProjectBox()}
                    disabled={s.savingToProjectBox || s.savedToProjectBoxOk}
                    className={cn(
                      'flex-1 min-w-[170px] flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-extrabold transition-all cursor-pointer',
                      s.savedToProjectBoxOk
                        ? 'bg-emerald-500/20 border border-emerald-400/50 text-[#00FF87]'
                        : 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] border-t border-white/60 shadow-[0_3px_0_#6E8B10]'
                    )}
                  >
                    {s.savingToProjectBox ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : s.savedToProjectBoxOk ? (
                      <CheckCircle2 className="size-4" />
                    ) : (
                      <FolderPlus className="size-4" />
                    )}
                    <span className="truncate">
                      {s.savedToProjectBoxOk
                        ? `Saved in ${s.activeCloudProject?.title || 'Project Box'}`
                        : 'Save to Project Box'}
                    </span>
                  </button>

                  {!s.isHuman && (
                    <button
                      type="button"
                      onClick={s.handleNextVariation}
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-gradient-to-b from-[#1A1F2E] to-[#10141F] border border-white/[0.12] shadow-[0_3px_0_#05070B] text-white text-xs font-bold cursor-pointer"
                    >
                      <RefreshCw className="size-3.5 text-[#D5FF40]" />
                      <span>Next Variation</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={s.downloadImage}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-gradient-to-b from-[#1A1F2E] to-[#10141F] border border-white/[0.12] shadow-[0_3px_0_#05070B] text-white hover:text-[#D5FF40] text-xs font-bold cursor-pointer"
                  >
                    <Download className="size-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
            )}

            {/* STATE 3: Empty / New User Editorial Display */}
            {!s.generating && !s.generatedImage && (
              <div className="relative z-20 w-full max-w-2xl mx-auto flex flex-col items-center text-center px-4 py-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#121622] border border-[#D5FF40]/35 shadow-[0_6px_20px_rgba(0,0,0,0.5)]">
                  {s.isHuman ? (
                    <UserFocus weight="duotone" className="size-4 text-[#D5FF40]" />
                  ) : (
                    <PawPrint weight="duotone" className="size-4 text-[#D5FF40]" />
                  )}
                  <span className="text-[11px] font-bold text-[#D5FF40]">
                    AI Influencer · 2K 16:9 Sheet
                  </span>
                </div>

                <h1 className="mt-5 text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.12] text-white text-balance">
                  Create Your AI Influencer
                  <span className="block text-[#D5FF40] mt-1">Character Reference Sheet.</span>
                </h1>

                <p className="mt-4 text-sm sm:text-base font-medium text-[#D1D5DB] max-w-xl leading-relaxed text-pretty">
                  Build human or animal influencer sheets with close-up portraits and full-body views so every cinema shot stays consistent.
                </p>

                <p className="mt-2 text-xs sm:text-[13px] text-[#8E95A8] max-w-lg leading-relaxed text-pretty">
                  Customize traits live, attach an identity photo plus up to 3 outfits or items, and save directly into your Project Box.
                </p>

                <div className="mt-7 w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
                  {[
                    { num: '01', title: 'Pick Traits & Refs', sub: 'Human or animal catalog' },
                    { num: '02', title: 'Generate 2K Sheet', sub: 'Close-up + full-body 16:9' },
                    { num: '03', title: 'Save to Project Box', sub: 'Ready for Cinema Studio' },
                  ].map((step, idx) => (
                    <div
                      key={step.num}
                      className="p-3.5 rounded-2xl bg-gradient-to-b from-[#161B28] to-[#0D1018] border border-white/[0.09] shadow-[0_6px_0_#06080D,inset_0_1px_0_rgba(255,255,255,0.09)]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono font-bold text-[#D5FF40] tabular-nums">
                          {step.num}
                        </span>
                        {idx < 2 && <ArrowRight className="size-3.5 text-white/25 hidden sm:block" />}
                      </div>
                      <p className="mt-1.5 text-xs font-bold text-white">{step.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#8E95A8]">{step.sub}</p>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={s.handleOpenProjectBox}
                  className="mt-7 inline-flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-gradient-to-b from-[#E5FF73] via-[#D5FF40] to-[#BCE826] hover:brightness-105 text-[#090B0F] border-t border-white/65 shadow-[0_4px_0_#6E8B10,0_14px_32px_rgba(213,255,64,0.28)] active:translate-y-[2px] text-sm font-extrabold transition-all cursor-pointer"
                >
                  <FolderOpen weight="bold" className="size-4" />
                  <span>Open Project Box</span>
                </button>
              </div>
            )}

            {/* Inline Error Banner */}
            {s.error && (
              <div className="absolute bottom-4 inset-x-4 max-w-lg mx-auto p-3 rounded-2xl bg-red-950/85 border border-red-500/45 text-xs text-red-100 shadow-2xl z-30">
                {s.error}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {s.isExpanded && s.generatedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => s.setIsExpanded(false)}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl flex items-center justify-center p-6"
          >
            <button
              type="button"
              onClick={() => s.setIsExpanded(false)}
              aria-label="Close fullscreen"
              className="absolute top-6 right-6 size-10 rounded-xl bg-white/10 hover:bg-[#D5FF40] text-white hover:text-[#090B0F] flex items-center justify-center border border-white/20 cursor-pointer"
            >
              <X className="size-5" />
            </button>
            <img
              src={resolveUrl(s.generatedImage)}
              alt="AI Influencer Fullscreen"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[86dvh] rounded-2xl object-contain border border-white/20"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-out History Drawer */}
      <AvatarGallery
        isOpen={s.isGalleryOpen}
        onClose={() => s.setIsGalleryOpen(false)}
        gallery={s.gallery}
        onSaveToProjectBox={(item) =>
          s.saveGeneratedToProjectBox(item.output_url, item.character_name || 'AI Influencer Sheet')
        }
        onSelect={(item) => {
          s.setGeneratedImage(item.output_url);
          s.setIsGalleryOpen(false);
          setMobilePane('preview');
        }}
      />
    </div>
  );
}
