import React from 'react';
import { Loader2 } from 'lucide-react';
import { useSettingsStudio } from '../settings/hooks/useSettingsStudio';
import SettingsHeroBanner from '../settings/components/SettingsHeroBanner';
import SettingsTabsNav from '../settings/components/SettingsTabsNav';
import SettingsCreditsTab from '../settings/components/SettingsCreditsTab';
import SettingsHistoryTab from '../settings/components/SettingsHistoryTab';
import SettingsAdminAuditTab from '../settings/components/SettingsAdminAuditTab';
import SettingsMcpTab from '../settings/components/SettingsMcpTab';
import SettingsProfileTab from '../settings/components/SettingsProfileTab';
import SettingsPreferencesTab from '../settings/components/SettingsPreferencesTab';
import SettingsSecurityTab from '../settings/components/SettingsSecurityTab';
import SettingsNotificationsTab from '../settings/components/SettingsNotificationsTab';
import { UserCreditAuditModal } from '../admin/UserCreditAuditModal';
import { AssetsLibrary } from '../panels/AssetsLibrary';
import { PromoCarousel } from '../common/PromoCarousel';

export default function SettingsPage() {
  const studio = useSettingsStudio();

  if (studio.loading) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-[#07070b]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-[#D5FF40] animate-spin" />
          <p className="text-zinc-500 text-xs font-mono font-bold uppercase tracking-widest">
            Loading Account Settings...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden custom-scrollbar bg-[#050508] text-white relative select-none font-['Poppins',sans-serif]">
      {/* Ambient Background Neon Glows */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-0 left-1/4 w-[600px] max-w-full h-[350px] bg-gradient-to-b from-[#D5FF40]/10 via-emerald-500/5 to-transparent blur-[140px]" />
        <div className="absolute bottom-10 right-0 w-[400px] max-w-full h-[400px] bg-purple-600/10 blur-[130px]" />
      </div>

      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-24 relative z-10 space-y-4 sm:space-y-6">
        {/* 1. TOP HERO PROFILE & CREDIT STATUS BANNER */}
        <SettingsHeroBanner
          profile={studio.profile}
          authUser={studio.authUser}
          displayName={studio.displayName}
          displayEmail={studio.displayEmail}
          firstWord={studio.firstWord}
          userCredits={studio.userCredits}
          currentTier={studio.currentTier}
          isAdmin={studio.isAdmin}
          copiedId={studio.copiedId}
          handleCopyUserId={studio.handleCopyUserId}
          setShowAuditModal={studio.setShowAuditModal}
          handleTopUpRenew={studio.handleTopUpRenew}
        />

        {/* 2. PROMO CAROUSEL */}
        <div id="topup-carousel" className="space-y-1.5">
          <PromoCarousel onSelectPack={studio.handlePurchasePack} />
        </div>

        {/* 3. NAVIGATION SEGMENTED TABS */}
        <SettingsTabsNav
          tabs={studio.tabs}
          activeTab={studio.activeTab}
          setActiveTab={studio.setActiveTab}
        />

        {/* 4. ACTIVE TAB CONTENT VIEW */}
        <div className="space-y-4 sm:space-y-6">
          {/* TAB 1: SHORTS & SUBSCRIPTION PACKS */}
          {studio.activeTab === 'credits' && (
            <SettingsCreditsTab
              currentTier={studio.currentTier}
              setActiveTab={studio.setActiveTab}
              setActiveTabGlobal={studio.setActiveTabGlobal}
              showProductionRates={studio.showProductionRates}
              setShowProductionRates={studio.setShowProductionRates}
              expandedPacks={studio.expandedPacks}
              togglePack={studio.togglePack}
              handlePurchasePack={studio.handlePurchasePack}
              billingHistory={studio.billingHistory}
            />
          )}

          {/* TAB 2: ASSETS & MEDIA LIBRARY */}
          {studio.activeTab === 'assets' && (
            <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-black/40 border border-white/[0.08] backdrop-blur-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono text-[#D5FF40] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#D5FF40]/10 border border-[#D5FF40]/30">
                      Vault
                    </span>
                    <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 px-2 py-0.5 rounded-full font-bold">
                      Cloud Synced
                    </span>
                  </div>
                  <h3 className="text-base sm:text-xl font-black uppercase text-white tracking-tight flex items-center gap-2">
                    <span>Studio Assets &amp; Generation History</span>
                  </h3>
                  <p className="text-xs text-[#C0C2B8] mt-1 max-w-2xl leading-relaxed">
                    Browse your media library, character references, videos, audio, and generation history.
                  </p>
                </div>
              </div>
              <div className="min-h-[550px] rounded-2xl border border-white/10 bg-[#08080c] overflow-hidden p-2 sm:p-4">
                <AssetsLibrary
                  setActiveTab={studio.setActiveTabGlobal}
                  onSelectReference={() => studio.setActiveTabGlobal('studio')}
                />
              </div>
            </div>
          )}

          {/* TAB 3: USAGE & TRANSACTIONS */}
          {studio.activeTab === 'history' && (
            <SettingsHistoryTab
              fetchUserTransactions={studio.fetchUserTransactions}
              loadingTransactions={studio.loadingTransactions}
              userTransactions={studio.userTransactions}
            />
          )}

          {/* TAB 4: ADMIN AUDIT */}
          {studio.activeTab === 'admin-audit' && (
            <SettingsAdminAuditTab
              setShowAuditModal={studio.setShowAuditModal}
            />
          )}

          {/* TAB 5: MCP & CHATGPT CONNECTORS */}
          {studio.activeTab === 'mcp' && (
            <SettingsMcpTab
              handleCopyMcp={studio.handleCopyMcp}
              copiedMcpKey={studio.copiedMcpKey}
            />
          )}

          {/* TAB 6: ACCOUNT PROFILE */}
          {studio.activeTab === 'profile' && (
            <SettingsProfileTab
              fullName={studio.fullName}
              setFullName={studio.setFullName}
              displayEmail={studio.displayEmail}
              message={studio.message}
              saving={studio.saving}
              handleUpdateProfile={studio.handleUpdateProfile}
            />
          )}

          {/* TAB 7: STUDIO & AI PREFERENCES */}
          {studio.activeTab === 'preferences' && (
            <SettingsPreferencesTab
              defaultEngine={studio.defaultEngine}
              setDefaultEngine={studio.setDefaultEngine}
              defaultAspect={studio.defaultAspect}
              setDefaultAspect={studio.setDefaultAspect}
              autoMcpEnhance={studio.autoMcpEnhance}
              setAutoMcpEnhance={studio.setAutoMcpEnhance}
              autoAudio={studio.autoAudio}
              setAutoAudio={studio.setAutoAudio}
              handleSavePreferences={studio.handleSavePreferences}
            />
          )}

          {/* TAB 8: SECURITY & API KEYS */}
          {studio.activeTab === 'security' && (
            <SettingsSecurityTab
              displayEmail={studio.displayEmail}
              handleSendResetEmail={studio.handleSendResetEmail}
              sendingReset={studio.sendingReset}
              resetEmailSent={studio.resetEmailSent}
              handleSignOut={studio.handleSignOut}
              useAdminTrialKey={studio.useAdminTrialKey}
              setUseAdminTrialKey={studio.setUseAdminTrialKey}
              showApiKey={studio.showApiKey}
              setShowApiKey={studio.setShowApiKey}
              adminTrialKey={studio.adminTrialKey}
              setAdminTrialKey={studio.setAdminTrialKey}
              handleSaveAdminKeys={studio.handleSaveAdminKeys}
            />
          )}

          {/* TAB 9: NOTIFICATIONS & ALERTS */}
          {studio.activeTab === 'notifications' && (
            <SettingsNotificationsTab
              securityAlerts={studio.securityAlerts}
              setSecurityAlerts={studio.setSecurityAlerts}
              marketingEmails={studio.marketingEmails}
              setMarketingEmails={studio.setMarketingEmails}
              handleUpdateProfile={studio.handleUpdateProfile}
            />
          )}
        </div>
      </div>

      {/* Admin User Credit Audit Modal */}
      <UserCreditAuditModal
        isOpen={studio.showAuditModal}
        onClose={() => studio.setShowAuditModal(false)}
      />
    </div>
  );
}
