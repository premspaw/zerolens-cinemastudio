import React from 'react';
import { KeyRound, LogOut, Cpu, EyeOff, Eye } from 'lucide-react';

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
  handleSaveAdminKeys
}) {
  return (
    <div className="space-y-4 sm:space-y-5 font-['Poppins',sans-serif]">
      {/* Password & Authentication */}
      <div className="p-4 sm:p-6 rounded-2xl bg-[#11131A] border border-white/10 space-y-4">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <KeyRound className="size-4 text-[#D5FF40]" />
            <span>Password &amp; Session Security</span>
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Manage your login credentials or sign out of active sessions.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-[#0B0D13] border border-white/[0.08]">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-white block">Reset Account Password</span>
            <p className="text-[11px] text-zinc-400 truncate">
              Send a reset link to <span className="text-zinc-200">{displayEmail || 'your email'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleSendResetEmail}
            disabled={sendingReset || resetEmailSent}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs border border-white/10 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            {sendingReset ? 'Sending' : resetEmailSent ? 'Link Sent' : 'Send Reset Link'}
          </button>
        </div>

        <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/[0.07]">
          <span className="text-xs text-zinc-400">Sign out of all devices and active sessions</span>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 font-semibold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            <LogOut className="size-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Developer & Admin API Configuration (Admin & Desktop only) */}
      {isAdmin && (
      <div className="hidden md:block p-6 rounded-2xl bg-[#11131A] border border-white/10 space-y-4">
        <div>
          <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <span>Vertex AI MCP &amp; Developer API Overrides</span>
          </h3>
          <p className="text-xs text-[#C0C2B8] font-mono mt-0.5">
            Optionally override with custom Google Cloud Vertex AI Service Account keys.
          </p>
        </div>

        <div className="space-y-3 max-w-xl">
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.02] border border-white/[0.08]">
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-white block">Use Custom Admin API Trial Key</span>
              <p className="text-[11px] text-[#C0C2B8]">Routes calls through your custom API quota.</p>
            </div>
            <input
              type="checkbox"
              checked={useAdminTrialKey}
              onChange={(e) => setUseAdminTrialKey(e.target.checked)}
              className="w-4 h-4 accent-[#D5FF40] cursor-pointer shrink-0"
            />
          </div>

          {useAdminTrialKey && (
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">
                Admin Trial Key / Bearer Token
              </label>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={adminTrialKey}
                  onChange={(e) => setAdminTrialKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full bg-[#0a0a10] border border-white/15 focus:border-cyan-400 rounded-xl p-3 pr-10 text-xs text-white outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute top-1/2 -translate-y-1/2 right-3 text-zinc-400 hover:text-white"
                >
                  {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
          )}

          <div>
            <button
              type="button"
              onClick={handleSaveAdminKeys}
              className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black font-black text-xs uppercase tracking-wider transition-all cursor-pointer active:scale-95"
            >
              Save API Configuration
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}

