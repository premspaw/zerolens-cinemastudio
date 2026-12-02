import { useEffect, useRef, useState } from 'react';
import { syncPreviewPlayback, hasPreviewMediaError } from '../../lib/previewPlayback';
import { landingVideoPoster } from '../../config/landingMedia';
import { observePreviewSlot } from '../../lib/previewBudget';
import { usePrefersReducedMotion, useViewportInView } from '../../lib/useViewportInView';

/** Warm metadata near the viewport, but decode/play only after initial paint & while visible. */
export default function ViewportVideo({ src, muted = true, loop = true, style, poster, playbackGroup, autoPlay = true, playOnHover = false, ...props }) {
    const ref = useRef(null);
    const slotGrantedRef = useRef(false);
    const nearView = useViewportInView(ref, { once: true, margin: '200px' });
    const inView = useViewportInView(ref, { margin: '0px' });
    const reducedMotion = usePrefersReducedMotion();
    const [pageVisible, setPageVisible] = useState(() => !document.hidden);
    const [failed, setFailed] = useState(false);
    const [hovered, setHovered] = useState(false);
    const [hasSlot, setHasSlot] = useState(false);
    const [hasStarted, setHasStarted] = useState(false);
    const previewPoster = poster || landingVideoPoster(src);
    // Defer heavy MP4 downloads on cards that already have a crisp WebP poster until after initial LCP paint or first user interaction
    const [mediaReady, setMediaReady] = useState(() => !previewPoster);

    useEffect(() => {
        if (mediaReady || !previewPoster) return undefined;
        let done = false;
        const activate = () => {
            if (done) return;
            done = true;
            setMediaReady(true);
        };
        const timer = window.setTimeout(activate, 4200);
        window.addEventListener('pointerdown', activate, { once: true, passive: true });
        window.addEventListener('touchstart', activate, { once: true, passive: true });
        window.addEventListener('scroll', activate, { once: true, passive: true, capture: true });
        window.addEventListener('keydown', activate, { once: true, passive: true });
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('pointerdown', activate);
            window.removeEventListener('touchstart', activate);
            window.removeEventListener('scroll', activate, true);
            window.removeEventListener('keydown', activate);
        };
    }, [mediaReady, previewPoster]);

    const eligible = mediaReady && inView && pageVisible && !reducedMotion && !failed && (autoPlay || (playOnHover && hovered));
    const shouldPlay = eligible && (!playbackGroup || hasSlot);

    useEffect(() => { setFailed(false); setHasStarted(false); }, [src]);
    useEffect(() => observePreviewSlot({
        group: playbackGroup, element: ref.current, source: src, eligible,
        onChange(active) {
            slotGrantedRef.current = active;
            // Pause synchronously before handing a budget slot to another player.
            if (!active) syncPreviewPlayback(ref.current, false);
            setHasSlot(active);
            if (active) setHasStarted(true);
        },
    }), [playbackGroup, src, eligible]);

    useEffect(() => {
        const onVisibility = () => setPageVisible(!document.hidden);
        document.addEventListener('visibilitychange', onVisibility);
        return () => document.removeEventListener('visibilitychange', onVisibility);
    }, []);
    useEffect(() => {
        const video = ref.current;
        syncPreviewPlayback(video, shouldPlay && (!playbackGroup || slotGrantedRef.current));
        return () => syncPreviewPlayback(video, false);
    }, [src, nearView, shouldPlay, playbackGroup]);

    const attachSrc = mediaReady && nearView && (!playbackGroup || hasSlot || hasStarted || !previewPoster);

    return <>
        <video
            {...props}
            ref={ref}
            src={attachSrc ? src : undefined}
            poster={previewPoster}
            aria-hidden={muted ? 'true' : undefined}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            muted={muted}
            loop={loop}
            playsInline
            preload={previewPoster ? 'none' : 'metadata'}
            onCanPlay={() => { setFailed(false); syncPreviewPlayback(ref.current, shouldPlay && (!playbackGroup || slotGrantedRef.current)); }}
            onError={() => { if (hasPreviewMediaError(ref.current)) setFailed(true); }}
            style={style}
        />
        {failed && <span role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#aaa', background: '#111', fontSize: 12 }}>Preview unavailable</span>}
    </>;
}
