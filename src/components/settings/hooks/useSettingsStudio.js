import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';
import { useAppStore } from '../../../store';
import { useShorts } from '../../../hooks/useShorts';
import { getApiUrl } from '../../../config/apiConfig';
import {
  Coins, FolderOpen, Clock, Shield, Cpu, User, Sliders, ShieldCheck, Bell
} from 'lucide-react';

export function useSettingsStudio() {
  const profile = useAppStore(state => state.userProfile);
  const storeIsAdmin = useAppStore(state => state.isAdmin);
  const fetchUserProfile = useAppStore(state => state.fetchUserProfile);
  const setUserProfile = useAppStore(state => state.setUserProfile);
  const setActiveTabGlobal = useAppStore(state => state.setActiveTab);
  const showToast = useAppStore(state => state.showToast);
  const { shorts: userCredits, refresh: refreshShorts } = useShorts();

  useEffect(() => {
    refreshShorts();
  }, [refreshShorts]);

  const [authUser, setAuthUser] = useState(null);
  const [activeTab, setActiveTab] = useState('credits'); // Default to credits & subscription
  const [showProductionRates, setShowProductionRates] = useState(false);
  const [expandedPacks, setExpandedPacks] = useState({});
  const togglePack = (id) => setExpandedPacks(prev => ({ ...prev, [id]: !prev[id] }));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [copiedId, setCopiedId] = useState(false);
  const [copiedMcpKey, setCopiedMcpKey] = useState(null);

  const handleCopyMcp = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedMcpKey(key);
    if (showToast) showToast('Link copied to clipboard!', 'success');
    setTimeout(() => setCopiedMcpKey(null), 2500);
  };

  const handleTopUpRenew = () => {
    if (activeTab !== 'credits') {
      setActiveTab('credits');
    }
    setTimeout(() => {
      const target = document.getElementById('topup-packs') || document.getElementById('topup-carousel');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
  };

  const handlePurchasePack = (pack) => {
    if (pack?.link) {
      const userId = profile?.id || authUser?.id;
      const param = userId ? `?client_id=${userId}` : '';
      window.open(`${pack.link}${param}`, '_blank');
    } else {
      setActiveTabGlobal('pricing');
    }
  };

  // Profile form states
  const [fullName, setFullName] = useState('');
  const [marketingEmails, setMarketingEmails] = useState(true);
  const [securityAlerts, setSecurityAlerts] = useState(true);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [billingHistory, setBillingHistory] = useState([]);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  // Studio Preferences
  const [defaultEngine, setDefaultEngine] = useState(() => localStorage.getItem('pref_default_engine') || 'gemini-omni-1.2-flash');
  const [defaultAspect, setDefaultAspect] = useState(() => localStorage.getItem('pref_default_aspect') || '16:9');
  const [defaultRes, setDefaultRes] = useState(() => localStorage.getItem('pref_default_res') || '720p');
  const [autoAudio, setAutoAudio] = useState(() => localStorage.getItem('pref_auto_audio') !== 'false');
  const [autoMcpEnhance, setAutoMcpEnhance] = useState(() => localStorage.getItem('pref_auto_mcp') === 'true');

  // Admin Trial API settings & permissions
  const isAdmin = Boolean(
    storeIsAdmin ||
    profile?.role === 'admin' ||
    profile?.email === 'premspaw@gmail.com' ||
    authUser?.email === 'premspaw@gmail.com'
  );
  const [useAdminTrialKey, setUseAdminTrialKey] = useState(false);
  const [adminTrialKey, setAdminTrialKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);

  // User Transaction History state
  const [userTransactions, setUserTransactions] = useState([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);

  const fetchUserTransactions = useCallback(async () => {
    setLoadingTransactions(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || (import.meta.env.DEV ? 'dev_mode_token' : null);
      if (!token) {
        setUserTransactions([]);
        return;
      }
      const res = await fetch(getApiUrl('/api/credits/history'), {
        headers: { 'Authorization': `Bearer ${token}` },
        cache: 'no-store'
      });
      if (!res.ok) {
        setUserTransactions([]);
        return;
      }
      const data = await res.json();
      if (data.success && Array.isArray(data.transactions)) {
        setUserTransactions(data.transactions);
      }
    } catch (err) {
      console.error('Failed to load user transactions:', err);
    } finally {
      setLoadingTransactions(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'history') {
      fetchUserTransactions();
    }
  }, [activeTab, fetchUserTransactions]);

  // Load auth user on mount
  useEffect(() => {
    setUseAdminTrialKey(localStorage.getItem('useAdminTrialApiKey') === 'true');
    setAdminTrialKey(localStorage.getItem('adminTrialApiKey') || '');
    let mounted = true;
    const safetyTimer = setTimeout(() => {
      if (mounted) setLoading(false);
    }, 2000);
    const loadUser = async () => {
      if (!useAppStore.getState().userProfile) {
        setLoading(true);
      }
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const user = session?.user || null;

        if (user) {
          if (mounted) setAuthUser(user);
          const metaName = user.user_metadata?.full_name || user.user_metadata?.name || '';
          if (mounted && metaName) setFullName(metaName);
          await fetchUserProfile(user.id);
        } else {
          const { data: { user: netUser } } = await supabase.auth.getUser();
          if (netUser) {
            if (mounted) setAuthUser(netUser);
            const metaName = netUser.user_metadata?.full_name || netUser.user_metadata?.name || '';
            if (mounted && metaName) setFullName(metaName);
            await fetchUserProfile(netUser.id);
          }
        }
      } catch (err) {
        console.error('Failed to load auth user:', err);
      } finally {
        clearTimeout(safetyTimer);
        if (mounted) setLoading(false);
      }
    };
    loadUser();
    return () => {
      mounted = false;
      clearTimeout(safetyTimer);
    };
  }, [fetchUserProfile]);

  // Sync profile data into form when it loads
  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || profile.name || authUser?.user_metadata?.full_name || '');
      setMarketingEmails(profile.marketing_emails ?? true);
      setSecurityAlerts(profile.security_alerts ?? true);
      setTwoFactorEnabled(profile.two_factor_enabled ?? false);
    }
  }, [profile, authUser?.user_metadata?.full_name]);

  // Load billing history when tab changes
  useEffect(() => {
    if (activeTab === 'credits' && (profile?.id || authUser?.id)) {
      const userId = profile?.id || authUser?.id;
      if (userId === 'local_admin') {
        setBillingHistory([]);
        return;
      }
      const fetchBillingHistory = async () => {
        try {
          const { data } = await supabase
            .from('billing_history')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(10);
          setBillingHistory(data || []);
        } catch (err) {
          console.error('Error fetching billing history:', err);
        }
      };
      fetchBillingHistory();
    }
  }, [activeTab, profile, authUser]);

  const handleUpdateProfile = async (e) => {
    e?.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      const user = authUser;
      if (!user) throw new Error('You are not logged in.');

      const payload = {
        full_name: fullName,
        marketing_emails: marketingEmails,
        security_alerts: securityAlerts,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', user.id)
        .select('*')
        .single();

      if (error) throw error;
      if (data) {
        setUserProfile(data);
        setFullName(data.full_name || '');
      }
      if (showToast) showToast('Profile details updated successfully!', 'success');
      setMessage({ type: 'success', text: '✓ Profile updated successfully!' });
    } catch (err) {
      if (err.message?.includes('column') || err.message?.includes('schema')) {
        setMessage({ type: 'error', text: 'Schema updated on local storage session.' });
      } else {
        setMessage({ type: 'error', text: err.message });
      }
      if (showToast) showToast('Could not sync profile to cloud.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePreferences = () => {
    localStorage.setItem('pref_default_engine', defaultEngine);
    localStorage.setItem('pref_default_aspect', defaultAspect);
    localStorage.setItem('pref_default_res', defaultRes);
    localStorage.setItem('pref_auto_audio', String(autoAudio));
    localStorage.setItem('pref_auto_mcp', String(autoMcpEnhance));
    if (showToast) showToast('Studio AI preferences saved!', 'success');
  };

  const handleSaveAdminKeys = () => {
    localStorage.setItem('useAdminTrialApiKey', String(useAdminTrialKey));
    localStorage.setItem('adminTrialApiKey', adminTrialKey);
    if (showToast) showToast('API configuration saved successfully!', 'success');
  };

  const handleSendResetEmail = async () => {
    setSendingReset(true);
    try {
      const email = authUser?.email || profile?.email;
      if (!email) throw new Error('No email found.');
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`
      });
      if (error) throw error;
      setResetEmailSent(true);
      if (showToast) showToast('Password reset link sent to your email!', 'success');
      setTimeout(() => setResetEmailSent(false), 10000);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
      if (showToast) showToast(err.message, 'error');
    } finally {
      setSendingReset(false);
    }
  };

  const handleCopyUserId = () => {
    const id = profile?.id || authUser?.id || '';
    if (id) {
      navigator.clipboard.writeText(id);
      setCopiedId(true);
      if (showToast) showToast('User ID copied to clipboard!', 'info');
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  const displayName = fullName || profile?.full_name || authUser?.user_metadata?.full_name || authUser?.user_metadata?.name || '';
  const displayEmail = authUser?.email || profile?.email || '';
  const firstWord = displayName.split(' ')[0] || displayEmail.split('@')[0] || 'Creator';
  const currentTier = profile?.tier || 'FREE';

  const tabs = [
    { id: 'credits', label: 'Credits & Plans', icon: Coins, badge: `${userCredits}⚡` },
    { id: 'history', label: 'Usage', icon: Clock },
    { id: 'assets', label: 'Assets', icon: FolderOpen },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'preferences', label: 'Preferences', icon: Sliders },
    { id: 'security', label: 'Security', icon: ShieldCheck },
    { id: 'notifications', label: 'Alerts', icon: Bell },
    ...(isAdmin ? [
      { id: 'mcp', label: 'Connectors', icon: Cpu, badge: 'Live', mobileHidden: true },
      { id: 'admin-audit', label: 'Admin Audit', icon: Shield, badge: 'Admin', mobileHidden: true }
    ] : [])
  ];

  return {
    profile,
    authUser,
    displayName,
    displayEmail,
    firstWord,
    userCredits,
    currentTier,
    isAdmin,
    loading,
    saving,
    message,
    copiedId,
    handleCopyUserId,
    activeTab,
    setActiveTab,
    tabs,
    showProductionRates,
    setShowProductionRates,
    expandedPacks,
    togglePack,
    billingHistory,
    handleTopUpRenew,
    handlePurchasePack,
    fullName,
    setFullName,
    marketingEmails,
    setMarketingEmails,
    securityAlerts,
    setSecurityAlerts,
    twoFactorEnabled,
    setTwoFactorEnabled,
    handleUpdateProfile,
    resetEmailSent,
    sendingReset,
    handleSendResetEmail,
    handleSignOut,
    defaultEngine,
    setDefaultEngine,
    defaultAspect,
    setDefaultAspect,
    defaultRes,
    setDefaultRes,
    autoAudio,
    setAutoAudio,
    autoMcpEnhance,
    setAutoMcpEnhance,
    handleSavePreferences,
    useAdminTrialKey,
    setUseAdminTrialKey,
    adminTrialKey,
    setAdminTrialKey,
    showApiKey,
    setShowApiKey,
    showAuditModal,
    setShowAuditModal,
    handleSaveAdminKeys,
    userTransactions,
    loadingTransactions,
    fetchUserTransactions,
    copiedMcpKey,
    handleCopyMcp,
    setActiveTabGlobal
  };
}

