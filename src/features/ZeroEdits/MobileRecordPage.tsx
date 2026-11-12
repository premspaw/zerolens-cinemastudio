"use client";

import React, { useState, useEffect, useRef } from "react";
import "./styles/zeroedits.css";
import {
  Video,
  Square,
  CheckCircle2,
  Sparkles,
  Send,
  Upload,
  ChevronRight,
  ChevronLeft,
  Radio,
  Smartphone,
} from "lucide-react";

interface ScriptBeat {
  id: number;
  phase: string;
  spokenLine: string;
  deliveryCue: string;
  visualCutaway: string;
  durationSec: number;
}

export default function EditsMobileRecordPage() {
  const [sessionId, setSessionId] = useState("prem-live-session");
  const [title, setTitle] = useState("ZeroEdits Story Teleprompter");
  const [beats, setBeats] = useState<ScriptBeat[]>([]);
  const [activeBeatIndex, setActiveBeatIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [statusMsg, setStatusMsg] = useState("Linked with Studio Teleprompter");

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      const s = p.get("session");
      if (s) setSessionId(s);
    }
  }, []);

  useEffect(() => {
    let cancel = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/script-session?session=${encodeURIComponent(sessionId)}`);
        const data = await res.json();
        if (!cancel && data.success && data.session) {
          if (data.session.title) setTitle(data.session.title);
          if (Array.isArray(data.session.beats) && data.session.beats.length > 0) {
            setBeats(data.session.beats);
          }
          if (typeof data.session.activeBeatIndex === "number") {
            setActiveBeatIndex(data.session.activeBeatIndex);
          }
        }
      } catch (_) {}
    };
    poll();
    const iv = setInterval(poll, 1500);
    return () => { cancel = true; clearInterval(iv); };
  }, [sessionId]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1080 }, height: { ideal: 1920 } },
        audio: true,
      });
      streamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        videoPreviewRef.current.play();
      }
      setCameraReady(true);
      setStatusMsg("Camera active");
    } catch (err: any) {
      setStatusMsg("Camera permission denied or unavailable");
    }
  };

  const currentBeat = beats[activeBeatIndex] || {
    spokenLine: "Welcome to ZeroEdits Mobile Teleprompter. Syncing live script beats from the studio...",
    deliveryCue: "Look directly into the lens, high presence.",
  };

  return (
    <div className="edits-studio-root min-h-screen w-full bg-[#0F172A] text-white flex flex-col justify-between p-4 relative font-sans">
      {/* Top Header */}
      <div className="flex items-center justify-between z-20 pt-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#D5FF40] flex items-center justify-center font-bold serif text-lg text-[#0A0B0E]">
            Z
          </div>
          <div>
            <h1 className="text-sm font-bold text-white tracking-tight">{title}</h1>
            <p className="text-[10px] text-white/50 mono">{statusMsg}</p>
          </div>
        </div>
        <div className="text-[11px] mono bg-[#14161D]/10 px-2.5 py-1 rounded-full text-[#D5FF40]">
          BEAT {activeBeatIndex + 1}/{beats.length || 1}
        </div>
      </div>

      {/* Camera / Teleprompter Canvas */}
      <div className="relative flex-1 my-4 rounded-3xl overflow-hidden border border-white/10 bg-black flex items-center justify-center">
        <video
          ref={videoPreviewRef}
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover -scale-x-100"
        />

        {!cameraReady && (
          <div className="z-10 text-center p-6 space-y-3">
            <button
              onClick={startCamera}
              className="px-5 py-2.5 bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] font-bold rounded-2xl mono text-xs flex items-center gap-2 mx-auto active:scale-95 transition"
            >
              <Video size={16} /> Enable Camera
            </button>
            <p className="text-[11px] text-white/40">Uses front-facing camera for direct eye-contact teleprompter.</p>
          </div>
        )}

        {/* Teleprompter Overlay */}
        <div className="absolute inset-x-4 top-6 z-20 bg-black/60 backdrop-blur-md border border-white/10 rounded-2xl p-4 shadow-2xl">
          <p className="text-[11px] mono text-[#D5FF40] uppercase tracking-wider font-bold mb-1">
            {currentBeat.phase || "Current Beat"} • {currentBeat.deliveryCue || "Delivery"}
          </p>
          <p className="text-lg md:text-xl font-bold leading-snug serif text-white">
            "{currentBeat.spokenLine}"
          </p>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="flex items-center justify-between z-20 pb-4 px-2">
        <button
          onClick={() => setActiveBeatIndex(Math.max(0, activeBeatIndex - 1))}
          disabled={activeBeatIndex === 0}
          className="p-3 bg-[#14161D]/10 rounded-full disabled:opacity-30 active:scale-95 transition"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="text-center">
          <p className="text-[10px] mono text-white/40 uppercase">Teleprompter Controller</p>
          <p className="text-xs text-white/80 font-bold">Session: {sessionId}</p>
        </div>

        <button
          onClick={() => setActiveBeatIndex(Math.min(beats.length - 1, activeBeatIndex + 1))}
          disabled={activeBeatIndex >= beats.length - 1}
          className="p-3 bg-[#14161D]/10 rounded-full disabled:opacity-30 active:scale-95 transition"
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
}

