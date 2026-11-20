import React from 'react';
import { Layers, Wand2, Zap } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { useMarketingStudio } from '../marketing/hooks/useMarketingStudio';
import { MarketingGeneratorSidebar } from '../marketing/components/MarketingGeneratorSidebar';
import { MarketingVaultGallery } from '../marketing/components/MarketingVaultGallery';
import { MarketingTemplatesDrawer } from '../marketing/components/MarketingTemplatesDrawer';
import { MarketingModals } from '../marketing/components/MarketingModals';

export default function MarketingStudio({ initialWorkspace = 'marketing' }) {
  const studio = useMarketingStudio({ initialWorkspace });
  const isMobileKeyboardOpen = useAppStore(state => state.isMobileKeyboardOpen);
  const {
    fileInputRef,
    adsFileInputRef,
    logoInputRef,
    firstFrameRef,
    lastFrameRef,
    handleFileUpload,
    handleAdsFileUpload,
    normalizeImageForOpenAI,
    setLogoImage,
    setFirstFrame,
    setLastFrame,
    showGeneratorPanel,
    setShowGeneratorPanel,
    showTemplatePanel,
    setShowTemplatePanel,
    userCredits,
    generationHistory,
  } = studio;

  return (
    <>
      {/* Hidden file inputs — at root so pointer-events/stacking context never blocks them */}
      <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*" multiple />
      <input type="file" ref={adsFileInputRef} onChange={handleAdsFileUpload} className="hidden" accept="image/*" multiple />
      <input
        type="file"
        ref={logoInputRef}
        className="hidden"
        accept="image/*"
        onChange={e => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = async ev => {
            const norm = await normalizeImageForOpenAI(ev.target.result);
            setLogoImage(norm);
          };
          r.readAsDataURL(f);
        }}
      />
      <input
        type="file"
        ref={firstFrameRef}
        className="hidden"
        accept="image/*"
        onChange={e => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = async ev => {
            const norm = await normalizeImageForOpenAI(ev.target.result);
            setFirstFrame(norm);
          };
          r.readAsDataURL(f);
        }}
      />
      <input
        type="file"
        ref={lastFrameRef}
        className="hidden"
        accept="image/*"
        onChange={e => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = async ev => {
            const norm = await normalizeImageForOpenAI(ev.target.result);
            setLastFrame(norm);
          };
          r.readAsDataURL(f);
        }}
      />

      <div className="h-full flex flex-col bg-neutral-950 text-neutral-100 overflow-hidden relative">
        {/* Mobile Top Switcher: Studio & Vault only — hidden when Templates drawer or mobile keyboard is open */}
        {!showTemplatePanel && !isMobileKeyboardOpen && (
        <div className="md:hidden flex items-center gap-2 bg-neutral-950/95 border-b border-white/[0.08] px-3 py-2 shrink-0 z-30">
          <div className="flex items-center gap-1 bg-neutral-900/90 p-1 rounded-xl flex-1 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => { setShowGeneratorPanel(true); setShowTemplatePanel(false); }}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                showGeneratorPanel && !showTemplatePanel ? "bg-[#c8f135] text-black shadow-sm" : "text-neutral-400 hover:text-neutral-100"
              )}
            >
              <Wand2 className="size-3.5" />
              <span>Studio</span>
            </button>

            <button
              type="button"
              onClick={() => { setShowGeneratorPanel(false); setShowTemplatePanel(false); }}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
                !showGeneratorPanel && !showTemplatePanel ? "bg-[#c8f135] text-black shadow-sm" : "text-neutral-400 hover:text-neutral-100"
              )}
            >
              <Layers className="size-3.5" />
              <span>Vault</span>
              {generationHistory.length > 0 && (
                <span className={cn(
                  "text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-full",
                  !showGeneratorPanel && !showTemplatePanel ? "bg-black/15 text-black" : "bg-white/[0.08] text-neutral-300"
                )}>
                  {generationHistory.length}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-neutral-900 border border-white/[0.08] text-[#c8f135] text-[11px] font-mono font-semibold tabular-nums shrink-0">
            <Zap className="size-3 fill-[#c8f135] text-[#c8f135]" />
            <span>{userCredits}</span>
          </div>
        </div>
        )}

        {/* Desktop Split & Workspaces */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Section 1: Generator Sidebar (Left) */}
          <MarketingGeneratorSidebar studio={studio} />

          {/* Section 2: Center Gallery / Assets Vault */}
          <MarketingVaultGallery studio={studio} />

          {/* Section 3: Templates Drawer (Right Side Drawer) */}
          <MarketingTemplatesDrawer studio={studio} />
        </div>
      </div>

      {/* Modals & Lightboxes */}
      <MarketingModals studio={studio} />
    </>
  );
}
