import { SHORTS_COST, getOmniFlashRatePerSec } from '../../../config/shortsConfig';
import { isVivixVideoModel } from '../../../config/vivixVideo';
import { getFilmSettings, getHappyWanSettings, getKling45Settings, getMagicSettings, getMuseSettings, isCinemaVideoEngine, isHappyWanVideoModel, isKling45PreviewModel, isMuseVideoModel } from '../../../config/cinemaVideoEngines';
import { resolveEffectiveGenerateAudio } from '../../../config/cinemaAudioPrompt';
import { useAppStore, inferStudioFolder } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';
import { compressImageToMax1024 } from '../../../services/geminiService';
import { buildSeedanceContentArray, isVideo, isAudio, resolveBlobToBase64 } from '../SeedanceEngine';
import { CAMERA_ANGLES, CAMERA_MODELS, ANGLE_NARRATIVES } from '../constants';
import {
  deduplicateGallery,
  cleanErrorMessage,
  LOADING_MESSAGES,
  ENGINES,
  IMAGE_ENGINES,
  STYLE_OPTIONS,
  CAMERA_MOVEMENTS,
  LENS_MODELS,
  CAMERA_OPTICS,
} from '../cinemaConstants';
import { generateCinemaEngine } from './cinemaEngineGenerate';

export function createCinemaMainGenerator(ctxRef) {
  const handleGenerate = async (overridePrompt, overrideEngine, overrideOptions = {}) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, generateMusic, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    if (!ensureSignedInOrRedirect({ userProfile, returnTab: 'cinematic-studio' })) {
      return;
    }

    if (isSubmittingRef.current) return;
    if (isMaxConcurrentReached) {
      useAppStore.getState().showToast?.(`Maximum concurrent generation limit reached (${maxConcurrent} jobs). Please wait for an active job to complete.`, 'warning');
      return;
    }

    const resolvedEngine = overrideEngine || activeEngine;
    if (isCinemaVideoEngine(resolvedEngine) && (overrideEngine || activeTab === 'video') && !overrideOptions.task) {
      const prompt = (overridePrompt ?? textareaRef?.current?.value ?? promptText ?? '').trim();
      // Each engine normalises its own duration/resolution range: MAYA 5/10/15s,
      // Magic 720p≤15s / 1080p≤30s, HappyWan 1–45s at 480p/720p/1080p.
      const requestedSettings = {
        duration: overrideOptions.duration ?? duration,
        resolution: overrideOptions.resolution ?? resolution,
        aspectRatio: overrideOptions.aspectRatio ?? aspectRatio,
      };
      const resolvedGenerateAudio = overrideOptions.generateAudio !== undefined ? Boolean(overrideOptions.generateAudio) : Boolean(generateAudio);
      const resolvedGenerateMusic = overrideOptions.generateMusic !== undefined ? Boolean(overrideOptions.generateMusic) : Boolean(generateMusic);
      const settings = isKling45PreviewModel(resolvedEngine)
        ? { ...getKling45Settings(requestedSettings), generateAudio: true, generateMusic: resolvedGenerateMusic }
        : isMuseVideoModel(resolvedEngine)
          ? { ...getMuseSettings(requestedSettings), generateAudio: resolvedGenerateAudio, generateMusic: resolvedGenerateMusic }
          : isVivixVideoModel(resolvedEngine)
            ? { ...getFilmSettings({ ...ctxRef.current.filmSettings, ...overrideOptions }), generateAudio: resolvedGenerateAudio, generateMusic: resolvedGenerateMusic }
            : isHappyWanVideoModel(resolvedEngine)
              ? { ...getHappyWanSettings(requestedSettings), generateAudio: resolvedGenerateAudio, generateMusic: resolvedGenerateMusic }
              : { ...getMagicSettings(requestedSettings), generateAudio: resolvedGenerateAudio, generateMusic: resolvedGenerateMusic };
      return generateCinemaEngine(ctxRef.current, resolvedEngine, prompt, {
        ...settings, creditCost: ctxRef.current.getRequiredCredits(resolvedEngine), ...overrideOptions,
      });
    }

    if (overrideOptions?.task === 'edit' || panelTab === 'remix') {
      if (isMuseVideoModel(resolvedEngine)) {
        const targetSource = overrideOptions?.sourceVideo || motionRefVideo || motionRefVideoPreview;
        const editVideoUrl = typeof targetSource === 'string'
          ? targetSource
          : (targetSource?.url || targetSource?.videoUrl || targetSource?.data || '');
        const editPrompt = (overrideOptions?.prompt ?? overridePrompt ?? textareaRef?.current?.value ?? promptText ?? '').trim();
        const museSettings = getMuseSettings({
          duration: overrideOptions?.duration ?? duration,
          resolution: '720p',
          aspectRatio: overrideOptions?.aspectRatio ?? aspectRatio,
        });
        console.log('[CinematicStudio] Muse 2.0 Edit detected — routing to /api/muse-video/edit (Higgsfield meta/muse-video-2.0/edit)');
        return generateCinemaEngine(ctxRef.current, resolvedEngine, editPrompt, {
          ...museSettings,
          mode: 'edit',
          editVideoUrl,
          image_urls: (overrideOptions?.images || []).filter(Boolean),
          creditCost: ctxRef.current.getRequiredCredits(resolvedEngine),
        });
      }
      console.log('[CinematicStudio] Video edit task detected — delegating generation to handleOmniEditGenerate');
      return handleOmniEditGenerate(overrideOptions);
    }

    // Seamlessly route to handleExtensionGenerate if video extension mode is active
    const activeExtensionSource = overrideOptions?.extensionSourceVideo 
      || overrideOptions?.sourceVideo 
      || extensionSourceVideo 
      || useAppStore.getState().extensionSourceVideo;

    if (activeExtensionSource && panelTab !== 'remix' && overrideOptions?.task !== 'edit') {
      console.log('[CinematicStudio] Video extension source detected — delegating generation to handleExtensionGenerate');
      const domVal = textareaRef?.current?.value;
      const basePrompt = overridePrompt
        ? overridePrompt.trim()
        : (domVal !== undefined && domVal !== '')
          ? domVal.trim()
          : (extensionPrompt || promptText || '').trim();
      return handleExtensionGenerate({
        sourceVideo: activeExtensionSource,
        prompt: basePrompt,
        duration: overrideOptions?.duration || extensionDuration || useAppStore.getState().extensionDuration,
        images: overrideOptions?.omniMultiImages || overrideOptions?.reference_image_urls || overrideOptions?.images || []
      });
    }

    if (isMaxConcurrentReached) {
      const showToast = useAppStore.getState().showToast;
      const msg = `Maximum concurrent job limit reached (${maxConcurrent} active). Please wait for a video to complete.`;
      if (showToast) showToast(msg, "warning");
      else alert(msg);
      return;
    }

    // Read current value from DOM textarea or override to bypass any debounced state lag
    const domVal = textareaRef?.current?.value?.trim();
    const resolvedPrompt = overridePrompt
      ? overridePrompt.trim()
      : (domVal !== undefined && domVal !== '')
        ? domVal
        : ((resolvedEngine === 'omni' || resolvedEngine === 'omni-flash' || resolvedEngine === 'omni-flash-1.2' || resolvedEngine === 'omni-flash-1.1' || resolvedEngine === 'gemini-omni-1.2-flash' || resolvedEngine === 'gemini-omni-1.2-flash-preview' || resolvedEngine === 'gemini-omni-1.1-flash' || resolvedEngine === 'gemini-omni-1.1-flash-preview') ? omniPromptText.trim() : promptText.trim());

    const effectiveHasInput = Boolean(resolvedPrompt || hasInput || activeFirstFramePreview || hasRefBoardMedia);
    if (!effectiveHasInput) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Please type prompt text, upload a frame, or tag reference elements before generating.", "error");
      return;
    }

    if (userCredits < requiredCredits) {
      const errText = `Insufficient Coins credits: Requires ${requiredCredits}⚡, but you currently have ${userCredits}⚡.`;
      setErrorMsg(errText);
      const showToast = useAppStore.getState().showToast;
      if (showToast) {
        showToast(errText, "error", {
          label: "⚡ Top Up Credits",
          onClick: () => {
            const setTab = useAppStore.getState().setActiveTab;
            if (setTab) setTab('pricing');
          }
        });
      }
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    // Release the submit lock after 8s so a 2nd concurrent job can be queued while this one
    // keeps polling. Concurrency stays capped by activeJobsCount >= maxConcurrent.
    const submitLockTimer = setTimeout(() => {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }, 8000);
    setStatus('generating');
    setErrorMsg('');
    setPollMsg('');

    // Use resolvedPrompt from SidePanel or DOM textarea
    const basePrompt = resolvedPrompt;
    const activeRatio = overrideOptions?.aspectRatio !== undefined ? overrideOptions.aspectRatio : aspectRatio;

    // Identify all active reference tags using getTaggedRefItems
    const taggedItems = getTaggedRefItems(basePrompt);
    const compiledPrompt = getCompiledPrompt();

    const identity_images = taggedItems.map(item => item.imageUrl).filter(Boolean);
    const identity_gcs_uris = taggedItems.map(item => ({ name: item.name, uri: item.imageUrl }));

    // Instant optimistic gallery placeholder update (0ms latency, eliminates loading card delay/flash!)
    const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;
    const activeVarCount = (activeTab === 'image' || resolvedEngine.startsWith('veo-3.1') || resolvedEngine === 'omni' || resolvedEngine === 'omni-flash' || resolvedEngine === 'omni-flash-1.2' || resolvedEngine === 'omni-flash-1.1' || resolvedEngine === 'gemini-omni-1.2-flash' || resolvedEngine === 'gemini-omni-1.2-flash-preview' || resolvedEngine === 'gemini-omni-1.1-flash' || resolvedEngine === 'gemini-omni-1.1-flash-preview') ? variationCount : 1;
    const tempItems = Array.from({ length: activeVarCount }).map((_, idx) => ({
      id: `temp-${activeTab}-${Date.now()}-${idx}`,
      type: activeTab === 'image' ? 'image' : 'video',
      loading: true,
      prompt: compiledPrompt || basePrompt,
      aspect: activeRatio,
      ts: Date.now() + (activeVarCount - idx),
      projectId: targetProj
    }));
    setGallery(prev => [...tempItems, ...prev]);
    galleryContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

    const singleCost = overrideOptions?.creditCost || getRequiredCredits(resolvedEngine, overrideOptions);

    try {
      // Deduct credits for each variation separately to prevent double-charging and match backend verification
      try {
        const spendPromises = Array.from({ length: activeVarCount }).map(() =>
          spendShorts(userId, singleCost, activeTab === 'image' ? 'cinematic_image_generation' : 'cinematic_video_generation')
        );
        const spendResults = await Promise.all(spendPromises);
        if (spendResults.some(r => !r.success)) {
          throw new Error('Failed to authorize credit deduction.');
        }
      } catch (err) {
        setGallery(prev => prev.filter(item => !tempItems.some(t => t.id === item.id)));
        setStatus('error');
        const errText = err.message || 'Insufficient credit balance.';
        setErrorMsg(errText);
        const showToast = useAppStore.getState().showToast;
        if (showToast) {
          showToast(errText, "error", {
            label: "⚡ Top Up Credits",
            onClick: () => {
              const setTab = useAppStore.getState().setActiveTab;
              if (setTab) setTab('pricing');
            }
          });
        }
        return;
      }

      // Retain the prompt in the text box so the user can easily tweak and re-generate!

      if (activeTab === 'image') {
        try {
          const isGptModel = activeEngine.startsWith('gpt-image') || activeEngine.includes('sunburst') || activeEngine.includes('flare');
          let finalSize = '1024x1024';
          if (activeRatio === '16:9') finalSize = isGptModel ? '1536x1024' : '1792x1024';
          else if (activeRatio === '9:16') finalSize = isGptModel ? '1024x1536' : '1024x1792';

          const finalPrompt = compiledPrompt;

          const reqRefImages = [];
          if (firstFrameImage) {
            const resolvedFirst = await resolveBlobToBase64(firstFrameImage);
            if (resolvedFirst) reqRefImages.push(resolvedFirst);
          }
          for (const img of identity_images) {
            const resolvedImg = await resolveBlobToBase64(img);
            if (resolvedImg && !reqRefImages.includes(resolvedImg)) reqRefImages.push(resolvedImg);
          }

          const engineLabel = IMAGE_ENGINES.find(e => e.id === activeEngine)?.label || 'Nano Banana 2';

          if (variationCount > 1) {
            setPollMsg(`Developing ${variationCount} variations...`);
          }

          console.log(`[CinematicStudio] Generating ${variationCount} image variations...`);

          // Execute generations in parallel
          const promises = Array.from({ length: variationCount }).map(async (_, idx) => {
            const tempId = tempItems[idx].id;
            const seedVal = Math.floor(Math.random() * 1000000);
            const tweakedPrompt = `${finalPrompt} [seed: ${seedVal}]`;

            const resVal = resolution === '480p' ? 'SD' : resolution === '720p' ? '1K' : resolution === '1080p' ? '2K' : '4K';
            const qualityVal = resolution === '4k' ? 'max' : resolution === '1080p' ? 'xhigh' : resolution === '720p' ? 'high' : 'medium';

            const _adminTrialOn = localStorage.getItem('useAdminTrialApiKey') === 'true';
            const _adminKey = localStorage.getItem('adminTrialApiKey') || '';
            const _imgHeaders = { 'Content-Type': 'application/json' };
            if (_adminTrialOn && _adminKey) _imgHeaders['x-admin-trial-key'] = _adminKey;

            try {
              const resp = await fetch(getApiUrl('/api/generate-image'), {
                method: 'POST',
                headers: _imgHeaders,
                body: JSON.stringify({
                  model: activeEngine,
                  prompt: tweakedPrompt,
                  size: finalSize,
                  aspectRatio: activeRatio,
                  imageSize: resVal,
                  resolution: resVal,
                  quality: qualityVal,
                  userId,
                  projectId: activeProjectId,
                  referenceImages: reqRefImages,
                  creditReason: 'cinematic_image_generation'
                })
              });

              const data = await resp.json();
              if (!resp.ok) throw new Error(data.error || `Image variation ${idx + 1} failed.`);
              if (!data.url) throw new Error(`Variation ${idx + 1} returned no URL.`);

              // Replace placeholder in gallery immediately
              const finishedItem = {
                id: tempId,
                type: 'image',
                url: data.url,
                prompt: finalPrompt,
                engine: engineLabel,
                aspect: activeRatio,
                ts: Date.now(),
                projectId: targetProj
              };
              setGallery(prev => prev.map(item => item.id === tempId ? finishedItem : item));
              try {
                useAppStore.getState().addProjectAsset({
                  id: finishedItem.id,
                  type: 'image',
                  category: 'generation',
                  url: data.url,
                  prompt: finalPrompt,
                  name: finalPrompt?.slice(0, 30) || 'Cinema Image',
                  engine: engineLabel,
                  aspect: activeRatio,
                  projectId: targetProj
                }, targetProj);
              } catch (_) {
                /* ignore */
              }
              return data.url;
            } catch (err) {
              // Remove the placeholder if this variation failed
              setGallery(prev => prev.filter(item => item.id !== tempId));
              throw err;
            }
          });

          await Promise.all(promises);
          
          setStatus('idle');
          setPollMsg('');
          refreshShorts();
        } catch (err) {
          setStatus('error');
          setPollMsg('');
          const label = IMAGE_ENGINES.find(e => e.id === activeEngine)?.label || 'Nano Banana 2';
          const cleanErr = cleanErrorMessage(err.message || `${label} engine failed.`, label);
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_image_generation');
        }
        return;
      }

      if (resolvedEngine !== 'seedace' && resolvedEngine !== 'seedance-fast' && resolvedEngine !== 'seedance-mini' && resolvedEngine !== 'seedance-2.5' && resolvedEngine !== 'vortex-3.0' && !resolvedEngine.includes('vortex') && resolvedEngine !== 'kling/v3-turbo-image-to-video' && resolvedEngine !== 'kling-motion' && resolvedEngine !== 'omni-motion' && resolvedEngine !== 'motion-easy' && resolvedEngine !== 'remix-motion-transfer') {
        const isOmniEngine = resolvedEngine === 'omni' || resolvedEngine === 'omni-flash' || resolvedEngine === 'omni-flash-1.2' || resolvedEngine === 'omni-flash-1.1' || resolvedEngine === 'gemini-omni-1.2-flash' || resolvedEngine === 'gemini-omni-1.2-flash-preview' || resolvedEngine === 'gemini-omni-1.1-flash' || resolvedEngine === 'gemini-omni-1.1-flash-preview';
        try {
          let targetModel = resolvedEngine;
          let engineLabel = ENGINES.find(e => e.id === resolvedEngine)?.label || (isOmniEngine ? 'Omni Flash 1.2' : 'Veo 3.1');
          
          if (isOmniEngine) {
            targetModel = 'gemini-omni-1.2-flash';
            engineLabel = 'Omni Flash 1.2';
          }

          const activeDuration = overrideOptions?.duration !== undefined ? overrideOptions.duration : duration;
          const activeResolution = overrideOptions?.resolution !== undefined ? overrideOptions.resolution : resolution;
          const currentRatio = overrideOptions?.aspectRatio !== undefined ? overrideOptions.aspectRatio : activeRatio;

          const isMultiReference = overrideOptions?.multiReferenceMode === true || panelTab === 'omni-multi';
          const rawPrimary = isMultiReference ? null : (overrideOptions?.firstFrame || (isOmniEngine ? (omniFirstFrameImage || firstFrameImage) : (firstFrameImage || omniFirstFrameImage)));
          const rawSecondary = isMultiReference ? null : (overrideOptions?.lastFrame || (isOmniEngine ? (omniLastFrameImage || lastFrameImage) : (lastFrameImage || omniLastFrameImage)));
          const primaryImg = await resolveBlobToBase64(rawPrimary);
          const secondaryImg = await resolveBlobToBase64(rawSecondary);

          // Resolve all Omni multi-reference images & videos from Refboard, SidePanel slots & Multi-asset drawers
          const rawMultiSlotSource = overrideOptions?.multiImageSlots || (overrideOptions?.omniMultiImages || omniMultiImages || [])
            .map((url, slot) => url ? { slot, tag: `@image${slot + 1}`, url } : null)
            .filter(Boolean);
          const resolvedMultiImageSlots = await Promise.all(
            rawMultiSlotSource.map(async (slotItem) => {
              if (!slotItem) return null;
              const slotIdx = (typeof slotItem === 'object' && Number.isInteger(slotItem.slot)) ? slotItem.slot : 0;
              const rawUrl = typeof slotItem === 'string' ? slotItem : (slotItem.url || slotItem.imageUrl || slotItem.data);
              if (!rawUrl) return null;
              const resolvedUrl = await resolveBlobToBase64(rawUrl);
              return resolvedUrl ? { slot: slotIdx, tag: slotItem.tag || `@image${slotIdx + 1}`, url: resolvedUrl } : null;
            })
          ).then(arr => arr.filter(Boolean));

          const rawOmniImgs = [
            ...resolvedMultiImageSlots.map(s => s.url),
            ...(overrideOptions?.reference_image_urls || []),
            ...(overrideOptions?.omniRefImages || omniRefImages || []).filter(Boolean),
            ...(overrideOptions?.omniMultiImages || []).filter(Boolean),
            ...identity_images
          ];
          const resolvedOmniImgs = Array.from(new Set((await Promise.all(rawOmniImgs.map(img => resolveBlobToBase64(img)))).filter(Boolean)));

          const rawOmniVids = [
            ...(overrideOptions?.reference_video_urls || []),
            ...(overrideOptions?.omniRefVideoPreview ? [{ url: overrideOptions.omniRefVideoPreview, duration: omniRefVideoDuration }] : (omniRefVideoPreview ? [{ url: omniRefVideoPreview, duration: omniRefVideoDuration }] : [])),
            ...(overrideOptions?.omniMultiVideos || []).filter(Boolean),
            ...taggedItems.filter(item => isVideo(item))
          ];
          const resolvedOmniVids = (await Promise.all(rawOmniVids.map(async (vid) => {
            const url = typeof vid === 'string' ? vid : (vid.url || vid.imageUrl || vid.data);
            const resolvedUrl = await resolveBlobToBase64(url);
            return resolvedUrl ? { url: resolvedUrl, duration: vid.duration || 10 } : null;
          }))).filter(Boolean);

          const resolvedOmniAuds = (await Promise.all(
            [...(overrideOptions?.reference_audio_urls || []), ...taggedItems.filter(item => isAudio(item))].map(async (aud) => {
              const url = typeof aud === 'string' ? aud : (aud.url || aud.imageUrl || aud.data);
              const resolvedUrl = await resolveBlobToBase64(url);
              return resolvedUrl ? { url: resolvedUrl } : null;
            })
          )).filter(Boolean);

          if (variationCount > 1) {
            setPollMsg(`Rendering ${variationCount} video variations...`);
          }

          console.log(`[CinematicStudio] Generating ${variationCount} video variations with ${resolvedEngine}...`);

          // Execute generations in parallel
          const promises = Array.from({ length: variationCount }).map(async (_, idx) => {
            const tempId = tempItems[idx].id;
            const seedVal = Math.floor(Math.random() * 1000000);
            const tweakedPrompt = `${compiledPrompt} [seed: ${seedVal}]`;

            const _veoAdminOn = localStorage.getItem('useAdminTrialApiKey') === 'true';
            const _veoAdminKey = localStorage.getItem('adminTrialApiKey') || '';
            const _veoHeaders = { 'Content-Type': 'application/json' };
            if (_veoAdminOn && _veoAdminKey) _veoHeaders['x-admin-trial-key'] = _veoAdminKey;

            try {
              const endpointUrl = isOmniEngine ? '/api/omni-i2v' : '/api/veo-i2v';
              const resp = await fetch(getApiUrl(endpointUrl), {
                method: 'POST',
                headers: _veoHeaders,
                body: JSON.stringify({
                  prompt: tweakedPrompt,
                  motionPrompt: tweakedPrompt,
                  image: primaryImg || undefined,
                  firstFrame: primaryImg || undefined,
                  firstFrameImage: primaryImg || undefined,
                  lastFrame: secondaryImg || undefined,
                  lastFrameImage: secondaryImg || undefined,
                  imageEnd: secondaryImg || undefined,
                  duration: activeDuration,
                  aspectRatio: currentRatio,
                  resolution: activeResolution,
                  model: targetModel,
                  identity_images: resolvedOmniImgs,
                  identity_gcs_uris,
                  referenceImages: resolvedOmniImgs,
                  ref_images: resolvedMultiImageSlots.length > 0 ? resolvedMultiImageSlots : resolvedOmniImgs.map(url => ({ url })),
                  refImages: resolvedOmniImgs,
                  multiImageSlots: resolvedMultiImageSlots,
                  multiReferenceMode: isMultiReference,
                  omniMultiImages: resolvedMultiImageSlots.map(s => s.url),
                  ref_videos: resolvedOmniVids,
                  refVideos: resolvedOmniVids,
                  multiVideoSlots: overrideOptions?.multiVideoSlots || overrideOptions?.omniMultiVideos || omniMultiVideos,
                  omniMultiVideos: overrideOptions?.multiVideoSlots || overrideOptions?.omniMultiVideos || omniMultiVideos,
                  refVideo: resolvedOmniVids[0]?.url || undefined,
                  ref_audios: resolvedOmniAuds,
                  task: (primaryImg && secondaryImg) ? 'reference_to_video' : ((resolvedMultiImageSlots.length > 0 || resolvedOmniImgs.length > 0 || resolvedOmniVids.length > 0) ? 'reference_to_video' : (omniTask || 'image_to_video')),
                  userId,
                  projectId: activeProjectId,
                  generateAudio: resolveEffectiveGenerateAudio({ generateAudio, generateMusic }),
                  generateMusic: Boolean(generateMusic),
                  creditCost: singleCost,
                  creditReason: 'cinematic_video_generation'
                })
              });

              if (!resp.ok) {
                const errText = await resp.text();
                let parsedError = `Video variation ${idx + 1} failed (${resp.status})`;
                try {
                  const parsed = JSON.parse(errText);
                  if (parsed.error) parsedError = parsed.error;
                } catch (_) {
                  // Ignore non-JSON text body error
                }
                throw new Error(parsedError);
              }

              const data = await resp.json();
              if (!data.videoUrl) throw new Error(`Variation ${idx + 1} returned no videoUrl.`);

              // Replace placeholder in gallery immediately
              const finishedItem = {
                id: tempId,
                type: 'video',
                url: data.videoUrl,
                prompt: compiledPrompt,
                engine: isOmniEngine ? 'Omni' : engineLabel,
                aspect: currentRatio,
                ts: Date.now(),
                projectId: targetProj
              };
              setGallery(prev => prev.map(item => item.id === tempId ? finishedItem : item));
              try {
                useAppStore.getState().addProjectAsset({
                  id: finishedItem.id,
                  type: 'video',
                  category: 'generation',
                  url: data.videoUrl,
                  prompt: compiledPrompt,
                  name: compiledPrompt?.slice(0, 30) || 'Cinema Video',
                  engine: isOmniEngine ? 'Omni' : engineLabel,
                  aspect: currentRatio,
                  projectId: targetProj
                }, targetProj);
              } catch (_) {
                /* ignore */
              }
              return data.videoUrl;
            } catch (err) {
              // Remove the placeholder if this variation failed
              setGallery(prev => prev.filter(item => item.id !== tempId));
              throw err;
            }
          });

          await Promise.all(promises);

          setStatus('idle');
          setPollMsg('');
          refreshShorts();
        } catch (err) {
          setStatus('error');
          setPollMsg('');
          const label = ENGINES.find(e => e.id === resolvedEngine)?.label || (isOmniEngine ? 'Omni' : 'Veo 3.1');
          let cleanErr = err.message || `${label} engine failed.`;
          const isPolicyViolation = cleanErr.includes('Responsible AI') || 
                                    cleanErr.includes('violates Google') || 
                                    cleanErr.includes('content_blocked') || 
                                    cleanErr.includes('policy') || 
                                    cleanErr.includes('Policy') || 
                                    cleanErr.includes('prohibited') || 
                                    cleanErr.includes('prominent individuals') || 
                                    cleanErr.includes('recognizable');

          if (isPolicyViolation) {
            cleanErr = "Google's Responsible AI policy blocked this prompt or reference media (detected recognizable persons or prohibited content). Your credits have been automatically refunded.";
          }
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) {
            if (isPolicyViolation) {
              showToast(cleanErr, "policy", {
                label: "Use Seedance 2.5",
                onClick: () => {
                  setActiveEngine('seedance-2.5');
                }
              });
            } else {
              showToast(cleanErr, "error");
            }
          }
          try {
            window.dispatchEvent(new CustomEvent('zerolens_reset_cooldown'));
          } catch (_err) {
            /* ignore */
          }
          await triggerRefund('cinematic_video_generation');
        }
      } else if (resolvedEngine === 'seedance-fast' || resolvedEngine === 'seedace' || resolvedEngine === 'seedance-mini' || resolvedEngine === 'seedance-2.5' || resolvedEngine === 'vortex-3.0' || resolvedEngine.includes('vortex')) {
        const tempId = tempItems[0].id;
        try {
          if (variationCount > 1) {
            const showToast = useAppStore.getState().showToast;
            if (showToast) showToast(`${resolvedEngine.includes('vortex') ? 'Flash Pro' : 'Seedance'} supports 1 variation per request natively. Processing 1.`, "info");
          }

          const isMultiRefMode = overrideOptions?.multiReferenceMode === true || overrideOptions?.isMultiRef === true;
          const rawStart = isMultiRefMode ? null : (overrideOptions?.firstFrame || firstFrameImage || omniFirstFrameImage);
          const rawEnd = isMultiRefMode ? null : (overrideOptions?.lastFrame || lastFrameImage || omniLastFrameImage);

          const isVortex = resolvedEngine === 'vortex-3.0' || resolvedEngine.includes('vortex');
          const modelParam = isVortex
            ? (rawStart ? 'alibaba/wan-3.0/image-to-video' : 'alibaba/wan-3.0/text-to-video')
            : resolvedEngine === 'seedance-2.5'
            ? (overrideOptions?.model || 'bytedance/seedance-2-5')
            : resolvedEngine === 'seedance-fast'
            ? 'dreamina-seedance-2-0-fast-260128'
            : resolvedEngine === 'seedance-mini'
            ? 'bytedance/seedance-2-mini'
            : 'dreamina-seedance-2-0-260128';

          const [resolvedStart, resolvedEnd] = await Promise.all([
            rawStart ? resolveBlobToBase64(rawStart) : null,
            rawEnd ? resolveBlobToBase64(rawEnd) : null
          ]);

          const rawRefImgs = [
            ...(overrideOptions?.reference_image_urls || []),
            ...(seedanceRefs?.ref_images || []),
            ...(overrideOptions?.omniRefImages || omniRefImages || []).filter(Boolean),
            ...taggedItems.filter(item => !isVideo(item) && !isAudio(item)).map(item => item.imageUrl || item.url || item.data)
          ];
          const resolvedRefImgs = Array.from(new Set((await Promise.all(rawRefImgs.map(img => resolveBlobToBase64(img)))).filter(Boolean)));

          const rawRefVids = [
            ...(overrideOptions?.reference_video_urls || []),
            ...(seedanceRefs?.ref_videos || []),
            ...(omniRefVideoPreview ? [omniRefVideoPreview] : []),
            ...taggedItems.filter(item => isVideo(item)).map(item => item.imageUrl || item.url || item.data)
          ];
          const resolvedRefVids = Array.from(new Set((await Promise.all(rawRefVids.map(vid => resolveBlobToBase64(vid)))).filter(Boolean)));

          const rawRefAuds = [
            ...(overrideOptions?.reference_audio_urls || []),
            ...(seedanceRefs?.ref_audios || []),
            ...taggedItems.filter(item => isAudio(item)).map(item => item.imageUrl || item.url || item.data)
          ];
          const resolvedRefAuds = Array.from(new Set((await Promise.all(rawRefAuds.map(aud => resolveBlobToBase64(aud)))).filter(Boolean)));

          const seedanceContentArray = overrideOptions?.seedanceContentArray || buildSeedanceContentArray(
            compiledPrompt,
            taggedItems,
            resolvedStart,
            resolvedEnd,
            { ref_images: resolvedRefImgs, ref_videos: resolvedRefVids, ref_audios: resolvedRefAuds }
          );
          const reqDuration = overrideOptions?.duration !== undefined ? overrideOptions.duration : duration;
          const reqResolution = overrideOptions?.resolution !== undefined ? overrideOptions.resolution : resolution;
          const reqAspectRatio = overrideOptions?.aspectRatio !== undefined ? overrideOptions.aspectRatio : activeRatio;

          const resp = await fetch(getApiUrl('/api/seedance/generate'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              engine: resolvedEngine,
              model: modelParam,
              seedanceContentArray,
              firstFrame: resolvedStart || undefined,
              lastFrame: resolvedEnd || undefined,
              reference_image_urls: resolvedRefImgs,
              reference_video_urls: resolvedRefVids,
              reference_audio_urls: resolvedRefAuds,
              duration: reqDuration,
              aspectRatio: reqAspectRatio,
              resolution: reqResolution,
              userId,
              projectId: activeProjectId,
              generateAudio: resolveEffectiveGenerateAudio({ generateAudio, generateMusic }),
              generateMusic: Boolean(generateMusic),
              provider: localStorage.getItem('cs_seedance_provider') || 'topview',
              isMultiRef: Boolean(overrideOptions?.isMultiRef || overrideOptions?.multiReferenceMode),
              creditCost: singleCost,
              creditReason: 'cinematic_video_generation',
              omniMultiImages: overrideOptions?.omniMultiImages || omniMultiImages,
              multiRefEngine: overrideOptions?.multiRefEngine || (resolvedEngine.includes('vortex') ? 'vortex-3.0' : undefined)
            })
          });

          const json = await resp.json();
          if (!resp.ok) throw new Error(json.error || 'Seedance task initialization failed.');

          // If backend completed synchronously (e.g. Higgsfield withPolling: true)
          if (json.status === 'completed' && (json.videoUrl || json.url)) {
            const finalUrl = json.videoUrl || json.url;
            const finishedSeedance = {
              id: json.requestId || `gen_${Date.now()}`,
              type: 'video',
              url: finalUrl,
              prompt: basePrompt,
              engine: json.engine || activeEngine,
              aspectRatio: activeRatio,
              aspect: activeRatio,
              ts: Date.now(),
              timestamp: Date.now(),
              projectId: targetProj
            };
            setGallery(prev => [
              finishedSeedance,
              ...prev.filter(item => item.id !== tempId)
            ]);
            try {
              useAppStore.getState().addProjectAsset({
                type: 'video',
                category: 'generation',
                url: finalUrl,
                prompt: basePrompt,
                name: basePrompt?.slice(0, 30) || 'Cinema Video',
                engine: json.engine || activeEngine,
                aspect: activeRatio,
                projectId: targetProj
              }, targetProj);
            } catch (_) {
              /* ignore */
            }
            setStatus('idle');
            const showToast = useAppStore.getState().showToast;
            if (showToast) {
              const engName = (json.engine?.includes('vortex') || activeEngine?.includes('vortex')) ? 'Flash Pro' : 'Seedance 2.5';
              showToast(`${engName} video generated successfully!`, "success");
            }
            return;
          }

          const taskId = json.requestId;
          if (!taskId) throw new Error('No task ID returned from backend.');

          await pollSeedanceTask(taskId, basePrompt, activeRatio, json.engine || activeEngine, tempId);
        } catch (err) {
          // Remove the placeholder on failure
          setGallery(prev => prev.filter(item => item.id !== tempId));
          setStatus('error');
          const label = ENGINES.find(e => e.id === activeEngine)?.label || 'Seedance';
          const cleanErr = cleanErrorMessage(err.message || `${label} engine failed.`, label);
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
        } finally {
          setStatus(prev => (prev === 'generating' || prev === 'polling' ? 'idle' : prev));
          setPollMsg('');
        }
      } else if (resolvedEngine === 'omni-motion' || resolvedEngine === 'motion-easy') {
        const tempId = tempItems[0].id;
        try {
          const rawInputUrl = overrideOptions?.image || overrideOptions?.input_url || motionSubjectImage || motionSubjectPreview || firstFrameImage;
          const rawVideoUrl = overrideOptions?.refVideo || overrideOptions?.video_url || motionRefVideo || motionRefVideoPreview || omniRefVideoPreview;

          const [resolvedInputUrl, resolvedVideoUrl] = await Promise.all([
            rawInputUrl ? resolveBlobToBase64(rawInputUrl) : null,
            rawVideoUrl ? resolveBlobToBase64(rawVideoUrl) : null
          ]);

          if (!resolvedInputUrl || !resolvedVideoUrl) {
            throw new Error("Motion Control Easy requires both a Subject Reference Image and a 10s Motion Reference Video.");
          }

          const reqDuration = 10; // Fixed 10s for Motion Control Easy
          const reqMode = overrideOptions?.resolution || overrideOptions?.mode || motionMode || '720p';
          const validRes = (reqMode === 'pro' || reqMode === '1080p') ? '1080p' : '720p';
          const reqAspectRatio = overrideOptions?.aspectRatio !== undefined ? overrideOptions.aspectRatio : activeRatio;

          setPollMsg("Synthesizing Motion Control Easy (10s Transfer)...");

          const baseMotionFaceDirective = "Motion control: Retarget the exact motion and choreography from the driving video. The subject's exact face, facial structure, features, eyes, and identity must strictly match the attached subject image with 100% facial preservation and character consistency.";
          const finalMotionPrompt = compiledPrompt?.trim()
            ? (compiledPrompt.includes("facial structure") || compiledPrompt.includes("exact face") 
                ? compiledPrompt 
                : `${baseMotionFaceDirective} ${compiledPrompt}`)
            : baseMotionFaceDirective;

          const resp = await fetch(getApiUrl('/api/omni-i2v'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              image: resolvedInputUrl,
              firstFrame: resolvedInputUrl,
              refVideo: resolvedVideoUrl,
              ref_videos: [resolvedVideoUrl],
              task: 'motion_control',
              prompt: finalMotionPrompt,
              motionPrompt: finalMotionPrompt,
              duration: reqDuration,
              resolution: validRes,
              aspectRatio: reqAspectRatio,
              generateAudio: resolveEffectiveGenerateAudio({ generateAudio, generateMusic }),
              generateMusic: Boolean(generateMusic),
              model: 'gemini-omni-1.2-flash',
              userId,
              projectId: activeProjectId,
              creditCost: singleCost,
              creditReason: 'cinematic_motion_control'
            })
          });

          if (!resp.ok) {
            const errText = await resp.text();
            let parsedError = `Motion Control failed (${resp.status})`;
            try {
              const parsed = JSON.parse(errText);
              if (parsed.error) parsedError = parsed.error;
            } catch (_err) {
              /* ignore parse error */
            }
            throw new Error(parsedError);
          }

          const data = await resp.json();
          const finalUrl = data.videoUrl || data.url;
          if (!finalUrl) throw new Error('Motion Control returned no video URL.');

          const finishedMotionItem = {
            id: tempId,
            type: 'video',
            url: finalUrl,
            prompt: finalMotionPrompt,
            engine: 'Motion Control Easy',
            aspectRatio: reqAspectRatio,
            aspect: reqAspectRatio,
            duration: 10,
            ts: Date.now(),
            timestamp: Date.now(),
            projectId: activeProjectId
          };

          setGallery(prev => prev.map(item => item.id === tempId ? finishedMotionItem : item));
          try {
            useAppStore.getState().addProjectAsset({
              id: finishedMotionItem.id,
              type: 'video',
              category: 'generation',
              url: finalUrl,
              prompt: finishedMotionItem.prompt,
              name: 'Motion Control Easy (10s)',
              engine: 'Motion Control Easy',
              aspect: reqAspectRatio,
              projectId: activeProjectId
            }, activeProjectId);
          } catch (_err) {
            /* ignore */
          }

          setStatus('idle');
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast("Motion Control Easy video generated successfully!", "success");
          return;
        } catch (err) {
          setGallery(prev => prev.filter(item => item.id !== tempId));
          setStatus('error');
          const cleanErr = cleanErrorMessage(err.message || 'Motion Control Easy failed.');
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
        } finally {
          setStatus(prev => (prev === 'generating' || prev === 'polling' ? 'idle' : prev));
          setPollMsg('');
        }
      } else if (resolvedEngine === 'kling-motion') {
        const tempId = tempItems[0].id;
        try {
          const rawInputUrl = overrideOptions?.image || overrideOptions?.input_url || motionSubjectImage || motionSubjectPreview || firstFrameImage;
          const rawVideoUrl = overrideOptions?.refVideo || overrideOptions?.video_url || motionRefVideo || motionRefVideoPreview || omniRefVideoPreview;

          const [resolvedInputUrl, resolvedVideoUrl] = await Promise.all([
            rawInputUrl ? resolveBlobToBase64(rawInputUrl) : null,
            rawVideoUrl ? resolveBlobToBase64(rawVideoUrl) : null
          ]);

          if (!resolvedInputUrl || !resolvedVideoUrl) {
            throw new Error("Kling Motion Control requires both a Subject Image and a Motion Reference Video.");
          }

          const klingMode = (motionMode === 'pro' || motionMode === '1080p' || resolution === '1080p') ? '1080p' : '720p';
          const klingDuration = Math.max(3, Math.min(30, Math.round(Number(motionRefVideoDuration) || duration || 5)));

          setPollMsg("Creating Kling Motion Control Task...");

          const resp = await fetch(getApiUrl('/api/video/kling-motion'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              input_url: resolvedInputUrl,
              video_url: resolvedVideoUrl,
              prompt: compiledPrompt || "No distortion, the character's movements are consistent with the video.",
              mode: klingMode,
              character_orientation: characterOrientation || 'video',
              duration: klingDuration,
              aspectRatio: activeRatio,
              userId,
              creditCost: singleCost,
              creditReason: `kling_motion_${klingMode}`
            })
          });

          if (!resp.ok) {
            const errJson = await resp.json().catch(() => ({}));
            throw new Error(errJson.error || 'Failed to submit Kling Motion Control task.');
          }

          const data = await resp.json();
          const taskId = data.requestId;
          if (!taskId) throw new Error('No task ID returned for Kling Motion Control.');

          await pollKlingTask(taskId, compiledPrompt || 'Kling Motion Control', activeRatio, 'kling-motion', tempId);
        } catch (err) {
          setGallery(prev => prev.filter(item => item.id !== tempId));
          setStatus('error');
          const cleanErr = cleanErrorMessage(err.message || 'Kling Motion Control failed.');
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
        } finally {
          setStatus(prev => (prev === 'generating' || prev === 'polling' ? 'idle' : prev));
          setPollMsg('');
        }
      } else if (resolvedEngine === 'remix-motion-transfer') {
        const tempId = tempItems[0].id;
        try {
          const rawVid = overrideOptions?.video_url || motionRefVideo || motionRefVideoPreview || omniRefVideoPreview;
          const rawImgs = overrideOptions?.image_urls || (motionSubjectImage ? [motionSubjectImage] : [motionSubjectPreview]);

          const [resolvedVid, resolvedImgs] = await Promise.all([
            rawVid ? resolveBlobToBase64(rawVid) : null,
            Promise.all((rawImgs || []).filter(Boolean).map(img => resolveBlobToBase64(img)))
          ]);

          if (!resolvedVid || resolvedImgs.length === 0) {
            throw new Error("Remix Motion Transfer requires a Source Motion Video and at least 1 Reference Image.");
          }

          const resp = await fetch(getApiUrl('/api/remix/motion-transfer'), {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'x-user-id': userId || 'anon'
            },
            body: JSON.stringify({
              prompt: compiledPrompt || overridePrompt || '',
              video_url: resolvedVid,
              image_urls: resolvedImgs.filter(Boolean),
              resolution: overrideOptions?.resolution || resolution || '720p',
              userId,
              creditCost: singleCost
            })
          });

          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || 'Remix Motion Transfer failed.');

          let finalUrl = data.videoUrl || data.originalUrl;
          if (!finalUrl && data.requestId) {
            setStatus('polling');
            for (let i = 0; i < 200; i++) {
              await new Promise(r => setTimeout(r, 4500));
              const elapsed = Math.round((i + 1) * 4.5);
              setPollMsg(`Synthesizing Motion Transfer... (${elapsed}s)`);
              try {
                const sResp = await fetch(getApiUrl(`/api/remix/status/${data.requestId}`));
                if (!sResp.ok) continue;
                const sData = await sResp.json();
                if (sData.status === 'completed') {
                  finalUrl = sData.videoUrl || sData.url;
                  break;
                }
                if (sData.status === 'failed' || sData.status === 'nsfw') {
                  throw new Error(sData.error || 'Motion Transfer failed.');
                }
              } catch (pollErr) {
                if (pollErr.message && (pollErr.message.includes('failed') || pollErr.message.includes('Safety') || pollErr.message.includes('policy'))) {
                  throw pollErr;
                }
              }
            }
          }

          if (!finalUrl) throw new Error(data.error || 'No video URL returned from Remix Engine.');

          setGallery(prev => prev.map(item => item.id === tempId ? {
            ...item,
            loading: false,
            status: 'completed',
            url: finalUrl
          } : item));

          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast("Genjutsu Motion Transfer video rendered!", "success");
        } catch (err) {
          setGallery(prev => prev.filter(item => item.id !== tempId));
          setStatus('error');
          const cleanErr = cleanErrorMessage(err.message || 'Remix Motion Transfer failed.');
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
        } finally {
          setStatus(prev => (prev === 'generating' || prev === 'polling' ? 'idle' : prev));
          setPollMsg('');
        }
      } else if (resolvedEngine === 'kling/v3-turbo-image-to-video') {
        const tempId = tempItems[0].id;
        try {
          if (variationCount > 1) {
            const showToast = useAppStore.getState().showToast;
            if (showToast) showToast("Kling currently supports 1 variation per request. Processing 1.", "info");
          }

          const rawStart = firstFrameImage || omniFirstFrameImage;
          const rawEnd = lastFrameImage || omniLastFrameImage;
          const [resolvedStart, resolvedEnd] = await Promise.all([
            rawStart ? resolveBlobToBase64(rawStart) : null,
            rawEnd ? resolveBlobToBase64(rawEnd) : null
          ]);

          const resp = await fetch(getApiUrl('/api/kling/generate'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: 'kling/v3-turbo-image-to-video',
              prompt: compiledPrompt,
              firstFrame: resolvedStart || undefined,
              lastFrame: resolvedEnd || undefined,
              duration,
              resolution,
              userId,
              creditCost: singleCost,
              creditReason: 'cinematic_video_generation'
            })
          });

          const json = await resp.json();
          if (!resp.ok) throw new Error(json.error || 'Kling task initialization failed.');

          const taskId = json.requestId;
          if (!taskId) throw new Error('No task ID returned from backend.');

          await pollKlingTask(taskId, compiledPrompt, activeRatio, activeEngine, tempId);
        } catch (err) {
          setGallery(prev => prev.filter(item => item.id !== tempId));
          setStatus('error');
          const cleanErr = cleanErrorMessage(err.message || 'Kling engine failed.');
          setErrorMsg(cleanErr);
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
        } finally {
          setStatus(prev => (prev === 'generating' || prev === 'polling' ? 'idle' : prev));
          setPollMsg('');
        }
      }
    } finally {
      clearTimeout(submitLockTimer);
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };


  return { handleGenerate };
}
