import React from 'react';
import { AssetsLibrary } from './AssetsLibrary';
import { SyncKieVideoManager } from './SyncKieVideoManager';
import { useAssetManagerState } from './assetManager/hooks/useAssetManagerState';
import { AssetManagerHeader } from './assetManager/components/AssetManagerHeader';
import { LensShowcaseAdminTab } from './assetManager/components/LensShowcaseAdminTab';
import { AssetConfigSection } from './assetManager/components/AssetConfigSection';
import { AssetLibraryTable } from './assetManager/components/AssetLibraryTable';
import { HermesSkillsManager } from './assetManager/components/HermesSkillsManager';
import { HooksManager } from './assetManager/components/HooksManager';
import { AssetPickerModal } from './assetManager/components/AssetPickerModal';

export const AssetManager = () => {
  const {
    assets,
    library,
    activeTab,
    setActiveTab,
    status,
    setStatus,
    isSaving,
    isUploading,
    isLibraryOpen,
    setIsLibraryOpen,
    setPickerConfig,
    pickerConfig,
    handleInputChange,
    handleArrayChange,
    reorderCategoryItem,
    removeCategoryItem,
    uploadCategoryFiles,
    importCategoryFromLink,
    persistAssetsLive,
    openPicker,
    handleSelectFromLibrary,
    addGalleryItem,
    removeGalleryItem,
    addUgcAsset,
    removeUgcAsset,
    addProductAsset,
    removeProductAsset,
    handleSectionBulkUpload,
    saveChanges,
    handleFileUpload,
    deleteFromLibrary,
  } = useAssetManagerState();

  return (
    <div
      className="h-full w-full overflow-y-auto overflow-x-hidden bg-[#07080B] text-white custom-scrollbar"
      style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
    >
      <div className="mx-auto w-full max-w-5xl px-3.5 pt-3.5 pb-24 sm:px-6 sm:pt-6 md:pb-12">
        <AssetManagerHeader
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          saveChanges={saveChanges}
          isSaving={isSaving}
          status={status}
        />

        <div>
          {activeTab === 'lens' && (
            <LensShowcaseAdminTab
              assets={assets}
              isUploading={isUploading}
              isSaving={isSaving}
              handleArrayChange={handleArrayChange}
              reorderCategoryItem={reorderCategoryItem}
              removeCategoryItem={removeCategoryItem}
              uploadCategoryFiles={uploadCategoryFiles}
              importCategoryFromLink={importCategoryFromLink}
              persistAssetsLive={persistAssetsLive}
              setPickerConfig={setPickerConfig}
              setIsLibraryOpen={setIsLibraryOpen}
            />
          )}

          {activeTab === 'config' && (
            <AssetConfigSection
              assets={assets}
              handleInputChange={handleInputChange}
              handleArrayChange={handleArrayChange}
              openPicker={openPicker}
              handleFileUpload={handleFileUpload}
              handleSectionBulkUpload={handleSectionBulkUpload}
              addUgcAsset={addUgcAsset}
              removeUgcAsset={removeUgcAsset}
              addProductAsset={addProductAsset}
              removeProductAsset={removeProductAsset}
              addGalleryItem={addGalleryItem}
              removeGalleryItem={removeGalleryItem}
            />
          )}

          {activeTab === 'templates' && (
            <section className="min-h-[60dvh]">
              <AssetsLibrary compact={true} />
            </section>
          )}

          {activeTab === 'hermes' && (
            <section>
              <HermesSkillsManager setStatus={setStatus} />
            </section>
          )}

          {activeTab === 'hooks' && (
            <section>
              <HooksManager setStatus={setStatus} />
            </section>
          )}

          {activeTab === 'sync' && (
            <section>
              <SyncKieVideoManager setStatus={setStatus} />
            </section>
          )}

          {activeTab === 'library' && (
            <AssetLibraryTable
              library={library}
              handleFileUpload={handleFileUpload}
              deleteFromLibrary={deleteFromLibrary}
              setStatus={setStatus}
            />
          )}
        </div>

        <AssetPickerModal
          isLibraryOpen={isLibraryOpen}
          setIsLibraryOpen={setIsLibraryOpen}
          pickerConfig={pickerConfig}
          handleSelectFromLibrary={handleSelectFromLibrary}
        />
      </div>
    </div>
  );
};
