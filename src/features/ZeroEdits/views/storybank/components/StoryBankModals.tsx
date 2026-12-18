"use client";

import { qrImage } from "../../../mobile-director/phoneLink";
import React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Camera,
  Square,
  Sparkles,
  QrCode,
  Check,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
} from "lucide-react";
import { type StoryBankStudio } from "../hooks/useStoryBankStudio";

export function StoryBankModals({ studio }: { studio: StoryBankStudio }) {
  const {
    toastMessage,
    isLaptopCameraOpen,
    handleCloseLaptopCamera,
    handleStartLaptopRecording,
    handleStopLaptopCamera,
    isLaptopRecording,
    laptopRecSec,
    laptopVideoRef,
    activeMemory,
    activeAngle,
    activeBeats,
    handleStartLaptopCamera,
    isLaptopCamActive,
    isRecordStageOpen,
    isTeleprompterPlaying,
    mobileRecordUrl,
    mobileStatus,
    pushSessionUpdate,
    setIsRecordStageOpen,
    setIsTeleprompterPlaying,
    setTeleprompterBeatIndex,
    targetLengthLabel,
    teleprompterBeatIndex,
    userName,
  } = studio as any;

  return (
    <>
      {(() => {
        const toastOverlay = (
          <div className="fixed top-[calc(env(safe-area-inset-top,0px)+12px)] inset-x-0 z-[100016] flex justify-center px-3 pointer-events-none">
            <AnimatePresence>
              {toastMessage && (
                <motion.div
                  role="status"
                  aria-live="polite"
                  initial={{ opacity: 0, y: -12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.96, transition: { duration: 0.16 } }}
                  className="pointer-events-auto inline-flex items-center gap-2 max-w-[min(92vw,340px)] px-3 py-1.5 rounded-full border border-[#00FF87]/45 bg-[#0E1119]/95 text-white text-[11px] font-medium shadow-[0_8px_24px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                >
                  <span className="w-4 h-4 rounded-full bg-[#00FF87]/15 text-[#00FF87] grid place-items-center shrink-0">
                    <Check size={10} />
                  </span>
                  <span className="font-mono text-[8.5px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-full border border-[#00FF87]/40 bg-[#00FF87]/15 text-[#00FF87] shrink-0 leading-none">
                    DONE
                  </span>
                  <span className="truncate">{toastMessage}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
        if (typeof document !== "undefined" && document.body) {
          return createPortal(toastOverlay, document.body);
        }
        return toastOverlay;
      })()}

      {/* =====================================================================
          FULL-LOOP TELEPROMPTER & MOBILE QR CAMERA RECORDING MODAL
         ===================================================================== */}
      <AnimatePresence>
        {isRecordStageOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="w-full max-w-[1180px] rounded-[28px] border border-[#EDE8E3] bg-[#FFFEFB] shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-4 bg-[#111111] text-white flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF6B35] animate-ping" />
                  <div>
                    <div className="mono text-[10px] uppercase text-[#FF6B35]">
                      Laptop Teleprompter + Mobile QR Camera Loop
                    </div>
                    <h3 className="serif text-xl text-white">
                      {activeMemory.title}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 rounded-full bg-[#14161D]/10 mono text-xs text-white">
                    {mobileStatus === "waiting_for_mobile"
                      ? "📱 Scan QR with Phone or Record on Laptop"
                      : mobileStatus === "mobile_connected"
                      ? "🟢 Phone Connected!"
                      : mobileStatus === "recording"
                      ? "🔴 Recording Live on Phone..."
                      : "✅ Video Received!"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isLaptopRecording) handleStopLaptopCamera();
                      setIsRecordStageOpen(false);
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#14161D]/15 hover:bg-[#14161D]/25 text-white mono text-xs cursor-pointer"
                  >
                    Close ✕
                  </button>
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-7 rounded-[24px] bg-[#111111] text-white p-6 flex flex-col justify-between min-h-[420px] relative overflow-hidden">
                  {isLaptopCamActive && (
                    <video
                      ref={laptopVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
                    />
                  )}

                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-3">
                      <span className="mono text-xs text-[#FF6B35] uppercase">
                        Beat {teleprompterBeatIndex + 1} of {activeBeats.length}{" "}
                        • {activeBeats[teleprompterBeatIndex]?.label}
                      </span>
                      <div className="flex items-center gap-2">
                        <button data-zl-action="play"
                          type="button"
                          onClick={() => {
                            const nextPlay = !isTeleprompterPlaying;
                            setIsTeleprompterPlaying(nextPlay);
                            pushSessionUpdate(teleprompterBeatIndex, nextPlay);
                          }}
                          className="px-3 py-1 rounded-full bg-[#14161D]/15 text-white mono text-xs flex items-center gap-1 cursor-pointer"
                        >
                          {isTeleprompterPlaying ? (
                            <>
                              <Pause size={12} /> Pause
                            </>
                          ) : (
                            <>
                              <Play size={12} /> Play
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTeleprompterBeatIndex(0);
                            setIsTeleprompterPlaying(true);
                            pushSessionUpdate(0, true);
                          }}
                          className="px-2.5 py-1 rounded-full bg-[#14161D]/10 text-white mono text-xs cursor-pointer"
                        >
                          <RotateCcw size={12} />
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-2 w-full">
                      {activeBeats.map((b: any, i: number) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setTeleprompterBeatIndex(i);
                            pushSessionUpdate(i, isTeleprompterPlaying);
                          }}
                          className={`h-1.5 flex-1 rounded-full transition cursor-pointer ${
                            i === teleprompterBeatIndex
                              ? "bg-[#FF6B35]"
                              : i < teleprompterBeatIndex
                              ? "bg-[#14161D]/70"
                              : "bg-[#14161D]/20"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="relative z-10 my-auto py-6 text-center px-3">
                    <span className="inline-block px-3 py-1 rounded-full bg-[#FF6B35] text-white mono text-xs mb-4">
                      {activeBeats[teleprompterBeatIndex]?.label} (
                      {activeBeats[teleprompterBeatIndex]?.range})
                    </span>
                    <p className="serif text-3xl sm:text-4xl text-white leading-tight mb-4">
                      &ldquo;{activeBeats[teleprompterBeatIndex]?.text}&rdquo;
                    </p>
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#14161D]/10 text-white/90 text-xs">
                      <Sparkles size={13} className="text-[#FF6B35]" />
                      <span>
                        Coach: {userName},{" "}
                        {activeBeats[teleprompterBeatIndex]?.coaching}
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 pt-3 border-t border-white/15 flex items-center justify-between text-xs text-white/60 mono">
                    <span>
                      Voice: {activeBeats[teleprompterBeatIndex]?.voice}
                    </span>
                    <span>{targetLengthLabel} optimal</span>
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                  <div className="rounded-[24px] border border-[#EDE8E3] bg-[#14161D] p-5 flex flex-col items-center text-center">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0EB] text-[#FF6B35] mono text-[10px] font-bold uppercase mb-2">
                      <Smartphone size={12} />
                      <span>Scan With Phone Camera</span>
                    </div>
                    <h4 className="serif text-xl text-[#111111] mb-1">
                      Read on Laptop • Record on Mobile
                    </h4>
                    <p className="text-xs text-[#8A8784] mb-3 max-w-sm">
                      Scan this QR code on your phone to record and send
                      directly to the studio.
                    </p>

                    {mobileRecordUrl && (
                      <div className="p-3 rounded-[16px] border border-[#EDE8E3] bg-[#14161D] mb-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={qrImage(mobileRecordUrl)}
                          alt="Mobile QR Code"
                          className="w-40 h-40 rounded-lg"
                        />
                      </div>
                    )}

                    <a
                      href={mobileRecordUrl || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="mono text-[11px] font-semibold text-[#0066FF] hover:underline flex items-center gap-1"
                    >
                      <span>Open Mobile Companion Preview</span>
                      <ExternalLink size={11} />
                    </a>
                  </div>

                  <div className="rounded-[24px] border border-[#EDE8E3] bg-[#14161D] p-5">
                    <div className="mono text-[10px] uppercase text-[#8A8784] mb-1">
                      Or Record Right Here on Laptop
                    </div>
                    <h4 className="serif text-lg text-[#111111] mb-3">
                      One-Click Laptop Camera + Studio Handoff
                    </h4>

                    {!isLaptopRecording ? (
                      <button
                        type="button"
                        onClick={handleStartLaptopCamera}
                        className="w-full h-11 rounded-full bg-[#111111] hover:bg-[#FF6B35] text-white text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
                      >
                        <Camera size={14} />
                        <span>Start Laptop Camera Recording</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleStopLaptopCamera}
                        className="w-full h-11 rounded-full bg-rose-600 text-white text-xs font-semibold flex items-center justify-center gap-2 animate-pulse cursor-pointer"
                      >
                        <Square size={14} />
                        <span>
                          Finish Recording ({laptopRecSec}s) &amp; Send to
                          Studio →
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
