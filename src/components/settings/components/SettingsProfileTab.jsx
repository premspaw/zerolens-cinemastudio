import React from 'react';
import { Check, Loader2, Save } from 'lucide-react';
import { cn } from '../../../lib/utils';

export default function SettingsProfileTab({
  fullName,
  setFullName,
  displayEmail,
  message,
  saving,
  handleUpdateProfile
}) {
  return (
    <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-black/40 border border-white/[0.08] backdrop-blur-xl space-y-4 sm:space-y-6 font-['Poppins',sans-serif]">
      <div>
        <h3 className="text-sm font-black uppercase tracking-wider text-white">Account Profile</h3>
        <p className="text-xs text-[#C0C2B8] font-mono mt-0.5">Manage your display name and public creator identity.</p>
      </div>

      <form onSubmit={handleUpdateProfile} className="space-y-4 max-w-xl">
        <div className="space-y-1.5">
          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">
            Full Display Name
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Enter your name"
            className="w-full bg-[#0a0a10] border border-white/15 focus:border-[#D5FF40] rounded-xl p-3 text-xs text-white outline-none transition-all shadow-inner font-medium"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300 flex items-center justify-between">
            <span>Registered Email Address</span>
            <span className="text-[9px] font-mono text-emerald-400 font-bold flex items-center gap-1">
              <Check size={10} /> Verified
            </span>
          </label>
          <input
            type="email"
            value={displayEmail}
            disabled
            className="w-full bg-black/60 border border-white/10 rounded-xl p-3 text-xs text-zinc-400 cursor-not-allowed font-mono"
          />
        </div>

        {message.text && (
          <div className={cn(
            "p-3 rounded-xl text-xs font-mono font-medium border",
            message.type === 'success' ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-red-500/10 border-red-500/30 text-red-300"
          )}>
            {message.text}
          </div>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 sm:px-6 py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(213,255,64,0.3)] transition-all cursor-pointer flex items-center gap-2 active:scale-95 disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>Save Profile Changes</span>
          </button>
        </div>
      </form>
    </div>
  );
}

