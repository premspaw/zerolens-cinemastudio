import React from "react";
import { motion } from "framer-motion";
import { Camera, Cpu, X } from "lucide-react";

interface GalleryFolderDecksProps {
  selectedWalletId: string;
  setSelectedWalletId: (id: string) => void;
  enrichedGallery: any[];
  cameraWallets: any[];
  aiWallets: any[];
}

export default function GalleryFolderDecks({
  selectedWalletId,
  setSelectedWalletId,
  enrichedGallery,
  cameraWallets,
  aiWallets,
}: GalleryFolderDecksProps) {
  return (
    <div className="space-y-5 font-['Poppins',sans-serif]">
      {/* Quick Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedWalletId("all")}
            className={`px-3.5 py-1.5 rounded-full mono text-xs font-bold border transition cursor-pointer ${
              selectedWalletId === "all"
                ? "border-[#2A2E3D] bg-[#D5FF40] text-[#0A0B0E] shadow-[0_2px_8px_rgba(213,255,64,0.3)]"
                : "border-[#2A2E3D] bg-[#14161D] text-[#C0C2B8] hover:text-white hover:border-[#D5FF40]/60"
            }`}
          >
            All Wallets ({enrichedGallery.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedWalletId("only-camera")}
            className={`px-3.5 py-1.5 rounded-full mono text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
              selectedWalletId === "only-camera"
                ? "border-[#2A2E3D] bg-[#D5FF40] text-[#0A0B0E] shadow-[0_2px_8px_rgba(213,255,64,0.3)]"
                : "border-[#2A2E3D] bg-[#14161D] text-[#C0C2B8] hover:text-white hover:border-[#D5FF40]/60"
            }`}
          >
            <Camera size={12} className={selectedWalletId === "only-camera" ? "text-[#0A0B0E]" : "text-emerald-400"} />
            <span>
              Camera &amp; GPS ({enrichedGallery.filter((i) => !i.isAiGenerated).length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedWalletId("only-ai")}
            className={`px-3.5 py-1.5 rounded-full mono text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
              selectedWalletId === "only-ai"
                ? "border-[#2A2E3D] bg-[#D5FF40] text-[#0A0B0E] shadow-[0_2px_8px_rgba(213,255,64,0.3)]"
                : "border-[#2A2E3D] bg-[#14161D] text-[#C0C2B8] hover:text-white hover:border-[#D5FF40]/60"
            }`}
          >
            <Cpu size={12} className={selectedWalletId === "only-ai" ? "text-[#0A0B0E]" : "text-[#D5FF40]"} />
            <span>
              AI Images &amp; Videos ({enrichedGallery.filter((i) => i.isAiGenerated).length})
            </span>
          </button>
        </div>

        {selectedWalletId !== "all" && (
          <button
            type="button"
            onClick={() => setSelectedWalletId("all")}
            className="mono text-xs font-bold text-[#D5FF40] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <X size={13} />
            <span>Show All Folder Wallets</span>
          </button>
        )}
      </div>

      {/* ROW A: REAL CAMERA, TRAVEL PLACES (Gokarna, Kyoto...), PORTRAITS, FAMILY & OFFICE WALLETS */}
      <div>
        <div className="flex items-center gap-2 mb-2.5 px-1">
          <Camera size={13} className="text-emerald-400" />
          <span className="mono text-[11px] font-bold uppercase tracking-wider text-[#C0C2B8]">
            Camera &amp; Location Wallets (Travel • Place, Portraits, Family, Office)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
          {cameraWallets.map((wallet) => {
            const isSelected = selectedWalletId === wallet.folderId;
            const thumbs = wallet.items.slice(0, 4);

            return (
              <motion.button
                key={wallet.folderId}
                type="button"
                whileHover={{ y: -3 }}
                onClick={() =>
                  setSelectedWalletId(isSelected ? "all" : wallet.folderId)
                }
                className={`group text-left rounded-2xl border p-2.5 transition cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? "border-[#D5FF40] bg-[#14161D] text-white shadow-[0_4px_16px_rgba(213,255,64,0.2)]"
                    : "border-[#2A2E3D] bg-[#14161D] hover:border-[#2A2E3D]/80 hover:bg-[#1A1D27] text-white"
                }`}
              >
                {/* Folder Wallet Tab Top */}
                <div className="flex items-center justify-between gap-1.5 mb-2">
                  <span
                    className={`px-2 py-0.5 rounded-md mono text-[9.5px] font-bold uppercase truncate ${
                      isSelected
                        ? "bg-[#D5FF40] text-[#0A0B0E]"
                        : "bg-[#0C0C0E] text-[#D5FF40] border border-[#2A2E3D]"
                    }`}
                  >
                    {wallet.folderType === "travel_place"
                      ? "GPS Place"
                      : wallet.folderType === "portraits"
                      ? "Portraits"
                      : wallet.folderType === "family"
                      ? "Family"
                      : "Office"}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full mono text-[10px] font-bold ${
                      isSelected
                        ? "bg-[#D5FF40]/20 text-[#D5FF40] border border-[#D5FF40]/30"
                        : "bg-[#0C0C0E] border border-[#2A2E3D] text-[#C0C2B8]"
                    }`}
                  >
                    {wallet.items.length}
                  </span>
                </div>

                {/* 2x2 Mini Photo Wallet Preview */}
                <div className="grid grid-cols-2 gap-1 rounded-xl overflow-hidden bg-[#0C0C0E] aspect-[4/3] mb-2 border border-[#2A2E3D]">
                  {[0, 1, 2, 3].map((slot) => {
                    const media = thumbs[slot] || thumbs[0];
                    return media ? (
                      <div
                        key={slot}
                        className="relative w-full h-full bg-[#0C0C0E] overflow-hidden"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={media.url}
                          alt={media.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      </div>
                    ) : (
                      <div
                        key={slot}
                        className="w-full h-full bg-[#14161D]"
                      />
                    );
                  })}
                </div>

                {/* Compact Folder Title */}
                <div>
                  <div className="font-bold text-sm leading-tight truncate text-white">
                    {wallet.folderTitle}
                  </div>
                  <div
                    className="mono text-[9.5px] truncate mt-0.5 text-[#C0C2B8] border-l-2 border-[#D5FF40] pl-1.5"
                  >
                    {wallet.folderSubtitle}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* ROW B: STRICTLY SEPARATED AI-CREATED IMAGES & AI VIDEOS WALLETS */}
      {aiWallets.length > 0 && (
        <div className="pt-1">
          <div className="flex items-center gap-2 mb-2.5 px-1">
            <Cpu size={13} className="text-[#D5FF40]" />
            <span className="mono text-[11px] font-bold uppercase tracking-wider text-[#D5FF40]">
              Separated AI Media Wallets (AI-Created Images &amp; AI Videos Kept Separate)
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {aiWallets.map((wallet) => {
              const isSelected = selectedWalletId === wallet.folderId;
              const thumbs = wallet.items.slice(0, 4);

              return (
                <motion.button
                  key={wallet.folderId}
                  type="button"
                  whileHover={{ y: -3 }}
                  onClick={() =>
                    setSelectedWalletId(isSelected ? "all" : wallet.folderId)
                  }
                  className={`group text-left rounded-2xl border p-2.5 transition cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? "border-[#D5FF40] bg-[#14161D] text-white shadow-[0_4px_16px_rgba(213,255,64,0.2)]"
                      : "border-[#2A2E3D] bg-[#14161D] hover:border-[#2A2E3D]/80 hover:bg-[#1A1D27] text-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-2">
                    <span
                      className={`px-2 py-0.5 rounded-md mono text-[9.5px] font-bold uppercase ${
                        isSelected
                          ? "bg-[#D5FF40] text-[#0A0B0E]"
                          : "bg-[#0C0C0E] text-[#D5FF40] border border-[#2A2E3D]"
                      }`}
                    >
                      {wallet.folderType === "ai_videos"
                        ? "AI Videos"
                        : "AI Images"}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full mono text-[10px] font-bold ${
                        isSelected
                          ? "bg-[#D5FF40]/20 text-[#D5FF40] border border-[#D5FF40]/30"
                          : "bg-[#0C0C0E] border border-[#2A2E3D] text-[#C0C2B8]"
                      }`}
                    >
                      {wallet.items.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1 rounded-xl overflow-hidden bg-[#0C0C0E] aspect-[4/3] mb-2 border border-[#2A2E3D]">
                    {[0, 1, 2, 3].map((slot) => {
                      const media = thumbs[slot] || thumbs[0];
                      return media ? (
                        <div
                          key={slot}
                          className="relative w-full h-full bg-[#0C0C0E] overflow-hidden"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={media.url}
                            alt={media.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        </div>
                      ) : (
                        <div
                          key={slot}
                          className="w-full h-full bg-[#14161D]"
                        />
                      );
                    })}
                  </div>

                  <div>
                    <div className="font-bold text-sm leading-tight truncate text-white">
                      {wallet.folderTitle}
                    </div>
                    <div
                      className="mono text-[9.5px] truncate mt-0.5 text-[#C0C2B8] border-l-2 border-[#D5FF40] pl-1.5"
                    >
                      {wallet.folderSubtitle}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

