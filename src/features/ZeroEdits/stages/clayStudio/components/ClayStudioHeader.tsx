import React from "react";
import { Sparkles, Film, BookOpen } from "lucide-react";
import { ClayTopicPreset } from "../clayStudioConstants";
import type { HeaderTab } from "@zeroedits/components/AppleDockNav";

interface ClayStudioHeaderProps {
  currentPreset: ClayTopicPreset;
  onSendScriptToStudio?: (scriptText: string, title?: string) => void;
  onSendToScriptBank?: (topic: string) => void;
  onSwitchToTab?: (tab: HeaderTab) => void;
}

export const ClayStudioHeader: React.FC<ClayStudioHeaderProps> = ({
  currentPreset,
  onSendScriptToStudio,
  onSendToScriptBank,
  onSwitchToTab,
}) => {
  return (
    <div className="w-full bg-[#0C0C0E]/90 border border-white/10 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 font-['Poppins']">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30">
            Clay 3D Template Engine
          </span>
          <span className="text-[11px] text-[#C0C2B8] flex items-center gap-1 font-semibold">
            <Sparkles size={13} className="text-[#D5FF40]" />
            Plasticine Stop-Motion • 9:16 Vertical Reel
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          Clay 3D Reel Studio & Director
        </h1>
        <p className="text-[13px] text-[#C0C2B8] mt-0.5">
          Deterministic Remotion physics compositor + Meta Wonder & Veo/Kling prompts for tactile stop-motion storytelling.
        </p>
      </div>

      {/* Action Hub */}
      <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
        <button
          onClick={() => {
            if (onSendScriptToStudio) {
              onSendScriptToStudio(
                `${currentPreset.hookLine}\n${currentPreset.subtitle}\n\n${currentPreset.explanation}`,
                currentPreset.title
              );
            } else if (onSwitchToTab) {
              onSwitchToTab("edit");
            }
          }}
          className="py-2 px-4 rounded-xl border border-[#D5FF40]/30 bg-[#D5FF40] text-black text-[12px] font-bold flex items-center gap-1.5 shadow-md shadow-[#D5FF40]/20 hover:scale-105 active:scale-95 transition"
        >
          <Film size={14} />
          <span>Open in Video Studio</span>
        </button>

        <button
          onClick={() => {
            if (onSendToScriptBank) {
              onSendToScriptBank(currentPreset.title);
            } else if (onSwitchToTab) {
              onSwitchToTab("script");
            }
          }}
          className="py-2 px-4 rounded-xl border border-white/10 bg-[#18181B] hover:bg-white/10 text-white text-[12px] font-bold flex items-center gap-1.5 transition"
        >
          <BookOpen size={14} />
          <span>Send to Script Bank</span>
        </button>
      </div>
    </div>
  );
};

