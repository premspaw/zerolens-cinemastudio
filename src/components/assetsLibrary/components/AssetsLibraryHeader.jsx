import React from 'react';
import { FolderOpen, Cloud, HardDrive, RefreshCw } from 'lucide-react';
import { cn } from '../../../lib/utils';

export function AssetsLibraryHeader({
  compact,
  isConnectedToDrive,
  handleConnectDrive,
  fetchAssets,
  loading
}) {
  return (
    <>
      {/* Header */}
      {!compact && (
        <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-black/40 backdrop-blur-sm relative shrink-0 font-sans">
          <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[#D5FF40]/20 to-transparent" />
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#D5FF40]/10 rounded-xl border border-[#D5FF40]/20">
              <FolderOpen className="w-5 h-5 text-[#D5FF40]" />
            </div>
            <div>
              <h1 className="text-base font-black italic uppercase tracking-tight text-white">
                Creative <span className="text-[#D5FF40]">Vault</span>
              </h1>
              <p className="text-[8px] text-[#C0C2B8]/40 uppercase tracking-[0.25em] font-bold font-mono">
                Neural_Asset_Archive
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-[9px] font-black uppercase tracking-widest whitespace-nowrap font-mono ${isConnectedToDrive ? 'bg-[#D5FF40]/10 border-[#D5FF40]/20 text-[#D5FF40]' : 'bg-white/5 border-white/10 text-[#C0C2B8]/40'}`}>
              <Cloud className="w-3 h-3" />
              {isConnectedToDrive ? 'SYNC_ACTIVE' : 'LOCAL_ONLY'}
            </div>

            {!isConnectedToDrive && (
              <button
                onClick={handleConnectDrive}
                className="bg-white/5 hover:bg-white/10 text-white px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border border-white/10 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer font-sans"
              >
                <HardDrive className="w-3.5 h-3.5" />
                Connect Drive
              </button>
            )}

            <button
              onClick={() => fetchAssets(true)}
              className="p-2 hover:bg-[#D5FF40] hover:text-black rounded-full text-[#C0C2B8]/60 border border-white/5 transition-all flex-shrink-0 cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            </button>
          </div>
        </div>
      )}

      {/* 90-Day Retention Notice */}
      <div className="mx-6 mt-3 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] flex items-center justify-between gap-3 shrink-0 font-sans">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
          <span>
            <strong className="text-amber-200">Storage Retention Notice:</strong> Generated media is retained for <strong>90 days</strong> and then automatically deleted. Please download creations to your local drive. (Reminder alerts shown within 15 days of auto-cleanup).
          </span>
        </div>
      </div>
    </>
  );
}

