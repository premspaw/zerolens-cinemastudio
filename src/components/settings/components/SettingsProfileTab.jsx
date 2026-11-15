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
    <div className="p-4 sm:p-6 rounded-2xl bg-[#11131A] border border-white/10 space-y-4 sm:space-y-5 font-['Poppins',sans-serif]">
      <div>
        <h3 className="text-sm sm:text-base font-bold text-white">Account Profile</h3>
        <p className="text-xs text-zinc-400 mt-0.5">Manage your display name and creator identity.</p>
      </div>

      <form onSubmit={handleUpdateProfile} className="space-y-4 max-w-xl">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-zinc-300">
            Full Display Name
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Enter your name"
            className="w-full bg-[#0B0D13] border border-white/10 focus:border-[#D5FF40] rounded-xl p-3 text-xs text-white outline-none transition-colors font-medium"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-zinc-300 flex items-center justify-between">
            <span>Registered Email Address</span>
            <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
              <Check className="size-3" /> Verified
            </span>
          </label>
          <input
            type="email"
            value={displayEmail}
            disabled
            className="w-full bg-[#090A0F] border border-white/[0.07] rounded-xl p-3 text-xs text-zinc-400 cursor-not-allowed"
          />
        </div>

        {message.text && (
          <div className={cn(
            "p-3 rounded-xl text-xs font-medium border",
            message.type === 'success' ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-red-500/10 border-red-500/30 text-red-300"
          )}>
            {message.text}
          </div>
        )}

        <div className="pt-1">
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
            <span>Save Profile Changes</span>
          </button>
        </div>
      </form>
    </div>
  );
}

