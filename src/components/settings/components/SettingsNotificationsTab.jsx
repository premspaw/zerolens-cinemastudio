import React from 'react';
import { Bell } from 'lucide-react';

export default function SettingsNotificationsTab({
  securityAlerts,
  setSecurityAlerts,
  marketingEmails,
  setMarketingEmails,
  handleUpdateProfile
}) {
  return (
    <div className="p-4 sm:p-6 rounded-2xl bg-[#11131A] border border-white/10 space-y-4 sm:space-y-5 font-['Poppins',sans-serif]">
      <div>
        <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
          <Bell className="size-4 text-[#D5FF40]" />
          <span>Notifications &amp; Alerts</span>
        </h3>
        <p className="text-xs text-zinc-400 mt-0.5">Control how ZeroLens notifies you of generation updates and security events.</p>
      </div>

      <div className="space-y-3 max-w-xl">
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0D13] border border-white/[0.08] gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-white block">Security &amp; Authentication Alerts</span>
            <p className="text-[11px] text-zinc-400">Instant notification when a new device signs in.</p>
          </div>
          <input
            type="checkbox"
            checked={securityAlerts}
            onChange={(e) => setSecurityAlerts(e.target.checked)}
            className="size-4 accent-[#D5FF40] cursor-pointer shrink-0"
          />
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0D13] border border-white/[0.08] gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-white block">Low Shorts Balance Warning</span>
            <p className="text-[11px] text-zinc-400">Alerts you when your balance drops below 20⚡.</p>
          </div>
          <input
            type="checkbox"
            checked={true}
            disabled
            className="size-4 accent-[#D5FF40] opacity-60 shrink-0"
          />
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0D13] border border-white/[0.08] gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-white block">Product Updates &amp; Model Releases</span>
            <p className="text-[11px] text-zinc-400">Be first to test new Omni &amp; Veo checkpoints.</p>
          </div>
          <input
            type="checkbox"
            checked={marketingEmails}
            onChange={(e) => setMarketingEmails(e.target.checked)}
            className="size-4 accent-[#D5FF40] cursor-pointer shrink-0"
          />
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={handleUpdateProfile}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-bold text-xs transition-colors cursor-pointer"
          >
            Save Notification Settings
          </button>
        </div>
      </div>
    </div>
  );
}

