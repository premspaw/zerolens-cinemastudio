import React from 'react';
import { X } from 'lucide-react';

export const PodcastToast = ({ toast, onClose }) => {
  if (!toast) return null;
  const cls = {
    success: 'bg-[#D5FF40]/10 border-[#D5FF40]/30 text-[#D5FF40]',
    error: 'bg-red-500/10 border-red-500/30 text-red-400',
    info: 'bg-[#C0C2B8]/10 border-[#C0C2B8]/30 text-[#C0C2B8]',
  }[toast.type] || '';

  return (
    <div
      className={`fixed top-14 right-4 z-[9999] flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-2xl animate-in slide-in-from-top-3 ${cls}`}
    >
      <span className="text-[11px] font-bold tracking-wide max-w-xs">{toast.msg}</span>
      <button onClick={onClose} aria-label="Close notification">
        <X size={13} />
      </button>
    </div>
  );
};

