import React from "react";
import { Plus, Database, X } from "lucide-react";

interface ReelModalHeaderProps {
  activeTab: "create" | "saved";
  setActiveTab: (tab: "create" | "saved") => void;
  onClose: () => void;
}

export default function ReelModalHeader({
  activeTab,
  setActiveTab,
  onClose,
}: ReelModalHeaderProps) {
  return (
    <div className="px-5 py-4 border-b-2 border-[#2A2E3D] bg-[#0A0B0E] flex items-center justify-between shrink-0 font-['Poppins',sans-serif]">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#D5FF40] text-[#0A0B0E] grid place-items-center shadow-[0_4px_16px_rgba(0,0,0,0.5)] border border-[#2A2E3D]">
          <Plus size={22} strokeWidth={2.5} />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[17px] font-black uppercase tracking-tight text-white">
              New Studio Reel &amp; Series Launch
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#0F172A] text-white mono text-[9.5px] font-bold">
              DATABASE MEMORY
            </span>
          </div>
          <p className="text-[12px] text-[#C0C2B8] font-medium">
            Lock tone, voiceover, and animation styling into a persistent project database.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Tabs */}
        <div className="flex p-0.5 rounded-xl border border-[#2A2E3D] bg-[#0A0B0E]">
          <button
            type="button"
            onClick={() => setActiveTab("create")}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
              activeTab === "create"
                ? "bg-[#0F172A] text-white shadow-xs"
                : "text-[#C0C2B8] hover:text-white"
            }`}
          >
            + Create New
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("saved")}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
              activeTab === "saved"
                ? "bg-[#0F172A] text-white shadow-xs"
                : "text-[#C0C2B8] hover:text-white"
            }`}
          >
            <Database size={11} />
            <span>Saved Projects</span>
          </button>
        </div>

        <button
          onClick={onClose}
          className="w-8 h-8 rounded-full border border-[#2A2E3D]/30 hover:border-[#2A2E3D] bg-[#14161D] grid place-items-center text-white hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
          title="Close"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

