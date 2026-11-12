import React from 'react';
import { X, Sparkles } from 'lucide-react';
import { SplitScene } from '../../context/UGCContext';

interface SplitScenesTabsProps {
  splitScenes: SplitScene[];
  activeSplitTab: number;
  onSelectTab: (index: number) => void;
  onRemoveScene: (e: React.MouseEvent, index: number) => void;
  onClearAll: () => void;
  onOpenHookModal: () => void;
}

export default function SplitScenesTabs({
  splitScenes,
  activeSplitTab,
  onSelectTab,
  onRemoveScene,
  onClearAll,
  onOpenHookModal,
}: SplitScenesTabsProps) {
  return (
    <div className="flex border-b border-white/10 overflow-x-auto no-scrollbar font-['Poppins',sans-serif]" style={{ scrollbarWidth: 'none' }}>
      <button 
        type="button"
        onClick={onOpenHookModal}
        className="min-w-[90px] py-2 px-2.5 flex items-center justify-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-[#D5FF40] bg-[#D5FF40]/5 hover:bg-[#D5FF40]/15 transition-all border-r border-white/10 shrink-0 cursor-pointer"
        title="Add a high-retention AI Visual Hook to the beginning of your script"
      >
        <Sparkles size={10} /> Add Hook
      </button>

      {splitScenes.map((sc, i) => (
        <div
          key={i}
          onClick={() => onSelectTab(i)}
          className={`min-w-[90px] sm:flex-1 py-2 px-2.5 flex items-center justify-between gap-1.5 text-[8px] font-black uppercase tracking-widest cursor-pointer transition-all border-r border-white/5 shrink-0 select-none ${
            activeSplitTab === i 
              ? 'bg-[#D5FF40]/15 text-[#D5FF40] border-b-2 border-[#D5FF40]' 
              : 'text-white/40 hover:text-white/80 hover:bg-white/[0.04]'
          }`}
        >
          <span className="truncate max-w-[130px]" title={sc.label}>{sc.label}</span>
          <button
            type="button"
            onClick={(e) => onRemoveScene(e, i)}
            title={`Remove ${sc.label}`}
            className="p-0.5 rounded-full hover:bg-white/10 text-white/30 hover:text-red-400 transition-all shrink-0 ml-1 cursor-pointer"
          >
            <X size={9} />
          </button>
        </div>
      ))}

      <button 
        type="button"
        onClick={onClearAll} 
        className="px-3 text-white/20 hover:text-white/50 transition-colors shrink-0 ml-auto border-l border-white/10 cursor-pointer"
        title="Clear all scenes"
      >
        <X size={9} />
      </button>
    </div>
  );
}

