import { SHORTS_COST, getOmniFlashRatePerSec } from '../../../config/shortsConfig';
import { useAppStore, inferStudioFolder } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';
import { compressImageToMax1024 } from '../../../services/geminiService';
import { buildSeedanceContentArray, isVideo, isAudio, resolveBlobToBase64 } from '../SeedanceEngine';
import { CAMERA_ANGLES, CAMERA_MODELS, ANGLE_NARRATIVES } from '../constants';
import { applyCinemaAudioPreferences, resolveEffectiveGenerateAudio } from '../../../config/cinemaAudioPrompt';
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

export function createCinemaPromptAndExtensionActions(ctxRef) {
  const getCompiledPrompt = () => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, generateMusic, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const isOmniEngine = activeEngine === 'omni' || activeEngine === 'omni-flash' || activeEngine === 'omni-flash-1.2' || activeEngine === 'omni-flash-1.1' || activeEngine === 'gemini-omni-1.2-flash' || activeEngine === 'gemini-omni-1.2-flash-preview' || activeEngine === 'gemini-omni-1.1-flash' || activeEngine === 'gemini-omni-1.1-flash-preview';
    const domVal = textareaRef?.current?.value;
    let basePrompt = (domVal !== undefined && domVal !== '') ? domVal.trim() : (isOmniEngine ? omniPromptText.trim() : promptText.trim());
    const firstPreview = isOmniEngine ? omniFirstFramePreview : firstFramePreview;
    
    if (!useCameraSettings) {
      return activeTab === 'video'
        ? applyCinemaAudioPreferences(basePrompt, { generateAudio, generateMusic })
        : basePrompt;
    }

    if (!basePrompt && firstPreview) {
      const selectedAngle = CAMERA_ANGLES.find(a => a.id === angle);
      const angleLabel = selectedAngle ? selectedAngle.label : 'selected';
      basePrompt = `Change the reference image to ${angleLabel} camera angle, only angle need to change, rest all the same.`;
    }
    if (!basePrompt) return '';

    // Identify all active reference tags using getTaggedRefItems
    const taggedItems = getTaggedRefItems(basePrompt);
    let compiledPrompt = basePrompt;
    
    // Append Selected Camera Movement naturally to the main video generation prompt (only for video)
    if (activeTab === 'video' && cameraMovement && cameraMovement !== 'none') {
      const selectedMove = CAMERA_MOVEMENTS.find(m => m.value === cameraMovement);
      if (selectedMove) {
        compiledPrompt = `${compiledPrompt}. Camera Movement: ${selectedMove.label} (${selectedMove.desc}).`;
      }
    }

    // Append selected Perspective/Angle
    const selectedAngle = CAMERA_ANGLES.find(a => a.id === angle);
    if (selectedAngle) {
      if (activeTab === 'image') {
        compiledPrompt = `${compiledPrompt}. Perspective: ${selectedAngle.label} framing.`;
      } else {
        const spatialDirective = ANGLE_NARRATIVES[angle] || '';
        compiledPrompt = `${compiledPrompt}. Perspective: ${selectedAngle.label} framing${spatialDirective ? ', ' + spatialDirective : ''}.`;
      }
    }

    // Append Camera System & Lens Glass Model / Custom Consumer Prompts
    const selectedCam = CAMERA_MODELS.find(c => c.id === camera);
    const selectedGlass = LENS_MODELS.find(l => l.id === lensModel) || LENS_MODELS[0];
    if (selectedCam) {
      if (isConsumerCam) {
        let consumerPrompt = '';
        if (camera === 'iphone') {
          if (activeTab === 'image' && imageStyle === 'photorealistic') {
            consumerPrompt = 'raw shot on iPhone, 100% natural mobile camera photography, everyday natural lighting, ultra-realistic details with natural skin texture, visible open pores and fine skin details, raw ultra realistic, normal camera photography style, no cinematic lighting, no cinematic effects';
          } else {
            consumerPrompt = 'raw shot on iPhone, raw candid mobile photography, captured on iPhone 15 Pro, ultra-realistic details, everyday natural lighting, mobile camera look, raw ultra realistic';
          }
        } else if (camera === 'gopro') {
          consumerPrompt = 'GoPro footage, raw wide-angle GoPro action camera footage, high distortion fisheye view, action-cam POV aesthetic, raw ultra realistic';
        } else if (camera === 'vhs') {
          consumerPrompt = 'vintage VHS camcorder footage, raw lo-fi magnetic tape VHS home video, retro camcorder aesthetic, nostalgic scanlines, chromatic aberration, raw ultra realistic retro footage';
        } else if (camera === 'disposable') {
          consumerPrompt = 'raw shot on disposable camera, vintage flash snapshot look, plastic lens distortion, chromatic aberration, high noise, raw ultra realistic snapshot';
        }
        compiledPrompt = `${compiledPrompt}. Captured on ${selectedCam.label}. Aesthetic: ${consumerPrompt}.`;
      } else {
        const glassDesc = selectedGlass ? `, equipped with ${selectedGlass.label} glass optics (${selectedGlass.aesthetic})` : '';
        if (activeTab === 'image') {
          compiledPrompt = `${compiledPrompt}. Captured on ${selectedCam.label}${glassDesc} using a ${lens} focal length for maximum photographic fidelity.`;
        } else {
          let lensDesc = `using a ${lens} focal length`;
          compiledPrompt = `${compiledPrompt}. Captured on ${selectedCam.label}${glassDesc} ${lensDesc} for maximum photographic fidelity.`;
        }
      }
    }

    // Append starting and ending frame guidance instructions naturally (for video)
    if (activeTab === 'video') {
      const primaryImg = isOmniEngine ? omniFirstFrameImage : firstFrameImage;
      const secondaryImg = isOmniEngine ? omniLastFrameImage : lastFrameImage;
      if (primaryImg && secondaryImg) {
        compiledPrompt = `${compiledPrompt}. Animation Flow: Interpolate seamlessly, starting exactly from the visual composition of the first frame image and morphing naturally to terminate precisely on the last frame image composition.`;
      } else if (primaryImg) {
        compiledPrompt = `${compiledPrompt}. Animation Flow: Begin the shot starting from the visual layout and details of the first frame image, animating it forward dynamically with realistic movement.`;
      } else if (secondaryImg) {
        compiledPrompt = `${compiledPrompt}. Animation Flow: Animate the camera and scene naturally to terminate exactly on the composition and framing of the last frame image.`;
      }

      compiledPrompt = applyCinemaAudioPreferences(compiledPrompt, {
        generateAudio,
        generateMusic,
      });
    }

    // Append Style Preset (for image)
    if (activeTab === 'image') {
      const stylePreset = STYLE_OPTIONS.find(s => s.value === imageStyle);
      if (stylePreset) {
        if (imageStyle === 'photorealistic' && camera === 'iphone') {
          compiledPrompt = `${compiledPrompt}. Style: Photorealistic (Hyper-detailed normal camera mobile shot, 100% natural, everyday lighting, no cinematic effects, ultra-realistic skin texture with open pores, 8k).`;
        } else {
          compiledPrompt = `${compiledPrompt}. Style: ${stylePreset.label} (${stylePreset.desc}).`;
        }
      }
    }

    // Reference alignment directives at the very end
    if (taggedItems.length > 0) {
      const roleLabels = {
        character: 'character',
        character_sheet: 'character',
        location: 'location',
        prop: 'prop',
        wardrobe: 'wardrobe',
      };
      const imageTags = new Map();
      let imageIndex = 0;
      const directives = taggedItems.map((item) => {
        imageIndex += 1;
        const url = item.imageUrl || item.url || item.data;
        const name = String(item.name || '').trim();
        const tag = name ? `@${name.replace(/[^\p{L}\p{N}_-]+/gu, '_')}` : `@image${imageIndex}`;
        if (url) imageTags.set(url, tag);
        const role = roleLabels[item.category] || 'reference image';
        return name ? `${role} "${name}" (${tag})` : `${tag} (${role})`;
      }).join('\n');
      compiledPrompt = `${compiledPrompt}\n\n[REFERENCE ALIGNMENT DIRECTIVES]\n${directives}`;
      
      const hasCharacter = taggedItems.some(item => item.category === 'character');
      if (hasCharacter) {
        if (activeTab === 'image' && imageStyle === 'photorealistic' && camera === 'iphone') {
          compiledPrompt = `${compiledPrompt}\n\n[FACE SYMMETRY DIRECTIVE]\nMake the face 100% symmetrical, matching the exact facial structure and features of the attached character reference image, ensuring 100% natural look with realistic skin pores and textures, no artificial cinematic smoothing or airbrushing.`;
        } else {
          compiledPrompt = `${compiledPrompt}\n\n[FACE SYMMETRY DIRECTIVE]\nMake the face 100% symmetrical, matching the exact facial structure and features of the attached character reference image.`;
        }
      }
    }

    // [DISABLED] Auto-include Mood/Style reference alignment directive if present and not already tagged
    // Users complained it forces mood references when they only want character references.
    /*
    const moodRef = mergedBoard.moods?.[0];
    if (moodRef?.imageUrl) {
      const isAlreadyTagged = taggedItems.some(item => item.id === moodRef.id);
      if (!isAlreadyTagged) {
        if (activeTab === 'image' && imageStyle === 'photorealistic' && camera === 'iphone') {
          compiledPrompt = `${compiledPrompt}\n\n[STYLE REFERENCE DIRECTIVE]\nMatch the overall aesthetic, color grading, lighting, composition style, and mood of the attached style reference image, ensuring it looks like a normal camera snapshot without cinematic enhancements.`;
        } else {
          compiledPrompt = `${compiledPrompt}\n\n[STYLE REFERENCE DIRECTIVE]\nMatch the overall aesthetic, color grading, lighting, composition style, and mood of the attached style reference image.`;
        }
      }
    }
    */

    return compiledPrompt;
  };

  const getCompiledPayload = () => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, generateMusic, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const domVal = textareaRef?.current?.value;
    const basePrompt = (domVal !== undefined && domVal !== '') ? domVal.trim() : promptText.trim();
    const activeRatio = aspectRatio;
    const taggedItems = getTaggedRefItems(basePrompt);
    const compiled = getCompiledPrompt();
    const resVal = resolution === '480p' ? 'SD' : resolution === '720p' ? '1K' : resolution === '1080p' ? '2K' : '4K';

    if (activeTab === 'image') {
      const isGptModel = activeEngine.startsWith('gpt-image') || activeEngine.includes('sunburst') || activeEngine.includes('flare');
      let finalSize = '1024x1024';
      if (activeRatio === '16:9') finalSize = isGptModel ? '1536x1024' : '1792x1024';
      else if (activeRatio === '9:16') finalSize = isGptModel ? '1024x1536' : '1024x1792';

      const reqRefImages = [];
      if (firstFrameImage) {
        reqRefImages.push(firstFrameImage);
      }
      taggedItems.forEach(item => {
        const url = item.imageUrl || item.url || item.data;
        if (url && !reqRefImages.includes(url)) {
          reqRefImages.push(url);
        }
      });

      return {
        model: activeEngine,
        prompt: compiled,
        size: finalSize,
        aspectRatio: activeRatio,
        imageSize: resVal,
        resolution: resVal,
        userId,
        referenceImages: reqRefImages
      };
    } else {
      if (activeEngine === 'kling-motion') {
        const subImg = motionSubjectImage || motionSubjectPreview || firstFrameImage;
        const refVid = motionRefVideo || motionRefVideoPreview || omniRefVideoPreview;
        return {
          model: 'kling-3.0/motion-control',
          prompt: compiled || "No distortion, the character's movements are consistent with the video.",
          input_urls: subImg ? [subImg] : [],
          video_urls: refVid ? [refVid] : [],
          mode: motionMode || '720p',
          character_orientation: characterOrientation || 'video',
          duration: motionRefVideoDuration || duration || 5,
          aspectRatio: activeRatio,
          userId
        };
      }

      if (activeEngine === 'kling/v3-turbo-image-to-video') {
        return {
          model: 'kling/v3-turbo-image-to-video',
          prompt: compiled,
          firstFrame: firstFrameImage || omniFirstFrameImage || undefined,
          lastFrame: lastFrameImage || omniLastFrameImage || undefined,
          duration,
          resolution,
          userId
        };
      }

      if (activeEngine === 'seedance-fast' || activeEngine === 'seedace' || activeEngine === 'seedance-mini' || activeEngine === 'seedance-2.5' || activeEngine === 'vortex-3.0' || activeEngine.includes('vortex')) {
        const isVortex = activeEngine === 'vortex-3.0' || activeEngine.includes('vortex');
        const modelId = isVortex
          ? (activeFirstFramePreview || firstFrameImage || omniFirstFrameImage ? 'alibaba/wan-3.0/image-to-video' : 'alibaba/wan-3.0/text-to-video')
          : activeEngine === 'seedance-2.5'
          ? 'bytedance/seedance-2-5'
          : activeEngine === 'seedance-fast'
          ? 'bytedance/seedance-2-fast'
          : activeEngine === 'seedance-mini'
          ? 'bytedance/seedance-2-mini'
          : 'bytedance/seedance-2';

        const rawRefImgs = [
          ...(seedanceRefs?.ref_images || []),
          ...(omniRefImages || []).filter(Boolean),
          ...taggedItems.filter(item => !isVideo(item) && !isAudio(item)).map(item => item.imageUrl || item.url || item.data)
        ];
        const rawRefVids = [
          ...(seedanceRefs?.ref_videos || []),
          ...(omniRefVideoPreview ? [omniRefVideoPreview] : []),
          ...taggedItems.filter(item => isVideo(item)).map(item => item.imageUrl || item.url || item.data)
        ];
        const rawRefAuds = [
          ...(seedanceRefs?.ref_audios || []),
          ...taggedItems.filter(item => isAudio(item)).map(item => item.imageUrl || item.url || item.data)
        ];

        const seedanceContentArray = buildSeedanceContentArray(
          compiled,
          taggedItems,
          firstFrameImage || omniFirstFrameImage,
          lastFrameImage || omniLastFrameImage,
          { ref_images: rawRefImgs, ref_videos: rawRefVids, ref_audios: rawRefAuds }
        );

        return {
          engine: activeEngine,
          model: modelId,
          seedanceContentArray,
          firstFrame: firstFrameImage || omniFirstFrameImage || undefined,
          lastFrame: lastFrameImage || omniLastFrameImage || undefined,
          reference_image_urls: rawRefImgs,
          reference_video_urls: rawRefVids,
          reference_audio_urls: rawRefAuds,
          duration,
          aspectRatio: activeRatio,
          resolution,
          userId,
          generateAudio: resolveEffectiveGenerateAudio({ generateAudio, generateMusic }),
          generateMusic: Boolean(generateMusic)
        };
      }

      let targetModel = activeEngine;
      if (activeEngine === 'omni' || activeEngine === 'omni-flash' || activeEngine === 'omni-flash-1.2' || activeEngine === 'omni-flash-1.1' || activeEngine === 'gemini-omni-1.2-flash' || activeEngine === 'gemini-omni-1.2-flash-preview' || activeEngine === 'gemini-omni-1.1-flash' || activeEngine === 'gemini-omni-1.1-flash-preview') targetModel = 'gemini-omni-1.2-flash';

      const identity_images = taggedItems.map(item => item.imageUrl).filter(Boolean);
      const identity_gcs_uris = taggedItems.map(item => ({ name: item.name, uri: item.imageUrl }));

      return {
        image: firstFrameImage || omniFirstFrameImage || undefined,
        firstFrameImage: firstFrameImage || omniFirstFrameImage || undefined,
        lastFrameImage: lastFrameImage || omniLastFrameImage || undefined,
        imageEnd: lastFrameImage || omniLastFrameImage || undefined,
        motionPrompt: compiled,
        duration,
        aspectRatio: activeRatio,
        model: targetModel,
        identity_images,
        identity_gcs_uris,
        referenceImages: identity_images,
        ref_images: taggedItems.map(item => ({ url: item.imageUrl || item.url || item.data || item })),
        ref_videos: [
          ...(omniRefVideoPreview ? [{ url: omniRefVideoPreview, duration: omniRefVideoDuration }] : []),
          ...taggedItems.filter(item => isVideo(item)).map(item => ({ url: item.imageUrl || item.url || item.data || item }))
        ],
        refVideo: omniRefVideoPreview || undefined,
        ref_audios: taggedItems.filter(item => isAudio(item)).map(item => ({ url: item.imageUrl || item.url || item.data || item })),
        task: omniTask,
        generateAudio: resolveEffectiveGenerateAudio({ generateAudio, generateMusic }),
        generateMusic: Boolean(generateMusic)
      };
    }
  };

  const handleCopyText = (text, type) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, generateMusic, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    navigator.clipboard.writeText(text);
    const showToast = useAppStore.getState().showToast;
    if (type === 'prompt') {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
      if (showToast) showToast("Compiled prompt copied to clipboard!", "success");
    } else {
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 2000);
      if (showToast) showToast("Full API payload JSON copied!", "success");
    }
  };

  /* ─── GENERATE ───────────────────────────────────────────── */

  // Extend an existing video clip with Omni 1.1 Flash
  const handleExtendVideo = (item) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, generateMusic, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    if (!item) return;
    setExtensionSourceVideo(item);
    setPanelTab('omni-multi');
    setShowSidePanel(true);
    const showToast = useAppStore.getState().showToast;
    if (showToast) {
      showToast("Loaded clip into Video Extension Panel (+4s / +8s)", "info");
    }
  };

  // Omni Flash Video Extension Handler (+4s = 20⚡, +8s = 40⚡)
  const handleExtensionGenerate = async (overrideOpts = {}) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, generateMusic, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const targetSource = overrideOpts?.sourceVideo || extensionSourceVideo;
    if (!targetSource) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Please select a source video to extend.", "error");
      return;
    }

    const rawVideo = typeof targetSource === 'string'
      ? targetSource
      : (targetSource?.url || targetSource?.videoUrl || targetSource?.data || targetSource?.imageUrl);

    if (!rawVideo) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Source video URL not found.", "error");
      return;
    }

    const resolvedVideoSrc = resolveUrl(rawVideo);

    if (!ensureSignedInOrRedirect({ userProfile, returnTab: 'cinematic-studio' })) return;
    const durSec = Number(overrideOpts?.duration || extensionDuration) || 4;
    const requiredCredits = getOmniFlashRatePerSec(overrideOpts?.resolution || resolution || '720p') * durSec;
    if (userCredits < requiredCredits) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) {
        showToast(`Insufficient credits. Extension requires ${requiredCredits}⚡.`, "error", {
          label: "⚡ Top Up Credits",
          onClick: () => {
            const setTab = useAppStore.getState().setActiveTab;
            if (setTab) setTab('pricing');
          }
        });
      }
      return;
    }

    setIsSubmitting(true);
    isSubmittingRef.current = true;
    const extLockTimer = setTimeout(() => {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }, 8000);
    setStatus('generating');
    setPollMsg(`Extending video by +${durSec}s with Omni Flash...`);

    const finalPrompt = (overrideOpts?.prompt !== undefined ? overrideOpts.prompt : (extensionPrompt || promptText || ''))?.trim();
    const targetAspect = targetSource?.aspect || targetSource?.aspectRatio || aspectRatio || '16:9';
    const tempId = `temp-extension-${Date.now()}`;
    const tempItem = {
      id: tempId,
      type: 'video',
      loading: true,
      engine: 'Omni Flash 1.2',
      duration: durSec,
      prompt: finalPrompt ? `Extension (+${durSec}s): ${finalPrompt}` : `Extension (+${durSec}s) Continuous Scene`,
      aspect: targetAspect,
      ts: Date.now(),
      projectId: activeProjectId
    };
    setGallery(prev => [tempItem, ...prev]);
    galleryContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

    const abortController = new AbortController();
    const fetchTimeoutId = setTimeout(() => abortController.abort(), 330000);
    try {
      const spendResult = await spendShorts(userId, requiredCredits, 'omni_video_extension');
      if (!spendResult?.success) {
        throw new Error('Failed to authorize credit deduction.');
      }

      let cleanVideoUrl = rawVideo || resolvedVideoSrc;
      if (typeof cleanVideoUrl === 'string' && cleanVideoUrl.includes('proxy-image?url=')) {
        const match = cleanVideoUrl.match(/[?&]url=([^&]+)/);
        if (match) cleanVideoUrl = decodeURIComponent(match[1]);
      }
      const resolvedVideo = await resolveBlobToBase64(cleanVideoUrl);
      if (!resolvedVideo) {
        throw new Error('Failed to resolve source video file for extension.');
      }

      const rawImgs = overrideOpts?.images || [];
      const resolvedOmniImgs = (await Promise.all(
        (rawImgs || []).filter(Boolean).map(img => resolveBlobToBase64(resolveUrl(img)))
      )).filter(Boolean);

      const reqHeaders = { 'Content-Type': 'application/json' };
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (accessToken) reqHeaders.Authorization = `Bearer ${accessToken}`;
      } catch (_) {
        // Ignore optional session read failures
      }

      const effSfx = overrideOpts?.generateAudio !== undefined ? Boolean(overrideOpts.generateAudio) : Boolean(generateAudio);
      const effMusic = overrideOpts?.generateMusic !== undefined ? Boolean(overrideOpts.generateMusic) : Boolean(generateMusic);
      const payloadPrompt = applyCinemaAudioPreferences(finalPrompt, {
        generateAudio: effSfx,
        generateMusic: effMusic,
      });

      const resp = await fetch(getApiUrl('/api/omni-i2v'), {
        method: 'POST',
        headers: reqHeaders,
        signal: abortController.signal,
        body: JSON.stringify({
          video: resolvedVideo,
          task: 'extend',
          duration: durSec,
          aspectRatio: targetAspect,
          prompt: payloadPrompt,
          motionPrompt: payloadPrompt,
          ref_images: resolvedOmniImgs,
          resolution: resolution === '4k' ? '1080p' : resolution,
          generateAudio: resolveEffectiveGenerateAudio({ generateAudio: effSfx, generateMusic: effMusic }),
          generateMusic: effMusic,
          model: 'gemini-omni-1.2-flash',
          userId,
          projectId: activeProjectId,
          creditReason: 'omni_video_extension'
        })
      });

      if (!resp.ok) {
        const errText = await resp.text();
        let parsedError = `Extension failed (${resp.status})`;
        try {
          const parsed = JSON.parse(errText);
          if (parsed.error) parsedError = parsed.error;
        } catch (_) {
          // Ignore non-JSON text body error
        }
        throw new Error(parsedError);
      }

      const data = await resp.json();
      if (!data.videoUrl) throw new Error('Omni Extension returned no videoUrl.');

      const finishedItem = {
        id: tempId,
        type: 'video',
        url: data.videoUrl,
        prompt: finalPrompt ? `Extended (+${durSec}s): ${finalPrompt}` : `Extended Scene (+${durSec}s)`,
        engine: 'Omni Flash Extension',
        aspect: targetSource?.aspect || aspectRatio || '16:9',
        ts: Date.now(),
        projectId: activeProjectId
      };

      setGallery(prev => prev.map(item => item.id === tempId ? finishedItem : item));
      try {
        useAppStore.getState().addProjectAsset({
          id: finishedItem.id,
          type: 'video',
          category: 'generation',
          url: data.videoUrl,
          prompt: finishedItem.prompt,
          name: `Extended (+${durSec}s)`,
          engine: 'Omni Flash Extension',
          aspect: finishedItem.aspect,
          projectId: activeProjectId
        });
      } catch (_) {
        /* ignore */
      }
      setExtensionSourceVideo(finishedItem);
      setStatus('idle');
      setPollMsg('');
      refreshShorts();
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Video successfully extended by +${durSec}s!`, "success");
    } catch (err) {
      console.error('[CinematicStudio] Extension error:', err);
      setGallery(prev => prev.filter(item => item.id !== tempId));
      setStatus('error');
      setPollMsg('');
      const cleanErr = err?.name === 'AbortError'
        ? 'Video extension timed out after 5 minutes. Your Coins will be refunded automatically if the job did not finish.'
        : (err?.message || 'Video extension failed.');
      setErrorMsg(cleanErr);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(cleanErr, "error");
    } finally {
      clearTimeout(fetchTimeoutId);
      clearTimeout(extLockTimer);
      setIsSubmitting(false);
      isSubmittingRef.current = false;
      if (refreshShorts) refreshShorts();
    }
  };

  // Omni Flash Video Edit Handler (Gemini Omni Flash 1.1 Preview - task: 'edit')
  const handleOmniEditGenerate = async (overrideOpts = {}) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, generateMusic, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const targetSource = overrideOpts?.sourceVideo || motionRefVideo || motionRefVideoPreview;
    if (!targetSource) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Please select a source video to edit.", "error");
      return;
    }

    const rawVideo = typeof targetSource === 'string'
      ? targetSource
      : (targetSource?.url || targetSource?.videoUrl || targetSource?.data || targetSource?.imageUrl);

    if (!rawVideo) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Source video URL not found.", "error");
      return;
    }

    if (!ensureSignedInOrRedirect({ userProfile, returnTab: 'cinematic-studio' })) return;
    const durSec = Number(overrideOpts?.duration || duration || 5);
    const requiredCredits = getOmniFlashRatePerSec(overrideOpts?.resolution || resolution || '720p') * durSec;

    if (userCredits < requiredCredits) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) {
        showToast(`Insufficient credits. Video Edit requires ${requiredCredits}⚡.`, "error", {
          label: "⚡ Top Up Credits",
          onClick: () => {
            const setTab = useAppStore.getState().setActiveTab;
            if (setTab) setTab('pricing');
          }
        });
      }
      return;
    }

    const finalPrompt = (overrideOpts?.prompt !== undefined ? overrideOpts.prompt : promptText)?.trim();
    if (!finalPrompt) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Please describe what to edit or replace in the video.", "error");
      return;
    }

    const tempId = `temp-edit-${Date.now()}`;
    const tempItem = {
      id: tempId,
      type: 'video',
      status: 'generating',
      loading: true,
      prompt: `Omni 1.2 Edit: ${finalPrompt}`,
      aspect: targetSource?.aspect || targetSource?.aspectRatio || aspectRatio || '16:9',
      aspectRatio: targetSource?.aspect || targetSource?.aspectRatio || aspectRatio || '16:9',
      timestamp: Date.now(),
      projectId: activeProjectId
    };

    setGallery(prev => [tempItem, ...prev]);
    galleryContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const spendResult = await spendShorts(userId, requiredCredits, 'omni_video_edit');
      if (!spendResult?.success) {
        throw new Error('Failed to authorize credit deduction.');
      }

      const resolvedVideo = await resolveBlobToBase64(rawVideo);
      if (!resolvedVideo) {
        throw new Error('Failed to resolve source video file for editing.');
      }

      const rawImgs = overrideOpts?.images || [];
      const resolvedOmniImgs = (await Promise.all(
        (rawImgs || []).filter(Boolean).map(img => resolveBlobToBase64(img))
      )).filter(Boolean);

      const effSfx = overrideOpts?.generateAudio !== undefined ? Boolean(overrideOpts.generateAudio) : Boolean(generateAudio);
      const effMusic = overrideOpts?.generateMusic !== undefined ? Boolean(overrideOpts.generateMusic) : Boolean(generateMusic);
      const payloadEditPrompt = applyCinemaAudioPreferences(finalPrompt, {
        generateAudio: effSfx,
        generateMusic: effMusic,
      });

      const resp = await fetch(getApiUrl('/api/omni-i2v'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video: resolvedVideo,
          sourceVideo: resolvedVideo,
          task: 'edit',
          duration: durSec,
          prompt: payloadEditPrompt,
          motionPrompt: payloadEditPrompt,
          ref_images: resolvedOmniImgs,
          resolution: resolution === '4k' ? '1080p' : resolution,
          generateAudio: resolveEffectiveGenerateAudio({ generateAudio: effSfx, generateMusic: effMusic }),
          generateMusic: effMusic,
          model: 'gemini-omni-1.2-flash',
          userId,
          projectId: activeProjectId,
          creditReason: 'omni_video_edit'
        })
      });

      if (!resp.ok) {
        const errText = await resp.text();
        let parsedError = `Video Edit failed (${resp.status})`;
        try {
          const parsed = JSON.parse(errText);
          if (parsed.error) parsedError = parsed.error;
        } catch (_) {
          // Ignore
        }
        throw new Error(parsedError);
      }

      const data = await resp.json();
      if (!data.videoUrl) throw new Error('Omni Video Edit returned no videoUrl.');

      const finishedItem = {
        ...tempItem,
        id: data.videoId || tempId,
        url: data.videoUrl,
        videoUrl: data.videoUrl,
        status: 'completed',
        loading: false
      };

      setGallery(prev => prev.map(item => item.id === tempId ? finishedItem : item));
      try {
        useAppStore.getState().addProjectAsset({
          type: 'video',
          category: 'generation',
          url: data.videoUrl,
          prompt: finalPrompt,
          name: finalPrompt?.slice(0, 30) || 'Omni Video Edit',
          engine: 'Omni Flash Edit',
          aspect: tempItem.aspectRatio,
          projectId: activeProjectId
        });
      } catch (_) {
        /* ignore */
      }

      // Save to Supabase assets
      try {
        fetch(getApiUrl('/api/save-asset'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: data.videoUrl,
            type: 'video',
            prompt: finalPrompt,
            aspect: tempItem.aspectRatio,
            engine: 'gemini-omni-1.2-flash',
            userId,
            projectId: activeProjectId
          })
        }).catch(e => console.debug('[CinematicStudio] Save asset fallback:', e));
      } catch (saveErr) {
        console.warn('[CinematicStudio] Save asset error:', saveErr);
      }

      if (refreshShorts) refreshShorts();
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Omni 1.2 Video Edit finished successfully!", "success");
    } catch (err) {
      console.error('[CinematicStudio] Video Edit error:', err);
      if (refreshShorts) refreshShorts();
      setGallery(prev => prev.filter(item => item.id !== tempId));
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Video Edit failed: ${err.message}`, "error");
    }
  };


  return {
    getCompiledPrompt, getCompiledPayload, handleCopyText,
    handleExtendVideo, handleExtensionGenerate, handleOmniEditGenerate,
  };
}
