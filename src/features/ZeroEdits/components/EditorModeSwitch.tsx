"use client";

import React from "react";
import { Icon3DClapper, Icon3DEditStudio, Icon3DScissors } from "./SketchDirectorIcons";
import { cn } from "../../../lib/utils";

/**
 * The editor has two workspaces that share one project:
 *  - "animator": Z Animator (AI motion / code / auto-edit chat)
 *  - "edit":     Pinpoint AI Edit Table (timeline, captions, motion overlays)
 *
 * This is the single switch between them, so the two surfaces read as ONE editor
 * instead of two unrelated products.
 */
export type EditorMode = "animator" | "edit" | "director";

const MODES: Array<{
  id: EditorMode;
  label: string;
  icon: (active: boolean) => React.ReactNode;
}> = [
  {
    id: "director",
    label: "Prompt",
    icon: () => <Icon3DClapper className="size-3.5 shrink-0" />,
  },
  {
    id: "animator",
    label: "Animator",
    icon: () => <Icon3DEditStudio className="size-3.5 shrink-0" />,
  },
  {
    id: "edit",
    label: "Editor",
    icon: () => <Icon3DScissors className="size-3.5 shrink-0" />,
  },
];

export interface EditorModeSwitchProps {
  mode: EditorMode;
  onChange: (mode: EditorMode) => void;
  /** Blocks switching (e.g. nothing to edit yet, or an export is running). */
  disabled?: boolean;
  className?: string;
}

export default function EditorModeSwitch({
  mode,
  onChange,
  disabled = false,
  className = "",
}: EditorModeSwitchProps) {
  return (
    <div
      role="tablist"
      aria-label="Editor workspace"
      className={cn(
        "inline-flex h-8 shrink-0 items-center rounded-xl border border-white/[0.09] bg-[#11131B] p-0.5",
        className
      )}
    >
      {MODES.map((item) => {
        const isActive = mode === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={disabled && !isActive}
            onClick={() => {
              if (!isActive) onChange(item.id);
            }}
            className={cn(
              "h-7 px-2.5 rounded-[10px] inline-flex items-center gap-1.5 text-[11px] font-bold transition disabled:opacity-40 disabled:cursor-not-allowed",
              isActive
                ? "bg-[#D5FF40] text-[#0A0B0E] shadow-[0_1px_0_rgba(255,255,255,0.35)_inset] cursor-default"
                : "text-[#C0C2B8] hover:text-white cursor-pointer"
            )}
          >
            {item.icon(isActive)}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
