import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SlidersHorizontal, Check, ChevronDown, Sparkles } from 'lucide-react';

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
  requiredCredits
}) {
  return (
    <div className="p-3.5 border-t border-white/10 bg-black/80 backdrop-blur-xl space-y-2 font-sans">
      {/* Free Tier Announcement Banner for Regular Users */}
      {!isAdmin && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[10px] shadow-sm">
          <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
            <span>🎁</span>
            <span>{freeImagesRemaining > 0 ? (
              <>Free Trial: <strong className="text-white">{freeImagesRemaining}/3 free images</strong> left</>
            ) : (
              <span className="text-zinc-300">Free trial completed • 2 cr / image</span>
            )}</span>
          </span>
          <span className="text-[9px] font-mono text-zinc-400 uppercase tracking-wider">Nano Banana 2</span>
        </div>
      )}

      {/* Drop-up Image Engine Selector */}
      <div className="relative" ref={engineMenuRef}>
        <AnimatePresence>
          {isEngineMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="absolute bottom-full left-0 right-0 mb-2 p-1.5 rounded-2xl bg-[#0C0C0E]/95 border border-white/15 backdrop-blur-2xl shadow-[0_-12px_36px_rgba(0,0,0,0.85)] z-50 space-y-1 font-sans"
            >
              <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-white/10">
                <span className="text-[10px] font-black uppercase tracking-wider text-white/50 flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3 h-3 text-[#D5FF40]" />
                  <span>Select Image Engine</span>
                </span>
                <span className="text-[9px] font-mono text-[#D5FF40] font-bold">
                  {userCredits} Shorts Avail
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
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-white/10 border border-[#D5FF40]/50 shadow-sm'
                          : 'hover:bg-white/5 border border-transparent text-white/70 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`p-2 rounded-lg bg-black/60 border border-white/10 shrink-0 ${eng.iconColor}`}>
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-white truncate">{eng.name}</span>
                            {isSelected && (
                              <span className="flex items-center gap-0.5 text-[10px] font-bold text-[#D5FF40]">
                                <Check className="w-3 h-3" />
                                <span className="text-[9px] uppercase font-mono tracking-wider">Active</span>
                              </span>
                            )}
                          </div>
                          <p className="text-[9.5px] text-[#C0C2B8]/60 truncate leading-tight mt-0.5">
                            {eng.desc}
                          </p>
                        </div>
                      </div>

                      <span className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-md border shrink-0 ${eng.badgeColor}`}>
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
          onClick={() => setIsEngineMenuOpen(prev => !prev)}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border transition-all cursor-pointer shadow-sm ${
            isEngineMenuOpen
              ? 'bg-[#0C0C0E] border-[#D5FF40]/60 text-white shadow-[0_0_15px_rgba(213,255,64,0.15)]'
              : 'bg-[#0C0C0E]/90 border-white/10 hover:border-white/25 hover:bg-[#0C0C0E] text-white/90'
          }`}
          title="Click to select AI Image Engine (Drop-up menu)"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`p-1.5 rounded-lg bg-white/5 border border-white/10 shrink-0 ${activeEngineObj.iconColor}`}>
              <activeEngineObj.icon className="w-3.5 h-3.5" />
            </div>
            <div className="text-left min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] text-[#C0C2B8]/40 font-mono uppercase tracking-wider">Engine:</span>
                <span className="text-xs font-bold text-white truncate">{activeEngineObj.name}</span>
              </div>
              <p className="text-[9px] text-[#C0C2B8]/50 truncate leading-none mt-0.5">
                {activeEngineObj.desc}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-2">
            <span className={`text-[9.5px] font-mono font-black px-2 py-0.5 rounded-md border ${activeEngineObj.badgeColor}`}>
              {activeEngineObj.badge}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 text-white/50 transition-transform duration-200 ${
              isEngineMenuOpen ? 'rotate-180 text-[#D5FF40]' : ''
            }`} />
          </div>
        </button>
      </div>

      {/* Dynamic Mode Generate Button */}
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
        className={`w-full py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-300 flex items-center justify-center gap-2 relative overflow-hidden shadow-xl active:scale-[0.98] ${
          studio.generating || isUploading
            ? 'bg-zinc-900 border border-white/10 text-white/30 cursor-not-allowed'
            : activeMode === 'character' && !hasUploadedPhoto
              ? 'bg-white/10 hover:bg-white/15 text-white/80 border border-white/15 cursor-pointer'
              : 'bg-[#D5FF40] hover:bg-[#D5FF40]/90 text-black shadow-[0_0_25px_rgba(213,255,64,0.3)] cursor-pointer'
        }`}
      >
        {studio.generating ? (
          <>
            <div className="w-4 h-4 rounded-full border-2 border-black border-t-transparent animate-spin" />
            <span>
              {activeMode === 'character'
                ? 'Synthesizing Character Sheet...'
                : activeMode === 'location'
                ? 'Rendering Cinematic Location...'
                : 'Synthesizing Studio Prop...'}
            </span>
          </>
        ) : isUploading ? (
          <>
            <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
            <span>Uploading Reference Photo...</span>
          </>
        ) : (
          <>
            <Sparkles className={`w-4 h-4 ${
              activeMode === 'character' && !hasUploadedPhoto ? 'text-[#D5FF40]' : 'text-black'
            }`} />
            <span>
              {activeMode === 'character'
                ? (hasUploadedPhoto ? 'Generate Character Sheet' : 'Upload Front Photo to Generate')
                : activeMode === 'location'
                ? 'Generate Cinematic Location'
                : 'Generate Studio Prop'}
            </span>
            <span className={`px-2 py-0.5 rounded-md text-[9px] font-black tracking-wider ml-1 ${
              activeMode === 'character' && !hasUploadedPhoto ? 'bg-white/10 text-white/80' : 'bg-black/20 text-black'
            }`}>
              {requiredCredits} Credits
            </span>
          </>
        )}
      </button>
    </div>
  );
}

