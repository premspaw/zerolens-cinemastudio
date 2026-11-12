import React from "react";
import { CLAY_PRESETS } from "../clayStudioConstants";

interface ClayPresetSelectorProps {
  selectedPresetId: string;
  onSelectPreset: (id: string) => void;
}

export const ClayPresetSelector: React.FC<ClayPresetSelectorProps> = ({
  selectedPresetId,
  onSelectPreset,
}) => {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 font-['Poppins']">
      <span className="text-[11px] font-bold uppercase tracking-wider text-[#C0C2B8] shrink-0 mr-1">
        Select Topic Preset:
      </span>
      {CLAY_PRESETS.map((preset) => {
        const isSelected = selectedPresetId === preset.id;
        return (
          <button
            key={preset.id}
            onClick={() => onSelectPreset(preset.id)}
            className={`py-1.5 px-3 rounded-xl border text-[12px] font-bold flex items-center gap-1.5 shrink-0 transition-all ${
              isSelected
                ? "bg-[#D5FF40] text-black border-[#D5FF40] shadow-md shadow-[#D5FF40]/20"
                : "bg-[#0C0C0E] text-[#C0C2B8] border-white/10 hover:border-white/30 hover:text-white"
            }`}
          >
            <span>{preset.emoji}</span>
            <span>{preset.title}</span>
          </button>
        );
      })}
    </div>
  );
};

