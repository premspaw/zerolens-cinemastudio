import React from 'react';
import { Sliders, Film, Wand2, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { UGCContext } from './context/UGCContext';
import { useUGCStudio } from './hooks/useUGCStudio';
import LeftSidebar from './components/LeftSidebar';
import Header from './components/Header';
import GalleryGrid from './components/GalleryGrid';
import { Timeline } from './components/Timeline';
import HomeTourTab from './components/HomeTourTab';
import InpaintEditor from './components/InpaintEditor';
import FocusModal from './components/modals/FocusModal';
import GalleryExpandModal from './components/modals/GalleryExpandModal';
import LiveGuideModal from './components/modals/LiveGuideModal';
import MontageImgLightbox from './components/modals/MontageImgLightbox';
import SceneTemplatesAside from './components/SceneTemplatesAside';
import Toast from './components/Toast';
import { UGCChatDock } from './components/UGCChatDock';

export default function UGC() {
  const contextValue = useUGCStudio();

  const {
    isMobile,
    mobileTab,
    setMobileTab,
    gallery,
    activeTab,
    inpaintImg,
    setInpaintImg,
    currentUserId,
    setGeneratedImg,
    addToGallery,
    showToast,
    timeline,
    isTimelineOpen,
    setIsTimelineOpen,
    isGeneratingImage,
    isGeneratingVideo,
    isGeneratingMontageImg,
    thIsGeneratingImg,
  } = contextValue as any;

  const isAnyGenerating = Boolean(
    isGeneratingImage || isGeneratingVideo || isGeneratingMontageImg || thIsGeneratingImg
  );

  const hideMobileTabs = activeTab === 'home-tour' || activeTab === 'edit';

  return (
    <UGCContext.Provider value={contextValue as any}>
      <div className="h-full flex flex-col bg-neutral-950 text-white selection:bg-[#c8f135] selection:text-black relative">
        {/* Toast Notifications */}
        <Toast />

        {/* Montage Image Lightbox */}
        <MontageImgLightbox />

        {/* Scene Templates Aside */}
        <SceneTemplatesAside />

        {/* Mobile Header (Always visible above mode views so mode tabs are never hidden) */}
        {isMobile && <Header />}

        {/* MOBILE VIEW TAB SWITCHER */}
        {isMobile && !hideMobileTabs && (
          <div className="flex md:hidden items-center justify-between px-3 py-2 bg-neutral-950/95 backdrop-blur-md border-b border-white/[0.07] shrink-0 z-30">
            <div className="flex items-center gap-1 bg-neutral-900/95 p-1 rounded-2xl border border-white/[0.08] w-full">
              <button
                type="button"
                onClick={() => setMobileTab('controls')}
                className={cn(
                  "flex-1 min-h-9 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer touch-manipulation active:scale-[0.98]",
                  mobileTab === 'controls'
                    ? "bg-[#c8f135] text-neutral-950 shadow-sm font-bold"
                    : "text-neutral-400 hover:text-white"
                )}
              >
                <Sliders className="size-3.5" />
                <span>Create</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('gallery')}
                className={cn(
                  "flex-1 min-h-9 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer touch-manipulation active:scale-[0.98] relative",
                  mobileTab === 'gallery'
                    ? "bg-[#c8f135] text-neutral-950 shadow-sm font-bold"
                    : "text-neutral-400 hover:text-white"
                )}
              >
                <Film className="size-3.5" />
                <span>Gallery</span>
                {isAnyGenerating && (
                  <span className="size-2 rounded-full bg-emerald-400 animate-ping" />
                )}
                {gallery?.length > 0 && (
                  <span className={cn(
                    "text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full leading-none",
                    mobileTab === 'gallery' ? "bg-neutral-950/15 text-neutral-950 font-bold" : "bg-white/10 text-neutral-300"
                  )}>
                    {gallery.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Main DirectorStudio Layout */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left Sidebar */}
          <div className={cn(
            "h-full shrink-0",
            isMobile
              ? (!hideMobileTabs && mobileTab === 'controls' ? "flex flex-1 w-full min-h-0" : "hidden")
              : "flex"
          )}>
            <LeftSidebar />
          </div>

          {/* Center Column — Gallery / Editor */}
          <div className={cn(
            "min-w-0 flex flex-col h-full overflow-hidden relative",
            isMobile
              ? (hideMobileTabs || mobileTab === 'gallery' ? "flex flex-1 w-full min-h-0" : "hidden")
              : "flex-1"
          )}>
            {!isMobile && <Header />}

            {activeTab === 'edit' ? (
              <div className="flex-1 min-h-0 p-3 sm:p-4 bg-neutral-950 flex flex-col">
                {inpaintImg ? (
                  <InpaintEditor
                    imageUrl={inpaintImg}
                    userId={currentUserId}
                    isEmbedded={true}
                    onClose={() => setInpaintImg(null)}
                    onDone={(url) => {
                      setGeneratedImg(url);
                      addToGallery({ id: Date.now().toString(), type: 'image', url });
                      setInpaintImg(null);
                    }}
                  />
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center gap-4 bg-neutral-900/60 border border-white/[0.07] rounded-2xl p-6 text-center select-none min-h-[280px]">
                    <div className="size-14 rounded-2xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-[#c8f135]">
                      <Wand2 className="size-6" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-semibold tracking-tight text-white">Frame Editor</h3>
                      <p className="text-xs text-neutral-400 max-w-sm mx-auto leading-relaxed">
                        Paint over any generated image or uploaded frame to modify a specific region.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
                      <label className="px-4 py-2 rounded-xl bg-white hover:bg-neutral-200 text-neutral-950 text-xs font-semibold cursor-pointer transition-colors">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setInpaintImg(URL.createObjectURL(file));
                            }
                          }}
                          className="hidden"
                        />
                        Upload Image
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const firstImg = gallery?.find((item: any) => item.type === 'image');
                          if (firstImg) {
                            setInpaintImg(firstImg.url);
                          } else {
                            showToast?.("No images in gallery to edit. Generate one or upload a file.", "info");
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white border border-white/[0.08] text-xs font-medium transition-colors cursor-pointer"
                      >
                        Use Gallery Image
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : activeTab === 'home-tour' ? (
              <HomeTourTab />
            ) : (
              <GalleryGrid />
            )}

            {/* Timeline Editor Panel */}
            {activeTab === 'edit' && timeline?.length > 0 && (
              <div className="shrink-0 border-t border-white/[0.07] bg-neutral-950">
                <button
                  type="button"
                  onClick={() => setIsTimelineOpen(!isTimelineOpen)}
                  className="w-full flex items-center gap-2 px-4 py-2 border-b border-white/[0.06] hover:bg-white/[0.03] transition-colors text-left focus:outline-none cursor-pointer"
                >
                  <div className="size-1.5 rounded-full bg-[#c8f135]" />
                  <span className="text-[11px] font-semibold text-neutral-300">Timeline Editor</span>
                  <span className="text-[10px] font-mono tabular-nums text-neutral-500">({timeline.length} {timeline.length === 1 ? 'clip' : 'clips'})</span>
                  <div className="ml-auto flex items-center gap-1.5">
                    <span className="text-[10px] font-medium text-neutral-400">
                      {isTimelineOpen ? 'Hide' : 'Show'}
                    </span>
                    <ChevronDown
                      className={`size-3.5 text-neutral-400 transition-transform duration-200 ${isTimelineOpen ? '' : '-rotate-180'}`}
                    />
                  </div>
                </button>
                {isTimelineOpen && (
                  <div className="px-3 py-2 max-h-[220px] overflow-y-auto custom-scrollbar">
                    <Timeline />
                  </div>
                )}
              </div>
            )}

            {/* Floating Chatbox Overlay (Desktop only; mobile renders inline inside LeftSidebar) */}
            {!isMobile && <UGCChatDock />}
          </div>
        </div>

        {/* Overlays & Modals */}
        <FocusModal />
        <GalleryExpandModal />
        <LiveGuideModal />

        {inpaintImg && (
          <InpaintEditor
            imageUrl={inpaintImg}
            userId={currentUserId}
            onClose={() => setInpaintImg(null)}
            onDone={(url) => {
              setGeneratedImg(url);
              addToGallery({ id: Date.now().toString(), type: 'image', url });
              setInpaintImg(null);
            }}
          />
        )}
      </div>
    </UGCContext.Provider>
  );
}
