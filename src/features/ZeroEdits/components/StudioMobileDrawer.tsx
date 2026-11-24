import React from "react";
import { X, Plus, History, Settings } from "lucide-react";
import { type HeaderTab, DOCK_TABS } from "./AppleDockNav";
import type { ChatMessageItem } from "../types";
import { useAppStore } from "../../../store";

export interface StudioMobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeHeaderTab: HeaderTab;
  onSelectTab: (tab: HeaderTab) => void;
  onNewReel: () => void;
  messages: ChatMessageItem[];
  activeMessage: ChatMessageItem | null;
  onSelectHistoryItem: (id: string) => void;
  isAdmin?: boolean;
}

export default function StudioMobileDrawer({
  isOpen,
  onClose,
  activeHeaderTab,
  onSelectTab,
  onNewReel,
  messages,
  activeMessage,
  onSelectHistoryItem,
  isAdmin = false,
}: StudioMobileDrawerProps) {
  if (!isOpen) return null;

  const visibleTabs = isAdmin
    ? DOCK_TABS
    : DOCK_TABS.filter((tab) => tab.id !== "u" && tab.id !== "script");

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div
        className="absolute inset-0 bg-[#0A0B0E]/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="absolute left-0 top-0 bottom-0 w-[310px] bg-[#14161D] border-r border-[#2A2E3D] p-5 flex flex-col shadow-2xl animate-popover">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[10px] bg-[#D5FF40] text-[#0A0B0E] grid place-items-center serif text-[18px] leading-none shadow-sm shadow-[#D5FF40]/25 select-none font-bold">
              Z
            </div>
            <span className="serif text-[20px] tracking-tight font-bold text-white">
              ZEROEDITS
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#0A0B0E] border border-[#2A2E3D] grid place-items-center hover:bg-[#1C1F2B] transition active:scale-95 text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Mobile Navigation Tabs */}
        <div
          className={`grid gap-1 p-1 mb-4 rounded-2xl bg-[#0A0B0E] border border-[#2A2E3D] shrink-0 ${
            isAdmin ? "grid-cols-4" : "grid-cols-3"
          }`}
        >
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectTab(tab.id);
                onClose();
              }}
              className={`relative py-2 px-1 rounded-xl mono text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition active:scale-95 ${
                activeHeaderTab === tab.id
                  ? "bg-[#D5FF40] text-[#0A0B0E] shadow-xs"
                  : "text-[#C0C2B8] hover:text-white"
              }`}
            >
              <span>
                {typeof tab.icon === "function" ? tab.icon(activeHeaderTab === tab.id) : tab.icon}
              </span>
              <span className="text-[10px] tracking-tight">{tab.label}</span>
              {!isAdmin && tab.id === "post" && (
                <span className="text-[7px] uppercase tracking-wider text-[#D5FF40] leading-none">
                  Soon
                </span>
              )}
            </button>
          ))}
        </div>

        <button
          onClick={onNewReel}
          className="w-full py-2.5 px-3.5 rounded-2xl bg-[#D5FF40] text-[#0A0B0E] text-[13px] font-bold flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(213,255,64,0.25)] hover:brightness-110 active:scale-[0.98] transition mb-4 shrink-0 cursor-pointer"
        >
          <Plus size={16} />
          <span>New Studio Reel</span>
        </button>

        <div className="flex items-center gap-2 text-[11px] mono uppercase tracking-widest text-[#C0C2B8] mb-3">
          <History size={12} className="text-[#D5FF40]" />
          <span>Studio History</span>
        </div>

        <div className="space-y-2 flex-1 overflow-y-auto">
          {messages
            .filter(
              (m) =>
                m.role === "assistant" &&
                (m.topic || m.beats || m.audioStory || m.proceduralStory || m.videoUrl)
            )
            .slice()
            .reverse()
            .map((m) => {
              const isActive = activeMessage?.id === m.id;
              const rawTitle = String(
                m.storyboard?.title ||
                  m.audioStory?.title ||
                  m.proceduralStory?.title ||
                  m.topic ||
                  m.text ||
                  "Studio Reel"
              )
                .replace(/\*\*/g, "")
                .replace(/^✨\s*/, "")
                .split(/\r?\n/)[0]
                .trim();
              const title = rawTitle.length > 36 ? `${rawTitle.slice(0, 36).trim()}…` : rawTitle;
              return (
                <button
                  key={m.id}
                  onClick={() => onSelectHistoryItem(m.id)}
                  className={`w-full h-[68px] min-h-[68px] max-h-[68px] overflow-hidden text-left p-2.5 rounded-2xl border transition-all text-[12.5px] leading-[1.3] flex flex-col justify-between ${
                    isActive
                      ? "bg-[#D5FF40]/15 border-2 border-[#D5FF40] shadow-sm text-white"
                      : "bg-[#0A0B0E] border border-[#2A2E3D] text-white hover:border-[#D5FF40]/50"
                  }`}
                >
                  <span className="block font-medium truncate">{title}</span>
                  <div className="flex items-center gap-1.5 mono text-[10px] text-[#C0C2B8]">
                    <span className="px-1.5 py-0.5 rounded bg-[rgba(213,255,64,0.15)] text-[#D5FF40] font-medium">
                      {m.timing || "15s"}
                    </span>
                    <span>•</span>
                    <span className="truncate">{m.format || "paperCard"}</span>
                  </div>
                </button>
              );
            })}
        </div>

        <div className="mt-auto pt-3 border-t border-[#2A2E3D] space-y-2.5">
          <button
            type="button"
            onClick={() => {
              useAppStore.getState().setActiveTab("settings");
              onClose();
            }}
            className="w-full py-2 px-3 rounded-xl bg-[#0A0B0E] hover:bg-[#1C1F2B] border border-[#2A2E3D] text-white text-[12px] font-semibold flex items-center justify-between transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Settings size={14} className="text-[#D5FF40]" />
              <span>Account &amp; Settings</span>
            </span>
            <span className="mono text-[10px] text-[#C0C2B8]">Open →</span>
          </button>
          <div className="mono text-[10.5px] text-[#C0C2B8]">
            v2.4 • 60fps Paper engine active
          </div>
        </div>
      </div>
    </div>
  );
}

