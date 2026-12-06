import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import {
    Icon3DEdits,
    Icon3DAI,
    Icon3DImage,
    Icon3DUGC,
    Icon3DAvatar,
    Icon3DLivingAvatar,
    Icon3DStudio,
    Icon3DMarketing,
    Icon3DTemplates,
    Icon3DRemix,
    Icon3DMCP,
    Icon3DBrandVoice,
    Icon3DYourVoice,
    Icon3DAssets,
    Icon3DAdmin,
    Icon3DShorts,
    Icon3DSettings,
    Icon3DRealEstate,
} from './Sidebar3DIcons'

import BrandLogo from '../common/BrandLogo'
import { cn } from '../../lib/utils'
import { useEffect, useRef } from 'react'
import { useAppStore } from '../../store'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { supabase } from '../../lib/supabase'
import { useShorts } from '../../hooks/useShorts'
import { isSignedInUser, redirectToAuthForGeneration } from '../../utils/authRedirect'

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
        const t = Math.max(0, 1 - dist / 95); // 95px falloff range
        const power = 1 - (1 - t) ** 2;
        return 1 + (isCollapsedRef.current ? 0.12 : 0.14) * power;
    });

    const scale = useSpring(scaleSync, { mass: 0.1, stiffness: 220, damping: 20 });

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
    const Icon3D = item.icon;

    return (
        <motion.button
            ref={ref}
            whileTap={{ scale: 0.94 }}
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
                "w-full flex rounded-xl border-[1px] group/navitem overflow-visible relative transition-[background-color,border-color,color,box-shadow,opacity] duration-300",
                isActive
                    ? `bg-white/[0.08] border-white/20 ${item.glow}`
                    : "border-transparent text-white/60 hover:text-white hover:bg-white/[0.04] hover:border-white/[0.08]",
                isCollapsed
                    ? "flex-col items-center justify-center py-1.5 px-1 gap-1"
                    : "flex-row items-center py-2 px-2 gap-2.5"
            )}
            title={isCollapsed ? item.label : ''}
        >
            {/* Active Left Accent Pill */}
            {isActive && (
                <span
                    aria-hidden="true"
                    className={cn(
                        "absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full transition-all",
                        item.bgColor
                    )}
                />
            )}

            {/* Sculpted 3D Icon */}
            <div className={cn(
                "relative flex items-center justify-center shrink-0 transition-transform duration-300",
                isActive
                    ? "scale-105"
                    : "group-hover/navitem:scale-110 group-hover/navitem:-translate-y-[1px] group-hover/navitem:-rotate-2"
            )}>
                <Icon3D
                    active={isActive}
                    className={cn(
                        "transition-all duration-300 z-10",
                        isCollapsed ? "w-6 h-6 min-w-[24px]" : "w-6 h-6 min-w-[24px]"
                    )}
                />
            </div>

            {isCollapsed ? (
                <span
                    className={cn(
                        "text-[8.5px] leading-none tracking-tight whitespace-nowrap truncate max-w-full z-10 transition-colors duration-200",
                        isActive
                            ? "text-white font-bold"
                            : "text-white/85 font-semibold group-hover/navitem:text-white"
                    )}
                >
                    {item.shortLabel || item.label}
                </span>
            ) : (
                <span className={cn(
                    "text-[11px] font-bold uppercase tracking-wider transition-all z-10 whitespace-nowrap opacity-100 translate-x-0 duration-200 delay-[120ms]",
                    isActive ? item.color : item.hoverColor
                )}>
                    {item.label}
                </span>
            )}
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
        { id: 'edits', label: 'AI Reel Editor', shortLabel: 'Edits', icon: Icon3DEdits, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_20px_rgba(213,255,64,0.32)]' },
        { id: 'ai', label: 'AI', shortLabel: 'AI', icon: Icon3DAI, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_20px_rgba(213,255,64,0.32)]' },
        { id: 'image', label: 'Image', shortLabel: 'Image', icon: Icon3DImage, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_20px_rgba(213,255,64,0.32)]' },
        { id: 'ugc', label: 'UGC Engine', shortLabel: 'UGC', icon: Icon3DUGC, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.3)]' },
        { id: 'avatar', label: 'Avatar Character', shortLabel: isAdmin ? 'Char' : 'Avatar', icon: Icon3DAvatar, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.28)]' },
        { id: 'living-avatar', label: 'Living Avatar', shortLabel: 'Avatar', icon: Icon3DLivingAvatar, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.28)]' },
        { id: 'studio', label: 'Cinema Studio', shortLabel: 'Cinema', icon: Icon3DStudio, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.28)]' },
        { id: 'real-estate-studio', label: 'Real Estate Studio', shortLabel: 'Estate', icon: Icon3DRealEstate, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.28)]' },
        { id: 'marketing', label: 'Marketing', shortLabel: 'Market', icon: Icon3DMarketing, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.28)]' },
        { id: 'templates', label: '9:16 Templates', shortLabel: 'Templates', icon: Icon3DTemplates, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.3)]' },
        { id: 'remix', label: 'Remix', shortLabel: 'Remix', icon: Icon3DRemix, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.28)]' },
        { id: 'brand-voice', label: 'Brand Voice', shortLabel: 'Brand', icon: Icon3DBrandVoice, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.26)]' },
        { id: 'yourvoice', label: 'Your Voice', shortLabel: 'Voice', icon: Icon3DYourVoice, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.3)] sidebar-glow-pulse' },
        { id: 'assets', label: 'Assets Library', shortLabel: 'Assets', icon: Icon3DAssets, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.26)]' },
        { id: 'mcp-connection', label: 'MCP Connection', shortLabel: 'MCP', icon: Icon3DMCP, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.28)]' },
        { id: 'admin', label: 'Admin', shortLabel: 'Admin', icon: Icon3DAdmin, color: 'text-[#D5FF40]', bgColor: 'bg-[#D5FF40]', hoverColor: 'group-hover/navitem:text-[#D5FF40]', glow: 'shadow-[0_0_18px_rgba(213,255,64,0.26)]' },
    ]

    const { shorts, refresh } = useShorts()
    const formattedShorts = Number.isInteger(shorts)
        ? String(shorts)
        : Number(shorts || 0).toFixed(2).replace(/\.?0+$/, '')
    const fetchUserProfile = useAppStore(state => state.fetchUserProfile)

    useEffect(() => {
        const checkUser = async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (user) {
                await fetchUserProfile(user.id)
                refresh(user.id)
            }
        }
        checkUser()
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []) // intentionally run once on mount only

    const filteredNavItems = navItems.filter(item => {
        if (!isAdmin) {
            const allowedForRegular = new Set([
                'edits',
                'ai',
                'image',
                'ugc',
                'avatar',
                'studio',
                'real-estate-studio',
                'marketing',
                'templates',
                'remix',
                'brand-voice',
                'yourvoice',
                'assets',
                'mcp-connection'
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
                isCollapsed ? "w-[68px]" : "w-52"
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
                        <p className="text-[7.5px] text-zinc-400 font-semibold mt-0.5 tracking-wide whitespace-nowrap">Direct without a camera.</p>
                    </div>
                </button>
            </div>

            {/* Nav — flex-1 + min-h-0 lets it scroll when content overflows */}
            <nav
                className={cn(
                    "flex-1 min-h-0 pt-1.5 relative overflow-y-auto overflow-x-hidden custom-scrollbar",
                    isCollapsed ? "px-1.5 space-y-1" : "px-2 space-y-1.5"
                )}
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
                            className="w-9 h-9 rounded-xl bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 border border-[#D5FF40]/25 text-[#D5FF40] flex items-center justify-center transition-all cursor-pointer hover:scale-105"
                            title={`${formattedShorts} Shorts — Top Up`}
                        >
                            <Icon3DShorts active className="w-5 h-5" />
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                if (!isSignedInUser(userProfile, isAdmin)) {
                                    redirectToAuthForGeneration({ returnTab: activeTab, silentToast: true });
                                } else {
                                    setActiveTab('settings');
                                }
                            }}
                            className={cn(
                                "relative w-8 h-8 rounded-xl border transition-all cursor-pointer flex items-center justify-center overflow-hidden",
                                activeTab === 'settings'
                                    ? "border-[#D5FF40] bg-[#D5FF40]/15 shadow-[0_0_12px_rgba(213,255,64,0.3)]"
                                    : "border-white/15 bg-white/[0.04] hover:border-white/30"
                            )}
                            title={isSignedInUser(userProfile, isAdmin) ? "Account & Settings" : "Sign In for Free Credits"}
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
                                <Icon3DShorts active className="w-[18px] h-[18px] shrink-0" />
                                <span className="text-[11px] font-extrabold text-white tabular-nums">{formattedShorts}</span>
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

                        {/* Clean Account & Settings Row (or Sign In CTA for guests) */}
                        {!isSignedInUser(userProfile, isAdmin) ? (
                            <button
                                type="button"
                                onClick={() => redirectToAuthForGeneration({ returnTab: activeTab, silentToast: true })}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#D5FF40] hover:bg-[#e2ff66] text-black font-extrabold text-[11px] transition-all cursor-pointer shadow-[0_0_16px_rgba(213,255,64,0.22)]"
                                title="Sign in or sign up to claim 60 Free Shorts"
                            >
                                <span className="truncate">Sign In · 60⚡ Free</span>
                                <span className="text-[10px] font-black shrink-0">→</span>
                            </button>
                        ) : (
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
                                    <span className="text-[9px] text-zinc-400 truncate">
                                        Settings &amp; Billing
                                    </span>
                                </div>
                            </div>

                            <Icon3DSettings
                                active={activeTab === 'settings'}
                                className={cn(
                                    "w-5 h-5 group-hover/prof:rotate-45 transition-transform duration-300 shrink-0",
                                    activeTab === 'settings' && "scale-105"
                                )}
                            />
                        </button>
                        )}

                        {/* Collapse Toggle */}
                        <button
                            type="button"
                            onClick={toggleCollapse}
                            className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[10px] text-zinc-400 hover:text-white hover:bg-white/[0.04] rounded-lg transition-colors cursor-pointer"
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
