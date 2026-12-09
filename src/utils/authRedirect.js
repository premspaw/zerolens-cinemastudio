import { useAppStore } from '../store';

export const AUTH_RETURN_TAB_KEY = 'zerolens_auth_return_tab';
export const AUTH_RETURN_REASON_KEY = 'zerolens_auth_return_reason';
export const MARKETING_GUEST_DRAFT_KEY = 'zerolens_marketing_guest_draft';

export const TAB_DISPLAY_NAMES = {
  home: 'Home',
  edits: 'AI Reel Editor',
  ai: 'AI Video Studio',
  'ai-create': 'AI Video Studio',
  'pipeline-c': 'AI Video Studio',
  styles: 'AI Styles Studio',
  image: 'Image Studio',
  ugc: 'UGC Studio',
  avatar: 'Avatar Character Studio',
  'living-avatar': 'Living Avatar Studio',
  studio: 'Cinema Studio',
  'cinematic-studio': 'Cinema Studio',
  'directors-cut': 'Directors Cut',
  marketing: 'Marketing Studio',
  'ads-studio': 'Ads Studio',
  templates: '9:16 Templates',
  remix: 'Remix Studio',
  'object-swap': 'Object Swap Studio',
  'ai-influencer': 'AI Influencer Studio',
  'creator-influencer': 'AI Influencer Studio',
  'motion-transfer': 'Motion Transfer Studio',
  'motion-control': 'Motion Control',
  yourvoice: 'Your Voice Studio',
  'brand-voice': 'Brand Voice',
  'script-writer': 'Script Writer',
  scriptwriter: 'Script Writer',
  pricing: 'Pricing',
  settings: 'Settings',
  assets: 'Assets Library',
};

export function getTabDisplayName(tabId) {
  if (!tabId) return 'Studio';
  return TAB_DISPLAY_NAMES[tabId] || 'Studio';
}

export function isSignedInUser(userProfile, isAdmin = false) {
  if (isAdmin) return true;
  const uid = userProfile?.id;
  return Boolean(
    uid &&
    uid !== 'anon' &&
    uid !== 'anonymous' &&
    uid !== 'local_user' &&
    uid !== 'local_guest'
  );
}

export function saveAuthReturnTab(tab, reason = 'free_credits') {
  if (typeof window === 'undefined') return;
  try {
    const cleanTab = tab && tab !== 'auth' ? tab : 'home';
    sessionStorage.setItem(AUTH_RETURN_TAB_KEY, cleanTab);
    if (reason) {
      sessionStorage.setItem(AUTH_RETURN_REASON_KEY, String(reason));
    }
  } catch {
    // Ignore storage errors in private browsing
  }
}

export function getAuthReturnTarget() {
  if (typeof window === 'undefined') return null;
  try {
    const tab = sessionStorage.getItem(AUTH_RETURN_TAB_KEY);
    if (!tab || tab === 'auth') return null;
    const reason = sessionStorage.getItem(AUTH_RETURN_REASON_KEY) || '';
    return {
      tab,
      label: getTabDisplayName(tab),
      reason,
    };
  } catch {
    return null;
  }
}

export function clearAuthReturnTarget() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(AUTH_RETURN_TAB_KEY);
    sessionStorage.removeItem(AUTH_RETURN_REASON_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function saveMarketingGuestDraft(draft) {
  if (typeof window === 'undefined' || !draft) return;
  try {
    sessionStorage.setItem(MARKETING_GUEST_DRAFT_KEY, JSON.stringify({
      ...draft,
      savedAt: Date.now(),
    }));
  } catch {
    // Ignore quota/storage errors
  }
}

export function consumeMarketingGuestDraft() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(MARKETING_GUEST_DRAFT_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(MARKETING_GUEST_DRAFT_KEY);
    const parsed = JSON.parse(raw);
    if (!parsed || (parsed.savedAt && Date.now() - parsed.savedAt > 30 * 60 * 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Navigates an unauthenticated guest straight to the Sign In / Sign Up page (`auth`),
 * saving their current studio tab so `routeAfterSignIn` returns them right back where
 * they left off once authenticated.
 *
 * @param {{ returnTab?: string | null, message?: string, reason?: string, silentToast?: boolean }} [options]
 */
export function redirectToAuthForGeneration({
  returnTab = null,
  message = 'Sign in or create a free account to make your first video free!',
  reason = 'free_credits',
  silentToast = false,
} = {}) {
  const store = useAppStore.getState();
  const targetReturnTab =
    returnTab ||
    (store.activeTab && store.activeTab !== 'auth' ? store.activeTab : 'home');

  saveAuthReturnTab(targetReturnTab, reason);
  store.setShowClaimCreditsModal?.(false);
  store.setShowingAuthModal?.(false);

  if (!silentToast && message) {
    store.showToast?.(message, 'info');
  }
  store.setActiveTab?.('auth');
  return false;
}

/**
 * Checks whether the current user is signed in. If not, redirects to the Sign In / Sign Up
 * page with `returnTab` preserved and returns `false`.
 *
 * @param {{ userProfile?: any, isAdmin?: boolean, returnTab?: string | null, message?: string, reason?: string }} [options]
 */
export function ensureSignedInOrRedirect({
  userProfile = undefined,
  isAdmin = undefined,
  returnTab = null,
  message = 'Sign in or create a free account to make your first video free!',
  reason = 'free_credits',
} = {}) {
  const store = useAppStore.getState();
  const resolvedProfile = userProfile !== undefined ? userProfile : store.userProfile;
  const resolvedAdmin = isAdmin !== undefined ? isAdmin : store.isAdmin;

  if (isSignedInUser(resolvedProfile, resolvedAdmin)) {
    return true;
  }

  return redirectToAuthForGeneration({
    returnTab,
    message,
    reason,
  });
}

