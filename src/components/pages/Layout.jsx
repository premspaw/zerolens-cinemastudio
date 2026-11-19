import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Sidebar } from '../panels/Sidebar'
import { MobileNav } from '../panels/MobileNav'
import { useAppStore } from '../../store'
import AdminLoginModal from '../../features/UGCStudio/components/modals/AdminLoginModal'
import ProjectVaultModal from '../common/ProjectVaultModal'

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
    const [mobileViewportHeight, setMobileViewportHeight] = useState(null)
    const isAdmin = useAppStore(state => state.isAdmin);
    const setIsAdmin = useAppStore(state => state.setIsAdmin);
    const setShowAdminLogin = useAppStore(state => state.setShowAdminLogin);

    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        let baselineHeight = window.innerHeight;

        const syncMobileViewport = () => {
            if (window.innerWidth >= 768) {
                baselineHeight = window.innerHeight;
                setIsMobileKeyboardOpen(false);
                setMobileViewportHeight(null);
                return;
            }
            const vv = window.visualViewport;
            const currentHeight = vv ? vv.height : window.innerHeight;
            const activeEl = document.activeElement;
            const isTextInputFocused = Boolean(
                activeEl &&
                (activeEl.tagName === 'TEXTAREA' ||
                    (activeEl.tagName === 'INPUT' &&
                        !['checkbox', 'radio', 'file', 'range', 'button', 'submit'].includes(
                            (activeEl.getAttribute('type') || '').toLowerCase()
                        )) ||
                    activeEl.getAttribute('contenteditable') === 'true')
            );
            if (!isTextInputFocused || currentHeight > baselineHeight) {
                baselineHeight = currentHeight;
            }
            const keyboardVisible =
                isTextInputFocused &&
                (baselineHeight - currentHeight > 100 ||
                    (Boolean(vv) && vv.height < window.innerHeight - 80));

            setIsMobileKeyboardOpen(keyboardVisible);
            setMobileViewportHeight(keyboardVisible ? Math.round(currentHeight) : null);
        };

        syncMobileViewport();
        const vv = window.visualViewport;
        vv?.addEventListener('resize', syncMobileViewport);
        vv?.addEventListener('scroll', syncMobileViewport);
        window.addEventListener('resize', syncMobileViewport);
        document.addEventListener('focusin', syncMobileViewport);
        document.addEventListener('focusout', syncMobileViewport);

        return () => {
            vv?.removeEventListener('resize', syncMobileViewport);
            vv?.removeEventListener('scroll', syncMobileViewport);
            window.removeEventListener('resize', syncMobileViewport);
            document.removeEventListener('focusin', syncMobileViewport);
            document.removeEventListener('focusout', syncMobileViewport);
        };
    }, []);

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

    return (
        <div
            style={mobileViewportHeight ? { height: `${mobileViewportHeight}px` } : undefined}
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

            <main className={`flex-1 min-h-0 relative transition-all duration-300 ${FULL_BLEED_TABS.has(activeTab) ? (activeTab === 'edits' ? 'p-0 overflow-y-auto overflow-x-hidden' : 'p-0 overflow-hidden') : 'p-4 md:p-8 overflow-auto'} ${isMobileKeyboardOpen ? 'pb-0' : 'pb-[58px] md:pb-0'}`}>
                <div className="absolute inset-0 bg-black -z-10 pointer-events-none" />
                <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className={
                        FULL_BLEED_TABS.has(activeTab)
                            ? (activeTab === 'edits' ? "w-full min-h-full" : "w-full h-full")
                            : (isCollapsed ? "max-w-[95%] mx-auto" : "max-w-6xl mx-auto")
                    }
                >
                    {children}
                </motion.div>
            </main>

            {/* Mobile Navigation (hidden while soft keyboard is open so it never covers the chat bar) */}
            {!isMobileKeyboardOpen && (
                <div className="md:hidden">
                    <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />
                </div>
            )}

            {/* Admin Security Portal */}
            <AdminLoginModal />

            {/* Universal Project Vault Lightbox */}
            <ProjectVaultModal />
        </div>
    )
}
