import React from 'react';
import { cn } from '../../../lib/utils';

/**
 * Pill3DIcon — compact "3D" bevel tile used as the leading glyph inside the
 * parameter pills (duration, resolution, aspect ratio, SFX, …).
 *
 * Visual language mirrors the glossy lime buttons already used across Cinema
 * Studio (see lightbox/components/LightboxControlsPanel.jsx): a bright
 * top-to-bottom gradient, an inner top highlight, a dark bottom bevel and a
 * soft coloured drop shadow, so every pill reads as the same material.
 */

const TONES = {
  lime: 'from-[#eaffa3] via-[#d5ff40] to-[#9ec415] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),inset_0_-1px_0_rgba(0,0,0,0.28),0_1px_4px_rgba(200,241,53,0.35)]',
  cyan: 'from-[#bdf7ff] via-[#57e0f5] to-[#0f93ac] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),inset_0_-1px_0_rgba(0,0,0,0.3),0_1px_4px_rgba(34,211,238,0.32)]',
  fuchsia: 'from-[#fbd2ff] via-[#ee86fb] to-[#a828bd] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),inset_0_-1px_0_rgba(0,0,0,0.3),0_1px_4px_rgba(232,121,249,0.32)]',
  violet: 'from-[#ddd6ff] via-[#a894ff] to-[#6236cf] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),inset_0_-1px_0_rgba(0,0,0,0.3),0_1px_4px_rgba(167,139,250,0.32)]',
  amber: 'from-[#ffeab4] via-[#fbbf24] to-[#bc7805] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),inset_0_-1px_0_rgba(0,0,0,0.3),0_1px_4px_rgba(251,191,36,0.32)]',
  emerald: 'from-[#bcffdf] via-[#36d69c] to-[#0b8156] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),inset_0_-1px_0_rgba(0,0,0,0.3),0_1px_4px_rgba(52,211,153,0.32)]',
  slate: 'from-[#d3dce9] via-[#93a1b8] to-[#4d5769] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-1px_0_rgba(0,0,0,0.3),0_1px_4px_rgba(0,0,0,0.45)]',
};

export function Pill3DIcon({ icon: Icon, tone = 'lime', className, glyphClassName, children }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative grid size-[18px] shrink-0 place-items-center overflow-hidden rounded-[6px] bg-gradient-to-b ring-1 ring-inset ring-white/35',
        TONES[tone] || TONES.lime,
        className
      )}
    >
      {/* top gloss — kills the flat look and gives the tile its 3D read */}
      <span className="pointer-events-none absolute inset-x-[2px] top-[1.5px] h-[45%] rounded-[4px] bg-gradient-to-b from-white/70 to-white/0" />
      {Icon ? (
        <Icon
          className={cn('relative size-[10px] text-black/85', glyphClassName)}
          strokeWidth={2.75}
        />
      ) : children}
    </span>
  );
}

export default Pill3DIcon;
