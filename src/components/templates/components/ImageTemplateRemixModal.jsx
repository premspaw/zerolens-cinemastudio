import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Sparkles,
  Download,
  Pencil,
  Send,
  Loader2,
  Check,
  ChevronDown,
  AlertCircle,
  Maximize2,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { useAppStore } from '../../../store';
import { useShorts } from '../../../hooks/useShorts';
import {
  IMAGE_TEMPLATE_MODELS,
  IMAGE_ASPECT_RATIOS,
  MAX_USER_REFERENCE_IMAGES,
  getImageModelMeta,
  compressImageFileToDataUrl,
} from '../templatesConstants';

const getValidAspectRatio = (ratio) =>
  IMAGE_ASPECT_RATIOS.some((r) => r.value === ratio) ? ratio : '9:16';

const RATIO_BOX_CLASSES = {
  '9:16': 'w-2.5 h-4',
  '3:4': 'w-3 h-3.5',
  '1:1': 'w-3.5 h-3.5',
  '16:9': 'w-4 h-2.5',
};

export function ImageTemplateRemixModal({ template, onClose }) {
  const setShowingAuthModal = useAppStore((s) => s.setShowingAuthModal);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const showToast = useAppStore((s) => s.showToast);
  const { refresh: refreshShorts } = useShorts();

  const [selectedModel, setSelectedModel] = useState(
    () => getImageModelMeta(template?.default_model).id
  );
  const [aspectRatio, setAspectRatio] = useState(() =>
    getValidAspectRatio(template?.aspect_ratio)
  );
  const [includeTemplateRef, setIncludeTemplateRef] = useState(
    template?.use_template_as_reference !== false
  );
  const [userPhotos, setUserPhotos] = useState([]); // Array of { id, dataUrl, name } up to 9
  const [userPrompt, setUserPrompt] = useState('');
  const [turns, setTurns] = useState([]); // Array of { id, userPhotos, prompt, modelLabel, resultUrl, isLoading, error, isReEdit }
  const [reEditTarget, setReEditTarget] = useState(null); // { url, turnId }
  const [isGenerating, setIsGenerating] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null); // null | 'model' | 'ratio'
  const [showBasePrompt, setShowBasePrompt] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [viewportBox, setViewportBox] = useState(null);

  const fileInputRef = useRef(null);
  const chatInputRef = useRef(null);
  const threadEndRef = useRef(null);
  const backdropPointerDownRef = useRef(false);
  const composerToolbarRef = useRef(null);

  // Reset modal state whenever a different template is opened
  useEffect(() => {
    if (!template) return;
    setSelectedModel(getImageModelMeta(template.default_model).id);
    setAspectRatio(getValidAspectRatio(template.aspect_ratio));
    setIncludeTemplateRef(template.use_template_as_reference !== false);
    setUserPhotos([]);
    setUserPrompt('');
    setTurns([]);
    setReEditTarget(null);
    setIsGenerating(false);
    setOpenDropdown(null);
    setShowBasePrompt(false);
    setZoomImageUrl(null);
  }, [template]);

  // Lock background scroll & track mobile visualViewport so soft keyboard never hides or closes the sheet
  useEffect(() => {
    if (!template || typeof window === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const syncViewport = () => {
      if (window.innerWidth >= 640) {
        setViewportBox(null);
        return;
      }
      const vv = window.visualViewport;
      if (vv) {
        setViewportBox({
          height: Math.round(vv.height),
          top: Math.round(vv.offsetTop),
        });
      } else {
        setViewportBox({ height: window.innerHeight, top: 0 });
      }
    };

    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);

    return () => {
      document.body.style.overflow = prevOverflow;
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, [template]);

  // Close open dropdown menu when tapping outside the toolbar
  useEffect(() => {
    if (!openDropdown) return undefined;
    const handleOutsidePointerDown = (e) => {
      if (composerToolbarRef.current && !composerToolbarRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [openDropdown]);

  // Auto-grow textarea cleanly as the user types
  useEffect(() => {
    const el = chatInputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [userPrompt]);

  useEffect(() => {
    if (turns.length > 0) {
      setTimeout(() => {
        threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 80);
    }
  }, [turns]);

  if (!template) return null;

  const templateImageUrl = template.image_url || template.thumbnail_url || '';
  const adminExtraRefs = Array.isArray(template.reference_images)
    ? template.reference_images.filter(Boolean)
    : [];
  const activeModelMeta = getImageModelMeta(selectedModel);
  const activeRatioObj =
    IMAGE_ASPECT_RATIOS.find((r) => r.value === aspectRatio) || IMAGE_ASPECT_RATIOS[0];

  const handleUploadUserPhotos = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;

    const remaining = MAX_USER_REFERENCE_IMAGES - userPhotos.length;
    if (remaining <= 0) {
      showToast?.(`You can attach up to ${MAX_USER_REFERENCE_IMAGES} reference images.`, 'info');
      return;
    }

    const toProcess = files.slice(0, remaining);
    if (files.length > remaining) {
      showToast?.(
        `Added ${remaining} photo(s). Maximum ${MAX_USER_REFERENCE_IMAGES} reference images allowed.`,
        'info'
      );
    }

    const compressed = await Promise.all(
      toProcess.map(async (file, idx) => {
        const dataUrl = await compressImageFileToDataUrl(file, 1280, 0.88);
        return {
          id: `uref_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          dataUrl,
          name: file.name || `Photo ${userPhotos.length + idx + 1}`,
        };
      })
    );

    setUserPhotos((prev) => [...prev, ...compressed].slice(0, MAX_USER_REFERENCE_IMAGES));
  };

  const handleRemoveUserPhoto = (id) => {
    setUserPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const buildGenerationPayload = (trimmedInput, currentReEdit) => {
    const userPhotoUrls = userPhotos.map((p) => p.dataUrl);
    const resolvedModelId = activeModelMeta.id;
    const isNanoBanana2 = resolvedModelId === 'nano-banana-2';

    if (currentReEdit?.url) {
      // Re-edit mode: pass the generated result as Image 1 + any extra user photos
      const editRefs = [currentReEdit.url, ...userPhotoUrls].slice(0, MAX_USER_REFERENCE_IMAGES);
      const editInstruction = trimmedInput
        ? `Edit Image 1 with this exact minor adjustment while keeping everything else in Image 1 (subject face, likeness, pose, outfit, composition, lighting, and background) consistent: ${trimmedInput}`
        : `Refine and enhance Image 1 subtly while keeping face, pose, outfit, and composition identical.`;

      return {
        model: resolvedModelId,
        prompt: editInstruction,
        aspectRatio: activeRatioObj.value,
        aspect_ratio: activeRatioObj.value,
        size: activeRatioObj.size,
        quality: 'medium',
        ...(isNanoBanana2 ? { imageSize: '2K', resolution: '2K' } : {}),
        image: editRefs[0],
        referenceImages: editRefs,
        folder: 'remix',
        creditReason: 'image_template_reedit',
      };
    }

    // Standard Template Generation: User photos first (subject identity), then template image + admin refs
    const combinedRefs = [...userPhotoUrls];
    const hasTemplateRef = includeTemplateRef && Boolean(templateImageUrl);
    if (hasTemplateRef) {
      combinedRefs.push(templateImageUrl);
    }
    for (const extra of adminExtraRefs) {
      if (combinedRefs.length >= MAX_USER_REFERENCE_IMAGES + 1) break;
      if (extra && !combinedRefs.includes(extra)) {
        combinedRefs.push(extra);
      }
    }

    const baseTemplatePrompt =
      template.prompt?.trim() ||
      'Recreate this trending visual aesthetic with crisp studio lighting and realistic likeness';

    let finalPrompt = baseTemplatePrompt;
    if (userPhotoUrls.length > 0 && hasTemplateRef) {
      const subjectRefLabel =
        userPhotoUrls.length === 1
          ? 'the uploaded person/subject in Image 1'
          : `the uploaded person/subject from Images 1-${userPhotoUrls.length}`;
      const styleRefIndex = userPhotoUrls.length + 1;
      finalPrompt = `Keep the exact face, identity, and likeness of ${subjectRefLabel}, and recreate the style, composition, lighting, outfit mood, and visual aesthetic of the template reference in Image ${styleRefIndex}. Template creative direction: ${baseTemplatePrompt}`;
    } else if (userPhotoUrls.length > 0) {
      finalPrompt = `Using the uploaded subject photo(s) as visual identity reference: ${baseTemplatePrompt}`;
    } else if (hasTemplateRef) {
      finalPrompt = `Using the provided template image as reference: ${baseTemplatePrompt}`;
    }

    if (trimmedInput) {
      finalPrompt += `\nUser requested changes: ${trimmedInput}`;
    }

    return {
      model: resolvedModelId,
      prompt: finalPrompt,
      aspectRatio: activeRatioObj.value,
      aspect_ratio: activeRatioObj.value,
      size: activeRatioObj.size,
      quality: 'medium',
      ...(isNanoBanana2 ? { imageSize: '2K', resolution: '2K' } : {}),
      ...(combinedRefs[0] ? { image: combinedRefs[0] } : {}),
      referenceImages: combinedRefs,
      folder: 'remix',
      creditReason: 'image_template_remix',
    };
  };

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();
    if (isGenerating) return;

    const trimmedInput = userPrompt.trim();
    const currentReEdit = reEditTarget;

    if (currentReEdit && !trimmedInput && userPhotos.length === 0) {
      showToast?.('Describe the minor change you want to apply to this image.', 'info');
      chatInputRef.current?.focus();
      return;
    }

    if (!currentReEdit && userPhotos.length === 0 && !includeTemplateRef && !trimmedInput) {
      showToast?.('Please upload a photo or describe what you want to create.', 'info');
      return;
    }

    const turnId = `turn_${Date.now()}`;
    const turnDisplayPrompt =
      trimmedInput ||
      (currentReEdit ? 'Refine generated image' : 'Recreate template with my photo');

    const newTurn = {
      id: turnId,
      userPhotos: currentReEdit
        ? [{ id: 'reedit', dataUrl: currentReEdit.url }, ...userPhotos]
        : [...userPhotos],
      prompt: turnDisplayPrompt,
      modelLabel: activeModelMeta.label,
      modelCost: activeModelMeta.cost,
      isReEdit: Boolean(currentReEdit),
      isLoading: true,
      resultUrl: null,
      error: null,
    };

    setTurns((prev) => [...prev, newTurn]);
    setIsGenerating(true);
    setUserPrompt('');
    setReEditTarget(null);
    setOpenDropdown(null);

    try {
      const payload = buildGenerationPayload(trimmedInput, currentReEdit);
      const resp = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await resp.json().catch(() => ({}));

      if (resp.status === 401) {
        setShowingAuthModal?.(true);
        throw new Error('Please sign in to generate images.');
      }

      if (!resp.ok || !data?.url) {
        throw new Error(data?.error || 'Image generation failed. Please try again.');
      }

      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? { ...t, isLoading: false, resultUrl: data.url, error: null }
            : t
        )
      );

      refreshShorts?.();
    } catch (err) {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? { ...t, isLoading: false, error: err.message || 'Generation failed' }
            : t
        )
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async (rawUrl, turnId) => {
    if (!rawUrl) return;
    setDownloadingId(turnId);
    const filename = `${(template.title || 'zerolens-image').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}.png`;
    try {
      const fetchUrl = rawUrl.startsWith('data:')
        ? rawUrl
        : resolveUrl(rawUrl, { proxy: true });
      const res = await fetch(fetchUrl);
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
      showToast?.('Image downloaded!', 'success');
    } catch {
      // Fallback: open direct URL in new tab
      window.open(resolveUrl(rawUrl), '_blank', 'noopener,noreferrer');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleStartReEdit = (turn) => {
    if (!turn?.resultUrl) return;
    setReEditTarget({ url: turn.resultUrl, turnId: turn.id });
    setUserPhotos([]);
    setTimeout(() => {
      chatInputRef.current?.focus();
    }, 60);
  };

  const modalContent = (
    <div
      style={
        viewportBox
          ? { top: `${viewportBox.top}px`, height: `${viewportBox.height}px`, bottom: 'auto' }
          : undefined
      }
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdropPointerDownRef.current && e.target === e.currentTarget) {
          onClose();
        }
        backdropPointerDownRef.current = false;
      }}
      className="fixed inset-x-0 top-0 bottom-0 sm:inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/90 backdrop-blur-md select-text"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-full sm:h-[90vh] sm:max-w-2xl bg-[#0C0C0E] sm:border sm:border-[#2A2E3D] sm:rounded-3xl overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.95)] flex flex-col"
      >
        {/* 1. Clean Top Header Bar */}
        <div className="shrink-0 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-[#2A2E3D] bg-[#11131A]/95 backdrop-blur-md flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {templateImageUrl && (
              <img
                src={resolveUrl(templateImageUrl)}
                alt={template.title}
                className="w-9 h-11 rounded-lg object-cover border border-[#2A2E3D] shrink-0"
              />
            )}
            <div className="min-w-0">
              <span className="inline-block text-[9px] font-mono font-black uppercase px-1.5 py-0.5 rounded bg-[#D5FF40]/15 text-[#D5FF40] border border-[#D5FF40]/30">
                Image Remix
              </span>
              <h3 className="text-xs sm:text-sm font-black uppercase text-white truncate mt-0.5">
                {template.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

          {/* 2. Scrollable Workspace (Template Preview + Chat Result Turns) */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-5 space-y-4">
            {/* Template Reference Card */}
            <div className="rounded-2xl bg-[#14161F]/80 border border-[#2A2E3D] p-3 flex gap-3 items-start">
              {templateImageUrl && (
                <button
                  type="button"
                  onClick={() => setZoomImageUrl(templateImageUrl)}
                  className="relative w-20 sm:w-24 aspect-[9/16] rounded-xl overflow-hidden border border-[#2A2E3D] shrink-0 bg-black group cursor-pointer"
                >
                  <img
                    src={resolveUrl(templateImageUrl)}
                    alt={template.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 right-1 p-1 rounded-md bg-black/70 text-white/80 opacity-90 group-hover:text-[#D5FF40]">
                    <Maximize2 size={10} />
                  </span>
                </button>
              )}

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#D5FF40] font-bold">
                    Template Style
                  </span>
                  <button
                    type="button"
                    onClick={() => setIncludeTemplateRef((v) => !v)}
                    className={cn(
                      'text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border transition-all cursor-pointer',
                      includeTemplateRef
                        ? 'bg-[#D5FF40]/15 border-[#D5FF40]/40 text-[#D5FF40]'
                        : 'bg-white/5 border-white/15 text-[#C0C2B8]'
                    )}
                  >
                    Ref Image: {includeTemplateRef ? 'ON' : 'OFF'}
                  </button>
                </div>

                <p className="text-xs text-[#C0C2B8] leading-relaxed">
                  Upload your photo(s) below (up to {MAX_USER_REFERENCE_IMAGES}), type any minor
                  changes if you want, and tap <strong className="text-white">Generate</strong>.
                </p>

                {adminExtraRefs.length > 0 && (
                  <div className="flex items-center gap-1.5 pt-0.5 overflow-x-auto">
                    <span className="text-[9px] font-mono text-[#C0C2B8]/70 shrink-0">
                      Extra refs:
                    </span>
                    {adminExtraRefs.map((refUrl, idx) => (
                      <img
                        key={idx}
                        src={resolveUrl(refUrl)}
                        alt={`Template ref ${idx + 1}`}
                        className="w-7 h-7 rounded-md object-cover border border-[#2A2E3D] shrink-0"
                      />
                    ))}
                  </div>
                )}

                {template.prompt && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowBasePrompt((v) => !v)}
                      className="text-[10px] font-mono text-[#C0C2B8]/80 hover:text-white underline cursor-pointer"
                    >
                      {showBasePrompt ? 'Hide template prompt' : 'View template prompt'}
                    </button>
                    {showBasePrompt && (
                      <p className="mt-1.5 p-2 rounded-xl bg-black/50 border border-[#2A2E3D] text-[11px] text-[#C0C2B8] leading-relaxed">
                        {template.prompt}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Generated Conversation Turns */}
            {turns.map((turn) => (
              <div key={turn.id} className="space-y-2.5">
                {/* User Turn Bubble */}
                <div className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-[#1B1E2B] border border-[#2A2E3D] p-2.5 space-y-2">
                    {turn.userPhotos?.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {turn.userPhotos.map((p, idx) => (
                          <img
                            key={p.id || idx}
                            src={resolveUrl(p.dataUrl)}
                            alt="Uploaded ref"
                            className="w-11 h-11 rounded-lg object-cover border border-white/15"
                          />
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-white leading-snug">{turn.prompt}</p>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 text-[9px] font-mono text-[#C0C2B8]/70">
                      {turn.isReEdit && (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                          Re-edit
                        </span>
                      )}
                      <span>{turn.modelLabel}</span>
                    </div>
                  </div>
                </div>

                {/* AI Response Card */}
                <div className="flex justify-start">
                  <div className="w-full max-w-[340px] sm:max-w-[360px] rounded-2xl rounded-tl-sm bg-[#14161F] border border-[#2A2E3D] overflow-hidden shadow-xl">
                    {turn.isLoading ? (
                      <div className="aspect-[9/16] max-h-[420px] w-full flex flex-col items-center justify-center p-6 text-center space-y-3 bg-gradient-to-b from-[#14161F] to-black">
                        <Loader2 className="w-8 h-8 text-[#D5FF40] animate-spin" />
                        <div className="space-y-1">
                          <p className="text-xs font-black uppercase text-white tracking-wider">
                            {turn.isReEdit ? 'Applying Edit...' : 'Creating Image...'}
                          </p>
                          <p className="text-[10px] font-mono text-[#C0C2B8]">
                            Running {turn.modelLabel}
                          </p>
                        </div>
                      </div>
                    ) : turn.error ? (
                      <div className="p-4 space-y-3">
                        <div className="flex items-start gap-2 text-red-400 text-xs">
                          <AlertCircle size={15} className="shrink-0 mt-0.5" />
                          <span>{turn.error}</span>
                        </div>
                        {turn.error.toLowerCase().includes('credit') ||
                        turn.error.toLowerCase().includes('short') ||
                        turn.error.toLowerCase().includes('balance') ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose?.();
                              setActiveTab('pricing');
                            }}
                            className="w-full py-2 rounded-xl bg-[#D5FF40] text-[#0C0C0E] text-xs font-black uppercase cursor-pointer"
                          >
                            Top Up Shorts
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <div className="space-y-2.5 p-2.5">
                        <button
                          type="button"
                          onClick={() => setZoomImageUrl(turn.resultUrl)}
                          className="relative w-full rounded-xl overflow-hidden bg-black block group cursor-pointer"
                        >
                          <img
                            src={resolveUrl(turn.resultUrl)}
                            alt="Generated result"
                            className="w-full max-h-[55vh] object-contain mx-auto"
                          />
                          <span className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white/80 group-hover:text-[#D5FF40]">
                            <Maximize2 size={12} />
                          </span>
                        </button>

                        {/* Download + Re-edit Action Bar */}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownload(turn.resultUrl, turn.id)}
                            disabled={downloadingId === turn.id}
                            className="py-2.5 px-3 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                          >
                            {downloadingId === turn.id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <Download size={14} />
                            )}
                            <span>Download</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStartReEdit(turn)}
                            className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                          >
                            <Pencil size={13} className="text-[#D5FF40]" />
                            <span>Re-edit</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}

            <div ref={threadEndRef} />
          </div>

          {/* 3. Modern Sticky AI Image Chat Bar */}
          <form
            onSubmit={handleGenerate}
            className="shrink-0 px-2.5 sm:px-4 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-[#08090C] via-[#0C0C0E] to-[#0C0C0E]/90 space-y-2"
          >
            {/* Re-edit Banner */}
            {reEditTarget && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-cyan-500/10 border border-cyan-400/30">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={resolveUrl(reEditTarget.url)}
                    alt="Re-edit target"
                    className="w-7 h-7 rounded-lg object-cover border border-cyan-400/40 shrink-0"
                  />
                  <span className="text-[11px] font-bold text-cyan-200 truncate">
                    Editing generated image — describe your change
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setReEditTarget(null)}
                  className="text-cyan-200 hover:text-white p-1 cursor-pointer shrink-0"
                  title="Cancel Re-edit"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {/* Floating Modern Composer Card */}
            <div className="relative rounded-[22px] sm:rounded-3xl bg-[#151722] border border-[#2C3144] focus-within:border-[#D5FF40]/70 shadow-[0_-4px_28px_rgba(0,0,0,0.55)] p-2.5 sm:p-3 space-y-2 transition-colors">
              {/* User Reference Photos Strip (up to 9 images) */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      handleUploadUserPhotos(e.target.files);
                      e.target.value = '';
                    }
                  }}
                  className="hidden"
                />

                {userPhotos.length < MAX_USER_REFERENCE_IMAGES && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={cn(
                      'rounded-xl border border-dashed border-[#D5FF40]/45 hover:border-[#D5FF40] bg-[#D5FF40]/8 hover:bg-[#D5FF40]/14 text-[#D5FF40] flex items-center gap-1.5 shrink-0 transition-all cursor-pointer active:scale-95',
                      userPhotos.length === 0 ? 'h-9 px-3' : 'h-12 px-2.5'
                    )}
                  >
                    <Plus size={14} className="stroke-[2.75]" />
                    <span className="text-[11px] font-black uppercase tracking-wide whitespace-nowrap">
                      {userPhotos.length === 0 ? 'Add Photo' : 'Add'}
                    </span>
                    <span className="text-[10px] font-mono text-[#C0C2B8]/80">
                      {userPhotos.length}/{MAX_USER_REFERENCE_IMAGES}
                    </span>
                  </button>
                )}

                {userPhotos.map((photo, index) => (
                  <div
                    key={photo.id}
                    className="relative w-12 h-12 rounded-xl overflow-hidden border border-[#2A2E3D] shrink-0 bg-black"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={`Ref ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-0.5 left-0.5 text-[8px] font-mono font-bold px-1 rounded bg-black/80 text-white">
                      {index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveUserPhoto(photo.id)}
                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer hover:bg-red-500"
                      title="Remove photo"
                    >
                      <X size={10} />
                    </button>
                  </div>
                ))}

                {userPhotos.length === MAX_USER_REFERENCE_IMAGES && (
                  <span className="text-[10px] font-mono text-[#D5FF40] shrink-0 px-2">
                    9/9 max
                  </span>
                )}
              </div>

              {/* Spacious Tap-Anywhere Prompt Input (16px on mobile prevents iOS zoom/blur) */}
              <div
                onClick={() => chatInputRef.current?.focus()}
                className="w-full min-h-[48px] px-1.5 py-1 cursor-text"
              >
                <textarea
                  ref={chatInputRef}
                  rows={2}
                  value={userPrompt}
                  onChange={(e) => setUserPrompt(e.target.value)}
                  onFocus={() => {
                    setOpenDropdown(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleGenerate();
                    }
                  }}
                  placeholder={
                    reEditTarget
                      ? 'Describe your tweak (e.g. red jacket, warmer light)...'
                      : 'Add any changes or mood (optional)...'
                  }
                  className="w-full bg-transparent text-[16px] sm:text-sm text-white placeholder-[#C0C2B8]/50 focus:outline-none resize-none max-h-[120px] leading-snug select-text touch-manipulation"
                />
              </div>

              {/* Bottom Controls Row: Model Dropdown + Larger Ratio Pill + Generate CTA */}
              <div
                ref={composerToolbarRef}
                className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.07]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {/* Model Dropdown */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenDropdown((prev) => (prev === 'model' ? null : 'model'))
                      }
                      className={cn(
                        'h-9 sm:h-10 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95',
                        openDropdown === 'model'
                          ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-white'
                          : 'bg-black/55 border-[#2C3144] hover:border-[#D5FF40]/60 text-white'
                      )}
                    >
                      <Sparkles size={13} className="text-[#D5FF40] shrink-0" />
                      <span className="truncate max-w-[100px] sm:max-w-[130px]">
                        {activeModelMeta.shortLabel}
                      </span>
                      {activeModelMeta.badge === '2K' && (
                        <span className="text-[9px] font-mono font-black px-1.5 py-0.5 rounded bg-[#D5FF40]/20 text-[#D5FF40] shrink-0">
                          2K
                        </span>
                      )}
                      <ChevronDown
                        size={13}
                        className={cn(
                          'text-[#C0C2B8] shrink-0 transition-transform duration-150',
                          openDropdown === 'model' && 'rotate-180 text-[#D5FF40]'
                        )}
                      />
                    </button>

                    {openDropdown === 'model' && (
                      <div className="absolute bottom-full left-0 mb-2 w-64 sm:w-72 rounded-2xl bg-[#161926] border border-[#2E3448] shadow-[0_18px_45px_rgba(0,0,0,0.9)] p-1.5 z-40 space-y-1">
                        <div className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#C0C2B8]/70">
                          Model
                        </div>
                        {IMAGE_TEMPLATE_MODELS.map((m) => {
                          const active = activeModelMeta.id === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setSelectedModel(m.id);
                                setOpenDropdown(null);
                              }}
                              className={cn(
                                'w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer',
                                active
                                  ? 'bg-[#D5FF40]/15 border border-[#D5FF40]/50 text-white'
                                  : 'hover:bg-white/[0.06] text-[#C0C2B8] border border-transparent'
                              )}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-black text-white truncate">
                                    {m.label}
                                  </span>
                                  {m.badge && (
                                    <span
                                      className={cn(
                                        'text-[9px] font-mono font-black uppercase px-1.5 py-0.5 rounded',
                                        m.badge === '2K'
                                          ? 'bg-[#D5FF40] text-[#0C0C0E]'
                                          : 'bg-white/10 text-[#D5FF40]'
                                      )}
                                    >
                                      {m.badge}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-[#C0C2B8]/75 truncate mt-0.5">
                                  {m.desc}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] font-mono font-bold text-[#D5FF40]">
                                  {m.cost}⚡
                                </span>
                                {active && <Check size={13} className="text-[#D5FF40]" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Larger Aspect Ratio Dropdown Pill */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenDropdown((prev) => (prev === 'ratio' ? null : 'ratio'))
                      }
                      aria-label="Aspect Ratio"
                      className={cn(
                        'h-9 sm:h-10 px-3.5 rounded-xl border text-xs font-mono font-bold flex items-center gap-2 transition-all cursor-pointer active:scale-95',
                        openDropdown === 'ratio'
                          ? 'bg-[#D5FF40]/15 border-[#D5FF40] text-white'
                          : 'bg-black/55 border-[#2C3144] hover:border-[#D5FF40]/60 text-white'
                      )}
                    >
                      <span
                        className={cn(
                          'inline-block rounded-[2px] border-[1.5px] border-[#D5FF40] shrink-0',
                          RATIO_BOX_CLASSES[aspectRatio] || 'w-3 h-4'
                        )}
                      />
                      <span>{aspectRatio}</span>
                      <ChevronDown
                        size={13}
                        className={cn(
                          'text-[#C0C2B8] shrink-0 transition-transform duration-150',
                          openDropdown === 'ratio' && 'rotate-180 text-[#D5FF40]'
                        )}
                      />
                    </button>

                    {openDropdown === 'ratio' && (
                      <div className="absolute bottom-full left-0 mb-2 w-52 rounded-2xl bg-[#161926] border border-[#2E3448] shadow-[0_18px_45px_rgba(0,0,0,0.9)] p-1.5 z-40 space-y-1">
                        <div className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#C0C2B8]/70">
                          Aspect Ratio
                        </div>
                        {IMAGE_ASPECT_RATIOS.map((r) => {
                          const active = aspectRatio === r.value;
                          return (
                            <button
                              key={r.value}
                              type="button"
                              onClick={() => {
                                setAspectRatio(r.value);
                                setOpenDropdown(null);
                              }}
                              className={cn(
                                'w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer',
                                active
                                  ? 'bg-[#D5FF40]/15 border border-[#D5FF40]/50 text-white'
                                  : 'hover:bg-white/[0.06] text-[#C0C2B8] border border-transparent'
                              )}
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="w-5 flex items-center justify-center">
                                  <span
                                    className={cn(
                                      'inline-block rounded-[2px] border-[1.5px]',
                                      active ? 'border-[#D5FF40]' : 'border-[#C0C2B8]/80',
                                      RATIO_BOX_CLASSES[r.value] || 'w-3 h-3'
                                    )}
                                  />
                                </span>
                                <div>
                                  <div className="text-xs font-mono font-bold text-white leading-tight">
                                    {r.label}
                                  </div>
                                  {r.hint && (
                                    <div className="text-[10px] text-[#C0C2B8]/70">
                                      {r.hint}
                                    </div>
                                  )}
                                </div>
                              </div>
                              {active && <Check size={13} className="text-[#D5FF40] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Generate CTA */}
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="h-9 sm:h-10 px-4 sm:px-5 rounded-xl bg-[#D5FF40] hover:bg-[#BEE830] text-[#0C0C0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(213,255,64,0.3)] active:scale-95 transition-all cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {isGenerating ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Send size={14} className="stroke-[2.5]" />
                  )}
                  <span>{reEditTarget ? 'Apply' : 'Generate'}</span>
                  <span className="text-[10px] font-mono font-bold opacity-80">
                    {activeModelMeta.cost}⚡
                  </span>
                </button>
              </div>
            </div>
          </form>

          {/* Optional Fullscreen Image Zoom Lightbox */}
          {zoomImageUrl && (
            <div
              onClick={() => setZoomImageUrl(null)}
              className="fixed inset-0 z-[140] bg-black/95 flex items-center justify-center p-4 cursor-zoom-out"
            >
              <button
                type="button"
                onClick={() => setZoomImageUrl(null)}
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
              <img
                src={resolveUrl(zoomImageUrl)}
                alt="Preview zoom"
                className="max-w-full max-h-[90vh] rounded-2xl object-contain"
              />
            </div>
          )}
        </div>
      </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}

