import React from 'react';
import { User, Loader2, Trash2 } from 'lucide-react';
import { resolveUrl } from '../../../config/apiConfig';

export function TalentVaultLibrary({
  vaultCharacters,
  loadingVault,
  activeCharacter,
  handleSelectCharacter,
  handleDeleteCharacter,
}) {
  return (
    <div className="border border-[#2A2E3D] bg-[#0C0C0E]/70 backdrop-blur-2xl p-6 rounded-3xl flex flex-col gap-4 shadow-2xl flex-1 max-h-[480px]">
      <h3 className="text-xs font-black uppercase tracking-[0.2em] text-[#D5FF40] flex items-center justify-between border-b border-[#2A2E3D] pb-2">
        <span>Talent Vault Library</span>
        <span className="text-[8px] font-mono text-[#C0C2B8]/50 lowercase">
          {vaultCharacters.length} constructs saved
        </span>
      </h3>

      <div className="flex-1 overflow-y-auto space-y-2.5 custom-scrollbar pr-1">
        {loadingVault ? (
          <div className="flex flex-col items-center justify-center py-10 gap-2 opacity-50">
            <Loader2 className="w-5 h-5 animate-spin text-[#D5FF40]" />
            <span className="text-[8px] font-mono uppercase text-[#C0C2B8]">
              Scanning vaults...
            </span>
          </div>
        ) : vaultCharacters.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center gap-2 opacity-25">
            <User className="w-8 h-8 text-white/50" />
            <span className="text-[8px] font-black uppercase tracking-wider text-[#C0C2B8]">
              Vaults are currently empty
            </span>
          </div>
        ) : (
          vaultCharacters.map((char) => {
            const isActive = activeCharacter?.id === char.id;
            return (
              <div
                key={char.id}
                onClick={() => handleSelectCharacter(char)}
                className={`w-full p-3 rounded-2xl border text-left transition-all flex items-center gap-3 cursor-pointer group ${
                  isActive
                    ? 'bg-[#D5FF40]/10 border-[#D5FF40]/40 shadow-lg'
                    : 'bg-white/3 border-[#2A2E3D] hover:border-[#D5FF40]/30'
                }`}
              >
                <div className="w-11 h-11 rounded-xl overflow-hidden border border-white/10 flex-shrink-0 bg-zinc-950 flex items-center justify-center">
                  <img
                    src={resolveUrl(char.image)}
                    alt={char.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div
                    className={`font-bold text-xs truncate ${
                      isActive ? 'text-[#D5FF40]' : 'text-white'
                    }`}
                  >
                    {char.name}
                  </div>
                  <div className="text-[8px] text-[#C0C2B8]/50 uppercase tracking-widest mt-0.5">
                    {char.visualStyle}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleDeleteCharacter(char, e)}
                  className="p-2 rounded-xl bg-red-950/20 hover:bg-red-950/40 border border-red-500/10 hover:border-red-500/20 text-red-400 transition-all opacity-0 group-hover:opacity-100 shrink-0 cursor-pointer"
                  title="Delete DNA"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

