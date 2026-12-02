import React from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { useAppStore } from '../../../../store';

export const AssetManagerHeader = ({
  activeTab,
  setActiveTab,
  saveChanges,
  isSaving,
  status,
}) => {
  const setGlobalTab = useAppStore((state) => state.setActiveTab);

  const tabs = [
    { id: 'lens', label: 'Lens Showcase', accent: 'border-[#D5FF40] text-[#D5FF40]' },
    { id: 'config', label: 'Page Sections', accent: 'border-[#D5FF40] text-[#D5FF40]' },
    { id: 'library', label: 'CDN Library', accent: 'border-purple-500 text-purple-400' },
    { id: 'templates', label: 'Templates', accent: 'border-emerald-500 text-emerald-400' },
    { id: 'hooks', label: 'Hooks (UGC)', accent: 'border-orange-500 text-orange-400' },
    { id: 'hermes', label: 'Skills', accent: 'border-blue-500 text-blue-400' },
    { id: 'sync', label: 'Sync KIE', accent: 'border-[#D5FF40] text-[#D5FF40]' },
  ];

  return (
    <>
      <div className="mb-4 border-b border-white/10 pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setGlobalTab?.('home')}
              aria-label="Back to Dashboard"
              className="inline-flex size-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] text-white/85 transition hover:border-[#D5FF40]/45 hover:text-[#D5FF40] cursor-pointer"
            >
              <ArrowLeft className="size-4" />
            </button>
            <div>
              <h2
                className="text-lg font-extrabold tracking-tight text-white sm:text-2xl"
                style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
              >
                Dashboard &amp; Lens Admin
              </h2>
              <p className="text-[11px] text-[#9EA5B7]">
                Mobile-ready creative uploader · Live CDN &amp; Google Video SEO
              </p>
            </div>
          </div>

          {(activeTab === 'lens' || activeTab === 'config') && (
            <button
              type="button"
              onClick={saveChanges}
              disabled={isSaving}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                isSaving
                  ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  : 'bg-[#D5FF40] text-[#08090C] hover:bg-[#c8f135] shadow-[0_0_20px_rgba(213,255,64,0.22)]'
              }`}
            >
              <Check className="size-3.5" />
              <span>{isSaving ? 'Publishing...' : 'Publish All'}</span>
            </button>
          )}
        </div>

        <div className="mt-3 flex gap-3 overflow-x-auto pb-1 no-scrollbar">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`shrink-0 border-b-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${
                activeTab === t.id
                  ? t.accent
                  : 'border-transparent text-[#9EA5B7] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {status.message && (
        <div
          className={`mb-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            status.type === 'success'
              ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-300'
              : status.type === 'error'
                ? 'border-red-500/45 bg-red-500/10 text-red-300'
                : 'border-[#D5FF40]/45 bg-[#D5FF40]/10 text-[#D5FF40]'
          }`}
        >
          {status.message}
        </div>
      )}
    </>
  );
};
