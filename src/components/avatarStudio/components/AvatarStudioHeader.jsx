import React from 'react';
import {
  UserFocus,
  MapTrifold,
  Cube,
  Folders,
  ClockCounterClockwise,
  Lightning,
} from '@phosphor-icons/react';

export function AvatarStudioHeader({
  activeMode,
  setActiveMode,
  openProjectVault,
  projectAssetCount,
  setIsGalleryOpen,
  galleryCount,
  userCredits,
}) {
  const modes = [
    { id: 'character', label: 'Characters', icon: UserFocus },
    { id: 'location', label: 'Locations', icon: MapTrifold },
    { id: 'prop', label: 'Props', icon: Cube },
  ];

  return (
    <header className="border-b border-[#242836] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 bg-[#0A0B0E]/90 backdrop-blur-xl shrink-0 z-20 font-sans">
      {/* Mode Switcher */}
      <div className="flex items-center bg-[#12141C] border border-[#242836] rounded-xl p-1 gap-1">
        {modes.map((mode) => {
          const Icon = mode.icon;
          const isActive = activeMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setActiveMode(mode.id)}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#D5FF40] text-[#0A0B0E] shadow-sm'
                  : 'text-[#9CA3AF] hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon weight={isActive ? 'fill' : 'duotone'} className="size-4 shrink-0" />
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>

      {/* Right side actions: Project Box, History, Shorts */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            if (openProjectVault) {
              const targetCat =
                activeMode === 'character'
                  ? 'avatar'
                  : activeMode === 'location'
                  ? 'location'
                  : 'prop';
              openProjectVault(targetCat);
            }
          }}
          aria-label="Open Project Box"
          title="Open Project Box"
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#242836] bg-[#12141C] hover:bg-[#181C26] hover:border-[#D5FF40]/40 text-white transition-colors cursor-pointer"
        >
          <Folders weight="duotone" className="size-4 text-[#D5FF40] shrink-0" />
          <span className="text-xs font-medium hidden md:inline">Project Box</span>
          <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-[#D5FF40]/15 text-[#D5FF40] tabular-nums">
            {projectAssetCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIsGalleryOpen(true)}
          aria-label="Open Generation History"
          title="Open Generation History"
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#D5FF40]/35 hover:border-[#D5FF40] bg-[#D5FF40]/10 hover:bg-[#D5FF40]/15 text-[#D5FF40] text-xs font-semibold transition-colors cursor-pointer"
        >
          <ClockCounterClockwise weight="bold" className="size-4 shrink-0" />
          <span className="hidden sm:inline">History</span>
          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-[#D5FF40] text-[#0A0B0E] tabular-nums">
            {galleryCount}
          </span>
        </button>

        <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#242836] bg-[#12141C]">
          <Lightning weight="fill" className="size-4 text-[#D5FF40] shrink-0" />
          <span className="text-xs font-bold text-white tabular-nums">{userCredits}</span>
          <span className="text-[11px] text-[#9CA3AF] hidden sm:inline">Shorts</span>
        </div>
      </div>
    </header>
  );
}
