import React from 'react';
import { Check, Loader2, Save } from 'lucide-react';
import { cn } from '../../../lib/utils';

export default function SettingsProfileTab({
  fullName,
  setFullName,
  displayEmail,
  message,
  saving,
  handleUpdateProfile,
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#11131A] p-4 sm:p-6 space-y-5">
      <h2 className="text-base font-bold text-white">Profile</h2>

      <form onSubmit={handleUpdateProfile} className="max-w-lg space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#C0C5D3]">
            Display Name
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your name"
            className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 text-sm text-white outline-none transition-colors focus:border-[#D5FF40]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="flex items-center justify-between text-xs font-medium text-[#C0C5D3]">
            <span>Email</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00FF87]">
              <Check className="size-3" /> Verified
            </span>
          </label>
          <input
            type="email"
            value={displayEmail}
            disabled
            className="w-full cursor-not-allowed rounded-xl border border-white/[0.07] bg-[#090A0F] px-3.5 py-2.5 text-sm text-[#8E94A6]"
          />
        </div>

        {message.text && (
          <div
            className={cn(
              'rounded-xl border px-3.5 py-2.5 text-xs font-medium',
              message.type === 'success'
                ? 'border-[#00FF87]/30 bg-[#00FF87]/10 text-[#00FF87]'
                : 'border-red-500/30 bg-red-500/10 text-red-300'
            )}
          >
            {message.text}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#D5FF40] px-5 py-2.5 text-xs font-bold text-[#08090C] transition-colors hover:bg-[#C4F02E] disabled:opacity-50 sm:w-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
        >
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          <span>Save Changes</span>
        </button>
      </form>
    </div>
  );
}
