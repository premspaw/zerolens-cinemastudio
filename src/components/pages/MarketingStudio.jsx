import React from 'react';
import { Layers, Wand2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useMarketingStudio } from '../marketing/hooks/useMarketingStudio';
import { MarketingGeneratorSidebar } from '../marketing/components/MarketingGeneratorSidebar';
import { MarketingVaultGallery } from '../marketing/components/MarketingVaultGallery';
import { MarketingTemplatesDrawer } from '../marketing/components/MarketingTemplatesDrawer';
import { MarketingModals } from '../marketing/components/MarketingModals';

export default function MarketingStudio({ initialWorkspace = 'marketing' }) {
  const studio = useMarketingStudio({ initialWorkspace });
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
    setShowTemplatePanel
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

      <div className="h-full flex flex-col bg-[#0a0a0a] text-white overflow-hidden relative">
        {/* Mobile 3-Section Segmented View Switcher */}
        <div className="md:hidden flex items-center bg-black/95 border-b border-white/10 px-2 py-1.5 shrink-0 z-30">
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl w-full border border-white/10">
            {/* 1. Marketing (First) */}
            <button
              onClick={() => { setShowGeneratorPanel(true); setShowTemplatePanel(false); }}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                showGeneratorPanel && !showTemplatePanel ? "bg-[#c8f135] text-black shadow-lg" : "text-white/60 hover:text-white"
              )}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Studio</span>
            </button>

            {/* 2. Gallery (Middle) */}
            <button
              onClick={() => { setShowGeneratorPanel(false); setShowTemplatePanel(false); }}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                !showGeneratorPanel && !showTemplatePanel ? "bg-[#c8f135] text-black shadow-lg" : "text-white/60 hover:text-white"
              )}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Vault</span>
            </button>

            {/* 3. Templates (Last) */}
            <button
              onClick={() => { setShowGeneratorPanel(false); setShowTemplatePanel(true); }}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                showTemplatePanel ? "bg-[#c8f135] text-black shadow-lg" : "text-white/60 hover:text-white"
              )}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Templates</span>
            </button>
          </div>
        </div>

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
