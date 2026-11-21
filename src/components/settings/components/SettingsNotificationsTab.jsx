import React from 'react';

export default function SettingsNotificationsTab({
  securityAlerts,
  setSecurityAlerts,
  marketingEmails,
  setMarketingEmails,
  handleUpdateProfile,
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#11131A] p-4 sm:p-6 space-y-5">
      <h2 className="text-base font-bold text-white">Alerts</h2>

      <div className="max-w-lg space-y-2.5">
        <label className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-[#0B0D12] p-3.5 cursor-pointer">
          <div>
            <p className="text-xs font-semibold text-white">Security Alerts</p>
            <p className="mt-0.5 text-[11px] text-[#8E94A6]">New sign-in notifications</p>
          </div>
          <input
            type="checkbox"
            checked={securityAlerts}
            onChange={(e) => setSecurityAlerts(e.target.checked)}
            className="size-4 accent-[#D5FF40] cursor-pointer shrink-0"
          />
        </label>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-[#0B0D12] p-3.5">
          <div>
            <p className="text-xs font-semibold text-white">Low Shorts Warning</p>
            <p className="mt-0.5 text-[11px] text-[#8E94A6]">Alert below 20 Shorts</p>
          </div>
          <input
            type="checkbox"
            checked={true}
            disabled
            aria-label="Low Shorts Warning enabled"
            className="size-4 accent-[#D5FF40] opacity-60 shrink-0"
          />
        </div>

        <label className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-[#0B0D12] p-3.5 cursor-pointer">
          <div>
            <p className="text-xs font-semibold text-white">Product Updates</p>
            <p className="mt-0.5 text-[11px] text-[#8E94A6]">New models and studio releases</p>
          </div>
          <input
            type="checkbox"
            checked={marketingEmails}
            onChange={(e) => setMarketingEmails(e.target.checked)}
            className="size-4 accent-[#D5FF40] cursor-pointer shrink-0"
          />
        </label>

        <div className="pt-2">
          <button
            type="button"
            onClick={handleUpdateProfile}
            className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#D5FF40] px-5 py-2.5 text-xs font-bold text-[#08090C] transition-colors hover:bg-[#C4F02E] sm:w-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]"
          >
            Save Preferences
          </button>
        </div>
      </div>
    </div>
  );
}
