import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Video, Music, Plus, X, Layers } from 'lucide-react';
import { cn } from '../../../lib/utils';

const SPRING = { type: 'spring', stiffness: 420, damping: 28, mass: 0.7 };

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
  bundleOpen = false,
  setBundleOpen,
  onAddClick,
  onInsertTag,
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
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.985 }}
          transition={SPRING}
          onClick={onAddClick}
          aria-label={emptyLabel}
          className="w-full h-14 rounded-xl border border-dashed border-white/20 hover:border-[#c8f135]/70 bg-neutral-950/60 hover:bg-neutral-900/90 flex items-center justify-center gap-2.5 text-neutral-300 hover:text-white transition-colors cursor-pointer"
        >
          <div className="size-6 rounded-full bg-[#c8f135]/15 border border-[#c8f135]/35 flex items-center justify-center shrink-0">
            <Plus size={13} className="text-[#c8f135]" />
          </div>
          <span className="text-xs font-semibold">{emptyLabel}</span>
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
                title={`Click to insert ${item.tag} in prompt`}
                className="relative aspect-square w-full group overflow-hidden border border-white/15 bg-neutral-950 flex items-center justify-center cursor-pointer transition-colors hover:border-[#c8f135]/65 rounded-xl"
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

                <div className="absolute inset-x-1 bottom-1 py-0.5 px-1 rounded bg-black/80 font-mono font-bold text-center text-[#c8f135] truncate text-[7.5px]">
                  {item.tag}
                </div>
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
              className="relative aspect-square w-full cursor-pointer focus-visible:outline-none overflow-visible"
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

          {/* Column 4 (or next col): Always fits cleanly inside the 4-col grid */}
          {canAddMore && (
            <motion.button
              type="button"
              layout
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              transition={SPRING}
              onClick={onAddClick}
              aria-label="Add Reference"
              className="aspect-square w-full rounded-xl border border-dashed border-white/20 hover:border-[#c8f135]/70 bg-neutral-950/60 hover:bg-neutral-900 flex flex-col items-center justify-center gap-1 text-neutral-300 hover:text-white transition-colors cursor-pointer"
            >
              <div className="size-5 rounded-full bg-[#c8f135]/15 border border-[#c8f135]/35 flex items-center justify-center shrink-0">
                <Plus size={12} className="text-[#c8f135]" />
              </div>
              <span className="text-[9.5px] font-semibold text-neutral-300 leading-none">
                Add
              </span>
            </motion.button>
          )}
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
                    <div className="absolute inset-x-0.5 bottom-0.5 py-0.5 px-1 rounded bg-black/80 font-mono font-bold text-center text-[#c8f135] truncate text-[7.5px]">
                      {item.tag}
                    </div>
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

