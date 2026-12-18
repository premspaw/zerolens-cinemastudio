import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { visibleStudioItems } from './studioItems'
import { StudioIcon } from './StudioIcon'
import BrandLogo from '../common/BrandLogo'
import { cn } from '../../lib/utils'
import { useEffect, useRef, useLayoutEffect } from 'react'
import { useAppStore } from '../../store'
import { supabase } from '../../lib/supabase'
import { useShorts } from '../../hooks/useShorts'
import CoinIcon from '../common/CoinIcon'
import { isSignedInUser, redirectToAuthForGeneration } from '../../utils/authRedirect'
import ProfileAvatar from '../common/ProfileAvatar'

function SidebarNavItem({ item, activeTab, setActiveTab, isCollapsed }) {
    const selected = activeTab === item.id;
    const button = useRef(null);
    useLayoutEffect(() => {
        if (selected) button.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }, [selected, isCollapsed]);
    return (
        <button
            type="button"
            ref={button}
            aria-label={item.label}
            aria-current={selected ? 'page' : undefined}
            onClick={() => setActiveTab(item.id)}
            className="zl-nav-item zl-destination"
            title={isCollapsed ? item.label : undefined}
        >
            <StudioIcon name={item.id} active={selected} className={isCollapsed ? 'size-7' : 'size-[25px]'} />
            <span>{isCollapsed ? item.shortLabel : item.label}</span>
        </button>
    );
}

export function Sidebar({ activeTab, setActiveTab, isCollapsed, toggleCollapse }) {
    const checkRuntimeMode = useAppStore(state => state.checkRuntimeMode);
    const userProfile = useAppStore(state => state.userProfile);
    const isLocalhost = typeof window !== 'undefined' && (
        window.location.hostname === 'localhost' || 
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname.endsWith('.local')
    );
    const isAdmin = userProfile?.email === 'premspaw@gmail.com' || isLocalhost;

    useEffect(() => {
        checkRuntimeMode();
    }, [checkRuntimeMode]);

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

    const filteredNavItems = visibleStudioItems(isAdmin)

    return (
        <aside
            data-compact={isCollapsed}
            className={cn(
                "border-r border-white/10 bg-[var(--zl-nav)] flex flex-col z-50 relative h-full min-h-0 overflow-hidden transition-[width] duration-200 motion-reduce:transition-none ease-[cubic-bezier(0.4,0,0.2,1)]",
                isCollapsed ? "w-[84px]" : "w-[224px]"
            )}>

            {/* Header — shrink-0 so it never compresses */}
            <div className={cn(
                "py-3 px-4 flex items-center transition-all duration-300 shrink-0",
                isCollapsed ? "justify-center" : "justify-between"
            )}>
                <button aria-label="ZeroLens home" onClick={() => setActiveTab(isAdmin ? 'home' : 'ugc')} className="flex items-center gap-2 hover:opacity-80 transition-opacity focus-visible:outline-[var(--zl-accent)] group">
                    <BrandLogo
                        size={isCollapsed ? 36 : 40}
                        className={cn("transition-all duration-300 drop-shadow-[0_0_12px_rgba(212,255,0,0.4)]", isCollapsed ? "size-9" : "size-10")}
                    />

                    <div className={cn(
                        "flex flex-col items-start mt-1 transition-all overflow-hidden",
                        isCollapsed
                            ? "hidden"
                            : "opacity-100 w-auto ml-2 translate-x-0 duration-200 delay-[220ms]"
                    )}>
                        <h1 className="text-[18px] font-black text-metallic tracking-tighter uppercase italic leading-none whitespace-nowrap">
                            ZEROLENS
                        </h1>
                        <p className="text-[9px] text-[var(--zl-label)] font-semibold mt-0.5 tracking-wide whitespace-nowrap">Direct without a camera.</p>
                    </div>
                </button>
            </div>

            {/* Nav — flex-1 + min-h-0 lets it scroll when content overflows */}
            <nav aria-label="Studio navigation"
                className="zl-destinations flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar"
            >
                {filteredNavItems.map(item => (
                    <SidebarNavItem
                        key={item.id}
                        item={item}
                        activeTab={activeTab}
                        setActiveTab={setActiveTab}
                        isCollapsed={isCollapsed}
                    />
                ))}
            </nav>

            {/* Footer — Clean Account, Settings & Shorts Dock */}
            <div className={cn("border-t border-white/[0.08] shrink-0 bg-[var(--zl-nav)] backdrop-blur-xl", isCollapsed ? "p-1.5 space-y-1.5" : "p-2.5 space-y-2")}>
                {isCollapsed ? (
                    <div className="flex flex-col items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setActiveTab('pricing')}
                            className="w-9 h-9 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/30 text-amber-300 flex items-center justify-center transition-all cursor-pointer hover:scale-105"
                            title={`${formattedShorts} Coins — Top Up`}
                        >
                            <CoinIcon size={20} />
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
                            aria-current={activeTab === 'settings' ? 'page' : undefined}
                            className="zl-nav-item relative size-10 rounded-xl flex items-center justify-center overflow-hidden transition-colors"
                            title={isSignedInUser(userProfile, isAdmin) ? "Account & Settings" : "Sign In for Free Credits"}
                        >
                            {isSignedInUser(userProfile, isAdmin) ? (
                                <ProfileAvatar
                                    name={userProfile?.full_name || userProfile?.name}
                                    email={userProfile?.email}
                                    userKey={userProfile?.id || userProfile?.email}
                                    avatarUrl={userProfile?.avatar_url}
                                    className="w-full h-full"
                                />
                            ) : (
                                <StudioIcon name="settings" active={activeTab === 'settings'} className="size-6" />
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={toggleCollapse}
                            aria-expanded={!isCollapsed}
                            className="w-10 h-9 rounded-lg text-[var(--zl-label)] hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer"
                            title="Expand Sidebar"
                        >
                            <CaretRight weight="bold" className="w-4 h-4" />
                        </button>
                    </div>
                ) : (
                    <>
                        {/* Clean Coins Balance Row */}
                        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-amber-400/15">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <CoinIcon size={18} className="shrink-0" />
                                <span className="text-[11px] font-extrabold text-amber-200 tabular-nums">{formattedShorts}</span>
                                <span className="text-[9px] text-[var(--zl-label)] font-semibold uppercase tracking-wider">Coins</span>
                            </div>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveTab('pricing');
                                }}
                                className="text-[9px] font-bold text-black bg-[var(--zl-accent)] hover:bg-[#e2ff66] px-2 py-0.5 rounded-md transition-colors cursor-pointer shrink-0"
                            >
                                Top Up
                            </button>
                        </div>

                        {/* Clean Account & Settings Row (or Sign In CTA for guests) */}
                        {!isSignedInUser(userProfile, isAdmin) ? (
                            <button
                                type="button"
                                onClick={() => redirectToAuthForGeneration({ returnTab: activeTab, silentToast: true })}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--zl-accent)] hover:bg-[#e2ff66] text-black font-extrabold text-[11px] transition-all cursor-pointer shadow-[0_0_16px_rgba(213,255,64,0.22)]"
                                title="Sign in or sign up to claim 30 Free Coins"
                            >
                                <span className="inline-flex items-center gap-1.5 truncate">
                                    <CoinIcon size={14} />
                                    <span>Sign In · 30 Free</span>
                                </span>
                                <span className="text-[10px] font-black shrink-0">→</span>
                            </button>
                        ) : (
                        <button
                            type="button"
                            onClick={() => setActiveTab('settings')}
                            aria-current={activeTab === 'settings' ? 'page' : undefined}
                            className="zl-nav-item w-full flex items-center justify-between gap-2 px-2 py-2 rounded-xl group/prof text-left transition-colors"
                            title="Open Settings & Profile"
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                                    <ProfileAvatar
                                        name={userProfile?.full_name || userProfile?.name}
                                        email={userProfile?.email}
                                        userKey={userProfile?.id || userProfile?.email}
                                        avatarUrl={userProfile?.avatar_url}
                                        className="w-full h-full"
                                    />
                                </div>
                                <div className="flex flex-col min-w-0">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="text-[12px] font-semibold truncate group-hover/prof:text-[var(--zl-accent)] transition-colors">
                                            {userProfile?.full_name || userProfile?.name || (userProfile?.email ? userProfile.email.split('@')[0] : 'Account')}
                                        </span>
                                        <span className="text-[8px] font-mono font-bold px-1.5 py-0.2 rounded bg-white/[0.08] text-zinc-300 shrink-0 uppercase">
                                            {isAdmin ? 'Admin' : (userProfile?.tier || 'Free')}
                                        </span>
                                    </div>
                                    <span className="text-[9px] text-[var(--zl-label)] truncate">
                                        Settings &amp; Billing
                                    </span>
                                </div>
                            </div>

                            <StudioIcon name="settings"
                                active={activeTab === 'settings'}
                                className={cn(
                                    "size-6 group-hover/prof:rotate-12 transition-transform duration-300 shrink-0",
                                    activeTab === 'settings' && "scale-105"
                                )}
                            />
                        </button>
                        )}

                        {/* Collapse Toggle */}
                        <button
                            type="button"
                            onClick={toggleCollapse}
                            aria-expanded={!isCollapsed}
                            className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[12px] text-[var(--zl-label)] hover:text-white hover:bg-white/[0.04] rounded-lg transition-colors cursor-pointer"
                        >
                            <CaretLeft weight="bold" className="w-3.5 h-3.5" />
                            <span className="font-semibold">Collapse</span>
                        </button>
                    </>
                )}
            </div>
        </aside>
    )
}
