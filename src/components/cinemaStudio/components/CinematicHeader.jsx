import React, { useState } from 'react';
import {
  ListVideo, Sparkles, FolderOpen, ChevronDown, Sliders, Trash2
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import BrandLogo from '../../common/BrandLogo';
import CoinIcon from '../../common/CoinIcon';

export function CinematicHeader({
  userCredits = 0,
  projects = [],
  activeProjectId = 'default',
  setActiveProjectId,
  filteredGalleryCount = 0,
  onClearGallery,
  onOpenProjectVault,
  onOpenNewProjectModal,
  onToggleSidePanel,
  onOpenJobs,
  activeCinemaJobs = 0,
}) {
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);

  return (
    <div className="flex items-center gap-3 px-4 py-1 border-b border-white/5 bg-black/50 backdrop-blur-xl flex-shrink-0 z-30">
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <BrandLogo size={21} className="shrink-0" />
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.18em] leading-none">Cinema Studio</p>
        </div>
      </div>

      <div className="w-px h-4 bg-white/10 flex-shrink-0" />

      {/* Coin Badge */}
      <div className="flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-400/15 border border-amber-400/40 rounded-lg">
        <CoinIcon size={13} />
        <span className="text-[10px] font-black text-amber-300 tabular-nums">{userCredits}</span>
        <span className="text-[7px] font-mono text-gray-300 uppercase tracking-widest">Coins</span>
      </div>

      {/* Project Selector Dropdown */}
      <div className="relative hidden sm:block">
        <button
          type="button"
          onClick={() => setShowProjectDropdown(prev => !prev)}
          className="flex items-center gap-1.5 bg-[#0f0f15]/95 border border-white/10 rounded-xl px-3 py-1.5 shadow-lg shadow-black/40 hover:bg-white/[0.03] active:scale-95 transition-all text-white text-[8px] font-black uppercase tracking-wider cursor-pointer select-none"
        >
          <FolderOpen size={10} className="text-[#c8f135]" />
          <span>
            {activeProjectId === 'all'
              ? 'All Folders'
              : projects.find(p => p.id === activeProjectId)?.name || 'Default Project'}
          </span>
          <ChevronDown
            size={10}
            className={cn("text-gray-400 transition-transform duration-200", showProjectDropdown && "rotate-180")}
          />
        </button>

        {showProjectDropdown && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowProjectDropdown(false)} />
            <div className="absolute left-0 mt-1.5 w-52 bg-[#0b0b0e] border border-white/10 rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.85)] py-1 z-50 overflow-hidden">
              <div className="max-h-48 overflow-y-auto custom-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setActiveProjectId('all');
                    setShowProjectDropdown(false);
                  }}
                  className={cn(
                    "w-full text-left px-3 py-2 text-[8.5px] font-black uppercase tracking-wider transition-colors flex items-center justify-between",
                    activeProjectId === 'all'
                      ? "text-[#c8f135] bg-[#c8f135]/5 font-black"
                      : "text-white/60 hover:text-white hover:bg-white/[0.02]"
                  )}
                >
                  <span>📁 All Folders / Projects</span>
                  {activeProjectId === 'all' && <span className="text-[#c8f135] text-[10px]">✓</span>}
                </button>
                {projects.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setActiveProjectId(p.id);
                      setShowProjectDropdown(false);
                    }}
                    className={cn(
                      "w-full text-left px-3 py-2 text-[8.5px] font-black uppercase tracking-wider transition-colors flex items-center justify-between",
                      p.id === activeProjectId
                        ? "text-[#c8f135] bg-[#c8f135]/5 font-black"
                        : "text-white/60 hover:text-white hover:bg-white/[0.02]"
                    )}
                  >
                    <span className="truncate">{p.name}</span>
                    {p.id === activeProjectId && <span className="text-[#c8f135] text-[10px]">✓</span>}
                  </button>
                ))}
              </div>
              <div className="border-t border-white/5 mt-1 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowProjectDropdown(false);
                    onOpenNewProjectModal();
                  }}
                  className="w-full text-left px-3 py-2 text-[8.5px] font-black uppercase tracking-wider text-[#c8f135] hover:bg-[#c8f135]/10 transition-colors flex items-center gap-1"
                >
                  <span>+ New Project...</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Universal Project Box Button */}
      <button
        type="button"
        onClick={onOpenProjectVault}
        className="flex items-center gap-1.5 bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-500/30 text-cyan-300 rounded-xl px-2.5 sm:px-3 py-1.5 shadow-[0_0_15px_rgba(6,182,212,0.15)] active:scale-95 transition-all text-[8px] font-black uppercase tracking-wider cursor-pointer select-none"
        title="Open Universal Project Box (Characters, Props, Locations, Wardrobe)"
      >
        <FolderOpen size={10} className="text-cyan-400" />
        <span>Project Box</span>
      </button>

      {/* Gallery count + clear */}
      <div className="ml-auto flex items-center gap-2">
        {onOpenJobs && (
          <button type="button" onClick={onOpenJobs} className="flex items-center gap-1 rounded-xl border border-white/15 px-2 py-1.5 text-[9px] font-bold text-neutral-200 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-lime-400">
            <ListVideo className="size-3" aria-hidden="true" /> Jobs
            {activeCinemaJobs > 0 && <span className="text-[#c8f135] tabular-nums">{activeCinemaJobs}</span>}
          </button>
        )}
        {/* Studio SidePanel Trigger */}
        <button
          onClick={onToggleSidePanel}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-violet-600/20 border border-violet-500/40 text-violet-300 text-[8.5px] font-black uppercase tracking-wider active:scale-95 transition-all"
        >
          <Sliders size={11} className="text-violet-400" />
          <span>Studio</span>
        </button>

        {filteredGalleryCount > 0 && (
          <>
            <span className="text-[8px] font-mono text-gray-500 uppercase tracking-widest hidden sm:inline">
              {filteredGalleryCount} clip{filteredGalleryCount !== 1 ? 's' : ''}
            </span>
            <button
              onClick={onClearGallery}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[7px] font-black uppercase tracking-widest text-gray-600 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all"
            >
              <Trash2 size={9} /> Clear
            </button>
          </>
        )}
      </div>
    </div>
  );
}

