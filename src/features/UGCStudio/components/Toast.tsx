import React from 'react';
import { createPortal } from 'react-dom';
import { useUGC } from '../context/UGCContext';
import { AlertCircle, CheckCircle, Sparkles, X } from 'lucide-react';

export default function Toast() {
  const { toast, setToast } = useUGC();
  if (!toast) return null;

  const isError = toast.type === 'error';
  const isSuccess = toast.type === 'success';
  const badgeText = isError ? 'ERR' : isSuccess ? 'DONE' : 'INFO';
  const toneBorder = isError
    ? 'border-rose-500/45'
    : isSuccess
    ? 'border-[#00FF87]/45'
    : 'border-[#D5FF40]/45';
  const badgeTone = isError
    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
    : isSuccess
    ? 'border-[#00FF87]/40 bg-[#00FF87]/15 text-[#00FF87]'
    : 'border-[#D5FF40]/40 bg-[#D5FF40]/15 text-[#D5FF40]';

  const node = (
    <div className="fixed top-[calc(env(safe-area-inset-top,0px)+12px)] inset-x-0 z-[100015] flex justify-center sm:justify-end px-3 sm:px-4 pointer-events-none">
      <div
        role={isError ? 'alert' : 'status'}
        aria-live="polite"
        className={`pointer-events-auto inline-flex items-center gap-2 max-w-[min(92vw,340px)] px-3 py-1.5 rounded-full border bg-[#0E1119]/95 text-white backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.72)] ${toneBorder}`}
      >
        {isError ? (
          <AlertCircle size={13} className="text-rose-400 shrink-0" />
        ) : isSuccess ? (
          <CheckCircle size={13} className="text-[#00FF87] shrink-0" />
        ) : (
          <Sparkles size={13} className="text-[#D5FF40] shrink-0" />
        )}
        <span className={`font-mono text-[8.5px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-full border shrink-0 leading-none ${badgeTone}`}>
          {badgeText}
        </span>
        <span className="text-[11px] font-medium tracking-wide text-white/95 truncate">
          {toast.message}
        </span>
        <button
          type="button"
          onClick={() => setToast(null)}
          aria-label="Dismiss notification"
          className="w-4 h-4 rounded-full hover:bg-white/10 grid place-items-center text-white/50 hover:text-white shrink-0 cursor-pointer"
        >
          <X size={10} />
        </button>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(node, document.body);
  }
  return node;
}
