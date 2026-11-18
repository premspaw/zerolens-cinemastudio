import { SHORTS_COST, getOmniFlashRatePerSec } from '../../../config/shortsConfig';
import { useAppStore, inferStudioFolder } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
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

export function createCinemaGalleryActions(ctxRef) {
  const handleInpaintDone = (newUrl) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const newItem = {
      id: Date.now(),
      type: 'image',
      url: newUrl,
      prompt: lightboxItem ? `${lightboxItem.prompt} (Brush Edited)` : "Brush Edited Image",
      engine: lightboxItem ? `${lightboxItem.engine} + Edit` : "Inpainted",
      aspect: lightboxItem ? lightboxItem.aspect : "16:9",
      ts: Date.now(),
      projectId: activeProjectId
    };
    
    setGallery(prev => [newItem, ...prev]);
    setLightboxItem(newItem);
    
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Brush Edit Applied! Saved to gallery.", "success");
  };

  const handleUpscale = async (item, e) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    if (e) e.stopPropagation();
    
    const showToast = useAppStore.getState().showToast;
    
    setUpscalingItems(prev => ({ ...prev, [item.id]: true }));
    
    try {
      if (item.type === 'video') {
        const durationSec = Math.max(1, Math.round(Number(item.duration) || 5));
        const creditCost = durationSec * (SHORTS_COST.video_upscale_per_second || 5);

        const spendResult = await spendShorts(userId, creditCost, 'video_upscale_1080p');
        if (!spendResult.success) {
          if (spendResult.reason === 'unauthenticated') {
            useAppStore.getState().setShowingAuthModal(true);
          } else if (spendResult.reason === 'insufficient_funds' || userCredits < creditCost) {
            if (showToast) showToast(`Insufficient Shorts! Video upscale requires ${creditCost} Shorts (${durationSec}s).`, "info");
            useAppStore.getState().setActiveTab('pricing');
          } else {
            throw new Error(spendResult.reason || 'Failed to authorize credit deduction.');
          }
          setUpscalingItems(prev => ({ ...prev, [item.id]: false }));
          return;
        }

        const tempId = `upscale_${Date.now()}`;
        const placeholderItem = {
          id: tempId,
          status: 'generating',
          loading: true,
          type: 'video',
          resolution: '1080p',
          prompt: `${item.prompt || 'Cinematic video'} [1080p HD Upscaling]`,
          engine: '1080p HD Upscaler',
          aspect: item.aspect || "16:9",
          duration: durationSec,
          ts: Date.now(),
          projectId: activeProjectId
        };

        // Insert new generating card at top of gallery immediately
        setGallery(prev => [placeholderItem, ...prev]);
        galleryContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

        if (showToast) showToast(`Compiling 1080p HD video in gallery (${durationSec}s · ${creditCost} Shorts)...`, "info");

        const payload = {
          videoUrl: item.url,
          video: item.url,
          duration: durationSec,
          aspectRatio: item.aspect || '16:9',
          resolution: '1080p',
          prompt: item.prompt || 'Cinematic video',
          userId,
          creditReason: 'video_upscale_1080p'
        };

        const resp = await fetch(getApiUrl('/api/video/upscale'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await resp.json();
        if (!resp.ok) {
          setGallery(prev => prev.filter(g => g.id !== tempId));
          throw new Error(data.error || 'Video upscale request failed.');
        }

        const upscaledUrl = data.url || data.videoUrl;
        if (upscaledUrl) {
          const newItem = {
            id: tempId,
            status: 'completed',
            loading: false,
            type: 'video',
            url: upscaledUrl,
            resolution: '1080p',
            quality: '1080p Full HD',
            prompt: `${item.prompt || 'Cinematic video'} (1080p HD Upscaled)`,
            engine: '1080p HD Upscaler',
            aspect: item.aspect || "16:9",
            duration: durationSec,
            ts: Date.now(),
            projectId: activeProjectId
          };

          setGallery(prev => prev.map(g => g.id === tempId ? newItem : g));

          if (showToast) showToast("1080p HD Upscaled video ready in gallery!", "success");
        } else {
          setGallery(prev => prev.filter(g => g.id !== tempId));
          throw new Error("Video upscale API returned no URL.");
        }
      } else {
        const spendResult = await spendShorts(userId, 2, 'image_upscale_4k');
        if (!spendResult.success) {
          if (spendResult.reason === 'unauthenticated') {
            useAppStore.getState().setShowingAuthModal(true);
          } else if (spendResult.reason === 'insufficient_funds' || userCredits < 2) {
            if (showToast) showToast("Insufficient Shorts! Redirecting to pricing...", "info");
            useAppStore.getState().setActiveTab('pricing');
          } else {
            throw new Error(spendResult.reason || 'Failed to authorize credit deduction.');
          }
          setUpscalingItems(prev => ({ ...prev, [item.id]: false }));
          return;
        }

        if (showToast) showToast("Initiating 2K refinement using Nano Banana...", "info");

        const prompt = `REFINE TO 2K: Upscale this image to high resolution. 
STRICT RULE: Maintain 100% pixel-perfect fidelity to the original subject, lighting, and composition. 
DO NOT add new objects or change the scene. Enhance only.
[Semantic Context: ${item.prompt || 'Cinematic portrait'}]`;

        const payload = {
          model: 'gemini-3.1-flash-image', // GA model name (preview name retired)
          prompt,
          aspect_ratio: item.aspect || '16:9',
          quality: '2k',
          imageSize: '2K',
          resolution: '2K',
          referenceImages: [item.url], // Pass URL directly — let backend download to escape browser CORS limitations!
          userId,
          creditReason: 'image_upscale_4k'
        };

        const resp = await fetch(getApiUrl('/api/generate-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Upscale request failed.');

        if (data.url) {
          const newItem = {
            id: Date.now(),
            type: 'image',
            url: data.url,
            prompt: `${item.prompt} (Upscaled)`,
            engine: `${item.engine} (2K)`,
            aspect: item.aspect || "16:9",
            ts: Date.now(),
            projectId: activeProjectId
          };

          // Add the new 2K upscaled image to the top of the gallery, preserving the original image
          setGallery(prev => [newItem, ...prev]);

          // Automatically focus the Lightbox Modal on the newly generated 2K upscaled image
          setLightboxItem(newItem);

          if (showToast) showToast("Image successfully upscaled to 2K!", "success");
        } else {
          throw new Error("Upscale API returned no URL.");
        }
      }
    } catch (err) {
      console.error("[Upscale Error]:", err);
      if (showToast) showToast(`Upscale failed: ${err.message}`, "error");
    } finally {
      setUpscalingItems(prev => ({ ...prev, [item.id]: false }));
    }
  };

  const handleGenerateAnglesGrid = async (item) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const showToast = useAppStore.getState().showToast;
    setLightboxItem(null); // Close lightbox
    
    setStatus('generating');
    setPollMsg('Drafting 9-Angle Grid...');
    setErrorMsg('');

    // Instant optimistic gallery placeholder (0ms feedback!)
    const tempId = `temp-angles-${Date.now()}`;
    const tempItem = {
      id: tempId,
      type: 'image',
      loading: true,
      prompt: `9-Angles Contact Sheet: ${item.prompt ? item.prompt.split('.')[0] : 'Subject'}`,
      engine: `${item.engine || 'Nano Banana 2'} (Grid)`,
      aspect: item.aspect || "16:9",
      ts: Date.now(),
      isGrid: true,
      projectId: activeProjectId
    };
    setGallery(prev => [tempItem, ...prev]);
    galleryContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const spendResult = await spendShorts(userId, 5, 'image_grid_multishot');
      if (!spendResult.success) {
        setGallery(prev => prev.filter(i => i.id !== tempId));
        if (spendResult.reason === 'unauthenticated') {
          useAppStore.getState().setShowingAuthModal(true);
        } else if (spendResult.reason === 'insufficient_funds' || userCredits < 5) {
          if (showToast) showToast("Insufficient Shorts for 9-Angle Grid! Redirecting to pricing...", "info");
          useAppStore.getState().setActiveTab('pricing');
        } else {
          throw new Error(spendResult.reason || 'Failed to authorize credit deduction.');
        }
        setStatus('idle');
        return;
      }

      if (showToast) showToast("Drafting 3x3 multi-angle grid...", "info");

      const anglesPrompt = `### 9-FRAME CINEMATIC GRID DIRECTIVE
Create a tight 3x3 contact sheet containing 9 high-end cinematic photographs. 
STRICT RULE: The grid must be a single composite image with no margins, borders, lines, overlays, watermark, text, or labels. Do not print any text, numbers, or labels (such as "PORTRAIT", "WIDE", "FRAME", etc.) on any of the images.

### SUBJECT & ENVIRONMENT CONSISTENCY:
- CHARACTER IDENTITY: The exact same character (same face, features, expression style, and clothing/wardrobe) must be featured in all frames where the character is visible.
- LOCATION & LIGHTING: All 9 frames must represent the exact same location and environmental scene setup, with consistent ambient color grading and lighting matching the provided reference image.

### THE 9 UNIQUE CAMERA SETUPS (VARIED PERSPECTIVES IN THE SAME SCENE):
- Frame 1: A close-up portrait focusing on the subject's face. Macro lens with soft background bokeh.
- Frame 2: A wide-angle shot showing the subject within the full scale of the environment.
- Frame 3: A macro details shot focusing on a texture or fabric of the outfit (no face visible).
- Frame 4: A low-angle dramatic shot looking slightly up at the subject.
- Frame 5: An overhead high-angle drone-style shot looking down at the subject.
- Frame 6: A medium shot from the waist up with natural lighting.
- Frame 7: A dramatic rim-lit near-silhouette shot highlighting the subject's edge profile.
- Frame 8: A first-person POV shot where the subject's hands or perspective is visible.
- Frame 9: A full-body shot showing the subject from head to toe.

### STYLING & NEGATIVE INSTRUCTIONS:
STRICTLY NO labels, text, banners, subtitles, grids, borders, lines, or watermark overlays on the generated image. All 9 panels must merge seamlessly into a single clean borderless grid composite.`;

      const resp = await fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-3.1-flash-image',
          prompt: anglesPrompt,
          negativePrompt: "text, watermark, logo, labels, words, overlays, numbers, subtitles, letters, borders, frames, gridlines, grid lines, dividers, lines, caption, name tags, stamps, text banners, signatures",
          aspectRatio: item.aspect || '16:9',
          size: item.aspect === '9:16' ? '1024x1792' : item.aspect === '1:1' ? '1024x1024' : '1792x1024',
          userId,
          referenceImages: [item.url],
          creditReason: 'image_grid_multishot',
          isGrid: true
        })
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Angles grid generation failed.');

      if (data.url) {
        const newItem = {
          id: Date.now(),
          type: 'image',
          url: data.url,
          prompt: `Multi-Angle 3x3 Grid: ${item.prompt ? item.prompt.split('.')[0] : 'Subject'}`,
          engine: `${item.engine || 'Nano Banana 2'} (Grid)`,
          aspect: item.aspect || "16:9",
          ts: Date.now(),
          isGrid: true,
          projectId: activeProjectId
        };

        setGallery(prev => [newItem, ...prev.filter(i => i.id !== tempId)]);
        setLightboxItem(newItem); // Open lightbox on the new grid
        if (showToast) showToast("3x3 multi-angle grid generated successfully!", "success");
      } else {
        throw new Error("Grid API returned no URL.");
      }
    } catch (err) {
      console.error("[Angles Grid Error]:", err);
      setGallery(prev => prev.filter(i => i.id !== tempId));
      if (showToast) showToast(`Angles generation failed: ${err.message}`, "error");
    } finally {
      setStatus('idle');
      setPollMsg('');
      refreshShorts();
    }
  };

  const handleDownload = async (url, type, id) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    try {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Downloading asset directly to PC...", "info");
      
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `cinema_${id || Date.now()}.${type === 'image' ? 'png' : 'mp4'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      
      if (showToast) showToast("Download complete!", "success");
    } catch (err) {
      console.error("Direct download failed, falling back to window open:", err);
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.download = `cinema_${id || Date.now()}.${type === 'image' ? 'png' : 'mp4'}`;
      a.click();
    }
  };

  const handleDeleteItem = (itemId, e) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    if (e) e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this generation?")) {
      setGallery(prev => prev.filter(item => item.id !== itemId));
      setLightboxItem(curr => (curr && curr.id === itemId ? null : curr));
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Item deleted from gallery.", "info");
    }
  };

  const handleSetFirstFrame = (url) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    setFirstFrameImage(url);
    setFirstFramePreview(url);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Set as Reference Style Guided Image!", "success");
  };

  const handleSetLastFrame = (url) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    setLastFrameImage(url);
    setLastFramePreview(url);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Set as Last Frame (LF)!", "success");
  };


  const pollSeedanceTask = async (taskId, activePrompt, activeRatio, engine, tempId = null) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    setStatus('polling');
    const engineLabel = (engine.includes('vortex') || engine.includes('wan') || engine.includes('flash-pro'))
      ? 'Flash Pro'
      : (engine.includes('2.5') || engine.includes('2-5'))
      ? 'Seedance 2.5'
      : engine.includes('fast')
      ? 'Seedance Fast'
      : engine.includes('mini')
      ? 'Seedance Mini'
      : 'Seedance 2.0';

    for (let i = 0; i < 300; i++) {
      await new Promise(r => setTimeout(r, 6000));
      const elapsed = (i + 1) * 6;
      setPollMsg(`Rendering video... (${elapsed}s)`);

      try {
        const res = await fetch(getApiUrl(`/api/seedance/status/${taskId}?userId=${userId}&aspectRatio=${activeRatio}&engine=${engine}&projectId=${activeProjectId}`));
        if (!res.ok) {
          console.warn(`[Seedance Poll HTTP ${res.status}] retrying...`);
          continue;
        }
        const json = await res.json();
        const st = json.status;

        if (st === 'completed') {
          const url = json.url || json.videoUrl || json.video_url || json.resultUrl || json.data?.url;
          if (url) {
            const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;
            const finishedItem = {
              id: tempId || `cin_${Date.now()}`,
              type: 'video',
              url: url,
              prompt: activePrompt,
              name: activePrompt?.slice(0, 30) || `${engineLabel} Video`,
              engine: engineLabel,
              aspect: activeRatio,
              aspectRatio: activeRatio,
              ts: Date.now(),
              timestamp: Date.now(),
              createdAt: Date.now(),
              status: 'completed',
              folder: 'studio',
              category: 'generation',
              projectId: targetProj
            };

            useAppStore.getState().addUnifiedAsset(finishedItem);

            setGallery(prev => {
              if (tempId && prev.some(item => item.id === tempId)) {
                return prev.map(item => item.id === tempId ? finishedItem : item);
              }
              return [finishedItem, ...prev];
            });

            try {
              useAppStore.getState().addProjectAsset({
                id: finishedItem.id,
                type: 'video',
                category: 'generation',
                url: url,
                prompt: activePrompt,
                name: activePrompt?.slice(0, 30) || `${engineLabel} Video`,
                engine: engineLabel,
                aspect: activeRatio,
                projectId: targetProj
              }, targetProj);
            } catch (_) {
              /* ignore */
            }

            setStatus('idle');
            setPollMsg('');
            refreshShorts();
            return;
          } else {
            if (tempId) {
              setGallery(prev => prev.filter(item => item.id !== tempId));
            }
            setStatus('error');
            setErrorMsg(`${engineLabel} compilation completed but video URL was empty.`);
            setPollMsg('');
            return;
          }
        }

        if (st === 'failed' || st === 'error') {
          if (tempId) {
            setGallery(prev => prev.filter(item => item.id !== tempId));
          }
          setStatus('error');
          const cleanErr = cleanErrorMessage(json.error || json.message || `${engineLabel} generation failed.`, engineLabel);
          setErrorMsg(cleanErr);
          setPollMsg('');
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
          return;
        }
      } catch (pollErr) {
        console.warn('[Seedance Poll Error]:', pollErr.message);
        continue;
      }
    }
    // After 30 minutes, don't delete or fail - the autonomous server worker will persist it
    setStatus('idle');
    setPollMsg('');
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(`${engineLabel} is rendering on cloud GPU. It will automatically populate in your gallery upon completion.`, "info");
  };

  const pollKlingTask = async (taskId, activePrompt, activeRatio, engine, tempId = null) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    setStatus('polling');
    const engineLabel = engine === 'kling-motion' ? 'Kling Motion Control' : 'Kling V3 Turbo';

    for (let i = 0; i < 120; i++) {
      await new Promise(r => setTimeout(r, 6000));
      const elapsed = (i + 1) * 6;
      setPollMsg(`Rendering video... (${elapsed}s)`);

      try {
        const res = await fetch(getApiUrl(`/api/kling/status/${taskId}?userId=${userId}&aspectRatio=${activeRatio}`));
        if (!res.ok) {
          console.warn(`[Kling Poll HTTP ${res.status}] retrying...`);
          continue;
        }
        const json = await res.json();
        const st = json.status;

        if (st === 'completed') {
          const url = json.url || json.videoUrl;
          if (url) {
            const targetProj = (activeProjectId === 'all' || !activeProjectId) ? 'default' : activeProjectId;
            const finishedItem = {
              id: tempId || Date.now(),
              type: 'video',
              url: url,
              prompt: activePrompt,
              engine: engineLabel,
              aspect: activeRatio,
              ts: Date.now(),
              projectId: targetProj
            };

            setGallery(prev => {
              if (tempId && prev.some(item => item.id === tempId)) {
                return prev.map(item => item.id === tempId ? finishedItem : item);
              }
              return [finishedItem, ...prev];
            });

            try {
              useAppStore.getState().addProjectAsset({
                id: finishedItem.id,
                type: 'video',
                category: 'generation',
                url: url,
                prompt: activePrompt,
                name: activePrompt?.slice(0, 30) || 'Cinema Video',
                engine: engineLabel,
                aspect: activeRatio,
                projectId: targetProj
              }, targetProj);
            } catch (_) {
              /* ignore */
            }

            setStatus('idle');
            setPollMsg('');
            refreshShorts();
            return;
          } else {
            if (tempId) {
              setGallery(prev => prev.filter(item => item.id !== tempId));
            }
            setStatus('error');
            setErrorMsg(`${engineLabel} compilation completed but video URL was empty.`);
            setPollMsg('');
            return;
          }
        }

        if (st === 'failed' || st === 'error') {
          if (tempId) {
            setGallery(prev => prev.filter(item => item.id !== tempId));
          }
          setStatus('error');
          const cleanErr = cleanErrorMessage(json.error || json.message || `${engineLabel} generation failed.`, engineLabel);
          setErrorMsg(cleanErr);
          setPollMsg('');
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(cleanErr, "error");
          await triggerRefund('cinematic_video_generation');
          return;
        }
      } catch (pollErr) {
        console.warn('[Kling Poll Error]:', pollErr.message);
        continue;
      }
    }
    if (tempId) {
      setGallery(prev => prev.filter(item => item.id !== tempId));
    }
    setStatus('error');
    const timeoutMsg = `${engineLabel} compilation timed out.`;
    setErrorMsg(timeoutMsg);
    setPollMsg('');
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(timeoutMsg, "error");
    await triggerRefund('cinematic_video_generation');
  };


  const handleClearGallery = () => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    if (window.confirm('Clear entire cinema gallery?')) setGallery([]);
  };


  return {
    handleInpaintDone, handleUpscale, handleGenerateAnglesGrid, handleDownload,
    handleDeleteItem, handleSetFirstFrame, handleSetLastFrame,
    pollSeedanceTask, pollKlingTask, handleClearGallery,
  };
}
