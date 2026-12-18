import React from 'react';
import { ImageIcon, Video } from 'lucide-react';
import { cn } from '../../../../lib/utils';

export default function PromptModeSwitcher({
  activeTab,
  setActiveTab,
  setActiveEngine,
}) {
  return (
    <div className="bg-black border border-white/10 rounded-xl sm:rounded-2xl p-1 sm:p-1.5 flex flex-row sm:flex-col gap-1 sm:gap-1.5 shadow-xl shrink-0 select-none self-stretch justify-between sm:w-14 font-['Poppins',sans-serif]">
      <button
        type="button"
        onClick={() => {
          setActiveTab('image');
          const lastImg = localStorage.getItem('cs_lastImageEngine') || 'gemini-nano-banana-3';
          setActiveEngine(lastImg);
        }}
        className={cn(
          "flex-1 flex flex-row sm:flex-col items-center justify-center gap-1 rounded-lg sm:rounded-xl text-[7.5px] sm:text-[8px] font-black uppercase tracking-wider transition-all px-2 py-1 sm:py-0 cursor-pointer",
          activeTab === 'image'
            ? "bg-[#D5FF40] text-black shadow-md shadow-[#D5FF40]/25"
            : "text-gray-400 hover:bg-white/[0.05] hover:text-white"
        )}
        title="Switch to Image Generation"
      >
        <ImageIcon size={13} className="shrink-0 sm:w-[15px] sm:h-[15px]" />
        <span className="font-extrabold leading-none">Image</span>
      </button>
      <button
        type="button"
        onClick={() => {
          setActiveTab('video');
          const rawLastVid = localStorage.getItem('cs_lastVideoEngine');
          const lastVid = (!rawLastVid || rawLastVid.startsWith('veo')) ? 'kling-2.6' : rawLastVid;
          setActiveEngine(lastVid);
        }}
        className={cn(
          "flex-1 flex flex-row sm:flex-col items-center justify-center gap-1 rounded-lg sm:rounded-xl text-[7.5px] sm:text-[8px] font-black uppercase tracking-wider transition-all px-2 py-1 sm:py-0 cursor-pointer",
          activeTab === 'video'
            ? "bg-fuchsia-500 text-white shadow-md shadow-fuchsia-500/25"
            : "text-gray-400 hover:bg-white/[0.05] hover:text-white"
        )}
        title="Switch to Video Generation"
      >
        <Video size={13} className="shrink-0 sm:w-[15px] sm:h-[15px]" />
        <span className="font-extrabold leading-none">Video</span>
      </button>
    </div>
  );
}

