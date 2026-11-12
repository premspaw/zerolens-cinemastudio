import React from 'react';
import { X } from 'lucide-react';
import { AssetsLibrary } from '../../AssetsLibrary';

export const AssetPickerModal = ({
    isLibraryOpen,
    setIsLibraryOpen,
    pickerConfig,
    handleSelectFromLibrary,
}) => {
    if (!isLibraryOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 font-['Poppins']">
            <div
                className="absolute inset-0 bg-black/80 backdrop-blur-md"
                onClick={() => setIsLibraryOpen(false)}
            />
            <div className="relative w-full max-w-5xl h-[85vh] bg-[#0C0C0E] rounded-[2rem] border border-white/10 shadow-2xl overflow-hidden flex flex-col">
                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-black/40">
                    <div>
                        <h3 className="text-xl font-black uppercase tracking-tighter italic text-white">
                            Select <span className="text-[#D5FF40]">Asset</span>
                        </h3>
                        <p className="text-[10px] text-[#C0C2B8] uppercase tracking-widest mt-1">
                            Picking for: {pickerConfig?.field} {pickerConfig?.index !== null ? `(Item #${pickerConfig.index + 1})` : ''}
                        </p>
                    </div>
                    <button
                        onClick={() => setIsLibraryOpen(false)}
                        className="p-2 hover:bg-white/10 rounded-full transition-colors text-white"
                    >
                        <X size={20} />
                    </button>
                </div>
                <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                    <AssetsLibrary
                        compact={true}
                        onSelectReference={handleSelectFromLibrary}
                    />
                </div>
            </div>
        </div>
    );
};

