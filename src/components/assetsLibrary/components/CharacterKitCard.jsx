import React, { useState } from 'react';
import { User, Lock, Clapperboard, ImagePlus, Trash2 } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { API_BASE_URL, resolveUrl } from '../../../config/apiConfig';

export function CharacterKitCard({ character, onDirectorsCut, onDelete, onSelectReference, compact }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    setIsDeleting(true);
    try {
      if (character.isAvatarStudio) {
        if (supabase) {
          const { error: dbErr } = await supabase
            .from('avatar_generations')
            .delete()
            .eq('id', character.id);
          if (dbErr) throw dbErr;
        }
        if (onDelete) onDelete(character.id);
      } else {
        const res = await fetch(`${API_BASE_URL}/api/delete-character/${character.id}`, { method: 'DELETE' });
        const data = await res.json();
        if (data.success && onDelete) onDelete(character.id);
      }
    } catch (err) {
      console.error('Delete failed:', err);
    } finally {
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  const kitImages = character.kitImages || character.identityKit || character.identity_kit || {};

  return (
    <div className={`group relative bg-[#0C0C0E] border ${isDeleting ? 'border-red-500/30 opacity-50' : 'border-white/5'} rounded-xl overflow-hidden hover:border-[#D5FF40]/40 transition-all duration-500 shadow-xl flex flex-col aspect-square w-full font-sans`}>
      {/* Anchor Hero Image */}
      <div className="absolute inset-0 bg-black">
        {character.anchorImage ? (
          <img
            src={resolveUrl(character.anchorImage)}
            alt={character.name}
            loading="lazy"
            decoding="async"
            onError={(e) => { e.target.style.display = 'none'; }}
            className="w-full h-full object-cover brightness-75 group-hover:brightness-100 group-hover:scale-110 transition-transform duration-700"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#D5FF40]/10 to-black flex items-center justify-center">
            <User className="w-10 h-10 text-white/10" />
          </div>
        )}
      </div>

      {/* Top Badges */}
      <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
        <div className="bg-[#D5FF40] text-black text-[7px] font-black px-2 py-1 rounded-full uppercase tracking-[0.1em] w-fit shadow-md">
          IDENTITY
        </div>
        {kitImages.matrix && (
          <div className="bg-black/80 backdrop-blur-md border border-[#D5FF40]/50 text-[#D5FF40] text-[6px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-widest flex items-center gap-1 w-fit">
            <Lock size={6} /> Matrix
          </div>
        )}
      </div>

      {/* Persistent Bottom Name Overlay */}
      <div className="absolute bottom-0 inset-x-0 p-3 pt-8 bg-gradient-to-t from-black/90 via-black/40 to-transparent z-10 pointer-events-none">
        <p className="text-[10px] font-black uppercase text-white truncate drop-shadow-md tracking-wider">
          {character.name}
        </p>
        <p className="text-[7px] text-[#C0C2B8]/70 font-mono uppercase mt-0.5 drop-shadow-sm">
          {character.visualStyle}
        </p>
      </div>

      {/* Action CTA Overlay on Hover */}
      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-3 z-20">
        {onSelectReference ? (
          <button
            onClick={(e) => { e.stopPropagation(); onSelectReference(character.url, character); }}
            className="w-10 h-10 bg-purple-500 hover:scale-110 active:scale-95 rounded-full text-white flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.5)] border border-purple-400/50 transition-all cursor-pointer"
            title="Use as Reference"
          >
            <ImagePlus size={16} />
          </button>
        ) : (
          <button
            onClick={onDirectorsCut}
            className="w-10 h-10 bg-[#D5FF40] hover:scale-110 active:scale-95 rounded-full text-black flex items-center justify-center shadow-[0_0_20px_rgba(213,255,64,0.5)] transition-all cursor-pointer"
            title="Open in Director's Cut"
          >
            <Clapperboard size={16} />
          </button>
        )}
        
        <button
          onClick={handleDelete}
          disabled={isDeleting}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border cursor-pointer ${confirmDelete ? 'bg-red-500 text-white border-red-400 scale-110 shadow-[0_0_20px_rgba(239,68,68,0.5)]' : 'bg-red-500/80 text-white border-red-400/50 hover:bg-red-500 hover:scale-110'}`}
          title={confirmDelete ? 'Confirm Delete' : 'Delete'}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

