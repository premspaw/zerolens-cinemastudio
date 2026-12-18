"use client";

import React from 'react';
import { motion } from 'motion/react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  RefreshCw,
  Film,
  Loader2,
  Play,
  Scissors,
  Trash2,
  MapPin,
  X,
} from 'lucide-react';
import GalleryGrid from '../../GalleryGrid';
import MentionTextarea, { roomToMentionToken } from '../../MentionTextarea';
import { type HomeTourState } from '../hooks/useHomeTourState';

export function HomeTourCenterContent({ state }: { state: HomeTourState }) {
  const {
    startFrameImg,
    setStartFrameImg,
    realtorImg,
    setRealtorImg,
    activeRoom,
    activeRoomId,
    rooms,
    setRooms,
    tourMode,
    setTourMode,
    tourStyle,
    setTourStyle,
    manualDuration,
    setManualDuration,
    pathStyle,
    setPathStyle,
    language,
    setLanguage,
    isChatCollapsed,
    setIsChatCollapsed,
    generateSingleRoomScript,
    generateTourScripts,
    autoWriteMode,
    setAutoWriteMode,
    handleSplitManualPrompt,
    generatingRoomId,
    isGeneratingScripts,
    isGeneratingSingleScript,
    isGeneratingContinuousScript,
    isGeneratingContinuousVideo,
    isGeneratingVideo,
    aspectRatio,
    setAspectRatio,
    generateRoomVideo,
    generateFullTour,
    generateContinuousTourScript,
    generateContinuousVideo,
    continuousScript,
    setContinuousScript,
    continuousSegments,
    setContinuousSegments,
    selectedContinuousSegments,
    setSelectedContinuousSegments,
    mentionableRooms,
    sequenceShotCount,
    getCurrentCost,
    getActiveWalkthroughSequence,
    videoProgressMsg,
    showToast,
    filledRoomCount,
    totalDuration,
    propertyName,
  } = state as any;

  return (
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden relative">
        
        {/* Gallery Content */}
        <GalleryGrid
          onSetStartFrame={setStartFrameImg}
          startFrameUrl={startFrameImg?.url}
          onSetRealtor={setRealtorImg}
          realtorUrl={realtorImg?.url}
        />

        {/* ── ACTIVE ROOM CONTROLS DOCKED PANEL ── */}
        {activeRoom && (
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 z-20 px-4 pb-4 w-full max-w-4xl">
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="bg-[#0e0e10]/95 backdrop-blur-2xl border border-[#1e1e24] rounded-2xl shadow-[0_-10px_40px_rgba(0,0,0,0.6)] overflow-visible"
            >
              {/* Header Bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-[#1e1e24] px-4 py-2.5">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#c8f135] animate-pulse" />
                    <p className="text-[10px] font-black text-white uppercase tracking-[0.15em]">
                      {tourMode === 'continuous' ? 'Continuous Walkthrough' : `Room Editor: ${activeRoom.label}`}
                    </p>
                  </div>
                  
                  {/* Mode Selector Switcher */}
                  <div className="flex bg-black/40 p-0.5 rounded-lg border border-white/5">
                    <button
                      onClick={() => setTourMode('individual')}
                      className={`px-2 py-0.5 rounded-md text-[7px] font-black uppercase tracking-wider transition-all ${
                        tourMode === 'individual'
                          ? 'bg-[#c8f135]/20 text-[#c8f135] border border-[#c8f135]/30'
                          : 'text-white/40 hover:text-white/70'
                      }`}
                    >
                      Individual
                    </button>
                    <button
                      onClick={() => setTourMode('continuous')}
                      className={`px-2 py-0.5 rounded-md text-[7px] font-black uppercase tracking-wider transition-all ${
                        tourMode === 'continuous'
                          ? 'bg-[#c8f135]/20 text-[#c8f135] border border-[#c8f135]/30'
                          : 'text-white/40 hover:text-white/70'
                      }`}
                    >
                      Continuous
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Tour Style Dropdown */}
                  <div className="relative group py-1">
                    <button className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[8px] font-black uppercase text-white/60 hover:text-[#c8f135] hover:border-[#c8f135]/40 transition-all font-mono">
                      <Sparkles size={9} className="text-[#c8f135]" />
                      <span>Style: {tourStyle}</span>
                      <ChevronDown size={8} />
                    </button>
                    <div className="absolute bottom-full right-0 mb-1 hidden group-hover:block bg-[#0e0e10] border border-[#1e1e24] rounded-xl py-1 min-w-[100px] shadow-xl z-50">
                      {(['friendly', 'luxury', 'energetic', 'minimal'] as const).map(style => (
                        <button
                          key={style}
                          onClick={() => setTourStyle(style)}
                          className="w-full text-left px-3 py-1.5 text-[8px] font-black uppercase text-white/50 hover:text-[#c8f135] hover:bg-white/5 transition-all"
                        >
                          {style}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Duration Pill Selector */}
                  <div className="relative group py-1">
                    <button className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#c8f135]/10 border border-[#c8f135]/30 text-[8px] font-black uppercase text-[#c8f135] hover:bg-[#c8f135]/20 transition-all font-mono">
                      <span>Duration: {tourMode === 'individual' ? activeRoom.duration : manualDuration}s</span>
                      <ChevronDown size={8} />
                    </button>
                    <div className="absolute bottom-full right-0 mb-1 hidden group-hover:block bg-[#0e0e10] border border-[#1e1e24] rounded-xl py-1 min-w-[120px] shadow-xl z-50">
                      {[10, 20, 30, 40, 50, 60].map(dur => (
                        <button
                          key={dur}
                          onClick={() => {
                            if (tourMode === 'individual') {
                              setRooms((prev: any[]) => prev.map((r: any) => r.id === activeRoom.id ? { ...r, duration: dur } : r));
                            } else {
                              setManualDuration(dur);
                              handleSplitManualPrompt();
                            }
                          }}
                          className={`w-full text-left px-3 py-1.5 text-[8px] font-black uppercase hover:text-[#c8f135] hover:bg-white/5 transition-all ${
                            (tourMode === 'individual' ? activeRoom.duration : manualDuration) === dur ? 'text-[#c8f135] bg-white/5' : 'text-white/50'
                          }`}
                        >
                          {dur} Seconds ({dur / 10} clip{dur > 10 ? 's' : ''})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Path Style Dropdown */}
                  <div className="relative group py-1">
                    <button className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[8px] font-black uppercase text-white/60 hover:text-[#c8f135] hover:border-[#c8f135]/40 transition-all font-mono">
                      <Sparkles size={9} className="text-[#c8f135]" />
                      <span>Path: {pathStyle.split(' ')[0]}</span>
                      <ChevronDown size={8} />
                    </button>
                    <div className="absolute bottom-full right-0 mb-1 hidden group-hover:block bg-[#0e0e10] border border-[#1e1e24] rounded-xl py-1 min-w-[120px] shadow-xl z-50">
                      {(['Walking Path', 'Camera Path', 'Reveal Path', 'Story Path'] as const).map(style => (
                        <button
                          key={style}
                          onClick={() => setPathStyle(style)}
                          className="w-full text-left px-3 py-1.5 text-[8px] font-black uppercase text-white/50 hover:text-[#c8f135] hover:bg-white/5 transition-all"
                        >
                          {style}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Language Dropdown */}
                  <div className="relative group py-1">
                    <button className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[8px] font-black uppercase text-white/60 hover:text-[#c8f135] hover:border-[#c8f135]/40 transition-all font-mono">
                      <Sparkles size={9} className="text-[#c8f135]" />
                      <span>Lang: {language}</span>
                      <ChevronDown size={8} />
                    </button>
                    <div className="absolute bottom-full right-0 mb-1 hidden group-hover:block bg-[#0e0e10] border border-[#1e1e24] rounded-xl py-1 min-w-[100px] shadow-xl z-50">
                      {['English', 'Hindi', 'Telugu', 'Tamil', 'Malayalam', 'Kannada'].map(lang => (
                        <button
                          key={lang}
                          onClick={() => setLanguage(lang)}
                          className="w-full text-left px-3 py-1.5 text-[8px] font-black uppercase text-white/50 hover:text-[#c8f135] hover:bg-white/5 transition-all"
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Collapse / Expand Toggle */}
                  <button
                    onClick={() => setIsChatCollapsed(!isChatCollapsed)}
                    title={isChatCollapsed ? 'Expand panel' : 'Collapse panel'}
                    className="w-6 h-6 flex items-center justify-center rounded-lg bg-white/5 border border-white/10 text-white/40 hover:text-[#c8f135] hover:border-[#c8f135]/40 transition-all animate-none"
                  >
                    <motion.div animate={{ rotate: isChatCollapsed ? 180 : 0 }} transition={{ duration: 0.2 }}>
                      <ChevronDown size={11} />
                    </motion.div>
                  </button>
                </div>
              </div>

              {/* Panel Content (Collapsible) */}
              <motion.div
                animate={{ height: isChatCollapsed ? 0 : 'auto', opacity: isChatCollapsed ? 0 : 1 }}
                transition={{ duration: 0.22, ease: 'easeInOut' }}
                className="max-h-[50vh] md:max-h-none overflow-y-auto custom-scrollbar"
                style={{ overflowX: 'hidden' }}
              >
                <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                  
                  {tourMode === 'individual' ? (
                    <>
                      {/* Column 1: Voiceover Script */}
                      <div className="flex flex-col space-y-2 bg-white/5 border border-white/10 p-3 rounded-xl relative overflow-hidden font-sans">
                        {(isGeneratingScripts || isGeneratingSingleScript) && (
                          <div className="absolute inset-0 z-10 bg-black/70 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center gap-2">
                            <div className="flex gap-1">
                              {[0, 1, 2].map(i => (
                                <div
                                  key={i}
                                  className="w-1.5 h-1.5 bg-[#c8f135] rounded-full animate-bounce"
                                  style={{ animationDelay: `${i * 0.15}s` }}
                                />
                              ))}
                            </div>
                            <p className="text-[9px] font-mono text-[#c8f135] uppercase tracking-widest animate-pulse">
                              Writing script...
                            </p>
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <p className="text-[9px] font-black text-white/30 uppercase tracking-widest">
                            Voiceover Monologue
                          </p>
                          <button
                            onClick={() => generateSingleRoomScript(activeRoom.id)}
                            disabled={isGeneratingScripts || isGeneratingSingleScript}
                            className="text-[8px] font-black text-[#c8f135] uppercase tracking-widest hover:underline flex items-center gap-1 font-mono"
                          >
                            <Sparkles size={8} /> Auto Write
                          </button>
                        </div>
                        <textarea
                          value={activeRoom.script}
                          onChange={e => setRooms((prev: any[]) => prev.map((r: any) =>
                            r.id === activeRoom.id ? { ...r, script: e.target.value } : r
                          ))}
                          placeholder={`Monologue script written in ${language}...`}
                          rows={5}
                          className="w-full bg-black/40 border border-[#1e1e24] rounded-xl px-3 py-2 text-[10px] text-white/80 focus:outline-none focus:border-[#c8f135]/40 resize-none leading-relaxed flex-1 font-sans"
                        />
                      </div>

                      {/* Column 2: Visual scene/Omni Flash Prompt */}
                      <div className="flex flex-col space-y-2 bg-white/5 border border-white/10 p-3 rounded-xl relative overflow-hidden font-mono">
                        {(isGeneratingScripts || isGeneratingSingleScript) && (
                          <div className="absolute inset-0 z-10 bg-black/70 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center gap-2">
                            <div className="flex gap-1">
                              {[0, 1, 2].map(i => (
                                <div
                                  key={i}
                                  className="w-1.5 h-1.5 bg-[#c8f135] rounded-full animate-bounce"
                                  style={{ animationDelay: `${i * 0.15}s` }}
                                />
                              ))}
                            </div>
                            <p className="text-[9px] font-mono text-[#c8f135] uppercase tracking-widest animate-pulse">
                              Writing prompt...
                            </p>
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <p className="text-[9px] font-black text-white/30 uppercase tracking-widest">
                            Visual Motion Prompt
                          </p>
                        </div>
                        <textarea
                          value={activeRoom.prompt}
                          onChange={e => setRooms((prev: any[]) => prev.map((r: any) =>
                            r.id === activeRoom.id ? { ...r, prompt: e.target.value } : r
                          ))}
                          placeholder="Video direction — generated from your property context and style..."
                          rows={5}
                          className="w-full bg-black/40 border border-[#1e1e24] rounded-xl px-3 py-2 text-[10px] text-white/50 font-mono focus:outline-none focus:border-[#c8f135]/40 resize-none leading-relaxed flex-1"
                        />
                      </div>

                      {/* Column 3: Generator and Specs */}
                      <div className="flex flex-col justify-between p-3 bg-white/5 border border-white/10 rounded-xl space-y-3 font-mono">
                        
                        {/* Specs info */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[8px] font-mono text-white/55">
                            <span className="uppercase text-white/30">Engine</span>
                            <span className="text-[#c8f135] font-black">OMNI FLASH ⚡</span>
                          </div>
                          
                          {/* Shot Duration selector & Aspect Ratio Selector */}
                          <div className="flex items-center justify-between">
                            <span className="text-[8px] font-mono uppercase text-white/30">Duration</span>
                            <div className="flex items-center gap-1.5">
                              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                                {([10, 20, 30, 40, 50, 60] as const).map(d => (
                                  <button
                                    key={d}
                                    onClick={() => setRooms((prev: any[]) => prev.map((r: any) =>
                                      r.id === activeRoom.id ? { ...r, duration: d } : r
                                    ))}
                                    className={`px-1.5 py-0.5 rounded text-[8px] font-black border transition-all ${
                                      activeRoom.duration === d
                                        ? 'bg-[#c8f135] text-black border-[#c8f135]'
                                        : 'bg-white/5 border-white/10 text-white/40 hover:border-white/20'
                                    }`}
                                  >
                                    {d}s
                                  </button>
                                ))}
                              </div>

                              {/* Ratio Dropdown Select */}
                              <select
                                value={aspectRatio}
                                onChange={e => setAspectRatio(e.target.value as any)}
                                className="bg-black/50 border border-white/10 px-1.5 py-0.5 rounded text-[8px] font-mono font-black text-[#c8f135] outline-none cursor-pointer hover:border-white/20 transition-colors"
                              >
                                <option value="9:16" className="bg-[#0e0e10] text-white">9:16</option>
                                <option value="16:9" className="bg-[#0e0e10] text-white">16:9</option>
                                <option value="1:1" className="bg-[#0e0e10] text-white">1:1</option>
                              </select>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[8px] font-mono text-white/55 border-t border-white/5 pt-1.5">
                            <span className="uppercase text-white/30">Specs</span>
                            <span>{filledRoomCount} rooms · {totalDuration}s total</span>
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="space-y-1.5">
                          {(activeRoom.images && activeRoom.images.length > 0) ? (
                            <button data-zl-action="generate"
                              onClick={() => generateRoomVideo(activeRoom)}
                              disabled={!!generatingRoomId || isGeneratingVideo}
                              className={`w-full py-2 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${
                                generatingRoomId === activeRoom.id
                                  ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5'
                                  : 'bg-[#c8f135]/10 border border-[#c8f135]/30 text-[#c8f135] hover:bg-[#c8f135]/20'
                              }`}
                            >
                              {generatingRoomId === activeRoom.id ? (
                                <><Loader2 size={10} className="animate-spin" />{videoProgressMsg}</>
                              ) : (
                                <><Film size={10} /> Generate {activeRoom.label} Video (⚡ {getCurrentCost(false, activeRoom.duration)})</>
                              )}
                            </button>
                          ) : (
                            <div className="text-[9px] text-white/30 text-center py-2 border border-dashed border-white/10 rounded-xl">
                              Upload photo to generate video
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              onClick={generateTourScripts}
                              disabled={isGeneratingScripts || filledRoomCount === 0}
                              className={`py-2 rounded-xl text-[8px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                                isGeneratingScripts || filledRoomCount === 0
                                  ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5'
                                  : 'bg-white/5 border border-white/10 text-white/60 hover:bg-white/10'
                              }`}
                            >
                              {isGeneratingScripts ? (
                                <><Loader2 size={8} className="animate-spin" /> Writing...</>
                              ) : (
                                <><Sparkles size={8} /> Auto All Scripts</>
                              )}
                            </button>

                            <button data-zl-action="generate"
                              onClick={generateFullTour}
                              disabled={isGeneratingVideo || filledRoomCount === 0 || tourMode === 'individual'}
                              className={`py-2 rounded-xl text-[8px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                                (isGeneratingVideo || filledRoomCount === 0 || tourMode === 'individual')
                                  ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5'
                                  : 'bg-[#c8f135] text-black hover:bg-[#d4ff3a] border border-[#c8f135]'
                              }`}
                            >
                              {isGeneratingVideo ? (
                                <><Loader2 size={8} className="animate-spin" /> Running...</>
                              ) : (
                                <><MapPin size={8} /> Gen All Video</>
                              )}
                            </button>
                          </div>
                        </div>

                      </div>
                    </>
                  ) : (
                    <>
                      {/* Continuous Mode Column 1: Voiceover Monologue / Custom Prompt Input */}
                      <div className="flex flex-col space-y-2 bg-white/5 border border-white/10 p-3 rounded-xl relative overflow-hidden font-sans">
                        {isGeneratingContinuousScript && (
                          <div className="absolute inset-0 z-10 bg-black/70 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center gap-2">
                            <div className="flex gap-1">
                              {[0, 1, 2].map(i => (
                                <div
                                  key={i}
                                  className="w-1.5 h-1.5 bg-[#c8f135] rounded-full animate-bounce"
                                  style={{ animationDelay: `${i * 0.15}s` }}
                                />
                              ))}
                            </div>
                            <p className="text-[9px] font-mono text-[#c8f135] uppercase tracking-widest animate-pulse">
                              Writing script...
                            </p>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[9px] font-black text-white/30 uppercase tracking-widest truncate">
                            {autoWriteMode ? 'Full Tour Script' : 'Custom Prompt'}
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setAutoWriteMode(!autoWriteMode)}
                              className={`px-1.5 py-0.5 rounded-full border text-[7px] font-mono font-black uppercase tracking-tight transition-all cursor-pointer flex items-center gap-1 ${
                                autoWriteMode
                                  ? 'bg-[#c8f135]/20 border-[#c8f135]/50 text-[#c8f135]'
                                  : 'bg-white/5 border-white/10 text-white/40 hover:text-white'
                              }`}
                              title={autoWriteMode ? 'Auto-Write: ON (AI script)' : 'Auto-Write: OFF (Paste custom prompt)'}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${autoWriteMode ? 'bg-[#c8f135] animate-pulse' : 'bg-white/30'}`} />
                              Auto-Write {autoWriteMode ? 'ON' : 'OFF'}
                            </button>

                            {!autoWriteMode ? (
                              <select
                                value={manualDuration}
                                onChange={e => setManualDuration(Number(e.target.value))}
                                className="appearance-none bg-black/50 border border-white/15 rounded-md px-1.5 py-0.5 text-[7px] font-mono text-[#c8f135] uppercase tracking-tight focus:outline-none cursor-pointer"
                                title="Target Duration"
                              >
                                <option value={10} className="bg-[#0c0c0c] text-white">10s</option>
                                <option value={20} className="bg-[#0c0c0c] text-white">20s</option>
                                <option value={30} className="bg-[#0c0c0c] text-white">30s</option>
                                <option value={40} className="bg-[#0c0c0c] text-white">40s</option>
                                <option value={50} className="bg-[#0c0c0c] text-white">50s</option>
                                <option value={60} className="bg-[#0c0c0c] text-white">60s</option>
                              </select>
                            ) : (
                              <button
                                onClick={generateContinuousTourScript}
                                disabled={isGeneratingContinuousScript || filledRoomCount < 2}
                                className="text-[8px] font-black text-[#c8f135] uppercase tracking-widest hover:underline flex items-center gap-1 font-mono"
                              >
                                <Sparkles size={8} /> Write
                              </button>
                            )}
                          </div>
                        </div>

                        <MentionTextarea
                          value={continuousScript}
                          onChange={(val) => {
                            setContinuousScript(val);
                          }}
                          onPaste={(pastedVal) => {
                            setContinuousScript(pastedVal);
                            handleSplitManualPrompt(pastedVal);
                          }}
                          rooms={mentionableRooms}
                          placeholder={
                            autoWriteMode
                              ? `Full walkthrough tour voiceover script for ${Math.max(0, filledRoomCount - 1) * 10} seconds... type @ to tag a room`
                              : `Paste your custom walkthrough prompt here... type @ to tag a room`
                          }
                          rows={4}
                          className="w-full bg-black/40 border border-[#1e1e24] rounded-xl px-3 py-2 text-[10px] text-white/80 focus:outline-none focus:border-[#c8f135]/40 resize-none leading-relaxed flex-1 font-sans"
                        />

                        {!autoWriteMode && (
                          <button
                            type="button"
                            onClick={() => handleSplitManualPrompt()}
                            className="w-full py-1.5 bg-[#c8f135]/15 border border-[#c8f135]/40 text-[#c8f135] font-black text-[8px] uppercase tracking-widest rounded-lg hover:bg-[#c8f135]/25 transition-all flex items-center justify-center gap-1.5"
                          >
                            <Scissors size={10} /> ✂️ Split Prompt into 10s Scenes ({manualDuration}s total)
                          </button>
                        )}
                      </div>

                      {/* Continuous Mode Column 2: Transition Prompts Preview */}
                      <div className="flex flex-col space-y-2 bg-white/5 border border-white/10 p-3 rounded-xl relative overflow-hidden font-mono">
                        <div className="flex items-center justify-between">
                          <p className="text-[9px] font-black text-white/30 uppercase tracking-widest">
                            Walkthrough Prompts ({continuousSegments.length})
                          </p>
                          {continuousSegments.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setContinuousSegments([]);
                                setSelectedContinuousSegments(new Set());
                                showToast('Cleared walkthrough prompts', 'info');
                              }}
                              className="text-[7.5px] font-mono font-black uppercase text-red-400 hover:text-red-300 flex items-center gap-0.5 hover:underline cursor-pointer"
                              title="Clear all split prompt segments"
                            >
                              <Trash2 size={8} /> Clear All
                            </button>
                          )}
                        </div>
                        {continuousSegments.length > 0 ? (
                          <div className="flex-1 flex flex-col space-y-2 overflow-hidden">
                            <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1 custom-scrollbar flex-1">
                              {continuousSegments.map((seg: any) => (
                                <div key={seg.segmentIndex} className="p-1.5 rounded bg-black/30 border border-white/5 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                      <input 
                                        type="checkbox"
                                        checked={selectedContinuousSegments.has(seg.segmentIndex)}
                                        onChange={() => {
                                          const newSet = new Set(selectedContinuousSegments);
                                          if (newSet.has(seg.segmentIndex)) newSet.delete(seg.segmentIndex);
                                          else newSet.add(seg.segmentIndex);
                                          setSelectedContinuousSegments(newSet);
                                        }}
                                        className="w-3 h-3 rounded bg-black/40 border border-white/20 accent-[#c8f135]"
                                      />
                                      <p className="text-[7.5px] font-black uppercase text-[#c8f135]/80">Segment {seg.segmentIndex + 1} (10s)</p>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button data-zl-action="generate"
                                        type="button"
                                        onClick={() => generateContinuousVideo(seg.segmentIndex)}
                                        disabled={isGeneratingContinuousVideo}
                                        className="px-1.5 py-0.5 rounded bg-[#c8f135]/10 hover:bg-[#c8f135]/20 text-[#c8f135] text-[7px] font-black uppercase tracking-wider transition-all cursor-pointer"
                                      >
                                        Gen
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = continuousSegments.filter((s: any) => s.segmentIndex !== seg.segmentIndex)
                                            .map((s: any, idx: number) => ({ ...s, segmentIndex: idx }));
                                          setContinuousSegments(updated);
                                          const newSet = new Set<number>();
                                          updated.forEach((_: any, idx: number) => newSet.add(idx));
                                          setSelectedContinuousSegments(newSet);
                                        }}
                                        className="p-0.5 rounded hover:bg-red-500/20 text-white/30 hover:text-red-400 transition-colors cursor-pointer"
                                        title="Delete segment"
                                      >
                                        <X size={9} />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="space-y-0.5">
                                    <span className="text-[6px] uppercase text-white/30 font-black tracking-wider block">Motion Prompt</span>
                                    <textarea
                                      value={seg.prompt}
                                      onChange={e => {
                                        const newVal = e.target.value;
                                        setContinuousSegments((prev: any[]) => prev.map((s: any) => 
                                          s.segmentIndex === seg.segmentIndex ? { ...s, prompt: newVal } : s
                                        ));
                                      }}
                                      rows={2}
                                      className="w-full bg-black/50 border border-white/10 rounded px-1.5 py-0.5 text-[8px] text-white/70 focus:outline-none focus:border-[#c8f135]/40 resize-none leading-normal font-sans"
                                    />
                                  </div>
                                  <div className="space-y-0.5">
                                    <span className="text-[6px] uppercase text-white/30 font-black tracking-wider block">Voiceover Script</span>
                                    <textarea
                                      value={seg.script}
                                      onChange={e => {
                                        const newVal = e.target.value;
                                        setContinuousSegments((prev: any[]) => prev.map((s: any) => 
                                          s.segmentIndex === seg.segmentIndex ? { ...s, script: newVal } : s
                                        ));
                                      }}
                                      rows={2}
                                      className="w-full bg-black/50 border border-white/10 rounded px-1.5 py-0.5 text-[8px] text-white/70 focus:outline-none focus:border-[#c8f135]/40 resize-none leading-normal font-sans"
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const activeSequence = getActiveWalkthroughSequence();
                                const newIdx = continuousSegments.length;
                                const fromRoom = activeSequence[newIdx % activeSequence.length]?.label || `Room`;
                                setContinuousSegments((prev: any[]) => [
                                  ...prev,
                                  {
                                    segmentIndex: newIdx,
                                    script: `Walking around the ${fromRoom}`,
                                    prompt: `Continuous camera walkthrough showing the details of ${fromRoom}.`
                                  }
                                ]);
                                setSelectedContinuousSegments((prev: Set<number>) => {
                                  const newSet = new Set(prev);
                                  newSet.add(newIdx);
                                  return newSet;
                                });
                                showToast('Added new 10s walkthrough segment!', 'success');
                              }}
                              className="w-full py-1 bg-white/5 border border-white/10 hover:border-white/20 text-white/70 hover:text-white font-mono text-[7.5px] uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer shrink-0"
                            >
                              + Add 10s Segment
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col flex-1 gap-2">
                            <div className="flex items-center justify-center flex-1 text-center p-4 border border-dashed border-white/10 rounded-xl">
                              <p className="text-[9px] text-white/20 uppercase tracking-wider font-mono">
                                {autoWriteMode ? 'Press "Auto Write" to generate transitions' : 'Paste prompt above to generate segments'}
                              </p>
                            </div>
                            {!autoWriteMode && (
                              <button
                                type="button"
                                onClick={() => {
                                  const activeSequence = getActiveWalkthroughSequence();
                                  setContinuousSegments([
                                    {
                                      segmentIndex: 0,
                                      script: `Welcome to this property tour!`,
                                      prompt: `A beautiful walkthrough starting in the ${activeSequence[0]?.label || 'property'}.`
                                    }
                                  ]);
                                  setSelectedContinuousSegments(new Set([0]));
                                }}
                                className="w-full py-1 bg-white/5 border border-white/10 hover:border-white/20 text-white/70 hover:text-white font-mono text-[7.5px] uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer shrink-0"
                              >
                                + Add 10s Segment
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Continuous Mode Column 3: Walkthrough Actions */}
                      <div className="flex flex-col justify-between p-3 bg-white/5 border border-white/10 rounded-xl space-y-3 font-mono">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[8px] font-mono text-white/55">
                            <span className="uppercase text-white/30">Engine</span>
                            <span className="text-[#c8f135] font-black">OMNI FLASH ⚡</span>
                          </div>
                          
                          {/* Duration Display & Aspect Ratio Select */}
                          <div className="flex items-center justify-between">
                            <span className="text-[8px] font-mono uppercase text-white/30">Total Duration</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[8px] font-black text-[#c8f135]">
                                {continuousSegments.length > 0 ? continuousSegments.length * 10 : Math.max(1, sequenceShotCount - 1) * 10}s
                              </span>
                              
                              {/* Ratio Dropdown Select */}
                              <select
                                value={aspectRatio}
                                onChange={e => setAspectRatio(e.target.value as any)}
                                className="bg-black/50 border border-white/10 px-1.5 py-0.5 rounded text-[8px] font-mono font-black text-[#c8f135] outline-none cursor-pointer hover:border-white/20 transition-colors"
                              >
                                <option value="9:16" className="bg-[#0e0e10] text-white">9:16</option>
                                <option value="16:9" className="bg-[#0e0e10] text-white">16:9</option>
                                <option value="1:1" className="bg-[#0e0e10] text-white">1:1</option>
                              </select>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[8px] font-mono text-white/55 border-t border-white/5 pt-1.5">
                            <span className="uppercase text-white/30">Specs</span>
                            <span>{sequenceShotCount} shots · {continuousSegments.length > 0 ? continuousSegments.length * 10 : Math.max(1, sequenceShotCount - 1) * 10}s walkthrough</span>
                          </div>
                        </div>

                        {/* Action trigger */}
                        <div className="space-y-1.5">
                          {(sequenceShotCount >= 2 || !autoWriteMode || rooms.some((r: any) => r.images && r.images.length > 0)) ? (
                            <button data-zl-action="generate"
                              onClick={() => generateContinuousVideo()}
                              disabled={isGeneratingContinuousVideo || continuousSegments.length === 0}
                              className={`w-full py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${
                                isGeneratingContinuousVideo || continuousSegments.length === 0
                                  ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5'
                                  : 'bg-[#c8f135] text-black hover:bg-[#d4ff3a] border border-[#c8f135] shadow-[0_0_15px_rgba(200,241,53,0.2)]'
                              }`}
                            >
                              {isGeneratingContinuousVideo ? (
                                <><Loader2 size={10} className="animate-spin" />{videoProgressMsg}</>
                              ) : (
                                <><Film size={10} /> Gen Walkthrough (⚡ {getCurrentCost(false, 10) * Math.max(1, continuousSegments.length)})</>
                              )}
                            </button>
                          ) : (
                            <div className="text-[9px] text-white/30 text-center py-2.5 border border-dashed border-white/10 rounded-xl">
                              Upload at least 2 photos
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                </div>
              </motion.div>
            </motion.div>
          </div>
        )}
      </div>

  );
}
