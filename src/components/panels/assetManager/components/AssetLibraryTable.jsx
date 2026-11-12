import React from 'react';
import { Upload, Search, Trash2 } from 'lucide-react';

export const AssetLibraryTable = ({
    library,
    handleFileUpload,
    deleteFromLibrary,
    setStatus,
}) => {
    return (
        <section className="space-y-6 font-['Poppins']">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-xl font-bold text-purple-400 italic">Asset Library</h3>
                    <p className="text-xs text-[#C0C2B8]">Persistent inventory stored in `landing_video_assets` table.</p>
                </div>
                <label className="px-6 py-2 bg-purple-600 hover:bg-purple-500 rounded-full text-white font-bold text-xs cursor-pointer flex items-center gap-2 transition-all shadow-lg shadow-purple-900/40">
                    <Upload size={16} /> UPLOAD TO LIBRARY
                    <input type="file" className="hidden" onChange={(e) => handleFileUpload(e)} accept="video/*,image/*" />
                </label>
            </div>

            <div className="bg-black/40 border border-white/10 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs">
                    <thead className="bg-white/5 text-[#C0C2B8] uppercase font-black">
                        <tr>
                            <th className="p-4">Preview</th>
                            <th className="p-4">Title / ID</th>
                            <th className="p-4">Category</th>
                            <th className="p-4">Created</th>
                            <th className="p-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {library.map((asset) => (
                            <tr key={asset.id} className="hover:bg-white/5 transition-colors group">
                                <td className="p-4">
                                    <div className="w-20 aspect-video bg-zinc-800 rounded-lg overflow-hidden border border-white/10 relative">
                                        <video src={asset.url} className="w-full h-full object-cover" />
                                    </div>
                                </td>
                                <td className="p-4">
                                    <div className="font-bold text-white">{asset.title}</div>
                                    <div className="text-[10px] text-zinc-500 font-mono truncate w-32">{asset.id}</div>
                                </td>
                                <td className="p-4 uppercase tracking-widest text-[#D5FF40]">{asset.category}</td>
                                <td className="p-4 text-[#C0C2B8]">{new Date(asset.created_at).toLocaleDateString()}</td>
                                <td className="p-4 text-right">
                                    <div className="flex gap-2 justify-end">
                                        <button 
                                            onClick={() => {
                                                navigator.clipboard.writeText(asset.url);
                                                setStatus({ type: 'success', message: 'URL copied!' });
                                            }}
                                            className="p-2 hover:bg-zinc-800 rounded-lg text-[#C0C2B8] hover:text-white transition-all"
                                            title="Copy URL"
                                        >
                                            <Search size={14} />
                                        </button>
                                        <button 
                                            onClick={() => deleteFromLibrary(asset.id)}
                                            className="p-2 hover:bg-red-500/10 rounded-lg text-zinc-600 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100"
                                            title="Delete from Library"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {library.length === 0 && (
                            <tr>
                                <td colSpan="5" className="p-12 text-center text-[#C0C2B8] italic">No assets in library. Start uploading!</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </section>
    );
};

