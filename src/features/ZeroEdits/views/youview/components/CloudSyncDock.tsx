"use client";

import React from "react";
import {
  Cloud,
  FolderOpen,
  Upload,
  Calendar,
  Sparkles,
  Check,
  Smartphone,
  Phone,
  MessageSquare,
  Link2,
  Image as ImageIcon,
  RefreshCw,
} from "lucide-react";

export function CloudSyncDock({ studio }: { studio: any }) {
  const {
    brain,
    isDraggingOverGallery,
    setIsDraggingOverGallery,
    handleFilesSelected,
    fileInputRef,
    folderInputRef,
    handlePickWebDirectory,
    connectingSourceId,
    handleConnectGallerySource,
    googleDriveUrlInput,
    setGoogleDriveUrlInput,
    handleSyncGoogleDriveLink,
    partnerEmailInput,
    setPartnerEmailInput,
    localFolderPathInput,
    setLocalFolderPathInput,
    waUserPhone,
    setWaUserPhone,
    setInputChannel,
    setActiveSubTab,
    setSyncSuccessMessage,
    syncSuccessMessage,
    syncErrorMessage,
    waSetup,
  } = studio;

  return (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOverGallery(true);
            }}
            onDragLeave={() => setIsDraggingOverGallery(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingOverGallery(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            className={`mt-8 rounded-3xl border-2 p-6 sm:p-7 transition shadow-[4px_4px_0px_#141414] ${
              isDraggingOverGallery
                ? "border-[#E4491B] bg-[#F6D9CC]/40"
                : "border-[#141414] bg-[#FAF8F3]"
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#141414] text-[#FFE17D] mono text-[10px] font-bold uppercase mb-1.5">
                  <Cloud size={12} />
                  <span>Bottom Vault Dock • Auto-Sorts by EXIF, GPS & AI Metadata</span>
                </div>
                <h3 className="serif text-2xl font-bold text-[#141414]">
                  Link Folder or Cloud Photos into {brain.virtualYou.userName}&apos;s Wallets
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handlePickWebDirectory}
                  className="px-4 py-2.5 rounded-2xl border-2 border-[#141414] bg-[#E4491B] hover:bg-[#C93D14] text-white mono text-xs font-bold flex items-center gap-2 shadow-[3px_3px_0px_#141414] transition cursor-pointer"
                >
                  <Upload size={14} />
                  <span>Link Complete Folder (EXIF & AI Auto-Sort)</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-2xl border-2 border-[#141414] bg-white hover:bg-[#F6D9CC] text-[#141414] mono text-xs font-bold flex items-center gap-2 shadow-[3px_3px_0px_#141414] transition cursor-pointer"
                >
                  <ImageIcon size={14} className="text-[#E4491B]" />
                  <span>Pick Photos / Videos</span>
                </button>
              </div>
            </div>

            {syncErrorMessage && (
              <div className="mb-4 p-3 rounded-2xl border-2 border-rose-600 bg-rose-50 text-rose-900 text-xs font-bold">
                ⚠️ {syncErrorMessage}
              </div>
            )}
            {syncSuccessMessage && (
              <div className="mb-4 p-3 rounded-2xl border-2 border-emerald-600 bg-emerald-50 text-emerald-900 text-xs font-bold">
                ✓ {syncSuccessMessage}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. REAL GOOGLE DRIVE LINK SYNC */}
              <div className="p-4 rounded-2xl border-2 border-[#141414] bg-white flex flex-col justify-between gap-3 shadow-[2px_2px_0px_#141414]">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-sm text-[#141414]">
                      1. Google Drive Link
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 mono text-[10px] font-bold">
                      Live Sync
                    </span>
                  </div>
                  <input
                    type="text"
                    value={googleDriveUrlInput}
                    onChange={(e) => setGoogleDriveUrlInput(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === "Enter" && handleSyncGoogleDriveLink()
                    }
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="w-full mt-1.5 px-3 py-2 rounded-xl border border-[#141414]/30 bg-[#FAF8F3] text-xs text-[#141414] placeholder:text-[#9A978E] focus:outline-none focus:border-[#E4491B]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    googleDriveUrlInput.trim()
                      ? handleSyncGoogleDriveLink()
                      : handleConnectGallerySource("google_drive")
                  }
                  className="w-full py-2 px-3 rounded-xl border-2 border-[#141414] bg-[#141414] hover:bg-[#E4491B] text-white mono text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw
                    size={12}
                    className={
                      connectingSourceId === "google_drive"
                        ? "animate-spin"
                        : ""
                    }
                  />
                  <span>Sync Drive Folder</span>
                </button>
              </div>

              {/* 2. WEB APP COMPLETE FOLDER LINKER */}
              <div className="p-4 rounded-2xl border-2 border-[#141414] bg-white flex flex-col justify-between gap-3 shadow-[2px_2px_0px_#141414]">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-sm text-[#141414]">
                      2. Local Folder (EXIF + AI Sort)
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F6D9CC] text-[#E4491B] mono text-[10px] font-bold">
                      0 Server Load
                    </span>
                  </div>
                  <p className="text-xs text-[#55534E]">
                    Reads camera EXIF, GPS places (Gokarna, Goa...) & separates AI-Created Images/Videos automatically.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handlePickWebDirectory}
                  className="w-full py-2 px-3 rounded-xl border-2 border-[#141414] bg-[#FAF8F3] hover:bg-[#141414] hover:text-white text-[#141414] mono text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Upload size={12} />
                  <span>Select Folder from Laptop</span>
                </button>
              </div>

              {/* 3. PARTNER EMAIL / GOOGLE PHOTOS LINK */}
              <div className="p-4 rounded-2xl border-2 border-[#141414] bg-white flex flex-col justify-between gap-3 shadow-[2px_2px_0px_#141414]">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-sm text-[#141414]">
                      3. Partner Photos Share
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 mono text-[10px] font-bold">
                      Partner Stream
                    </span>
                  </div>
                  <input
                    type="text"
                    value={localFolderPathInput}
                    onChange={(e) => setLocalFolderPathInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        if (localFolderPathInput.includes("http")) {
                          setGoogleDriveUrlInput(localFolderPathInput);
                          handleSyncGoogleDriveLink();
                        } else {
                          handleConnectGallerySource("apple_photos");
                        }
                      }
                    }}
                    placeholder="https://photos.app.goo.gl/... or Partner Email"
                    className="w-full mt-1.5 px-3 py-2 rounded-xl border border-[#141414]/30 bg-[#FAF8F3] text-xs text-[#141414] placeholder:text-[#9A978E] focus:outline-none focus:border-[#E4491B]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const val = localFolderPathInput.trim();
                    if (val.startsWith("http")) {
                      setGoogleDriveUrlInput(val);
                      setTimeout(() => handleSyncGoogleDriveLink(), 20);
                    } else {
                      handleConnectGallerySource("apple_photos");
                      if (val) {
                        setSyncSuccessMessage(
                          `Linked Partner Sharing (${val}) into your Creative Gallery Wallet!`
                        );
                        setLocalFolderPathInput("");
                      }
                    }
                  }}
                  className="w-full py-2 px-3 rounded-xl border-2 border-[#141414] bg-[#FAF8F3] hover:bg-[#141414] hover:text-white text-[#141414] mono text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw
                    size={12}
                    className={
                      connectingSourceId === "apple_photos"
                        ? "animate-spin"
                        : ""
                    }
                  />
                  <span>Sync Partner Stream</span>
                </button>
              </div>

              {/* 4. WHATSAPP CLOUD API INPUT CHANNEL (Connected directly inside the existing Connection Dock!) */}
              <div className="p-4 rounded-2xl border-2 border-[#141414] bg-gradient-to-br from-[#F0FDF4] via-white to-[#DCF8C6]/65 flex flex-col justify-between gap-3 shadow-[2px_2px_0px_#075E54]">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-sm text-[#141414] flex items-center gap-1.5">
                      <Smartphone size={14} className="text-[#075E54]" />
                      <span>4. WhatsApp Channel</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#DCF8C6] border border-[#25D366] text-[#075E54] mono text-[10px] font-bold">
                      {waSetup.configured ? "Webhook connected" : "Setup pending"}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={waUserPhone}
                    onChange={(e) => setWaUserPhone(e.target.value)}
                    placeholder="+91 98450 24110"
                    className="w-full mt-1.5 px-3 py-2 rounded-xl border border-[#075E54]/35 bg-white text-xs font-bold text-[#141414] placeholder:text-[#9A978E] focus:outline-none focus:border-[#075E54]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setInputChannel("whatsapp_channel");
                    setActiveSubTab("personalize");
                    setSyncSuccessMessage(
                      `WhatsApp inbox selected. Incoming stories are routed through ${waSetup.webhookUrl}.`
                    );
                  }}
                  className="w-full py-2 px-3 rounded-xl border-2 border-[#141414] bg-[#075E54] hover:bg-[#25D366] hover:text-[#141414] text-white mono text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Smartphone size={12} />
                  <span>Use WhatsApp Channel</span>
                </button>
              </div>
            </div>
          </div>
  );
}
