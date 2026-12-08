import React, { useId } from "react";

interface IconProps {
  className?: string;
}

/**
 * 3D Isometric Camera & Angle Visual (Phone/Cinema lens + tripod + 3D sightline + subject).
 */
export function SketchCameraAngle({ className = "h-12 w-14" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 64 48" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-cam`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E9FF8A" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#7FA600" />
        </linearGradient>
        <linearGradient id={`${uid}-beam`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#D5FF40" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#00FF87" stopOpacity="0.04" />
        </linearGradient>
        <radialGradient id={`${uid}-head`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#C8D0E0" />
          <stop offset="100%" stopColor="#6D768E" />
        </radialGradient>
        <filter id={`${uid}-sh`} x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.6" floodColor="#000000" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* Volumetric 3D FOV beam */}
      <polygon points="19,17 44,9 44,31 19,23" fill={`url(#${uid}-beam)`} />
      <line x1="20" y1="20" x2="43" y2="20" stroke="#00FF87" strokeWidth="1.4" strokeDasharray="2.5 2" />

      {/* 3D Metallic Tripod */}
      <path d="M14 31 L14 40 M14 34 L9 43 M14 34 L19 43" stroke="#8F96A8" strokeWidth="2" strokeLinecap="round" />

      {/* 3D Glossy Phone/Camera Body */}
      <g filter={`url(#${uid}-sh)`}>
        <rect x="7" y="10" width="13" height="21" rx="3.2" fill={`url(#${uid}-cam)`} />
        <rect x="9" y="12.5" width="9" height="16" rx="1.6" fill="#12151F" />
        <circle cx="13.5" cy="18" r="2.6" fill="#38BDF8" />
        <circle cx="12.7" cy="17.2" r="0.9" fill="#FFFFFF" opacity="0.85" />
      </g>

      {/* 3D Clay Subject Bust */}
      <g filter={`url(#${uid}-sh)`}>
        <path d="M40.5 39 C41.3 30.5, 45 27.5, 49.5 27.5 C54 27.5, 57.7 30.5, 58.5 39 Z" fill={`url(#${uid}-head)`} />
        <circle cx="49.5" cy="19" r="5.6" fill={`url(#${uid}-head)`} />
        <circle cx="47.5" cy="18.2" r="1.2" fill="#00FF87" />
      </g>
    </svg>
  );
}

/**
 * 3D Isometric Lighting & Background Depth Visual (45-deg softbox + rays + 3D subject + wall).
 */
export function SketchLightingDepth({ className = "h-12 w-14" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 64 48" fill="none" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={`${uid}-bulb`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFF7B2" />
          <stop offset="55%" stopColor="#FFD447" />
          <stop offset="100%" stopColor="#E68A00" />
        </radialGradient>
        <linearGradient id={`${uid}-cone`} x1="15%" y1="15%" x2="80%" y2="80%">
          <stop offset="0%" stopColor="#FFD447" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#FFD447" stopOpacity="0.02" />
        </linearGradient>
        <radialGradient id={`${uid}-subj`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#B8C2D6" />
          <stop offset="100%" stopColor="#5E677D" />
        </radialGradient>
        <linearGradient id={`${uid}-wall`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B4256" />
          <stop offset="100%" stopColor="#1E2330" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-15%" y="-15%" width="135%" height="135%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000000" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* 3D Back Wall */}
      <rect x="53" y="8" width="5" height="33" rx="2" fill={`url(#${uid}-wall)`} />

      {/* 45-deg Warm Light Cone */}
      <polygon points="18,12 42,24 31,37 13,18" fill={`url(#${uid}-cone)`} />

      {/* 3D Glowing Key Light Orb */}
      <g filter={`url(#${uid}-sh)`}>
        <circle cx="14.5" cy="13.5" r="5.5" fill={`url(#${uid}-bulb)`} />
        <ellipse cx="12.8" cy="11.6" rx="1.8" ry="1.1" transform="rotate(-25 12.8 11.6)" fill="#FFFFFF" opacity="0.75" />
      </g>

      {/* 3D Subject */}
      <g filter={`url(#${uid}-sh)`}>
        <path d="M29.5 41 C30.3 33.8, 33 31.4, 36.5 31.4 C40 31.4, 42.7 33.8, 43.5 41 Z" fill={`url(#${uid}-subj)`} />
        <circle cx="36.5" cy="24.5" r="4.8" fill={`url(#${uid}-subj)`} />
      </g>

      {/* 3+ ft depth gap indicator */}
      <path d="M44.5 33.5 H51.5 M49.5 31.2 L52 33.5 L49.5 35.8" stroke="#00FF87" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * 3D Isometric 0-2s Hook Action Visual (glossy swooshing arrow + energy burst + subject).
 */
export function SketchHookMotion({ className = "h-12 w-14" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 64 48" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-arc`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#00FF87" />
          <stop offset="50%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#F5FF9E" />
        </linearGradient>
        <radialGradient id={`${uid}-char`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#B8C2D6" />
          <stop offset="100%" stopColor="#5E677D" />
        </radialGradient>
        <filter id={`${uid}-sh`} x="-15%" y="-15%" width="135%" height="135%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000000" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* 3D Character silhouette */}
      <g filter={`url(#${uid}-sh)`}>
        <path d="M19.5 43 C20.5 36.8, 23.2 34.8, 26.8 34.8 C30.4 34.8, 33 36.8, 34 43 Z" fill={`url(#${uid}-char)`} />
        <circle cx="26.8" cy="29.5" r="4.3" fill={`url(#${uid}-char)`} />
      </g>

      {/* 3D Motion Ribbon Arrow */}
      <g filter={`url(#${uid}-sh)`}>
        <path
          d="M10 35 C15 20, 29 12, 46 15.5"
          stroke={`url(#${uid}-arc)`}
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <polygon points="43,9.5 52,16.5 41.5,20.5" fill="#D5FF40" />
      </g>

      {/* 3D Spark Facets */}
      <path d="M51 9 L53 5.5 M55 13 L59 11.5 M53.5 19 L57.5 21" stroke="#00FF87" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * 3D Isometric 9:16 Blocking, Eye-Line & Safe Zone Visual.
 */
export function SketchBlockingFrame({ className = "h-12 w-14" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 64 48" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-glass`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B4258" />
          <stop offset="100%" stopColor="#171B26" />
        </linearGradient>
        <radialGradient id={`${uid}-bust`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#C2CCE0" />
          <stop offset="100%" stopColor="#66708A" />
        </radialGradient>
        <filter id={`${uid}-sh`} x="-15%" y="-15%" width="135%" height="135%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="1.6" floodColor="#000000" floodOpacity="0.6" />
        </filter>
      </defs>

      {/* 3D Portrait Glass Card */}
      <g filter={`url(#${uid}-sh)`}>
        <rect x="20" y="5" width="24" height="38" rx="4.5" fill={`url(#${uid}-glass)`} stroke="#4D556E" strokeWidth="1.2" />
        {/* Specular top rim */}
        <path d="M23 6.5 H41" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1.2" strokeLinecap="round" />
      </g>

      {/* Eye-line */}
      <line x1="21.5" y1="16" x2="42.5" y2="16" stroke="#00FF87" strokeWidth="1.4" strokeDasharray="2.5 2" />

      {/* 3D Subject inside frame */}
      <circle cx="32" cy="18.2" r="4.2" fill={`url(#${uid}-bust)`} />
      <path d="M25 34.5 C25.8 27.6, 28.5 25.4, 32 25.4 C35.5 25.4, 38.2 27.6, 39 34.5 Z" fill={`url(#${uid}-bust)`} />

      {/* Glowing 3D Gesture Safe Box */}
      <rect x="24.2" y="27.5" width="15.6" height="9" rx="2" stroke="#D5FF40" strokeWidth="1.4" strokeDasharray="2.5 2" fill="#D5FF40" fillOpacity="0.08" />
    </svg>
  );
}

/**
 * Colored 3D style pill icon (Talking Head, Clone Reel, Snap Cuts, Travel POV).
 */
export function SketchStyleIcon({
  styleId,
  className = "size-4",
}: {
  styleId: string;
  className?: string;
}) {
  const uid = useId();

  if (styleId === "reference_clone") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
        <defs>
          <linearGradient id={`${uid}-r1`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id={`${uid}-r2`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E9FF8A" />
            <stop offset="100%" stopColor="#84CC16" />
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="14" height="14" rx="3.5" fill={`url(#${uid}-r1)`} opacity="0.85" />
        <rect x="3" y="3" width="14" height="14" rx="3.5" fill={`url(#${uid}-r2)`} />
        <polygon points="8.5,7 13.5,10 8.5,13" fill="#0A0B0E" />
      </svg>
    );
  }

  if (styleId === "transition_reel") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
        <defs>
          <linearGradient id={`${uid}-bolt`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF08A" />
            <stop offset="50%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>
        </defs>
        <path d="M13.5 2 L5 13 H11.5 L10 22 L19 10.5 H12.5 Z" fill={`url(#${uid}-bolt)`} />
      </svg>
    );
  }

  if (styleId === "travel_vlog") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
        <defs>
          <linearGradient id={`${uid}-pin`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5EEAD4" />
            <stop offset="100%" stopColor="#0D9488" />
          </linearGradient>
        </defs>
        <path d="M12 21.5 C12 21.5, 18.5 14.8, 18.5 9.8 C18.5 6.1, 15.6 3.2, 12 3.2 C8.4 3.2, 5.5 6.1, 5.5 9.8 C5.5 14.8, 12 21.5, 12 21.5 Z" fill={`url(#${uid}-pin)`} />
        <circle cx="12" cy="9.8" r="2.8" fill="#FFFFFF" />
      </svg>
    );
  }

  // talking_head
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={`${uid}-th`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#0891B2" />
        </radialGradient>
      </defs>
      <circle cx="10.5" cy="8" r="4" fill={`url(#${uid}-th)`} />
      <path d="M4 19.5 C4.8 14.8, 7.4 13.2, 10.5 13.2 C13.6 13.2, 16.2 14.8, 17 19.5 Z" fill={`url(#${uid}-th)`} />
      <path d="M18.2 7.2 C19.8 8.8, 19.8 11.8, 18.2 13.4" stroke="#00FF87" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Colored 3D Cinema Camera Icon (Open Web / Record / Live Director Cue).
 */
export function Icon3DCamera({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-c`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="6" width="14" height="12" rx="3.2" fill={`url(#${uid}-c)`} />
      <path d="M16.5 10 L21.5 7.2 V16.8 L16.5 14 Z" fill="#60A5FA" />
      <circle cx="9.5" cy="12" r="2.8" fill="#0A0B0E" />
      <circle cx="8.7" cy="11.2" r="1" fill="#FFFFFF" opacity="0.85" />
    </svg>
  );
}

/**
 * Colored 3D Sparkles / AI Gem Icon.
 */
export function Icon3DSparkles({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-sp`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5FF9E" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#00FF87" />
        </linearGradient>
      </defs>
      <path d="M11 2 L13.4 8.6 L20 11 L13.4 13.4 L11 20 L8.6 13.4 L2 11 L8.6 8.6 Z" fill={`url(#${uid}-sp)`} />
      <path d="M18.5 3 L19.4 5.6 L22 6.5 L19.4 7.4 L18.5 10 L17.6 7.4 L15 6.5 L17.6 5.6 Z" fill="#38BDF8" />
    </svg>
  );
}

/**
 * Colored 3D Script Page Icon.
 */
export function Icon3DScript({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-doc`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
      <rect x="4" y="2.5" width="16" height="19" rx="3" fill={`url(#${uid}-doc)`} />
      <rect x="7.5" y="7" width="9" height="2" rx="1" fill="#0A0B0E" />
      <rect x="7.5" y="11" width="9" height="2" rx="1" fill="#0A0B0E" opacity="0.7" />
      <rect x="7.5" y="15" width="6" height="2" rx="1" fill="#3B82F6" />
    </svg>
  );
}

/**
 * Colored 3D Stacked Beats Icon.
 */
export function Icon3DBeats({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-b1`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <linearGradient id={`${uid}-b2`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect x="3" y="13.5" width="18" height="6.5" rx="2.2" fill={`url(#${uid}-b1)`} />
      <rect x="3" y="4" width="18" height="6.5" rx="2.2" fill={`url(#${uid}-b2)`} />
    </svg>
  );
}

/**
 * Colored 3D Flame Icon (Punchier Hook).
 */
export function Icon3DFlame({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-fl`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>
      </defs>
      <path d="M12.5 2 C12.5 2, 18.5 7.2, 18.5 13.5 C18.5 17.6, 15.6 21, 12 21 C8.4 21, 5.5 17.6, 5.5 13.5 C5.5 10.6, 7.2 8.2, 8.6 6.8 C8.6 6.8, 9.2 9.2, 10.8 9.2 C10.8 6.4, 12.5 2, 12.5 2 Z" fill={`url(#${uid}-fl)`} />
      <path d="M12 13.5 C13.6 15, 14 17.5, 12 19 C10 17.5, 10.4 15, 12 13.5 Z" fill="#FEF08A" />
    </svg>
  );
}

/**
 * Colored 3D Eye Lens Icon (Eye Cues).
 */
export function Icon3DEye({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={`${uid}-ir`} cx="35%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#059669" />
        </radialGradient>
      </defs>
      <path d="M2 12 C4.8 7, 8.2 5, 12 5 C15.8 5, 19.2 7, 22 12 C19.2 17, 15.8 19, 12 19 C8.2 19, 4.8 17, 2 12 Z" fill="#F1F5F9" />
      <circle cx="12" cy="12" r="4.3" fill={`url(#${uid}-ir)`} />
      <circle cx="12" cy="12" r="2" fill="#0A0B0E" />
      <circle cx="10.8" cy="10.8" r="1" fill="#FFFFFF" />
    </svg>
  );
}

/**
 * Colored 3D Trim Clock Icon (Trim 3).
 */
export function Icon3DClock({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-cl`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="9.5" fill={`url(#${uid}-cl)`} />
      <circle cx="12" cy="12" r="7" fill="#14161D" />
      <path d="M12 7.8 V12 L15 13.8" stroke="#D5FF40" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Colored 3D Open Script Book Icon (Script Room).
 */
export function Icon3DBook({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-bk`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <path d="M2.5 5.5 C6 4, 9.5 4.8, 12 6.8 C14.5 4.8, 18 4, 21.5 5.5 V18.5 C18 17, 14.5 17.8, 12 19.8 C9.5 17.8, 6 17, 2.5 18.5 Z" fill={`url(#${uid}-bk)`} />
      <line x1="12" y1="6.8" x2="12" y2="19.5" stroke="#E0F2FE" strokeWidth="1.4" />
    </svg>
  );
}

/**
 * Colored 3D Upload Tray Icon.
 */
export function Icon3DUpload({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-up`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E9FF8A" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
      </defs>
      <path d="M4 15.5 V18.5 C4 19.6, 4.9 20.5, 6 20.5 H18 C19.1 20.5, 20 19.6, 20 18.5 V15.5" stroke="#94A3B8" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 3.5 L6.5 9.5 H10 V15.5 H14 V9.5 H17.5 Z" fill={`url(#${uid}-up)`} />
    </svg>
  );
}

/**
 * Hand-drawn / 3D camera cue icon for MobileRecordPage.
 */
export function SketchCameraCue({ className = "size-3.5" }: IconProps) {
  return <Icon3DCamera className={className} />;
}

/**
 * Colored 3D "Z" Emblem for Zee Tab.
 */
export function Icon3DZee({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-z`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5FF9E" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#00FF87" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="#1A1E2B" stroke="#D5FF40" strokeOpacity="0.45" strokeWidth="1.2" />
      <path d="M7 7.5 H17 L7.5 16.5 H17" stroke={`url(#${uid}-z)`} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Colored 3D User Bust Icon for You Tab.
 */
export function Icon3DUser({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={`${uid}-u`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#0284C7" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="8" r="4.2" fill={`url(#${uid}-u)`} />
      <path d="M4.5 20 C5.4 14.8, 8.4 13, 12 13 C15.6 13, 18.6 14.8, 19.5 20 Z" fill={`url(#${uid}-u)`} />
    </svg>
  );
}

/**
 * Colored 3D Clapperboard Icon for Director Tab.
 */
export function Icon3DClapper({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-cl1`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B4258" />
          <stop offset="100%" stopColor="#141824" />
        </linearGradient>
        <linearGradient id={`${uid}-cl2`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5FF9E" />
          <stop offset="100%" stopColor="#84CC16" />
        </linearGradient>
      </defs>
      <rect x="3" y="9" width="18" height="11.5" rx="2.8" fill={`url(#${uid}-cl1)`} stroke="#64748B" strokeWidth="1" />
      <path d="M3 7.5 L20.5 4 L21 7.5 L3.5 11 Z" fill={`url(#${uid}-cl2)`} />
      <polygon points="10,12 15.5,14.8 10,17.5" fill="#D5FF40" />
    </svg>
  );
}

/**
 * Colored 3D Video Edit Timeline & Spark Icon for Edit Tab.
 */
export function Icon3DEditStudio({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-body`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B435B" />
          <stop offset="55%" stopColor="#1B2030" />
          <stop offset="100%" stopColor="#0E111A" />
        </linearGradient>
        <linearGradient id={`${uid}-clipA`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={`${uid}-clipB`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={`${uid}-lime`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F5FF9E" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#84CC16" />
        </linearGradient>
      </defs>
      {/* 3D Dark Glass Video Frame */}
      <rect
        x="2.2"
        y="4.2"
        width="19.6"
        height="15.6"
        rx="4"
        fill={`url(#${uid}-body)`}
        stroke="#64748B"
        strokeOpacity="0.65"
        strokeWidth="1.1"
      />
      {/* Top specular highlight */}
      <path d="M5.5 5.4 H16.5" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1" strokeLinecap="round" />
      {/* Timeline Clip Blocks */}
      <rect x="4.5" y="8.2" width="6.2" height="3.2" rx="1.2" fill={`url(#${uid}-clipA)`} />
      <rect x="12.8" y="8.2" width="6.7" height="3.2" rx="1.2" fill={`url(#${uid}-clipB)`} />
      <rect x="4.5" y="13" width="10.2" height="3.2" rx="1.2" fill={`url(#${uid}-clipB)`} opacity="0.9" />
      <rect x="16" y="13" width="3.5" height="3.2" rx="1.2" fill={`url(#${uid}-clipA)`} opacity="0.85" />
      {/* Glowing Neon Lime Precision Playhead */}
      <rect x="11.1" y="6.6" width="1.8" height="11.2" rx="0.9" fill={`url(#${uid}-lime)`} />
      <polygon points="9.6,5.3 14.4,5.3 12,7.9" fill="#D5FF40" />
      {/* 3D Corner AI Spark */}
      <path
        d="M19.8 1.6 L20.5 3.6 L22.5 4.3 L20.5 5 L19.8 7 L19.1 5 L17.1 4.3 L19.1 3.6 Z"
        fill="#D5FF40"
      />
    </svg>
  );
}

/**
 * Colored 3D Scissors / Cut Icon.
 */
export function Icon3DScissors({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-sc`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
        <linearGradient id={`${uid}-bl`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
      {/* Crossed tapered metallic blades */}
      <path
        d="M8.6 8.8 L19.8 4.4 C20.4 4.2 20.8 4.8 20.3 5.3 L10.2 11.8 Z"
        fill={`url(#${uid}-bl)`}
      />
      <path
        d="M8.6 15.2 L19.8 19.6 C20.4 19.8 20.8 19.2 20.3 18.7 L10.2 12.2 Z"
        fill={`url(#${uid}-bl)`}
      />
      {/* Sculpted hollow handle rings */}
      <circle cx="6.2" cy="7.3" r="2.8" stroke={`url(#${uid}-sc)`} strokeWidth="2.1" fill="#11140F" fillOpacity="0.35" />
      <circle cx="6.2" cy="16.7" r="2.8" stroke={`url(#${uid}-sc)`} strokeWidth="2.1" fill="#11140F" fillOpacity="0.35" />
      {/* Precision pivot pin */}
      <circle cx="12.2" cy="12" r="1.25" fill="#D5FF40" />
    </svg>
  );
}

/**
 * Colored 3D Share / Rocket Publish Icon for Post Tab.
 */
export function Icon3DShare({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-sh`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <path d="M18 6 L7 12 L18 18" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="18" cy="6" r="3.2" fill={`url(#${uid}-sh)`} />
      <circle cx="6.5" cy="12" r="3.2" fill="#38BDF8" />
      <circle cx="18" cy="18" r="3.2" fill="#D5FF40" />
    </svg>
  );
}

/**
 * Colored 3D Sound Wave / Audio Equalizer Icon.
 */
export function Icon3DSoundWave({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-sw`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="50%" stopColor="#00FF87" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="9.5" width="3" height="5" rx="1.5" fill="#38BDF8" />
      <rect x="7" y="5.5" width="3" height="13" rx="1.5" fill={`url(#${uid}-sw)`} />
      <rect x="11.5" y="3" width="3" height="18" rx="1.5" fill="#D5FF40" />
      <rect x="16" y="6.5" width="3" height="11" rx="1.5" fill={`url(#${uid}-sw)`} />
      <rect x="20.5" y="10" width="2" height="4" rx="1" fill="#38BDF8" />
    </svg>
  );
}

/**
 * Colored 3D Play Prism Icon.
 */
export function Icon3DPlay({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-pl`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10" fill={`url(#${uid}-pl)`} />
      <polygon points="10,7.8 17,12 10,16.2" fill="#0A0B0E" />
    </svg>
  );
}

/**
 * Colored 3D Swap / Cycle Icon.
 */
export function Icon3DSwap({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-swp`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5FF9E" />
          <stop offset="100%" stopColor="#84CC16" />
        </linearGradient>
      </defs>
      <path d="M4 9 H18 L14.5 5.5" stroke={`url(#${uid}-swp)`} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 15 H6 L9.5 18.5" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Colored 3D Mute Speaker Icon.
 */
export function Icon3DMute({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-mt`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
      </defs>
      <path d="M3 9.5 H7 L12.5 5 V19 L7 14.5 H3 Z" fill="#94A3B8" />
      <path d="M16 9 L21 15 M21 9 L16 15" stroke={`url(#${uid}-mt)`} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Colored 3D Download Icon.
 */
export function Icon3DDownload({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-dl`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E9FF8A" />
          <stop offset="100%" stopColor="#65A30D" />
        </linearGradient>
      </defs>
      <path d="M4 16 V18.5 C4 19.6, 4.9 20.5, 6 20.5 H18 C19.1 20.5, 20 19.6, 20 18.5 V16" stroke="#94A3B8" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M12 15.5 L6.5 9.5 H10 V3.5 H14 V9.5 H17.5 Z" fill={`url(#${uid}-dl)`} />
    </svg>
  );
}

/**
 * Colored 3D Emerald Shield Icon (Kept / Protected Speech).
 */
export function Icon3DShield({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-sh`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="55%" stopColor="#00FF87" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <path d="M12 2.5 L4.5 5.8 V11.5 C4.5 16.5, 7.8 20.4, 12 21.8 C16.2 20.4, 19.5 16.5, 19.5 11.5 V5.8 L12 2.5 Z" fill={`url(#${uid}-sh)`} />
      <path d="M9 12.2 L11.2 14.4 L15.5 9.8" stroke="#064E3B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Colored 3D Gold Coins Icon (Shorts Credit Cost).
 */
export function Icon3DCoins({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-cn`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <ellipse cx="10" cy="14" rx="6.5" ry="3.2" fill="#B45309" />
      <ellipse cx="10" cy="12" rx="6.5" ry="3.2" fill={`url(#${uid}-cn)`} />
      <ellipse cx="14.5" cy="8.5" rx="6" ry="2.8" fill="#D97706" />
      <ellipse cx="14.5" cy="7" rx="6" ry="2.8" fill={`url(#${uid}-cn)`} />
    </svg>
  );
}

/**
 * Colored 3D Stacked Layers Icon (Visual Scenes / Overlays).
 */
export function Icon3DLayers({ className = "size-3.5" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-ly`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#DDD6FE" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <path d="M12 14.5 L3.5 10 L12 5.5 L20.5 10 Z" fill={`url(#${uid}-ly)`} />
      <path d="M3.5 14 L12 18.5 L20.5 14" stroke="#38BDF8" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3.5 17.5 L12 22 L20.5 17.5" stroke="#A78BFA" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Colored 3D Isometric Motion Cube + Orbit Ring Icon (3D Animations & Motion Graphics).
 */
export function Icon3DMotionCube({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-top`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F7FFB0" />
          <stop offset="100%" stopColor="#D5FF40" />
        </linearGradient>
        <linearGradient id={`${uid}-left`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={`${uid}-right`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      {/* Glowing 3D gyro orbit ring behind & around cube */}
      <ellipse
        cx="12"
        cy="12.5"
        rx="10.2"
        ry="4.1"
        transform="rotate(-18 12 12.5)"
        stroke="#D5FF40"
        strokeOpacity="0.65"
        strokeWidth="1.4"
      />
      {/* Isometric 3D Cube Faces */}
      <polygon points="12,3.4 18.8,7.3 12,11.2 5.2,7.3" fill={`url(#${uid}-top)`} />
      <polygon points="5.2,7.3 12,11.2 12,19.4 5.2,15.5" fill={`url(#${uid}-left)`} />
      <polygon points="18.8,7.3 12,11.2 12,19.4 18.8,15.5" fill={`url(#${uid}-right)`} />
      {/* Front orbit spark dot */}
      <circle cx="19.8" cy="9.6" r="1.5" fill="#F5FF9E" />
    </svg>
  );
}

/**
 * Colored 3D Kinetic Caption Badge Icon (Caption Studio / Subtitles).
 */
export function Icon3DCaptions({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-cc`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#84CC16" />
        </linearGradient>
      </defs>
      {/* 3D dark bevel shadow */}
      <rect x="2.5" y="5.8" width="19" height="13.5" rx="4" fill="#18202F" />
      {/* Glossy 3D Caption Tile */}
      <rect x="2.5" y="4.5" width="19" height="13.5" rx="4" fill={`url(#${uid}-cc)`} />
      {/* Crisp CC glyphs */}
      <path
        d="M10.2 9.4 C8.6 8.8, 6.8 9.6, 6.8 11.3 C6.8 13, 8.6 13.8, 10.2 13.2"
        stroke="#0A0B0E"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M16.8 9.4 C15.2 8.8, 13.4 9.6, 13.4 11.3 C13.4 13, 15.2 13.8, 16.8 13.2"
        stroke="#0A0B0E"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Colored 3D Studio Backdrop Frame & Swatch Icon (Canvas Background).
 */
export function Icon3DBackdrop({ className = "size-4" }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}-bg1`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="50%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#00FF87" />
        </linearGradient>
      </defs>
      {/* Outer 3D gradient studio backdrop frame */}
      <rect x="2.8" y="3.2" width="18.4" height="17.6" rx="4.2" fill={`url(#${uid}-bg1)`} />
      {/* Inner inset portrait video frame */}
      <rect x="6.5" y="6" width="11" height="12" rx="2.2" fill="#0D1018" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.1" />
      <circle cx="10" cy="9.6" r="1.4" fill="#D5FF40" />
      <path d="M7.5 16 L10.6 12.6 L13 14.8 L14.8 13.2 L16.5 16 Z" fill="#38BDF8" opacity="0.9" />
    </svg>
  );
}
