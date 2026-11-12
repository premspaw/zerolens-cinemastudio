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
    <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-black/40 border border-white/[0.08] backdrop-blur-xl space-y-4 sm:space-y-6 font-['Poppins',sans-serif]">
      <div>
        <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#D5FF40]" />
          <span>Notifications &amp; Alerts</span>
        </h3>
        <p className="text-xs text-[#C0C2B8] font-mono mt-0.5">Control how ZeroLens notifies you of generation completions and security events.</p>
      </div>

      <div className="space-y-3 max-w-xl">
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.02] border border-white/[0.08] gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-white block">Security &amp; Authentication Alerts</span>
            <p className="text-[11px] text-[#C0C2B8]">Instant notification when a new device signs in.</p>
          </div>
          <input
            type="checkbox"
            checked={securityAlerts}
            onChange={(e) => setSecurityAlerts(e.target.checked)}
            className="w-4 h-4 accent-[#D5FF40] cursor-pointer shrink-0"
          />
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.02] border border-white/[0.08] gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-white block">Low Shorts Balance Warning</span>
            <p className="text-[11px] text-[#C0C2B8]">Alerts you when your balance drops below 20⚡.</p>
          </div>
          <input
            type="checkbox"
            checked={true}
            disabled
            className="w-4 h-4 accent-[#D5FF40] opacity-60 shrink-0"
          />
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.02] border border-white/[0.08] gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-white block">Product Updates &amp; Model Releases</span>
            <p className="text-[11px] text-[#C0C2B8]">Be first to test new Omni &amp; Veo checkpoints.</p>
          </div>
          <input
            type="checkbox"
            checked={marketingEmails}
            onChange={(e) => setMarketingEmails(e.target.checked)}
            className="w-4 h-4 accent-[#D5FF40] cursor-pointer shrink-0"
          />
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={handleUpdateProfile}
            className="px-5 sm:px-6 py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#e4ff70] text-black font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(213,255,64,0.3)] transition-all cursor-pointer active:scale-95"
          >
            Save Notification Settings
          </button>
        </div>
      </div>
    </div>
  );
}

