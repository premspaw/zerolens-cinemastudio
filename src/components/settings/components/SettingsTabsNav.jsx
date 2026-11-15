import React from 'react';
import { cn } from '../../../lib/utils';

export default function SettingsTabsNav({ tabs, activeTab, setActiveTab }) {
  return (
    <nav
      aria-label="Settings sections"
      className="flex items-center overflow-x-auto no-scrollbar gap-1.5 p-1.5 bg-[#11131A] border border-white/10 rounded-xl shrink-0"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isSelected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer select-none shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]",
              tab.mobileHidden && "hidden md:flex",
              isSelected
                ? "bg-[#D5FF40] text-black"
                : "text-zinc-400 hover:text-white hover:bg-white/[0.06]"
            )}
          >
            <Icon className={cn("size-3.5 shrink-0", isSelected ? "text-black" : "text-zinc-400")} />
            <span>{tab.label}</span>
            {tab.badge && (
              <span
                className={cn(
                  "text-[10px] font-mono font-bold px-1.5 py-0.5 rounded tabular-nums",
                  isSelected
                    ? "bg-black/15 text-black"
                    : "bg-white/[0.07] text-[#D5FF40]"
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
