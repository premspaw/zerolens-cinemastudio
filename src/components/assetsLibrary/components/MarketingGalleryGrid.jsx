import React, { useState } from 'react';
import { FolderOpen, Video, Play, Download, Plus, Trash2 } from 'lucide-react';
import { resolveUrl } from '../../../config/apiConfig';

function VideoThumbnail({ url, className }) {
  if (!url) return null;
  const resolvedUrl = resolveUrl(url);
  return (
    <div className={`relative w-full h-full ${className || ''}`}>
      <video
        src={`${resolvedUrl}#t=0.5`}
        className="w-full h-full object-cover"
        preload="metadata"
        playsInline
        muted
      />
    </div>
  );
}

export function MarketingGalleryGrid({ items, onSelectReference, onDelete, compact, onPreview }) {
  const [tab, setTab] = useState('all');

  const filtered = items.filter(item => {
    if (tab === 'all') return true;
    return item.type === tab;
  });

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0 font-sans">
      {/* Inner category tabs */}
      <div className="flex gap-2 mb-4">
        {['all', 'image', 'video'].map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              tab === t
                ? 'bg-[#D5FF40] text-black shadow-sm'
                : 'text-[#C0C2B8]/40 border border-white/10 hover:text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="h-64 flex flex-col items-center justify-center gap-4 opacity-20 text-center select-none">
          <FolderOpen className="w-20 h-20 text-[#D5FF40]/20" />
          <span className="text-[10px] font-black uppercase tracking-[0.5em] text-white/20">No_Marketing_Assets_Found</span>
        </div>
      ) : (
        <div className={compact
          ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4"
          : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-6"
        }>
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              className="relative group rounded-xl overflow-hidden cursor-pointer w-full aspect-[9/16] surface-glass border border-white/5 hover:border-[#D5FF40]/60 transition-all duration-500 shadow-2xl"
              onClick={() => onPreview(item)}
            >
              {item.type === 'video' ? (
                <div className="w-full h-full relative bg-black/60 flex items-center justify-center">
                  <VideoThumbnail url={item.url} className="w-full h-full" />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none group-hover:opacity-0 transition-opacity duration-200">
                    <div className="w-10 h-10 rounded-full bg-black/70 border border-white/30 flex items-center justify-center shadow-lg">
                      <Play size={14} className="text-white fill-white ml-0.5" />
                    </div>
                  </div>
                  <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-black/70 px-1.5 py-0.5 rounded-md pointer-events-none">
                    <Video size={9} className="text-[#D5FF40]" />
                    <span className="text-[7px] text-[#D5FF40] font-black uppercase font-mono">Video</span>
                  </div>
                </div>
              ) : (
                <div className="w-full h-full relative bg-black/60 flex items-center justify-center overflow-hidden">
                  <img src={resolveUrl(item.url)} alt={`marketing-gen-${idx}`} className="w-full h-full object-cover transition-all duration-1000 brightness-75 group-hover:brightness-110 group-hover:scale-110" loading="lazy" />
                </div>
              )}

              {/* Hover overlay */}
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2.5 z-10">
                <div className="flex gap-2">
                  <button
                    title="Preview"
                    onClick={e => {
                      e.stopPropagation();
                      onPreview(item);
                    }}
                    className="w-9 h-9 flex items-center justify-center bg-[#D5FF40] hover:bg-[#D5FF40]/90 text-black rounded-xl transition-all shadow-lg hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <Play size={14} className={item.type === 'video' ? "fill-black ml-0.5" : "text-black"} />
                  </button>
                  <button
                    title="Download"
                    onClick={async e => {
                      e.stopPropagation();
                      const ext = item.type === 'video' ? 'mp4' : 'png';
                      try {
                        const res = await fetch(resolveUrl(item.url));
                        const blob = await res.blob();
                        const blobUrl = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = blobUrl;
                        a.download = `marketing-${item.id}.${ext}`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(blobUrl);
                      } catch {
                        const a = document.createElement('a');
                        a.href = resolveUrl(item.url);
                        a.download = `marketing-${item.id}.${ext}`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                      }
                    }}
                    className="w-9 h-9 flex items-center justify-center bg-black/80 hover:bg-white/25 rounded-xl text-white text-sm font-black border border-white/20 transition-all shadow-lg cursor-pointer"
                  >
                    <Download size={14} />
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    title="Use as Reference"
                    onClick={e => {
                      e.stopPropagation();
                      onSelectReference?.(item.url, item);
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl border bg-black/80 hover:bg-[#D5FF40] hover:text-black hover:border-[#D5FF40] border-white/20 text-white transition-all shadow-lg text-[8px] font-black uppercase tracking-wider cursor-pointer"
                  >
                    <Plus size={10} /> Use Reference
                  </button>
                  <button
                    title="Delete"
                    onClick={e => {
                      e.stopPropagation();
                      onDelete(item.id);
                    }}
                    className="w-9 h-9 flex items-center justify-center bg-red-500/80 hover:bg-red-500 rounded-xl text-white border border-red-400/50 transition-all shadow-lg cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

