import React, { useEffect, useRef, useState } from 'react';

export default function BottomSheet({
  snap = 'closed', // 'closed' | 'peek' | 'full'
  onChangeSnap,
  mobileKeyboardOpen = false,
  children,
}) {
  const dragStartYRef = useRef(null);
  const [dragDeltaY, setDragDeltaY] = useState(0);

  // Drop from 'full' to 'peek' automatically when mobile keyboard opens so composer stays reachable
  useEffect(() => {
    if (mobileKeyboardOpen && snap === 'full') {
      onChangeSnap?.('peek');
    }
  }, [mobileKeyboardOpen, snap, onChangeSnap]);

  useEffect(() => {
    if (snap === 'closed') return undefined;
    const close = event => {
      if (event.key === 'Escape' && !document.querySelector('[aria-modal="true"], .studio-settings')) onChangeSnap?.('closed');
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [snap, onChangeSnap]);

  if (snap === 'closed') return null;

  const baseHeightVh = snap === 'full' ? 92 : 52;

  const handlePointerDown = (e) => {
    dragStartYRef.current = e.clientY;
    setDragDeltaY(0);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (dragStartYRef.current === null) return;
    setDragDeltaY(e.clientY - dragStartYRef.current);
  };

  const handlePointerUp = () => {
    if (dragStartYRef.current === null) return;
    const delta = dragDeltaY;
    dragStartYRef.current = null;
    setDragDeltaY(0);

    if (Math.abs(delta) < 10) {
      // Tap on handle toggles peek <-> full
      onChangeSnap?.(snap === 'full' ? 'peek' : 'full');
      return;
    }
    if (delta < -45) {
      onChangeSnap?.('full');
    } else if (delta > 55) {
      if (snap === 'full') onChangeSnap?.('peek');
      else onChangeSnap?.('closed');
    }
  };

  return (
    <div className="lg:hidden fixed inset-0 z-[102] pointer-events-none">
      {/* Dimmed backdrop */}
      <div
        onClick={() => onChangeSnap?.('closed')}
        className="pointer-events-auto absolute inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity"
      />

      {/* Sheet container */}
      <div
        style={{
          height: `${baseHeightVh}dvh`,
          transform: dragDeltaY > 0 ? `translateY(${Math.min(260, dragDeltaY)}px)` : undefined,
        }}
        className="pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-2xl border-t border-white/[0.12] bg-[#111318] shadow-[0_-20px_60px_rgba(0,0,0,0.8)] transition-[height] duration-200 ease-out"
      >
        {/* Drag handle */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="button"
          tabIndex={0}
          aria-label="Resize or close project sheet"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onChangeSnap?.(snap === 'full' ? 'peek' : 'full');
            }
          }}
          className="flex h-7 shrink-0 touch-none items-center justify-center bg-[#111318] cursor-grab active:cursor-grabbing"
        >
          <span className="h-1 w-10 rounded-full bg-white/25" />
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}

