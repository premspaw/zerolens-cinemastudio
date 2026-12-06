import React from 'react';
import { DropUpSelect } from '../../components/marketing/components/DropUpSelect';
import { cn } from '../../lib/utils';

export default function RealEstateDropUp({
  label, className, triggerClassName, menuTitle = label, ariaLabel = label, placement = 'up', ...props
}) {
  return (
    <div className={cn('min-w-0', className)}>
      {label && <span className="mb-1.5 block text-xs font-medium text-white/75">{label}</span>}
      <DropUpSelect
        {...props}
        placement={placement}
        menuTitle={menuTitle}
        ariaLabel={ariaLabel}
        triggerClassName={cn('min-h-11 gap-1.5 rounded-lg bg-[#111113] px-2 py-2 tabular-nums', triggerClassName)}
      />
    </div>
  );
}
