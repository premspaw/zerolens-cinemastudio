import { useState, useEffect, useRef } from 'react';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { saveMediaToGallery } from '../../../features/ZeroEdits/utils/mobileGallerySave';
import { useAppStore } from '../../../store';
import { useShorts } from '../../../hooks/useShorts';
import { expandSlashPrompt } from '../../../constants/slashCommands';
import { isSignedInUser, redirectToAuthForGeneration } from '../../../utils/authRedirect';
import { isPaidPlanUser, canUseImageModelForPlan } from '../../../utils/freeTierTracker';
import {
  IMAGE_ASPECT_RATIOS,
  MAX_USER_REFERENCE_IMAGES,
  DEFAULT_IMAGE_QUALITY,
  DEFAULT_IMAGE_OUTPUT_FORMAT,
  DEFAULT_IMAGE_BACKGROUND,
  getImageModelMeta,
  getImageQualityMeta,
  getImageGenerationCost,
  compressImageFileToDataUrl,
} from '../templatesConstants';

export const CLIENT_GENERATION_TIMEOUT_MS = 140000;

export const getValidAspectRatio = (ratio) =>
  IMAGE_ASPECT_RATIOS.some((r) => r.value === ratio) ? ratio : '9:16';

export const formatElapsed = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
};

export const getLoadingPhaseLabel = (sec, isReEdit) => {
  if (sec < 4) return isReEdit ? 'Sending edit instructions...' : 'Preparing your photo...';
  if (sec < 18) return isReEdit ? 'Applying your edit...' : 'Creating your image...';
  if (sec < 40) return 'Rendering fine details & lighting...';
  if (sec < 75) return 'Still working (complex render)...';
  return 'Taking longer than usual — you can Cancel & Retry anytime';
};

/**
 * Manages conversation turns, mobile viewport tracking, photo compression,
 * AbortController timeouts/cancellations, retries, and downloads for ImageTemplateRemixModal.
 */
export function useImageTemplateRemix({ template, hiddenTemplate = null, onClose }) {
  const setShowingAuthModal = useAppStore((s) => s.setShowingAuthModal);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const showToast = useAppStore((s) => s.showToast);
  const userProfile = useAppStore((s) => s.userProfile);
  const currentUserId = userProfile?.id || null;
  const { shorts, canAfford, refresh: refreshShorts, isAdmin } = useShorts();
  const isPaidPlan = isPaidPlanUser(userProfile, isAdmin);
  const isStandaloneImageChat = !template;

  useEffect(() => {
    refreshShorts?.();
  }, [refreshShorts]);

  const [selectedModel, setSelectedModel] = useState('gemini-nano-banana-3');

  useEffect(() => {
    if (!isPaidPlan && !canUseImageModelForPlan(selectedModel, userProfile, isAdmin)) {
      setSelectedModel('gemini-nano-banana-3');
    }
  }, [isPaidPlan, userProfile, isAdmin, selectedModel]);
  const [aspectRatio, setAspectRatio] = useState(() =>
    getValidAspectRatio(template?.aspect_ratio)
  );
  const [quality, setQuality] = useState(DEFAULT_IMAGE_QUALITY);
  const [outputFormat, setOutputFormatState] = useState(DEFAULT_IMAGE_OUTPUT_FORMAT);
  const [background, setBackgroundState] = useState(DEFAULT_IMAGE_BACKGROUND);
  const [includeTemplateRef, setIncludeTemplateRef] = useState(
    Boolean(template) && template?.use_template_as_reference !== false
  );
  const [userPhotos, setUserPhotos] = useState([]);
  const [userPrompt, setUserPrompt] = useState('');
  const [turns, setTurns] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [reEditTarget, setReEditTarget] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeTurnId, setActiveTurnId] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPreparingPhotos, setIsPreparingPhotos] = useState(false);
  const [templateImgLoaded, setTemplateImgLoaded] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [showBasePrompt, setShowBasePrompt] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [savedTurnId, setSavedTurnId] = useState(null);
  const [viewportBox, setViewportBox] = useState(null);

  const fileInputRef = useRef(null);
  const chatInputRef = useRef(null);
  const threadEndRef = useRef(null);
  const backdropPointerDownRef = useRef(false);
  const composerToolbarRef = useRef(null);
  const abortControllersRef = useRef(new Map());
  const abortReasonsRef = useRef(new Map());
  const turnsRef = useRef(turns);
  const prevUserIdRef = useRef(currentUserId);
  const hasInitialScrolledRef = useRef(false);
  turnsRef.current = turns;

  const templateImageUrl = template?.image_url || template?.thumbnail_url || '';
  const adminExtraRefs = Array.isArray(template?.reference_images)
    ? template.reference_images.filter(Boolean)
    : [];
  const activeModelMeta = getImageModelMeta(selectedModel);
  const activeQualityMeta = getImageQualityMeta(quality);
  const activeCost = getImageGenerationCost(activeModelMeta.id, quality);
  const activeRatioObj =
    IMAGE_ASPECT_RATIOS.find((r) => r.value === aspectRatio) || IMAGE_ASPECT_RATIOS[0];

  const setOutputFormat = (nextFmt) => {
    setOutputFormatState(nextFmt);
    if (nextFmt === 'jpeg' && background === 'transparent') {
      setBackgroundState('opaque');
    }
  };

  const setBackground = (nextBg) => {
    setBackgroundState(nextBg);
    if (nextBg === 'transparent' && outputFormat === 'jpeg') {
      setOutputFormatState('png');
    }
  };

  const abortAllRequests = () => {
    abortControllersRef.current.forEach((ctrl, id) => {
      if (!abortReasonsRef.current.has(id)) {
        abortReasonsRef.current.set(id, 'cancelled');
      }
      try {
        ctrl.abort();
      } catch (_err) {
        // Ignore already-aborted controller
      }
    });
    abortControllersRef.current.clear();
  };

  // Reset modal state whenever a different template is opened
  useEffect(() => {
    if (!template) return;
    abortAllRequests();
    hasInitialScrolledRef.current = false;
    setSelectedModel(getImageModelMeta(template.default_model).id);
    setAspectRatio(getValidAspectRatio(template.aspect_ratio));
    setQuality(DEFAULT_IMAGE_QUALITY);
    setOutputFormatState(DEFAULT_IMAGE_OUTPUT_FORMAT);
    setBackgroundState(DEFAULT_IMAGE_BACKGROUND);
    setIncludeTemplateRef(template.use_template_as_reference !== false);
    setUserPhotos([]);
    setUserPrompt('');
    setTurns([]);
    setReEditTarget(null);
    setIsGenerating(false);
    setActiveTurnId(null);
    setElapsedSec(0);
    setIsPreparingPhotos(false);
    setTemplateImgLoaded(false);
    setOpenDropdown(null);
    setShowBasePrompt(false);
    setZoomImageUrl(null);
  }, [template]);

  useEffect(() => {
    return () => {
      abortAllRequests();
    };
  }, []);

  // Tick elapsed seconds cleanly while a generation is active
  useEffect(() => {
    if (!isGenerating) {
      setElapsedSec(0);
      return undefined;
    }
    const startedAt = Date.now();
    const timer = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [isGenerating, activeTurnId]);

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
    if (!userPrompt) {
      el.style.height = '';
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 72)}px`;
  }, [userPrompt]);

  useEffect(() => {
    if (turns.length === 0) return undefined;
    const isInitial = !hasInitialScrolledRef.current;
    hasInitialScrolledRef.current = true;
    if (isInitial) {
      const raf = requestAnimationFrame(() => {
        threadEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
      });
      return () => cancelAnimationFrame(raf);
    }
    const timer = setTimeout(() => {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 80);
    return () => clearTimeout(timer);
  }, [turns]);

  // Persist completed standalone Image Chat turns per-user in Cloudflare R2
  const persistImageChatHistory = async (nextTurns) => {
    if (!isStandaloneImageChat) return;
    try {
      const completed = (Array.isArray(nextTurns) ? nextTurns : []).filter(
        (t) => t && !t.isLoading && !t.error && typeof t.resultUrl === 'string' && !t.resultUrl.startsWith('data:')
      );
      await fetch(getApiUrl('/api/image-chat/history'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turns: completed }),
      });
    } catch (_err) {
      // Non-fatal: generated image is already stored in R2 under users/<userId>/image-chat/
    }
  };

  // Load authenticated user's own R2 Image Chat history on mount / account switch
  useEffect(() => {
    if (!isStandaloneImageChat) return undefined;

    const prevUid = prevUserIdRef.current;
    prevUserIdRef.current = currentUserId;

    // Clear previous user's turns immediately on logout or account switch
    if (prevUid && prevUid !== currentUserId) {
      hasInitialScrolledRef.current = false;
      setTurns([]);
      setReEditTarget(null);
    }

    let cancelled = false;
    setIsLoadingHistory(true);
    fetch(getApiUrl('/api/image-chat/history'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.success && Array.isArray(data.turns)) {
          setTurns((prev) => {
            const inFlight = prev.filter((t) => t.isLoading);
            return [...data.turns, ...inFlight];
          });
        } else if (!currentUserId) {
          setTurns([]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isStandaloneImageChat, currentUserId]);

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

    setIsPreparingPhotos(true);
    try {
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
    } catch {
      showToast?.('Could not read one of the selected photos.', 'error');
    } finally {
      setIsPreparingPhotos(false);
    }
  };

  const handleRemoveUserPhoto = (id) => {
    setUserPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const buildGenerationPayloadFromSnapshot = (snap) => {
    const photoUrls = (snap.userPhotos || []).map((p) => p.dataUrl);
    const modelMeta = getImageModelMeta(snap.modelId);
    const resolvedModelId = modelMeta.id;
    const isNano3 = resolvedModelId === 'gemini-nano-banana-3';
    const ratioObj = snap.ratioObj || IMAGE_ASPECT_RATIOS[0];
    const trimmedInput = snap.trimmedInput || '';
    const qLower = String(snap.quality || '').toLowerCase();
    const nb3Res = qLower === '3k' ? '3K' : (qLower === 'high' || qLower === 'xhigh' || qLower === '4k') ? '4K' : (qLower === 'medium' || qLower === '2k') ? '2K' : '1K';
    const resolvedQuality = isNano3 ? (nb3Res === '3K' ? '3k' : nb3Res === '4K' ? 'high' : nb3Res === '2K' ? 'medium' : 'low') : (snap.quality || DEFAULT_IMAGE_QUALITY);
    const resolvedFormat = isNano3 ? 'png' : (snap.outputFormat || DEFAULT_IMAGE_OUTPUT_FORMAT);
    const resolvedBackground = isNano3 ? undefined : (snap.background || DEFAULT_IMAGE_BACKGROUND);

    const advancedFields = isNano3
      ? { imageSize: nb3Res, resolution: nb3Res }
      : {
          output_format: resolvedFormat,
          ...(resolvedBackground ? { background: resolvedBackground } : {}),
        };

    if (snap.reEditTarget?.url) {
      const editRefs = [snap.reEditTarget.url, ...photoUrls].slice(0, MAX_USER_REFERENCE_IMAGES);
      const { expandedPrompt: expandedReEdit } = expandSlashPrompt(trimmedInput, {
        hasReferenceImage: true,
        referenceImageCount: editRefs.length,
        scope: 'personal',
      });
      const editInstruction = expandedReEdit
        ? `Edit Image 1 with this exact adjustment while keeping everything else in Image 1 (subject face, likeness, pose, composition, and natural consistency) intact: ${expandedReEdit}`
        : `Refine and enhance Image 1 subtly while keeping face, pose, outfit, and composition identical.`;

      return {
        model: resolvedModelId,
        prompt: editInstruction,
        aspectRatio: ratioObj.value,
        aspect_ratio: ratioObj.value,
        size: ratioObj.size,
        quality: resolvedQuality,
        ...advancedFields,
        image: editRefs[0],
        referenceImages: editRefs,
        folder: template ? 'remix' : 'image-chat',
        creditReason: template ? 'image_template_reedit' : 'image_chat_reedit',
      };
    }

    const combinedRefs = [...photoUrls];
    const hasTemplateRef = Boolean(template) && snap.includeTemplateRef && Boolean(templateImageUrl);
    if (hasTemplateRef) {
      combinedRefs.push(templateImageUrl);
    }
    for (const extra of adminExtraRefs) {
      if (combinedRefs.length >= MAX_USER_REFERENCE_IMAGES + 1) break;
      if (extra && !combinedRefs.includes(extra)) {
        combinedRefs.push(extra);
      }
    }

    const { expandedPrompt: expandedInput, matchedCommand } = expandSlashPrompt(trimmedInput, {
      hasReferenceImage: photoUrls.length > 0 || hasTemplateRef,
      referenceImageCount: photoUrls.length || (hasTemplateRef ? 1 : 0),
      scope: 'personal',
    });

    const isNanoBanana2 = String(resolvedModelId || '').includes('nano-banana');
    const isStudioSheetCommand =
      matchedCommand?.command === '/character-sheet' ||
      matchedCommand?.command === '/product-sheet';
    const finalAdvancedFields =
      !isNanoBanana2 && isStudioSheetCommand
        ? { ...advancedFields, background: 'opaque' }
        : advancedFields;

    let finalPrompt = expandedInput;
    const activeHiddenTemplate = snap.hiddenTemplate || null;
    if (template) {
      const baseTemplatePrompt =
        template?.prompt?.trim() ||
        'Recreate this trending visual aesthetic with crisp studio lighting and realistic likeness';

      finalPrompt = baseTemplatePrompt;
      if (photoUrls.length > 0 && hasTemplateRef) {
        const subjectRefLabel =
          photoUrls.length === 1
            ? 'the uploaded person/subject in Image 1'
            : `the uploaded person/subject from Images 1-${photoUrls.length}`;
        const styleRefIndex = photoUrls.length + 1;
        finalPrompt = `Keep the exact face, identity, and likeness of ${subjectRefLabel}, and recreate the style, composition, lighting, outfit mood, and visual aesthetic of the template reference in Image ${styleRefIndex}. Template creative direction: ${baseTemplatePrompt}`;
      } else if (photoUrls.length > 0) {
        finalPrompt = `Using the uploaded subject photo(s) as visual identity reference: ${baseTemplatePrompt}`;
      } else if (hasTemplateRef) {
        finalPrompt = `Using the provided template image as reference: ${baseTemplatePrompt}`;
      }

      if (trimmedInput) {
        finalPrompt += `\nUser requested changes: ${trimmedInput}`;
      }
    } else if (activeHiddenTemplate?.prompt) {
      finalPrompt = activeHiddenTemplate.prompt.trim();
      if (trimmedInput) {
        finalPrompt += `\nUser requested changes: ${trimmedInput}`;
      }
    } else if (!finalPrompt && photoUrls.length > 0) {
      finalPrompt = 'Enhance and reimagine the uploaded reference image(s) with crisp studio lighting and high detail';
    }

    if (finalPrompt && /\{\{\s*aspect_ratio\s*\}\}/i.test(finalPrompt)) {
      finalPrompt = finalPrompt.replace(/\{\{\s*aspect_ratio\s*\}\}/gi, ratioObj.value);
    }

    return {
      model: resolvedModelId,
      prompt: finalPrompt,
      aspectRatio: ratioObj.value,
      aspect_ratio: ratioObj.value,
      size: ratioObj.size,
      quality: resolvedQuality,
      ...finalAdvancedFields,
      ...(combinedRefs[0] ? { image: combinedRefs[0] } : {}),
      referenceImages: combinedRefs,
      folder: template ? 'remix' : 'image-chat',
      creditReason: template ? 'image_template_remix' : 'image_chat',
    };
  };

  const runTurnGeneration = async (snapshot, existingTurnId = null) => {
    const userProfile = useAppStore.getState().userProfile;
    if (!isSignedInUser(userProfile, isAdmin)) {
      onClose?.();
      redirectToAuthForGeneration({ returnTab: template ? 'templates' : 'image' });
      return;
    }
    const modelMeta = getImageModelMeta(snapshot.modelId);
    const resolvedCost = getImageGenerationCost(modelMeta.id, snapshot.quality);
    const qualityMeta = getImageQualityMeta(snapshot.quality);
    if (!isAdmin && !canAfford(null, resolvedCost)) {
      showToast?.(`Insufficient Coins! You need ${resolvedCost}⚡, but have ${shorts}⚡.`, 'error');
      setActiveTab?.('pricing');
      return;
    }

    const turnId = existingTurnId || `turn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const turnDisplayPrompt =
      snapshot.trimmedInput ||
      (snapshot.reEditTarget
        ? 'Refine generated image'
        : snapshot.hiddenTemplate
        ? (snapshot.hiddenTemplate.title || 'Template Remix')
        : template
        ? 'Recreate template with my photo'
        : 'Generate from reference photo');

    const turnBase = {
      id: turnId,
      userPhotos: snapshot.reEditTarget
        ? [{ id: 'reedit', dataUrl: snapshot.reEditTarget.url }, ...(snapshot.userPhotos || [])]
        : [...(snapshot.userPhotos || [])],
      prompt: turnDisplayPrompt,
      hidePromptInLightbox: Boolean(snapshot.hiddenTemplate && !snapshot.trimmedInput),
      modelLabel: '',
      modelCost: resolvedCost,
      qualityLabel: modelMeta.supportsAdvanced
        ? qualityMeta.shortLabel
        : modelMeta.id === 'gemini-nano-banana-3'
          ? (String(snapshot.quality || '').toLowerCase() === '3k' ? '3K' : ['high', 'xhigh', '4k'].includes(String(snapshot.quality || '').toLowerCase()) ? '4K' : ['medium', '2k'].includes(String(snapshot.quality || '').toLowerCase()) ? '2K' : '1K')
          : '2K',
      outputFormat: modelMeta.supportsAdvanced ? (snapshot.outputFormat || DEFAULT_IMAGE_OUTPUT_FORMAT) : 'png',
      background: modelMeta.supportsAdvanced ? (snapshot.background || DEFAULT_IMAGE_BACKGROUND) : 'auto',
      isReEdit: Boolean(snapshot.reEditTarget),
      isLoading: true,
      cancelled: false,
      resultUrl: null,
      error: null,
      snapshot,
    };

    if (existingTurnId) {
      setTurns((prev) => prev.map((t) => (t.id === existingTurnId ? turnBase : t)));
    } else {
      setTurns((prev) => [...prev, turnBase]);
    }

    const controller = new AbortController();
    abortControllersRef.current.set(turnId, controller);
    abortReasonsRef.current.delete(turnId);

    setActiveTurnId(turnId);
    setIsGenerating(true);
    try {
      useAppStore.getState().addActiveGenerationJob({
        id: turnId,
        kind: 'image',
        sourceStudio: isStandaloneImageChat ? 'image' : 'templates',
        type: 'image',
        prompt: snapshot.trimmedInput || 'AI Image',
        engine: snapshot.modelId || 'Nano Banana',
        aspectRatio: snapshot.ratioObj?.id || '1:1',
        status: 'generating',
        statusLabel: 'Generating image...',
        startedAt: Date.now(),
      });
    } catch (_) { /* ignore */ }

    const clientTimeoutId = setTimeout(() => {
      if (!abortReasonsRef.current.has(turnId)) {
        abortReasonsRef.current.set(turnId, 'timeout');
      }
      try {
        controller.abort();
      } catch (_err) {
        // Ignore abort error
      }
    }, CLIENT_GENERATION_TIMEOUT_MS);

    try {
      // Yield one frame so mobile browsers paint the animated loading state smoothly before JSON serialization
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const payload = buildGenerationPayloadFromSnapshot(snapshot);
      const resp = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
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

      const nextTurns = turnsRef.current.map((t) =>
        t.id === turnId
          ? { ...t, isLoading: false, cancelled: false, resultUrl: data.url, error: null, createdAt: t.createdAt || new Date().toISOString() }
          : t
      );
      turnsRef.current = nextTurns;
      setTurns(nextTurns);
      void persistImageChatHistory(nextTurns);
      try {
        useAppStore.getState().addUnifiedAsset({
          id: turnId,
          type: 'image',
          url: data.url,
          prompt: snapshot.trimmedInput || 'AI Image',
          engine: snapshot.modelId || 'Nano Banana',
          aspectRatio: snapshot.ratioObj?.id || '1:1',
          folder: isStandaloneImageChat ? 'image' : 'templates',
          category: isStandaloneImageChat ? 'image' : 'templates',
        });
      } catch (_) { /* ignore */ }
    } catch (err) {
      const abortReason = abortReasonsRef.current.get(turnId);
      if (abortReason === 'retrying') {
        return;
      }
      const isAbort = err?.name === 'AbortError' || Boolean(abortReason);
      const isCancelled = abortReason === 'cancelled';
      const msg = isAbort
        ? isCancelled
          ? 'Generation cancelled. Unused credits are refunded automatically.'
          : 'Request timed out after 140s. Credits are refunded automatically — tap Retry or switch model.'
        : err?.message || 'Generation failed';

      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? { ...t, isLoading: false, cancelled: isCancelled, error: msg }
            : t
        )
      );
    } finally {
      clearTimeout(clientTimeoutId);
      try {
        useAppStore.getState().removeActiveGenerationJob(turnId);
      } catch (_) { /* ignore */ }
      if (abortControllersRef.current.get(turnId) === controller) {
        abortControllersRef.current.delete(turnId);
      }
      abortReasonsRef.current.delete(turnId);
      setActiveTurnId((curr) => (curr === turnId ? null : curr));
      if (abortControllersRef.current.size === 0) {
        setIsGenerating(false);
      }
      refreshShorts?.();
    }
  };

  const handleCancelTurn = (targetTurnId) => {
    const id = targetTurnId || activeTurnId;
    if (!id) return;
    abortReasonsRef.current.set(id, 'cancelled');
    const ctrl = abortControllersRef.current.get(id);
    if (ctrl) {
      try {
        ctrl.abort();
      } catch (_err) {
        // Ignore already-aborted controller
      }
      abortControllersRef.current.delete(id);
    }
    setTurns((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          if (t.snapshot?.trimmedInput) {
            setUserPrompt((curr) => curr || t.snapshot.trimmedInput);
          }
          return {
            ...t,
            isLoading: false,
            cancelled: true,
            error: 'Generation cancelled. Unused credits are refunded automatically.',
          };
        }
        return t;
      })
    );
    setActiveTurnId(null);
    setIsGenerating(false);
    showToast?.('Generation cancelled — ready to resend', 'info');
  };

  const handleDeleteTurn = (turnId) => {
    if (abortControllersRef.current.has(turnId)) {
      abortReasonsRef.current.set(turnId, 'cancelled');
      const ctrl = abortControllersRef.current.get(turnId);
      try {
        ctrl?.abort();
      } catch (_err) {
        // Abort is best-effort; the controller is dropped below regardless
      }
      abortControllersRef.current.delete(turnId);
      if (abortControllersRef.current.size === 0) {
        setActiveTurnId(null);
        setIsGenerating(false);
      }
    }
    const nextTurns = turnsRef.current.filter((t) => t.id !== turnId);
    turnsRef.current = nextTurns;
    setTurns(nextTurns);
    void persistImageChatHistory(nextTurns);
    if (reEditTarget?.turnId === turnId) {
      setReEditTarget(null);
    }
  };

  const handleRetryTurn = async (turn) => {
    if (!turn?.snapshot) return;
    // Allow Retry even while loading: abort any active in-flight controller first
    if (abortControllersRef.current.has(turn.id)) {
      abortReasonsRef.current.set(turn.id, 'retrying');
      const ctrl = abortControllersRef.current.get(turn.id);
      try {
        ctrl?.abort();
      } catch (_err) {
        // Abort is best-effort; the controller is dropped below regardless
      }
      abortControllersRef.current.delete(turn.id);
    } else if (isGenerating && activeTurnId) {
      abortReasonsRef.current.set(activeTurnId, 'cancelled');
      const ctrl = abortControllersRef.current.get(activeTurnId);
      try {
        ctrl?.abort();
      } catch (_err) {
        // Abort is best-effort; the controller is dropped below regardless
      }
      abortControllersRef.current.delete(activeTurnId);
    }
    await runTurnGeneration(
      {
        ...turn.snapshot,
        modelId: selectedModel || turn.snapshot.modelId,
        ratioObj: activeRatioObj || turn.snapshot.ratioObj,
        quality: quality || turn.snapshot.quality,
        outputFormat: outputFormat || turn.snapshot.outputFormat,
        background: background || turn.snapshot.background,
      },
      turn.id
    );
  };

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();
    if (isGenerating || isPreparingPhotos) return;

    const trimmedInput = userPrompt.trim();
    const currentReEdit = reEditTarget;

    if (currentReEdit && !trimmedInput && userPhotos.length === 0) {
      showToast?.('Describe the minor change you want to apply to this image.', 'info');
      chatInputRef.current?.focus();
      return;
    }

    if (!currentReEdit && userPhotos.length === 0 && !includeTemplateRef && !trimmedInput) {
      showToast?.(
        hiddenTemplate || template
          ? 'Tap + Image to upload your photo, then tap Generate.'
          : 'Describe the image you want to create or upload a reference photo.',
        'info'
      );
      if (hiddenTemplate) {
        fileInputRef.current?.click();
      } else {
        chatInputRef.current?.focus();
      }
      return;
    }

    if (!isAdmin && !canAfford(null, activeCost)) {
      showToast?.(`Insufficient Coins! You need ${activeCost}⚡, but have ${shorts}⚡.`, 'error');
      setActiveTab?.('pricing');
      return;
    }

    const snapshot = {
      trimmedInput,
      userPhotos: [...userPhotos],
      modelId: activeModelMeta.id,
      ratioObj: activeRatioObj,
      quality,
      outputFormat,
      background,
      includeTemplateRef,
      hiddenTemplate: !currentReEdit && hiddenTemplate ? { ...hiddenTemplate } : null,
      reEditTarget: currentReEdit ? { ...currentReEdit } : null,
    };

    setUserPrompt('');
    setReEditTarget(null);
    setOpenDropdown(null);

    await runTurnGeneration(snapshot);
  };

  const handleDownload = async (rawUrl, turnId, preferredFormat) => {
    if (!rawUrl) return;
    setDownloadingId(turnId);
    setDownloadProgress(8);
    setSavedTurnId(null);

    let progressVal = 8;
    const progressTimer = window.setInterval(() => {
      progressVal = Math.min(94, progressVal + (progressVal < 50 ? 11 : progressVal < 80 ? 6 : 2));
      setDownloadProgress(progressVal);
    }, 180);

    const urlLower = String(rawUrl).toLowerCase();
    let ext = preferredFormat || 'png';
    if (urlLower.startsWith('data:image/gif') || urlLower.includes('.gif')) ext = 'gif';
    else if (urlLower.startsWith('data:image/webp') || urlLower.includes('.webp')) ext = 'webp';
    else if (urlLower.startsWith('data:image/jpeg') || urlLower.includes('.jpg') || urlLower.includes('.jpeg')) ext = 'jpg';
    else if (ext === 'jpeg') ext = 'jpg';

    const baseTitle = hiddenTemplate?.title || template?.title || 'zerolens-image';
    const filename = `${baseTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}.${ext}`;
    try {
      const result = await saveMediaToGallery({
        url: rawUrl.startsWith('data:') ? rawUrl : resolveUrl(rawUrl),
        filename,
        kind: 'image',
        title: baseTitle,
      });
      window.clearInterval(progressTimer);
      setDownloadProgress(100);
      if (result.status === 'cancelled') return;
      if (result.status === 'shared' || result.status === 'downloaded') {
        setSavedTurnId(turnId);
        showToast?.(result.message || 'Saved to gallery!', 'success');
        window.setTimeout(() => {
          setSavedTurnId((prev) => (prev === turnId ? null : prev));
        }, 2600);
        return;
      }
      if (result.status === 'needs_tap') {
        showToast?.(result.message || 'Ready! Tap Save once more to save to Gallery.', 'info');
        return;
      }
      throw new Error(result.message || 'Download failed');
    } catch {
      window.clearInterval(progressTimer);
      window.open(resolveUrl(rawUrl), '_blank', 'noopener,noreferrer');
    } finally {
      window.clearInterval(progressTimer);
      setDownloadingId(null);
      setDownloadProgress(0);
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

  const handleUseAsRef = (turn) => {
    if (!turn?.resultUrl) return;
    setReEditTarget(null);
    setUserPhotos((prev) => {
      if (prev.some((p) => p.dataUrl === turn.resultUrl)) return prev;
      if (prev.length >= MAX_USER_REFERENCE_IMAGES) {
        showToast?.(`Maximum ${MAX_USER_REFERENCE_IMAGES} reference images allowed.`, 'info');
        return prev;
      }
      return [
        ...prev,
        {
          id: `ref_${turn.id || Date.now()}`,
          dataUrl: turn.resultUrl,
          name: 'Reference',
        },
      ];
    });
    setTimeout(() => {
      chatInputRef.current?.focus();
    }, 60);
  };

  const handleLightboxResult = (res) => {
    if (!res?.url) return;
    const isUpscale = res.kind === 'upscale';
    const turnId = `turn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const ratioValue = res.aspect || aspectRatio || '9:16';
    const ratioMatch = IMAGE_ASPECT_RATIOS.find((r) => r.value === ratioValue) || activeRatioObj;
    const promptText = isUpscale
      ? `Upscale to ${res.resolution || '2K'}`
      : res.prompt || 'Re-edit image';
    const refPhotos = res.sourceUrl ? [{ id: 'src', dataUrl: res.sourceUrl }] : [];
    const newTurn = {
      id: turnId,
      userPhotos: refPhotos,
      prompt: promptText,
      modelLabel: res.modelLabel || 'NB2 2.1',
      modelCost: res.cost ?? 1,
      qualityLabel: res.resolution || 'Auto',
      outputFormat: 'png',
      background: 'auto',
      isReEdit: true,
      isLoading: false,
      cancelled: false,
      resultUrl: res.url,
      error: null,
      createdAt: new Date().toISOString(),
      snapshot: {
        trimmedInput: promptText,
        userPhotos: [],
        modelId: res.modelId || selectedModel,
        ratioObj: { value: ratioMatch.value, size: res.size || ratioMatch.size },
        quality: res.resolution || 'auto',
        outputFormat: 'png',
        background: 'auto',
        includeTemplateRef: false,
        reEditTarget: res.sourceUrl ? { url: res.sourceUrl, turnId } : null,
      },
    };
    const nextTurns = [...turnsRef.current, newTurn];
    turnsRef.current = nextTurns;
    setTurns(nextTurns);
    void persistImageChatHistory(nextTurns);
    setZoomImageUrl((curr) => (curr ? res.url : curr));
  };

  const handleLightboxDelete = (item) => {
    if (!item?.url) return;
    const targetTurn = turnsRef.current.find((t) => t.resultUrl === item.url);
    const completed = turnsRef.current.filter((t) => !t.isLoading && !t.error && t.resultUrl);
    const idx = completed.findIndex((t) => t.resultUrl === item.url);
    if (targetTurn) {
      handleDeleteTurn(targetTurn.id);
    }
    const remaining = completed.filter((t) => t.resultUrl !== item.url);
    if (remaining.length === 0) {
      setZoomImageUrl(null);
    } else {
      const nextTurn = remaining[Math.min(Math.max(0, idx), remaining.length - 1)];
      setZoomImageUrl(nextTurn.resultUrl);
    }
  };

  const handleClose = () => {
    abortAllRequests();
    onClose?.();
  };

  const handleTopUpShorts = () => {
    abortAllRequests();
    onClose?.();
    setActiveTab?.('pricing');
  };

  const handleClearChat = () => {
    abortAllRequests();
    turnsRef.current = [];
    setTurns([]);
    setReEditTarget(null);
    setUserPhotos([]);
    setUserPrompt('');
    setIsGenerating(false);
    setActiveTurnId(null);
    setOpenDropdown(null);
    setZoomImageUrl(null);
    if (isStandaloneImageChat) {
      fetch(getApiUrl('/api/image-chat/history'), { method: 'DELETE' }).catch(() => {});
    }
  };

  return {
    currentUserId,
    shorts,
    templateImageUrl,
    adminExtraRefs,
    activeModelMeta,
    activeQualityMeta,
    activeCost,
    selectedModel,
    setSelectedModel,
    aspectRatio,
    setAspectRatio,
    quality,
    setQuality,
    outputFormat,
    setOutputFormat,
    background,
    setBackground,
    includeTemplateRef,
    setIncludeTemplateRef,
    userPhotos,
    userPrompt,
    setUserPrompt,
    turns,
    isLoadingHistory,
    reEditTarget,
    setReEditTarget,
    isGenerating,
    activeTurnId,
    elapsedSec,
    isPreparingPhotos,
    templateImgLoaded,
    setTemplateImgLoaded,
    openDropdown,
    setOpenDropdown,
    showBasePrompt,
    setShowBasePrompt,
    zoomImageUrl,
    setZoomImageUrl,
    downloadingId,
    downloadProgress,
    savedTurnId,
    viewportBox,
    fileInputRef,
    chatInputRef,
    threadEndRef,
    backdropPointerDownRef,
    composerToolbarRef,
    handleUploadUserPhotos,
    handleRemoveUserPhoto,
    handleCancelTurn,
    handleDeleteTurn,
    handleRetryTurn,
    handleGenerate,
    handleDownload,
    handleStartReEdit,
    handleUseAsRef,
    handleLightboxResult,
    handleLightboxDelete,
    handleClose,
    handleTopUpShorts,
    handleClearChat,
  };
}
