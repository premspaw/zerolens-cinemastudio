import React from 'react';
import { Wand2, Upload } from 'lucide-react';
import { useUGC } from '../../context/UGCContext';
import { resolveUrl } from '../../../../config/apiConfig';

export function EditTabSidebar() {
  const { gallery, inpaintImg, setInpaintImg } = useUGC();

  return (
    <div className="space-y-4 font-sans">
      <div className="flex items-center justify-between w-full">
        <h2 className="text-[10px] font-black text-white/50 uppercase tracking-[0.2em] flex items-center gap-2">
          <Wand2 size={12} className="text-[#D5FF40]" /> Frame Editor
        </h2>
      </div>
      
      {/* Upload local image option */}
      <div className="space-y-2 pt-2 border-t border-white/5">
        <p className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-widest">Upload Local Frame</p>
        <label className="relative flex items-center justify-center gap-2 px-3 py-4 rounded-xl border border-dashed border-white/10 bg-[#0C0C0E] hover:border-[#D5FF40]/30 cursor-pointer transition-all">
          <input
            type="file"
            accept="image/*"
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) {
                setInpaintImg(URL.createObjectURL(file));
              }
            }}
            className="absolute inset-0 opacity-0 cursor-pointer"
          />
          <Upload size={12} className="text-[#C0C2B8]" />
          <span className="text-[8px] font-mono text-[#C0C2B8] uppercase tracking-widest">Upload File</span>
        </label>
      </div>

      {/* Gallery selection in sidebar */}
      <div className="space-y-2 pt-4 border-t border-white/10">
        <p className="text-[7px] font-black text-[#C0C2B8]/40 uppercase tracking-widest">Select From Gallery</p>
        {gallery.filter(item => item.type === 'image').length === 0 ? (
          <p className="text-[8px] text-[#C0C2B8]/30 font-mono italic">No images in gallery yet</p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 max-h-[350px] overflow-y-auto custom-scrollbar pr-1">
            {gallery
              .filter(item => item.type === 'image')
              .map((item, idx) => (
                <button
                  key={item.id}
                  onClick={() => setInpaintImg(item.url)}
                  className={`relative aspect-[9/16] rounded-lg overflow-hidden border transition-all cursor-pointer ${
                    inpaintImg === item.url ? 'border-[#D5FF40]' : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <img src={resolveUrl(item.url)} alt={`gallery-${idx}`} className="w-full h-full object-cover" />
                  {inpaintImg === item.url && (
                    <div className="absolute inset-0 bg-[#D5FF40]/15 flex items-center justify-center">
                      <span className="text-[7px] bg-[#D5FF40] text-black font-black px-1 rounded uppercase tracking-wider scale-90">Active</span>
                    </div>
                  )}
                </button>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

