import React, { useState, useEffect } from 'react';
import { cn } from '../../lib/utils';
import { isImageCached, markImageCached, preloadImage } from '../../utils/imageCache';

/**
 * ProgressiveImage — displays a lightweight preview immediately (<100ms, 0ms when cached)
 * and loads the full-resolution image in the background, cross-fading smoothly once decoded.
 */
export function ProgressiveImage({
  previewSrc,
  fullSrc,
  alt = '',
  className = '',
  imgClassName = '',
  style,
  draggable = false,
  onFullLoad,
  onPreviewLoad,
  onError,
  imgRef,
}) {
  const effectivePreview = previewSrc || fullSrc || '';
  const effectiveFull = fullSrc || previewSrc || '';
  const sameUrl = !effectiveFull || effectiveFull === effectivePreview;

  const [fullReady, setFullReady] = useState(() =>
    sameUrl || isImageCached(effectiveFull)
  );
  const [previewReady, setPreviewReady] = useState(() =>
    isImageCached(effectivePreview) || isImageCached(effectiveFull)
  );

  useEffect(() => {
    if (!effectiveFull) return;
    if (sameUrl || isImageCached(effectiveFull)) {
      setFullReady(true);
      setPreviewReady(true);
      return;
    }

    setFullReady(false);
    setPreviewReady(isImageCached(effectivePreview));

    let cancelled = false;
    preloadImage(effectiveFull).then((ok) => {
      if (!cancelled && ok) {
        setFullReady(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [effectivePreview, effectiveFull, sameUrl]);

  return (
    <div className={cn('relative flex items-center justify-center', className)}>
      {/* Lightweight preview layer — always visible immediately when cached */}
      {effectivePreview && (!fullReady || !sameUrl) && (
        <img
          src={effectivePreview}
          alt={alt}
          draggable={draggable}
          decoding="async"
          fetchPriority="high"
          style={style}
          onLoad={(e) => {
            markImageCached(effectivePreview);
            setPreviewReady(true);
            onPreviewLoad?.(e);
            if (sameUrl) onFullLoad?.(e);
          }}
          onError={sameUrl ? onError : undefined}
          className={cn(
            imgClassName,
            'transition-opacity duration-200',
            previewReady || isImageCached(effectivePreview) ? 'opacity-100' : 'opacity-90'
          )}
        />
      )}

      {/* Full-resolution layer — loads in background & cross-fades smoothly */}
      {effectiveFull && !sameUrl && (
        <img
          ref={imgRef}
          src={effectiveFull}
          alt={alt}
          draggable={draggable}
          decoding="async"
          style={style}
          onLoad={(e) => {
            markImageCached(effectiveFull);
            setFullReady(true);
            onFullLoad?.(e);
          }}
          onError={onError}
          className={cn(
            imgClassName,
            'absolute inset-0 m-auto transition-opacity duration-300',
            fullReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
          )}
        />
      )}

      {/* Single-URL fast path */}
      {sameUrl && effectivePreview && imgRef && (
        <span ref={(node) => {
          if (node?.previousElementSibling && typeof imgRef === 'object' && imgRef !== null) {
            imgRef.current = node.previousElementSibling;
          }
        }} className="hidden" />
      )}
    </div>
  );
}

export default ProgressiveImage;
