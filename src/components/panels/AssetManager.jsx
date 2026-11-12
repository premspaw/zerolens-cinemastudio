import React from 'react';
import { AssetsLibrary } from './AssetsLibrary';
import { SyncKieVideoManager } from './SyncKieVideoManager';
import { useAssetManagerState } from './assetManager/hooks/useAssetManagerState';
import { AssetManagerHeader } from './assetManager/components/AssetManagerHeader';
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
        isLibraryOpen,
        setIsLibraryOpen,
        pickerConfig,
        handleInputChange,
        handleArrayChange,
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
        <div className="p-6 max-w-4xl mx-auto bg-[#0C0C0E]/90 backdrop-blur-xl rounded-2xl border border-white/10 text-white min-h-[80vh] relative font-['Poppins']">
            {/* Header & Tabs */}
            <AssetManagerHeader
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                saveChanges={saveChanges}
                isSaving={isSaving}
                status={status}
            />

            {/* Main Tab Content */}
            <div className="space-y-8 h-[calc(80vh-220px)] overflow-y-auto pr-4 custom-scrollbar">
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
                    <section className="h-full">
                        <AssetsLibrary compact={true} />
                    </section>
                )}

                {activeTab === 'hermes' && (
                    <section className="h-full overflow-y-auto pr-2 custom-scrollbar">
                        <HermesSkillsManager setStatus={setStatus} />
                    </section>
                )}

                {activeTab === 'hooks' && (
                    <section className="h-full overflow-y-auto pr-2 custom-scrollbar">
                        <HooksManager setStatus={setStatus} />
                    </section>
                )}

                {activeTab === 'sync' && (
                    <section className="h-full overflow-y-auto pr-2 custom-scrollbar">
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

            {/* Asset Picker Modal */}
            <AssetPickerModal
                isLibraryOpen={isLibraryOpen}
                setIsLibraryOpen={setIsLibraryOpen}
                pickerConfig={pickerConfig}
                handleSelectFromLibrary={handleSelectFromLibrary}
            />

            <style>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: rgba(255, 255, 255, 0.1);
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: rgba(255, 255, 255, 0.2);
                }
            `}</style>
        </div>
    );
};
