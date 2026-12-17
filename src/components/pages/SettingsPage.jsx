import React from 'react';
import { Loader2 } from 'lucide-react';
import { useSettingsStudio } from '../settings/hooks/useSettingsStudio';
import SettingsHeroBanner from '../settings/components/SettingsHeroBanner';
import SettingsTabsNav from '../settings/components/SettingsTabsNav';
import SettingsCreditsTab from '../settings/components/SettingsCreditsTab';
import SettingsHistoryTab from '../settings/components/SettingsHistoryTab';
import SettingsAdminAuditTab from '../settings/components/SettingsAdminAuditTab';
import SettingsHappyWanPricingTab from '../settings/components/SettingsHappyWanPricingTab';
import SettingsMcpTab from '../settings/components/SettingsMcpTab';
import SettingsProfileTab from '../settings/components/SettingsProfileTab';
import SettingsSecurityTab from '../settings/components/SettingsSecurityTab';
import SettingsNotificationsTab from '../settings/components/SettingsNotificationsTab';
import { UserCreditAuditModal } from '../admin/UserCreditAuditModal';
import { AssetsLibrary } from '../panels/AssetsLibrary';

export default function SettingsPage() {
  const studio = useSettingsStudio();

  if (studio.loading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#07080B]">
        <Loader2 className="size-7 animate-spin text-[#D5FF40]" />
      </div>
    );
  }

  return (
    <div
      data-testid="SettingsPage"
      className="h-full w-full overflow-y-auto overflow-x-hidden bg-[#07080B] text-white custom-scrollbar"
      style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
    >
      <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 pt-4 pb-24 sm:px-6 md:px-8 md:pt-6 md:pb-14">
        {/* Account Header */}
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

        {/* Section Tabs */}
        <SettingsTabsNav
          tabs={studio.tabs}
          activeTab={studio.activeTab}
          setActiveTab={studio.setActiveTab}
        />

        {/* Active Tab */}
        <div>
          {studio.activeTab === 'credits' && (
            <SettingsCreditsTab
              userCredits={studio.userCredits}
              currentTier={studio.currentTier}
              isAdmin={studio.isAdmin}
              userId={studio.profile?.id || studio.authUser?.id || studio.displayEmail}
              handlePurchasePack={studio.handlePurchasePack}
              handleTopUpRenew={studio.handleTopUpRenew}
              billingHistory={studio.billingHistory}
              userTransactions={studio.userTransactions}
            />
          )}

          {studio.activeTab === 'assets' && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131A] p-3 sm:p-5 space-y-3">
              <h2 className="text-base font-bold text-white">Assets</h2>
              <div className="min-h-[520px] overflow-hidden rounded-xl border border-white/[0.08] bg-[#07080B] p-2 sm:p-4">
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

          {studio.activeTab === 'pricing' && studio.isAdmin && (
            <SettingsHappyWanPricingTab />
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
              userKey={studio.profile?.id || studio.authUser?.id || studio.displayEmail}
              message={studio.message}
              saving={studio.saving}
              handleUpdateProfile={studio.handleUpdateProfile}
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

      {studio.isAdmin && (
        <UserCreditAuditModal
          isOpen={studio.showAuditModal}
          onClose={() => studio.setShowAuditModal(false)}
        />
      )}
    </div>
  );
}
