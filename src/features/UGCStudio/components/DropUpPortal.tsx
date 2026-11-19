import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

export interface DropUpPortalProps {
  triggerRef: React.RefObject<HTMLButtonElement>;
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  width?: number;
}

export const DropUpPortal: React.FC<DropUpPortalProps> = ({ triggerRef, isOpen, onClose, children, width = 260 }) => {
  const [pos, setPos] = useState<{ bottom: string; left: string; width: string }>({ bottom: '0px', left: '0px', width: `${width}px` });

  useEffect(() => {
    if (isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const clampedWidth = Math.min(width, window.innerWidth - 16);
      let left = rect.left;
      if (left + clampedWidth > window.innerWidth - 8) {
        left = Math.max(8, window.innerWidth - clampedWidth - 8);
      }
      setPos({
        bottom: `${window.innerHeight - rect.top + 8}px`,
        left: `${left}px`,
        width: `${clampedWidth}px`
      });
    }
  }, [isOpen, triggerRef, width]);

  if (!isOpen) return null;

  return createPortal(
    <>
      <div className="fixed inset-0 z-[9998]" onClick={onClose} />
      <div
        style={{
          position: 'fixed',
          bottom: pos.bottom,
          left: pos.left,
          width: pos.width,
        }}
        className="z-[9999] bg-neutral-950/[0.98] border border-white/[0.1] rounded-2xl shadow-[0_18px_48px_rgba(0,0,0,0.75)] overflow-hidden backdrop-blur-2xl ring-1 ring-white/[0.04] p-1"
      >
        {children}
      </div>
    </>,
    document.body
  );
};

export default DropUpPortal;
