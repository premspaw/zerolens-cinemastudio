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

export function createCinemaRefBoardActions(ctxRef) {
  const addRefItem = (item) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const categoryKey = item.category.endsWith('s') ? item.category : item.category + 's'
    const singleAllowed = ['locations', 'wardrobes', 'moods']
    const updater = (prev) => {
      const currentList = prev[categoryKey] || []
      if (singleAllowed.includes(categoryKey)) {
        return { ...prev, [categoryKey]: [item] }
      }
      return { ...prev, [categoryKey]: [...currentList, item] }
    }
    setStagedRefBoard(updater)
    setRefBoard(prev => {
      const updated = updater(prev)
      localStorage.setItem(`refBoard_video`, JSON.stringify(updated))
      return updated
    })
  }

  const removeRefItem = (id) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    setStagedRefBoard(prev => {
      const updated = {}
      for (const [key, arr] of Object.entries(prev)) { updated[key] = arr.filter(i => i.id !== id) }
      return updated
    })
  }

  const handleSaveRefBoard = () => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    setRefBoard(stagedRefBoard)
    localStorage.setItem(`refBoard_video`, JSON.stringify(stagedRefBoard))
    setShowRefBoard(false)
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Reference Board Saved", "success");
  }

  const handleCancelRefBoard = () => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    setShowRefBoard(false)
  }

  const getTaggedRefItems = (text) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    if (!text) return [];
    const mentions = ((text || '').match(/@([\w]+)/g) || []).map(m => m.slice(1).toLowerCase());
    if (mentions.length === 0) return [];
    
    // Strict exact tag matching & deduplication — prevents random false positives and duplicate badges
    const seen = new Set();
    const result = [];
    
    for (const item of allRefItems) {
      if (!item) continue;
      const key = item.id || item.imageUrl || item.url;
      if (key && seen.has(key)) continue;

      const rawName = (item.name || '').toLowerCase();
      const cleanUnderscore = rawName.replace(/[\s-]+/g, '_');
      const cleanNoSpace = rawName.replace(/[\s_-]+/g, '');

      const isExactMatch = mentions.some(m => m === cleanUnderscore || m === cleanNoSpace || (item.prefix && m === `${item.prefix}_${cleanNoSpace}`));
      if (isExactMatch) {
        if (key) seen.add(key);
        result.push(item);
      }
    }
    return result;
  };


  const handleRemoveTag = (item) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const rawName = item.name || '';
    const cleanUnderscore = rawName.replace(/[\s-]+/g, '_');
    const cleanNoSpace = rawName.replace(/[\s_-]+/g, '');
    const regex = new RegExp(`@(${cleanUnderscore}|${cleanNoSpace})\\s*`, 'gi');
    if (textareaRef.current) {
      textareaRef.current.value = textareaRef.current.value.replace(regex, '');
    }
    setPromptText(prev => prev.replace(regex, ''));
    setOmniPromptText(prev => prev.replace(regex, ''));
  };


  const selectMention = (item) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const tx = textareaRef.current;
    const text = tx ? tx.value : (promptText || '');
    const cursor = mentionCursorPos || (tx ? tx.selectionStart : text.length);
    const before = text.slice(0, cursor).replace(/@[\w_<>]*$/, '');
    const after = text.slice(cursor);
    const cleanName = (item.name || '').startsWith('@') ? item.name.slice(1) : (item.name || '');
    const mentionName = cleanName.replace(/\s+/g, '_');
    const tagText = `@${mentionName} `;
    const newText = `${before}${tagText}${after}`;
    const nextCursor = before.length + tagText.length;
    const savedScrollTop = tx ? tx.scrollTop : 0;

    if (tx) {
      tx.value = newText;
    }
    if (promptDebounceRef.current) clearTimeout(promptDebounceRef.current);
    setPromptText(newText);
    setOmniPromptText(newText);
    setMentionSearch(null);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.value = newText;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
        textareaRef.current.scrollTop = savedScrollTop;
      }
    });
  };

  const compressImage = (file, maxWidth = 1024, maxHeight = 1024, quality = 0.8) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          // Convert to jpeg data URL (resizing and compressing)
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        };
        img.onerror = () => {
          // Fallback to original reader result on error
          resolve(event.target.result);
        };
      };
      reader.onerror = () => {
        resolve('');
      };
    });
  };

  const handleRefUpload = async (e) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const file = e.target.files?.[0];
    if (!file || !activeRefUploadCategory) return;
    setPendingRefUpload({
      file,
      type: 'board',
      defaultCategory: activeRefUploadCategory,
      previewUrl: URL.createObjectURL(file)
    });
    e.target.value = '';
  };

  const processPendingRefUpload = async (name, category) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    if (!pendingRefUpload) return;
    const { file, type } = pendingRefUpload;
    setPendingRefUpload(null);

    setIsUploadingRef(true);
    
    try {
      const isVideo = file.type.startsWith('video/');
      const isAudio = file.type.startsWith('audio/');
      const isImage = file.type.startsWith('image/');
      const assetType = isVideo ? 'video' : isAudio ? 'audio' : 'image';
      const ext = isVideo ? 'mp4' : isAudio ? 'mp3' : 'png';
      
      let base64;
      if (isImage) {
        base64 = await compressImage(file);
      } else {
        base64 = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(file);
        });
      }

      const resp = await fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          imageData: base64, 
          type: assetType,
          fileName: `ref_${Date.now()}.${ext}`,
          userId: userId
        })
      });
      if (!resp.ok) {
        let errData = {};
        try { errData = await resp.json(); } catch(e) { /* ignore JSON parsing error */ }
        throw new Error(errData.message || errData.error || `HTTP ${resp.status} - ${resp.statusText}`);
      }
      const data = await resp.json();
      const url = data.url || data.path || base64;
      
      const finalName = (name.trim() || `Ref_${Date.now().toString().slice(-4)}`).replace(/\s+/g, '');
      
      const newItem = {
        id: crypto.randomUUID(),
        name: finalName,
        category: category,
        imageUrl: url
      };
      
      if (type === 'board') {
        addRefItem(newItem);
      } else {
        const singleAllowed = ['locations', 'wardrobes', 'moods'];
        const updater = (prev) => {
          const currentList = prev[category] || [];
          if (singleAllowed.includes(category)) {
            return { ...prev, [category]: [newItem] };
          }
          return { ...prev, [category]: [...currentList, newItem] };
        };
        setStagedRefBoard(updater);
        setRefBoard(prev => {
          const updated = updater(prev);
          localStorage.setItem(`refBoard_video`, JSON.stringify(updated));
          return updated;
        });
        const showToast = useAppStore.getState().showToast;
        if (showToast) showToast(`Added @${finalName} to Library!`, "success");
      }
    } catch (err) {
      console.error("Ref upload failed:", err);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Upload failed: " + err.message, "error");
    } finally {
      setIsUploadingRef(false);
    }
  };

  // ── SEEDANCE REFERENCE UPLOAD & REMOVE ────────────────────────────
  const handleSeedanceRefUpload = async (fileOrUrl, categoryId, isUrl = false) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    if (!fileOrUrl) return;

    // If a URL was passed directly (e.g. from Library picker), skip upload
    if (isUrl) {
      const name = `IMG_${Date.now().toString().slice(-4)}`;
      const newItem = { id: crypto.randomUUID(), name, url: fileOrUrl, imageUrl: fileOrUrl };

      const updater = (prev) => {
        const currentList = prev[categoryId] || [];
        return { ...prev, [categoryId]: [...currentList, newItem] };
      };

      setStagedRefBoard(updater);
      setRefBoard(prev => {
        const updated = updater(prev);
        localStorage.setItem('refBoard_video', JSON.stringify(updated));
        return updated;
      });

      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast('Reference image added from library', 'success');
      return;
    }

    const file = fileOrUrl;
    setIsUploadingRef(true);
    try {
      const isVideoFile = file.type.startsWith('video/');
      const isAudioFile = file.type.startsWith('audio/');
      const isImageFile = file.type.startsWith('image/');
      const assetType = isVideoFile ? 'video' : isAudioFile ? 'audio' : 'image';
      const ext = isVideoFile ? 'mp4' : isAudioFile ? 'mp3' : 'png';

      if (isVideoFile) {
        const videoMeta = await new Promise((resolve) => {
          const v = document.createElement('video');
          v.preload = 'metadata';
          v.onloadedmetadata = () => {
            window.URL.revokeObjectURL(v.src);
            resolve({ width: v.videoWidth, height: v.videoHeight, duration: v.duration || 0 });
          };
          v.onerror = () => resolve(null);
          v.src = URL.createObjectURL(file);
        });
        if (videoMeta && videoMeta.duration > 10.05) {
          throw new Error(`Video reference exceeds 10 seconds (${Math.round(videoMeta.duration * 10) / 10}s detected). Reference videos must be 10 seconds or shorter.`);
        }
        if (videoMeta && (videoMeta.width * videoMeta.height < 409600)) {
          const totalPx = videoMeta.width * videoMeta.height;
          throw new Error(`Video resolution is too low (${videoMeta.width}x${videoMeta.height} = ${totalPx.toLocaleString()} pixels). Seedance 2.0 requires reference videos to be at least 409,600 total pixels (e.g. 640x640 or 854x480).`);
        }
      }

      let base64;
      if (isImageFile) {
        base64 = await compressImage(file);
      } else {
        base64 = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(file);
        });
      }

      const resp = await fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: base64,
          type: assetType,
          fileName: `seedref_${Date.now()}.${ext}`,
          userId: userId
        })
      });

      if (!resp.ok) {
        let errData = {};
        try { errData = await resp.json(); } catch (_) { /* noop */ }
        throw new Error(errData.message || errData.error || `HTTP ${resp.status}`);
      }

      const data = await resp.json();
      const url = data.url || data.path || base64;
      const label = isVideoFile ? 'VID' : isAudioFile ? 'AUD' : 'IMG';
      const name = `${label}_${Date.now().toString().slice(-4)}`;

      const newItem = { id: crypto.randomUUID(), name, url, imageUrl: url };

      const updater = (prev) => {
        const currentList = prev[categoryId] || [];
        return { ...prev, [categoryId]: [...currentList, newItem] };
      };

      setStagedRefBoard(updater);
      setRefBoard(prev => {
        const updated = updater(prev);
        localStorage.setItem('refBoard_video', JSON.stringify(updated));
        return updated;
      });

      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Seedance reference added (${label})`, 'success');
    } catch (err) {
      console.error('[Seedance Ref Upload] Failed:', err);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast('Upload failed: ' + err.message, 'error');
    } finally {
      setIsUploadingRef(false);
    }
  };

  const handleRemoveSeedanceRef = (itemId, categoryId) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const updater = (prev) => ({
      ...prev,
      [categoryId]: (prev[categoryId] || []).filter(i => i.id !== itemId)
    });
    setStagedRefBoard(updater);
    setRefBoard(prev => {
      const updated = updater(prev);
      localStorage.setItem('refBoard_video', JSON.stringify(updated));
      return updated;
    });
  };


  const handleClearRef = (target) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    if (typeof target === 'number') {
      setOmniRefImages(prev => { const n = [...prev]; n[target] = ''; return n; });
      setOmniRefPreviews(prev => { const n = [...prev]; n[target] = ''; return n; });
      if (target === 0) { setOmniFirstFrameImage(''); setOmniFirstFramePreview(''); }
      if (target === 1) { setOmniLastFrameImage(''); setOmniLastFramePreview(''); }
      return;
    }
    if (panelTab === 'omni' || isOmni) {
      if (target === 'first') {
        setOmniFirstFrameImage('');
        setOmniFirstFramePreview('');
        setOmniRefImages(prev => { const n = [...prev]; n[0] = ''; return n; });
        setOmniRefPreviews(prev => { const n = [...prev]; n[0] = ''; return n; });
      } else if (target === 'last') {
        setOmniLastFrameImage('');
        setOmniLastFramePreview('');
        setOmniRefImages(prev => { const n = [...prev]; n[1] = ''; return n; });
        setOmniRefPreviews(prev => { const n = [...prev]; n[1] = ''; return n; });
      } else if (target === 'third') {
        setOmniRefImages(prev => { const n = [...prev]; n[2] = ''; return n; });
        setOmniRefPreviews(prev => { const n = [...prev]; n[2] = ''; return n; });
      }
    } else {
      if (target === 'first') {
        setFirstFrameImage('');
        setFirstFramePreview('');
      } else if (target === 'last') {
        setLastFrameImage('');
        setLastFramePreview('');
      }
    }
  };

  const handleFileUpload = async (e) => {
    const {
      userProfile, userShorts, userCredits, userId, refreshShorts, spendShorts, refundShorts, projects, setProjects, activeProjectId, setActiveProjectId, projectAssets, setRefBoard, refBoard, promptText, setPromptText, hasDraftText, setHasDraftText, firstFrameImage, setFirstFrameImage, firstFramePreview, setFirstFramePreview, lastFrameImage, setLastFrameImage, lastFramePreview, setLastFramePreview, omniRefImages, setOmniRefImages, omniRefPreviews, setOmniRefPreviews, omniMultiImages, setOmniMultiImages, omniMultiVideos, setOmniMultiVideos, omniPromptText, setOmniPromptText, omniFirstFrameImage, setOmniFirstFrameImage, omniFirstFramePreview, setOmniFirstFramePreview, omniLastFrameImage, setOmniLastFrameImage, omniLastFramePreview, setOmniLastFramePreview, omniRefVideoPreview, setOmniRefVideoPreview, omniRefVideoDuration, setOmniRefVideoDuration, motionSubjectImage, setMotionSubjectImage, motionSubjectPreview, setMotionSubjectPreview, motionRefVideo, setMotionRefVideo, motionRefVideoPreview, setMotionRefVideoPreview, motionRefVideoDuration, setMotionRefVideoDuration, motionMode, setMotionMode, characterOrientation, setCharacterOrientation, backgroundSource, setBackgroundSource, extensionSourceVideo, setExtensionSourceVideo, setLocalExtensionSourceVideo, extensionDuration, setExtensionDuration, extensionPrompt, setExtensionPrompt, uploadTarget, setUploadTarget, uploadTargetRef, isUploading, setIsUploading, isUploadingRef, activeTab, setActiveTab, imageStyle, setImageStyle, activeEngine, setActiveEngine, activeEngineRef, aspectRatio, setAspectRatio, resolution, setResolution, variationCount, setVariationCount, duration, setDuration, camera, setCamera, lens, setLens, angle, setAngle, lensModel, setLensModel, cameraMovement, setCameraMovement, showAnglesModal, setShowAnglesModal, isSubmitting, setIsSubmitting, isSubmittingRef, generateAudio, useCameraSettings, omniTask, setPanelTab, setShowSidePanel, panelTab, status, setStatus, pollMsg, setPollMsg, errorMsg, setErrorMsg, gallery, setGallery, galleryContainerRef, lightboxItem, setLightboxItem, setShowInpaint, upscalingItems, setUpscalingItems, videoRefBoard, setVideoRefBoard, stagedRefBoard, setStagedRefBoard, defaultRefBoard, setShowRefBoard, activeRefUploadCategory, setActiveRefUploadCategory, pendingRefUpload, setPendingRefUpload, setIsUploadingRef, mentionSearch, setMentionSearch, mentionField, setMentionField, mentionCursorPos, setMentionCursorPos, refUploadInputRef, fileInputRef, textareaRef, seedanceRefs, refBoardItems, allRefItems, activeJobsCount, maxConcurrent, isMaxConcurrentReached, setCopiedPrompt, setCopiedPayload, promptDebounceRef, isOmni, isConsumerCam, hasInput, activeFirstFramePreview, hasRefBoardMedia, requiredCredits, handleOmniEditGenerate, handleExtensionGenerate, getRequiredCredits, triggerRefund, addRefItem, removeRefItem, getTaggedRefItems, compressImage, pollSeedanceTask, pollKlingTask, getCompiledPrompt, getCompiledPayload,
    } = ctxRef.current;
    const file = e.target.files?.[0];
    if (!file) return;

    const curTarget = uploadTargetRef.current || uploadTarget;

    if (curTarget === 'ref_images') {
      // Direct pass to reference board upload for Slot 3 image
      await handleSeedanceRefUpload(file, 'ref_images');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsUploading(true);
    setErrorMsg('');

    try {
      const isVideo = file.type.startsWith('video/');
      const isAudio = file.type.startsWith('audio/');
      const isImage = file.type.startsWith('image/');
      const assetType = isVideo ? 'video' : isAudio ? 'audio' : 'image';
      const ext = isVideo ? 'mp4' : isAudio ? 'mp3' : 'png';

      // Create instant lightweight Object URL (0ms latency preview!)
      const instantPreview = URL.createObjectURL(file);

      if (isVideo) {
        const videoDuration = await new Promise((resolve) => {
          const v = document.createElement('video');
          v.preload = 'metadata';
          v.onloadedmetadata = () => {
            window.URL.revokeObjectURL(v.src);
            resolve(v.duration || 0);
          };
          v.onerror = () => resolve(0);
          v.src = URL.createObjectURL(file);
        });
        if (videoDuration > 10.05) {
          const msg = `Video reference must be 10 seconds or shorter (${Math.round(videoDuration * 10) / 10}s detected).`;
          const showToast = useAppStore.getState().showToast;
          if (showToast) showToast(msg, "error");
          throw new Error(msg);
        }
      }

      if (panelTab === 'omni' || (typeof curTarget === 'string' && curTarget.startsWith('omni_ref_'))) {
        if (typeof curTarget === 'string' && curTarget.startsWith('omni_ref_')) {
          const idx = parseInt(curTarget.split('_')[2], 10);
          if (!isNaN(idx) && idx >= 0 && idx < 5) {
            setOmniRefPreviews(prev => { const n = [...prev]; n[idx] = instantPreview; return n; });
            if (idx === 0) setOmniFirstFramePreview(instantPreview);
            if (idx === 1) setOmniLastFramePreview(instantPreview);
          }
        } else if (curTarget === 'first' || curTarget === 'omniFirst') {
          setOmniFirstFramePreview(instantPreview);
          setOmniRefPreviews(prev => { const n = [...prev]; n[0] = instantPreview; return n; });
        } else {
          setOmniLastFramePreview(instantPreview);
          setOmniRefPreviews(prev => { const n = [...prev]; n[1] = instantPreview; return n; });
        }
      } else {
        if (curTarget === 'first' || curTarget === 'omniFirst' || (curTarget !== 'last' && curTarget !== 'omniLast' && activeTab === 'image')) {
          setFirstFramePreview(instantPreview);
        } else {
          setLastFramePreview(instantPreview);
        }
      }

      // Async compress/read for storage persistence without blocking instant UI preview
      let uploadPayload;
      if (isImage) {
        uploadPayload = await compressImage(file);
      } else {
        uploadPayload = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (ev) => resolve(ev.target.result);
          reader.readAsDataURL(file);
        });
      }

      const resp = await fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          imageData: uploadPayload, 
          type: 'reference_upload',
          fileName: `ref_frame_${Date.now()}.${ext}`,
          userId: userId,
          folder: 'reference'
        })
      });
      
      if (!resp.ok) throw new Error('Failed to save asset via API');
      
      const data = await resp.json();
      const publicUrl = data.url || data.path || uploadPayload;

      if (panelTab === 'omni' || (typeof curTarget === 'string' && curTarget.startsWith('omni_ref_'))) {
        if (typeof curTarget === 'string' && curTarget.startsWith('omni_ref_')) {
          const idx = parseInt(curTarget.split('_')[2], 10);
          if (!isNaN(idx) && idx >= 0 && idx < 5) {
            setOmniRefImages(prev => { const n = [...prev]; n[idx] = publicUrl; return n; });
            if (idx === 0) setOmniFirstFrameImage(publicUrl);
            if (idx === 1) setOmniLastFrameImage(publicUrl);
          }
        } else if (curTarget === 'first' || curTarget === 'omniFirst') {
          setOmniFirstFrameImage(publicUrl);
          setOmniRefImages(prev => { const n = [...prev]; n[0] = publicUrl; return n; });
        } else {
          setOmniLastFrameImage(publicUrl);
          setOmniRefImages(prev => { const n = [...prev]; n[1] = publicUrl; return n; });
        }
      } else {
        if (curTarget === 'first' || curTarget === 'omniFirst' || (curTarget !== 'last' && curTarget !== 'omniLast' && activeTab === 'image')) {
          setFirstFrameImage(publicUrl);
        } else {
          setLastFrameImage(publicUrl);
        }
      }
    } catch (err) {
      console.error('[Cinema Upload]:', err);
      setErrorMsg(`Upload failed: ${err.message}`);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Upload failed: ${err.message}`, "error");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };


  /* ─── SEEDANCE POLL ──────────────────────────────────────── */

  return {
    addRefItem, removeRefItem, handleSaveRefBoard, handleCancelRefBoard,
    getTaggedRefItems, handleRemoveTag, selectMention, compressImage,
    handleRefUpload, processPendingRefUpload, handleSeedanceRefUpload,
    handleRemoveSeedanceRef, handleClearRef, handleFileUpload,
  };
}
