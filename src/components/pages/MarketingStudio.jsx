import React from 'react';
import { Layers, Wand2, Zap } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { useMarketingStudio } from '../marketing/hooks/useMarketingStudio';
import { MarketingGeneratorSidebar } from '../marketing/components/MarketingGeneratorSidebar';
import { MarketingVaultGallery } from '../marketing/components/MarketingVaultGallery';
import { MarketingTemplatesDrawer } from '../marketing/components/MarketingTemplatesDrawer';
import { MarketingModals } from '../marketing/components/MarketingModals';
import '../marketing/components/marketingHeader.css';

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
        {/* Desktop Split & Workspaces */}
        <div className={cn(
          "flex-1 flex overflow-hidden relative",
          studio.workspaceMode === 'marketing' && showTemplatePanel && showGeneratorPanel && 'marketing-with-drawer'
        )}>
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
