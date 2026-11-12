"use client";

import React from "react";
import { useYouViewStudio } from "./youview/hooks/useYouViewStudio";
import { type YouViewProps } from "./youview/youViewConstants";
import { YouViewHeader } from "./youview/components/YouViewHeader";
import { MemoryStreamColumn } from "./youview/components/MemoryStreamColumn";
import { VoiceChatColumn } from "./youview/components/VoiceChatColumn";
import { NarrativeSeedColumn } from "./youview/components/NarrativeSeedColumn";
import { PersonalWorldModel } from "./youview/components/PersonalWorldModel";
import { CreativeGalleryWallet } from "./youview/components/CreativeGalleryWallet";
import { CloudSyncDock } from "./youview/components/CloudSyncDock";

export default function YouView(props: YouViewProps) {
  const studio = useYouViewStudio(props);
  const {
    fileInputRef,
    folderInputRef,
    handleFilesSelected,
    activeSubTab
  } = studio;

  return (
    <div className="mx-auto w-full max-w-[1760px] min-h-[calc(100vh-60px)] px-1 pb-16 pt-[5px] sm:px-2 sm:pb-20 sm:pt-[5px] animate-fade-in font-sans">
      {/* Hidden File Input & Complete Folder Input (webkitdirectory) */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => handleFilesSelected(e.target.files)}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: "", directory: "" } as any)}
        className="hidden"
        onChange={(e) => handleFilesSelected(e.target.files)}
      />

      {/* Sub-tab Switcher: personalize (Voice/Brain/Studio) vs gallery (Creative Wallet) */}
      {activeSubTab === "personalize" ? (
        <div className="space-y-7">
          <div className="overflow-hidden rounded-[28px] border border-[#e5ddd1] bg-[#fffdfa] shadow-[0_18px_55px_rgba(54,42,28,0.06)]">
            {/* Header Persona Bar */}
            <YouViewHeader studio={studio} />

            {/* 3-Column Interactive Studio Container */}
            <div className="grid min-h-[680px] grid-cols-1 divide-y divide-[#eee7dd] lg:grid-cols-[280px_minmax(300px,1fr)_310px] xl:grid-cols-[320px_minmax(380px,1fr)_360px] 2xl:grid-cols-[330px_minmax(480px,1fr)_380px] lg:divide-x lg:divide-y-0">
              {/* Column 1: Colorful Differentiated Memory Stream */}
              <MemoryStreamColumn studio={studio} />

              {/* Column 2: Voice & WhatsApp Note Capture Center */}
              <VoiceChatColumn studio={studio} />

              {/* Column 3: Zee's conversational reply & storytelling hook preview */}
              <NarrativeSeedColumn studio={studio} />
            </div>
          </div>

          {/* Personal World Model & Life Story Pillars */}
          <PersonalWorldModel studio={studio} />
        </div>
      ) : (
        <div className="space-y-7">
          {/* Creative Gallery Wallet Deck */}
          <CreativeGalleryWallet studio={studio} />

          {/* Bottom Connection Dock: Laptop / Apple Photos / Google Drive */}
          <CloudSyncDock studio={studio} />
        </div>
      )}
    </div>
  );
}
