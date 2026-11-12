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
    setIsTimelineOpen
  } = contextValue as any;

  return (
    <UGCContext.Provider value={contextValue as any}>
      <div className="h-full flex flex-col bg-[#020202] text-white selection:bg-[#c8f135] selection:text-black relative">
        {/* Toast Notifications */}
        <Toast />

        {/* Montage Image Lightbox */}
        <MontageImgLightbox />

        {/* Scene Templates Aside */}
        <SceneTemplatesAside />

        {/* MOBILE VIEW TAB SWITCHER */}
        {isMobile && (
          <div className="flex md:hidden items-center justify-between px-3 py-2 bg-[#08080c] border-b border-white/[0.08] shrink-0 z-30">
            <div className="flex items-center gap-1 bg-black/60 p-1 rounded-xl border border-white/10 w-full">
              <button
                type="button"
                onClick={() => setMobileTab('controls')}
                className={cn(
                  "flex-1 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                  mobileTab === 'controls'
                    ? "bg-[#c8f135] text-black shadow-md shadow-[#c8f135]/25"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>UGC Controls</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('gallery')}
                className={cn(
                  "flex-1 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer relative",
                  mobileTab === 'gallery'
                    ? "bg-[#c8f135] text-black shadow-md shadow-[#c8f135]/25"
                    : "text-zinc-400 hover:text-white"
                )}
              >
                <Film className="w-3.5 h-3.5" />
                <span>Gallery</span>
                {gallery?.length > 0 && (
                  <span className={cn(
                    "text-[9px] font-mono px-1.5 py-0.2 rounded-full ml-1",
                    mobileTab === 'gallery' ? "bg-black/25 text-black font-extrabold" : "bg-white/10 text-white/70"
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
            isMobile ? (mobileTab === 'controls' ? "flex flex-1 w-full min-h-0" : "hidden") : "flex"
          )}>
            <LeftSidebar />
          </div>

          {/* Center Column — Gallery / Editor */}
          <div className={cn(
            "min-w-0 flex flex-col h-full overflow-hidden relative",
            isMobile ? (mobileTab === 'gallery' ? "flex flex-1 w-full min-h-0" : "hidden") : "flex-1"
          )}>
            <Header />

            {activeTab === 'edit' ? (
              <div className="flex-1 min-h-0 p-4 bg-[#050506] flex flex-col">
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
                  <div className="flex-1 flex flex-col items-center justify-center gap-4 bg-[#0a0a0c] border border-white/5 rounded-2xl p-6 text-center select-none min-h-[300px]">
                    <div className="w-16 h-16 rounded-2xl bg-purple-600/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                      <Wand2 size={28} />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-black uppercase tracking-wider text-white">Frame Editor</h3>
                      <p className="text-[10px] text-white/40 max-w-sm mx-auto leading-relaxed font-sans">
                        Paint over any generated image or uploaded frame and use AI to modify or regenerate that specific area.
                      </p>
                    </div>
                    <div className="flex gap-3 mt-2">
                      <label className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-black uppercase tracking-widest cursor-pointer transition-all shadow-lg shadow-purple-600/20">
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
                        onClick={() => {
                          const firstImg = gallery?.find((item: any) => item.type === 'image');
                          if (firstImg) {
                            setInpaintImg(firstImg.url);
                          } else {
                            showToast?.("No images in gallery to edit. Generate one or upload a file.", "info");
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/10 text-[10px] font-black uppercase tracking-widest transition-all"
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
              <div className="shrink-0 border-t border-white/[0.06] bg-[#080809]">
                <button
                  onClick={() => setIsTimelineOpen(!isTimelineOpen)}
                  className="w-full flex items-center gap-2 px-4 py-1.5 border-b border-white/[0.04] hover:bg-white/[0.02] active:bg-white/[0.04] transition-colors text-left focus:outline-none"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-[#c8f135] animate-pulse" />
                  <span className="text-[8px] font-black uppercase tracking-[0.2em] text-white/30">Timeline Editor</span>
                  <span className="text-[7px] font-mono text-white/20">({timeline.length} clip{timeline.length !== 1 ? 's' : ''})</span>
                  <div className="ml-auto flex items-center gap-2">
                    <span className="text-[7px] font-bold uppercase tracking-wider text-white/30">
                      {isTimelineOpen ? 'Hide' : 'Show'}
                    </span>
                    <ChevronDown
                      size={10}
                      className={`text-white/40 transition-transform duration-200 ${isTimelineOpen ? '' : '-rotate-180'}`}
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

            {/* Floating Chatbox Overlay */}
            {!isMobile && <UGCChatDock />}
          </div>
        </div>

        {isMobile && mobileTab === 'controls' && <UGCChatDock />}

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
