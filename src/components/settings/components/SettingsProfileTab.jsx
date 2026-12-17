import React, { useState } from 'react';
import { Check, Loader2, Save, Shuffle, Sparkles } from 'lucide-react';
import { cn } from '../../../lib/utils';
import ProfileAvatar from '../../common/ProfileAvatar';
import {
  BOY_CHARACTERS,
  GIRL_CHARACTERS,
  PROFILE_CHARACTERS,
  getSavedProfileCharacterId,
  resolveProfileCharacter,
  setSavedProfileCharacterId,
} from '../../../utils/profileCharacters';

export default function SettingsProfileTab({
  fullName,
  setFullName,
  displayEmail,
  userKey,
  message,
  saving,
  handleUpdateProfile,
}) {
  const resolvedKey = userKey || displayEmail || 'default';
  const [selectedId, setSelectedId] = useState(() => getSavedProfileCharacterId(resolvedKey));
  const [activeGroup, setActiveGroup] = useState('all');

  const activeCharacter = resolveProfileCharacter(
    fullName || displayEmail || 'ZeroLens Creator',
    selectedId
  );

  const handleSelectCharacter = (id) => {
    setSelectedId(id);
    setSavedProfileCharacterId(id, resolvedKey);
  };

  const handleRandomCharacter = () => {
    const pool =
      activeGroup === 'girl'
        ? GIRL_CHARACTERS
        : activeGroup === 'boy'
          ? BOY_CHARACTERS
          : PROFILE_CHARACTERS;
    const candidates = pool.filter((c) => c.id !== activeCharacter.id);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    handleSelectCharacter(pick.id);
  };

  const visibleCharacters =
    activeGroup === 'girl'
      ? GIRL_CHARACTERS
      : activeGroup === 'boy'
        ? BOY_CHARACTERS
        : PROFILE_CHARACTERS;

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#11131A] p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-white">Profile</h2>
        <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-1.5">
          <div className="size-8 overflow-hidden rounded-lg border border-[#D5FF40]/40 shrink-0">
            <ProfileAvatar
              name={fullName}
              email={displayEmail}
              userKey={resolvedKey}
              characterId={selectedId}
              className="size-full"
            />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{activeCharacter.name}</div>
            <div className="text-[10px] text-[#8E94A6] truncate">
              {activeCharacter.title} · {selectedId ? 'Custom' : 'Auto by name'}
            </div>
          </div>
        </div>
      </div>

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

      {/* Profile Character Library (10 Girls + 10 Boys) */}
      <div className="border-t border-white/[0.08] pt-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">Profile Character</h3>
            <p className="text-xs text-[#8E94A6]">
              Matched automatically to your name, or pick any character below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectCharacter(null)}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer',
                !selectedId
                  ? 'border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#D5FF40]'
                  : 'border-white/10 bg-white/[0.03] text-[#C0C5D3] hover:bg-white/[0.07]'
              )}
            >
              <Sparkles className="size-3" />
              <span>Auto by Name</span>
            </button>
            <button
              type="button"
              onClick={handleRandomCharacter}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-[#C0C5D3] transition-colors hover:border-[#D5FF40]/40 hover:text-white cursor-pointer"
            >
              <Shuffle className="size-3" />
              <span>Random</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {[
            { id: 'all', label: `All (${PROFILE_CHARACTERS.length})` },
            { id: 'girl', label: `Girls (${GIRL_CHARACTERS.length})` },
            { id: 'boy', label: `Boys (${BOY_CHARACTERS.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveGroup(tab.id)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                activeGroup === tab.id
                  ? 'bg-white/15 text-white'
                  : 'bg-white/[0.04] text-[#8E94A6] hover:text-white'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
          {visibleCharacters.map((char) => {
            const isActive = activeCharacter.id === char.id;
            return (
              <button
                key={char.id}
                type="button"
                onClick={() => handleSelectCharacter(char.id)}
                className={cn(
                  'group flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-all cursor-pointer',
                  isActive
                    ? 'border-[#D5FF40] bg-[#D5FF40]/10 shadow-[0_0_16px_rgba(213,255,64,0.14)]'
                    : 'border-white/[0.07] bg-[#0B0D12] hover:border-white/25 hover:bg-white/[0.04]'
                )}
              >
                <div className="size-12 overflow-hidden rounded-xl border border-white/10 transition-transform group-hover:scale-105">
                  <ProfileAvatar characterId={char.id} className="size-full" />
                </div>
                <div className="min-w-0 w-full">
                  <div className="truncate text-[11px] font-bold text-white">{char.name}</div>
                  <div className="truncate text-[10px] text-[#8E94A6]">{char.title}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
