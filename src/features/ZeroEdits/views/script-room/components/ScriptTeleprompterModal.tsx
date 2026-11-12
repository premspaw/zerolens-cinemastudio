"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Copy,
  ExternalLink,
  MicOff,
  Pause,
  Play,
  Smartphone,
  Video,
  X,
} from "lucide-react";
import { type ScriptDraft } from "../types";

interface ScriptTeleprompterModalProps {
  isOpen: boolean;
  activeDraft: ScriptDraft | null;
  videoRef: React.RefObject<HTMLVideoElement>;
  teleprompterScrollRef: React.RefObject<HTMLDivElement>;
  cameraReady: boolean;
  recording: boolean;
  recordingSeconds: number;
  mobileRecordUrl: string;
  mobileStatus: "waiting_for_mobile" | "mobile_connected" | "recording" | "completed";
  teleprompterAutoScroll: boolean;
  teleprompterSpeed: number;
  onEnableCamera: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onToggleAutoScroll: () => void;
  onSetTeleprompterSpeed: (speed: number) => void;
  onCopyScript: () => void;
  onClose: () => void;
}

export function ScriptTeleprompterModal({
  isOpen,
  activeDraft,
  videoRef,
  teleprompterScrollRef,
  cameraReady,
  recording,
  recordingSeconds,
  mobileRecordUrl,
  mobileStatus,
  teleprompterAutoScroll,
  teleprompterSpeed,
  onEnableCamera,
  onStartRecording,
  onStopRecording,
  onToggleAutoScroll,
  onSetTeleprompterSpeed,
  onCopyScript,
  onClose,
}: ScriptTeleprompterModalProps) {
  if (!isOpen || !activeDraft) return null;

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0A0B0E]/85 p-3 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        initial={{ y: 16, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 12, scale: 0.98 }}
        className="grid h-[min(760px,94vh)] w-full grid-rows-[minmax(220px,.75fr)_minmax(0,1.25fr)] overflow-hidden rounded-[26px] border border-[#2A2E3D] bg-[#14161D] shadow-2xl lg:grid-cols-[1.1fr_.9fr] lg:grid-rows-1"
      >
        {/* Left: Video Preview */}
        <div className="relative grid min-h-0 place-items-center bg-[#0A0B0E] p-4 text-white">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className={`absolute inset-0 h-full w-full object-cover ${cameraReady ? "" : "hidden"}`}
          />
          {!cameraReady && (
            <div className="relative z-10 text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-[#2A2E3D] bg-[#14161D] text-[#D5FF40]">
                <Video size={28} />
              </span>
              <p className="mt-4 text-sm font-bold text-white">Camera Preview</p>
              <p className="mt-1 text-xs text-[#C0C2B8]">Allow camera & microphone when prompted</p>
              <button
                onClick={onEnableCamera}
                className="mt-4 rounded-full bg-[#D5FF40] px-5 py-2 text-xs font-bold text-[#0A0B0E] transition hover:bg-[#C0EC2B] active:scale-95"
              >
                Enable Camera
              </button>
            </div>
          )}
          {cameraReady && (
            <div className="absolute left-4 top-4 rounded-full border border-[#2A2E3D] bg-[#0A0B0E]/80 px-3 py-1.5 text-xs backdrop-blur-sm">
              {recording ? (
                <span className="inline-flex items-center gap-2 font-mono font-bold text-red-400">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                  {Math.floor(recordingSeconds / 60)}:
                  {String(recordingSeconds % 60).padStart(2, "0")}
                </span>
              ) : (
                <span className="text-[#D5FF40] font-medium">Camera ready</span>
              )}
            </div>
          )}
        </div>

        {/* Right: Teleprompter & Phone Companion */}
        <div className="flex min-h-0 flex-col p-5 sm:p-6 bg-[#14161D]">
          <div className="flex shrink-0 items-start justify-between">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#D5FF40]">
                Read & Record
              </p>
              <h3 className="mt-1 text-xl font-bold text-white sm:text-2xl">
                {activeDraft.title}
              </h3>
            </div>
            <button
              onClick={onClose}
              className="grid h-8 w-8 place-items-center rounded-full border border-[#2A2E3D] text-[#C0C2B8] hover:border-[#D5FF40] hover:text-white transition"
              aria-label="Close recorder"
            >
              <X size={16} />
            </button>
          </div>

          {/* QR companion card */}
          <div className="my-3 flex shrink-0 items-center gap-3 rounded-[16px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5">
            {mobileRecordUrl ? (
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=116x116&data=${encodeURIComponent(
                  mobileRecordUrl
                )}`}
                alt="Scan to open this script on your phone"
                className="h-[74px] w-[74px] shrink-0 rounded-[10px] border border-[#2A2E3D] bg-white p-1"
              />
            ) : (
              <div className="grid h-[74px] w-[74px] shrink-0 place-items-center rounded-[10px] border border-[#2A2E3D] bg-[#14161D] text-[#D5FF40]">
                <Smartphone size={24} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[10px] font-bold text-white">
                <Smartphone size={13} className="text-[#D5FF40]" /> Record on your phone
              </p>
              <p className="mt-0.5 text-[8px] leading-relaxed text-[#C0C2B8]">
                Scan to read this script, record with your phone camera, then send straight to Edit.
              </p>
              <p className="mt-1 flex items-center gap-1 text-[8px] font-bold text-[#D5FF40]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    mobileStatus === "mobile_connected" || mobileStatus === "recording"
                      ? "animate-pulse bg-[#D5FF40]"
                      : mobileStatus === "completed"
                      ? "bg-[#D5FF40]"
                      : "bg-[#C0C2B8]"
                  }`}
                />
                {mobileStatus === "mobile_connected"
                  ? "Phone connected"
                  : mobileStatus === "recording"
                  ? "Recording on phone"
                  : mobileStatus === "completed"
                  ? "Take received"
                  : "Waiting for phone scan"}
              </p>
              {mobileRecordUrl && (
                <a
                  href={mobileRecordUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[8px] font-bold text-[#D5FF40] hover:underline"
                >
                  Open companion link <ExternalLink size={9} />
                </a>
              )}
            </div>
          </div>

          {/* Autoscroll controls */}
          <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#2A2E3D] bg-[#0A0B0E] px-3 py-2">
            <button
              type="button"
              onClick={onToggleAutoScroll}
              aria-pressed={teleprompterAutoScroll}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#1C1F2B] px-3 py-1.5 text-[9.5px] font-bold text-white transition hover:border-[#D5FF40]"
            >
              {teleprompterAutoScroll ? <Pause size={12} /> : <Play size={12} fill="currentColor" />}
              {teleprompterAutoScroll ? "Pause scroll" : "Resume scroll"}
            </button>
            <label className="flex items-center gap-2 text-[9px] font-medium text-[#C0C2B8]">
              <span>Scroll pace</span>
              <input
                type="range"
                min={12}
                max={56}
                step={2}
                value={teleprompterSpeed}
                onChange={(e) => onSetTeleprompterSpeed(Number(e.target.value))}
                aria-label="Teleprompter scroll pace"
                className="w-20 accent-[#D5FF40]"
              />
              <span className="w-9 text-right tabular-nums text-white">{teleprompterSpeed}px/s</span>
            </label>
          </div>

          {/* Teleprompter text scroll area */}
          <div
            ref={teleprompterScrollRef}
            tabIndex={0}
            role="region"
            aria-label="Teleprompter script"
            className="my-2 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain rounded-[18px] border border-[#2A2E3D] bg-[#0A0B0E] p-4 text-white focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D5FF40] sm:p-5"
          >
            {activeDraft.beats.map((beat, index) => (
              <div
                key={index}
                className="border-b border-[#2A2E3D] pb-3 last:border-b-0 last:pb-0"
              >
                <p className="text-[8.5px] font-bold uppercase tracking-[.14em] text-[#D5FF40]">
                  {beat.phase || `Beat ${index + 1}`}
                </p>
                <p className="mt-1 font-sans text-base leading-relaxed text-white sm:text-lg">
                  {beat.spokenLine}
                </p>
              </div>
            ))}
          </div>

          {/* Bottom Record Action */}
          <div className="flex shrink-0 items-center justify-between gap-2 pt-2 border-t border-[#2A2E3D]">
            <button
              onClick={onCopyScript}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-3 py-1.5 text-xs font-bold text-[#C0C2B8] hover:text-white transition"
            >
              <Copy size={13} /> Copy
            </button>
            {!cameraReady ? (
              <span className="text-[11px] text-[#C0C2B8]">Camera access needed to record</span>
            ) : recording ? (
              <button
                onClick={onStopRecording}
                className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2 text-xs font-bold text-white hover:bg-red-700 transition"
              >
                <MicOff size={14} /> Stop & Send to Edit
              </button>
            ) : (
              <button
                onClick={onStartRecording}
                className="inline-flex items-center gap-2 rounded-full bg-[#D5FF40] px-5 py-2 text-xs font-bold text-[#0A0B0E] hover:bg-[#C0EC2B] active:scale-95 transition"
              >
                <Play size={14} fill="currentColor" /> Record Take
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

