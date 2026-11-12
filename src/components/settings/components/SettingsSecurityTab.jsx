import React from 'react';
import { KeyRound, LogOut, Cpu, EyeOff, Eye } from 'lucide-react';

export default function SettingsSecurityTab({
  displayEmail,
  handleSendResetEmail,
  sendingReset,
  resetEmailSent,
  handleSignOut,
  useAdminTrialKey,
  setUseAdminTrialKey,
  showApiKey,
  setShowApiKey,
  adminTrialKey,
  setAdminTrialKey,
  handleSaveAdminKeys
}) {
  return (
    <div className="space-y-4 sm:space-y-6 font-['Poppins',sans-serif]">
      {/* Password & Authentication */}
      <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-black/40 border border-white/[0.08] backdrop-blur-xl space-y-4">
        <div>
          <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#D5FF40]" />
            <span>Password &amp; Session Security</span>
          </h3>
          <p className="text-xs text-[#C0C2B8] font-mono mt-0.5">
            Secure your login credentials or request a magic password reset link.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-white/[0.02] border border-white/5">
          <div>
            <span className="text-xs font-bold text-white block">Reset Account Password</span>
            <p className="text-[11px] text-[#C0C2B8]">
              We will send a secure password reset link to <span className="text-white font-mono">{displayEmail}</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSendResetEmail}
            disabled={sendingReset || resetEmailSent}
            className="px-3.5 sm:px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider border border-white/10 transition-all cursor-pointer shrink-0 disabled:opacity-50"
          >
            {sendingReset ? 'Sending...' : resetEmailSent ? 'Link Sent ✓' : 'Send Reset Link'}
          </button>
        </div>

        <div className="pt-2 flex items-center justify-between border-t border-white/5">
          <span className="text-xs text-[#C0C2B8] font-mono">Sign out of all devices and active sessions</span>
          <button
            type="button"
            onClick={handleSignOut}
            className="px-3.5 sm:px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-black text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Developer & Admin API Configuration */}
      <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-black/40 border border-white/[0.08] backdrop-blur-xl space-y-4">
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
    </div>
  );
}

