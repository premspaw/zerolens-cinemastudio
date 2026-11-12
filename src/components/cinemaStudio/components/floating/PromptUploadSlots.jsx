import React from 'react';
import { ImageIcon, Trash2, Loader2 } from 'lucide-react';
import { resolveUrl } from '../../../../config/apiConfig';

export default function PromptUploadSlots({
  activeTab,
  isOmni,
  omniTask,
  firstFramePreview,
  lastFramePreview,
  handleClearRef,
  setUploadTarget,
  fileInputRef,
  isUploading,
  uploadTarget,
}) {
  return (
    <div className="shrink-0 select-none font-['Poppins',sans-serif]">
      {activeTab === 'image' ? (
        <div className="flex flex-col items-center gap-1 p-1 bg-white/[0.02] border border-white/5 rounded-xl relative group">
          {firstFramePreview ? (
            <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-white/10 bg-zinc-900 group/slot shadow-lg">
              <img src={resolveUrl(firstFramePreview)} alt="Style Reference" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => handleClearRef('first')}
                className="absolute inset-0 bg-black/60 opacity-0 group-hover/slot:opacity-100 flex items-center justify-center transition-opacity text-red-400 cursor-pointer"
                title="Clear Style Reference"
              >
                <Trash2 size={11} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => { setUploadTarget('first'); setTimeout(() => fileInputRef.current?.click(), 50); }}
              disabled={isUploading}
              className="w-10 h-10 rounded-lg border-2 border-dashed border-white/10 hover:border-fuchsia-500/40 hover:bg-fuchsia-500/5 flex flex-col items-center justify-center gap-0.5 text-white/30 hover:text-fuchsia-400 transition-all active:scale-95 cursor-pointer"
              title="Upload Style Reference"
            >
              {isUploading ? (
                <Loader2 size={11} className="animate-spin text-fuchsia-400" />
              ) : (
                <>
                  <ImageIcon size={11} />
                  <span className="text-[5px] font-black uppercase tracking-wider">Style Ref</span>
                </>
              )}
            </button>
          )}
        </div>
      ) : (!isOmni || omniTask === 'image_to_video') ? (
        <div className="flex flex-col items-center justify-center gap-1 p-1 bg-black/40 border border-white/10 rounded-xl relative group shrink-0">
          {firstFramePreview ? (
            <div className="relative w-9 h-9 rounded-lg overflow-hidden border border-white/15 bg-zinc-950 group/slot shadow-md">
              <img src={resolveUrl(firstFramePreview)} alt="Start Frame" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => handleClearRef('first')}
                className="absolute inset-0 bg-black/60 opacity-0 group-hover/slot:opacity-100 flex items-center justify-center transition-opacity text-red-400 cursor-pointer"
                title="Clear Start Frame"
              >
                <Trash2 size={11} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => { setUploadTarget('first'); setTimeout(() => fileInputRef.current?.click(), 50); }}
              disabled={isUploading && uploadTarget === 'first'}
              className="w-9 h-9 rounded-lg border border-dashed border-white/15 hover:border-fuchsia-500/50 hover:bg-fuchsia-500/10 flex flex-col items-center justify-center gap-0 text-white/40 hover:text-fuchsia-400 transition-all active:scale-95 bg-white/[0.02] cursor-pointer"
              title="Upload Start Frame"
            >
              {isUploading && uploadTarget === 'first' ? (
                <Loader2 size={10} className="animate-spin text-fuchsia-400" />
              ) : (
                <>
                  <ImageIcon size={10} />
                  <span className="text-[5.5px] font-black uppercase tracking-wider">Start</span>
                </>
              )}
            </button>
          )}

          <div className="text-[7px] font-black text-fuchsia-400/50 select-none leading-none">↓</div>

          {lastFramePreview ? (
            <div className="relative w-9 h-9 rounded-lg overflow-hidden border border-white/15 bg-zinc-950 group/slot shadow-md">
              <img src={resolveUrl(lastFramePreview)} alt="End Frame" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => handleClearRef('last')}
                className="absolute inset-0 bg-black/60 opacity-0 group-hover/slot:opacity-100 flex items-center justify-center transition-opacity text-red-400 cursor-pointer"
                title="Clear End Frame"
              >
                <Trash2 size={11} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => { setUploadTarget('last'); setTimeout(() => fileInputRef.current?.click(), 50); }}
              disabled={isUploading && uploadTarget === 'last'}
              className="w-9 h-9 rounded-lg border border-dashed border-white/15 hover:border-fuchsia-500/50 hover:bg-fuchsia-500/10 flex flex-col items-center justify-center gap-0 text-white/40 hover:text-fuchsia-400 transition-all active:scale-95 bg-white/[0.02] cursor-pointer"
              title="Upload End Frame"
            >
              {isUploading && uploadTarget === 'last' ? (
                <Loader2 size={10} className="animate-spin text-fuchsia-400" />
              ) : (
                <>
                  <ImageIcon size={10} />
                  <span className="text-[5.5px] font-black uppercase tracking-wider">End</span>
                </>
              )}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

