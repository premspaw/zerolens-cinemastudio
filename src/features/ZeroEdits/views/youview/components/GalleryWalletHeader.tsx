import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FolderOpen, LayoutGrid, Calendar, Upload, RefreshCw } from "lucide-react";

interface GalleryWalletHeaderProps {
  userName: string;
  cameraWalletsCount: number;
  aiMediaCount: number;
  galleryViewStyle: "wallets" | "dateStream";
  setGalleryViewStyle: (style: "wallets" | "dateStream") => void;
  handlePickWebDirectory: () => void;
  handleOneClickOrganizeGallery: () => void;
  isOrganizingGallery: boolean;
  organizeStatusText: string;
  organizeProgress: number;
}

export default function GalleryWalletHeader({
  userName,
  cameraWalletsCount,
  aiMediaCount,
  galleryViewStyle,
  setGalleryViewStyle,
  handlePickWebDirectory,
  handleOneClickOrganizeGallery,
  isOrganizingGallery,
  organizeStatusText,
  organizeProgress,
}: GalleryWalletHeaderProps) {
  return (
    <div className="rounded-3xl border border-[#2A2E3D] bg-[#14161D] text-white px-5 py-4 sm:px-6 sm:py-5 shadow-[0_4px_24px_rgba(0,0,0,0.5)] font-['Poppins',sans-serif]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0C0C0E] border border-[#2A2E3D] flex items-center justify-center shrink-0 text-[#D5FF40]">
            <FolderOpen size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono text-[10px] font-bold uppercase tracking-wider text-[#D5FF40]">
                Creative Gallery Wallet • EXIF &amp; Metadata Sorted
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] text-[#C0C2B8] mono text-[10px] font-bold">
                {cameraWalletsCount} Camera Folders
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#D5FF40]/10 border border-[#D5FF40]/30 text-[#D5FF40] mono text-[10px] font-bold">
                {aiMediaCount} AI Media Separated
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5">
              {userName}&apos;s Creative Gallery Wallet
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex p-1 rounded-2xl bg-[#0C0C0E] border border-[#2A2E3D]">
            <button
              type="button"
              onClick={() => setGalleryViewStyle("wallets")}
              className={`px-3.5 py-1.5 rounded-xl mono text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                galleryViewStyle === "wallets"
                  ? "bg-[#D5FF40] text-[#0A0B0E]"
                  : "text-[#C0C2B8] hover:text-white"
              }`}
            >
              <LayoutGrid size={13} />
              <span>Folder Wallets</span>
            </button>
            <button
              type="button"
              onClick={() => setGalleryViewStyle("dateStream")}
              className={`px-3.5 py-1.5 rounded-xl mono text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                galleryViewStyle === "dateStream"
                  ? "bg-[#D5FF40] text-[#0A0B0E]"
                  : "text-[#C0C2B8] hover:text-white"
              }`}
            >
              <Calendar size={13} />
              <span>By Date</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handlePickWebDirectory}
            className="px-3.5 py-2 rounded-2xl border border-[#2A2E3D] bg-[#0C0C0E] hover:border-[#D5FF40] text-white mono text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Upload size={13} className="text-[#D5FF40]" />
            <span>Add Folder</span>
          </button>

          <button
            type="button"
            onClick={handleOneClickOrganizeGallery}
            className="px-3.5 py-2 rounded-2xl border border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] mono text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer shadow-[0_4px_16px_rgba(0,0,0,0.4)]"
          >
            <RefreshCw
              size={13}
              className={isOrganizingGallery ? "animate-spin" : ""}
            />
            <span>Re-Sort Metadata</span>
          </button>
        </div>
      </div>

      {/* Progress bar when sorting EXIF/GPS/AI metadata */}
      <AnimatePresence>
        {isOrganizingGallery && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3.5 pt-3 border-t border-[#2A2E3D]"
          >
            <div className="flex items-center justify-between text-xs font-bold text-[#D5FF40] mb-1">
              <span>{organizeStatusText}</span>
              <span>{organizeProgress}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] overflow-hidden">
              <motion.div
                initial={{ width: "0%" }}
                animate={{ width: `${organizeProgress}%` }}
                className="h-full bg-[#D5FF40]"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

