import React from "react";
import { Check, Lock, ArrowRight } from "lucide-react";
import type { ProjectFormatType } from "@zeroedits/lib/studio-projects";

interface ReelModalFooterProps {
  activeTab: "create" | "saved";
  selectedFormat: ProjectFormatType;
  saveSuccessMsg: string | null;
  isSaving: boolean;
  onClose: () => void;
  onLaunchProject: () => void;
}

export default function ReelModalFooter({
  activeTab,
  selectedFormat,
  saveSuccessMsg,
  isSaving,
  onClose,
  onLaunchProject,
}: ReelModalFooterProps) {
  return (
    <div className="px-5 py-3.5 border-t-2 border-[#2A2E3D] bg-[#0A0B0E] flex items-center justify-between shrink-0 font-['Poppins',sans-serif]">
      <div className="flex items-center gap-2">
        {saveSuccessMsg ? (
          <span className="text-emerald-500 mono text-[11px] font-bold flex items-center gap-1">
            <Check size={14} /> {saveSuccessMsg}
          </span>
        ) : (
          <span className="mono text-[10.5px] text-[#C0C2B8]">
            {selectedFormat === "series"
              ? "Every episode will match this exact tone & voiceover."
              : "Database will lock all selections for consistent generation."}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl border border-[#2A2E3D] bg-[#14161D] text-white text-[12px] font-bold hover:bg-[#0A0B0E] transition cursor-pointer"
        >
          Cancel
        </button>

        {activeTab === "create" && (
          <button
            type="button"
            disabled={isSaving}
            onClick={onLaunchProject}
            className="px-5 py-2 rounded-xl border-2 border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] text-[12.5px] font-black flex items-center gap-2 shadow-[0_4px_16px_rgba(0,0,0,0.5)] active:translate-x-[1px] active:translate-y-[1px] transition cursor-pointer"
          >
            {isSaving ? (
              <span>Locking Database...</span>
            ) : (
              <>
                <Lock size={13} />
                <span>Lock Memory &amp; Launch Studio Reel</span>
                <ArrowRight size={13} />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

