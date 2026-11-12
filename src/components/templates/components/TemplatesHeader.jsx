import React from 'react';
import { Search, X, Plus, ShieldCheck } from 'lucide-react';

export function TemplatesHeader({
  isAdmin,
  searchQuery,
  setSearchQuery,
  onOpenAdminUpload,
}) {
  return (
    <div className="relative rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#14161F] via-[#0C0C0E] to-black border border-[#2A2E3D] p-3.5 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden">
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
            Viral Video <span className="text-[#D5FF40]">Remix</span>
          </h1>
          <p className="text-[11px] sm:text-xs text-[#C0C2B8] max-w-2xl leading-relaxed">
            Pick any viral video to remix, tap <strong className="text-white">Remix</strong>, and
            upload your photo or character to recreate it in seconds.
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
              placeholder="Search templates..."
              className="w-full pl-9 pr-8 py-2 sm:py-2.5 rounded-xl bg-black/60 border border-[#2A2E3D] text-white placeholder-[#C0C2B8]/50 text-xs font-medium focus:outline-none focus:border-[#D5FF40]/60 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#C0C2B8] hover:text-white"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Admin "+ Upload Template" Button */}
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminUpload}
              className="px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(213,255,64,0.35)] active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
              title="Upload New 9:16 Template"
            >
              <Plus size={15} className="stroke-[3]" />
              <span>Add Template</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

