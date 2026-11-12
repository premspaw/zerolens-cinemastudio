/**
 * ZeroLens — Podcast Studio
 * Modularized architecture with TravelMate styling.
 */

import React from 'react';
import { Radio } from 'lucide-react';
import { usePodcastStudio } from '../podcast/hooks/usePodcastStudio';
import { PodcastToast } from '../podcast/components/PodcastToast';
import { PodcastSidebar } from '../podcast/components/PodcastSidebar';
import { PodcastScriptSection } from '../podcast/components/PodcastScriptSection';
import { PodcastMonitor } from '../podcast/components/PodcastMonitor';

export default function PodcastStudio() {
  const {
    hosts,
    updateHost,
    lang,
    setLang,
    theme,
    setTheme,
    aspect,
    setAspect,
    duration,
    setDuration,
    title,
    setTitle,
    topic,
    setTopic,
    podcastLocation,
    setPodcastLocation,
    imgEngine,
    setImgEngine,
    gpt2Quality,
    setGpt2Quality,
    gallery,
    setGallery,
    brokenGalleryIds,
    setBrokenGalleryIds,
    lines,
    activeLine,
    setActiveLine,
    updateLine,
    removeLine,
    moveLine,
    addLine,
    genScript,
    genH0Img,
    genH1Img,
    genAudioIdx,
    genVideoIdx,
    videoMsg,
    previewVideo,
    monitorMode,
    videoRef,
    toast,
    setToast,
    generateScript,
    generateHostImg,
    generateAudio,
    generateAllAudio,
    generateVideo,
    voiced,
    clipped,
    progress,
  } = usePodcastStudio();

  return (
    <div className="h-full flex flex-col bg-[#0C0C0E] text-white font-['Poppins',sans-serif] overflow-hidden">
      <PodcastToast toast={toast} onClose={() => setToast(null)} />

      {/* ── HEADER ───────────────────────────────────────────── */}
      <div className="flex items-center gap-4 px-5 py-3 border-b border-[#2A2E3D]/40 bg-[#0C0C0E]/80 backdrop-blur-xl flex-shrink-0 flex-wrap gap-y-2">
        {/* Logo */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          <div className="w-8 h-8 bg-[#D5FF40]/10 border border-[#D5FF40]/25 rounded-xl flex items-center justify-center">
            <Radio size={16} className="text-[#D5FF40]" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] leading-none text-white">
              Podcast Studio
            </p>
            <p className="text-[7px] font-mono text-[#C0C2B8] uppercase tracking-widest mt-0.5">
              AI Multi-Host Video
            </p>
          </div>
        </div>

        <div className="w-px h-5 bg-[#2A2E3D] flex-shrink-0" />

        {/* REC badge */}
        <div className="ml-auto flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 border border-red-500/20 rounded-lg">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          <span className="text-[8px] font-black uppercase tracking-widest text-red-400">
            Live Studio
          </span>
        </div>
      </div>

      {/* ── BODY ─────────────────────────────────────────────── */}
      <div className="flex-1 overflow-hidden flex gap-0">
        {/* LEFT SIDEBAR — Hosts + Settings */}
        <PodcastSidebar
          hosts={hosts}
          updateHost={updateHost}
          generateHostImg={generateHostImg}
          genH0Img={genH0Img}
          genH1Img={genH1Img}
          podcastLocation={podcastLocation}
          setPodcastLocation={setPodcastLocation}
          imgEngine={imgEngine}
          setImgEngine={setImgEngine}
          gpt2Quality={gpt2Quality}
          setGpt2Quality={setGpt2Quality}
          theme={theme}
          setTheme={setTheme}
          duration={duration}
          setDuration={setDuration}
          aspect={aspect}
          setAspect={setAspect}
        />

        {/* CENTER — Script */}
        <PodcastScriptSection
          lang={lang}
          setLang={setLang}
          lines={lines}
          hosts={hosts}
          activeLine={activeLine}
          setActiveLine={setActiveLine}
          updateLine={updateLine}
          removeLine={removeLine}
          moveLine={moveLine}
          addLine={addLine}
          title={title}
          setTitle={setTitle}
          topic={topic}
          setTopic={setTopic}
          generateScript={generateScript}
          genScript={genScript}
          generateAllAudio={generateAllAudio}
          genAudioIdx={genAudioIdx}
          generateAudio={generateAudio}
          generateVideo={generateVideo}
          genVideoIdx={genVideoIdx}
          videoMsg={videoMsg}
        />

        {/* RIGHT — Studio Monitor */}
        <PodcastMonitor
          monitorMode={monitorMode}
          hosts={hosts}
          lang={lang}
          title={title}
          topic={topic}
          genVideoIdx={genVideoIdx}
          videoMsg={videoMsg}
          previewVideo={previewVideo}
          aspect={aspect}
          videoRef={videoRef}
          gallery={gallery}
          setGallery={setGallery}
          brokenGalleryIds={brokenGalleryIds}
          setBrokenGalleryIds={setBrokenGalleryIds}
          lines={lines}
          activeLine={activeLine}
          voiced={voiced}
          clipped={clipped}
          progress={progress}
        />
      </div>
    </div>
  );
}
