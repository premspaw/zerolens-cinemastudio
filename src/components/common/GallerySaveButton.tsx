import React, { useState, useRef, useEffect } from 'react';
import { Download, Loader2, Check, Share2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  saveMediaToGallery,
  type GalleryMediaKind,
} from '../../features/ZeroEdits/utils/mobileGallerySave';

type SaveButtonPhase = 'idle' | 'preparing' | 'ready' | 'done';

export interface GallerySaveButtonProps {
  url: string;
  filename: string;
  kind?: GalleryMediaKind | 'auto';
  title?: string;
  idleLabel?: string;
  className?: string;
  iconSize?: number;
  ariaLabel?: string;
  onNotify?: (message: string, type?: 'info' | 'success' | 'error') => void;
}

/**
 * Unified mobile-safe Save / Download button for Cinema Studio & UGC Studio galleries.
 * - Android & Desktop: starts an instant native browser download (0ms, no JS RAM buffering).
 * - iOS Safari: deduplicates fetch with live % progress, then opens the native Photos Share Sheet;
 *   if iOS expires the tap gesture while fetching a large video, switches to a clear pulsing
 *   "Tap to Save to Photos" state so the follow-up tap opens the Share Sheet in 0ms.
 */
export function GallerySaveButton({
  url,
  filename,
  kind = 'auto',
  title,
  idleLabel = 'Save to Gallery',
  className,
  iconSize = 14,
  ariaLabel,
  onNotify,
}: GallerySaveButtonProps) {
  const [phase, setPhase] = useState<SaveButtonPhase>('idle');
  const [progress, setProgress] = useState<number>(0);
  const resetTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  // Reset state if card URL changes
  useEffect(() => {
    setPhase('idle');
    setProgress(0);
  }, [url]);

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!url || phase === 'preparing') return;

    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    setPhase('preparing');
    setProgress(0);

    try {
      const result = await saveMediaToGallery({
        url,
        filename,
        kind,
        title,
        onProgress: (pct) => {
          if (mountedRef.current) setProgress(pct);
        },
      });

      if (!mountedRef.current) return;

      if (result.status === 'cancelled') {
        setPhase('idle');
        return;
      }

      if (result.status === 'needs_tap') {
        setPhase('ready');
        onNotify?.(
          result.message || 'Ready! Tap once more to open Save to Photos.',
          'info'
        );
        return;
      }

      if (result.status === 'shared' || result.status === 'downloaded') {
        setPhase('done');
        onNotify?.(result.message || 'Saved to your device!', 'success');
        resetTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) setPhase('idle');
        }, 2500);
        return;
      }

      setPhase('idle');
      onNotify?.(result.message || 'Could not save media.', 'error');
    } catch {
      if (!mountedRef.current) return;
      setPhase('idle');
      onNotify?.('Could not save media. Please try again.', 'error');
    }
  };

  const label =
    phase === 'preparing'
      ? progress > 0 && progress < 100
        ? `Preparing ${progress}%`
        : 'Preparing…'
      : phase === 'ready'
        ? 'Tap to Save to Photos'
        : phase === 'done'
          ? 'Saved'
          : idleLabel;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={phase === 'preparing'}
      aria-label={ariaLabel || label}
      aria-busy={phase === 'preparing'}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer touch-manipulation active:scale-[0.98] disabled:cursor-wait',
        phase === 'ready' &&
          'ring-2 ring-white/80 animate-pulse !bg-[#00FF87] !text-[#08090C]',
        phase === 'done' && '!bg-emerald-400 !text-[#08090C]',
        className
      )}
    >
      {phase === 'preparing' ? (
        <Loader2 size={iconSize} className="animate-spin shrink-0" />
      ) : phase === 'ready' ? (
        <Share2 size={iconSize} className="stroke-[2.5] shrink-0" />
      ) : phase === 'done' ? (
        <Check size={iconSize} className="stroke-[2.75] shrink-0" />
      ) : (
        <Download size={iconSize} className="stroke-[2.5] shrink-0" />
      )}
      <span className="truncate">{label}</span>
    </button>
  );
}

export default GallerySaveButton;
