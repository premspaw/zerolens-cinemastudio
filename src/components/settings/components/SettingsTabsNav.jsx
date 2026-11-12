import React from 'react';
import { cn } from '../../../lib/utils';

export default function SettingsTabsNav({ tabs, activeTab, setActiveTab }) {
  return (
    <div className="flex items-center overflow-x-auto no-scrollbar gap-1.5 p-1 sm:p-1.5 bg-[#0a0a12]/90 border border-white/[0.08] rounded-xl sm:rounded-2xl shrink-0 font-['Poppins',sans-serif]">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isSelected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer select-none active:scale-95 shrink-0 whitespace-nowrap",
              isSelected
                ? "bg-[#D5FF40] text-black shadow-[0_0_20px_rgba(213,255,64,0.3)] font-black"
                : "text-[#C0C2B8] hover:text-white hover:bg-white/5"
            )}
          >
            <Icon size={13} className={isSelected ? "text-black" : "text-[#C0C2B8]"} />
            <span>{tab.label}</span>
            {tab.badge && (
              <span className={cn(
                "text-[8px] sm:text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-md hidden sm:inline-block",
                isSelected ? "bg-black/20 text-black font-extrabold" : "bg-white/10 text-[#D5FF40]"
              )}>
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

