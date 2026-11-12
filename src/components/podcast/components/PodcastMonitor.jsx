import React from 'react';
import { Monitor, Download, User, Play, Video, Camera, Radio } from 'lucide-react';
import { HOST_COLORS, HOST_BG, HOST_BORDER } from '../podcastConstants';

const Spinner = ({ msg }) => (
  <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0C0C0E]/90 backdrop-blur-md">
    <div className="relative w-24 h-24 mb-6">
      <div className="absolute inset-0 border-2 border-t-[#D5FF40] border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin" />
      <div
        className="absolute inset-3 border-2 border-t-transparent border-r-[#00FFE0] border-b-transparent border-l-transparent rounded-full animate-spin"
        style={{ animationDuration: '1.5s', animationDirection: 'reverse' }}
      />
      <div className="absolute inset-6 flex items-center justify-center">
        <Radio size={20} className="text-[#D5FF40]" />
      </div>
      <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse border-2 border-[#0C0C0E]" />
    </div>
    <p className="text-[10px] font-black uppercase tracking-[0.25em] text-[#D5FF40] animate-pulse">
      {msg || 'Processing…'}
    </p>
  </div>
);

export const PodcastMonitor = ({
  monitorMode,
  hosts,
  lang,
  title,
  topic,
  genVideoIdx,
  videoMsg,
  previewVideo,
  aspect,
  videoRef,
  gallery,
  setGallery,
  brokenGalleryIds,
  setBrokenGalleryIds,
  lines,
  activeLine,
  voiced,
  clipped,
  progress,
}) => {
  return (
    <div className="w-80 flex-shrink-0 flex flex-col bg-[#0C0C0E]/95 border-l border-[#2A2E3D]/40">
      {/* Monitor header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A2E3D]/40 bg-[#0C0C0E]/80 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Monitor size={13} className="text-[#D5FF40]" />
          <span className="text-[10px] font-black uppercase tracking-[0.15em] text-white">
            Studio Monitor
          </span>
        </div>
        {previewVideo && (
          <button
            type="button"
            onClick={async () => {
              const r = await fetch(previewVideo);
              const b = await r.blob();
              const u = URL.createObjectURL(b);
              const a = document.createElement('a');
              a.href = u;
              a.download = `podcast_clip_${Date.now()}.mp4`;
              a.click();
              URL.revokeObjectURL(u);
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest border transition-all cursor-pointer"
            style={{
              background: 'rgba(255,255,255,0.04)',
              borderColor: '#2A2E3D',
              color: '#C0C2B8',
            }}
          >
            <Download size={10} /> MP4
          </button>
        )}
      </div>

      {/* Monitor display */}
      <div className="flex-1 relative overflow-hidden bg-[#07080A]">
        {/* HOSTS VIEW */}
        {monitorMode === 'hosts' && (
          <div className="absolute inset-0 flex flex-col">
            {/* Dual host frame */}
            <div className="flex-1 flex relative overflow-hidden">
              {hosts.map((host, i) => (
                <div
                  key={i}
                  className={`flex-1 relative ${i === 0 ? 'border-r border-[#2A2E3D]/60' : ''}`}
                >
                  {host.generatedImg || host.imgUrl ? (
                    <img
                      src={host.generatedImg || host.imgUrl}
                      className="w-full h-full object-cover"
                      alt=""
                    />
                  ) : (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center gap-3"
                      style={{ background: HOST_BG[i] }}
                    >
                      <div
                        className="w-14 h-14 rounded-full border-2 flex items-center justify-center"
                        style={{ borderColor: HOST_BORDER[i] }}
                      >
                        <User size={22} style={{ color: HOST_COLORS[i], opacity: 0.4 }} />
                      </div>
                      <p
                        className="text-[8px] font-black uppercase tracking-widest"
                        style={{ color: HOST_COLORS[i], opacity: 0.5 }}
                      >
                        {host.name || `Host ${i + 1}`}
                      </p>
                    </div>
                  )}
                  {/* Name badge */}
                  <div className="absolute bottom-2 left-2 right-2 flex">
                    <div
                      className="px-2 py-1 rounded-lg text-[7px] font-black uppercase tracking-widest backdrop-blur-md border"
                      style={{
                        background: `${HOST_COLORS[i]}15`,
                        borderColor: `${HOST_COLORS[i]}40`,
                        color: HOST_COLORS[i],
                      }}
                    >
                      {host.name || `Host ${i + 1}`}
                    </div>
                  </div>
                </div>
              ))}

              {/* Podcast overlay */}
              <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                <div className="flex items-center gap-1.5 px-2 py-1 bg-black/70 rounded-full border border-white/10 backdrop-blur-md">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-[7px] font-black uppercase tracking-widest text-white">
                    REC
                  </span>
                </div>
                <div className="px-2 py-1 bg-black/70 rounded-full border border-white/10 backdrop-blur-md">
                  <span className="text-[7px] font-mono text-[#D5FF40]">
                    {lang.flag} {lang.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Title card */}
            {(title || topic) && (
              <div className="p-3 bg-[#0C0C0E]/90 border-t border-[#2A2E3D]/40 flex-shrink-0">
                <p className="text-[9px] font-black text-white uppercase tracking-widest truncate">
                  {title || 'Untitled Podcast'}
                </p>
                {topic && (
                  <p className="text-[8px] text-[#C0C2B8] font-mono mt-0.5 truncate">{topic}</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* VIDEO VIEW */}
        {monitorMode === 'video' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            {genVideoIdx !== null ? (
              <Spinner msg={videoMsg} />
            ) : previewVideo ? (
              <div className="relative w-full h-full flex items-center justify-center p-4">
                <div
                  className="relative h-full max-h-full bg-black rounded-2xl overflow-hidden border border-[#2A2E3D] shadow-2xl"
                  style={{
                    aspectRatio: aspect === '9:16' ? '9/16' : aspect === '16:9' ? '16/9' : '1/1',
                    maxWidth: '100%',
                  }}
                >
                  <video
                    ref={videoRef}
                    src={previewVideo}
                    className="w-full h-full object-cover"
                    loop
                    autoPlay
                  />
                  <button
                    type="button"
                    onClick={() =>
                      videoRef.current?.paused
                        ? videoRef.current?.play()
                        : videoRef.current?.pause()
                    }
                    className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 bg-black/30 transition-opacity cursor-pointer"
                  >
                    <div className="w-12 h-12 bg-[#D5FF40]/90 rounded-full flex items-center justify-center">
                      <Play size={18} fill="#0C0C0E" className="ml-1 text-[#0C0C0E]" />
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 opacity-40">
                <div className="w-16 h-16 rounded-full border border-white/10 flex items-center justify-center">
                  <Video size={24} className="text-[#D5FF40]" />
                </div>
                <p className="text-[8px] font-mono uppercase tracking-widest text-[#C0C2B8] text-center px-6">
                  Produce a clip to preview here
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Gallery */}
      {gallery.length > 0 && (
        <div className="border-t border-[#2A2E3D]/40 flex-shrink-0 bg-[#0C0C0E]">
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-[8px] font-black uppercase tracking-[0.18em] text-[#C0C2B8] flex items-center gap-1.5">
              <Camera size={10} className="text-[#D5FF40]" /> Generated ({gallery.length})
            </span>
            <button
              type="button"
              onClick={() => setGallery([])}
              className="text-[7px] text-[#C0C2B8] hover:text-red-400 transition-colors uppercase tracking-widest"
            >
              Clear
            </button>
          </div>
          <div
            className="px-3 pb-3 grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto"
            style={{ scrollbarWidth: 'thin', scrollbarColor: '#222 transparent' }}
          >
            {gallery
              .filter((item) => !brokenGalleryIds.has(item.id))
              .map((item) => (
                <div
                  key={item.id}
                  className="relative aspect-square rounded-lg overflow-hidden border border-[#2A2E3D] group cursor-pointer"
                  onClick={() => {
                    if (item.url) {
                      const a = document.createElement('a');
                      a.href = item.url;
                      a.download = `podcast_img_${item.id}.png`;
                      a.click();
                    }
                  }}
                >
                  <img
                    src={item.url}
                    className="w-full h-full object-cover"
                    alt=""
                    onError={() =>
                      setBrokenGalleryIds((prev) => {
                        const next = new Set(prev);
                        next.add(item.id);
                        return next;
                      })
                    }
                  />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Download size={14} className="text-white" />
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Stats footer */}
      <div className="border-t border-[#2A2E3D]/40 p-4 flex-shrink-0 space-y-3 bg-[#0C0C0E]/90">
        {/* Progress */}
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <span className="text-[8px] font-mono text-[#C0C2B8] uppercase tracking-widest">
              Production
            </span>
            <span className="text-[8px] font-mono text-[#D5FF40]">
              {clipped}/{lines.length} clips
            </span>
          </div>
          <div className="h-1 bg-white/5 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#00FFE0] to-[#D5FF40] transition-all duration-700 rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* 3 stats */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Lines', val: lines.length, color: '#FFFFFF' },
            { label: 'Voiced', val: voiced, color: '#D5FF40' },
            { label: 'Clips', val: clipped, color: '#00FFE0' },
          ].map(({ label, val, color }) => (
            <div
              key={label}
              className="bg-[#14161F] border border-[#2A2E3D] rounded-xl p-2 text-center"
            >
              <div className="text-xl font-black" style={{ color }}>
                {val}
              </div>
              <div className="text-[7px] font-mono text-[#C0C2B8] uppercase tracking-widest mt-0.5">
                {label}
              </div>
            </div>
          ))}
        </div>

        {/* Active line info */}
        {lines[activeLine] && (
          <div
            className="p-2.5 rounded-xl border"
            style={{
              background: `${HOST_COLORS[lines[activeLine].hostId]}06`,
              borderColor: `${HOST_COLORS[lines[activeLine].hostId]}25`,
            }}
          >
            <p
              className="text-[7px] font-black uppercase tracking-widest mb-1"
              style={{ color: HOST_COLORS[lines[activeLine].hostId] }}
            >
              {hosts[lines[activeLine].hostId]?.name || `Host ${lines[activeLine].hostId + 1}`} · Line{' '}
              {activeLine + 1}
            </p>
            {lines[activeLine].text && (
              <p className="text-[9px] text-[#C0C2B8] italic leading-relaxed line-clamp-2">
                "{lines[activeLine].text}"
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

