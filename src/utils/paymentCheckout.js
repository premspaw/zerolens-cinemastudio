import { useAppStore } from '../store';

export const PENDING_CHECKOUT_KEY = 'zerolens_pending_checkout';

/**
 * Gates every Razorpay payment link behind authentication.
 *
 * - If the user is NOT signed in, saves the intended checkout link, shows a clear
 *   toast, and redirects to the Login page (`auth`) so guest payments can never
 *   happen without a linked account.
 * - If the user IS signed in, opens the Razorpay payment page with `client_id`
 *   (and prefilled `email` when available) so the webhook always credits their
 *   Shorts balance reliably.
 */
export function openRazorpayCheckout(link, { userProfile, fallbackUserId, fallbackEmail } = {}) {
  if (!link) return false;

  const store = useAppStore.getState();
  const resolvedProfile = userProfile || store.userProfile;
  const userId = resolvedProfile?.id || fallbackUserId || '';
  const userEmail = String(resolvedProfile?.email || fallbackEmail || '').trim();

  if (!userId) {
    try {
      sessionStorage.setItem(PENDING_CHECKOUT_KEY, link);
    } catch (e) {
      console.debug('[Payment] pending checkout save:', e);
    }
    store.showToast?.(
      'Please sign in first so your Shorts credits are added to your account.',
      'info'
    );
    store.setActiveTab?.('auth');
    return false;
  }

  try {
    const url = new URL(link);
    url.searchParams.set('client_id', userId);
    if (userEmail) {
      url.searchParams.set('email', userEmail);
    }
    window.open(url.toString(), '_blank', 'noopener,noreferrer');
  } catch {
    const sep = link.includes('?') ? '&' : '?';
    const emailParam = userEmail ? `&email=${encodeURIComponent(userEmail)}` : '';
    window.open(`${link}${sep}client_id=${encodeURIComponent(userId)}${emailParam}`, '_blank', 'noopener,noreferrer');
  }

  return true;
}

