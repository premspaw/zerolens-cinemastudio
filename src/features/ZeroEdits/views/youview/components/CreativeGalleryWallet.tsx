"use client";

import React from "react";
import GalleryWalletHeader from "./GalleryWalletHeader";
import GalleryFolderDecks from "./GalleryFolderDecks";
import GalleryMediaStream from "./GalleryMediaStream";
import GallerySpotlightModal from "./GallerySpotlightModal";

export function CreativeGalleryWallet({ studio }: { studio: any }) {
  const {
    brain,
    cameraWallets = [],
    aiWallets = [],
    selectedWalletId = "all",
    setSelectedWalletId,
    galleryViewStyle = "wallets",
    setGalleryViewStyle,
    activeWalletFolder,
    walletFolders = [],
    enrichedGallery = [],
    galleryByDateGroups = [],
    isOrganizingGallery,
    organizeProgress = 0,
    organizeStatusText = "",
    handleOneClickOrganizeGallery,
    handlePickWebDirectory,
    isAdminMode,
    selectedSpotlightItem,
    setSelectedSpotlightItem,
    handleMoveItemToWallet,
    onSwitchToTab,
  } = studio;

  const aiMediaCount = aiWallets.reduce((acc: number, w: any) => acc + (w.items?.length || 0), 0);

  return (
    <div className="space-y-7 font-['Poppins',sans-serif]">
      {/* 1. Header Card with stats, view mode switcher, and re-sorting progress */}
      <GalleryWalletHeader
        userName={brain?.virtualYou?.userName || "You"}
        cameraWalletsCount={cameraWallets.length}
        aiMediaCount={aiMediaCount}
        galleryViewStyle={galleryViewStyle}
        setGalleryViewStyle={setGalleryViewStyle}
        handlePickWebDirectory={handlePickWebDirectory}
        handleOneClickOrganizeGallery={handleOneClickOrganizeGallery}
        isOrganizingGallery={Boolean(isOrganizingGallery)}
        organizeStatusText={organizeStatusText}
        organizeProgress={organizeProgress}
      />

      {/* 2. Folder Wallets Deck (Quick Filters, Camera Wallets, AI Wallets) */}
      <GalleryFolderDecks
        selectedWalletId={selectedWalletId}
        setSelectedWalletId={setSelectedWalletId}
        enrichedGallery={enrichedGallery}
        cameraWallets={cameraWallets}
        aiWallets={aiWallets}
      />

      {/* 3. Ultra-Clean Visual Media Stream (Wallets Shelf or Date Stream) */}
      <GalleryMediaStream
        galleryViewStyle={galleryViewStyle}
        selectedWalletId={selectedWalletId}
        walletFolders={walletFolders}
        cameraWallets={cameraWallets}
        aiWallets={aiWallets}
        activeWalletFolder={activeWalletFolder}
        isAdminMode={Boolean(isAdminMode)}
        galleryByDateGroups={galleryByDateGroups}
        setSelectedSpotlightItem={setSelectedSpotlightItem}
      />

      {/* 4. Lightbox Spotlight Modal */}
      <GallerySpotlightModal
        selectedSpotlightItem={selectedSpotlightItem}
        setSelectedSpotlightItem={setSelectedSpotlightItem}
        handleMoveItemToWallet={handleMoveItemToWallet}
        onSwitchToTab={onSwitchToTab}
      />
    </div>
  );
}
