import React from 'react';
import { Sliders } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { ASSET_TABS, STUDIO_FILTER_OPTIONS } from '../assetsLibraryConstants';

export function AssetsLibraryNav({
  compact,
  activeTab,
  setActiveTab,
  assets,
  selectedStudio,
  setSelectedStudio,
  studioCounts
}) {
  return (
    <>
      {/* Tab Bar */}
      <div className={cn("px-6 border-b border-white/5 flex items-center bg-black/20 shrink-0 font-sans", compact && "px-4 border-none")}>
        <div className="flex gap-6 overflow-x-auto no-scrollbar">
          {ASSET_TABS.map(tab => {
            const count =
              tab.id === 'all'
                ? (assets.all?.length || 0)
                : tab.id === 'matrix'
                  ? (assets.characters?.filter(c => c.isMatrix).length || 0)
                  : tab.id === 'characters'
                    ? (assets.characters?.filter(c => !c.isMatrix).length || 0)
                    : (assets[tab.id]?.length || 0);

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-1 text-[9px] md:text-[10px] font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-[#D5FF40] text-[#D5FF40] drop-shadow-[0_0_10px_rgba(213,255,64,0.4)]'
                    : 'border-transparent text-[#C0C2B8]/40 hover:text-white'
                }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
                <span className={`px-1.5 py-0.5 rounded-full text-[7px] font-mono ${activeTab === tab.id ? 'bg-[#D5FF40] text-black font-bold' : 'bg-white/5 text-[#C0C2B8]/40'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Studio Filter Bar */}
      {['all', 'images', 'videos', 'upscaled'].includes(activeTab) && (
        <div className={cn("px-6 py-2.5 border-b border-white/5 bg-black/40 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0 font-sans", compact && "px-4")}>
          <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-[#C0C2B8]/60 mr-2 shrink-0">
            <Sliders className="w-3 h-3 text-[#D5FF40]" />
            <span>Studio:</span>
          </div>
          {STUDIO_FILTER_OPTIONS.map(st => {
            const isSel = selectedStudio === st.id;
            const cnt = studioCounts[st.id] ?? 0;
            return (
              <button
                key={st.id}
                onClick={() => setSelectedStudio(st.id)}
                className={cn(
                  "px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 whitespace-nowrap border shrink-0 cursor-pointer",
                  isSel
                    ? "bg-[#D5FF40] text-black border-[#D5FF40] shadow-[0_0_12px_rgba(213,255,64,0.35)]"
                    : "bg-white/5 text-[#C0C2B8]/50 border-white/10 hover:text-white hover:border-white/20"
                )}
              >
                <span>{st.icon}</span>
                <span>{st.label}</span>
                <span className={cn(
                  "px-1.5 py-0.2 rounded-full text-[7.5px] font-mono",
                  isSel ? "bg-black/20 text-black font-black" : "bg-white/5 text-[#C0C2B8]/40"
                )}>
                  {cnt}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

