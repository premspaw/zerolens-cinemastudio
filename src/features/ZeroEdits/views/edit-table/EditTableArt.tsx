import React from "react";

export type EditTableArtKind =
  | "clips"
  | "motion"
  | "captions"
  | "backdrop"
  | "history"
  | "upload"
  | "folder"
  | "export";

interface EditTableArtProps {
  kind: EditTableArtKind;
  className?: string;
}

/**
 * Hand-crafted interactive SVG illustrations for the Edit Table,
 * matching the VoiceArt / RemixArt visual language (#191820 ink outline,
 * #fffaf0 cream paper highlights, currentColor tone accent).
 */
export default function EditTableArt({ kind, className }: EditTableArtProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 80"
      className={className}
      stroke="#191820"
      strokeWidth="2.6"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="#fffaf0"
    >
      <ellipse cx="60" cy="72" rx="40" ry="4" fill="#000" opacity=".32" stroke="none" />

      {kind === "clips" && (
        <>
          {/* Film strip back card */}
          <g className="et-art-layer-back" transform="rotate(-8 46 42)">
            <rect x="16" y="16" width="66" height="46" rx="7" fill="#8d96ad" />
            <path d="M18 25h62M18 53h62" strokeDasharray="5 6" />
          </g>
          {/* Active clapper / clip front card */}
          <g className="et-art-layer-front" transform="rotate(6 70 40)">
            <rect x="34" y="18" width="68" height="46" rx="8" fill="currentColor" />
            <path d="M34 30h68" />
            <path d="M44 18l-6 12M58 18l-6 12M72 18l-6 12M86 18l-6 12" />
            <path d="M62 37v18l16-9Z" fill="#fffaf0" />
          </g>
          {/* Sparkle */}
          <path
            d="M104 10q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8Z"
            fill="#fffaf0"
            stroke="none"
          />
        </>
      )}

      {kind === "motion" && (
        <>
          {/* Motion trail rings */}
          <path
            d="M16 52q12-26 38-30"
            fill="none"
            stroke="currentColor"
            strokeDasharray="5 6"
          />
          <circle cx="24" cy="48" r="7" fill="#fffaf0" opacity=".8" />
          {/* 3D kinetic cube / card */}
          <g className="et-art-layer-front" transform="rotate(-7 64 40)">
            <rect x="38" y="14" width="52" height="50" rx="11" fill="currentColor" />
            <path d="M48 48l10-16 10 10 12-18" fill="none" stroke="#191820" strokeWidth="3.4" />
            <circle cx="80" cy="24" r="4.5" fill="#fffaf0" />
          </g>
          {/* Pop stars */}
          <path d="M98 15v10m-5-5h10M18 20v8m-4-4h8" stroke="currentColor" />
        </>
      )}

      {kind === "captions" && (
        <>
          {/* Back speech bubble */}
          <g className="et-art-layer-back" transform="rotate(-6 44 34)">
            <path d="M14 14h62q10 0 10 10v22q0 10-10 10H40L26 66V56h-2q-10 0-10-10V24q0-10 10-10Z" />
            <path d="M26 28h28M26 38h40M26 48h20" fill="none" />
          </g>
          {/* Highlighted active word pill */}
          <g className="et-art-layer-front" transform="rotate(6 78 48)">
            <rect x="48" y="34" width="60" height="28" rx="14" fill="currentColor" />
            <path d="M60 48h14M80 48h16" stroke="#191820" strokeWidth="4" />
          </g>
        </>
      )}

      {kind === "backdrop" && (
        <>
          {/* Frame backdrop */}
          <g className="et-art-layer-back" transform="rotate(-5 58 40)">
            <rect x="18" y="12" width="84" height="54" rx="10" fill="#8d96ad" />
            <circle cx="40" cy="28" r="8" fill="#ffe28a" />
            <path d="M20 56l20-20 15 15 12-11 33 22v4H20Z" fill="currentColor" />
          </g>
          {/* Magic wand / AI star */}
          <g className="et-art-layer-front">
            <path
              d="M94 8q2 11 12 12-10 2-12 12-2-10-12-12 10-1 12-12Z"
              fill="#fffaf0"
            />
            <path d="M20 12v8m-4-4h8" stroke="currentColor" />
          </g>
        </>
      )}

      {kind === "history" && (
        <>
          {/* Clock dial */}
          <g className="et-art-layer-front">
            <circle cx="60" cy="40" r="26" fill="currentColor" />
            <circle cx="60" cy="40" r="19" fill="#fffaf0" />
            <path d="M60 28v13l9 6" fill="none" strokeWidth="3.2" />
            <circle cx="60" cy="40" r="2.5" fill="#191820" />
          </g>
          {/* Rewind arc arrow */}
          <path
            className="et-art-layer-back"
            d="M26 24a36 36 0 0 1 66-4m2-10-2 11-11-2"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
          />
        </>
      )}

      {kind === "upload" && (
        <>
          <g className="et-art-layer-back" transform="rotate(-7 42 44)">
            <rect x="16" y="20" width="54" height="42" rx="8" fill="#8d96ad" />
          </g>
          <g className="et-art-layer-front" transform="rotate(5 68 40)">
            <rect x="34" y="14" width="64" height="48" rx="9" fill="currentColor" />
            <path d="M66 49V27m-10 10 10-10 10 10" fill="none" strokeWidth="3.6" />
          </g>
          <path
            d="M24 10q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8Z"
            fill="#fffaf0"
            stroke="none"
          />
        </>
      )}

      {kind === "folder" && (
        <>
          {/* Back folder tab */}
          <path
            d="M16 20q0-6 6-6h22l8 8h46q6 0 6 6v36q0 6-6 6H22q-6 0-6-6V20Z"
            fill="#6f788f"
          />
          {/* Peeking video cards inside folder */}
          <g className="et-art-layer-back" transform="rotate(-7 48 34)">
            <rect x="28" y="12" width="36" height="28" rx="5" fill="#fffaf0" />
            <path d="M43 20v12l10-6Z" fill="#191820" />
          </g>
          <g className="et-art-layer-back" transform="rotate(6 76 32)">
            <rect x="58" y="14" width="34" height="26" rx="5" fill="#ffe28a" />
            <path d="M66 23h18M66 30h12" fill="none" />
          </g>
          {/* Front folder flap */}
          <g className="et-art-layer-front">
            <path
              d="M14 34q0-5 5-5h82q5 0 5 5l-4 30q-1 6-7 6H25q-6 0-7-6l-4-30Z"
              fill="currentColor"
            />
            <path d="M48 48h24M60 40v16" stroke="#191820" strokeWidth="3.2" />
          </g>
          {/* Sparkle */}
          <path
            d="M104 12q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7Z"
            fill="#fffaf0"
            stroke="none"
          />
        </>
      )}

      {kind === "export" && (
        <>
          <g className="et-art-layer-front" transform="rotate(-4 60 40)">
            <rect x="22" y="16" width="76" height="48" rx="10" fill="currentColor" />
            <path d="M52 30v20l18-10Z" fill="#fffaf0" />
          </g>
          <path
            className="et-art-layer-back"
            d="M96 10q2 9 10 10-8 2-10 10-2-8-10-10 8-1 10-10Z"
            fill="#fffaf0"
          />
        </>
      )}
    </svg>
  );
}
