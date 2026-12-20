import React from 'react';
import { isVivixVideoModel } from '../../../config/vivixVideo';
import {
  isHappyWanStandardModel,
  isHappyWanVideoModel,
  isMuseVideoModel,
} from '../../../config/cinemaVideoEngines';
import { cn } from '../../../lib/utils';
import BrandLogo from '../../common/BrandLogo';

const ENGINE_ICON_CONFIG = {
  muse: {
    alt: 'Muse 2',
    ring: 'ring-blue-400/40',
    bg: 'bg-white',
    src: '/icons/cinema/engines/muse-2-logo.png?v=1',
  },
  maya: {
    alt: 'MAYA',
    ring: 'ring-[#c8f135]/40',
    bg: 'bg-gradient-to-br from-[#0B100A] via-[#0E1110] to-[#0A1718]',
    render: () => <BrandLogo size="78%" className="pointer-events-none select-none" />,
  },
  happywanStandard: {
    alt: 'HappyWan Standard',
    ring: 'ring-emerald-400/40',
    bg: 'bg-white',
    src: '/icons/cinema/engines/happywan-std-logo.png?v=1',
  },
  happywanPrime: {
    alt: 'HappyWan Prime',
    ring: 'ring-amber-400/45',
    bg: 'bg-white',
    src: '/icons/cinema/engines/happywan-prime-logo.png?v=1',
  },
  magic: {
    alt: 'Magic',
    ring: 'ring-[#c8f135]/45',
    bg: 'bg-[#080908]',
    src: '/icons/cinema/engines/magic-logo.png?v=1',
  },
};

function resolveEngineConfig(engine) {
  if (isMuseVideoModel(engine)) return ENGINE_ICON_CONFIG.muse;
  if (isVivixVideoModel(engine)) return ENGINE_ICON_CONFIG.maya;
  if (isHappyWanStandardModel(engine)) return ENGINE_ICON_CONFIG.happywanStandard;
  if (isHappyWanVideoModel(engine)) return ENGINE_ICON_CONFIG.happywanPrime;
  return ENGINE_ICON_CONFIG.magic;
}

export function CinemaEngineIcon({ engine, className }) {
  const { alt, ring, bg, src, render } = resolveEngineConfig(engine);
  return (
    <span
      role="img"
      aria-label={alt}
      className={cn(
        'relative inline-flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-lg ring-1 shadow-[0_2px_8px_rgba(0,0,0,0.45)]',
        ring,
        bg,
        className,
      )}
    >
      {src ? (
        <img
          src={src}
          alt={alt}
          loading="eager"
          decoding="async"
          className="size-full object-cover select-none pointer-events-none"
        />
      ) : (
        render()
      )}
    </span>
  );
}
