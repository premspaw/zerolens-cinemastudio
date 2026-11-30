import React from 'react';
import { useUGC } from '../context/UGCContext';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, SidebarClose, Upload, Trash2, Copy, Sparkles, Loader2, Film } from 'lucide-react';
import { resolveUrl } from '../../../config/apiConfig';
import {
  convertToUniversalMagi2Prompt,
  hydrateUniversalMagi2Template,
} from '../utils/ugcMagi2TemplatePrompt';
import { Ugc3DRefsStackIcon } from './UGC3DIcons';

export default function SceneTemplatesAside() {
  const {
    currentUserId,
    showTemplates,
    setShowTemplates,
    isGlobalAdmin,
    showUploadForm,
    setShowUploadForm,
    handleUploadTemplateUgc,
    dbSceneTemplates,
    sceneContext,
    setSceneContext,
    setVideoPrompt,
    setVideoGenMode,
    characterImg,
    productImg,
    locationImg,
    attachedRefImage,
    attachedRefImages,
    productAnalysis,
    productDetails,
    script,
    handleDeleteTemplate,
    resetSidebarTimer,
    showToast,
  } = useUGC();

  const [isUploadingTemplate, setIsUploadingTemplate] = React.useState(false);
  const [isConvertingPrompt, setIsConvertingPrompt] = React.useState(false);
  const [autoUniversalMagi2, setAutoUniversalMagi2] = React.useState(true);

  const onConvertUniversalPrompt = async () => {
    if (isConvertingPrompt) return;
    const titleEl = document.getElementById('ugcTplTitle') as HTMLInputElement | null;
    const contextEl = document.getElementById('ugcTplContext') as HTMLInputElement | null;
    const promptEl = document.getElementById('ugcTplPrompt') as HTMLTextAreaElement | null;
    const rawPrompt = promptEl?.value?.trim() || '';
    if (!rawPrompt) {
      showToast?.('Paste a prompt first to convert it for Magi 2.', 'info');
      return;
    }
    setIsConvertingPrompt(true);
    try {
      const universal = await convertToUniversalMagi2Prompt({
        rawPrompt,
        title: titleEl?.value?.trim() || '',
        sceneContext: contextEl?.value?.trim() || '',
        userId: currentUserId,
      });
      if (promptEl) promptEl.value = universal;
      showToast?.('Converted into Universal Magi 2 Prompt!', 'success');
    } catch (err: any) {
      showToast?.(err?.message || 'Failed to convert prompt.', 'error');
    } finally {
      setIsConvertingPrompt(false);
    }
  };

  const onPostTemplate = async () => {
    if (isUploadingTemplate) return;
    setIsUploadingTemplate(true);
    try {
      await handleUploadTemplateUgc({ autoUniversalMagi2 });
    } finally {
      setIsUploadingTemplate(false);
    }
  };

  const handleApplyTemplate = (template: any) => {
    const extraCount = Array.from(
      new Set([...(attachedRefImage ? [attachedRefImage] : []), ...(attachedRefImages || [])].filter(Boolean))
    ).length;
    const baseCount = [characterImg, productImg, locationImg].filter(Boolean).length;

    const hydratedPrompt = hydrateUniversalMagi2Template({
      templatePrompt: template.prompt || '',
      sceneContext: template.sceneContext || template.scene_context || '',
      productName: productAnalysis?.productName || '',
      productDetails: productDetails || '',
      script: script || '',
      hasCharacterRef: Boolean(characterImg?.url),
      hasProductRef: Boolean(productImg?.url),
      hasLocationRef: Boolean(locationImg?.url),
      totalRefs: baseCount + extraCount,
    });

    setSceneContext(template.sceneContext || template.scene_context || 'Natural');
    setVideoPrompt(hydratedPrompt);
    setVideoGenMode('magi-2');
    setShowTemplates(false);
    showToast?.(`"${template.title}" loaded for Magi 2!`, 'success');
  };

  return (
    <>
      {showTemplates && (
        <div
          onClick={() => setShowTemplates(false)}
          className="fixed inset-0 bg-black/55 backdrop-blur-[2px] z-40"
          aria-hidden="true"
        />
      )}
      <aside
        onMouseMove={resetSidebarTimer}
        onClick={resetSidebarTimer}
        className={`absolute right-0 top-0 bottom-0 w-full sm:w-84 overflow-y-auto custom-scrollbar flex flex-col bg-gradient-to-b from-[#111520] to-[#080A10] border-l border-white/[0.09] z-50 transition-transform duration-300 shadow-2xl ${
          showTemplates ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-white/[0.08] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-white flex items-center gap-2">
              <Ugc3DRefsStackIcon className="size-6" />
              <span>Magi 2 Templates</span>
            </h2>
            <div className="flex items-center gap-2">
              {isGlobalAdmin && (
                <button
                  type="button"
                  onClick={() => setShowUploadForm(!showUploadForm)}
                  className="text-[#D5FF40] hover:text-[#08090C] bg-[#D5FF40]/12 hover:bg-[#D5FF40] border border-[#D5FF40]/30 px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                >
                  <Plus className="size-3" /> Add
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowTemplates(false)}
                aria-label="Close scene templates"
                className="text-neutral-400 hover:text-white bg-white/[0.05] border border-white/[0.08] p-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <SidebarClose className="size-3.5" />
              </button>
            </div>
          </div>

          <AnimatePresence>
            {showUploadForm && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden space-y-2 bg-[#0B0D14] p-3 rounded-2xl border border-white/[0.09]"
              >
                <input
                  id="ugcTplTitle"
                  type="text"
                  placeholder="Template title"
                  className="w-full bg-black/70 border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D5FF40]"
                />
                <input
                  id="ugcTplContext"
                  type="text"
                  placeholder="Scene Context (optional)"
                  className="w-full bg-black/70 border border-white/10 rounded-xl p-2 text-xs text-white outline-none focus:border-[#D5FF40]"
                />
                <textarea
                  id="ugcTplPrompt"
                  placeholder="Paste video prompt — click Make Universal for Magi 2"
                  className="w-full bg-black/70 border border-white/10 rounded-xl p-2 text-xs text-white h-24 outline-none focus:border-[#D5FF40] custom-scrollbar resize-none"
                />

                <button
                  type="button"
                  disabled={isConvertingPrompt || isUploadingTemplate}
                  onClick={() => void onConvertUniversalPrompt()}
                  className="w-full py-1.5 px-2.5 rounded-xl border border-[#D5FF40]/35 bg-[#D5FF40]/10 hover:bg-[#D5FF40]/20 text-[#D5FF40] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isConvertingPrompt ? (
                    <>
                      <Loader2 className="size-3 animate-spin" />
                      <span>Building Universal Magi 2 Prompt</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-3" />
                      <span>Make Universal Magi 2 Prompt</span>
                    </>
                  )}
                </button>

                <label className="flex items-center gap-2 text-[10.5px] text-neutral-300 cursor-pointer select-none px-0.5">
                  <input
                    type="checkbox"
                    checked={autoUniversalMagi2}
                    onChange={(e) => setAutoUniversalMagi2(e.target.checked)}
                    className="accent-[#D5FF40] rounded cursor-pointer"
                  />
                  <span>Auto-universalize for Magi 2 on upload</span>
                </label>

                <div className="flex items-center justify-between gap-1.5 pt-1">
                  <input
                    id="ugcTplFile"
                    type="file"
                    accept="video/*,image/*"
                    className="min-w-0 flex-1 text-[10px] text-zinc-400 file:bg-white/10 file:border-0 file:rounded-lg file:text-white file:px-2 file:py-1 file:text-[10px] file:mr-2 cursor-pointer"
                  />
                  <button
                    type="button"
                    disabled={isUploadingTemplate || isConvertingPrompt}
                    onClick={onPostTemplate}
                    className="bg-[#D5FF40] hover:bg-[#e5ff78] text-[#08090C] px-3 py-1.5 rounded-xl text-[10px] font-extrabold uppercase flex items-center gap-1 shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    <Upload size={11} /> {isUploadingTemplate ? 'Posting' : 'Post'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {dbSceneTemplates.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
            <div className="size-12 rounded-2xl border border-white/[0.09] bg-white/[0.03] flex items-center justify-center text-[#D5FF40]">
              <Film className="size-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-white">No Templates Yet</p>
              <p className="text-[11px] text-neutral-400">
                Upload a video and prompt to create a Universal Magi 2 template.
              </p>
            </div>
            {isGlobalAdmin && !showUploadForm && (
              <button
                type="button"
                onClick={() => setShowUploadForm(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D5FF40] hover:bg-[#e5ff78] px-3.5 py-2 text-xs font-bold text-[#08090C] cursor-pointer transition-colors"
              >
                <Plus className="size-3.5" />
                <span>Add Magi 2 Template</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex-1 p-4 grid grid-cols-2 gap-3 content-start overflow-y-auto custom-scrollbar">
            {dbSceneTemplates.map((template: any) => (
              <div key={template.id} className="relative group">
                <button
                  type="button"
                  onClick={() => handleApplyTemplate(template)}
                  className={`w-full aspect-[9/16] rounded-xl border overflow-hidden transition-all block bg-white/5 cursor-pointer ${
                    sceneContext === (template.sceneContext || template.scene_context)
                      ? 'border-[#D5FF40] shadow-[0_0_15px_rgba(213,255,64,0.28)]'
                      : 'border-white/10 hover:border-[#D5FF40]/50'
                  }`}
                  title={template.title}
                >
                  {/\.(mp4|mov|webm)(\?|$)/i.test(String(template.img || '')) ? (
                    <video
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      src={template.img ? resolveUrl(`${template.img}?v=1`) : ''}
                      className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity duration-300"
                    />
                  ) : (
                    <img
                      src={resolveUrl(template.img)}
                      alt={template.title || ''}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity duration-300"
                    />
                  )}
                  <span className="absolute top-2 left-2 rounded-md bg-black/75 border border-[#D5FF40]/35 px-1.5 py-0.5 font-mono text-[8px] font-bold text-[#D5FF40] uppercase tracking-wider pointer-events-none">
                    Magi 2
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent flex flex-col justify-end p-2 text-left pointer-events-none">
                    <span className="text-[#D5FF40] font-mono text-[9px] font-bold tracking-wider uppercase leading-tight line-clamp-2">
                      {template.title}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(template.prompt);
                    if (showToast) showToast('Universal Magi 2 prompt copied!', 'success');
                  }}
                  className="absolute top-2 right-2 bg-black/70 hover:bg-[#D5FF40] hover:text-black text-white p-1.5 rounded-md backdrop-blur-md transition-all opacity-0 group-hover:opacity-100 z-10 border border-white/20 hover:border-[#D5FF40] cursor-pointer"
                  title="Copy Prompt"
                >
                  <Copy size={12} />
                </button>
                {isGlobalAdmin && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteTemplate(template.id);
                    }}
                    className="absolute top-2 right-8 bg-black/70 hover:bg-red-500 hover:text-white text-white p-1.5 rounded-md backdrop-blur-md transition-all opacity-0 group-hover:opacity-100 z-10 border border-white/20 hover:border-red-500 cursor-pointer"
                    title="Delete Template"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </aside>
    </>
  );
}
