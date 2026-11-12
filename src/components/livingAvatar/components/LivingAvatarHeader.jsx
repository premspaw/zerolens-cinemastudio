import React from 'react';
import { Sparkles } from 'lucide-react';

export function LivingAvatarHeader({ userShorts }) {
  return (
    <header className="px-6 py-5 border-b border-[#2A2E3D] bg-[#0C0C0E]/80 backdrop-blur-md flex items-center justify-between z-20 sticky top-0">
      <div className="space-y-1">
        <h1 className="text-2xl font-black italic tracking-tighter uppercase leading-none bg-gradient-to-r from-[#D5FF40] via-teal-400 to-[#D5FF40] bg-clip-text text-transparent">
          AI CHARACTER FORGE
        </h1>
        <p className="text-[10px] text-[#C0C2B8]/70 font-bold uppercase tracking-[0.25em]">
          Multi-Face DNA Consistency • Cloudflare R2 Secure Vault
        </p>
      </div>

      {/* Credit Tracker */}
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#14161F] border border-[#2A2E3D] text-xs font-black uppercase tracking-wider">
        <Sparkles className="w-3.5 h-3.5 text-[#D5FF40]" />
        <span className="text-[#C0C2B8]">Shorts:</span>
        <span className="text-[#D5FF40]">{userShorts}</span>
      </div>
    </header>
  );
}

