import React from 'react';

export const AssetManagerHeader = ({
    activeTab,
    setActiveTab,
    saveChanges,
    isSaving,
    status,
}) => {
    return (
        <>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 border-b border-white/10 pb-4 font-['Poppins']">
                <div>
                    <h2 className="text-3xl font-black bg-gradient-to-r from-[#D5FF40] to-purple-400 bg-clip-text text-transparent italic tracking-tighter uppercase">
                        Landing Admin
                    </h2>
                    <div className="flex flex-wrap gap-3 mt-3">
                        <button 
                            onClick={() => setActiveTab('config')}
                            className={`text-xs font-bold tracking-widest uppercase pb-1 border-b-2 transition-all ${activeTab === 'config' ? 'border-[#D5FF40] text-[#D5FF40]' : 'border-transparent text-[#C0C2B8] hover:text-white'}`}
                        >
                            Configuration
                        </button>
                        <button 
                            onClick={() => setActiveTab('library')}
                            className={`text-xs font-bold tracking-widest uppercase pb-1 border-b-2 transition-all ${activeTab === 'library' ? 'border-purple-500 text-purple-400' : 'border-transparent text-[#C0C2B8] hover:text-white'}`}
                        >
                            Asset Library (DB)
                        </button>
                        <button 
                            onClick={() => setActiveTab('templates')}
                            className={`text-xs font-bold tracking-widest uppercase pb-1 border-b-2 transition-all ${activeTab === 'templates' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-[#C0C2B8] hover:text-white'}`}
                        >
                            Scene Templates
                        </button>
                        <button 
                            onClick={() => setActiveTab('hermes')}
                            className={`text-xs font-bold tracking-widest uppercase pb-1 border-b-2 transition-all ${activeTab === 'hermes' ? 'border-blue-500 text-blue-400' : 'border-transparent text-[#C0C2B8] hover:text-white'}`}
                        >
                            Hermes Skills
                        </button>
                        <button 
                            onClick={() => setActiveTab('hooks')}
                            className={`text-xs font-bold tracking-widest uppercase pb-1 border-b-2 transition-all ${activeTab === 'hooks' ? 'border-orange-500 text-orange-400' : 'border-transparent text-[#C0C2B8] hover:text-white'}`}
                        >
                            Hooks (UGC)
                        </button>
                        <button 
                            onClick={() => setActiveTab('sync')}
                            className={`text-xs font-bold tracking-widest uppercase pb-1 border-b-2 transition-all ${activeTab === 'sync' ? 'border-[#D5FF40] text-[#D5FF40]' : 'border-transparent text-[#C0C2B8] hover:text-white'}`}
                        >
                            Sync KIE Video
                        </button>
                    </div>
                </div>
                {activeTab === 'config' && (
                    <button
                        onClick={saveChanges}
                        disabled={isSaving}
                        className={`px-6 py-2.5 rounded-full font-bold text-xs uppercase tracking-wider transition-all ${isSaving
                            ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                            : 'bg-[#D5FF40] text-black hover:scale-105 active:scale-95 shadow-lg shadow-[#D5FF40]/20'
                            }`}
                    >
                        {isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                )}
            </div>

            {status.message && (
                <div className={`mb-6 p-4 rounded-xl border font-['Poppins'] text-xs font-medium ${
                    status.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400' :
                    status.type === 'error' ? 'bg-red-500/10 border-red-500/50 text-red-400' :
                    'bg-[#D5FF40]/10 border-[#D5FF40]/50 text-[#D5FF40]'
                }`}>
                    {status.message}
                </div>
            )}
        </>
    );
};

