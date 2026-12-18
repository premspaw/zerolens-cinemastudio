import React from 'react';
import { isVivixVideoModel } from '../../../config/vivixVideo';
import {
  isHappyWanStandardModel,
  isHappyWanVideoModel,
  isMuseVideoModel,
} from '../../../config/cinemaVideoEngines';
import { cn } from '../../../lib/utils';

const ENGINE_ICON_ASSETS = {
  muse: {
    src: '/media/cinema/engines/muse-2.jpg',
    alt: 'Muse 2',
    ring: 'ring-violet-400/40',
  },
  maya: {
    src: '/media/cinema/engines/maya.jpg',
    alt: 'MAYA',
    ring: 'ring-cyan-300/40',
  },
  happywanStandard: {
    src: '/media/cinema/engines/happywan-std.jpg',
    alt: 'HappyWan Standard',
    ring: 'ring-emerald-300/40',
  },
  happywanPrime: {
    src: '/media/cinema/engines/happywan-prime.jpg',
    alt: 'HappyWan Prime',
    ring: 'ring-amber-300/45',
  },
  magic: {
    src: '/media/cinema/engines/magic.jpg',
    alt: 'Magic',
    ring: 'ring-[#c8f135]/40',
  },
};

function resolveEngineAsset(engine) {
  if (isMuseVideoModel(engine)) return ENGINE_ICON_ASSETS.muse;
  if (isVivixVideoModel(engine)) return ENGINE_ICON_ASSETS.maya;
  if (isHappyWanStandardModel(engine)) return ENGINE_ICON_ASSETS.happywanStandard;
  if (isHappyWanVideoModel(engine)) return ENGINE_ICON_ASSETS.happywanPrime;
  return ENGINE_ICON_ASSETS.magic;
}

export function CinemaEngineIcon({ engine, className }) {
  const { src, alt, ring } = resolveEngineAsset(engine);
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-flex size-6 shrink-0 overflow-hidden rounded-lg ring-1 bg-neutral-950 shadow-[0_2px_8px_rgba(0,0,0,0.45)]',
        ring,
        className,
      )}
    >
      <img
        src={src}
        alt={alt}
        loading="eager"
        decoding="async"
        className="size-full object-cover select-none pointer-events-none"
      />
    </span>
  );
}
