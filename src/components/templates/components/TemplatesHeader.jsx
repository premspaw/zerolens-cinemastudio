import React from 'react';
import { Search, X, Plus, Film, Image as ImageIcon } from 'lucide-react';
import { cn } from '../../../lib/utils';

export function TemplatesHeader({
  isAdmin,
  activeMediaTab,
  setActiveMediaTab,
  videoCount = 0,
  imageCount = 0,
  searchQuery,
  setSearchQuery,
  onOpenAdminUpload,
}) {
  const isImageTab = activeMediaTab === 'image';

  return (
    <div className="relative rounded-2xl bg-gradient-to-br from-[#14161F] via-[#0C0C0E] to-black border border-[#2A2E3D] p-2.5 sm:p-4 shadow-[0_14px_36px_rgba(0,0,0,0.75)] overflow-hidden space-y-2.5">
      <div className="absolute top-0 right-0 w-72 h-full bg-gradient-to-l from-[#D5FF40]/10 to-transparent pointer-events-none" />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4 relative z-10">
        {/* Compact Title & Short Inline Sentence */}
        <div className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2.5 min-w-0">
          <h1 className="text-base sm:text-xl font-black text-white tracking-tight uppercase shrink-0">
            {isImageTab ? (
              <>
                Trending Image <span className="text-[#D5FF40]">Remix</span>
              </>
            ) : (
              <>
                Viral Video <span className="text-[#D5FF40]">Remix</span>
              </>
            )}
          </h1>
          <p className="text-[11px] text-[#C0C2B8]/85 truncate">
            {isImageTab
              ? 'Tap any image, upload your photo, and remix in seconds.'
              : 'Pick a viral video and remix it with your photo in seconds.'}
          </p>
        </div>

        {/* Compact Search & Admin Upload Action Button */}
        <div className="flex items-center gap-1.5 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-52">
            <Search
              size={12}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#C0C2B8]/80"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isImageTab ? 'Search images...' : 'Search videos...'}
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-black/60 border border-[#2A2E3D] text-white placeholder-[#C0C2B8]/50 text-[11px] font-medium focus:outline-none focus:border-[#D5FF40]/60 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#C0C2B8] hover:text-white cursor-pointer"
              >
                <X size={11} />
              </button>
            )}
          </div>

          {/* Admin "+ Add" Button */}
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminUpload}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-[11px] uppercase tracking-wider transition-all shadow-[0_0_16px_rgba(213,255,64,0.3)] active:scale-95 cursor-pointer flex items-center justify-center gap-1 shrink-0"
              title={isImageTab ? 'Upload New Image Template' : 'Upload New 9:16 Video Template'}
            >
              <Plus size={13} className="stroke-[3]" />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>

      {/* Video / Image Mode Switcher */}
      <div className="relative z-10 grid grid-cols-2 sm:inline-flex gap-1 p-1 rounded-xl bg-black/70 border border-[#2A2E3D]">
        <button
          type="button"
          onClick={() => setActiveMediaTab('video')}
          className={cn(
            'flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer active:scale-[0.98]',
            !isImageTab
              ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-[0_0_16px_rgba(213,255,64,0.3)]'
              : 'text-[#C0C2B8] hover:text-white hover:bg-white/5'
          )}
        >
          <Film size={13} className={!isImageTab ? 'text-[#0C0C0E]' : 'text-[#D5FF40]'} />
          <span>Video</span>
          <span
            className={cn(
              'text-[9.5px] font-mono font-extrabold px-1.5 py-0.5 rounded-md',
              !isImageTab ? 'bg-black/20 text-[#0C0C0E]' : 'bg-white/10 text-[#C0C2B8]'
            )}
          >
            {videoCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMediaTab('image')}
          className={cn(
            'flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer active:scale-[0.98]',
            isImageTab
              ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-[0_0_16px_rgba(213,255,64,0.3)]'
              : 'text-[#C0C2B8] hover:text-white hover:bg-white/5'
          )}
        >
          <ImageIcon size={13} className={isImageTab ? 'text-[#0C0C0E]' : 'text-[#D5FF40]'} />
          <span>Image</span>
          <span
            className={cn(
              'text-[9.5px] font-mono font-extrabold px-1.5 py-0.5 rounded-md',
              isImageTab ? 'bg-black/20 text-[#0C0C0E]' : 'bg-white/10 text-[#C0C2B8]'
            )}
          >
            {imageCount}
          </span>
        </button>
      </div>
    </div>
  );
}

