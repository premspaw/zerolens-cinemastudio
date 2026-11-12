import React from 'react';
import { Camera, X } from 'lucide-react';
import { resolveUrl } from '../../../../config/apiConfig';
import { fileToBase64 } from '../../utils/imageUtils';

interface SplitSceneRefImagesProps {
  refImages: string[];
  onRemoveRefImage: (refUrl: string) => void;
  onAddRefImage: (dataUrl: string) => void;
}

export default function SplitSceneRefImages({
  refImages,
  onRemoveRefImage,
  onAddRefImage,
}: SplitSceneRefImagesProps) {
  const tagBadge = '@image4';

  return (
    <div className="flex items-center gap-1.5 flex-wrap shrink-0 font-['Poppins',sans-serif]">
      {refImages.slice(0, 1).map((refUrl) => {
        return (
          <div
            key={refUrl}
            className="relative group/att bg-[#111113] border border-[#D5FF40]/30 rounded-lg p-0.5 shrink-0 shadow-md flex flex-col items-center"
          >
            <img
              src={resolveUrl(refUrl)}
              alt="Scene-specific reference image 4"
              className="w-9 h-9 rounded-md object-cover border border-white/10 shadow shrink-0"
            />
            <span className="mt-0.5 text-[5px] font-mono font-bold text-[#D5FF40] bg-black/80 px-1 py-0.5 rounded border border-[#D5FF40]/30 leading-none">
              {tagBadge}
            </span>
            <button
              type="button"
              onClick={() => onRemoveRefImage(refUrl)}
              className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center hover:bg-red-600 transition-all shadow-lg cursor-pointer shrink-0 opacity-0 group-hover/att:opacity-100 border border-black/20 z-20"
            title={`Remove ${tagBadge}`}
            >
              <X size={7} className="text-white" />
            </button>
          </div>
        );
      })}

      {/* Add Ref slot — Upload file */}
      {refImages.length < 1 && (
        <label className="flex items-center justify-center gap-1.5 px-2 h-8 bg-cyan-300/10 border border-dashed border-cyan-200/40 hover:border-cyan-100 hover:bg-cyan-200/20 rounded-lg cursor-pointer transition-all text-center group">
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const base64 = await fileToBase64(file);
                const dataUrl = `data:${file.type};base64,${base64}`;
                onAddRefImage(dataUrl);
              } catch (err) {
                console.error('Failed to encode image reference:', err);
              }
            }}
          />
          <Camera size={12} className="text-cyan-100 group-hover:text-white transition-colors" />
          <span className="text-[8px] font-black uppercase tracking-wider text-cyan-50 group-hover:text-white">Add Image 4</span>
          <span className="text-[7px] font-mono text-cyan-100/75 uppercase tracking-tighter leading-none">{tagBadge}</span>
        </label>
      )}
    </div>
  );
}

