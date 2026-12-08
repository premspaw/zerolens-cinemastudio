import React from "react";
import { Pause, Play } from "lucide-react";

export interface BrandPlayButtonProps {
  size?: "xs" | "sm" | "md" | "lg";
  isPlaying?: boolean;
  onClick?: React.MouseEventHandler<HTMLElement>;
  ariaLabel?: string;
  title?: string;
  as?: "button" | "span";
  className?: string;
}

const SIZE_CLASSES: Record<"xs" | "sm" | "md" | "lg", { box: string; icon: string }> = {
  xs: {
    box: "size-7 rounded-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_0_#597505,0_6px_14px_rgba(0,0,0,0.55)]",
    icon: "size-3",
  },
  sm: {
    box: "size-9 rounded-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_3px_0_#597505,0_8px_18px_rgba(0,0,0,0.6)]",
    icon: "size-4",
  },
  md: {
    box: "size-12 rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_4px_0_#597505,0_10px_24px_rgba(0,0,0,0.65)]",
    icon: "size-5",
  },
  lg: {
    box: "size-16 rounded-[20px] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_5px_0_#597505,0_14px_32px_rgba(0,0,0,0.7)]",
    icon: "size-7",
  },
};

/**
 * Signature ZeroLens 3D beveled neon-lime Play/Pause button used consistently
 * across Edit Table, UGC Studio, Cinema Studio, and Real Estate Studio previews.
 */
export default function BrandPlayButton({
  size = "md",
  isPlaying = false,
  onClick,
  ariaLabel,
  title,
  as = "button",
  className = "",
}: BrandPlayButtonProps) {
  const s = SIZE_CLASSES[size];
  const baseClass =
    `border border-[#F0FF9E]/75 bg-gradient-to-b from-[#E5FF6B] via-[#D5FF40] to-[#9BC412] ` +
    `text-[#0A0B0E] grid place-items-center hover:brightness-105 active:translate-y-[2px] transition cursor-pointer shrink-0 ` +
    `${s.box} ${className}`;

  const icon = isPlaying ? (
    <Pause className={`${s.icon} fill-current`} aria-hidden="true" />
  ) : (
    <Play className={`${s.icon} fill-current ml-0.5`} aria-hidden="true" />
  );

  if (as === "span") {
    return (
      <span title={title} aria-hidden="true" className={baseClass}>
        {icon}
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-label={ariaLabel || (isPlaying ? "Pause Video" : "Play Video")}
      title={title}
      onClick={onClick}
      className={baseClass}
    >
      {icon}
    </button>
  );
}
