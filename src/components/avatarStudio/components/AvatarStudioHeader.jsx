import React from 'react';
import { User, Compass, Sword, FolderKanban, History, Zap } from 'lucide-react';

export function AvatarStudioHeader({
  activeMode,
  setActiveMode,
  openProjectVault,
  projectAssetCount,
  setIsGalleryOpen,
  galleryCount,
  userCredits
}) {
  return (
    <header className="h-14 border-b border-white/10 px-5 flex items-center justify-between bg-black/40 backdrop-blur-xl shrink-0 z-20 font-sans">
      <div className="flex items-center gap-3">
        {/* 3 Production Mode Switcher Tabs */}
        <div className="flex items-center bg-[#0C0C0E] border border-white/10 rounded-xl p-1 gap-1 shadow-inner">
          <button
            type="button"
            onClick={() => setActiveMode('character')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeMode === 'character'
                ? 'bg-[#D5FF40] text-black shadow-md font-black'
                : 'text-[#C0C2B8]/70 hover:text-white hover:bg-white/5 font-semibold'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Characters</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode('location')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeMode === 'location'
                ? 'bg-[#D5FF40] text-black shadow-md font-black'
                : 'text-[#C0C2B8]/70 hover:text-white hover:bg-white/5 font-semibold'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Locations</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode('prop')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeMode === 'prop'
                ? 'bg-[#D5FF40] text-black shadow-md font-black'
                : 'text-[#C0C2B8]/70 hover:text-white hover:bg-white/5 font-semibold'
            }`}
          >
            <Sword className="w-3.5 h-3.5" />
            <span>Props</span>
          </button>
        </div>
      </div>

      {/* Right side actions: Project Box, Gallery, Credit Balance */}
      <div className="flex items-center gap-2.5">
        {/* Project Box Button */}
        <button
          type="button"
          onClick={() => {
            if (openProjectVault) {
              const targetCat = activeMode === 'character' ? 'avatar' : activeMode === 'location' ? 'location' : 'prop';
              openProjectVault(targetCat);
            }
          }}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 hover:border-[#D5FF40]/50 text-white transition-all cursor-pointer group shadow-sm"
          title="Open Project Box & Asset Vault"
        >
          <FolderKanban className="w-3.5 h-3.5 text-[#D5FF40] group-hover:scale-110 transition-transform" />
          <span className="text-xs font-bold">Project Box</span>
          <span className="text-[10px] font-mono font-black px-1.5 py-0.2 rounded-md bg-[#D5FF40]/20 text-[#D5FF40] border border-[#D5FF40]/30">
            {projectAssetCount}
          </span>
        </button>

        {/* Studio Gallery Drawer Toggle */}
        <button
          type="button"
          onClick={() => setIsGalleryOpen(true)}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-[#D5FF40]/40 hover:border-[#D5FF40] bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 text-[#D5FF40] text-xs font-bold transition-all shadow-[0_0_15px_rgba(213,255,64,0.12)] cursor-pointer group"
          title="Open Generation History"
        >
          <History className="w-4 h-4 text-[#D5FF40] group-hover:rotate-[-30deg] transition-transform" />
          <span>History</span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-[#D5FF40] text-black font-black">
            {galleryCount}
          </span>
        </button>

        {/* Credit balance badge */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 bg-[#0C0C0E]/80">
          <Zap className="w-3.5 h-3.5 text-[#D5FF40]" />
          <span className="text-xs font-bold text-white font-mono">
            {userCredits} <span className="text-[10px] text-[#C0C2B8]/50 font-normal">Shorts</span>
          </span>
        </div>
      </div>
    </header>
  );
}

