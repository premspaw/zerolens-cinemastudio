// CarouselStudio.jsx — Dual engine: HTML Render OR GPT Image 2

import React from 'react';
import { useCarouselStudio } from '../carousel/hooks/useCarouselStudio';
import { CarouselHeader } from '../carousel/components/CarouselHeader';
import { CarouselChatSidebar } from '../carousel/components/CarouselChatSidebar';
import { CarouselPreviewPanel } from '../carousel/components/CarouselPreviewPanel';
import { CarouselEmptyTemplates } from '../carousel/components/CarouselEmptyTemplates';

export default function CarouselStudio({ userId }) {
  const studio = useCarouselStudio({ userId });
  const { hasImages, carouselData } = studio;

  return (
    <div className="h-full w-full flex flex-col bg-[#0C0C0E] text-white overflow-hidden relative font-sans">
      {/* Header Bar with Category Filters */}
      <CarouselHeader studio={studio} />

      {/* Main Studio Body: Left (Chat & Art Direction Controls) & Right (Phone Preview / Templates) */}
      <div className="flex-1 flex overflow-hidden">
        <CarouselChatSidebar studio={studio} />

        <div className="flex-1 flex flex-col bg-[#050507] overflow-hidden">
          {((hasImages || (studio.isGenerating && studio.gptQueue?.length > 0)) && carouselData) || studio.isThinking || studio.isGenerating || studio.selectedType ? (
            <CarouselPreviewPanel studio={studio} />
          ) : (
            <CarouselEmptyTemplates studio={studio} />
          )}
        </div>
      </div>
    </div>
  );
}
