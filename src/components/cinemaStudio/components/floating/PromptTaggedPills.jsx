import React from 'react';
import { X, Video, Music, Users } from 'lucide-react';
import { resolveUrl } from '../../../../config/apiConfig';

export default function PromptTaggedPills({
  firstFramePreview,
  lastFramePreview,
  taggedItems = [],
  handleClearRef,
  handleRemoveTag,
}) {
  if (!taggedItems.length && !firstFramePreview && !lastFramePreview) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5 px-1 border-b border-white/5 pb-2 font-['Poppins',sans-serif]">
      {firstFramePreview && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#D5FF40]/15 border border-[#D5FF40]/50 rounded-lg shadow-md text-[9px] font-black uppercase text-[#D5FF40] tracking-wider shrink-0 select-none">
          <img
            src={resolveUrl(firstFramePreview)}
            className="w-4 h-4 rounded object-cover border border-[#D5FF40]/40"
            alt="First Frame"
          />
          <span>@FIRST_FRAME</span>
          <span className="text-[7.5px] font-black px-1 rounded bg-[#D5FF40] text-black">Payload</span>
          <button
            type="button"
            onClick={() => handleClearRef('first')}
            className="p-0.5 rounded hover:bg-white/10 text-white/50 hover:text-rose-400 transition-colors ml-0.5 cursor-pointer"
            title="Remove Start Frame"
          >
            <X size={10} />
          </button>
        </div>
      )}

      {lastFramePreview && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#D5FF40]/20 border border-[#D5FF40]/70 rounded-lg shadow-[0_0_12px_rgba(213,255,64,0.25)] text-[9px] font-black uppercase text-[#D5FF40] tracking-wider shrink-0 select-none">
          <img
            src={resolveUrl(lastFramePreview)}
            className="w-4 h-4 rounded object-cover border border-[#D5FF40]/60"
            alt="Last Frame"
          />
          <span>@LAST_FRAME</span>
          <span className="text-[7.5px] font-black px-1 rounded bg-[#D5FF40] text-black">Payload</span>
          <button
            type="button"
            onClick={() => handleClearRef('last')}
            className="p-0.5 rounded hover:bg-white/10 text-white/50 hover:text-rose-400 transition-colors ml-0.5 cursor-pointer"
            title="Remove End Frame"
          >
            <X size={10} />
          </button>
        </div>
      )}

      {taggedItems.map((item) => (
        <div
          key={item.id}
          className="flex items-center gap-1 px-2.5 py-1 bg-black/60 border border-[#D5FF40]/40 rounded-lg shadow-md text-[9px] font-black uppercase text-[#D5FF40] tracking-wider shrink-0"
        >
          {item.category === 'ref_videos' ? (
            <Video size={12} className="text-rose-400" />
          ) : item.category === 'ref_audios' ? (
            <Music size={12} className="text-amber-400" />
          ) : (item.imageUrl || item.url) ? (
            <img
              src={resolveUrl(item.imageUrl || item.url)}
              className="w-4 h-4 rounded object-cover border border-white/20"
              alt={item.name}
            />
          ) : (
            <Users size={12} className="text-[#D5FF40]" />
          )}
          <span>@{item.name?.replace(/\s+/g, '')}</span>
          <button
            type="button"
            onClick={() => handleRemoveTag(item)}
            className="p-0.5 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors ml-0.5 cursor-pointer"
          >
            <X size={10} />
          </button>
        </div>
      ))}
    </div>
  );
}

