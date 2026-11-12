import React from "react";
import { motion } from "framer-motion";
import { FolderOpen, Cpu, MapPin, Play } from "lucide-react";

interface GalleryMediaStreamProps {
  galleryViewStyle: "wallets" | "dateStream";
  selectedWalletId: string;
  walletFolders: any[];
  cameraWallets: any[];
  aiWallets: any[];
  activeWalletFolder: any;
  isAdminMode: boolean;
  galleryByDateGroups: any[];
  setSelectedSpotlightItem: (item: any) => void;
}

export default function GalleryMediaStream({
  galleryViewStyle,
  selectedWalletId,
  walletFolders,
  cameraWallets,
  aiWallets,
  activeWalletFolder,
  isAdminMode,
  galleryByDateGroups,
  setSelectedSpotlightItem,
}: GalleryMediaStreamProps) {
  if (galleryViewStyle === "wallets") {
    const foldersToRender =
      selectedWalletId === "all"
        ? walletFolders
        : selectedWalletId === "only-camera"
        ? cameraWallets
        : selectedWalletId === "only-ai"
        ? aiWallets
        : activeWalletFolder
        ? [activeWalletFolder]
        : walletFolders;

    return (
      <div className="space-y-6 font-['Poppins',sans-serif]">
        {foldersToRender.map((folder: any) => (
          <div
            key={folder.folderId}
            className="rounded-3xl border border-[#2A2E3D] bg-[#14161D] p-4 sm:p-5 shadow-[0_4px_24px_rgba(0,0,0,0.5)]"
          >
            {/* Folder Shelf Header */}
            <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[#2A2E3D]">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-8 h-8 rounded-xl border border-[#2A2E3D] flex items-center justify-center ${
                    folder.isAiGenerated
                      ? "bg-[#D5FF40]/10 text-[#D5FF40]"
                      : "bg-[#0C0C0E] text-[#D5FF40]"
                  }`}
                >
                  {folder.isAiGenerated ? (
                    <Cpu size={14} />
                  ) : (
                    <FolderOpen size={14} />
                  )}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg sm:text-xl font-bold text-white">
                      {folder.folderTitle}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] mono text-[10px] font-bold text-[#C0C2B8]">
                      {folder.items.length}
                    </span>
                  </div>
                  <p className="mono text-[10px] text-[#C0C2B8]">
                    {folder.folderSubtitle}
                  </p>
                </div>
              </div>

              {isAdminMode && folder.items[0] && (
                <code className="mono text-[10px] font-bold px-2.5 py-1 rounded-lg bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40]">
                  {`{{${folder.items[0].matchedVariable}}}`}
                </code>
              )}
            </div>

            {/* Pure Visual Photo Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
              {folder.items.map((item: any) => (
                <motion.div
                  key={item.id}
                  layout
                  whileHover={{ scale: 1.02, y: -2 }}
                  onClick={() => setSelectedSpotlightItem(item)}
                  className="group relative aspect-[4/5] rounded-2xl border border-[#2A2E3D] overflow-hidden bg-[#0C0C0E] shadow-[0_4px_16px_rgba(0,0,0,0.5)] cursor-pointer hover:border-[#D5FF40]/60 transition"
                >
                  {item.mediaType === "video" &&
                  item.url?.startsWith("blob:") ? (
                    <video
                      src={item.url}
                      muted
                      loop
                      playsInline
                      onMouseOver={(e) => e.currentTarget.play().catch(() => {})}
                      onMouseOut={(e) => e.currentTarget.pause()}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.url}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                  )}

                  {/* Top-Right Badge */}
                  <div className="absolute top-2 right-2 flex items-center gap-1">
                    {item.mediaType === "video" && (
                      <span className="w-6 h-6 rounded-full bg-black/80 text-white flex items-center justify-center">
                        <Play size={10} fill="white" />
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full mono text-[9px] font-bold backdrop-blur-xs border ${
                        item.isAiGenerated
                          ? "bg-[#D5FF40]/20 text-[#D5FF40] border-[#D5FF40]/40"
                          : "bg-black/75 text-white border-[#2A2E3D]"
                      }`}
                    >
                      {item.cameraOrAiBadge ||
                        (item.isAiGenerated ? "AI" : "Camera")}
                    </span>
                  </div>

                  {/* Bottom Glass Pill */}
                  <div className="absolute inset-x-2 bottom-2 px-2.5 py-1.5 rounded-xl bg-black/80 backdrop-blur-md text-white border border-[#2A2E3D]/50 flex items-center justify-between gap-1.5">
                    <span className="mono text-[10px] font-semibold truncate flex items-center gap-1">
                      <MapPin
                        size={10}
                        className="text-[#D5FF40] shrink-0"
                      />
                      <span className="truncate">{item.location}</span>
                    </span>
                    <span className="mono text-[9.5px] text-[#D5FF40] font-bold shrink-0">
                      {item.displayDate}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Chronological Date Stream
  return (
    <div className="space-y-5 font-['Poppins',sans-serif]">
      {galleryByDateGroups.map((group: any) => (
        <div
          key={group.date}
          className="rounded-3xl border border-[#2A2E3D] bg-[#14161D] p-4 sm:p-5 shadow-[0_4px_24px_rgba(0,0,0,0.5)]"
        >
          <div className="flex items-center justify-between pb-3 mb-3.5 border-b border-[#2A2E3D]">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-xl border border-[#2A2E3D] bg-[#0C0C0E] text-[#D5FF40] mono text-xs font-bold">
                {group.displayDate}
              </span>
              <span className="mono text-xs text-[#C0C2B8]">
                {group.items.length} file(s)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {group.items.map((item: any) => (
              <div
                key={item.id}
                onClick={() => setSelectedSpotlightItem(item)}
                className="group relative aspect-[4/5] rounded-2xl border border-[#2A2E3D] overflow-hidden bg-[#0C0C0E] shadow-[0_4px_16px_rgba(0,0,0,0.5)] cursor-pointer hover:border-[#D5FF40]/60 transition"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/80 text-[#D5FF40] mono text-[9px] font-bold border border-[#2A2E3D]">
                  {item.folderTitle}
                </span>
                <div className="absolute inset-x-2 bottom-2 px-2.5 py-1 rounded-xl bg-black/80 text-white mono text-[10px] truncate border border-[#2A2E3D]/50">
                  {item.location}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

