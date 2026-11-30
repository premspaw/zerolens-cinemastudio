import React from 'react';
import { UGCStickerGeneratingCard } from './UGCStickerGeneratingCard';

interface UGCProcessingOverlayProps {
  type: 'image' | 'video';
  message?: string;
}

const UGCProcessingOverlay = ({ type, message }: UGCProcessingOverlayProps) => {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xl p-4 overflow-hidden">
      <div className="relative w-full max-w-[270px] aspect-[9/16] rounded-3xl border border-[#D5FF40]/45 shadow-[0_24px_64px_rgba(0,0,0,0.75),0_0_32px_rgba(213,255,64,0.16)] overflow-hidden">
        <UGCStickerGeneratingCard type={type} progressMsg={message} />
      </div>
    </div>
  );
};

export default UGCProcessingOverlay;
