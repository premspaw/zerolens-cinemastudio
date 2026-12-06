import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Video, Music, Plus, X, Layers } from 'lucide-react';
import { cn } from '../../../lib/utils';

const SPRING = { type: 'spring', stiffness: 420, damping: 28, mass: 0.7 };

function Premium3DMediaIcon({ compact = false }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn(
        'shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]',
        compact ? 'size-8' : 'size-12'
      )}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="refCardBack" x1="8" y1="6" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B4256" />
          <stop offset="100%" stopColor="#161923" />
        </linearGradient>
        <linearGradient id="refCardFront" x1="10" y1="10" x2="38" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2A2F3D" />
          <stop offset="48%" stopColor="#151821" />
          <stop offset="100%" stopColor="#0B0D13" />
        </linearGradient>
        <linearGradient id="refBevel" x1="12" y1="11" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="45%" stopColor="#C8F135" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
        </linearGradient>
        <linearGradient id="refLimeOrb" x1="27" y1="26" x2="43" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6FF70" />
          <stop offset="55%" stopColor="#C8F135" />
          <stop offset="100%" stopColor="#7FA310" />
        </linearGradient>
        <linearGradient id="refMountain" x1="14" y1="22" x2="31" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C8F135" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.7" />
        </linearGradient>
      </defs>

      {/* Back tilted 3D card */}
      <g transform="rotate(-10 22 24)">
        <rect x="7" y="9" width="24" height="24" rx="6" fill="url(#refCardBack)" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
      </g>

      {/* Front elevated 3D glass card */}
      <rect x="12" y="11" width="26" height="26" rx="7" fill="url(#refCardFront)" stroke="url(#refBevel)" strokeWidth="1.2" />
      {/* Top specular highlight */}
      <path d="M16 12.5H34" stroke="rgba(255,255,255,0.45)" strokeWidth="1" strokeLinecap="round" />

      {/* Crisp stylized scene inside the 3D card */}
      <circle cx="20.5" cy="19" r="2.3" fill="#FDE047" />
      <path d="M15.5 31L21.5 24.2L25.5 28.4L29 24.8L34.5 31H15.5Z" fill="url(#refMountain)" />

      {/* 3D Lime Plus Medallion */}
      <circle cx="35.5" cy="34.5" r="8.5" fill="url(#refLimeOrb)" stroke="#0A0C10" strokeWidth="2" />
      <path d="M35.5 31V38M32 34.5H39" stroke="#090B0E" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

function ThumbContent({ item, compact = false }) {
  if (item.type === 'video') {
    return (
      <div className="relative w-full h-full">
        <video src={item.url} className="w-full h-full object-cover" muted playsInline />
        <div className="absolute top-1 left-1 p-0.5 rounded bg-black/75 text-cyan-400">
          <Video size={compact ? 7 : 8} />
        </div>
      </div>
    );
  }
  if (item.type === 'audio') {
    return (
      <div className="flex flex-col items-center justify-center w-full h-full bg-emerald-950/45 p-1 text-center">
        <Music size={compact ? 11 : 13} className="text-emerald-400 shrink-0" />
        {!compact && (
          <span className="mt-0.5 text-[7.5px] font-mono text-emerald-200 truncate w-full px-0.5">
            {item.name || 'Audio'}
          </span>
        )}
      </div>
    );
  }
  return (
    <img
      src={item.url}
      alt={item.label || item.tag}
      className="w-full h-full object-cover"
      draggable={false}
    />
  );
}

/**
 * Framer-style fixed-width Reference Bundle Deck.
 * Always stays strictly inside a 4-column grid (never overflows horizontally or vertically):
 * - 0 items: full-width sleek Add bar
 * - 1..3 items: [item1]..[itemN] + [Add] inside 4 columns
 * - 4+ items: [item1] [item2] [3D Fanned Framer Stack (+N)] [Add] inside 4 columns
 */
export function ReferenceBundleDeck({
  items = [],
  maxTotal = 20,
  emptyLabel = 'Add Reference',
  emptySubtitle = 'Images · Video · Audio · Project Box',
  countsSummary = null,
  bundleOpen = false,
  setBundleOpen,
  onAddClick,
  onInsertTag,
  hideTag = false,
}) {
  const [stackHovered, setStackHovered] = useState(false);

  const totalLoaded = items.length;
  const hasOverflow = totalLoaded > 3;
  // Strictly max 4 columns total: when overflowing, show 2 items + 1 stack + 1 Add = 4 cols!
  const visibleItems = hasOverflow ? items.slice(0, 2) : items;
  const bundledItems = hasOverflow ? items.slice(2) : [];
  const canAddMore = totalLoaded < maxTotal;

  // Up to 3 real preview cards for the fanned Framer stack
  const stackPreviewCards = bundledItems.slice(0, 3);

  return (
    <div className="w-full">
      {totalLoaded === 0 ? (
        <motion.button
          type="button"
          whileHover={{ scale: 1.012, y: -1 }}
          whileTap={{ scale: 0.985 }}
          transition={SPRING}
          onClick={onAddClick}
          aria-label={emptyLabel}
          className="group relative w-full h-[132px] rounded-2xl overflow-hidden border border-white/[0.12] hover:border-[#c8f135]/55 bg-gradient-to-b from-[#1A1D27] via-[#12141C] to-[#0B0D13] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_12px_28px_rgba(0,0,0,0.48)] flex flex-col items-center justify-center gap-2 px-4 text-center transition-all cursor-pointer"
        >
          {/* Ambient studio rim glow on hover */}
          <div className="pointer-events-none absolute -right-6 -top-8 size-32 rounded-full bg-[#c8f135]/[0.07] group-hover:bg-[#c8f135]/[0.16] blur-2xl transition-colors duration-300" />
          <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />

          <motion.div
            className="relative z-10 shrink-0"
            whileHover={{ rotate: -4, scale: 1.06 }}
            transition={SPRING}
          >
            <Premium3DMediaIcon />
          </motion.div>
          <div className="relative z-10 min-w-0">
            <div className="text-[13px] font-bold tracking-tight text-white group-hover:text-[#e6ff70] transition-colors">
              {emptyLabel}
            </div>
            <div className="text-[10px] font-medium text-neutral-400 mt-0.5 tabular-nums">
              {emptySubtitle}
            </div>
          </div>
        </motion.button>
      ) : (
        <div className="grid grid-cols-4 gap-2 w-full">
          <AnimatePresence initial={false} mode="popLayout">
            {visibleItems.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, scale: 0.82 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={SPRING}
                onClick={() => onInsertTag?.(item.tag)}
                title={hideTag ? (item.name || item.label || item.tag) : `Click to insert ${item.tag} in prompt`}
                className="relative aspect-[4/5] w-full group overflow-hidden border border-white/15 bg-neutral-950 flex items-center justify-center cursor-pointer transition-colors hover:border-[#c8f135]/65 rounded-xl"
              >
                <ThumbContent item={item} />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    item.onRemove();
                  }}
                  aria-label={`Remove ${item.tag}`}
                  className="absolute top-1 right-1 size-4 rounded-full bg-black/85 text-white hover:bg-rose-600 flex items-center justify-center transition-colors z-10 cursor-pointer"
                >
                  <X size={9} />
                </button>

                {!hideTag && (
                  <div className="absolute inset-x-1 bottom-1 py-0.5 px-1 rounded bg-black/80 font-mono font-bold text-center text-[#c8f135] truncate text-[7.5px]">
                    {item.tag}
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Column 3: Framer-Style 3D Fanned Stack Card when 4+ items */}
          {hasOverflow && (
            <motion.button
              type="button"
              layout
              initial={{ opacity: 0, scale: 0.82 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={SPRING}
              onMouseEnter={() => setStackHovered(true)}
              onMouseLeave={() => setStackHovered(false)}
              onClick={() => setBundleOpen?.((v) => !v)}
              title={`View all ${totalLoaded} references`}
              className="relative aspect-[4/5] w-full cursor-pointer focus-visible:outline-none overflow-visible"
            >
              {/* Back Card 2 (deepest) */}
              <motion.div
                animate={{
                  rotate: stackHovered ? 8 : 5,
                  x: stackHovered ? 3 : 2,
                  y: stackHovered ? -4 : -2,
                  scale: stackHovered ? 0.94 : 0.9,
                }}
                transition={SPRING}
                className="absolute inset-0.5 rounded-xl overflow-hidden bg-neutral-800 border border-white/20 shadow-md pointer-events-none"
              >
                {stackPreviewCards[2] && <ThumbContent item={stackPreviewCards[2]} compact />}
                <div className="absolute inset-0 bg-black/45" />
              </motion.div>

              {/* Back Card 1 (middle) */}
              <motion.div
                animate={{
                  rotate: stackHovered ? -7 : -4,
                  x: stackHovered ? -3 : -1.5,
                  y: stackHovered ? -3 : -1,
                  scale: stackHovered ? 0.97 : 0.95,
                }}
                transition={SPRING}
                className="absolute inset-0.5 rounded-xl overflow-hidden bg-neutral-900 border border-[#c8f135]/35 shadow-md pointer-events-none"
              >
                {stackPreviewCards[1] && <ThumbContent item={stackPreviewCards[1]} compact />}
                <div className="absolute inset-0 bg-black/35" />
              </motion.div>

              {/* Front Top Card */}
              <motion.div
                animate={{
                  y: stackHovered ? -2 : 0,
                  scale: stackHovered ? 1.03 : 1,
                }}
                transition={SPRING}
                className={cn(
                  'relative size-full rounded-xl overflow-hidden border bg-neutral-950 flex flex-col items-center justify-center shadow-lg',
                  bundleOpen ? 'border-[#c8f135] ring-2 ring-[#c8f135]/25' : 'border-[#c8f135]/55'
                )}
              >
                {stackPreviewCards[0] && (
                  <div className="absolute inset-0 opacity-45">
                    <ThumbContent item={stackPreviewCards[0]} compact />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/35" />
                <span className="relative z-10 text-sm font-black text-[#d9ff52] font-mono tabular-nums leading-none drop-shadow">
                  +{bundledItems.length}
                </span>
                <span className="relative z-10 mt-0.5 text-[7.5px] font-bold uppercase tracking-wider text-neutral-200 flex items-center gap-0.5">
                  <Layers size={8} className="text-[#c8f135]" />
                  <span>Stack</span>
                </span>
              </motion.div>
            </motion.button>
          )}

          {/* Column 4 (or next col): Premium 3D Add tile, always fits cleanly inside the 4-col grid */}
          {canAddMore && (
            <motion.button
              type="button"
              layout
              whileHover={{ scale: 1.04, y: -1 }}
              whileTap={{ scale: 0.95 }}
              transition={SPRING}
              onClick={onAddClick}
              aria-label="Add Reference"
              className="group relative aspect-[4/5] w-full rounded-xl overflow-hidden border border-white/[0.14] hover:border-[#c8f135]/65 bg-gradient-to-b from-[#1B1F2A] to-[#0D0F16] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_14px_rgba(0,0,0,0.4)] flex flex-col items-center justify-center gap-1 text-neutral-300 hover:text-white transition-colors cursor-pointer"
            >
              <Premium3DMediaIcon compact />
              <span className="text-[8.5px] font-bold tracking-wide text-neutral-300 group-hover:text-[#e6ff70] leading-none">
                Add
              </span>
            </motion.button>
          )}
        </div>
      )}

      {totalLoaded > 0 && countsSummary && (
        <div className="mt-1.5 px-1 flex items-center justify-between text-[9.5px] font-mono tabular-nums text-neutral-400">
          <span>{countsSummary}</span>
          <span className="text-[#c8f135]/85 font-semibold">{totalLoaded} loaded</span>
        </div>
      )}

      {/* Framer Motion Floating Stack Popover — opens over prompt without pushing layout */}
      <AnimatePresence>
        {bundleOpen && items.length > 0 && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="fixed inset-0 z-[230] bg-black/45"
              onClick={() => setBundleOpen?.(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={SPRING}
              className="absolute left-0 right-0 top-full mt-2 z-[240] rounded-2xl bg-[#0E111A] border border-white/[0.14] shadow-[0_24px_64px_rgba(0,0,0,0.85)] p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Layers size={12} className="text-[#c8f135]" />
                  <span>Reference Stack ({totalLoaded})</span>
                </span>
                <button
                  type="button"
                  onClick={() => setBundleOpen?.(false)}
                  className="p-1 rounded-lg hover:bg-white/10 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 max-h-56 overflow-y-auto custom-scrollbar pr-0.5">
                {items.map((item) => (
                  <motion.div
                    key={`stack_${item.id}`}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={SPRING}
                    onClick={() => {
                      onInsertTag?.(item.tag);
                      setBundleOpen?.(false);
                    }}
                    className="relative aspect-square rounded-xl overflow-hidden border border-white/15 bg-neutral-950 cursor-pointer hover:border-[#c8f135]/65"
                  >
                    <ThumbContent item={item} />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        item.onRemove();
                      }}
                      aria-label={`Remove ${item.tag}`}
                      className="absolute top-0.5 right-0.5 size-4 rounded-full bg-black/85 text-white hover:bg-rose-600 flex items-center justify-center cursor-pointer"
                    >
                      <X size={9} />
                    </button>
                    {!hideTag && (
                      <div className="absolute inset-x-0.5 bottom-0.5 py-0.5 px-1 rounded bg-black/80 font-mono font-bold text-center text-[#c8f135] truncate text-[7.5px]">
                        {item.tag}
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

