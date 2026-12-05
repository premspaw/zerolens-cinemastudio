import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronUp } from 'lucide-react';
import { cn } from '../../../lib/utils';

export function UpwardDropdown({ children, icon, label, badge, ariaLabel, accentColor = 'fuchsia' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ bottom: 0, left: 0 });
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  // Calculate position from trigger button
  const openDropdown = () => {
    if (!open && triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect();
      setPos({
        bottom: window.innerHeight - r.top + 8,
        left: r.left + r.width / 2,
      });
    }
    setOpen(v => !v);
  };

  // Close on outside click or window resize
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target) &&
        panelRef.current && !panelRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    
    const handleResize = () => {
      setOpen(false);
    };

    document.addEventListener('mousedown', handler);
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      document.removeEventListener('mousedown', handler);
      window.removeEventListener('resize', handleResize);
    };
  }, [open]);

  const colorMap = {
    fuchsia: { bg: 'bg-fuchsia-500/10', border: 'border-fuchsia-500/25', text: 'text-fuchsia-400', hoverBorder: 'hover:border-fuchsia-500/30', ring: 'shadow-fuchsia-500/10' },
    lime:    { bg: 'bg-[#c8f135]/10',    border: 'border-[#c8f135]/25',   text: 'text-[#c8f135]',   hoverBorder: 'hover:border-[#c8f135]/30', ring: 'shadow-[#c8f135]/10' },
    cyan:    { bg: 'bg-cyan-500/10',     border: 'border-cyan-500/25',    text: 'text-cyan-400',    hoverBorder: 'hover:border-cyan-500/30', ring: 'shadow-cyan-500/10' },
    violet:  { bg: 'bg-violet-500/10',   border: 'border-violet-500/25',  text: 'text-violet-400',  hoverBorder: 'hover:border-violet-500/30', ring: 'shadow-violet-500/10' },
  };
  const c = colorMap[accentColor] || colorMap.fuchsia;

  return (
    <>
      {/* Trigger pill */}
      <motion.button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 500, damping: 22 }}
        onClick={openDropdown}
        className={cn(
          "flex items-center gap-1 px-2 py-1 rounded-lg text-[7px] font-black uppercase tracking-widest border backdrop-blur-xl transition-colors shrink-0 origin-bottom",
          open
            ? `${c.bg} ${c.border} ${c.text}`
            : `bg-black/60 border-white/10 text-gray-500 hover:text-white ${c.hoverBorder}`
        )}
      >
        {icon}
        <span className="whitespace-nowrap">{label}</span>
        {badge && <span className={cn("text-[6px] px-1 py-0.5 rounded border ml-0.5", open ? `${c.border} ${c.text}` : "border-white/5 text-gray-600")}>{badge}</span>}
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className="ml-0.5"
        >
          <ChevronUp size={7} />
        </motion.span>
      </motion.button>

      {/* Fixed-position panel via portal */}
      {createPortal(
        <AnimatePresence>
          {open && (
            <>
              <div className="fixed inset-0 z-[9998] bg-black/40" onClick={() => setOpen(false)} />
              <motion.div
                ref={panelRef}
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                style={{
                  position: 'fixed',
                  bottom: pos.bottom,
                  left: Math.max(160, Math.min(window.innerWidth - 160, pos.left)),
                  transform: 'translateX(-50%)',
                  zIndex: 9999,
                  backgroundColor: '#12141d'
                }}
                className={cn(
                  "min-w-[260px] max-w-[320px] max-h-[340px] overflow-y-auto custom-scrollbar",
                  "bg-[#12141d] border border-zinc-700/90 rounded-2xl p-2 shadow-[0_25px_80px_rgba(0,0,0,1)]",
                  `shadow-lg ${c.ring}`
                )}
              >
                {typeof children === 'function' ? children(() => setOpen(false)) : children}
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}

