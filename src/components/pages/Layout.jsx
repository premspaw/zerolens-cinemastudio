import { useState, useEffect, Suspense, lazy } from 'react'
import { motion } from 'framer-motion'
import { Sidebar } from '../panels/Sidebar'
import { MobileNav } from '../panels/MobileNav'
import { useAppStore } from '../../store'

const AdminLoginModal = lazy(() => import('../../features/UGCStudio/components/modals/AdminLoginModal'))
const ProjectVaultModal = lazy(() => import('../common/ProjectVaultModal'))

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
    'motion-transfer',
    'assets',
    'admin',
    'auth',
    'settings',
    'pricing',
    'brand-voice',
    'cinematic-studio',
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
        let focusOutTimer = null;
        let focusInTimers = [];

        const isEditableElement = (el) => Boolean(
            el &&
            (el.tagName === 'TEXTAREA' ||
                (el.tagName === 'INPUT' &&
                    !['checkbox', 'radio', 'file', 'range', 'button', 'submit', 'color'].includes(
                        (el.getAttribute('type') || '').toLowerCase()
                    )) ||
                el.getAttribute('contenteditable') === 'true')
        );

        const scrollActiveInputIntoView = () => {
            if (window.innerWidth >= 768) return;
            const activeEl = document.activeElement;
            if (!isEditableElement(activeEl)) return;
            try {
                activeEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
            } catch {
                activeEl.scrollIntoView(false);
            }
        };

        const syncMobileViewport = () => {
            if (window.innerWidth >= 768) {
                baselineHeight = window.visualViewport?.height || window.innerHeight;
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

            if (!textFocused || currentHeight > baselineHeight) {
                baselineHeight = Math.max(currentHeight, window.innerHeight);
            }

            const keyboardVisible =
                textFocused &&
                (baselineHeight - currentHeight > 90 ||
                    (Boolean(vv) && vv.height < window.innerHeight - 70));

            setIsMobileInputFocused(textFocused);
            setIsMobileKeyboardOpen(keyboardVisible);
            setGlobalMobileKeyboardOpen(keyboardVisible || textFocused);

            if (keyboardVisible || (textFocused && currentTop > 0)) {
                setMobileViewportRect({
                    top: currentTop,
                    height: Math.max(240, Math.round(currentHeight)),
                });
                document.documentElement.setAttribute('data-mobile-keyboard', 'open');
            } else {
                setMobileViewportRect(null);
                document.documentElement.removeAttribute('data-mobile-keyboard');
            }
        };

        const handleFocusIn = () => {
            if (focusOutTimer) {
                window.clearTimeout(focusOutTimer);
                focusOutTimer = null;
            }
            syncMobileViewport();
            focusInTimers.forEach((id) => window.clearTimeout(id));
            focusInTimers = [
                window.setTimeout(() => {
                    syncMobileViewport();
                    scrollActiveInputIntoView();
                }, 120),
                window.setTimeout(() => {
                    syncMobileViewport();
                    scrollActiveInputIntoView();
                }, 320),
            ];
        };

        const handleFocusOut = () => {
            if (focusOutTimer) window.clearTimeout(focusOutTimer);
            // Brief delay prevents MobileNav from flashing under the user's finger when tapping Send/Generate
            focusOutTimer = window.setTimeout(syncMobileViewport, 140);
        };

        const handleOrientationChange = () => {
            baselineHeight = window.visualViewport?.height || window.innerHeight;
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
            if (focusOutTimer) window.clearTimeout(focusOutTimer);
            focusInTimers.forEach((id) => window.clearTimeout(id));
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
            {/* Desktop Sidebar */}
            <div className="hidden md:block">
                <Sidebar
                    activeTab={activeTab}
                    setActiveTab={setActiveTab}
                    isCollapsed={isCollapsed}
                    setIsCollapsed={setIsCollapsed}
                    toggleCollapse={() => setIsCollapsed(prev => !prev)}
                />
            </div>

            <main className={`flex-1 min-h-0 relative transition-all duration-300 ${FULL_BLEED_TABS.has(activeTab) ? (activeTab === 'edits' ? 'p-0 overflow-y-auto overflow-x-hidden' : 'p-0 overflow-hidden') : 'p-4 md:p-8 overflow-auto'} ${hideMobileNav ? 'pb-0' : 'pb-[58px] md:pb-0'}`}>
                <div className="absolute inset-0 bg-black -z-10 pointer-events-none" />
                <motion.div
                    key={activeTab}
                    initial={activeTab === 'home' ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className={
                        FULL_BLEED_TABS.has(activeTab)
                            ? (activeTab === 'edits' ? "w-full min-h-full" : "w-full h-full")
                            : (isCollapsed ? "max-w-[95%] mx-auto" : "max-w-6xl mx-auto")
                    }
                >
                    {children}
                </motion.div>
            </main>

            {/* Mobile Navigation (hidden while typing/keyboard open so it never covers the chat bar) */}
            {!hideMobileNav && (
                <div className="md:hidden">
                    <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />
                </div>
            )}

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
