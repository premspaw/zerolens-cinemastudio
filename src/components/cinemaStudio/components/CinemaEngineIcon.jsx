import React from 'react';
import { Film, Wand2 } from 'lucide-react';
import { isVivixVideoModel } from '../../../config/vivixVideo';
import { cn } from '../../../lib/utils';

export function CinemaEngineIcon({ engine, className }) {
  const film = isVivixVideoModel(engine);
  const Icon = film ? Film : Wand2;
  return (
    <span aria-hidden="true" className={cn(
      'grid size-5 shrink-0 place-items-center rounded-md border',
      film ? 'border-cyan-300/25 bg-cyan-300/10 text-cyan-300'
        : 'border-lime-300/25 bg-lime-300/10 text-lime-300',
      className,
    )}>
      <Icon className="size-3" />
    </span>
  );
}
