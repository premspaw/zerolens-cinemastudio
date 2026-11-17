import React from 'react';
import { Search, X, Plus, ShieldCheck, Film, Image as ImageIcon } from 'lucide-react';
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
    <div className="relative rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#14161F] via-[#0C0C0E] to-black border border-[#2A2E3D] p-3.5 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden space-y-3.5">
      <div className="absolute top-0 right-0 w-80 h-full bg-gradient-to-l from-[#D5FF40]/10 to-transparent pointer-events-none" />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-6 relative z-10">
        {/* Title & Description */}
        <div className="space-y-1.5 min-w-0">
          {isAdmin && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[9px] sm:text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/40 flex items-center gap-1 shadow-[0_0_12px_rgba(239,68,68,0.2)]">
                <ShieldCheck size={11} className="text-red-400" />
                ADMIN UPLOADER ACTIVE
              </span>
            </div>
          )}

          <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight uppercase">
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
          <p className="text-[11px] sm:text-xs text-[#C0C2B8] max-w-2xl leading-relaxed">
            {isImageTab ? (
              <>
                Tap any trending image, upload your photo, describe quick changes, and{' '}
                <strong className="text-white">generate &amp; download</strong> in seconds.
              </>
            ) : (
              <>
                Pick any viral video to remix, tap <strong className="text-white">Remix</strong>, and
                upload your photo or character to recreate it in seconds.
              </>
            )}
          </p>
        </div>

        {/* Search & Admin Upload Action Button */}
        <div className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-64">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#C0C2B8]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isImageTab ? 'Search image templates...' : 'Search video templates...'}
              className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-black/60 border border-[#2A2E3D] text-white placeholder-[#C0C2B8]/50 text-xs font-medium focus:outline-none focus:border-[#D5FF40]/60 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#C0C2B8] hover:text-white cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Admin "+ Add Template" Button */}
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminUpload}
              className="px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(213,255,64,0.35)] active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
              title={isImageTab ? 'Upload New Image Template' : 'Upload New 9:16 Video Template'}
            >
              <Plus size={15} className="stroke-[3]" />
              <span className="hidden xs:inline sm:inline">Add Template</span>
              <span className="xs:hidden sm:hidden">Add</span>
            </button>
          )}
        </div>
      </div>

      {/* Video / Image Mode Switcher (Mobile-First Full Width Tabs) */}
      <div className="relative z-10 grid grid-cols-2 sm:inline-flex gap-1.5 p-1 rounded-xl sm:rounded-2xl bg-black/70 border border-[#2A2E3D]">
        <button
          type="button"
          onClick={() => setActiveMediaTab('video')}
          className={cn(
            'flex items-center justify-center gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer active:scale-[0.98]',
            !isImageTab
              ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-[0_0_20px_rgba(213,255,64,0.3)]'
              : 'text-[#C0C2B8] hover:text-white hover:bg-white/5'
          )}
        >
          <Film size={14} className={!isImageTab ? 'text-[#0C0C0E]' : 'text-[#D5FF40]'} />
          <span>Video</span>
          <span
            className={cn(
              'text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded-md',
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
            'flex items-center justify-center gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer active:scale-[0.98]',
            isImageTab
              ? 'bg-[#D5FF40] text-[#0C0C0E] shadow-[0_0_20px_rgba(213,255,64,0.3)]'
              : 'text-[#C0C2B8] hover:text-white hover:bg-white/5'
          )}
        >
          <ImageIcon size={14} className={isImageTab ? 'text-[#0C0C0E]' : 'text-[#D5FF40]'} />
          <span>Image</span>
          <span
            className={cn(
              'text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded-md',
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

