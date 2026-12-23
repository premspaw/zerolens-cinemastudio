import React from 'react';
import { X } from 'lucide-react';
import { resolveUrl, resolveThumbnailUrl } from '../../../config/apiConfig';
import { ProgressiveImage } from '../../common/ProgressiveImage';

export function AssetLightboxModal({ item, onClose }) {
  if (!item) return null;
  const resolvedUrl = item.url.startsWith('http') || item.url.startsWith('data:') || item.url.startsWith('blob:') ? item.url : resolveUrl(item.url);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-4 font-sans" onClick={onClose}>
      <button 
        onClick={onClose}
        className="absolute top-4 right-4 p-2 bg-[#0C0C0E] hover:bg-white/10 border border-white/10 rounded-full text-white transition-all z-50 cursor-pointer"
      >
        <X size={20} />
      </button>
      <div className="relative max-w-full max-h-full flex flex-col items-center justify-center animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
        {item.type === 'video' ? (
          <video 
            src={resolvedUrl}
            controls
            autoPlay
            className="max-w-[95vw] max-h-[85vh] rounded-lg shadow-2xl object-contain border border-white/10"
          />
        ) : (
          <ProgressiveImage
            previewSrc={resolveThumbnailUrl(item.url, { width: 480, quality: 76 })}
            fullSrc={resolvedUrl}
            alt="asset-preview"
            imgClassName="max-w-[95vw] max-h-[85vh] rounded-lg shadow-2xl object-contain border border-white/10"
          />
        )}
        {item.prompt && (
          <div className="mt-4 max-w-2xl text-center bg-[#0C0C0E]/80 border border-white/10 rounded-xl px-4 py-3">
            <p className="text-[10px] text-[#C0C2B8]/60 font-mono uppercase tracking-widest mb-1">Generated Prompt</p>
            <p className="text-xs text-white/90 font-mono leading-relaxed">{item.prompt}</p>
          </div>
        )}
      </div>
    </div>
  );
}

