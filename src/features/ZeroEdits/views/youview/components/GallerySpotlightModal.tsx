import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowRight } from "lucide-react";

interface GallerySpotlightModalProps {
  selectedSpotlightItem: any;
  setSelectedSpotlightItem: (item: any) => void;
  handleMoveItemToWallet: (itemId: string, preset: any) => void;
  onSwitchToTab?: (tab: string) => void;
}

const PRESET_WALLETS = [
  {
    folderId: "folder-travel-gokarna",
    folderTitle: "Travel • Gokarna",
    folderSubtitle: "GPS Location • Gokarna",
    folderType: "travel_place",
    isAiGenerated: false,
    cameraOrAiBadge: "GPS • Gokarna",
    category: "travel",
  },
  {
    folderId: "folder-portraits",
    folderTitle: "Portraits & Camera",
    folderSubtitle: "Mobile Camera & Portraits",
    folderType: "portraits",
    isAiGenerated: false,
    cameraOrAiBadge: "Camera Portrait",
    category: "personal",
  },
  {
    folderId: "folder-family",
    folderTitle: "Family & Bonds",
    folderSubtitle: "Home & Inner Circle",
    folderType: "family",
    isAiGenerated: false,
    cameraOrAiBadge: "Family Album",
    category: "family",
  },
  {
    folderId: "folder-workplace",
    folderTitle: "Office & Workplace",
    folderSubtitle: "Studio Desk & Builds",
    folderType: "workplace",
    isAiGenerated: false,
    cameraOrAiBadge: "Office Camera",
    category: "work",
  },
  {
    folderId: "folder-ai-images",
    folderTitle: "AI-Created Images",
    folderSubtitle: "Separated Synthetic Art",
    folderType: "ai_images",
    isAiGenerated: true,
    cameraOrAiBadge: "AI Image",
    category: "work",
  },
  {
    folderId: "folder-ai-videos",
    folderTitle: "AI Videos & Motion",
    folderSubtitle: "Separated AI Video Clips",
    folderType: "ai_videos",
    isAiGenerated: true,
    cameraOrAiBadge: "AI Video",
    category: "work",
  },
];

export default function GallerySpotlightModal({
  selectedSpotlightItem,
  setSelectedSpotlightItem,
  handleMoveItemToWallet,
  onSwitchToTab,
}: GallerySpotlightModalProps) {
  return (
    <AnimatePresence>
      {selectedSpotlightItem && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setSelectedSpotlightItem(null)}
          className="fixed inset-0 z-50 bg-[#0C0C0E]/85 backdrop-blur-md flex items-center justify-center p-4 font-['Poppins',sans-serif]"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full rounded-3xl border border-[#2A2E3D] bg-[#14161D] overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.8)] grid grid-cols-1 md:grid-cols-12"
          >
            <div className="md:col-span-7 bg-[#0C0C0E] relative min-h-[280px] sm:min-h-[380px] flex items-center justify-center">
              {selectedSpotlightItem.mediaType === "video" &&
              selectedSpotlightItem.url?.startsWith("blob:") ? (
                <video
                  src={selectedSpotlightItem.url}
                  controls
                  autoPlay
                  className="max-h-[440px] w-full object-contain"
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={selectedSpotlightItem.url}
                  alt={selectedSpotlightItem.title}
                  className="max-h-[440px] w-full object-cover"
                />
              )}
            </div>

            <div className="md:col-span-5 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="px-2.5 py-1 rounded-full bg-[#0C0C0E] border border-[#2A2E3D] text-[#D5FF40] mono text-[10px] font-bold">
                    {selectedSpotlightItem.folderTitle || "Folder Wallet"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSpotlightItem(null)}
                    className="w-7 h-7 rounded-full border border-[#2A2E3D] bg-[#0C0C0E] text-[#C0C2B8] hover:text-white flex items-center justify-center hover:border-[#D5FF40] transition cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>

                <h3 className="text-xl font-bold text-white mb-1">
                  {selectedSpotlightItem.title}
                </h3>
                <div className="mono text-[11px] text-[#C0C2B8] mb-4 flex items-center gap-2">
                  <span>{selectedSpotlightItem.location}</span>
                  <span>•</span>
                  <span>{selectedSpotlightItem.displayDate}</span>
                </div>

                {/* Move to Another Folder Wallet */}
                <div className="mb-4">
                  <div className="mono text-[10px] font-bold uppercase text-[#C0C2B8] mb-1.5">
                    Move to Folder Wallet:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_WALLETS.map((preset) => (
                      <button
                        key={preset.folderId}
                        type="button"
                        onClick={() =>
                          handleMoveItemToWallet(
                            selectedSpotlightItem.id,
                            preset
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg mono text-[10px] font-bold border transition cursor-pointer ${
                          selectedSpotlightItem.folderId === preset.folderId
                            ? "border-[#D5FF40] bg-[#D5FF40] text-[#0A0B0E]"
                            : "border-[#2A2E3D] bg-[#0C0C0E] text-[#C0C2B8] hover:text-white hover:border-[#D5FF40]/60"
                        }`}
                      >
                        {preset.folderTitle}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedSpotlightItem(null);
                  if (onSwitchToTab) onSwitchToTab("script");
                }}
                className="w-full py-2.5 px-4 rounded-xl border border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] mono text-xs font-bold flex items-center justify-center gap-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.4)] cursor-pointer transition active:scale-95"
              >
                <span>Use in Personalized Script</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

