import React, { useRef } from 'react';
import { Upload, Camera, Loader2, Mic } from 'lucide-react';
import { HOST_COLORS, HOST_BG, HOST_BORDER, VOICES } from '../podcastConstants';
import { PodcastDropdown } from './PodcastDropdown';

export const HostCard = ({ host, idx, onChange, onGenerateImg, isGenerating }) => {
  const fileRef = useRef(null);
  const color = HOST_COLORS[idx];
  const bg = HOST_BG[idx];
  const border = HOST_BORDER[idx];

  return (
    <div
      className="rounded-2xl overflow-hidden border"
      style={{ background: bg, borderColor: border }}
    >
      {/* Top: avatar + name row */}
      <div className="flex items-center gap-3 p-3 border-b" style={{ borderColor: border }}>
        {/* Avatar */}
        <div
          className="relative w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 cursor-pointer border-2"
          style={{ borderColor: color }}
          onClick={() => fileRef.current?.click()}
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onChange({ imgUrl: URL.createObjectURL(f), imgFile: f, generatedImg: null });
            }}
          />
          {host.generatedImg || host.imgUrl ? (
            <img
              src={host.generatedImg || host.imgUrl}
              className="w-full h-full object-cover"
              alt=""
            />
          ) : (
            <div
              className="w-full h-full flex flex-col items-center justify-center gap-0.5"
              style={{ background: `${color}15` }}
            >
              <Upload size={14} style={{ color }} />
              <span className="text-[6px] font-black uppercase" style={{ color }}>
                Photo
              </span>
            </div>
          )}
          {isGenerating && (
            <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
              <Loader2 size={16} className="animate-spin text-[#D5FF40]" />
            </div>
          )}
          {/* REC dot */}
          <div
            className="absolute top-1 left-1 w-2 h-2 rounded-full animate-pulse"
            style={{ background: color }}
          />
        </div>

        {/* Name + role badge */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1">
            <div
              className="px-1.5 py-0.5 rounded text-[7px] font-black uppercase tracking-widest"
              style={{ background: `${color}20`, color }}
            >
              Host {idx + 1}
            </div>
          </div>
          <input
            type="text"
            value={host.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder={`Host ${idx + 1} name`}
            className="w-full bg-[#0C0C0E]/70 border border-[#2A2E3D] rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white focus:outline-none focus:border-[#D5FF40] transition-colors"
          />
        </div>
      </div>

      {/* Bottom: voice + generate */}
      <div className="flex items-center gap-2 p-3">
        <PodcastDropdown
          label=""
          value={host.voice}
          options={VOICES}
          onChange={(v) => onChange({ voice: v })}
          icon={Mic}
        />
        <button data-zl-action="generate"
          type="button"
          onClick={() => onGenerateImg(idx)}
          disabled={!host.imgFile || isGenerating}
          className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all border disabled:opacity-30 disabled:cursor-not-allowed"
          style={
            host.imgFile && !isGenerating
              ? { background: `${color}15`, borderColor: `${color}40`, color }
              : {
                  background: 'rgba(255,255,255,0.03)',
                  borderColor: 'rgba(255,255,255,0.1)',
                  color: '#C0C2B8',
                }
          }
        >
          {isGenerating ? <Loader2 size={11} className="animate-spin" /> : <Camera size={11} />}
          {isGenerating ? 'Gen...' : 'AI Photo'}
        </button>
      </div>
    </div>
  );
};

