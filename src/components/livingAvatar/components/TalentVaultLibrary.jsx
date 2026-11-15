import React from 'react';
import { UsersThree, SpinnerGap, Trash, CheckCircle } from '@phosphor-icons/react';
import { resolveUrl } from '../../../config/apiConfig';

export function TalentVaultLibrary({
  vaultCharacters,
  loadingVault,
  activeCharacter,
  handleSelectCharacter,
  handleDeleteCharacter,
}) {
  return (
    <section className="border border-[#242836] bg-[#12141C]/90 backdrop-blur-xl p-4 sm:p-6 rounded-3xl flex flex-col gap-4 shadow-xl flex-1 lg:max-h-[460px]">
      <div className="flex items-center justify-between border-b border-[#242836] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-xl bg-[#181C26] border border-[#242836] flex items-center justify-center">
            <UsersThree weight="duotone" className="size-4 text-[#D5FF40]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Saved Personas</h3>
            <p className="text-xs text-[#9CA3AF]">Select a character to activate</p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#181C26] border border-[#242836] text-xs font-medium text-[#C0C2B8] tabular-nums">
          {vaultCharacters.length}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2.5 custom-scrollbar pr-0.5">
        {loadingVault ? (
          <div className="flex flex-col items-center justify-center py-10 gap-2.5 text-[#9CA3AF]">
            <SpinnerGap weight="bold" className="size-6 animate-spin text-[#D5FF40]" />
            <span className="text-xs font-medium">Loading saved personas</span>
          </div>
        ) : vaultCharacters.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center text-center gap-2.5 text-[#9CA3AF]">
            <div className="size-12 rounded-2xl bg-[#181C26] border border-[#242836] flex items-center justify-center">
              <UsersThree weight="duotone" className="size-6 text-[#6B7280]" />
            </div>
            <p className="text-xs font-medium text-[#9CA3AF]">No saved personas yet</p>
          </div>
        ) : (
          vaultCharacters.map((char) => {
            const isActive = activeCharacter?.id === char.id;
            return (
              <div
                key={char.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectCharacter(char)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectCharacter(char);
                  }
                }}
                className={`w-full p-3 rounded-2xl border text-left transition-all flex items-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40] ${
                  isActive
                    ? 'bg-[#D5FF40]/10 border-[#D5FF40]/50 shadow-sm'
                    : 'bg-[#181C26]/70 border-[#242836] hover:border-[#3A4056]'
                }`}
              >
                <div className="size-12 rounded-xl overflow-hidden border border-white/10 shrink-0 bg-[#0A0B0E]">
                  <img
                    src={resolveUrl(char.image)}
                    alt={char.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-semibold text-sm truncate ${
                        isActive ? 'text-[#D5FF40]' : 'text-white'
                      }`}
                    >
                      {char.name}
                    </span>
                    {isActive && (
                      <CheckCircle weight="fill" className="size-4 text-[#D5FF40] shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-[#9CA3AF] truncate mt-0.5">
                    {char.visualStyle}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleDeleteCharacter(char, e)}
                  aria-label={`Delete ${char.name}`}
                  title="Delete Persona"
                  className="size-9 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                >
                  <Trash weight="bold" className="size-4" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
