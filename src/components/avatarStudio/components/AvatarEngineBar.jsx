import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle,
  CaretDown,
  Sparkle,
  SpinnerGap,
  Gift,
} from '@phosphor-icons/react';
import { cn } from '../../../lib/utils';

const RATIOS = ['16:9', '1:1', '9:16'];
const NANO3_SIZES = ['1K', '2K', '4K'];

export function AvatarEngineBar({
  isAdmin,
  freeImagesRemaining,
  isEngineMenuOpen,
  setIsEngineMenuOpen,
  engineMenuRef,
  ENGINES,
  selectedEngine,
  handleSelectEngine,
  activeEngineObj,
  aspectRatio = '16:9',
  setAspectRatio,
  imageSize = '2K',
  setImageSize,
  activeMode,
  handleGenerateCharacter,
  handleGenerateLocation,
  handleGenerateProp,
  studio,
  isUploading,
  requiredCredits,
}) {
  const [openMenu, setOpenMenu] = useState(null); // 'ratio' | 'size' | null
  const controlsMenuRef = useRef(null);
  const isNano3 = selectedEngine === 'gemini-nano-banana-3' || selectedEngine === 'banana2';

  useEffect(() => {
    if (!openMenu) return undefined;
    const onOutside = (e) => {
      if (controlsMenuRef.current && !controlsMenuRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
    };
  }, [openMenu]);

  return (
    <div className="px-3 pt-2.5 pb-2 md:p-3.5 border-t border-white/[0.08] bg-[#0C0E14] space-y-2.5 font-sans">
      {!isAdmin && freeImagesRemaining > 0 && (selectedEngine === 'gemini-nano-banana-3' || selectedEngine === 'banana2') && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs">
          <span className="flex items-center gap-1.5 text-emerald-300 font-medium truncate">
            <Gift weight="duotone" className="size-4 shrink-0 text-emerald-400" />
            <span>
              Free Trial: <strong className="text-white tabular-nums">{freeImagesRemaining}/3</strong> left
            </span>
          </span>
          <span className="text-[11px] font-semibold text-emerald-300 shrink-0">2K Output</span>
        </div>
      )}

      {/* Model Selector + Aspect Ratio Dropdown + Resolution Dropdown (Single Clean Row on Mobile & Desktop) */}
      <div className="flex items-center gap-1.5" ref={controlsMenuRef}>
        <div className="relative flex-1 min-w-0" ref={engineMenuRef}>
          <AnimatePresence>
            {isEngineMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
                className="absolute bottom-full left-0 w-[320px] max-w-[calc(100vw-2rem)] mb-2 p-2 rounded-xl bg-[#12151E] border border-white/[0.12] shadow-2xl z-50 space-y-1"
              >
                {ENGINES.map((eng) => {
                  const isSelected = selectedEngine === eng.id;
                  const IconComp = eng.icon;
                  return (
                    <button
                      key={eng.id}
                      type="button"
                      onClick={() => {
                        handleSelectEngine(eng.id);
                        setIsEngineMenuOpen(false);
                      }}
                      className={cn(
                        'w-full flex items-center justify-between p-2 rounded-lg text-left transition-colors cursor-pointer border',
                        isSelected
                          ? 'bg-[#1B202D] border-[#D5FF40]/50'
                          : 'bg-transparent hover:bg-white/[0.05] border-transparent text-[#9CA3AF] hover:text-white'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={cn(
                            'size-8 rounded-lg bg-[#08090D] border border-white/[0.08] flex items-center justify-center shrink-0',
                            eng.iconColor
                          )}
                        >
                          <IconComp weight="duotone" className="size-4" />
                        </div>
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-white truncate">{eng.name}</span>
                            {isSelected && (
                              <CheckCircle weight="fill" className="size-3.5 text-[#D5FF40] shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-[#7E828E] truncate">{eng.desc}</p>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'text-[10.5px] font-bold px-2 py-0.5 rounded border shrink-0 tabular-nums',
                          eng.badgeColor
                        )}
                      >
                        {eng.badge}
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={() => setIsEngineMenuOpen((prev) => !prev)}
            className={cn(
              'w-full flex items-center justify-between px-2.5 py-2 rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
              isEngineMenuOpen
                ? 'bg-[#181C27] border-[#D5FF40]/60 text-white'
                : 'bg-[#141720] hover:bg-[#191D28] border-white/[0.09] text-white'
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              <activeEngineObj.icon
                weight="duotone"
                className={cn('size-4 shrink-0', activeEngineObj.iconColor)}
              />
              <span className="text-xs font-bold text-white truncate">
                {activeEngineObj.shortName}
              </span>
            </div>
            <CaretDown
              weight="bold"
              className={cn(
                'size-3.5 text-[#9CA3AF] shrink-0 ml-1.5 transition-transform duration-150',
                isEngineMenuOpen && 'rotate-180 text-[#D5FF40]'
              )}
            />
          </button>
        </div>

        {/* Aspect Ratio Dropdown (default 16:9) */}
        <div className="relative shrink-0">
          <AnimatePresence>
            {openMenu === 'ratio' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
                className="absolute bottom-full right-0 mb-2 w-24 p-1 rounded-xl bg-[#12151E] border border-white/[0.12] shadow-2xl z-50 space-y-0.5"
              >
                {RATIOS.map((ratio) => {
                  const active = aspectRatio === ratio;
                  return (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => {
                        setAspectRatio?.(ratio);
                        setOpenMenu(null);
                      }}
                      className={cn(
                        'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer',
                        active
                          ? 'bg-[#1C202D] text-[#D5FF40]'
                          : 'text-[#9CA3AF] hover:bg-white/[0.06] hover:text-white'
                      )}
                    >
                      <span>{ratio}</span>
                      {active && <CheckCircle weight="fill" className="size-3.5 text-[#D5FF40]" />}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
          <button
            type="button"
            aria-label="Aspect Ratio"
            onClick={() => {
              setIsEngineMenuOpen(false);
              setOpenMenu((prev) => (prev === 'ratio' ? null : 'ratio'));
            }}
            className={cn(
              'flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold tabular-nums transition-colors cursor-pointer',
              openMenu === 'ratio'
                ? 'bg-[#181C27] border-[#D5FF40]/60 text-[#D5FF40]'
                : 'bg-[#141720] hover:bg-[#191D28] border-white/[0.09] text-white'
            )}
          >
            <span>{aspectRatio}</span>
            <CaretDown
              weight="bold"
              className={cn('size-3 text-[#9CA3AF] transition-transform', openMenu === 'ratio' && 'rotate-180 text-[#D5FF40]')}
            />
          </button>
        </div>

        {/* Nano Banana 3 Resolution Dropdown (1K / 2K / 4K, default 2K) */}
        {isNano3 && (
          <div className="relative shrink-0">
            <AnimatePresence>
              {openMenu === 'size' && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.14, ease: 'easeOut' }}
                  className="absolute bottom-full right-0 mb-2 w-24 p-1 rounded-xl bg-[#12151E] border border-white/[0.12] shadow-2xl z-50 space-y-0.5"
                >
                  {NANO3_SIZES.map((sz) => {
                    const active = imageSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          setImageSize?.(sz);
                          setOpenMenu(null);
                        }}
                        className={cn(
                          'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer',
                          active
                            ? 'bg-[#1C202D] text-[#D5FF40]'
                            : 'text-[#9CA3AF] hover:bg-white/[0.06] hover:text-white'
                        )}
                      >
                        <span>{sz}</span>
                        {active && <CheckCircle weight="fill" className="size-3.5 text-[#D5FF40]" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
            <button
              type="button"
              aria-label="Output Resolution"
              onClick={() => {
                setIsEngineMenuOpen(false);
                setOpenMenu((prev) => (prev === 'size' ? null : 'size'));
              }}
              className={cn(
                'flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold tabular-nums transition-colors cursor-pointer',
                openMenu === 'size'
                  ? 'bg-[#181C27] border-[#D5FF40]/60 text-[#D5FF40]'
                  : 'bg-[#141720] hover:bg-[#191D28] border-white/[0.09] text-[#D5FF40]'
              )}
            >
              <span>{imageSize}</span>
              <CaretDown
                weight="bold"
                className={cn('size-3 text-[#9CA3AF] transition-transform', openMenu === 'size' && 'rotate-180 text-[#D5FF40]')}
              />
            </button>
          </div>
        )}
      </div>

      {/* Primary Generate Button */}
      <button data-zl-action="generate"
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
          'w-full py-3 px-4 rounded-xl text-sm font-extrabold transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
          studio.generating || isUploading
            ? 'bg-[#161922] border border-white/[0.07] text-[#6B7280] cursor-not-allowed'
            : 'bg-gradient-to-b from-[#E5FF73] via-[#D5FF40] to-[#BCE826] hover:brightness-105 text-[#090B0F] border-t border-white/65 shadow-[0_4px_0_#6E8B10,0_12px_28px_rgba(213,255,64,0.28)] active:translate-y-[2px] active:shadow-[0_2px_0_#6E8B10] cursor-pointer'
        )}
      >
        {studio.generating ? (
          <>
            <SpinnerGap weight="bold" className="size-4 animate-spin" />
            <span>Generating {imageSize} Image</span>
          </>
        ) : isUploading ? (
          <>
            <SpinnerGap weight="bold" className="size-4 animate-spin" />
            <span>Uploading Reference</span>
          </>
        ) : (
          <>
            <Sparkle weight="fill" className="size-4 text-[#0A0B0E]" />
            <span>
              {activeMode === 'character'
                ? 'Generate Character Sheet'
                : activeMode === 'location'
                ? 'Generate Location'
                : 'Generate Prop'}
            </span>
            <span className="px-1.5 py-0.5 rounded text-xs font-bold tabular-nums bg-black/15 text-[#0A0B0E]">
              {requiredCredits === 0 ? 'FREE' : `${requiredCredits} cr`}
            </span>
          </>
        )}
      </button>
    </div>
  );
}
