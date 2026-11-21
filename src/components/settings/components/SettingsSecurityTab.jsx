import React from 'react';
import { LogOut, EyeOff, Eye } from 'lucide-react';

export default function SettingsSecurityTab({
  displayEmail,
  handleSendResetEmail,
  sendingReset,
  resetEmailSent,
  handleSignOut,
  isAdmin,
  useAdminTrialKey,
  setUseAdminTrialKey,
  showApiKey,
  setShowApiKey,
  adminTrialKey,
  setAdminTrialKey,
  handleSaveAdminKeys,
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/[0.08] bg-[#11131A] p-4 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-white">Security</h2>

        <div className="flex flex-col gap-3 rounded-xl border border-white/[0.07] bg-[#0B0D12] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Password</p>
            <p className="mt-0.5 truncate text-xs text-[#8E94A6]">
              Send reset link to {displayEmail || 'your email'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSendResetEmail}
            disabled={sendingReset || resetEmailSent}
            className="inline-flex min-h-[38px] w-full shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#181C26] px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-[#D5FF40]/45 disabled:opacity-50 sm:w-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
          >
            {sendingReset ? 'Sending' : resetEmailSent ? 'Link Sent' : 'Reset Password'}
          </button>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-white/[0.07] bg-[#0B0D12] p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-white">Session</p>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex min-h-[38px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/20 sm:w-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
          >
            <LogOut className="size-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {isAdmin && (
        <div className="hidden rounded-2xl border border-white/[0.08] bg-[#11131A] p-6 space-y-4 md:block">
          <h3 className="text-sm font-bold text-white">Admin API Override</h3>

          <div className="max-w-lg space-y-3">
            <label className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#0B0D12] p-3.5 cursor-pointer">
              <span className="text-xs font-semibold text-white">Use Custom Admin Trial Key</span>
              <input
                type="checkbox"
                checked={useAdminTrialKey}
                onChange={(e) => setUseAdminTrialKey(e.target.checked)}
                className="size-4 accent-[#D5FF40] cursor-pointer shrink-0"
              />
            </label>

            {useAdminTrialKey && (
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={adminTrialKey}
                  onChange={(e) => setAdminTrialKey(e.target.value)}
                  placeholder="Bearer token or API key"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 pr-10 font-mono text-xs text-white outline-none focus:border-[#D5FF40]"
                />
                <button
                  type="button"
                  aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[#8E94A6] hover:text-white cursor-pointer"
                >
                  {showApiKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveAdminKeys}
              className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[#D5FF40] px-4 py-2 text-xs font-bold text-[#08090C] transition-colors hover:bg-[#C4F02E] cursor-pointer"
            >
              Save Key
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
