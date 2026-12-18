import React from 'react';
import { motion } from 'motion/react';
import {
  Play,
  Mic,
  Video,
  Loader2,
  ArrowUp,
  ArrowDown,
  X,
} from 'lucide-react';
import { HOST_COLORS, SEG_TYPES } from '../podcastConstants';

export const DialogueLine = React.forwardRef(
  (
    {
      line,
      idx,
      hosts,
      total,
      onUpdate,
      onRemove,
      onMoveUp,
      onMoveDown,
      isActive,
      onActivate,
      isGenAudio,
      isGenVideo,
      videoMsg,
      onGenAudio,
      onGenVideo,
    },
    ref
  ) => {
    const color = HOST_COLORS[line.hostId] ?? '#D5FF40';
    const host = hosts[line.hostId];

    return (
      <motion.div
        ref={ref}
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, height: 0, marginBottom: 0 }}
        onClick={onActivate}
        className={`rounded-xl border transition-all cursor-pointer ${isActive ? 'ring-1' : ''}`}
        style={{
          background: isActive ? `${color}08` : 'rgba(255,255,255,0.02)',
          borderColor: isActive ? `${color}40` : '#2A2E3D',
          ...(isActive ? { '--tw-ring-color': `${color}40` } : {}),
        }}
      >
        {/* Header row */}
        <div className="flex items-center gap-2 px-3 pt-3 pb-2">
          {/* Host avatar circle */}
          <div
            className="w-7 h-7 rounded-full overflow-hidden border-2 flex-shrink-0"
            style={{ borderColor: color }}
          >
            {host?.generatedImg || host?.imgUrl ? (
              <img
                src={host.generatedImg || host.imgUrl}
                className="w-full h-full object-cover"
                alt=""
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center text-[9px] font-black"
                style={{ background: `${color}20`, color }}
              >
                {idx % 2 === 0 ? 'H1' : 'H2'}
              </div>
            )}
          </div>

          {/* Host picker */}
          <select
            value={line.hostId}
            onChange={(e) => {
              e.stopPropagation();
              onUpdate({ hostId: +e.target.value });
            }}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[9px] font-black uppercase tracking-widest focus:outline-none"
            style={{ color }}
          >
            <option value={0}>{hosts[0]?.name || 'Host 1'}</option>
            <option value={1}>{hosts[1]?.name || 'Host 2'}</option>
          </select>

          {/* Segment type */}
          <select
            value={line.type}
            onChange={(e) => {
              e.stopPropagation();
              onUpdate({ type: e.target.value });
            }}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0C0C0E] border border-[#2A2E3D] rounded-lg px-2 py-1 text-[9px] font-mono text-[#C0C2B8] focus:outline-none"
          >
            {SEG_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {/* Status badges */}
          <div className="flex items-center gap-1 ml-auto">
            {line.audioUrl && (
              <button data-zl-action="play"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  new Audio(line.audioUrl).play();
                }}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[7px] font-black uppercase"
                style={{
                  background: '#D5FF4020',
                  color: '#D5FF40',
                  border: '1px solid #D5FF4040',
                }}
              >
                <Play size={7} fill="currentColor" /> Audio
              </button>
            )}
            {line.videoUrl && (
              <span
                className="px-1.5 py-0.5 rounded text-[7px] font-black uppercase"
                style={{
                  background: '#00FFE020',
                  color: '#00FFE0',
                  border: '1px solid #00FFE040',
                }}
              >
                ✓ Clip
              </span>
            )}
          </div>

          {/* Reorder & delete */}
          <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={onMoveUp}
              disabled={idx === 0}
              aria-label="Move line up"
              className="p-1 rounded hover:bg-white/10 text-[#C0C2B8] hover:text-white transition-all disabled:opacity-20"
            >
              <ArrowUp size={10} />
            </button>
            <button
              type="button"
              onClick={onMoveDown}
              disabled={idx === total - 1}
              aria-label="Move line down"
              className="p-1 rounded hover:bg-white/10 text-[#C0C2B8] hover:text-white transition-all disabled:opacity-20"
            >
              <ArrowDown size={10} />
            </button>
            <button
              type="button"
              onClick={onRemove}
              aria-label="Delete line"
              className="p-1 rounded hover:bg-red-500/20 text-[#C0C2B8] hover:text-red-400 transition-all"
            >
              <X size={10} />
            </button>
          </div>
        </div>

        {/* Text area */}
        <div className="px-3 pb-3">
          <textarea
            value={line.text}
            onChange={(e) => onUpdate({ text: e.target.value })}
            onClick={(e) => e.stopPropagation()}
            rows={2}
            placeholder={`${host?.name || `Host ${line.hostId + 1}`} speaks here…`}
            className="w-full bg-[#0C0C0E]/60 border border-[#2A2E3D]/60 rounded-lg px-3 py-2 text-[11px] text-white resize-none focus:outline-none leading-relaxed placeholder-[#C0C2B8]/40"
            style={{ '--focus-border': color }}
            onFocus={(e) => (e.target.style.borderColor = `${color}60`)}
            onBlur={(e) => (e.target.style.borderColor = 'rgba(255,255,255,0.05)')}
          />
        </div>

        {/* Action row — only when active */}
        {isActive && (
          <div className="flex items-center gap-2 px-3 pb-3">
            <button data-zl-action="generate"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onGenAudio();
              }}
              disabled={!line.text.trim() || isGenAudio}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest border transition-all disabled:opacity-30"
              style={{
                background: 'rgba(255,255,255,0.04)',
                borderColor: '#2A2E3D',
                color: '#C0C2B8',
              }}
            >
              {isGenAudio ? <Loader2 size={10} className="animate-spin" /> : <Mic size={10} />}
              {isGenAudio ? 'Generating…' : 'Voice'}
            </button>

            <button data-zl-action="generate"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onGenVideo();
              }}
              disabled={!line.text.trim() || isGenVideo}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest border transition-all disabled:opacity-30 cursor-pointer"
              style={{
                background: '#D5FF4015',
                borderColor: '#D5FF4040',
                color: '#D5FF40',
              }}
            >
              {isGenVideo ? <Loader2 size={10} className="animate-spin" /> : <Video size={10} />}
              {isGenVideo ? videoMsg || 'Generating…' : 'Produce Clip (93 Coins)'}
            </button>

            {line.videoUrl && (
              <button data-zl-action="play"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  window._podcastSetPreview?.(line.videoUrl);
                }}
                className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest border transition-all"
                style={{
                  background: '#00FFE010',
                  borderColor: '#00FFE030',
                  color: '#00FFE0',
                }}
              >
                <Play size={10} fill="currentColor" /> Preview
              </button>
            )}
          </div>
        )}
      </motion.div>
    );
  }
);

