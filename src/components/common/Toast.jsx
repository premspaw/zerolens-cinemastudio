import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from 'lucide-react'
import { useAppStore } from '../../store'

export function Toast() {
    const toast = useAppStore(state => state.toast)
    const hideToast = useAppStore(state => state.hideToast)

    const isPolicyOrWarning = toast?.type === 'warning' || toast?.type === 'policy';
    const isError = toast?.type === 'error';
    const isSuccess = toast?.type === 'success';
    const hasAction = Boolean(toast?.action);
    const isLongMessage = String(toast?.message || '').length > 56;
    const isCompactPill = !hasAction && !isLongMessage;

    const badgeText = isError
        ? 'ALERT'
        : toast?.type === 'policy'
        ? 'POLICY'
        : isPolicyOrWarning
        ? 'WARN'
        : isSuccess
        ? 'DONE'
        : 'INFO';

    const toneAccent = isError
        ? 'border-rose-500/45 bg-rose-500/12 text-rose-300'
        : isPolicyOrWarning
        ? 'border-amber-400/45 bg-amber-400/12 text-amber-300'
        : isSuccess
        ? 'border-[#00FF87]/45 bg-[#00FF87]/12 text-[#00FF87]'
        : 'border-[#D5FF40]/45 bg-[#D5FF40]/12 text-[#D5FF40]';

    const borderStyle = isError
        ? 'rgba(244, 63, 94, 0.48)'
        : isPolicyOrWarning
        ? 'rgba(251, 191, 36, 0.5)'
        : isSuccess
        ? 'rgba(0, 255, 135, 0.45)'
        : 'rgba(213, 255, 64, 0.45)';

    const content = (
        <div className="fixed top-[calc(env(safe-area-inset-top,0px)+12px)] inset-x-0 z-[100020] flex justify-center px-3 pointer-events-none">
            <AnimatePresence>
                {toast && (
                    <motion.div
                        role={isError ? 'alert' : 'status'}
                        aria-live="polite"
                        initial={{ opacity: 0, y: -18, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -12, scale: 0.96, transition: { duration: 0.16 } }}
                        className={`pointer-events-auto relative flex w-auto max-w-[min(92vw,360px)] items-center gap-2 border bg-[#0D1018]/95 px-2.5 py-1.5 text-white shadow-[0_10px_30px_rgba(0,0,0,0.75)] backdrop-blur-xl ${
                            isCompactPill ? 'rounded-full' : 'rounded-2xl flex-wrap sm:flex-nowrap py-2 px-3'
                        }`}
                        style={{ borderColor: borderStyle }}
                    >
                        {isError && <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />}
                        {isPolicyOrWarning && <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />}
                        {isSuccess && <CheckCircle className="h-3.5 w-3.5 text-[#00FF87] shrink-0" />}
                        {!isError && !isPolicyOrWarning && !isSuccess && <Info className="h-3.5 w-3.5 text-[#D5FF40] shrink-0" />}

                        <span className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[8.5px] font-extrabold uppercase tracking-wider leading-none ${toneAccent}`}>
                            {badgeText}
                        </span>

                        <span className="min-w-0 flex-1 text-[11px] font-medium leading-snug text-white/95 line-clamp-2 break-words">
                            {toast.message}
                        </span>

                        {toast.action && (
                            <button
                                type="button"
                                onClick={() => {
                                    hideToast();
                                    try {
                                        window.dispatchEvent(new CustomEvent('zerolens_reset_cooldown'));
                                    } catch (err) {
                                        console.debug(err);
                                    }
                                    if (typeof toast.action.onClick === 'function') {
                                        toast.action.onClick();
                                    }
                                }}
                                className="shrink-0 rounded-full bg-[#D5FF40] px-2.5 py-1 text-[9.5px] font-extrabold uppercase tracking-wide text-[#0A0B0E] transition hover:bg-[#E5FF7A] active:scale-95 cursor-pointer"
                            >
                                {toast.action.label || 'Open'}
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={() => {
                                hideToast();
                                try {
                                    window.dispatchEvent(new CustomEvent('zerolens_reset_cooldown'));
                                } catch (err) {
                                    console.debug(err);
                                }
                            }}
                            aria-label="Dismiss notification"
                            className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-white active:scale-95 cursor-pointer"
                        >
                            <X className="h-3 w-3" />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );

    if (typeof document !== 'undefined' && document.body) {
        return createPortal(content, document.body);
    }
    return content;
}
