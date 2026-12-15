"use client";

import React from 'react';
import { motion } from 'motion/react';
import {
  Upload,
  X,
  Plus,
  Camera,
  Scissors,
  Trash2,
  ChevronDown,
  Sparkles,
  Loader2,
  MapPin,
  Home,
  Building,
  Trees,
  Sofa,
  UtensilsCrossed,
  Bath,
  BedDouble,
  Car,
  Maximize,
  Play,
  RefreshCw,
} from 'lucide-react';
import { DEFAULT_ROOMS } from '../homeTourConstants';
import { resolveUrl } from '../../../../../config/apiConfig';
import { useAppStore } from '../../../../../store';
import { isPaidPlanUser, isFreeImageModelAllowed } from '../../../../../utils/freeTierTracker';
import { type HomeTourState } from '../hooks/useHomeTourState';

export function HomeTourLeftSidebar({ state }: { state: HomeTourState }) {
  const userProfile = useAppStore((s) => s.userProfile);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const isPaidPlan = isPaidPlanUser(userProfile, isAdmin);
  const {
    isSidebarOpen,
    sidebarWidth,
    realtorImg,
    setRealtorImg,
    handleRealtorUpload,
    startFrameImg,
    setStartFrameImg,
    handleStartFrameUpload,
    rooms,
    setRooms,
    activeRoomId,
    setActiveRoomId,
    activeRoom,
    handleRoomUpload,
    removeRoomImage,
    removeRoom,
    addCustomRoom,
    aspectRatio,
    setAspectRatio,
    imgEngine,
    setImgEngine,
    generatingRoomId,
    generateActiveRoomImage,
    filledRoomCount,
    totalDuration,
  } = state as any;

  return (
      <motion.div
        initial={false}
        animate={{ width: isSidebarOpen ? sidebarWidth : 0, opacity: isSidebarOpen ? 1 : 0 }}
        transition={{ duration: 0.25, ease: 'easeInOut' }}
        className="absolute md:relative shrink-0 h-full border-r border-[#1e1e24] bg-[#080808] flex flex-col overflow-hidden z-[45]"
      >

        {/* Realtor Upload */}
        <div className="p-4 border-b border-[#1e1e24]">
          <p className="text-[9px] font-black text-white/30 uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <Camera size={10} className="text-[#c8f135]" /> Realtor / Agent
          </p>
          <label className="relative block cursor-pointer group">
            <input
              type="file"
              accept="image/*"
              onChange={handleRealtorUpload}
              className="hidden"
            />
            {realtorImg ? (
              <div className="relative rounded-xl overflow-hidden h-20 border border-[#c8f135]/40">
                <img
                  src={resolveUrl(realtorImg.url)}
                  className="w-full h-full object-cover"
                  alt="Realtor"
                />
                <button
                  onClick={e => { e.preventDefault(); setRealtorImg(null); }}
                  className="absolute top-1 right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center animate-none transition-none"
                >
                  <X size={9} className="text-white" />
                </button>
                <div className="absolute bottom-1 left-1 bg-black/60 px-1.5 py-0.5 rounded text-[7px] text-[#c8f135] font-black uppercase">
                  Agent ✓
                </div>
              </div>
            ) : (
              <div className="h-20 border-2 border-dashed border-[#1e1e24] rounded-xl flex flex-col items-center justify-center gap-1 hover:border-[#c8f135]/40 transition-colors">
                <Upload size={14} className="text-white/20 group-hover:text-[#c8f135]/60" />
                <span className="text-[8px] text-white/20 uppercase tracking-widest">Upload Agent Photo</span>
              </div>
            )}
          </label>
          {!realtorImg && (
            <p className="text-[7px] text-white/15 mt-1 text-center">
              Optional — tour works without agent
            </p>
          )}
        </div>

        {/* Start Frame Upload */}
        <div className="p-4 border-b border-[#1e1e24] pt-2">
          <p className="text-[9px] font-black text-white/30 uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <Camera size={10} className="text-[#c8f135]" /> Start Frame / Outfit Lock
          </p>
          <label className="relative block cursor-pointer group">
            <input
              type="file"
              accept="image/*"
              onChange={handleStartFrameUpload}
              className="hidden"
            />
            {startFrameImg ? (
              <div className="relative rounded-xl overflow-hidden h-20 border border-[#c8f135]/40">
                <img
                  src={resolveUrl(startFrameImg.url)}
                  className="w-full h-full object-cover"
                  alt="Start Frame"
                />
                <button
                  onClick={e => { e.preventDefault(); setStartFrameImg(null); }}
                  className="absolute top-1 right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center animate-none transition-none"
                >
                  <X size={9} className="text-white" />
                </button>
                <div className="absolute bottom-1 left-1 bg-black/60 px-1.5 py-0.5 rounded text-[7px] text-[#c8f135] font-black uppercase">
                  Start Frame ✓
                </div>
              </div>
            ) : (
              <div className="h-14 border-2 border-dashed border-[#1e1e24] rounded-xl flex flex-col items-center justify-center gap-1 hover:border-[#c8f135]/40 transition-colors">
                <Upload size={12} className="text-white/20" />
                <span className="text-[8px] font-bold uppercase tracking-widest text-white/30">Attach Start Frame</span>
              </div>
            )}
          </label>
        </div>


        {/* Room Slots List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[9px] font-black text-white/30 uppercase tracking-widest">
              Rooms <span className="text-[#c8f135]">{filledRoomCount}</span>/{rooms.length}
            </p>
            <div className="flex gap-1">
              <button
                onClick={() => {
                  setRooms(DEFAULT_ROOMS.map(r => ({
                    ...r,
                    images: [],
                    script: '',
                    prompt: '',
                    generatedVideo: null,
                  })));
                  setActiveRoomId(DEFAULT_ROOMS[0].id);
                }}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[7px] font-black uppercase text-red-400 hover:text-red-300 hover:border-red-400/30 transition-all"
                title="Reset to default rooms"
              >
                <RefreshCw size={9} /> Reset
              </button>
              <button
                onClick={addCustomRoom}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[7px] font-black uppercase text-white/40 hover:text-[#c8f135] hover:border-[#c8f135]/30 transition-all"
              >
                <Plus size={9} /> Add Room
              </button>
            </div>
          </div>

          {rooms.map((room: any) => {
            const RoomIcon = room.icon;
            const isActive = room.id === activeRoomId;
            const hasImage = room.images && room.images.length > 0;
            const hasVideo = !!room.generatedVideo;
            const isGenerating = generatingRoomId === room.id;

            return (
              <div
                key={room.id}
                onClick={() => setActiveRoomId(room.id)}
                className={`relative flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                  isActive
                    ? 'border-[#c8f135]/50 bg-[#c8f135]/5'
                    : 'border-[#1e1e24] hover:border-white/20 bg-black/20'
                }`}
              >
                {/* Room thumbnail or placeholder */}
                <div className="relative shrink-0 w-10 h-10 rounded-lg overflow-hidden border border-white/10">
                  {hasImage ? (
                    <img
                      src={resolveUrl(room.images[0].url)}
                      className="w-full h-full object-cover"
                      alt={room.label}
                    />
                  ) : (
                    <div className="w-full h-full bg-white/5 flex items-center justify-center">
                      <RoomIcon size={14} className="text-white/20" />
                    </div>
                  )}
                  {hasVideo && (
                    <div className="absolute inset-0 bg-[#c8f135]/20 flex items-center justify-center">
                      <Play size={10} className="text-[#c8f135]" fill="currentColor" />
                    </div>
                  )}
                  {isGenerating && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                      <Loader2 size={10} className="animate-spin text-[#c8f135]" />
                    </div>
                  )}
                </div>

                {/* Room info */}
                <div className="flex-1 min-w-0">
                  <p className={`text-[9px] font-black uppercase tracking-wide truncate ${
                    isActive ? 'text-[#c8f135]' : 'text-white/60'
                  }`}>
                    {room.label}
                  </p>
                  <p className="text-[7px] text-white/25 font-mono">
                    {hasVideo ? '✓ Video ready' : hasImage ? 'Photo uploaded' : 'No photo yet'}
                    {' · '}{room.duration}s
                  </p>
                </div>

                {/* Upload trigger */}
                <div className="flex gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                  {room.images && room.images.map((img: any, idx: number) => (
                    <div key={idx} className="relative w-7 h-7 rounded-lg overflow-hidden border border-[#c8f135]/30">
                      <img src={resolveUrl(img.url)} className="w-full h-full object-cover" alt="" />
                      <button
                        onClick={() => removeRoomImage(room.id, idx)}
                        className="absolute top-0 right-0 w-3 h-3 bg-red-500/80 rounded-bl flex items-center justify-center hover:bg-red-500 transition-colors"
                      >
                        <X size={6} className="text-white" />
                      </button>
                    </div>
                  ))}
                  
                  {(!room.images || room.images.length < 3) && (
                    <label className="shrink-0 cursor-pointer">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={e => handleRoomUpload(room.id, e)}
                      />
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-white/5 border border-white/10 text-white/30 hover:border-[#c8f135]/40 hover:text-[#c8f135] transition-all">
                        <Upload size={10} />
                      </div>
                    </label>
                  )}
                </div>

                {/* Remove room */}
                <button
                  onClick={e => { e.stopPropagation(); removeRoom(room.id); }}
                  className="shrink-0 w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center hover:bg-red-500 transition-colors"
                >
                  <X size={8} className="text-red-400 hover:text-white" />
                </button>
              </div>
            );
          })}
        </div>

        {/* ── IMAGE GENERATION CONTROLS ── */}
        <div className="p-4 border-t border-[#1e1e24] space-y-3 bg-[#0a0a0c]">
          <div className="flex items-center justify-between">
            <p className="text-[9px] font-black text-white/30 uppercase tracking-widest flex items-center gap-1.5">
              <Sparkles size={10} className="text-[#c8f135]" /> Room Generator
            </p>
            <div className="flex items-center gap-1.5">
              {/* Aspect Ratio Selector */}
              <select
                value={aspectRatio}
                onChange={e => setAspectRatio(e.target.value as any)}
                className="bg-black/40 border border-[#1e1e24] px-2.5 py-1.5 rounded-lg text-[9px] font-bold uppercase text-white/80 outline-none cursor-pointer hover:border-white/20 transition-colors"
                title="Aspect Ratio"
              >
                <option value="9:16" className="bg-[#0a0a0c]">9:16 Ratio</option>
                <option value="16:9" className="bg-[#0a0a0c]">16:9 Ratio</option>
                <option value="1:1" className="bg-[#0a0a0c]">1:1 Ratio</option>
              </select>

              {/* Model/Engine Selector */}
              <select
                value={imgEngine}
                onChange={e => {
                  const val = e.target.value;
                  if (!isPaidPlan && !isFreeImageModelAllowed(val)) {
                    useAppStore.getState().showToast?.('GPT Image 2.6 requires a paid plan. Free plan supports Nano Banana 3 & Lite.', 'info');
                    useAppStore.getState().setActiveTab?.('pricing');
                    return;
                  }
                  setImgEngine(val as any);
                }}
                className="bg-black/40 border border-[#1e1e24] px-2.5 py-1.5 rounded-lg text-[9px] font-bold uppercase text-white/80 outline-none cursor-pointer hover:border-white/20 transition-colors"
              >
                <option value="nb2-lite" className="bg-[#0a0a0c]">NB Lite (0.5 cr)</option>
                <option value="nb2" className="bg-[#0a0a0c]">Nano Banana 3 (1 cr)</option>
                <option value="gpt-image-2.6-flare" className="bg-[#0a0a0c]">
                  {isPaidPlan ? 'Flare 2.6 (1.5⚡)' : 'Flare 2.6 (PRO)'}
                </option>
                <option value="gpt-image-2.6-sunburst" className="bg-[#0a0a0c]">
                  {isPaidPlan ? 'Sunburst 2.6 (2.5⚡)' : 'Sunburst 2.6 (PRO)'}
                </option>
              </select>
            </div>
          </div>
          <button data-zl-action="generate" 
            onClick={generateActiveRoomImage}
            disabled={!!generatingRoomId}
            className={`w-full py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${
              !!generatingRoomId 
                ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5'
                : 'bg-[#c8f135]/10 border border-[#c8f135]/30 text-[#c8f135] hover:bg-[#c8f135]/20 shadow-[0_0_15px_rgba(200,241,53,0.15)]'
            }`}
          >
            {generatingRoomId === activeRoomId ? (
              <><Loader2 size={10} className="animate-spin" /> Generating...</>
            ) : (
              <><Sparkles size={10} /> Generate {activeRoom?.label || 'Room'}</>
            )}
          </button>
        </div>

        {/* Summary bar */}
        <div className="p-3 border-t border-[#1e1e24] bg-black/40">
          <div className="flex items-center justify-between text-[7px] font-mono text-white/30 uppercase tracking-widest">
            <span>{filledRoomCount} rooms</span>
            <span>{totalDuration}s total</span>
            <span>{Math.ceil(totalDuration / 8)} shots</span>
          </div>
        </div>
      </motion.div>
  );
}
