import { Robot, FilmSlate, GearSix, CaretLeft, CaretRight, FolderOpen, ShieldCheck, VideoCamera, Coins, SquaresFour, Megaphone, UserFocus, MicrophoneStage, UsersThree, ChatCircle, Microphone, Palette, Cpu, Kanban, ArrowsClockwise, MagicWand, Sparkle, Scissors, Lightning } from '@phosphor-icons/react'

import logo from '../../assets/acs-icon.svg'
import BrandLogo from '../common/BrandLogo'
import { cn } from '../../lib/utils'
import { useEffect, useState, useRef } from 'react'
import { useAppStore } from '../../store'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { supabase } from '../../lib/supabase'
import { useShorts } from '../../hooks/useShorts'

function SidebarNavItem({ item, activeTab, setActiveTab, isCollapsed, mouseY, onItemClick }) {
    const ref = useRef(null);
    const isCollapsedRef = useRef(isCollapsed);
    useEffect(() => {
        isCollapsedRef.current = isCollapsed;
    }, [isCollapsed]);

    const scaleSync = useTransform(mouseY, (val) => {
        if (!ref.current || val === Infinity) return 1;
        const bounds = ref.current.getBoundingClientRect();
        const center = bounds.y + bounds.height / 2;
        const dist = Math.abs(val - center);
        const t = Math.max(0, 1 - dist / 100); // 100px falloff range
        const power = 1 - (1 - t) ** 2;
        return 1 + (isCollapsedRef.current ? 0.75 : 0.22) * power;
    });

    const scale = useSpring(scaleSync, { mass: 0.1, stiffness: 200, damping: 20 });

    const zIndexSync = useTransform(mouseY, (val) => {
        if (!ref.current || val === Infinity) return 1;
        const bounds = ref.current.getBoundingClientRect();
        const center = bounds.y + bounds.height / 2;
        const dist = Math.abs(val - center);
        return dist < 50 ? 20 : 1;
    });
    const zIndex = useSpring(zIndexSync, { mass: 0.1, stiffness: 400, damping: 30 });
    const zIndexRounded = useTransform(zIndex, Math.round);

    const isActive = activeTab === item.id;

    return (
        <motion.button
            ref={ref}
            whileTap={{ scale: 0.95 }}
            style={{
                scale,
                zIndex: zIndexRounded,
                transformOrigin: isCollapsed ? 'center' : 'left center',
                position: 'relative'
            }}
            onClick={() => {
                if (item.onClick) item.onClick();
                else setActiveTab(item.id);
                if (onItemClick) onItemClick();
            }}
            className={cn(
                "w-full flex items-center py-2.5 rounded-xl border-[1px] border-transparent group/navitem overflow-visible relative transition-[background-color,border-color,color,opacity] duration-300",
                isActive
                    ? `bg-white/5 border-white/20 ${item.glow}`
                    : "text-white/40 hover:text-white",
                isCollapsed ? "justify-center px-0 gap-0" : "px-2 gap-2"
            )}
            title={isCollapsed ? item.label : ''}
        >
            {/* Remove colored overlay as it is not aligned correctly */}

            <item.icon 
                weight="duotone"
                className={cn(
                    "w-4.5 h-4.5 min-w-[18px] transition-all duration-300 z-10 shrink-0",
                    isActive ? item.color : `group-hover/navitem:rotate-12 ${item.hoverColor}`
                )} 
            />

            <span className={cn(
                "text-[11px] font-bold uppercase tracking-wider transition-all z-10 whitespace-nowrap",
                isActive ? item.color : item.hoverColor,
                isCollapsed
                    ? "opacity-0 -translate-x-2 pointer-events-none duration-150 delay-0 w-0 overflow-hidden"
                    : "opacity-100 translate-x-0 duration-200 delay-[220ms] ml-2"
            )}>
                {item.label}
            </span>
        </motion.button>
    );
}

export function Sidebar({ activeTab, setActiveTab, isCollapsed, toggleCollapse, setIsCollapsed }) {
    const mouseY = useMotionValue(Infinity);
    const { runtimeMode, apiKey, setApiKey, checkRuntimeMode, userProfile } = useAppStore();
    const isLocalhost = typeof window !== 'undefined' && (
        window.location.hostname === 'localhost' || 
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname.endsWith('.local')
    );
    const isAdmin = userProfile?.email === 'premspaw@gmail.com' || isLocalhost;

    // Auto-collapse state (auto-collapses after 5 seconds of inactivity)
    const autoCollapseTimerRef = useRef(null);

    const collapseSidebar = () => {
        if (!isCollapsed) {
            if (typeof setIsCollapsed === 'function') {
                setIsCollapsed(true);
            } else if (typeof toggleCollapse === 'function') {
                toggleCollapse();
            }
        }
    };

    const expandSidebar = () => {
        if (isCollapsed) {
            if (typeof setIsCollapsed === 'function') {
                setIsCollapsed(false);
            } else if (typeof toggleCollapse === 'function') {
                toggleCollapse();
            }
        }
    };

    const clearAutoCollapse = () => {
        if (autoCollapseTimerRef.current) {
            clearTimeout(autoCollapseTimerRef.current);
            autoCollapseTimerRef.current = null;
        }
    };

    const scheduleAutoCollapse = (delay = 5000) => {
        clearAutoCollapse();
        if (isCollapsed) return;
        autoCollapseTimerRef.current = setTimeout(() => {
            collapseSidebar();
        }, delay);
    };

    // Auto-collapse after 5 seconds whenever the sidebar is open
    useEffect(() => {
        if (!isCollapsed) {
            scheduleAutoCollapse(5000);
        } else {
            clearAutoCollapse();
        }
        return () => clearAutoCollapse();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isCollapsed]);

    const handleActivity = () => {
        if (!isCollapsed) {
            scheduleAutoCollapse(5000);
        }
    };

    useEffect(() => {
        checkRuntimeMode();
    }, [checkRuntimeMode]);

    const navItems = [
        { id: 'edits', label: 'AI Reel Editor', icon: Scissors, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.35)]' },
        { id: 'ugc', label: 'UGC Engine', icon: UsersThree, color: 'text-amber-400', bgColor: 'bg-amber-400', hoverColor: 'group-hover/navitem:text-amber-400', glow: 'shadow-[0_0_15px_rgba(251,191,36,0.1)]' },
        { id: 'avatar', label: 'Avatar Studio', icon: UserFocus, color: 'text-emerald-400', bgColor: 'bg-emerald-400', hoverColor: 'group-hover/navitem:text-emerald-400', glow: 'shadow-[0_0_15px_rgba(52,211,153,0.1)]' },
        { id: 'living-avatar', label: 'Living Avatar', icon: ChatCircle, color: 'text-[#00FFFF]', bgColor: 'bg-[#00FFFF]', hoverColor: 'group-hover/navitem:text-[#00FFFF]', glow: 'shadow-[0_0_15px_rgba(0,255,255,0.15)]' },
        { id: 'cinematic-studio', label: 'Cinema Studio', icon: FilmSlate, color: 'text-fuchsia-400', bgColor: 'bg-fuchsia-400', hoverColor: 'group-hover/navitem:text-fuchsia-400', glow: 'shadow-[0_0_15px_rgba(232,121,249,0.15)]' },
        { id: 'studio', label: 'Studio Generator', icon: VideoCamera, color: 'text-violet-400', bgColor: 'bg-violet-400', hoverColor: 'group-hover/navitem:text-violet-400', glow: 'shadow-[0_0_15px_rgba(167,139,250,0.25)]' },
        { id: 'marketing', label: 'Marketing', icon: Megaphone, color: 'text-rose-400', bgColor: 'bg-rose-400', hoverColor: 'group-hover/navitem:text-rose-400', glow: 'shadow-[0_0_15px_rgba(251,113,133,0.1)]' },
        { id: 'templates', label: '9:16 Templates', icon: Sparkle, color: 'text-[#c8f135]', bgColor: 'bg-[#c8f135]', hoverColor: 'group-hover/navitem:text-[#c8f135]', glow: 'shadow-[0_0_15px_rgba(200,241,53,0.3)]' },
        { id: 'remix', label: 'Remix Studio', icon: ArrowsClockwise, color: 'text-[#D4FF00]', bgColor: 'bg-[#D4FF00]', hoverColor: 'group-hover/navitem:text-[#D4FF00]', glow: 'shadow-[0_0_15px_rgba(212,255,0,0.25)]' },
        { id: 'carousel', label: 'Carousel Studio', icon: SquaresFour, color: 'text-pink-400', bgColor: 'bg-pink-400', hoverColor: 'group-hover/navitem:text-pink-400', glow: 'shadow-[0_0_15px_rgba(236,72,153,0.15)]' },
        { id: 'storyboard', label: 'Storyboard', icon: MagicWand, color: 'text-amber-400', bgColor: 'bg-amber-400', hoverColor: 'group-hover/navitem:text-amber-400', glow: 'shadow-[0_0_15px_rgba(251,191,36,0.25)]' },
        { id: 'mcp-connection', label: 'MCP Connection', icon: Cpu, color: 'text-[#c8f135]', bgColor: 'bg-[#c8f135]', hoverColor: 'group-hover/navitem:text-[#c8f135]', glow: 'shadow-[0_0_15px_rgba(200,241,53,0.25)]' },
        { id: 'brand-voice', label: 'Brand Voice', icon: MicrophoneStage, color: 'text-[#D4FF00]', bgColor: 'bg-[#D4FF00]', hoverColor: 'group-hover/navitem:text-[#D4FF00]', glow: 'shadow-[0_0_15px_rgba(212,255,0,0.15)]' },
        { id: 'yourvoice', label: 'Your Voice', icon: Microphone, color: 'text-[#c8f135]', bgColor: 'bg-[#c8f135]', hoverColor: 'group-hover/navitem:text-[#c8f135]', glow: 'shadow-[0_0_15px_rgba(200,241,53,0.3)] sidebar-glow-pulse' },
        { id: 'project-box', label: 'Project Box', icon: Kanban, color: 'text-cyan-400', bgColor: 'bg-cyan-400', hoverColor: 'group-hover/navitem:text-cyan-400', glow: 'shadow-[0_0_15px_rgba(6,182,212,0.25)]', onClick: () => useAppStore.getState().openProjectVault() },
        { id: 'assets', label: 'Assets Library', icon: FolderOpen, color: 'text-[#AADD00]', bgColor: 'bg-[#AADD00]', hoverColor: 'group-hover/navitem:text-[#AADD00]', glow: 'shadow-[0_0_15px_rgba(96,165,250,0.1)]' },
        { id: 'styles', label: 'Styles', icon: Palette, color: 'text-purple-400', bgColor: 'bg-purple-400', hoverColor: 'group-hover/navitem:text-purple-400', glow: 'shadow-[0_0_15px_rgba(192,132,252,0.25)]' },
        { id: 'agent', label: 'Director Agent', icon: Robot, color: 'text-violet-400', bgColor: 'bg-violet-400', hoverColor: 'group-hover/navitem:text-violet-400', glow: 'shadow-[0_0_15px_rgba(167,139,250,0.2)]' },
        { id: 'admin', label: 'Admin', icon: ShieldCheck, color: 'text-red-500', bgColor: 'bg-red-500', hoverColor: 'group-hover/navitem:text-red-500', glow: 'shadow-[0_0_15px_rgba(248,113,113,0.1)]' },
    ]

    const { shorts, refresh } = useShorts()
    const fetchUserProfile = useAppStore(state => state.fetchUserProfile)

    useEffect(() => {
        const checkUser = async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (user) {
                await fetchUserProfile(user.id)
                refresh()
            }
        }
        checkUser()
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []) // intentionally run once on mount only

    const filteredNavItems = navItems.filter(item => {
        if (!isAdmin) {
            const allowedForRegular = new Set([
                'edits',
                'ugc',
                'avatar',
                'cinematic-studio',
                'studio',
                'marketing',
                'templates',
                'styles',
                'remix',
                'brand-voice',
                'yourvoice'
            ]);
            if (!allowedForRegular.has(item.id)) return false;
        }
        return true;
    });

    return (
        <aside
            onMouseMove={(e) => {
                mouseY.set(e.clientY);
                handleActivity();
            }}
            onMouseEnter={handleActivity}
            onMouseLeave={() => {
                mouseY.set(Infinity);
                handleActivity();
            }}
            className={cn(
                "border-r border-white/10 surface-glass flex flex-col z-50 relative h-full min-h-0 overflow-hidden transition-[width] duration-[350ms] ease-[cubic-bezier(0.4,0,0.2,1)]",
                isCollapsed ? "w-12" : "w-48"
            )}>

            {/* Header — shrink-0 so it never compresses */}
            <div className={cn(
                "pt-1.5 pb-1 px-4 flex items-center transition-all duration-300 shrink-0",
                isCollapsed ? "justify-center" : "justify-between"
            )}>
                <button onClick={() => setActiveTab(isAdmin ? 'home' : 'ugc')} className="flex items-center gap-2 hover:opacity-80 transition-opacity focus:outline-none group">
                    <BrandLogo
                        size={isCollapsed ? 28 : 42}
                        className={cn("transition-all duration-300 drop-shadow-[0_0_12px_rgba(212,255,0,0.4)]", isCollapsed ? "w-7 h-7" : "w-11 h-11")}
                    />

                    <div className={cn(
                        "flex flex-col items-start mt-1 transition-all overflow-hidden",
                        isCollapsed
                            ? "opacity-0 w-0 -translate-x-2 duration-150 delay-0"
                            : "opacity-100 w-auto ml-2 translate-x-0 duration-200 delay-[220ms]"
                    )}>
                        <h1 className="text-[18px] font-black text-metallic tracking-tighter uppercase italic leading-none whitespace-nowrap">
                            ZEROLENS
                        </h1>
                        <p className="text-[7.5px] text-white/25 font-semibold mt-0.5 tracking-wide whitespace-nowrap">Direct without a camera.</p>
                    </div>
                </button>
            </div>

            {/* Nav — flex-1 + min-h-0 lets it scroll when content overflows */}
            <nav
                className="flex-1 min-h-0 px-2 pt-1.5 space-y-1.5 relative overflow-y-auto overflow-x-hidden custom-scrollbar"
                onMouseLeave={() => mouseY.set(Infinity)}
            >
                {filteredNavItems.map((item) => (
                    <SidebarNavItem
                        key={item.id}
                        item={item}
                        activeTab={activeTab}
                        setActiveTab={setActiveTab}
                        isCollapsed={isCollapsed}
                        mouseY={mouseY}
                        onItemClick={collapseSidebar}
                    />
                ))}
            </nav>

            {/* Footer — Clean Account, Settings & Shorts Dock */}
            <div className={cn("border-t border-white/[0.08] shrink-0 bg-[#07070b]/95 backdrop-blur-xl", isCollapsed ? "p-1.5 space-y-1.5" : "p-2.5 space-y-2")}>
                {isCollapsed ? (
                    <div className="flex flex-col items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setActiveTab('pricing')}
                            className="w-8 h-8 rounded-xl bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 border border-[#D5FF40]/25 text-[#D5FF40] flex items-center justify-center transition-all cursor-pointer"
                            title={`${shorts} Shorts — Top Up`}
                        >
                            <Lightning weight="duotone" className="w-4 h-4" />
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('settings')}
                            className={cn(
                                "relative w-8 h-8 rounded-xl border transition-all cursor-pointer flex items-center justify-center overflow-hidden",
                                activeTab === 'settings'
                                    ? "border-[#D5FF40] bg-[#D5FF40]/15 shadow-[0_0_12px_rgba(213,255,64,0.3)]"
                                    : "border-white/15 bg-white/[0.04] hover:border-white/30"
                            )}
                            title="Account & Settings"
                        >
                            {userProfile?.avatar_url ? (
                                <img src={userProfile.avatar_url} alt="" className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-[11px] font-black text-[#D5FF40] uppercase">
                                    {(userProfile?.full_name || userProfile?.name || userProfile?.email || 'U').charAt(0).toUpperCase()}
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={toggleCollapse}
                            className="w-8 h-7 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer"
                            title="Expand Sidebar"
                        >
                            <CaretRight weight="bold" className="w-4 h-4" />
                        </button>
                    </div>
                ) : (
                    <>
                        {/* Clean Shorts Balance Row */}
                        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <Lightning weight="duotone" className="w-3.5 h-3.5 text-[#D5FF40] shrink-0" />
                                <span className="text-[11px] font-extrabold text-white tabular-nums">{shorts}</span>
                                <span className="text-[9px] text-zinc-400 font-semibold uppercase tracking-wider">Shorts</span>
                            </div>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveTab('pricing');
                                }}
                                className="text-[9px] font-bold text-black bg-[#D5FF40] hover:bg-[#e2ff66] px-2 py-0.5 rounded-md transition-colors cursor-pointer shrink-0"
                            >
                                Top Up
                            </button>
                        </div>

                        {/* Clean Account & Settings Row */}
                        <button
                            type="button"
                            onClick={() => setActiveTab('settings')}
                            className={cn(
                                "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl border transition-all cursor-pointer group/prof text-left",
                                activeTab === 'settings'
                                    ? "bg-[#D5FF40]/10 border-[#D5FF40]/40"
                                    : "bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.07] hover:border-white/15"
                            )}
                            title="Open Settings & Profile"
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                                    {userProfile?.avatar_url ? (
                                        <img src={userProfile.avatar_url} alt="" className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-[11px] font-black text-[#D5FF40] uppercase">
                                            {(userProfile?.full_name || userProfile?.name || userProfile?.email || 'U').charAt(0).toUpperCase()}
                                        </span>
                                    )}
                                </div>
                                <div className="flex flex-col min-w-0">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="text-[11px] font-bold text-white truncate group-hover/prof:text-[#D5FF40] transition-colors">
                                            {userProfile?.full_name || userProfile?.name || (userProfile?.email ? userProfile.email.split('@')[0] : 'Account')}
                                        </span>
                                        <span className="text-[8px] font-mono font-bold px-1.5 py-0.2 rounded bg-white/[0.08] text-zinc-300 shrink-0 uppercase">
                                            {isAdmin ? 'Admin' : (userProfile?.tier || 'Free')}
                                        </span>
                                    </div>
                                    <span className="text-[9px] text-zinc-500 truncate">
                                        Settings &amp; Billing
                                    </span>
                                </div>
                            </div>

                            <GearSix
                                weight="duotone"
                                className={cn(
                                    "w-4 h-4 text-zinc-400 group-hover/prof:text-white group-hover/prof:rotate-45 transition-all shrink-0",
                                    activeTab === 'settings' && "text-[#D5FF40]"
                                )}
                            />
                        </button>

                        {/* Collapse Toggle */}
                        <button
                            type="button"
                            onClick={toggleCollapse}
                            className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[10px] text-zinc-500 hover:text-white hover:bg-white/[0.04] rounded-lg transition-colors cursor-pointer"
                        >
                            <CaretLeft weight="bold" className="w-3.5 h-3.5" />
                            <span className="font-semibold uppercase tracking-wider">Collapse</span>
                        </button>
                    </>
                )}
            </div>
        </aside>
    )
}
