import React, { useState } from 'react';
import {
  UserFocus,
  MapTrifold,
  Cube,
  FolderOpen,
  ClockCounterClockwise,
  Lightning,
  CaretDown,
  Check,
} from '@phosphor-icons/react';
import { cn } from '../../../lib/utils';
import CoinIcon from '../../common/CoinIcon';

export function AvatarStudioHeader({
  activeMode,
  setActiveMode,
  onOpenProjectBox,
  cloudProjects = [],
  activeCloudProject = null,
  onSelectCloudProject,
  projectAssetCount = 0,
  setIsGalleryOpen,
  galleryCount = 0,
  userCredits = 0,
  part = 'all',
}) {
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);

  const modes = [
    { id: 'character', label: 'Character', icon: UserFocus },
    { id: 'location', label: 'Location', icon: MapTrifold },
    { id: 'prop', label: 'Prop', icon: Cube },
  ];

  if (part === 'tabs') {
    return (
      <div className="shrink-0 px-4 pt-3 pb-2 border-b border-white/[0.07] bg-[#0F1117] font-sans">
        <div
          role="tablist"
          aria-label="Character Sheet Modes"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#08090D] border border-white/[0.07]"
        >
          {modes.map((mode) => {
            const Icon = mode.icon;
            const isActive = activeMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveMode(mode.id)}
                className={cn(
                  'flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                  isActive
                    ? 'bg-[#D5FF40] text-[#0A0B0E]'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.04]'
                )}
              >
                <Icon weight={isActive ? 'fill' : 'duotone'} className="size-4 shrink-0" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Floating overlay pill inside the stage box — matches 3D Deck / Grid Wall / Spotlight overlay bar
  return (
    <div className="flex flex-wrap items-center p-1 rounded-2xl bg-[#07090D]/90 border border-white/[0.1] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-xl gap-1 font-sans">
      {cloudProjects.length > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setProjectDropdownOpen((prev) => !prev)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl hover:bg-white/[0.06] text-[11px] font-bold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
            title="Select Active Project"
          >
            <span className="size-2 rounded-full bg-[#00FF87]" />
            <span className="max-w-[110px] truncate">
              {activeCloudProject?.title || 'Project'}
            </span>
            <CaretDown
              weight="bold"
              className={cn(
                'size-3 text-[#9CA3AF] transition-transform duration-150',
                projectDropdownOpen && 'rotate-180 text-[#D5FF40]'
              )}
            />
          </button>

          {projectDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setProjectDropdownOpen(false)}
              />
              <div className="absolute left-0 mt-2 w-56 rounded-2xl bg-[#111520] border border-white/[0.12] shadow-2xl p-1.5 z-50">
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#7E828E]">
                  Active Project Box
                </div>
                <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-0.5">
                  {cloudProjects.map((proj) => {
                    const isSelected = proj.id === activeCloudProject?.id;
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => {
                          onSelectCloudProject?.(proj.id);
                          setProjectDropdownOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left',
                          isSelected
                            ? 'bg-[#D5FF40]/15 text-[#D5FF40]'
                            : 'text-[#C0C2B8] hover:text-white hover:bg-white/[0.05]'
                        )}
                      >
                        <span className="truncate">{proj.title}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] text-[#7E828E] tabular-nums">
                            {(proj.items || []).length}
                          </span>
                          {isSelected && <Check weight="bold" className="size-3.5 text-[#D5FF40]" />}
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
        onClick={onOpenProjectBox}
        aria-label="Open Project Box"
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-[11px] font-bold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
      >
        <FolderOpen weight="duotone" className="size-3.5 text-[#D5FF40] shrink-0" />
        <span>Project Box</span>
        <span className="text-[10.5px] font-bold px-1.5 rounded-md bg-[#D5FF40]/15 text-[#D5FF40] tabular-nums">
          {projectAssetCount}
        </span>
      </button>

      <button
        type="button"
        onClick={() => setIsGalleryOpen?.(true)}
        aria-label="Open History"
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl hover:bg-white/[0.07] text-[11px] font-bold text-[#C0C2B8] hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
      >
        <ClockCounterClockwise weight="bold" className="size-3.5 text-[#D5FF40] shrink-0" />
        <span className="hidden sm:inline">History</span>
        <span className="text-[10.5px] font-bold px-1.5 rounded-md bg-white/[0.08] text-white tabular-nums">
          {galleryCount}
        </span>
      </button>

      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-black/40 border border-amber-400/20">
        <CoinIcon size={15} />
        <span className="text-[11px] font-bold text-amber-200 tabular-nums">{userCredits}</span>
        <span className="text-[10.5px] text-[#8E95A8] hidden sm:inline">Coins</span>
      </div>
    </div>
  );
}
