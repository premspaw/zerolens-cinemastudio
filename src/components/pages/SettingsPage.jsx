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

export default function SettingsPage() {
  const studio = useSettingsStudio();

  if (studio.loading) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-[#090A0F]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-8 text-[#D5FF40] animate-spin" />
          <p className="text-zinc-400 text-xs font-medium">
            Loading account settings
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden custom-scrollbar bg-[#090A0F] text-white font-['Poppins',sans-serif]">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5 pb-24 space-y-4 sm:space-y-5">
        {/* 1. Account & Shorts Balance Header */}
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

        {/* 2. Navigation Tabs */}
        <SettingsTabsNav
          tabs={studio.tabs}
          activeTab={studio.activeTab}
          setActiveTab={studio.setActiveTab}
        />

        {/* 3. Active Tab Content */}
        <div className="space-y-4 sm:space-y-5">
          {studio.activeTab === 'credits' && (
            <SettingsCreditsTab
              currentTier={studio.currentTier}
              setActiveTab={studio.setActiveTab}
              showProductionRates={studio.showProductionRates}
              setShowProductionRates={studio.setShowProductionRates}
              handlePurchasePack={studio.handlePurchasePack}
              billingHistory={studio.billingHistory}
            />
          )}

          {studio.activeTab === 'assets' && (
            <div className="p-3 sm:p-5 rounded-2xl bg-[#11131A] border border-white/10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Studio Assets &amp; Generation History
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Browse your media library, character references, videos, and audio.
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 px-2.5 py-0.5 rounded-full self-start sm:self-auto">
                  Cloud Synced
                </span>
              </div>
              <div className="min-h-[550px] rounded-xl border border-white/10 bg-[#090A0F] overflow-hidden p-2 sm:p-4">
                <AssetsLibrary
                  setActiveTab={studio.setActiveTabGlobal}
                  onSelectReference={() => studio.setActiveTabGlobal('studio')}
                />
              </div>
            </div>
          )}

          {studio.activeTab === 'history' && (
            <SettingsHistoryTab
              fetchUserTransactions={studio.fetchUserTransactions}
              loadingTransactions={studio.loadingTransactions}
              userTransactions={studio.userTransactions}
            />
          )}

          {studio.activeTab === 'admin-audit' && studio.isAdmin && (
            <SettingsAdminAuditTab
              setShowAuditModal={studio.setShowAuditModal}
            />
          )}

          {studio.activeTab === 'mcp' && studio.isAdmin && (
            <SettingsMcpTab
              handleCopyMcp={studio.handleCopyMcp}
              copiedMcpKey={studio.copiedMcpKey}
            />
          )}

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

          {studio.activeTab === 'preferences' && (
            <SettingsPreferencesTab
              defaultEngine={studio.defaultEngine}
              setDefaultEngine={studio.setDefaultEngine}
              defaultAspect={studio.defaultAspect}
              setDefaultAspect={studio.setDefaultAspect}
              defaultRes={studio.defaultRes}
              setDefaultRes={studio.setDefaultRes}
              autoMcpEnhance={studio.autoMcpEnhance}
              setAutoMcpEnhance={studio.setAutoMcpEnhance}
              autoAudio={studio.autoAudio}
              setAutoAudio={studio.setAutoAudio}
              handleSavePreferences={studio.handleSavePreferences}
            />
          )}

          {studio.activeTab === 'security' && (
            <SettingsSecurityTab
              displayEmail={studio.displayEmail}
              handleSendResetEmail={studio.handleSendResetEmail}
              sendingReset={studio.sendingReset}
              resetEmailSent={studio.resetEmailSent}
              handleSignOut={studio.handleSignOut}
              isAdmin={studio.isAdmin}
              useAdminTrialKey={studio.useAdminTrialKey}
              setUseAdminTrialKey={studio.setUseAdminTrialKey}
              showApiKey={studio.showApiKey}
              setShowApiKey={studio.setShowApiKey}
              adminTrialKey={studio.adminTrialKey}
              setAdminTrialKey={studio.setAdminTrialKey}
              handleSaveAdminKeys={studio.handleSaveAdminKeys}
            />
          )}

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
      {studio.isAdmin && (
        <UserCreditAuditModal
          isOpen={studio.showAuditModal}
          onClose={() => studio.setShowAuditModal(false)}
        />
      )}
    </div>
  );
}
