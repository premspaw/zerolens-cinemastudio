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
  shortLabel: string;
  icon: (active: boolean) => React.ReactNode;
}> = [
  {
    id: "director",
    label: "Teleprompter",
    shortLabel: "Teleprompter",
    icon: () => <Icon3DClapper className="size-4 shrink-0" />,
  },
  {
    id: "edit",
    label: "Edit Your Footage",
    shortLabel: "Edit Footage",
    icon: () => <Icon3DScissors className="size-4 shrink-0" />,
  },
  {
    id: "animator",
    label: "Generate Motion",
    shortLabel: "Motion",
    icon: () => <Icon3DEditStudio className="size-4 shrink-0" />,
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
        "inline-flex h-8 shrink-0 items-center rounded-xl border border-white/[0.09] bg-[var(--zl-nav)] p-0.5",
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
            data-selected={isActive}
            aria-selected={isActive}
            disabled={disabled && !isActive}
            onClick={() => {
              if (!isActive) onChange(item.id);
            }}
            aria-label={item.label}
            title={item.label}
            className={cn(
              "zl-nav-item h-7 px-2 md:px-2.5 rounded-[10px] inline-flex items-center gap-1.5 text-[11px] font-semibold transition whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed",
              isActive
                ? "cursor-default"
                : "saturate-[.55] hover:saturate-100"
            )}
          >
            {item.icon(isActive)}
            <span className="hidden xl:inline">{item.label}</span>
            <span className="xl:hidden">{item.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
