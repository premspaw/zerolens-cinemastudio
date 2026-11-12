import React from 'react';
import {
  RefreshCw, FolderOpen, Box, User, Film, Video, ImagePlus, Download, Trash2, MoreVertical
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { resolveUrl } from '../../../config/apiConfig';
import ViewportVideo from '../../common/ViewportVideo';
import { CharacterKitCard } from './CharacterKitCard';
import { MarketingGalleryGrid } from './MarketingGalleryGrid';
import { getStudioBadge } from '../assetsLibraryConstants';
import { useAppStore } from '../../../store';

export function AssetsMediaGrid({
  loading,
  activeTab,
  assets,
  setAssets,
  displayedItems,
  mediaPagination,
  changeMediaPage,
  galleryTopRef,
  compact,
  onSelectReference,
  setAppTab,
  handleDeleteAsset,
  setLightboxItem
}) {
  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-6 font-sans">
        <RefreshCw className="w-10 h-10 md:w-12 md:h-12 text-[#D5FF40] animate-spin opacity-50" />
        <span className="text-[8px] md:text-[10px] font-black uppercase tracking-[0.4em] text-[#D5FF40] animate-pulse font-mono">
          Scanning_Biological_Archive...
        </span>
      </div>
    );
  }

  if (activeTab === 'models') {
    return (
      <div className="surface-glass rounded-[2rem] border border-white/5 overflow-hidden shadow-2xl font-sans">
        <table className="w-full text-left">
          <thead className="bg-black/60 border-b border-white/5">
            <tr className="text-[10px] font-black uppercase tracking-widest text-[#C0C2B8]/40 font-mono">
              <th className="p-6">Entity_Name</th>
              <th className="p-6">Generation_Type</th>
              <th className="p-6">Spectral_Size</th>
              <th className="p-6">Stasis_Period</th>
              <th className="p-6 text-right">Access</th>
            </tr>
          </thead>
          <tbody className="text-[11px] font-bold">
            {assets.models.map(model => (
              <tr key={model.id} className="border-t border-white/5 hover:bg-white/5 transition-all">
                <td className="p-6 text-white flex items-center gap-4">
                  <Box className="w-5 h-5 text-[#D5FF40]" />
                  {model.name}
                </td>
                <td className="p-6"><span className="bg-[#D5FF40]/10 text-[#D5FF40] px-3 py-1 rounded-full border border-[#D5FF40]/20">{model.type}</span></td>
                <td className="p-6 text-[#C0C2B8]/60 font-mono">{model.size}</td>
                <td className="p-6 text-[#C0C2B8]/40 uppercase tracking-widest">{model.date}</td>
                <td className="p-6 text-right">
                  <button className="text-[#C0C2B8]/40 hover:text-[#D5FF40] p-2 transition-colors cursor-pointer">
                    <MoreVertical className="w-5 h-5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (activeTab === 'marketing') {
    return (
      <MarketingGalleryGrid
        items={assets.marketing || []}
        onSelectReference={onSelectReference}
        onDelete={(id) => handleDeleteAsset(id, 'marketing')}
        compact={compact}
        onPreview={setLightboxItem}
      />
    );
  }

  if (activeTab === 'characters' || activeTab === 'matrix') {
    const filteredChars = (assets.characters || []).filter(c => 
      activeTab === 'matrix' ? c.isMatrix : !c.isMatrix
    );

    if (filteredChars.length === 0) {
      return (
        <div className="h-64 flex flex-col items-center justify-center gap-4 opacity-20 text-center font-sans">
          <User className="w-20 h-20 text-[#D5FF40]/20" />
          <span className="text-[10px] font-black uppercase tracking-[0.5em] text-white/20">
            {activeTab === 'matrix' ? 'No_Matrix_Entities_Found' : 'No_Identity_Constructs_Found'}
          </span>
        </div>
      );
    }

    return (
      <div className={compact
        ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4 font-sans"
        : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-6 font-sans"
      }>
        {filteredChars.map(char => (
          <CharacterKitCard
            key={char.id}
            character={char}
            onDelete={(deletedId) => {
              setAssets(prev => ({
                ...prev,
                characters: prev.characters.filter(c => c.id !== deletedId)
              }));
            }}
            onDirectorsCut={() => {
              if (onSelectReference) return;
              const store = useAppStore.getState();
              store.setActiveCharacter(char.rawData);
              store.addNode(
                char.anchorImage,
                char.name,
                false,
                { x: 300 + Math.random() * 200, y: 300 + Math.random() * 200 }
              );
              setAppTab?.('directors-cut');
            }}
            onSelectReference={onSelectReference}
            compact={compact}
          />
        ))}
      </div>
    );
  }

  if ((displayedItems?.length || 0) === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 opacity-20 text-center font-sans">
        <FolderOpen className="w-20 h-20 text-[#D5FF40]/20" />
        <span className="text-[10px] font-black uppercase tracking-[0.5em] text-white/20">
          Sector_Null // No_Assets_Located
        </span>
      </div>
    );
  }

  return (
    <div className="font-sans">
      <div ref={galleryTopRef} className={['all', 'images', 'videos'].includes(activeTab)
        ? (compact 
            ? "grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2 md:gap-3"
            : "grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-3 md:gap-4")
        : (compact
            ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4"
            : "grid grid-cols-1 xs:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-8")
      }>
        {mediaPagination.items.map(item => (
          <div 
            key={item.id || item.url} 
            onClick={() => setLightboxItem(item)}
            className="group relative surface-glass border border-white/5 overflow-hidden transition-all duration-700 shadow-2xl rounded-xl hover:border-[#D5FF40]/60 aspect-[9/16] cursor-pointer"
          >
            {/* Studio Origin Badge */}
            {(() => {
              const badge = getStudioBadge(item);
              return (
                <div className={cn(
                  "absolute top-2 left-2 z-20 px-2 py-0.5 rounded-full text-[7.5px] font-black uppercase tracking-wider border backdrop-blur-md flex items-center gap-1 pointer-events-none transition-transform duration-300 group-hover:scale-105",
                  badge.color
                )}>
                  <span>{badge.icon}</span>
                  <span>{badge.label}</span>
                </div>
              );
            })()}

            {item.type === 'video' ? (
              <div className="w-full h-full bg-black relative flex items-center justify-center group/video">
                <ViewportVideo
                  src={resolveUrl(item.url)}
                  poster={item.thumbnail_url || item.thumbnailUrl || item.metadata?.thumbnail_url}
                  className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity"
                  autoPlay={false}
                  playOnHover
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none group-hover:opacity-0 transition-opacity">
                  <Film className="w-12 h-12 text-white/20" />
                </div>
                <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-black/70 px-1.5 py-0.5 rounded-md pointer-events-none z-10">
                  <Video size={9} className="text-[#D5FF40]" />
                  <span className="text-[7px] text-[#D5FF40] font-black uppercase font-mono">Video</span>
                </div>
              </div>
            ) : (
              <div className="w-full h-full bg-[#050505] relative overflow-hidden">
                <img
                  src={resolveUrl(item.url)}
                  alt={item.name}
                  className="w-full h-full object-cover transition-all duration-1000 brightness-75 group-hover:brightness-110 group-hover:scale-110"
                  loading="lazy"
                />
              </div>
            )}

            {item.name && item.name !== 'Generated Board' && !item.name.startsWith('http') && (
              <div className="absolute bottom-0 inset-x-0 p-3 pt-6 bg-gradient-to-t from-black/90 via-black/20 to-transparent z-10 pointer-events-none">
                <p className="text-[9px] font-black uppercase text-white truncate drop-shadow-md tracking-wider">
                  {item.name}
                </p>
              </div>
            )}

            {/* Action Overlay */}
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-2.5 z-30">
              <button
                onClick={(e) => { e.stopPropagation(); onSelectReference?.(item.url, item); }}
                className="w-9 h-9 bg-[#D5FF40] hover:scale-110 active:scale-95 rounded-full text-black flex items-center justify-center shadow-[0_0_20px_rgba(213,255,64,0.5)] transition-all cursor-pointer"
                title="Use as Reference"
              >
                <ImagePlus size={15} />
              </button>
              <button
                onClick={async (e) => {
                  e.stopPropagation();
                  const ext = item.type === 'video' ? 'mp4' : 'png';
                  try {
                    const res = await fetch(resolveUrl(item.url));
                    const blob = await res.blob();
                    const blobUrl = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = blobUrl;
                    a.download = `asset-${item.id || 'export'}.${ext}`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(blobUrl);
                  } catch {
                    const a = document.createElement('a');
                    a.href = resolveUrl(item.url);
                    a.download = `asset-${item.id || 'export'}.${ext}`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                  }
                }}
                className="w-9 h-9 bg-black/80 hover:bg-white/25 rounded-full text-white backdrop-blur-md flex items-center justify-center transition-all border border-white/20 cursor-pointer"
                title="Download"
              >
                <Download size={14} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleDeleteAsset(item.id, activeTab); }}
                className="w-9 h-9 bg-red-500/80 hover:bg-red-500 hover:scale-110 active:scale-95 rounded-full text-white backdrop-blur-md flex items-center justify-center transition-all border border-red-400/50 cursor-pointer"
                title="Delete Permanently"
              >
                <Trash2 size={14} />
              </button>
            </div>

            {item.isCharacter && (
              <div className="absolute top-6 left-6 bg-[#D5FF40] text-black text-[9px] font-black px-4 py-1.5 rounded-full uppercase shadow-lg tracking-widest">
                IDENTITY
              </div>
            )}
          </div>
        ))}
      </div>
      {mediaPagination.pageCount > 1 && (
        <nav aria-label="Media gallery pages" className="flex items-center justify-center gap-4 py-6 text-xs text-white/70 font-mono">
          <button
            type="button"
            disabled={mediaPagination.page === 1}
            onClick={() => changeMediaPage(mediaPagination.page - 1)}
            className="px-4 py-2 rounded-lg border border-white/20 disabled:opacity-30 hover:border-[#D5FF40] hover:text-[#D5FF40] transition-colors cursor-pointer"
          >
            Previous
          </button>
          <span>Page {mediaPagination.page} of {mediaPagination.pageCount}</span>
          <button
            type="button"
            disabled={mediaPagination.page === mediaPagination.pageCount}
            onClick={() => changeMediaPage(mediaPagination.page + 1)}
            className="px-4 py-2 rounded-lg border border-white/20 disabled:opacity-30 hover:border-[#D5FF40] hover:text-[#D5FF40] transition-colors cursor-pointer"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}

