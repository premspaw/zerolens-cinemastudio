import { useState, useEffect, Suspense, lazy } from 'react'
import { MobileNav } from '../panels/MobileNav'
import { useAppStore } from '../../store'

const Sidebar = lazy(() => import('../panels/Sidebar').then(m => ({ default: m.Sidebar })))
const AdminLoginModal = lazy(() => import('../../features/UGCStudio/components/modals/AdminLoginModal'))
const ProjectVaultModal = lazy(() =>
    import('../common/ProjectVaultModal').catch((err) => {
        console.warn('[Layout] ProjectVaultModal chunk failed to load (likely stale deploy), reloading:', err);
        if (typeof window !== 'undefined') window.location.reload();
        return { default: () => null };
    })
)

const FULL_BLEED_TABS = new Set([
    'home',
    'edits',
    'forge',
    'playground',
    'avatar',
    'living-avatar',
    'directors-cut',
    'marketing',
    'ads-studio',
    'ugc',
    'motion-control',
    'assets',
    'admin',
    'auth',
    'settings',
    'pricing',
    'learn',
    'brand-voice',
    'cinematic-studio',
    'real-estate-studio',
    'studio',
    'yourvoice',
    'mcp-connection',
    'script-writer',
    'scriptwriter',
    'templates',
    'styles',
    'ai',
    'ai-create',
    'image',
    'remix',
    'object-swap',
    'ai-influencer',
    'creator-influencer',
    'remixnfluencer',
]);

export function Layout({ children, activeTab, setActiveTab }) {
    const [isCollapsed, setIsCollapsed] = useState(false)
    const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
        typeof window !== 'undefined' ? window.innerWidth >= 768 : true
    )
    const [isMobileKeyboardOpen, setIsMobileKeyboardOpen] = useState(false)
    const [isMobileInputFocused, setIsMobileInputFocused] = useState(false)
    const [mobileViewportRect, setMobileViewportRect] = useState(null)
    const isAdmin = useAppStore(state => state.isAdmin);
    const setIsAdmin = useAppStore(state => state.setIsAdmin);
    const showAdminLogin = useAppStore(state => state.showAdminLogin);
    const setShowAdminLogin = useAppStore(state => state.setShowAdminLogin);
    const isProjectVaultOpen = useAppStore(state => state.isProjectVaultOpen);
    const setGlobalMobileKeyboardOpen = useAppStore(state => state.setIsMobileKeyboardOpen);

    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        let baselineHeight = window.visualViewport?.height || window.innerHeight;
        let wasKeyboardOpen = false;
        let focusOutTimers = [];
        let focusInTimers = [];

        const clearTimers = (list) => {
            list.forEach((id) => window.clearTimeout(id));
            list.length = 0;
        };

        const isEditableElement = (el) => Boolean(
            el &&
            (el.tagName === 'TEXTAREA' ||
                (el.tagName === 'INPUT' &&
                    !['checkbox', 'radio', 'file', 'range', 'button', 'submit', 'color'].includes(
                        (el.getAttribute('type') || '').toLowerCase()
                    )) ||
                el.getAttribute('contenteditable') === 'true')
        );

        const syncMobileViewport = () => {
            if (window.innerWidth >= 768) {
                baselineHeight = window.visualViewport?.height || window.innerHeight;
                wasKeyboardOpen = false;
                setIsMobileKeyboardOpen(false);
                setIsMobileInputFocused(false);
                setGlobalMobileKeyboardOpen(false);
                setMobileViewportRect(null);
                document.documentElement.removeAttribute('data-mobile-keyboard');
                return;
            }
            const vv = window.visualViewport;
            const currentHeight = vv ? vv.height : window.innerHeight;
            const currentTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
            const textFocused = isEditableElement(document.activeElement);

            if (currentHeight > baselineHeight || window.innerHeight > baselineHeight) {
                baselineHeight = Math.max(baselineHeight, currentHeight, window.innerHeight);
            }

            const heightLoss = Math.max(0, baselineHeight - currentHeight);
            const keyboardVisible =
                textFocused &&
                (heightLoss > 90 ||
                    (Boolean(vv) && vv.height < window.innerHeight - 70));

            // When the soft keyboard dismisses (e.g. Android Back/Hide button) while the input
            // is still technically focused, clear the focused-keyboard state and reset any
            // lingering iOS/Android viewport scroll so bottom docks snap flush to the navbar.
            if (wasKeyboardOpen && !keyboardVisible) {
                wasKeyboardOpen = false;
                if (textFocused && document.activeElement instanceof HTMLElement) {
                    document.activeElement.blur();
                }
                setIsMobileInputFocused(false);
                setIsMobileKeyboardOpen(false);
                setGlobalMobileKeyboardOpen(false);
                setMobileViewportRect(null);
                document.documentElement.removeAttribute('data-mobile-keyboard');
                const resetScroll = () => {
                    if (window.scrollY > 0 || (window.visualViewport?.offsetTop || 0) > 0) {
                        window.scrollTo(0, 0);
                    }
                };
                resetScroll();
                window.setTimeout(resetScroll, 120);
                window.setTimeout(resetScroll, 320);
                return;
            }

            wasKeyboardOpen = keyboardVisible;
            setIsMobileInputFocused(textFocused);
            setIsMobileKeyboardOpen(keyboardVisible);
            setGlobalMobileKeyboardOpen(keyboardVisible || textFocused);

            if (keyboardVisible) {
                setMobileViewportRect({
                    top: currentTop,
                    height: Math.max(240, Math.round(currentHeight)),
                });
                document.documentElement.setAttribute('data-mobile-keyboard', 'open');
                window.requestAnimationFrame(() => {
                    window.requestAnimationFrame(() => scrollFocusedIntoView(document.activeElement));
                });
            } else {
                setMobileViewportRect(null);
                document.documentElement.removeAttribute('data-mobile-keyboard');
                if (!textFocused && (window.scrollY > 0 || currentTop > 0)) {
                    window.scrollTo(0, 0);
                }
            }
        };

        const scrollFocusedIntoView = (el) => {
            if (!el || !isEditableElement(el) || window.innerWidth >= 768) return;
            const vvNow = window.visualViewport;
            const visibleTop = vvNow ? vvNow.offsetTop : 0;
            const visibleBottom = vvNow ? vvNow.offsetTop + vvNow.height : window.innerHeight;

            // Walk up to the nearest vertically scrollable ancestor so we adjust its scrollTop
            // directly without triggering iOS Safari window-scroll jumps on position:fixed layouts.
            let parent = el.parentElement;
            let scrollParent = null;
            while (parent && parent !== document.body && parent !== document.documentElement) {
                const style = window.getComputedStyle(parent);
                const overflowY = style.overflowY;
                if ((overflowY === 'auto' || overflowY === 'scroll') && parent.scrollHeight > parent.clientHeight + 2) {
                    scrollParent = parent;
                    break;
                }
                parent = parent.parentElement;
            }

            if (scrollParent) {
                const elRect = el.getBoundingClientRect();
                const containerRect = scrollParent.getBoundingClientRect();
                const effectiveTop = Math.max(containerRect.top, visibleTop);
                const effectiveBottom = Math.min(containerRect.bottom, visibleBottom);
                const padTop = 56;
                const padBottom = 20;

                if (elRect.bottom > effectiveBottom - padBottom) {
                    scrollParent.scrollTop += elRect.bottom - (effectiveBottom - padBottom);
                } else if (elRect.top < effectiveTop + padTop) {
                    scrollParent.scrollTop -= (effectiveTop + padTop) - elRect.top;
                }
            } else if (typeof el.scrollIntoView === 'function') {
                el.scrollIntoView({ block: 'center', behavior: 'auto' });
            }
        };

        const handleFocusIn = () => {
            clearTimers(focusOutTimers);
            syncMobileViewport();
            window.requestAnimationFrame(() => scrollFocusedIntoView(document.activeElement));
            clearTimers(focusInTimers);
            focusInTimers = [
                window.setTimeout(() => {
                    syncMobileViewport();
                    window.requestAnimationFrame(() => scrollFocusedIntoView(document.activeElement));
                }, 120),
                window.setTimeout(() => {
                    syncMobileViewport();
                    window.requestAnimationFrame(() => scrollFocusedIntoView(document.activeElement));
                }, 300),
                window.setTimeout(() => {
                    syncMobileViewport();
                    window.requestAnimationFrame(() => scrollFocusedIntoView(document.activeElement));
                }, 480),
            ];
        };

        const handleFocusOut = () => {
            clearTimers(focusInTimers);
            clearTimers(focusOutTimers);
            // Check across the full keyboard dismiss animation (140ms–500ms) so the chat bar never freezes mid-screen
            focusOutTimers = [
                window.setTimeout(syncMobileViewport, 140),
                window.setTimeout(syncMobileViewport, 300),
                window.setTimeout(syncMobileViewport, 500),
            ];
        };

        const handleOrientationChange = () => {
            baselineHeight = window.visualViewport?.height || window.innerHeight;
            wasKeyboardOpen = false;
            window.setTimeout(syncMobileViewport, 200);
        };

        syncMobileViewport();
        const vv = window.visualViewport;
        vv?.addEventListener('resize', syncMobileViewport);
        vv?.addEventListener('scroll', syncMobileViewport);
        window.addEventListener('resize', syncMobileViewport);
        window.addEventListener('orientationchange', handleOrientationChange);
        document.addEventListener('focusin', handleFocusIn);
        document.addEventListener('focusout', handleFocusOut);

        return () => {
            clearTimers(focusOutTimers);
            clearTimers(focusInTimers);
            setGlobalMobileKeyboardOpen(false);
            document.documentElement.removeAttribute('data-mobile-keyboard');
            vv?.removeEventListener('resize', syncMobileViewport);
            vv?.removeEventListener('scroll', syncMobileViewport);
            window.removeEventListener('resize', syncMobileViewport);
            window.removeEventListener('orientationchange', handleOrientationChange);
            document.removeEventListener('focusin', handleFocusIn);
            document.removeEventListener('focusout', handleFocusOut);
        };
    }, [setGlobalMobileKeyboardOpen]);

    useEffect(() => {
        const handler = (e) => {
            if (e.ctrlKey && e.shiftKey && e.key === 'A') {
                e.preventDefault();
                if (isAdmin) {
                    setIsAdmin(false);
                    const userProfile = useAppStore.getState().userProfile;
                    if (userProfile?.id) {
                        useAppStore.getState().fetchBalance(userProfile.id);
                    }
                    alert('Admin mode OFF');
                } else {
                    setShowAdminLogin(true);
                }
            }
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [isAdmin, setIsAdmin, setShowAdminLogin]);

    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        const mq = window.matchMedia('(min-width: 768px)');
        const sync = () => setIsDesktopViewport(mq.matches);
        sync();
        mq.addEventListener('change', sync);
        return () => mq.removeEventListener('change', sync);
    }, []);

    const hideMobileNav = isMobileKeyboardOpen || isMobileInputFocused;

    return (
        <div
            style={
                mobileViewportRect
                    ? {
                          position: 'fixed',
                          top: `${mobileViewportRect.top}px`,
                          left: 0,
                          right: 0,
                          height: `${mobileViewportRect.height}px`,
                      }
                    : undefined
            }
            className="flex flex-col md:flex-row h-[100dvh] bg-black text-white overflow-hidden relative"
        >
            {/* Desktop Sidebar (lazy-loaded & mounted only on md+ viewports so mobile never downloads Sidebar/Phosphor/motion) */}
            {isDesktopViewport && (
                <div className="hidden md:block">
                    <Suspense fallback={<div className={isCollapsed ? 'w-[84px] shrink-0 bg-[#08090C]' : 'w-[224px] shrink-0 bg-[#08090C]'} />}>
                        <Sidebar
                            activeTab={activeTab}
                            setActiveTab={setActiveTab}
                            isCollapsed={isCollapsed}
                            toggleCollapse={() => setIsCollapsed(prev => !prev)}
                        />
                    </Suspense>
                </div>
            )}

            <main className={`flex-1 min-h-0 relative ${FULL_BLEED_TABS.has(activeTab) ? (activeTab === 'edits' ? 'p-0 overflow-y-auto overflow-x-hidden' : 'p-0 overflow-hidden') : 'p-4 md:p-8 overflow-auto'} ${hideMobileNav ? 'pb-0' : 'pb-[calc(57px+env(safe-area-inset-bottom,0px))] md:pb-0'}`}>
                <div className="absolute inset-0 bg-black -z-10 pointer-events-none" />
                <div
                    className={
                        FULL_BLEED_TABS.has(activeTab)
                            ? (activeTab === 'edits' ? "w-full min-h-full" : "w-full h-full")
                            : (isCollapsed ? "max-w-[95%] mx-auto" : "max-w-6xl mx-auto")
                    }
                >
                    {children}
                </div>
            </main>

            {/* Mobile Navigation (kept mounted & hidden via CSS while typing so scroll position never resets or re-animates) */}
            <div className={hideMobileNav ? "hidden" : "md:hidden"}>
                <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />
            </div>

            {/* Admin Security Portal (lazy-mounted only when opened) */}
            {showAdminLogin && (
                <Suspense fallback={null}>
                    <AdminLoginModal />
                </Suspense>
            )}

            {/* Universal Project Vault Lightbox (lazy-mounted only when opened) */}
            {isProjectVaultOpen && (
                <Suspense fallback={null}>
                    <ProjectVaultModal />
                </Suspense>
            )}
        </div>
    )
}
