import React from 'react';
import {
  Send,
  Loader2,
  RefreshCw,
  Sparkles,
  Bot,
  Settings2,
  Palette,
  Type,
  Image,
  Film,
  Diamond,
  Apple,
  Flame,
  Layers,
  Zap,
  Box,
  CircleDot,
  Monitor,
  Smartphone,
  Globe,
  Feather,
  Hexagon,
  Square,
  Triangle,
  Star,
  Crown,
  Gem,
  Focus,
  Aperture,
  Sun,
  Moon,
  ChevronDown,
  LayoutGrid,
  X,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  IMAGE_MODELS,
  DESIGN_SYSTEMS,
  ART_DIRECTIONS,
  DESIGN_INTENSITY,
  ICON_STYLES,
  TYPOGRAPHY_SYSTEMS,
  CAROUSEL_TYPES,
} from '../carouselConstants';

export function CarouselChatSidebar({ studio }) {
  const {
    selectedType,
    reset,
    resetAllSettings,
    imageEngine,
    setImageEngine,
    showAdvancedSettings,
    setShowAdvancedSettings,
    artDirection,
    setArtDirection,
    setHasManualArtDirection,
    setTrendMode,
    designIntensity,
    setDesignIntensity,
    iconStyle,
    setIconStyle,
    typography,
    setTypography,
    useBrandVoice,
    setUseBrandVoice,
    brandVoice,
    messages,
    isThinking,
    isGenerating,
    genStatus,
    input,
    setInput,
    handleSend,
    bottomRef,
  } = studio;

  return (
            <div className="w-[360px] flex-shrink-0 flex flex-col border-r border-white/10 bg-black/30">

                {/* Header */}
                <div className="flex items-center gap-2 px-4 py-3 border-b border-white/10 bg-black/20 shrink-0">
                    <LayoutGrid className="w-4 h-4 text-pink-400" />
                    {selectedType ? (() => {
                        const t = CAROUSEL_TYPES.find(x => x.id === selectedType);
                        const IconComponent = t?.icon;
                        return (
                            <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                {IconComponent && <IconComponent className="w-4 h-4 text-pink-400" />}
                                <span className="text-[10px] font-black uppercase tracking-wider text-white/60 truncate">{t?.label}</span>
                                <button
                                    onClick={reset}
                                    className="ml-1 text-[9px] text-white/25 hover:text-white/60 border border-white/10 rounded-full px-1.5 py-0.5 transition-colors shrink-0">
                                    change
                                </button>
                            </div>
                        );
                    })() : (
                        <span className="text-[11px] font-black uppercase tracking-[0.2em] text-white/40 flex-1">ZeroLens AI</span>
                    )}
                    {/* Engine dropdown */}
                    <div className="flex items-center gap-1 shrink-0 relative">
                        <select
                            value={imageEngine}
                            onChange={(e) => setImageEngine(e.target.value)}
                            className={cn(
                                'text-[9px] font-black px-2 py-0.5 rounded-lg border transition-all appearance-none cursor-pointer pr-6',
                                'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]',
                                'focus:outline-none focus:border-pink-500/40'
                            )}
                            title="Select image generation engine"
                        >
                            {IMAGE_MODELS.map(m => {
                                const Icon = m.icon;
                                return (
                                    <option key={m.id} value={m.id} className="bg-[#1a1a2e] text-white flex items-center gap-2">
                                        {m.label} ({m.desc.split('·')[1]?.trim()})
                                    </option>
                                );
                            })}
                        </select>
                        <svg 
                            className="w-3 h-3 text-white/40 absolute right-1.5 pointer-events-none" 
                            fill="none" 
                            stroke="currentColor" 
                            viewBox="0 0 24 24"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </div>

                    {/* Settings Toggle Button — Prominent & Professional */}
                    {(imageEngine === 'gpt-image' || imageEngine === 'nano-banana-2') && (
                        <button
                            onClick={() => setShowAdvancedSettings(v => !v)}
                            className={cn(
                                'flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all shrink-0 ml-3',
                                'text-xs font-semibold tracking-wide',
                                showAdvancedSettings
                                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.3)]'
                                    : 'bg-gradient-to-r from-slate-800/80 to-slate-700/80 border-slate-600/50 text-slate-300 hover:text-white hover:border-slate-500'
                            )}>
                            <Settings2 className="w-4 h-4" />
                            <span>Settings</span>
                            {showAdvancedSettings && <X className="w-3 h-3 ml-1" />}
                        </button>
                    )}
                </div>

                {/* Professional Settings Panel */}
                {(imageEngine === 'gpt-image' || imageEngine === 'nano-banana-2') && showAdvancedSettings && (
                    <div className="px-4 py-4 border-b border-white/10 bg-gradient-to-b from-slate-900/90 to-slate-950/90 backdrop-blur-xl space-y-4">
                        
                        {/* Section: Art Direction */}
                        <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                <Palette className="w-4 h-4 text-purple-400" />
                                <span>Art Direction</span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                                {ART_DIRECTIONS.map(dir => {
                                    const Icon = dir.icon;
                                    return (
                                        <button
                                            key={dir.id}
                                            onClick={() => { setArtDirection(dir.id); setHasManualArtDirection(true); setTrendMode(null); }}
                                            title={dir.desc}
                                            className={cn(
                                                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all',
                                                'text-xs font-medium',
                                                artDirection === dir.id
                                                    ? 'bg-purple-500/20 border-purple-500/50 text-purple-300 shadow-[0_0_10px_rgba(168,85,247,0.2)]'
                                                    : 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                                            )}>
                                            <Icon className="w-3.5 h-3.5" />
                                            <span>{dir.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Section: Design Intensity */}
                        <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                                <Layers className="w-4 h-4 text-cyan-400" />
                                <span>Design Intensity</span>
                            </div>
                            <div className="flex items-center gap-2">
                                {[
                                    { id: 'minimal', icon: CircleDot, label: 'Minimal' },
                                    { id: 'balanced', icon: Layers, label: 'Balanced' },
                                    { id: 'aggressive', icon: Zap, label: 'Bold' },
                                ].map(int => {
                                    const Icon = int.icon;
                                    return (
                                <button
                                    key={int.id}
                                    onClick={() => setDesignIntensity(int.id)}
                                    title={int.label}
                                    className={cn(
                                        'flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full border transition-all',
                                        designIntensity === int.id
                                            ? 'bg-orange-500/20 border-orange-500/40 text-orange-400'
                                            : 'bg-white/[0.03] border-white/10 text-white/30 hover:text-white/60'
                                    )}>
                                    <Icon className="w-3 h-3" />
                                    <span>{int.label}</span>
                                </button>
                            );
                            })}
                        </div>
                    </div>

                        {/* Icon Style */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[9px] text-white/40 font-black uppercase tracking-wider">Icons</span>
                            {[
                                { id: 'minimal', label: 'Thin' },
                                { id: 'outline', label: 'Line' },
                                { id: 'filled', label: 'Solid' },
                                { id: 'neon', label: 'Neon' },
                                { id: 'chrome', label: 'Chrome' },
                                { id: 'glass', label: 'Glass' },
                            ].map(icon => (
                                <button
                                    key={icon.id}
                                    onClick={() => setIconStyle(icon.id)}
                                    className={cn(
                                        'text-[9px] font-black px-2 py-0.5 rounded-full border transition-all',
                                        iconStyle === icon.id
                                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                                            : 'bg-white/[0.03] border-white/10 text-white/30 hover:text-white/60'
                                    )}>
                                    {icon.label}
                                </button>
                            ))}
                        </div>

                        {/* Typography */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[9px] text-white/40 font-black uppercase tracking-wider">Type</span>
                            {[
                                { id: 'cinematic', icon: Film, label: 'Cinematic' },
                                { id: 'luxury', icon: Diamond, label: 'Luxury' },
                                { id: 'apple', icon: Apple, label: 'Apple' },
                                { id: 'streetwear', icon: Flame, label: 'Bold' },
                                { id: 'tech', icon: Zap, label: 'Tech' },
                                { id: 'editorial', icon: Type, label: 'Editorial' },
                                { id: 'minimal', icon: Square, label: 'Minimal' },
                            ].map(type => (
                                <button
                                    key={type.id}
                                    onClick={() => setTypography(type.id)}
                                    title={TYPOGRAPHY_SYSTEMS[type.id]?.heading?.slice(0, 50)}
                                    className={cn(
                                        'flex items-center gap-1 px-2 py-1 rounded-full border transition-all text-[9px] font-black',
                                        typography === type.id
                                            ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-400'
                                            : 'bg-white/[0.03] border-white/10 text-white/30 hover:text-white/60'
                                    )}>
                                    <type.icon className="w-3 h-3" />
                                    <span>{type.label}</span>
                                </button>
                            ))}
                        </div>
                        
                        {/* Reset Settings Button */}
                        <button
                            onClick={resetAllSettings}
                            className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400/80 text-xs font-semibold tracking-wide hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/50 transition-all"
                            title="Reset all settings to defaults"
                        >
                            <RefreshCw className="w-4 h-4" />
                            Reset All Settings
                        </button>
                    </div>
                )}

                {/* Brand Voice Toggle */}
                {brandVoice?.brandName && (
                    <div className="px-4 py-2 border-b border-white/8 bg-black/20 shrink-0">
                        <button
                            onClick={() => setUseBrandVoice(v => !v)}
                            className={cn(
                                'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-all',
                                useBrandVoice ? 'border-[#D4FF00]/40 bg-[#D4FF00]/5' : 'border-white/10 bg-white/[0.02] hover:border-white/20'
                            )}>
                            <div className={cn(
                                'w-4 h-4 rounded border-2 flex items-center justify-center shrink-0',
                                useBrandVoice ? 'border-[#D4FF00] bg-[#D4FF00]' : 'border-white/30'
                            )}>
                                {useBrandVoice && <span className="text-black text-[9px] font-black">✓</span>}
                            </div>
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                                {brandVoice.logoUrl && (
                                    <img src={brandVoice.logoUrl} className="w-5 h-5 rounded object-contain bg-white/10" alt="logo" />
                                )}
                                <div className="min-w-0">
                                    <p className="text-[10px] font-black text-white/70 truncate">{brandVoice.brandName}</p>
                                    <p className="text-[9px] text-white/30 truncate">{brandVoice.tagline || brandVoice.whatTheyDo || 'Brand Voice Active'}</p>
                                </div>
                            </div>
                            <span className={cn('text-[9px] font-black uppercase tracking-wider shrink-0', useBrandVoice ? 'text-[#D4FF00]' : 'text-white/20')}>
                                {useBrandVoice ? 'ON' : 'OFF'}
                            </span>
                        </button>
                    </div>
                )}

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                    {!selectedType && (
                        <div className="flex flex-col items-center justify-center h-full gap-3 text-center py-8">
                            <Palette className="w-12 h-12 text-pink-400" />
                            <p className="text-white/50 font-black text-sm uppercase tracking-wider">ZeroLens Carousel</p>
                            <p className="text-white/20 text-xs max-w-[200px] leading-relaxed">Pick a carousel type to start.</p>
                        </div>
                    )}
                    {messages.map((m, i) => (
                        <div key={i} className={cn('flex gap-2', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                            {m.role === 'assistant' && (
                                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-pink-500 to-orange-500 flex items-center justify-center shrink-0 mt-0.5">
                                    <Bot className="w-3 h-3 text-white" />
                                </div>
                            )}
                            <div className={cn(
                                'max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words',
                                m.role === 'user'
                                    ? 'bg-white/10 text-white rounded-tr-sm'
                                    : 'bg-gradient-to-br from-[#1a1a2e] to-[#16213e] border border-white/10 text-white/80 rounded-tl-sm'
                            )}>
                                {m.text}
                                {m.promptRecommendation && (
                                    <div className="mt-3 p-3 bg-pink-500/10 border border-pink-500/20 rounded-xl space-y-2 select-text">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[9px] font-black text-pink-400 uppercase tracking-widest flex items-center gap-1">
                                                <Sparkles className="w-3 h-3 text-pink-400" /> Hermes Recommendation
                                            </span>
                                            <span className="text-[8px] bg-white/5 border border-white/10 text-white/50 px-1.5 py-0.5 rounded uppercase font-bold font-mono">
                                                {m.promptRecommendation.suggestedModel}
                                            </span>
                                        </div>
                                        <p className="text-[10px] text-white/40 uppercase tracking-wider font-bold">Recommended Prompt:</p>
                                        <div className="text-[11px] text-white bg-black/40 p-2 rounded-lg border border-white/5 font-mono select-all whitespace-pre-wrap leading-normal font-bold">
                                            {m.promptRecommendation.expertPrompt}
                                        </div>
                                        <div className="flex items-center gap-2 pt-1">
                                            <button
                                                onClick={() => {
                                                    setInput(m.promptRecommendation.expertPrompt);
                                                }}
                                                className="px-2 py-1 bg-pink-500 hover:bg-pink-600 active:scale-95 text-white text-[9px] font-black rounded uppercase tracking-wider transition-all flex items-center gap-1"
                                            >
                                                Use Prompt
                                            </button>
                                            {m.promptRecommendation.parameters && (
                                                <div className="text-[8px] text-white/30 font-mono">
                                                    {Object.entries(m.promptRecommendation.parameters).map(([k, v]) => `${k}: ${v}`).join(' | ')}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                    {isThinking && (
                        <div className="flex gap-2 justify-start">
                            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-pink-500 to-orange-500 flex items-center justify-center shrink-0 mt-0.5">
                                <Bot className="w-3 h-3 text-white" />
                            </div>
                            <div className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] border border-white/10 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5">
                                {[0, 1, 2].map(i => (
                                    <span key={i} className="w-1.5 h-1.5 rounded-full bg-pink-400/60 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                                ))}
                            </div>
                        </div>
                    )}
                    <div ref={bottomRef} />
                </div>

                {/* Generation progress bar */}
                {isGenerating && (
                    <div className="px-4 py-2.5 border-t border-white/8 bg-black/30 shrink-0">
                        <div className="flex items-center gap-2 mb-1.5">
                            <Loader2 className="w-3 h-3 text-pink-400 animate-spin shrink-0" />
                            <span className="text-[10px] text-white/40">{genStatus}</span>
                        </div>
                        <div className="h-0.5 bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-pink-500 to-orange-500 rounded-full animate-pulse w-2/3" />
                        </div>
                    </div>
                )}

                {/* Input */}
                <div className="p-3 border-t border-white/10 flex gap-2 items-end shrink-0">
                    <textarea
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                        placeholder={selectedType ? 'Reply here… (Enter to send)' : 'Pick a carousel type first →'}
                        rows={1}
                        disabled={!selectedType || isGenerating}
                        className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 outline-none focus:border-pink-500/40 resize-none transition-colors disabled:opacity-40"
                    />
                    <button
                        onClick={handleSend}
                        disabled={!input.trim() || isThinking || !selectedType || isGenerating}
                        className="p-2 rounded-xl bg-gradient-to-br from-pink-500 to-orange-500 text-white disabled:opacity-30 disabled:cursor-not-allowed hover:scale-105 active:scale-95 transition-all shrink-0">
                        <Send className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>
  );
}
