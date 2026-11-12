import React from "react";
import { motion } from "framer-motion";
import { RefreshCw, Check } from "lucide-react";
import {
  CreatorLaptopDoodle,
  PencilAscendingStepsDoodle,
  HighFiveCelebrationDoodle,
  DoodleFlourishCurl,
} from "@zeroedits/components/ScriptAngleCardDoodles";

interface StoryBankAngleChoicesProps {
  scriptAngles: any[];
  selectedOptionIndex: number;
  handleSelectOption: (idx: number) => void;
  handleRegenerateAngle: () => void;
}

export default function StoryBankAngleChoices({
  scriptAngles,
  selectedOptionIndex,
  handleSelectOption,
  handleRegenerateAngle,
}: StoryBankAngleChoicesProps) {
  return (
    <div className="font-['Poppins',sans-serif]">
      <div className="flex items-center justify-between mb-2 px-0.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] mono uppercase tracking-wider font-bold text-white">
            Suggested Script Angles (3 Choices):
          </span>
          <span className="text-[10px] mono text-[#C0C2B8]">tap any card to preview full script</span>
        </div>
        <button
          type="button"
          onClick={handleRegenerateAngle}
          className="text-[10px] mono text-[#C0C2B8] hover:text-[#D5FF40] flex items-center gap-1 cursor-pointer font-medium transition"
        >
          <RefreshCw size={11} /> Refresh Angles
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4 relative">
        {scriptAngles.map((opt, idx) => {
          const isSelected = selectedOptionIndex === idx;
          return (
            <motion.div
              key={opt.id}
              data-angle-option={idx}
              onClick={() => handleSelectOption(idx)}
              whileHover={{ y: -6, transition: { duration: 0.2, ease: "easeOut" } }}
              whileTap={{ scale: 0.98 }}
              className={`relative p-5 sm:p-5.5 rounded-[24px] sm:rounded-[28px] border-2 transition-all cursor-pointer flex flex-col justify-between overflow-hidden ${
                isSelected
                  ? "bg-[#14161D] border-[#D5FF40] shadow-[0_8px_30px_rgba(213,255,64,0.15)] ring-1 ring-[#D5FF40]"
                  : "bg-[#14161D] border-[#2A2E3D] hover:border-[#D5FF40]/60 shadow-[0_8px_20px_rgba(0,0,0,0.4)]"
              }`}
            >
              {/* Top Centered Subtitle Badge */}
              <div className="text-center mb-1">
                <span className="mono text-[10px] tracking-[0.16em] uppercase font-bold text-[#C0C2B8]">
                  {opt.subtitle || "YOU ONLY NEED ONE SCRIPT"}
                </span>
              </div>

              {/* Main Title */}
              <div className="text-center px-1 mb-1">
                <h3 className="text-[15px] sm:text-[16px] font-black text-white leading-[1.25] tracking-tight">
                  {opt.title}
                </h3>
                <p className="mt-1 text-[11px] text-[#C0C2B8] italic line-clamp-2 leading-relaxed">
                  &ldquo;{opt.hook}&rdquo;
                </p>
              </div>

              {/* Animated Doodle Illustration */}
              <div className="my-1 py-1 flex items-center justify-center">
                {idx === 0 && <CreatorLaptopDoodle isSelected={isSelected} />}
                {idx === 1 && <PencilAscendingStepsDoodle isSelected={isSelected} />}
                {idx === 2 && <HighFiveCelebrationDoodle isSelected={isSelected} />}
              </div>

              {/* Card Footer / Metrics + Selection Indicator */}
              <div className="mt-2 pt-2.5 border-t border-[#2A2E3D] flex items-center justify-between text-[10.5px] mono">
                <span className="text-[#C0C2B8]">{opt.targetLength} · ~45w</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-[#D5FF40] bg-[#0C0C0E] border border-[#2A2E3D] px-2 py-0.5 rounded-full">
                    {opt.metrics.hookRate} hook
                  </span>
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-[#D5FF40] text-[#0A0B0E] grid place-items-center">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </div>
              </div>

              {/* Selected Active Top Pill */}
              {isSelected && (
                <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-[#D5FF40] text-[#0A0B0E] text-[9px] mono font-bold uppercase tracking-wide flex items-center gap-1 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0A0B0E] animate-pulse" />
                  <span>Active</span>
                </div>
              )}
            </motion.div>
          );
        })}

        {/* Decorative flourish curl doodle */}
        <div className="hidden md:block absolute -bottom-3 -right-3 pointer-events-none opacity-40">
          <DoodleFlourishCurl />
        </div>
      </div>
    </div>
  );
}

