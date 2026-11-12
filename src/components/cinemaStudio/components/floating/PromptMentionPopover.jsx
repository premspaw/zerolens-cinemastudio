import React from 'react';
import { Users, X, Video, Music } from 'lucide-react';
import { resolveUrl } from '../../../../config/apiConfig';

export default function PromptMentionPopover({
  mentionSearch,
  mentionField,
  setMentionSearch,
  allRefItems,
  selectMention,
  onOpenRefBoard,
}) {
  if (mentionSearch === null || mentionField !== 'promptText') return null;

  const query = (mentionSearch || '').trim().toLowerCase();
  const matchedItems = allRefItems.filter(item => 
    !query || 
    (item.name && item.name.toLowerCase().includes(query)) || 
    (item.category && item.category.toLowerCase().includes(query))
  );

  return (
    <div className="absolute bottom-full mb-3.5 left-4 w-80 z-[500] bg-[#050505] border-2 border-[#D5FF40] rounded-2xl shadow-[0_-15px_60px_rgba(213,255,64,0.4)] overflow-hidden flex flex-col max-h-[260px] pointer-events-auto font-['Poppins',sans-serif]">
      <div className="p-3 border-b border-white/10 bg-[#D5FF40]/10 flex items-center justify-between">
        <span className="text-[10px] font-black text-[#D5FF40] uppercase tracking-widest flex items-center gap-2">
          <Users className="w-3.5 h-3.5" /> Tag Reference Element
        </span>
        <button
          type="button"
          onClick={() => setMentionSearch(null)}
          className="text-[#D5FF40]/40 hover:text-[#D5FF40] p-1 cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      <div className="overflow-y-auto custom-scrollbar bg-black/90 backdrop-blur-2xl flex-1">
        {matchedItems.length === 0 ? (
          <div className="p-6 text-center bg-black/95">
            <p className="text-[10px] text-white/50 mb-3 font-bold uppercase tracking-wider">
              No matching reference elements
            </p>
            <button
              type="button"
              onClick={() => {
                onOpenRefBoard();
                setMentionSearch(null);
              }}
              className="w-full px-4 py-2.5 bg-[#D5FF40] text-black text-[9px] rounded-xl font-black transition-all hover:bg-white uppercase tracking-widest shadow-xl flex items-center justify-center gap-1.5 animate-pulse cursor-pointer"
            >
              Load from Elements
            </button>
          </div>
        ) : (
          matchedItems.map((item, idx) => (
            <button
              key={item.id || idx}
              type="button"
              onClick={() => selectMention(item)}
              className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-[#D5FF40]/20 transition-colors group border-b border-white/[0.05] last:border-0 text-left text-white cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center overflow-hidden shrink-0 border border-white/10">
                {item.category === 'ref_videos' || item.isVideo ? (
                  <Video className="w-3.5 h-3.5 text-rose-400" />
                ) : item.category === 'ref_audios' || item.isAudio ? (
                  <Music className="w-3.5 h-3.5 text-amber-400" />
                ) : (item.imageUrl || item.url) ? (
                  <img src={resolveUrl(item.imageUrl || item.url)} className="w-full h-full object-cover" alt={item.name} />
                ) : (
                  <Users className="w-3.5 h-3.5 text-[#D5FF40]" />
                )}
              </div>
              <div className="text-left flex-1 min-w-0">
                <p className="text-xs font-black text-white group-hover:text-[#D5FF40] transition-colors truncate">
                  @{item.name?.replace(/\s+/g, '_')}
                </p>
                <p className="text-[8px] text-white/40 uppercase tracking-widest mt-0.5 font-bold">
                  {(item.category || '').replace('_', ' ')}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

