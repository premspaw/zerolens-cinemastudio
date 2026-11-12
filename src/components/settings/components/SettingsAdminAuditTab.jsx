import React from 'react';
import { Shield, ArrowUpRight } from 'lucide-react';

export default function SettingsAdminAuditTab({ setShowAuditModal }) {
  return (
    <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-black/40 border border-red-500/20 backdrop-blur-xl space-y-4 font-['Poppins',sans-serif]">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.2)]">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black uppercase text-white tracking-wider flex items-center gap-2">
              <span>Admin Customer Support &amp; Audit Console</span>
              <span className="text-[9px] bg-red-500/20 text-red-400 border border-red-500/40 px-2 py-0.5 rounded-full font-mono">Restricted</span>
            </h3>
            <p className="text-xs text-[#C0C2B8]">Search users, view their full transaction ledger, inspect generated media, and resolve credit debits.</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAuditModal(true)}
          className="px-4 py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-black text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(213,255,64,0.3)] active:scale-95 flex items-center gap-2 cursor-pointer"
        >
          <Shield size={14} />
          <span>Launch Full Audit Tool</span>
        </button>
      </div>

      <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col items-center justify-center text-center gap-3 py-10">
        <Shield className="w-12 h-12 text-[#D5FF40]/50 animate-pulse" />
        <h4 className="text-sm font-black uppercase tracking-wider text-white">Full User Ledger &amp; Credit Dispatcher Ready</h4>
        <p className="text-xs text-[#C0C2B8] max-w-md">
          Open the interactive modal to view registered accounts, search specific users by email, review their video outputs, and issue instant credit refunds.
        </p>
        <button
          type="button"
          onClick={() => setShowAuditModal(true)}
          className="mt-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer"
        >
          <span>Open User Directory &amp; Audit Tool</span>
          <ArrowUpRight size={14} className="text-[#D5FF40]" />
        </button>
      </div>
    </div>
  );
}

