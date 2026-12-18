import React from "react";

export type DirectorArtKind =
  | "talking_head"
  | "reference_clone"
  | "transition_reel"
  | "travel_vlog"
  | "record"
  | "phone_qr"
  | "audio"
  | "cue_camera"
  | "cue_light"
  | "cue_hook"
  | "cue_framing";

interface DirectorArtProps {
  kind: DirectorArtKind;
  className?: string;
}

/**
 * Hand-crafted interactive SVG illustrations for Script-Based Editing (DirectorView),
 * matching VoiceArt.jsx & RemixArt.jsx (#191820 ink outline, #fffaf0 cream highlights,
 * currentColor tone accent).
 */
export default function DirectorArt({ kind, className }: DirectorArtProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 80"
      className={className}
      stroke="#191820"
      strokeWidth="2.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="#fffaf0"
    >
      <ellipse cx="60" cy="72" rx="38" ry="4" fill="#000" opacity=".3" stroke="none" />

      {kind === "talking_head" && (
        <>
          {/* Script card behind */}
          <g transform="rotate(-8 42 40)">
            <rect x="14" y="14" width="46" height="48" rx="8" fill="#fffaf0" />
            <path d="M23 26h24M23 35h28M23 44h18" fill="none" />
          </g>
          {/* Studio mic + voice wave */}
          <g transform="rotate(6 78 38)">
            <rect x="64" y="12" width="24" height="36" rx="12" fill="currentColor" />
            <path d="M58 34a18 18 0 0 0 36 0M76 52v11m-10 0h20" fill="none" stroke="currentColor" />
            <path d="M70 22h8m-8 7h8" fill="none" />
          </g>
          <path d="M102 18v12m-6-6h12" stroke="currentColor" />
        </>
      )}

      {kind === "reference_clone" && (
        <>
          {/* Original phone card */}
          <g transform="rotate(-8 34 40)">
            <rect x="14" y="14" width="38" height="52" rx="8" fill="#8d96ad" />
            <path d="M28 32v16l12-8Z" fill="#fffaf0" />
          </g>
          {/* Arrow */}
          <path d="M53 40h16m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="3.4" />
          {/* Cloned phone card */}
          <g transform="rotate(7 88 38)">
            <rect x="70" y="12" width="38" height="52" rx="8" fill="currentColor" />
            <path d="M84 30v16l12-8Z" fill="#fffaf0" />
          </g>
          <path d="M62 12q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7Z" fill="#fffaf0" stroke="none" />
        </>
      )}

      {kind === "transition_reel" && (
        <>
          {/* Clapper frame */}
          <g transform="rotate(-6 58 42)">
            <rect x="20" y="18" width="76" height="48" rx="9" fill="currentColor" />
            <path d="M20 30h76M32 18l-6 12M48 18l-6 12M64 18l-6 12M80 18l-6 12" />
          </g>
          {/* Snap lightning bolt */}
          <path d="M63 26 46 47h13l-4 17 22-25H63Z" fill="#fffaf0" />
        </>
      )}

      {kind === "travel_vlog" && (
        <>
          {/* Scenic frame */}
          <g transform="rotate(-4 60 40)">
            <rect x="18" y="12" width="84" height="54" rx="10" fill="currentColor" />
            <circle cx="80" cy="26" r="7" fill="#ffe28a" />
            <path d="M20 56l20-20 15 15 12-11 33 20v4H20Z" fill="#478d91" />
            <path d="M32 44l8-8 7 8-7-2Z" fill="#fffaf0" />
          </g>
          <path d="M24 10v8m-4-4h8" stroke="currentColor" />
        </>
      )}

      {kind === "record" && (
        <>
          <g transform="rotate(-4 60 40)">
            <rect x="20" y="20" width="58" height="40" rx="10" fill="currentColor" />
            <path d="M78 33l20-10v34L78 47Z" fill="#fffaf0" />
            <circle cx="38" cy="36" r="7" fill="#ff3b5c" />
          </g>
        </>
      )}

      {kind === "phone_qr" && (
        <>
          <g transform="rotate(5 60 40)">
            <rect x="36" y="10" width="48" height="60" rx="10" fill="currentColor" />
            <rect x="44" y="18" width="32" height="40" rx="4" fill="#fffaf0" />
            <rect x="49" y="23" width="8" height="8" fill="#191820" />
            <rect x="63" y="23" width="8" height="8" fill="#191820" />
            <rect x="49" y="37" width="8" height="8" fill="#191820" />
            <path d="M63 39h8m-4-4v8" fill="none" />
          </g>
        </>
      )}

      {kind === "audio" && (
        <>
          <path d="M30 46v-8a30 30 0 0 1 60 0v8" fill="none" stroke="currentColor" strokeWidth="5" />
          <rect x="22" y="40" width="16" height="24" rx="7" fill="currentColor" />
          <rect x="82" y="40" width="16" height="24" rx="7" fill="currentColor" />
          <path d="M50 48v10M57 42v22M64 46v14M71 49v8" fill="none" stroke="#fffaf0" strokeWidth="3.2" />
        </>
      )}

      {kind === "cue_camera" && (
        <>
          <g transform="rotate(-5 56 40)">
            <rect x="18" y="20" width="60" height="40" rx="10" fill="currentColor" />
            <circle cx="48" cy="40" r="13" fill="#fffaf0" />
            <circle cx="48" cy="40" r="6" fill="#191820" />
            <path d="M78 32l20-9v34l-20-9Z" fill="#fffaf0" />
          </g>
          <path d="M102 16v8m-4-4h8" stroke="currentColor" />
        </>
      )}

      {kind === "cue_light" && (
        <>
          <circle cx="60" cy="40" r="18" fill="currentColor" />
          <circle cx="60" cy="40" r="9" fill="#fffaf0" />
          <path
            d="M60 10v8M60 62v8M30 40h8M82 40h8M38 18l6 6M76 56l6 6M82 18l-6 6M44 56l-6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
          />
        </>
      )}

      {kind === "cue_hook" && (
        <>
          {/* Expressive Eye */}
          <path d="M16 40Q46 14 78 40Q46 66 16 40Z" fill="#fffaf0" />
          <circle cx="47" cy="40" r="11" fill="currentColor" />
          <circle cx="47" cy="40" r="4.5" fill="#191820" />
          <circle cx="43" cy="36" r="2.2" fill="#fffaf0" stroke="none" />
          {/* Lock badge */}
          <g transform="translate(74 26)">
            <path d="M7 12V7a8 8 0 0 1 16 0v5" fill="none" stroke="currentColor" strokeWidth="3.2" />
            <rect x="2" y="12" width="26" height="22" rx="6" fill="currentColor" />
            <circle cx="15" cy="22" r="2.5" fill="#191820" />
          </g>
        </>
      )}

      {kind === "cue_framing" && (
        <>
          {/* Portrait frame with two horizontal eye-line rule-of-thirds guides */}
          <rect x="28" y="10" width="64" height="58" rx="9" fill="#1f2536" />
          <path d="M30 29h60M30 49h60" stroke="currentColor" strokeDasharray="5 4" strokeWidth="2.4" />
          {/* Centered head & shoulders silhouette on upper eye-line */}
          <circle cx="60" cy="29" r="9" fill="currentColor" />
          <path d="M43 66q3-17 17-17t17 17Z" fill="#fffaf0" />
        </>
      )}
    </svg>
  );
}
