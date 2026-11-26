import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  SlidersHorizontal,
  CheckCircle,
  CaretDown,
  Sparkle,
  SpinnerGap,
  Gift,
  Clock,
} from '@phosphor-icons/react';
import { cn } from '../../../lib/utils';

export function AvatarEngineBar({
  isAdmin,
  freeImagesRemaining,
  isEngineMenuOpen,
  setIsEngineMenuOpen,
  engineMenuRef,
  userCredits,
  ENGINES,
  selectedEngine,
  handleSelectEngine,
  activeEngineObj,
  activeMode,
  handleGenerateCharacter,
  handleGenerateLocation,
  handleGenerateProp,
  studio,
  isUploading,
  hasUploadedPhoto,
  requiredCredits,
}) {
  const activeEngines = ENGINES.filter((e) => !e.comingSoon);
  const upcomingEngines = ENGINES.filter((e) => e.comingSoon);

  return (
    <div className="p-3.5 sm:p-4 border-t border-white/[0.08] bg-gradient-to-b from-[#11141E] to-[#090B10] shadow-[0_-10px_30px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.07)] space-y-2.5 font-sans">
      {!isAdmin && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs">
          <span className="flex items-center gap-1.5 text-emerald-300 font-medium min-w-0 truncate">
            <Gift weight="duotone" className="size-4 shrink-0 text-emerald-400" />
            {freeImagesRemaining > 0 ? (
              <span>
                Free Trial: <strong className="text-white tabular-nums">{freeImagesRemaining}/3</strong> left
              </span>
            ) : (
              <span className="text-[#C0C2B8]">2 credits per image</span>
            )}
          </span>
          <span className="text-[11px] font-medium text-[#8E95A8] shrink-0">
            {activeEngineObj.shortName}
          </span>
        </div>
      )}

      {/* Drop-up 3D Model Selector */}
      <div className="relative" ref={engineMenuRef}>
        <AnimatePresence>
          {isEngineMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="absolute bottom-full left-0 right-0 mb-2.5 p-2.5 rounded-2xl bg-[#111520] border border-white/[0.12] shadow-[0_-20px_50px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.12)] z-50 space-y-2"
            >
              <div className="px-2 py-1 flex items-center justify-between border-b border-white/[0.08]">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <SlidersHorizontal weight="bold" className="size-3.5 text-[#D5FF40]" />
                  <span>Select Generation Model</span>
                </span>
                <span className="text-xs font-bold text-[#D5FF40] tabular-nums">
                  {userCredits} Shorts
                </span>
              </div>

              {/* Active Models */}
              <div className="space-y-1">
                {activeEngines.map((eng) => {
                  const isSelected = selectedEngine === eng.id;
                  const IconComp = eng.icon;
                  return (
                    <button
                      key={eng.id}
                      type="button"
                      onClick={() => {
                        handleSelectEngine(eng.id);
                        if (isAdmin || eng.id !== 'gpt2') {
                          setIsEngineMenuOpen(false);
                        }
                      }}
                      className={cn(
                        'w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all cursor-pointer border',
                        isSelected
                          ? 'bg-gradient-to-r from-[#D5FF40]/16 via-[#181D2B] to-[#141824] border-[#D5FF40]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                          : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.05] text-[#9CA3AF] hover:text-white'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={cn(
                            'size-9 rounded-xl bg-[#080A0F] border border-white/[0.1] shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] flex items-center justify-center shrink-0',
                            eng.iconColor
                          )}
                        >
                          <IconComp weight="duotone" className="size-4" />
                        </div>
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-white truncate">
                              {eng.name}
                            </span>
                            {isSelected && (
                              <CheckCircle weight="fill" className="size-3.5 text-[#D5FF40] shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-[#8E95A8] truncate mt-0.5">{eng.desc}</p>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'text-[11px] font-bold px-2 py-0.5 rounded-md border shrink-0 tabular-nums',
                          eng.badgeColor
                        )}
                      >
                        {eng.badge}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Upcoming Model Slots */}
              {upcomingEngines.length > 0 && (
                <div className="pt-1.5 border-t border-white/[0.08] space-y-1">
                  <div className="px-2 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E95A8]">
                      Upcoming Models
                    </span>
                    <span className="text-[10px] font-medium text-[#6B7280]">
                      {upcomingEngines.length} Reserved {upcomingEngines.length === 1 ? 'Slot' : 'Slots'}
                    </span>
                  </div>
                  <div className={cn('grid gap-1.5', upcomingEngines.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
                    {upcomingEngines.map((slot) => {
                      const SlotIcon = slot.icon;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => handleSelectEngine(slot.id)}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#0B0E15] hover:bg-[#141824] border border-dashed border-white/[0.14] hover:border-[#D5FF40]/40 text-left transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="size-7 rounded-lg bg-[#141824] border border-white/[0.08] flex items-center justify-center shrink-0 text-[#8E95A8] group-hover:text-[#D5FF40]">
                              <SlotIcon weight="duotone" className="size-3.5" />
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[11px] font-bold text-[#C0C2B8] group-hover:text-white truncate">
                                {slot.name}
                              </span>
                              <span className="flex items-center gap-1 text-[10px] text-[#7E828E]">
                                <Clock weight="bold" className="size-2.5" />
                                <span>{slot.badge}</span>
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tactile 3D Selector Trigger */}
        <button
          type="button"
          onClick={() => setIsEngineMenuOpen((prev) => !prev)}
          className={cn(
            'w-full flex items-center justify-between px-3 py-2.5 rounded-xl border transition-all cursor-pointer shadow-[0_3px_0_#05070B,inset_0_1px_0_rgba(255,255,255,0.09)] active:translate-y-[1px] active:shadow-[0_1px_0_#05070B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
            isEngineMenuOpen
              ? 'bg-[#171C2A] border-[#D5FF40]/65 text-white'
              : 'bg-gradient-to-b from-[#171B27] to-[#10131C] border-white/[0.1] hover:border-white/25 text-white'
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={cn(
                'size-8 rounded-lg bg-[#080A0F] border border-white/[0.1] shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)] flex items-center justify-center shrink-0',
                activeEngineObj.iconColor
              )}
            >
              <activeEngineObj.icon weight="duotone" className="size-4" />
            </div>
            <div className="text-left min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white truncate">
                  {activeEngineObj.name}
                </span>
                <span className="text-[10px] font-medium text-[#8E95A8]">
                  · {ENGINES.length} slots
                </span>
              </div>
              <p className="text-[11px] text-[#8E95A8] truncate">{activeEngineObj.desc}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-2">
            <span
              className={cn(
                'text-[11px] font-bold px-2 py-0.5 rounded-md border tabular-nums',
                activeEngineObj.badgeColor
              )}
            >
              {activeEngineObj.badge}
            </span>
            <CaretDown
              weight="bold"
              className={cn(
                'size-4 text-[#8E95A8] transition-transform duration-200',
                isEngineMenuOpen && 'rotate-180 text-[#D5FF40]'
              )}
            />
          </div>
        </button>
      </div>

      {/* Tactile 3D Generate CTA */}
      <button
        type="button"
        onClick={
          activeMode === 'character'
            ? handleGenerateCharacter
            : activeMode === 'location'
            ? handleGenerateLocation
            : handleGenerateProp
        }
        disabled={studio.generating || isUploading}
        className={cn(
          'w-full py-3 px-4 rounded-xl text-sm font-extrabold transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
          studio.generating || isUploading
            ? 'bg-[#161924] border border-white/[0.08] text-[#6B7280] cursor-not-allowed'
            : activeMode === 'character' && !hasUploadedPhoto
            ? 'bg-gradient-to-b from-[#1D2333] to-[#131722] hover:from-[#242B3E] hover:to-[#171C29] text-white border border-white/[0.14] shadow-[0_4px_0_#06080C,inset_0_1px_0_rgba(255,255,255,0.12)] active:translate-y-[2px] active:shadow-[0_2px_0_#06080C] cursor-pointer'
            : 'bg-gradient-to-b from-[#E5FF73] via-[#D5FF40] to-[#BCE826] hover:brightness-105 text-[#090B0F] border-t border-white/65 shadow-[0_4px_0_#6E8B10,0_12px_28px_rgba(213,255,64,0.28)] active:translate-y-[2px] active:shadow-[0_2px_0_#6E8B10] cursor-pointer'
        )}
      >
        {studio.generating ? (
          <>
            <SpinnerGap weight="bold" className="size-4 animate-spin" />
            <span>
              {activeMode === 'character'
                ? 'Creating Character Sheet'
                : activeMode === 'location'
                ? 'Rendering Location'
                : 'Creating Studio Prop'}
            </span>
          </>
        ) : isUploading ? (
          <>
            <SpinnerGap weight="bold" className="size-4 animate-spin" />
            <span>Uploading Reference</span>
          </>
        ) : (
          <>
            <Sparkle
              weight="fill"
              className={cn(
                'size-4',
                activeMode === 'character' && !hasUploadedPhoto
                  ? 'text-[#D5FF40]'
                  : 'text-[#090B0F]'
              )}
            />
            <span>
              {activeMode === 'character'
                ? hasUploadedPhoto
                  ? 'Generate Character Sheet'
                  : 'Upload Front Photo to Generate'
                : activeMode === 'location'
                ? 'Generate Location Plate'
                : 'Generate Studio Prop'}
            </span>
            <span
              className={cn(
                'px-2 py-0.5 rounded-md text-xs font-bold tabular-nums',
                activeMode === 'character' && !hasUploadedPhoto
                  ? 'bg-white/10 text-white'
                  : 'bg-black/15 text-[#090B0F]'
              )}
            >
              {requiredCredits} cr
            </span>
          </>
        )}
      </button>
    </div>
  );
}
