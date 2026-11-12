import React from 'react';
import { useAssetsLibrary } from '../assetsLibrary/hooks/useAssetsLibrary';
import { AssetsLibraryHeader } from '../assetsLibrary/components/AssetsLibraryHeader';
import { AssetsLibraryNav } from '../assetsLibrary/components/AssetsLibraryNav';
import { AssetsMediaGrid } from '../assetsLibrary/components/AssetsMediaGrid';
import { AssetLightboxModal } from '../assetsLibrary/components/AssetLightboxModal';

export function AssetsLibrary({ compact = false, onSelectReference, setActiveTab: setAppTab, defaultTab = 'all' }) {
  const {
    activeTab,
    setActiveTab,
    selectedStudio,
    setSelectedStudio,
    isConnectedToDrive,
    assets,
    setAssets,
    loading,
    lightboxItem,
    setLightboxItem,
    fetchAssets,
    handleDeleteAsset,
    handleConnectDrive,
    studioCounts,
    displayedItems,
    mediaPagination,
    changeMediaPage,
    galleryTopRef
  } = useAssetsLibrary({ defaultTab, onSelectReference, setAppTab });

  return (
    <div className="h-full flex flex-col bg-[#0C0C0E] text-white font-sans min-h-0 flex-1">
      {/* Header with Title, Sync, & Retention Notice */}
      <AssetsLibraryHeader
        compact={compact}
        isConnectedToDrive={isConnectedToDrive}
        handleConnectDrive={handleConnectDrive}
        fetchAssets={fetchAssets}
        loading={loading}
      />

      {/* Media Type Tabs & Studio Filter */}
      <AssetsLibraryNav
        compact={compact}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        assets={assets}
        selectedStudio={selectedStudio}
        setSelectedStudio={setSelectedStudio}
        studioCounts={studioCounts}
      />

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar bg-black/20">
        <AssetsMediaGrid
          loading={loading}
          activeTab={activeTab}
          assets={assets}
          setAssets={setAssets}
          displayedItems={displayedItems}
          mediaPagination={mediaPagination}
          changeMediaPage={changeMediaPage}
          galleryTopRef={galleryTopRef}
          compact={compact}
          onSelectReference={onSelectReference}
          setAppTab={setAppTab}
          handleDeleteAsset={handleDeleteAsset}
          setLightboxItem={setLightboxItem}
        />
      </div>

      {/* Lightbox Preview Modal */}
      {lightboxItem && (
        <AssetLightboxModal
          item={lightboxItem}
          onClose={() => setLightboxItem(null)}
        />
      )}
    </div>
  );
}

export default AssetsLibrary;
