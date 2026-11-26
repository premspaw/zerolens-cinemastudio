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
    { id: 'character', label: 'Characters', icon: UserFocus },
    { id: 'location', label: 'Locations', icon: MapTrifold },
    { id: 'prop', label: 'Props', icon: Cube },
  ];

  return (
    <header className={part === 'actions' ? 'relative z-30 font-sans' : 'relative z-30 shrink-0 px-4 py-3 border-b border-white/[0.08] bg-gradient-to-b from-[#131722]/95 to-[#0B0D13]/95 shadow-[0_6px_24px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col gap-2.5 font-sans'}>
      {part !== 'actions' && (<div className="flex items-center gap-3 min-w-0">
        {/* Recessed 3D Mode Well */}
        <div
          role="tablist"
          aria-label="Avatar Studio Modes"
          className="flex w-full items-center gap-1 p-1 rounded-2xl bg-[#07090D] border border-white/[0.07] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),0_1px_0_rgba(255,255,255,0.04)]"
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
                  'flex flex-1 items-center justify-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]',
                  isActive
                    ? 'bg-gradient-to-b from-[#E5FF73] to-[#C8F135] text-[#090B0F] border-t border-white/60 shadow-[0_3px_0_#769412,0_8px_20px_rgba(213,255,64,0.28)] -translate-y-[1px]'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.05] active:translate-y-[1px]'
                )}
              >
                <Icon weight={isActive ? 'fill' : 'duotone'} className="size-4 shrink-0" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>)}

      {/* Right: Active Project Selector + Project Box + History + Shorts */}
      {part !== 'tabs' && (<div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-[#090B10]/80 backdrop-blur-xl border border-white/[0.1] shadow-[0_10px_30px_rgba(0,0,0,0.6)]">
        {/* Active Movie Project Selector (when projects exist) */}
        {cloudProjects.length > 0 && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setProjectDropdownOpen((prev) => !prev)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#1A1F2E] to-[#111520] hover:from-[#202638] hover:to-[#151A28] border border-white/[0.1] shadow-[0_3px_0_#06080C,inset_0_1px_0_rgba(255,255,255,0.1)] active:translate-y-[1px] active:shadow-[0_1px_0_#06080C] text-xs font-semibold text-white transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
              title="Select Active Movie Project"
            >
              <span className="size-2 rounded-full bg-[#00FF87] shadow-[0_0_8px_#00FF87]" />
              <span className="max-w-[130px] truncate">
                {activeCloudProject?.title || 'Select Project'}
              </span>
              <CaretDown
                weight="bold"
                className={cn(
                  'size-3.5 text-[#9CA3AF] transition-transform duration-150',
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
                <div className="absolute left-0 mt-2 w-56 rounded-2xl bg-[#111520] border border-white/[0.12] shadow-[0_20px_50px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.1)] p-1.5 z-50">
                  <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8E95A8]">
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
                            'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left',
                            isSelected
                              ? 'bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/35'
                              : 'text-[#C0C2B8] hover:text-white hover:bg-white/[0.05] border border-transparent'
                          )}
                        >
                          <span className="truncate">{proj.title}</span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] text-[#8E95A8] tabular-nums">
                              {(proj.items || []).length}
                            </span>
                            {isSelected && <Check weight="bold" className="size-3.5 text-[#D5FF40]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 pt-1 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => {
                        setProjectDropdownOpen(false);
                        onOpenProjectBox?.();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-[#D5FF40] hover:bg-[#D5FF40]/10 transition-colors cursor-pointer"
                    >
                      Manage Project Box
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Tactile 3D Project Box Button */}
        <button
          type="button"
          onClick={onOpenProjectBox}
          aria-label="Open Project Box"
          title="Open Universal Project Box"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#1C2536] to-[#111724] hover:from-[#232E42] hover:to-[#151D2D] border border-[#D5FF40]/40 hover:border-[#D5FF40]/75 shadow-[0_3px_0_#07090E,0_6px_16px_rgba(213,255,64,0.12),inset_0_1px_0_rgba(255,255,255,0.14)] active:translate-y-[1px] active:shadow-[0_1px_0_#07090E] text-white text-xs font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
        >
          <FolderOpen weight="duotone" className="size-4 text-[#D5FF40] shrink-0" />
          <span>Project Box</span>
          <span className="text-[11px] font-extrabold px-1.5 py-0.2 rounded-md bg-[#D5FF40]/20 text-[#D5FF40] border border-[#D5FF40]/30 tabular-nums">
            {projectAssetCount}
          </span>
        </button>

        {/* Tactile 3D History Button */}
        <button
          type="button"
          onClick={() => setIsGalleryOpen(true)}
          aria-label="Open Generation History"
          title="Open Generation History"
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#1A1E2B] to-[#11141D] hover:from-[#222737] hover:to-[#151924] border border-white/[0.1] shadow-[0_3px_0_#06080C,inset_0_1px_0_rgba(255,255,255,0.1)] active:translate-y-[1px] active:shadow-[0_1px_0_#06080C] text-white text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
        >
          <ClockCounterClockwise weight="bold" className="size-4 text-[#D5FF40] shrink-0" />
          <span className="hidden sm:inline">History</span>
          <span className="text-[11px] font-bold px-1.5 py-0.2 rounded-md bg-white/[0.08] text-white tabular-nums">
            {galleryCount}
          </span>
        </button>

        {/* Recessed 3D Shorts Readout */}
        <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#07090D] border border-white/[0.08] shadow-[inset_0_2px_5px_rgba(0,0,0,0.8),0_1px_0_rgba(255,255,255,0.05)]">
          <Lightning weight="fill" className="size-4 text-[#D5FF40] shrink-0" />
          <span className="text-xs font-bold text-white tabular-nums">{userCredits}</span>
          <span className="text-[11px] text-[#8E95A8] hidden sm:inline">Shorts</span>
        </div>
      </div>)}
    </header>
  );
}
