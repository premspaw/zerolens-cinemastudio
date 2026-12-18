"use client";

import React from "react";
import { Scissors, Coins, Plus, Download, Menu, Sparkles } from "lucide-react";
import AppleDockNav, { type HeaderTab } from "./AppleDockNav";
import { useShorts } from "../../../hooks/useShorts";
import CoinIcon from "../../../components/common/CoinIcon";
import type { StudioProject } from "../lib/studio-projects";

export interface StudioHeaderProps {
  activeTab: HeaderTab;
  onTabChange: (tab: HeaderTab) => void;
  activeProject: StudioProject | null;
  onOpenProjectModal: () => void;
  onNewReel: () => void;
  onOpenExportModal: () => void;
  onOpenMobileDrawer: () => void;
  canExport?: boolean;
}

export default function StudioHeader({
  activeTab,
  onTabChange,
  activeProject,
  onOpenProjectModal,
  onNewReel,
  onOpenExportModal,
  onOpenMobileDrawer,
  canExport = false,
}: StudioHeaderProps) {
  const { shorts } = useShorts();

  return (
    <header className="relative lg:sticky lg:top-0 z-40 w-full bg-[#0A0B0E]/90 backdrop-blur-md border-b border-[#2A2E3D] px-4 py-2 flex items-center justify-between select-none">
      {/* Left: Brand / Project Identity */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileDrawer}
          className="lg:hidden p-2 rounded-xl bg-[#14161D] border border-[#2A2E3D] text-white hover:bg-[#1C1F2B] transition active:scale-95"
          aria-label="Open Navigation"
        >
          <Menu size={18} />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[10px] bg-[#D5FF40] text-[#0A0B0E] grid place-items-center serif text-[18px] font-bold leading-none shadow-sm shadow-[#D5FF40]/25">
            Z
          </div>
          <div className="hidden sm:flex flex-col">
            <span className="serif text-[18px] tracking-tight font-bold text-white leading-none">
              ZEROEDITS
            </span>
            <button
              onClick={onOpenProjectModal}
              className="text-[10px] mono text-[#C0C2B8] hover:text-[#D5FF40] flex items-center gap-1 transition text-left mt-0.5 truncate max-w-[160px]"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
              <span className="truncate">{activeProject?.title || "Default Studio"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Center: Apple Dock Navigation */}
      <div className="flex items-center justify-center">
        <AppleDockNav activeTab={activeTab} onTabChange={onTabChange} />
      </div>

      {/* Right: Coins & Actions */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Coins Balance Badge */}
        <div
          title="Your available Coins for AI generation"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#14161D] border border-amber-400/25 text-[11px] mono font-bold text-amber-200 shadow-xs"
        >
          <CoinIcon size={14} />
          <span>{typeof shorts === "number" ? Number(shorts.toFixed(2)) : "—"}</span>
          <span className="text-[9px] text-[#C0C2B8] hidden sm:inline uppercase tracking-wider font-normal">
            Coins
          </span>
        </div>

        {/* New Reel Action */}
        <button
          onClick={onNewReel}
          className="px-3 py-1.5 rounded-xl bg-[#14161D] hover:bg-[#1C1F2B] border border-[#2A2E3D] text-white text-xs font-semibold mono flex items-center gap-1.5 transition active:scale-95"
        >
          <Plus size={14} className="text-[#D5FF40]" />
          <span className="hidden sm:inline">New Reel</span>
        </button>

        {/* Export MP4 Action */}
        <button
          onClick={onOpenExportModal}
          disabled={!canExport}
          className="px-3.5 py-1.5 rounded-xl bg-[#D5FF40] hover:bg-[#C0EC2B] disabled:opacity-40 disabled:hover:bg-[#D5FF40] text-[#0A0B0E] text-xs font-bold mono flex items-center gap-1.5 shadow-sm shadow-[#D5FF40]/20 transition active:scale-95 cursor-pointer disabled:cursor-not-allowed"
        >
          <Download size={14} />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
}

