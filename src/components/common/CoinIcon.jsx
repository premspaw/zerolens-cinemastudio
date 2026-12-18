import React from 'react';
import { cn } from '../../lib/utils';

/**
 * Reusable ZeroLens Gold Coin icon backed by the transparent 3D gold coin PNG
 * (`public/icons/coin.png`). Use everywhere coin balances, costs, or packs appear.
 */
export default function CoinIcon({
  size = 16,
  className = '',
  alt = 'Coins',
  ...props
}) {
  return (
    <img
      src="/icons/coin.png"
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      loading="eager"
      decoding="async"
      className={cn(
        'inline-block shrink-0 select-none object-contain align-middle drop-shadow-[0_1px_3px_rgba(245,184,46,0.35)]',
        className
      )}
      style={{ width: size, height: size }}
      {...props}
    />
  );
}
