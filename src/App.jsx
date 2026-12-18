import React, { useState, useEffect, Suspense, lazy } from 'react';
import { X } from 'lucide-react';
import { Layout } from './components/pages/Layout';
import { supabase } from './lib/supabase';
import { initFaviconAnimation } from './utils/favicon';
import { Toast } from './components/common/Toast';
import { useAppStore } from './store';
import { loadPendingLandingDraftForUser } from './utils/landingDraftStorage';
import { getAuthReturnTarget, clearAuthReturnTarget } from './utils/authRedirect';
import { trackMetaPageView } from './utils/metaPixel';

const ClaimFreeCreditsModal = lazyWithRetry(() => import('./components/common/ClaimFreeCreditsModal'));

// Helper for lazy imports that automatically retries/reloads on deployment chunk mismatches
function lazyWithRetry(componentImport) {
  return lazy(() =>
    componentImport().catch((error) => {
      const errStr = String(error?.message || error?.reason || error || '');
      const isChunkError =
        error?.name === 'ChunkLoadError' ||
        errStr.includes('Failed to fetch dynamically imported module') ||
        errStr.includes('Expected a JavaScript-or-Wasm module script') ||
        errStr.includes('dynamically imported module') ||
        errStr.includes('Importing a module script failed') ||
        errStr.includes('404');

      if (isChunkError) {
        const lastReload = Number(sessionStorage.getItem('chunk_reload_time') || '0');
        const now = Date.now();
        if (now - lastReload > 3000) {
          sessionStorage.setItem('chunk_reload_time', String(now));
          console.warn('[Vite Chunk Reload] Stale chunk detected after deployment. Auto-reloading...');
          window.location.reload();
          return new Promise(() => {});
        }
      }
      throw error;
    })
  );
}

// Global top-level listener for uncaught dynamic import 404 errors after new deployments
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    const errStr = String(event?.message || event?.error || '');
    if (errStr.includes('Failed to fetch dynamically imported module') || errStr.includes('Expected a JavaScript-or-Wasm module script')) {
      const lastReload = Number(sessionStorage.getItem('chunk_reload_time') || '0');
      const now = Date.now();
      if (now - lastReload > 3000) {
        sessionStorage.setItem('chunk_reload_time', String(now));
        console.warn('[Vite Window Reload] Stale chunk error caught globally. Auto-reloading page...');
        window.location.reload();
      }
    }
  });
}

// Lazy imports with automatic retry on new deployments
const importLandingPage = () => import('./components/pages/LandingPage');
if (typeof window !== 'undefined') {
  const p = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (p === '/' || p === '/home') {
    void importLandingPage();
  }
}
const LandingPage = lazyWithRetry(importLandingPage);
const AuthPage = lazyWithRetry(() => import('./components/pages/AuthPage'));
const AssetsLibrary = lazyWithRetry(() => import('./components/panels/AssetsLibrary').then(m => ({ default: m.AssetsLibrary })));
const UGC = lazyWithRetry(() => import('./features/UGCStudio/UGC'));
const MotionControl = lazyWithRetry(() => import('./features/MotionControl/MotionControl'));
const MotionTransferStudio = lazyWithRetry(() => import('./features/MotionTransfer/MotionTransferStudio'));
const PlaygroundCanvas = lazyWithRetry(() => import('./components/canvas/PlaygroundCanvas').then(m => ({ default: m.PlaygroundCanvas })));
const AssetManager = lazyWithRetry(() => import('./components/panels/AssetManager').then(m => ({ default: m.AssetManager })));
const MarketingStudio = lazyWithRetry(() => import('./components/pages/MarketingStudio'));
const AdsStudio = lazyWithRetry(() => import('./components/pages/AdsStudio'));
const SettingsPage = lazyWithRetry(() => import('./components/pages/SettingsPage'));
const PricingPage = lazyWithRetry(() => import('./components/pages/PricingPage'));
const FilmmakingWorkshopPage = lazyWithRetry(() => import('./components/pages/FilmmakingWorkshopPage'));
const BrandVoicePage = lazyWithRetry(() => import('./components/pages/BrandVoicePage'));
const AvatarStudio = lazyWithRetry(() => import('./components/pages/AvatarStudio'));
const LivingAvatar = lazyWithRetry(() => import('./components/pages/LivingAvatar'));
const CinematicStudio = lazyWithRetry(() => import('./components/cinemaStudio/CinematicStudio'));
const StudioPage = lazyWithRetry(() => import('./components/pages/StudioPage'));
const RealEstateStudioPage = lazyWithRetry(() => import('./features/RealEstateStudio/RealEstateStudioPage'));
const YourVoice = lazyWithRetry(() => import('./components/pages/YourVoice'));
const McpConnectionPage = lazyWithRetry(() => import('./components/pages/McpConnectionPage'));
const RemixStudio = lazyWithRetry(() => import('./components/pages/RemixStudio'));
const ObjectSwapStudio = lazyWithRetry(() => import('./components/pages/ObjectSwapStudio'));
const TemplatesPage = lazyWithRetry(() => import('./components/pages/TemplatesPage'));
const ImageChatPage = lazyWithRetry(() => import('./components/pages/ImageChatPage'));
const StylesPage = lazyWithRetry(() => import('./features/Styles/StylesPage'));
const EditsPage = lazyWithRetry(() => import('./features/ZeroEdits'));
const EditsMobileRecordPage = lazyWithRetry(() => import('./features/ZeroEdits/MobileRecordPage'));
const PrismLabPage = lazyWithRetry(() => import('./features/PrismLab/PrismLabPage'));
const ScriptWriterPage = lazyWithRetry(() => import('./components/pages/ScriptWriterPage'));



// Sleek, futuristic dark loader fallback for lazy components
function StudioLoader() {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center bg-[#050505] text-white p-6 relative font-sans overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-[#c8f135]/5 rounded-full blur-[80px] pointer-events-none -z-10" />
      <div className="text-center space-y-4">
        <div className="relative w-12 h-12 mx-auto">
          <div className="absolute inset-0 rounded-full border border-white/5" />
          <div className="absolute inset-0 rounded-full border-t-2 border-l-2 border-[#c8f135] animate-spin" />
        </div>
        <div className="space-y-1">
          <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-[#c8f135]/80">Loading Studio</p>
          <p className="text-[8px] font-mono text-white/30 uppercase tracking-widest">Initializing parameter state...</p>
        </div>
      </div>
    </div>
  );
}

class StudioErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error in this studio view.',
    };
  }

  componentDidCatch(error, info) {
    console.error('[StudioErrorBoundary] Caught studio crash:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center bg-[#08090C] text-white p-6 font-sans">
          <div className="max-w-md w-full rounded-2xl border border-white/10 bg-[#12141C] p-6 text-center space-y-4 shadow-2xl">
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#D5FF40]">
              Studio Recovery
            </p>
            <h2 className="text-lg font-bold text-white">
              Something went wrong in this studio view
            </h2>
            <p className="text-xs text-zinc-400 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-5 py-2.5 rounded-xl bg-[#D5FF40] text-[#0A0B0E] text-xs font-bold hover:bg-[#c5ef35] transition cursor-pointer"
            >
              Reload Studio Tab
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const FULL_HEIGHT_TABS = new Set([
  'home',
  'edits',
  'mobile-record',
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
  'templates',
  'image',
  'styles',
  'ai',
  'ai-create',
  'pipeline-c',
  'design',
  'remix',
  'object-swap',
  'ai-influencer',
  'creator-influencer',
  'remixnfluencer',
  'script-writer',
  'scriptwriter',
  'prism-lab',
])

const PATH_TO_TAB_ALIASES = {
  '/': 'home',
  '/home': 'home',
  '/learn': 'learn',
  '/workshop': 'learn',
  '/edits': 'edits',
  '/z-editor': 'edits',
  '/zeditor': 'edits',
  '/reels': 'edits',
  '/ai-reel-editor': 'edits',
  '/template': 'templates',
  '/templates': 'templates',
  '/marketing': 'marketing',
  '/marketing-templates': 'marketing',
  '/ai': 'ai',
  '/ai-studio': 'ai',
  '/aistudio': 'ai',
  '/image': 'image',
  '/images': 'image',
  '/ai/image': 'image',
  '/ai/images': 'image',
  '/image-studio': 'image',
  '/ugc': 'ugc',
  '/ugc-engine': 'ugc',
  '/ugc-studio': 'ugc',
  '/avatar': 'avatar',
  '/avatar-studio': 'avatar',
  '/avatarstudio': 'avatar',
  '/avatar-character': 'avatar',
  '/character-sheet': 'avatar',
  '/cinematic-studio': 'cinematic-studio',
  '/cinema-studio': 'cinematic-studio',
  '/real-estate-studio': 'real-estate-studio',
  '/studio': 'studio',
  '/studio-generator': 'studio',
  '/remix': 'remix',
  '/remix-studio': 'remix',
  '/motion-transfer': 'remix',
  '/motiontransfer': 'remix',
  '/assets': 'assets',
  '/assets-library': 'assets',
  '/script-writer': 'script-writer',
  '/scriptwriter': 'script-writer',
};

function resolveTabFromPathname(rawPathname) {
  const cleanPath = (rawPathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  if (typeof window !== 'undefined' && /^(learn|workshop)\./i.test(window.location.hostname) && (cleanPath === '/' || cleanPath === '/home')) {
    return 'learn';
  }
  if (Object.hasOwn(PATH_TO_TAB_ALIASES, cleanPath)) {
    return PATH_TO_TAB_ALIASES[cleanPath];
  }
  const candidate = cleanPath.slice(1);
  return FULL_HEIGHT_TABS.has(candidate) ? candidate : 'home';
}

const IS_LOCALHOST = typeof window !== 'undefined' && (
  window.location.hostname === 'localhost' || 
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname.endsWith('.local')
);

function App() {
  const activeTab = useAppStore(state => state.activeTab)
  const setActiveTab = useAppStore(state => state.setActiveTab)
  const isEditsBusyGenerating = useAppStore(state => Boolean(state.isEditsBusyGenerating))
  const isStudioBusyGenerating = useAppStore(state => Boolean(state.isStudioBusyGenerating) || (state.activeGenerationJobs || []).some(j => j.sourceStudio === 'cinema'))
  const isUgcBusyGenerating = useAppStore(state => (state.activeGenerationJobs || []).some(j => j.sourceStudio === 'ugc'))
  const [isMobileScreen, setIsMobileScreen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  )
  const [hasVisitedEdits, setHasVisitedEdits] = useState(() => activeTab === 'edits')
  const [hasVisitedUgc, setHasVisitedUgc] = useState(() => activeTab === 'ugc')
  const [ugcGalleryRequest, setUgcGalleryRequest] = useState(0)
  const [hasVisitedStudio, setHasVisitedStudio] = useState(() => activeTab === 'studio')
  const [hasVisitedImage, setHasVisitedImage] = useState(() => activeTab === 'image')
  const isImageBusyGenerating = useAppStore(state => (state.activeGenerationJobs || []).some(j => j.sourceStudio === 'image'))

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => setIsMobileScreen(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  const [user, setUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [isRecoveringPassword, setIsRecoveringPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const userProfile = useAppStore(state => state.userProfile)
  const fetchBalance = useAppStore(state => state.fetchBalance)
  const isAdmin = userProfile?.email === 'premspaw@gmail.com' || IS_LOCALHOST;
  const showClaimCreditsModal = useAppStore(state => state.showClaimCreditsModal);
  const isShowingAuthModal = useAppStore(state => state.isShowingAuthModal);
  const setShowingAuthModal = useAppStore(state => state.setShowingAuthModal);

  // Guard: If non-admin user is on a restricted tab, bounce to ugc
  useEffect(() => {
    if (!isAdmin) {
      const allowedForRegular = new Set([
        'ugc',
        'edits',
        'mobile-record',
        'avatar',
        'living-avatar',
        'cinematic-studio',
        'real-estate-studio',
        'studio',
        'marketing',
        'ads-studio',
        'templates',
        'image',
        'styles',
        'ai',
        'ai-create',
        'pipeline-c',
        'remix',
        'object-swap',
        'ai-influencer',
        'creator-influencer',
        'remixnfluencer',
        'mcp-connection',
        'assets',
        'script-writer',
        'scriptwriter',
        'brand-voice',
        'yourvoice',
        'pricing',
        'learn',
        'settings',
        'auth',
        'home'
      ]);
      if (activeTab && !allowedForRegular.has(activeTab)) {
        console.log(`[RoleGuard] Redirecting regular user from '${activeTab}' to 'ugc'`);
        setActiveTab('ugc');
      }
    }
  }, [activeTab, isAdmin, setActiveTab]);

  useEffect(() => {
    if (activeTab === 'edits') {
      setHasVisitedEdits(true);
    } else if (activeTab === 'ugc') {
      setHasVisitedUgc(true);
    } else if (activeTab === 'studio') {
      setHasVisitedStudio(true);
    } else if (activeTab === 'image') {
      setHasVisitedImage(true);
    }
    // Load heavy studio/caption Google Fonts only when entering a non-landing studio route
    if (activeTab && activeTab !== 'home' && typeof document !== 'undefined') {
      if (!document.getElementById('zerolens-studio-fonts')) {
        const link = document.createElement('link');
        link.id = 'zerolens-studio-fonts';
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=JetBrains+Mono:wght@400;700&family=Space+Mono:wght@400;700&family=Syne:wght@400;700;800&family=Anton&family=Caveat:wght@600;700&family=Gochi+Hand&family=Montserrat:ital,wght@0,700;0,800;0,900;1,700&family=Noto+Sans+Kannada:wght@500;700;800&family=Poppins:wght@600;700;800&display=swap';
        document.head.appendChild(link);
      }
    }
  }, [activeTab]);

  // 1. Sync URL path -> activeTab on mount (initial load)
  const hasSyncedInitialUrlRef = React.useRef(false);
  const initialTargetTabRef = React.useRef(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const resolved = resolveTabFromPathname(window.location.pathname);
    hasSyncedInitialUrlRef.current = true;
    initialTargetTabRef.current = resolved;
    setActiveTab(resolved);
  }, [setActiveTab]);

  // 2. Sync activeTab -> URL path on tab change
  useEffect(() => {
    if (typeof window === 'undefined' || !hasSyncedInitialUrlRef.current) return;
    if (initialTargetTabRef.current && activeTab !== initialTargetTabRef.current) return;
    initialTargetTabRef.current = null;
    const currentPath = window.location.pathname.toLowerCase();
    if (resolveTabFromPathname(currentPath) === activeTab) return;

    let expectedPath = '/';
    if (activeTab === 'avatar') {
      expectedPath = '/avatar-studio';
    } else if (activeTab !== 'home') {
      expectedPath = `/${activeTab}`;
    }

    if (currentPath !== expectedPath) {
      window.history.pushState({ tab: activeTab }, '', expectedPath);
      const currentProfile = useAppStore.getState().userProfile;
      trackMetaPageView({
        email: currentProfile?.email,
        externalId: currentProfile?.id,
      });
    }
  }, [activeTab]);

  // Keep unified Coin balance synced across tab switches and window focus
  useEffect(() => {
    const uid = user?.id || userProfile?.id;
    if (!uid || uid === 'local_admin') return;
    fetchBalance(uid);
  }, [activeTab, user?.id, userProfile?.id, fetchBalance]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleFocus = () => {
      const uid = user?.id || useAppStore.getState().userProfile?.id;
      if (uid && uid !== 'local_admin') {
        fetchBalance(uid);
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [user?.id, fetchBalance]);

  // 3. Handle browser Back/Forward navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      setActiveTab(resolveTabFromPathname(window.location.pathname));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [setActiveTab]);

  // Check for existing session on mount
  useEffect(() => {
    initFaviconAnimation();

    // Global listener for stale chunk / dynamic import errors
    const handleChunkError = (event) => {
      const msg = String(event?.reason?.message || event?.reason || event?.message || event?.error || '');
      if (
        msg.includes('Failed to fetch dynamically imported module') ||
        msg.includes('Expected a JavaScript-or-Wasm module script') ||
        msg.includes('dynamically imported module') ||
        msg.includes('Importing a module script failed')
      ) {
        const lastReload = Number(sessionStorage.getItem('chunk_reload_time') || '0');
        const now = Date.now();
        if (now - lastReload > 8000) {
          sessionStorage.setItem('chunk_reload_time', String(now));
          console.warn('[Vite Chunk Listener] Auto-reloading due to new deployment...');
          window.location.reload();
        }
      }
    };

    window.addEventListener('unhandledrejection', handleChunkError);
    window.addEventListener('error', handleChunkError);

    return () => {
      window.removeEventListener('unhandledrejection', handleChunkError);
      window.removeEventListener('error', handleChunkError);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const safetyTimer = setTimeout(() => {
      if (mounted) setAuthChecked(true);
    }, 1500);

    const consumePendingOAuthRedirect = (authUser) => {
      if (!authUser) return false;
      let pending = false;
      try {
        if (sessionStorage.getItem('zerolens_oauth_pending') === '1') {
          sessionStorage.removeItem('zerolens_oauth_pending');
          pending = true;
        }
      } catch {
        pending = false;
      }
      if (!pending) return false;
      setShowingAuthModal(false);
      void routeAfterSignIn(authUser);
      return true;
    };

    const checkSession = async () => {
      try {
        if (supabase) {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user && mounted) {
            setUser(session.user);
            if (!useAppStore.getState().userProfile?.id) {
              useAppStore.getState().setUserProfile({
                id: session.user.id,
                email: session.user.email || '',
                tier: 'FREE',
              });
            }
            useAppStore.getState().fetchUserProfile(session.user.id);
            if (consumePendingOAuthRedirect(session.user)) {
              return;
            }
            if (!useAppStore.getState().pendingLandingUgcDraft) {
              const restored = await loadPendingLandingDraftForUser(session.user);
              if (restored && mounted) {
                useAppStore.getState().setPendingLandingUgcDraft({
                  ...restored,
                  durationSec: 15,
                  resolution: '720p',
                  aspectRatio: '9:16',
                  autoGenerateSample: true,
                  inlineDashboard: false,
                });
                useAppStore.getState().setActiveProjectId('default');
                setHasVisitedUgc(true);
                setUgcGalleryRequest((request) => request + 1);
                setActiveTab('ugc');
              }
            }
          } else if (IS_LOCALHOST && mounted && !useAppStore.getState().userProfile) {
            useAppStore.getState().fetchUserProfile('local_admin');
          }
        }
      } catch (err) {
        console.warn('Session check error / network timeout:', err);
        if (IS_LOCALHOST && mounted) {
          useAppStore.getState().fetchUserProfile('local_admin');
        }
      } finally {
        if (mounted) setAuthChecked(true);
        clearTimeout(safetyTimer);
      }
    };
    checkSession();

    // Listen for auth state changes
    if (supabase) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        (event, session) => {
          if (event === 'PASSWORD_RECOVERY') {
            setIsRecoveringPassword(true);
          }
          
          const currentUserId = useAppStore.getState().userProfile?.id || null;
          const nextUserId = session?.user?.id || null;

          if (!session || (currentUserId && nextUserId && currentUserId !== nextUserId)) {
            useAppStore.getState().clearSession();
          }
          
          if (session?.user) {
            setUser(session.user);
            useAppStore.getState().fetchUserProfile(session.user.id);
            if (event === 'SIGNED_IN') {
              consumePendingOAuthRedirect(session.user);
            }
          } else {
            setUser(null);
          }
        }
      );
      return () => {
        mounted = false;
        clearTimeout(safetyTimer);
        subscription.unsubscribe();
      };
    }
    return () => {
      mounted = false;
      clearTimeout(safetyTimer);
    };
  }, []);

  const handleEnterStudio = () => {
    if (user) {
      // Already logged in, go directly to Image Generator (/image)
      setActiveTab('image');
    } else {
      // Not logged in, show auth page
      setActiveTab('auth');
    }
  };

  const handleQuickUgc = async (draft) => {
    if (draft && !draft.openStudioGuide) {
      await useAppStore.getState().setPendingLandingUgcDraft({
        ...draft,
        durationSec: 15,
        resolution: '720p',
        aspectRatio: '9:16',
        autoGenerateSample: true,
        inlineDashboard: false,
        savedAt: draft.savedAt || Date.now(),
      });
    }
    if (user) {
      // Already signed in: go straight to UGC Gallery where the 15s 720p video auto-generates
      useAppStore.getState().setActiveProjectId('default');
      setHasVisitedUgc(true);
      setUgcGalleryRequest((request) => request + 1);
      setActiveTab('ugc');
      return;
    }
    // Guest user: go to Sign Up / Sign In first; auto-generation triggers ONLY after sign-up
    setActiveTab('auth');
  };

  const routeAfterSignIn = async (authUser) => {
    setUser(authUser);
    if (authUser?.id && !useAppStore.getState().userProfile?.id) {
      useAppStore.getState().setUserProfile({
        id: authUser.id,
        email: authUser.email || '',
        tier: 'FREE',
      });
    }
    if (authUser?.id) {
      void useAppStore.getState().fetchUserProfile(authUser.id, { force: true });
    }
    let hasPendingCheckout = false;
    try {
      if (sessionStorage.getItem('zerolens_pending_checkout')) {
        sessionStorage.removeItem('zerolens_pending_checkout');
        hasPendingCheckout = true;
      }
    } catch (e) {
      console.debug('[Auth] pending checkout check:', e);
    }
    if (hasPendingCheckout) {
      setActiveTab('pricing');
      useAppStore.getState().showToast?.('Signed in! Select your Coin pack to complete payment.', 'success');
      return;
    }
    let draft = useAppStore.getState().pendingLandingUgcDraft;
    if (draft?.signupEmail && draft.signupEmail !== authUser?.email?.trim().toLowerCase()) {
      draft = null;
      useAppStore.getState().clearPendingLandingUgcDraft();
    }
    if (!draft) {
      draft = await loadPendingLandingDraftForUser(authUser);
      if (draft) {
        useAppStore.getState().setPendingLandingUgcDraft(draft);
      }
    }
    const savedReturn = getAuthReturnTarget();
    clearAuthReturnTarget();

    if (draft) {
      // After sign-up/sign-in with a landing draft, direct straight to UGC Gallery
      // so the 15s 720p auto-script + video pipeline triggers immediately inside the gallery
      await useAppStore.getState().setPendingLandingUgcDraft({
        ...draft,
        durationSec: 15,
        resolution: '720p',
        aspectRatio: '9:16',
        autoGenerateSample: true,
        inlineDashboard: false,
      });
      useAppStore.getState().setActiveProjectId('default');
      setHasVisitedUgc(true);
      setUgcGalleryRequest((request) => request + 1);
      setActiveTab('ugc');
      return;
    }

    if (savedReturn?.tab && savedReturn.tab !== 'auth') {
      setActiveTab(savedReturn.tab === 'motion-transfer' ? 'remix' : savedReturn.tab);
      useAppStore.getState().showToast?.(
        `Signed in! Returning to ${savedReturn.label} — use NB2 2.1 for 3+ free starter images ⚡`,
        'success'
      );
      return;
    }

    if (activeTab === 'home' || activeTab === 'auth') {
      setActiveTab('home');
    }
  };

  const handleAuthSuccess = (authUser) => {
    void routeAfterSignIn(authUser);
  };

  const PUBLIC_INSTANT_TABS = new Set(['home', 'pricing', 'auth']);
  if (!authChecked && !PUBLIC_INSTANT_TABS.has(activeTab)) return <StudioLoader />;

  const renderTabContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <LandingPage
            onEnter={handleEnterStudio}
            onPricing={() => setActiveTab('pricing')}
            onQuickUgc={handleQuickUgc}
            onOpenUgcStudio={() => setActiveTab('ugc')}
            onOpenUgcGallery={() => {
              useAppStore.getState().setActiveProjectId('default');
              setUgcGalleryRequest((request) => request + 1);
              setActiveTab('ugc');
            }}
            isSignedIn={Boolean(user)}
            signedInUserId={user?.id}
            isAdmin={isAdmin}
          />
        );
      case 'auth':
        return <AuthPage onAuthSuccess={handleAuthSuccess} />;
      case 'assets':
        return (
          <AssetsLibrary
            setActiveTab={setActiveTab}
            onSelectReference={() => setActiveTab('avatar')}
          />
        );
      case 'avatar':
        return <AvatarStudio />;
      case 'living-avatar':
        return <LivingAvatar />;
      case 'directors-cut':
        return <PlaygroundCanvas />;
      case 'marketing':
        return <MarketingStudio initialWorkspace="marketing" />;
      case 'ads-studio':
        return <MarketingStudio initialWorkspace="ads-studio" />;
      case 'ugc':
        return null;
      case 'motion-control':
        return <MotionControl />;
      case 'admin':
        return <AssetManager />;
      case 'settings':
        return <SettingsPage />;
      case 'pricing':
        return <PricingPage />;
      case 'learn':
        return <FilmmakingWorkshopPage />;
      case 'brand-voice':
        return <BrandVoicePage />;
      case 'cinematic-studio':
        return <CinematicStudio />;
      case 'real-estate-studio':
        return <RealEstateStudioPage />;
      case 'studio':
        return null;
      case 'yourvoice':
        return <YourVoice />;
      case 'mcp-connection':
        return <McpConnectionPage />;
      case 'script-writer':
      case 'scriptwriter':
        return <ScriptWriterPage onSendToStudio={() => setActiveTab('edits')} />;
      case 'templates':
        return <TemplatesPage />;
      case 'image':
        return null;
      case 'styles':
        return <StylesPage />;
      case 'ai':
      case 'ai-create':
        return <StylesPage layoutMode="template-studio" />;
      case 'pipeline-c':
        return <StylesPage layoutMode="template-studio" />;
      case 'edits':
        return null;
      case 'mobile-record':
        return <EditsMobileRecordPage />;
      case 'remix':
        return <MotionTransferStudio key="remix" />;
      case 'object-swap':
        return <MotionTransferStudio key="object-swap" initialMode="object" />;
      case 'ai-influencer':
      case 'creator-influencer':
      case 'remixnfluencer':
        return <RemixStudio initialMode="ai-influencer" />;
      case 'design':
        return null;
      default:
        return null;
    }
  };


  const getContainerClass = () => {
    if (activeTab === 'settings' || activeTab === 'pricing' || activeTab === 'learn' || activeTab === 'auth' || activeTab === 'mcp-connection') {
      return 'h-full w-full overflow-y-auto'
    }
    return FULL_HEIGHT_TABS.has(activeTab) ? 'h-full w-full' : 'p-4'
  }

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      <div className={getContainerClass()}>
        {/* On desktop, keep visited studios mounted; on mobile (<768px), unmount idle off-screen studios to prevent RAM pressure & jank while keeping actively generating studios alive */}
        {hasVisitedEdits && (activeTab === 'edits' || isEditsBusyGenerating || !isMobileScreen) && (
          <div
            className={activeTab === 'edits' ? 'h-full w-full' : 'hidden'}
            aria-hidden={activeTab !== 'edits'}
          >
            <StudioErrorBoundary key="edits-persistent">
              <Suspense fallback={<StudioLoader />}>
                <EditsPage isPageVisible={activeTab === 'edits'} />
              </Suspense>
            </StudioErrorBoundary>
          </div>
        )}
        {hasVisitedUgc && (activeTab === 'ugc' || isUgcBusyGenerating || !isMobileScreen) && (
          <div
            className={activeTab === 'ugc' ? 'h-full w-full' : 'hidden'}
            aria-hidden={activeTab !== 'ugc'}
          >
            <StudioErrorBoundary key="ugc-persistent">
              <Suspense fallback={<StudioLoader />}>
                <UGC isPageVisible={activeTab === 'ugc'} galleryRequest={ugcGalleryRequest} />
              </Suspense>
            </StudioErrorBoundary>
          </div>
        )}
        {hasVisitedStudio && (activeTab === 'studio' || isStudioBusyGenerating || !isMobileScreen) && (
          <div
            className={activeTab === 'studio' ? 'h-full w-full' : 'hidden'}
            aria-hidden={activeTab !== 'studio'}
          >
            <StudioErrorBoundary key="studio-persistent">
              <Suspense fallback={<StudioLoader />}>
                <StudioPage isPageVisible={activeTab === 'studio'} />
              </Suspense>
            </StudioErrorBoundary>
          </div>
        )}
        {hasVisitedImage && (activeTab === 'image' || isImageBusyGenerating || !isMobileScreen) && (
          <div
            className={activeTab === 'image' ? 'h-full w-full' : 'hidden'}
            aria-hidden={activeTab !== 'image'}
          >
            <StudioErrorBoundary key="image-persistent">
              <Suspense fallback={<StudioLoader />}>
                <ImageChatPage />
              </Suspense>
            </StudioErrorBoundary>
          </div>
        )}
        {activeTab !== 'edits' && activeTab !== 'ugc' && activeTab !== 'studio' && activeTab !== 'image' && (
          <div
            key={activeTab}
            className={activeTab === 'home' ? 'h-full w-full' : 'h-full w-full animate-[fadeIn_0.22s_ease-out]'}
          >
            <StudioErrorBoundary key={activeTab}>
              <Suspense fallback={<StudioLoader />}>
                {renderTabContent()}
              </Suspense>
            </StudioErrorBoundary>
          </div>
        )}
      </div>

      {isRecoveringPassword && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[9999]">
          <div className="bg-zinc-900 border border-white/10 p-6 rounded-2xl w-full max-w-sm text-center shadow-2xl">
            <h3 className="text-xl font-bold bg-gradient-to-r from-lime-400 to-emerald-400 bg-clip-text text-transparent mb-2">Reset Password</h3>
            <p className="text-xs text-zinc-400 mb-5">Choose a new password for your account.</p>
            <input 
               type="password" 
               placeholder="Enter new password" 
               value={newPassword}
               onChange={(e) => setNewPassword(e.target.value)}
               className="w-full bg-black/50 border border-white/10 rounded-lg p-3 text-white text-sm outline-none mb-4 focus:border-lime-500 transition-colors"
            />
            <button 
               onClick={async () => {
                   if (!newPassword || newPassword.length < 6) {
                       alert("Password must be at least 6 characters!");
                       return;
                   }
                   const { error } = await supabase.auth.updateUser({ password: newPassword });
                   if (error) { 
                       alert(error.message); 
                   } else { 
                       alert("Password updated successfully!"); 
                       setIsRecoveringPassword(false);
                       setNewPassword('');
                   }
               }}
               className="w-full bg-lime-400 text-black font-bold p-3 rounded-xl hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-lime-500/20"
            >
               Save New Password
            </button>
            <button 
               onClick={() => setIsRecoveringPassword(false)}
               className="text-[10px] text-zinc-500 hover:text-white mt-4 transition-colors"
            >
               Skip for now
            </button>
          </div>
        </div>
      )}

      {isShowingAuthModal && !user && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-[99999]">
          <div className="relative bg-zinc-950 border border-white/5 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-hidden shadow-2xl p-2 flex flex-col items-center">
            
            <button 
              onClick={() => setShowingAuthModal(false)}
              aria-label="Close sign in"
              className="absolute top-4 right-4 text-zinc-500 hover:text-white transition-colors z-[100]"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-full flex-1 overflow-y-auto max-h-[85vh]">
              <Suspense fallback={<StudioLoader />}>
                <AuthPage
                  onAuthSuccess={(u) => {
                    setShowingAuthModal(false);
                    void routeAfterSignIn(u);
                  }}
                  isModal={true}
                />
              </Suspense>
            </div>

          </div>
        </div>
      )}

      {showClaimCreditsModal && (
        <Suspense fallback={null}>
          <ClaimFreeCreditsModal />
        </Suspense>
      )}
      <Toast />
    </Layout>
  )
}

export default function ZeroLensEntry() {
  const cleanPath = window.location.pathname.replace(/\/+$/, '');
  if (cleanPath === '/mobile-record') {
    return <React.Suspense fallback={null}><EditsMobileRecordPage /></React.Suspense>;
  }
  if (cleanPath === '/prism-lab') {
    return <React.Suspense fallback={null}><PrismLabPage /></React.Suspense>;
  }
  return <App />;
}
