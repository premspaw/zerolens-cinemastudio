import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  SlidersHorizontal,
  CheckCircle,
  CaretDown,
  Sparkle,
  SpinnerGap,
  Gift,
} from '@phosphor-icons/react';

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
  return (
    <div className="p-3.5 sm:p-4 border-t border-[#242836] bg-[#0A0B0E]/95 backdrop-blur-xl space-y-2.5 font-sans">
      {!isAdmin && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs">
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
          <span className="text-[11px] font-medium text-[#9CA3AF] shrink-0">
            {activeEngineObj.shortName}
          </span>
        </div>
      )}

      {/* Drop-up Image Engine Selector */}
      <div className="relative" ref={engineMenuRef}>
        <AnimatePresence>
          {isEngineMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="absolute bottom-full left-0 right-0 mb-2 p-2 rounded-2xl bg-[#12141C] border border-[#242836] shadow-[0_-16px_40px_rgba(0,0,0,0.85)] z-50 space-y-1.5"
            >
              <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-[#242836]">
                <span className="text-xs font-semibold text-[#C0C2B8] flex items-center gap-1.5">
                  <SlidersHorizontal weight="bold" className="size-3.5 text-[#D5FF40]" />
                  <span>Select Image Engine</span>
                </span>
                <span className="text-xs font-semibold text-[#D5FF40] tabular-nums">
                  {userCredits} Shorts
                </span>
              </div>

              <div className="space-y-1">
                {ENGINES.map((eng) => {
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
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#181C26] border border-[#D5FF40]/50'
                          : 'hover:bg-[#181C26]/70 border border-transparent text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`size-9 rounded-xl bg-[#0A0B0E] border border-[#242836] flex items-center justify-center shrink-0 ${eng.iconColor}`}
                        >
                          <IconComp weight="duotone" className="size-4" />
                        </div>
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-white truncate">
                              {eng.name}
                            </span>
                            {isSelected && (
                              <CheckCircle weight="fill" className="size-3.5 text-[#D5FF40] shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-[#9CA3AF] truncate mt-0.5">{eng.desc}</p>
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${eng.badgeColor}`}
                      >
                        {eng.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Drop-up Trigger Button */}
        <button
          type="button"
          onClick={() => setIsEngineMenuOpen((prev) => !prev)}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
            isEngineMenuOpen
              ? 'bg-[#12141C] border-[#D5FF40]/60 text-white'
              : 'bg-[#12141C] border-[#242836] hover:border-[#3A4056] text-white'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`size-8 rounded-lg bg-[#181C26] border border-[#242836] flex items-center justify-center shrink-0 ${activeEngineObj.iconColor}`}
            >
              <activeEngineObj.icon weight="duotone" className="size-4" />
            </div>
            <div className="text-left min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {activeEngineObj.name}
              </div>
              <p className="text-[11px] text-[#9CA3AF] truncate">{activeEngineObj.desc}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-2">
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${activeEngineObj.badgeColor}`}
            >
              {activeEngineObj.badge}
            </span>
            <CaretDown
              weight="bold"
              className={`size-4 text-[#9CA3AF] transition-transform duration-200 ${
                isEngineMenuOpen ? 'rotate-180 text-[#D5FF40]' : ''
              }`}
            />
          </div>
        </button>
      </div>

      {/* Generate CTA */}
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
        className={`w-full py-3 px-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
          studio.generating || isUploading
            ? 'bg-[#181C26] border border-[#242836] text-[#6B7280] cursor-not-allowed'
            : activeMode === 'character' && !hasUploadedPhoto
            ? 'bg-[#181C26] hover:bg-[#1F2433] text-white border border-[#242836] cursor-pointer'
            : 'bg-[#D5FF40] hover:bg-[#C3ED2E] text-[#0A0B0E] shadow-lg shadow-[#D5FF40]/15 cursor-pointer'
        }`}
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
            <span>Uploading Photo</span>
          </>
        ) : (
          <>
            <Sparkle
              weight="fill"
              className={`size-4 ${
                activeMode === 'character' && !hasUploadedPhoto
                  ? 'text-[#D5FF40]'
                  : 'text-[#0A0B0E]'
              }`}
            />
            <span>
              {activeMode === 'character'
                ? hasUploadedPhoto
                  ? 'Generate Character Sheet'
                  : 'Upload Front Photo to Generate'
                : activeMode === 'location'
                ? 'Generate Location'
                : 'Generate Studio Prop'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums ${
                activeMode === 'character' && !hasUploadedPhoto
                  ? 'bg-white/10 text-white'
                  : 'bg-black/15 text-[#0A0B0E]'
              }`}
            >
              {requiredCredits} cr
            </span>
          </>
        )}
      </button>
    </div>
  );
}
