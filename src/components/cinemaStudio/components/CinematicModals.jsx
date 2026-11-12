import React from 'react';
import { Camera, X, Zap, Eye, Upload, Clapperboard } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { CAMERA_ANGLES } from '../constants';

export function AnglesModal({
  isOpen,
  onClose,
  angle,
  setAngle
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/80 backdrop-blur-md" />
      <div className="relative w-full max-w-3xl bg-[#111] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
        <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between bg-white/5">
          <h3 className="text-[11px] font-black text-white flex items-center gap-1.5 uppercase tracking-widest">
            <Camera className="w-3 h-3 text-[#c8f135]" /> Perspective & Framing
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-full transition-colors">
            <X size={13} className="text-gray-400" />
          </button>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 p-3 gap-2 overflow-y-auto max-h-[55vh] custom-scrollbar">
          {CAMERA_ANGLES.map(opt => (
            <div
              key={opt.id}
              className={cn(
                "group relative flex flex-col bg-white/5 border rounded-xl overflow-hidden transition-all hover:border-[#c8f135]/40 hover:bg-white/10",
                angle === opt.id ? "border-[#c8f135] bg-white/10 shadow-[0_0_12px_rgba(200,241,53,0.12)]" : "border-white/5"
              )}
            >
              <button
                onClick={() => { setAngle(opt.id); onClose(); }}
                className="w-full aspect-video bg-black/40 flex items-center justify-center relative overflow-hidden"
              >
                {(opt.image_url || opt.img) ? (
                  <img
                    src={opt.image_url || opt.img}
                    loading="lazy"
                    className={cn(
                      "w-full h-full object-cover transition-transform duration-700",
                      angle === opt.id ? "scale-110" : "group-hover:scale-105"
                    )}
                    alt={opt.label}
                  />
                ) : (
                  <Camera className="w-4 h-4 text-white/10" />
                )}
                {angle === opt.id && (
                  <div className="absolute top-1 right-1 w-3 h-3 rounded-full bg-[#c8f135] flex items-center justify-center">
                    <Zap className="w-1.5 h-1.5 text-black" />
                  </div>
                )}
              </button>
              <div className="px-1.5 py-1">
                <div className="text-[7.5px] font-black text-white uppercase tracking-wider truncate">{opt.label}</div>
                <div className="text-[6px] text-white/25 truncate uppercase mt-0.5">{opt.description || opt.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PayloadModal({
  isOpen,
  onClose,
  compiledPrompt,
  compiledPayload,
  copiedPrompt,
  copiedPayload,
  onCopyText
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/80 backdrop-blur-md" />
      <div className="relative w-full max-w-2xl bg-[#0a0a0a]/95 border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh] z-[130]">
        <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
          <h3 className="text-[10px] font-black text-white flex items-center gap-1.5 uppercase tracking-widest">
            <Eye className="w-3.5 h-3.5 text-[#c8f135]" /> API Payload & Prompt Developer Console
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-full transition-colors">
            <X size={14} className="text-gray-400" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto custom-scrollbar space-y-4 flex-1">
          <div className="p-2.5 bg-[#c8f135]/5 border border-[#c8f135]/15 rounded-xl text-[9px] leading-relaxed text-white/70">
            <span className="font-black text-[#c8f135] uppercase tracking-wider block mb-0.5">ℹ Prompt Architecture</span>
            This panel displays the compiled, multi-layered prompt generated dynamically by combining your core scenario description with advanced lens optics, cinematic compositions, animation curves, and tagged visual library elements.
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[8px] font-black text-gray-500 uppercase tracking-widest">Compiled Prompt</h4>
              <button
                onClick={() => onCopyText(compiledPrompt, 'prompt')}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#c8f135]/15 border border-[#c8f135]/25 text-[8px] font-black uppercase text-[#c8f135] hover:bg-[#c8f135]/25 transition-all"
              >
                {copiedPrompt ? "Copied!" : "Copy Prompt"}
              </button>
            </div>
            <div className="p-3 bg-black/40 border border-white/5 rounded-xl text-[10px] text-white/80 font-mono whitespace-pre-wrap leading-relaxed select-all">
              {compiledPrompt || <span className="text-white/20 italic">No prompt entered yet...</span>}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[8px] font-black text-gray-500 uppercase tracking-widest">Raw API Request Payload</h4>
              <button
                onClick={() => onCopyText(JSON.stringify(compiledPayload, null, 2), 'payload')}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/25 text-[8px] font-black uppercase text-fuchsia-400 hover:bg-fuchsia-500/25 transition-all"
              >
                {copiedPayload ? "Copied!" : "Copy JSON Payload"}
              </button>
            </div>
            <pre className="p-3 bg-black/70 border border-white/5 rounded-xl text-[9px] font-mono text-fuchsia-400/90 overflow-x-auto leading-relaxed custom-scrollbar max-h-[30vh]">
              {JSON.stringify(compiledPayload, null, 2)}
            </pre>
          </div>
        </div>

        <div className="px-4 py-3 bg-white/[0.01] border-t border-white/5 flex justify-end">
          <button
            onClick={onClose}
            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-[9px] font-black uppercase tracking-wider rounded-lg transition-all text-white"
          >
            Close Developer Console
          </button>
        </div>
      </div>
    </div>
  );
}

export function PendingRefUploadModal({
  pendingRefUpload,
  onClose,
  onProcess
}) {
  if (!pendingRefUpload) return null;

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/80 backdrop-blur-md" />
      <div className="relative w-full max-w-sm bg-[#0a0a0a] border border-white/10 rounded-3xl overflow-hidden shadow-2xl z-[160] flex flex-col p-5">
        <h3 className="text-[12px] font-black text-white uppercase tracking-widest mb-4 flex items-center gap-2">
          <Upload className="w-4 h-4 text-[#c8f135]" /> Configure Reference
        </h3>
        
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-center bg-black/50 border border-white/5 rounded-2xl h-40 overflow-hidden relative shadow-inner">
            <img src={pendingRefUpload.previewUrl} className="h-full object-cover" alt="Preview" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
            <span className="absolute bottom-2 left-3 text-[8px] font-black uppercase text-white/50 tracking-widest">Preview</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-[9px] font-black text-[#c8f135] uppercase tracking-widest block pl-1">Reference Name (e.g. riya)</label>
            <input 
              type="text" 
              id="pendingRefName"
              placeholder="Enter a unique name..."
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white text-[11px] font-bold outline-none focus:border-[#c8f135] focus:bg-white/[0.05] transition-all"
              autoFocus
            />
          </div>

          <div className="flex justify-end gap-2 mt-2 pt-4 border-t border-white/5">
            <button 
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-white/10 text-white/60 hover:text-white hover:bg-white/5 text-[10px] font-black uppercase tracking-widest transition-all"
            >
              Cancel
            </button>
            <button 
              onClick={() => {
                const nameInput = document.getElementById('pendingRefName');
                const catInput = document.getElementById('pendingRefCategory');
                const name = nameInput ? nameInput.value : '';
                const cat = catInput ? catInput.value : pendingRefUpload.defaultCategory;
                onProcess(name, cat);
              }}
              className="px-5 py-2 rounded-xl bg-[#c8f135] text-black font-black text-[10px] uppercase tracking-widest hover:bg-[#bce628] hover:scale-105 active:scale-95 transition-all shadow-lg shadow-[#c8f135]/20 flex items-center gap-1.5"
            >
              <Upload size={12} /> Confirm Upload
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function NewProjectModal({
  isOpen,
  onClose,
  projectName,
  setProjectName,
  onCreateProject
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[50000] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/80 backdrop-blur-md" />
      <div className="relative w-full max-w-sm bg-[#08080c]/95 border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col z-[50001]">
        <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
          <h3 className="text-[10px] font-black text-white flex items-center gap-1.5 uppercase tracking-widest">
            <Clapperboard className="w-3.5 h-3.5 text-[#c8f135]" /> Create New Project
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-full transition-colors">
            <X size={14} className="text-gray-400" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Project Name</label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g. Neon Tokyo Runner..."
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white text-[11px] font-bold outline-none focus:border-[#c8f135] focus:bg-white/[0.05] transition-all"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && projectName.trim()) {
                  onCreateProject(projectName.trim());
                }
              }}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-white/10 text-white/60 hover:text-white hover:bg-white/5 text-[9px] font-black uppercase tracking-widest transition-all"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!projectName.trim()}
              onClick={() => {
                if (projectName.trim()) {
                  onCreateProject(projectName.trim());
                }
              }}
              className="px-5 py-2 rounded-xl bg-[#c8f135] disabled:bg-zinc-800 disabled:text-white/20 text-black font-black text-[9px] uppercase tracking-widest hover:bg-[#bce628] hover:scale-105 active:scale-95 transition-all shadow-lg shadow-[#c8f135]/20 flex items-center gap-1"
            >
              Create Project
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

