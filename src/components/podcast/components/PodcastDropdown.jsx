import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export const PodcastDropdown = ({ label, value, options, onChange, icon: Icon }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      {label && (
        <p className="text-[8px] font-black uppercase tracking-[0.18em] text-[#C0C2B8] mb-1.5 pl-0.5">
          {label}
        </p>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full h-9 flex items-center justify-between bg-[#0C0C0E]/80 border border-[#2A2E3D] rounded-lg px-3 text-[9px] font-mono uppercase tracking-widest text-white hover:border-[#D5FF40]/40 transition-all"
      >
        <div className="flex items-center gap-2">
          {Icon && <Icon size={11} className="text-[#D5FF40]" />}
          <span className="truncate">{value}</span>
        </div>
        <ChevronDown
          size={11}
          className={`text-[#C0C2B8] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-full mt-1 left-0 w-full bg-[#12141A] border border-[#2A2E3D] rounded-xl shadow-2xl z-50 overflow-hidden">
            {options.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => {
                  onChange(o);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 text-[9px] font-mono uppercase tracking-widest hover:bg-[#D5FF40]/10 hover:text-[#D5FF40] transition-all ${
                  value === o ? 'text-[#D5FF40] bg-[#D5FF40]/5' : 'text-[#C0C2B8]'
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

