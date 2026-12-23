import { useRef, useState, useEffect, useCallback } from 'react';
import { useAppStore } from '../../../../store';
import { resolveUrl, resolveThumbnailUrl, getApiUrl } from '../../../../config/apiConfig';
import { isImageCached } from '../../../../utils/imageCache';
import { extractVideoFrame } from '../../../../lib/videoUtils';

export function useLightboxMedia({
  lightboxItem,
  setLightboxItem,
  setGallery,
  handleUpscale,
  handleExtendVideo,
  handleUseAsRemixVideo,
  setFirstFrameImage,
  setFirstFramePreview,
  setLastFrameImage,
  setLastFramePreview,
  setOmniFirstFrameImage,
  setOmniFirstFramePreview,
  setOmniLastFrameImage,
  setOmniLastFramePreview,
  setOmniRefVideoPreview,
  setOmniMultiVideos,
  setMotionRefVideo,
  setMotionRefVideoPreview,
  setRemixEngine,
  setOmniRefImages,
  setOmniRefPreviews,
  setPromptText,
  setOmniPromptText,
  setPanelTab,
  setShowSidePanel,
  setUpscalingItems,
  userId
}) {
  // 3x3 Grid Overlay & Crop Interactive States
  const gridImgRef = useRef(null);
  const gridContainerRef = useRef(null);
  const videoElRef = useRef(null);
  const [isExtractingFrame, setIsExtractingFrame] = useState(false);
  const [overlayStyle, setOverlayStyle] = useState({});
  const bufferTimeoutRef = useRef(null);
  const [isVideoBuffering, setIsVideoBuffering] = useState(false);
  const [isImageLoading, setIsImageLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showPlayPauseIndicator, setShowPlayPauseIndicator] = useState(null); // 'play' | 'pause' | null
  const indicatorTimerRef = useRef(null);

  // Toggle video play / pause with animated center feedback
  const togglePlayPause = useCallback(() => {
    const v = videoElRef.current;
    if (!v) return;
    if (indicatorTimerRef.current) clearTimeout(indicatorTimerRef.current);
    if (v.paused) {
      v.play().catch(() => {});
      setIsPlaying(true);
      setShowPlayPauseIndicator('play');
    } else {
      v.pause();
      setIsPlaying(false);
      setShowPlayPauseIndicator('pause');
    }
    indicatorTimerRef.current = setTimeout(() => {
      setShowPlayPauseIndicator(null);
    }, 650);
  }, []);

  // When lightboxItem opens, immediately pause background gallery videos
  useEffect(() => {
    if (lightboxItem) {
      setIsVideoBuffering(false);
      const fullUrl = resolveUrl(lightboxItem.url);
      const thumbUrl = resolveThumbnailUrl(lightboxItem.url, { width: 480, quality: 76 });
      const alreadyCached = lightboxItem.type === 'image' && (isImageCached(fullUrl) || isImageCached(thumbUrl));
      setIsImageLoading(!alreadyCached);
      setIsPlaying(true);
      setShowPlayPauseIndicator(null);
      if (bufferTimeoutRef.current) clearTimeout(bufferTimeoutRef.current);
      if (indicatorTimerRef.current) clearTimeout(indicatorTimerRef.current);
      try {
        document.querySelectorAll('video').forEach(v => {
          if (v !== videoElRef.current && !v.paused) {
            v.pause();
          }
        });
      } catch {
        // ignore video pause errors
      }

      // Smooth autoplay initiation
      if (lightboxItem.type === 'video') {
        const timer = setTimeout(() => {
          const v = videoElRef.current;
          if (v && v.paused) {
            const p = v.play();
            if (p !== undefined) {
              p.catch(() => {
                v.muted = true;
                v.play().catch(() => {});
              });
            }
          }
        }, 50);
        return () => clearTimeout(timer);
      }
    }
    const bufferTimeout = bufferTimeoutRef.current;
    return () => {
      if (bufferTimeout) clearTimeout(bufferTimeout);
    };
  }, [lightboxItem]);

  const isGridActive = Boolean(
    lightboxItem && (
      lightboxItem.isGrid ||
      lightboxItem.prompt?.toLowerCase().includes('grid') ||
      lightboxItem.engine?.toLowerCase().includes('grid') ||
      lightboxItem.prompt?.toLowerCase().includes('storyboard') ||
      lightboxItem.engine?.toLowerCase().includes('storyboard') ||
      lightboxItem.prompt?.toLowerCase().includes('contact sheet') ||
      lightboxItem.prompt?.toLowerCase().includes('9-frame') ||
      lightboxItem.prompt?.toLowerCase().includes('3x3')
    )
  );

  // Edit Story States
  const [showEditStoryModal, setShowEditStoryModal] = useState(false);
  const [storyEditInstruction, setStoryEditInstruction] = useState('');
  const [isEditingStory, setIsEditingStory] = useState(false);

  const handleEditStory = async () => {
    if (!storyEditInstruction.trim() || !lightboxItem?.url) return;
    setIsEditingStory(true);
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Initiating narrative edit using Gemini...", "info");

    try {
      const spendResult = await useAppStore.getState().spendShorts(userId, 2, 'image_upscale_4k');
      if (!spendResult.success) {
        setIsEditingStory(false);
        setShowEditStoryModal(false);
        if (spendResult.reason === 'unauthenticated') {
          useAppStore.getState().setShowingAuthModal(true);
        } else {
          useAppStore.getState().setActiveTab('pricing');
        }
        return;
      }

      const draftId = Date.now();
      const draftItem = {
        id: draftId,
        type: 'image',
        url: lightboxItem.url,
        prompt: `${lightboxItem.prompt || 'Subject'} (Editing: "${storyEditInstruction}")`,
        engine: `${lightboxItem.engine || 'Nano Banana 2'} (Editing...)`,
        aspect: lightboxItem.aspect || "16:9",
        ts: draftId,
        isDraft: true
      };

      setGallery(prev => [draftItem, ...prev]);
      if (setUpscalingItems) {
        setUpscalingItems(prev => ({ ...prev, [draftId]: true }));
      }

      const activeInstruction = storyEditInstruction;
      setShowEditStoryModal(false);
      setStoryEditInstruction('');
      setLightboxItem(null);
      setIsEditingStory(false);

      const prompt = `REGENERATE / EDIT IMAGE:
Edit this image according to this brief/instruction: "${activeInstruction}".
STRICT RULE: Keep the exact same subject identity, scene structure, lighting, and composition. Only apply the requested change. 
[Subject and Context: ${lightboxItem.prompt || 'Cinematic photo'}]`;

      const payload = {
        model: 'gemini-nano-banana-3',
        prompt: prompt,
        aspect_ratio: lightboxItem.aspect || '16:9',
        referenceImages: [lightboxItem.url],
        userId,
        creditReason: 'image_upscale_4k'
      };

      fetch(getApiUrl('/api/generate-image'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      .then(async (resp) => {
        if (!resp.ok) {
          const errData = await resp.json().catch(() => ({}));
          throw new Error(errData.message || errData.error || "Regeneration failed");
        }
        return resp.json();
      })
      .then((data) => {
        if (data.url) {
          const newItem = {
            id: Date.now(),
            type: 'image',
            url: data.url,
            prompt: `${lightboxItem.prompt || 'Subject'} (Edited: ${activeInstruction})`,
            engine: `${lightboxItem.engine || 'Nano Banana 2'} (Edited)`,
            aspect: lightboxItem.aspect || "16:9",
            ts: Date.now()
          };

          setGallery(prev => [newItem, ...prev.filter(i => i.id !== draftId)]);
          if (setUpscalingItems) {
            setUpscalingItems(prev => ({ ...prev, [draftId]: false }));
          }
          setLightboxItem(newItem);
          if (showToast) showToast("Image successfully edited & saved to gallery!", "success");
        } else {
          throw new Error("No URL returned from server.");
        }
      })
      .catch((err) => {
        console.error("Background regeneration failed:", err);
        setGallery(prev => prev.filter(i => i.id !== draftId));
        if (setUpscalingItems) {
          setUpscalingItems(prev => ({ ...prev, [draftId]: false }));
        }
        if (showToast) showToast(`Edit failed: ${err.message}`, "error");
      });

    } catch (err) {
      console.error("Regeneration trigger failed:", err);
      setIsEditingStory(false);
      if (showToast) showToast(`Edit trigger failed: ${err.message}`, "error");
    }
  };

  const updateOverlay = useCallback(() => {
    const img = gridImgRef.current;
    const container = gridContainerRef.current;
    if (!img || !container) return;
    const containerW = container.clientWidth;
    const containerH = container.clientHeight;
    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    if (!natW || !natH) return;
    const scale = Math.min(containerW / natW, containerH / natH);
    const renderedW = natW * scale;
    const renderedH = natH * scale;
    const offsetX = (containerW - renderedW) / 2;
    const offsetY = (containerH - renderedH) / 2;

    setOverlayStyle({
      position: 'absolute',
      left: `${offsetX}px`,
      top: `${offsetY}px`,
      width: `${renderedW}px`,
      height: `${renderedH}px`,
    });
  }, []);

  useEffect(() => {
    if (lightboxItem && lightboxItem.type === 'image') {
      const timer = setTimeout(updateOverlay, 150);
      return () => clearTimeout(timer);
    }
  }, [lightboxItem, updateOverlay]);

  useEffect(() => {
    window.addEventListener('resize', updateOverlay);
    return () => window.removeEventListener('resize', updateOverlay);
  }, [updateOverlay]);

  const handleCellClick = async (row, col) => {
    const shotNumber = (row * 3) + col + 1;
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast(`Extracting Angle ${shotNumber}...`, "info");

    let cleanPrompt = lightboxItem.prompt || 'Subject';
    cleanPrompt = cleanPrompt
      .replace(/Multi-Angle 3x3 Grid:\s*/gi, '')
      .replace(/\s*-?\s*Grid/gi, '')
      .replace(/^Storyboard:\s*/gi, '')
      .replace(/\s*-?\s*Storyboard/gi, '')
      .split('.')[0];
    if (!cleanPrompt.trim()) cleanPrompt = 'Subject';
    
    let cleanEngine = (lightboxItem.engine || 'Nano Banana 2')
      .replace(/\s*\(Grid\)/gi, '')
      .replace(/\s*\(Storyboard\)/gi, '');

    const loadProxiedImage = () => {
      return new Promise((resolve, reject) => {
        const tempImg = new window.Image();
        tempImg.crossOrigin = "anonymous";
        tempImg.onload = () => resolve(tempImg);
        tempImg.onerror = () => reject(new Error("Failed to load secure proxy image."));
        tempImg.src = resolveUrl(lightboxItem.url);
      });
    };

    try {
      const img = await loadProxiedImage();
      const cellW = img.naturalWidth / 3;
      const cellH = img.naturalHeight / 3;
      const canvas = document.createElement('canvas');
      
      const insetX = cellW * 0.01;
      const insetY = cellH * 0.01;
      const targetW = cellW - (insetX * 2);
      const targetH = cellH - (insetY * 2);

      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, (col * cellW) + insetX, (row * cellH) + insetY, targetW, targetH, 0, 0, targetW, targetH);
      const croppedUrlBase64 = canvas.toDataURL('image/jpeg', 0.9);

      const resp = await fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          imageData: croppedUrlBase64, 
          fileName: `crop_${Date.now()}.png`,
          userId: userId,
          type: 'image',
          aspect: lightboxItem.aspect || '16:9',
          prompt: `${cleanPrompt} - Extracted Angle ${shotNumber}`,
          engine: `${cleanEngine} (Angle ${shotNumber})`,
          isGrid: false
        })
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.message || errData.error || `Save failed: ${resp.statusText}`);
      }
      const data = await resp.json();
      const url = data.url || data.path || croppedUrlBase64;
      
      const newItem = {
        id: Date.now(),
        type: 'image',
        url: url,
        prompt: `${cleanPrompt} - Extracted Angle ${shotNumber}`,
        engine: `${cleanEngine} (Angle ${shotNumber})`,
        aspect: lightboxItem.aspect || "16:9",
        ts: Date.now(),
        isGrid: false
      };

      setGallery(prev => [newItem, ...prev]);
      setLightboxItem(null);
      if (showToast) showToast(`Angle ${shotNumber} successfully saved to gallery!`, "success");

      setTimeout(() => {
        handleUpscale(newItem);
      }, 300);
    } catch (err) {
      console.error("Crop save failed:", err);
      if (showToast) showToast(`Cloud save failed (${err.message}). Falling back to local browser storage.`, "info");
      try {
        const img = gridImgRef.current;
        if (!img) throw new Error("Reference image not loaded.");
        const cellW = img.naturalWidth / 3;
        const cellH = img.naturalHeight / 3;
        const canvas = document.createElement('canvas');
        canvas.width = cellW;
        canvas.height = cellH;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, col * cellW, row * cellH, cellW, cellH, 0, 0, cellW, cellH);
        const croppedUrlBase64 = canvas.toDataURL('image/jpeg', 0.9);

        const newItem = {
          id: Date.now(),
          type: 'image',
          url: croppedUrlBase64,
          prompt: `${cleanPrompt} - Extracted Angle ${shotNumber}`,
          engine: `${cleanEngine} (Angle ${shotNumber})`,
          aspect: lightboxItem.aspect || "16:9",
          ts: Date.now(),
          isGrid: false
        };
        setGallery(prev => [newItem, ...prev]);
        setLightboxItem(null);
        if (showToast) showToast(`Angle ${shotNumber} extracted to gallery (session fallback).`, "success");

        setTimeout(() => {
          handleUpscale(newItem);
        }, 300);
      } catch (fallbackErr) {
        console.error("Fallback crop failed:", fallbackErr);
        if (showToast) showToast("Extraction failed.", "error");
      }
    }
  };

  // Keyboard listener for Escape key and Space key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightboxItem(null);
        return;
      }
      if (e.code === 'Space' || e.key === ' ') {
        const activeTag = document.activeElement?.tagName;
        const isInput = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || document.activeElement?.isContentEditable;
        if (!isInput && lightboxItem?.type === 'video') {
          e.preventDefault();
          e.stopPropagation();
          togglePlayPause();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setLightboxItem, togglePlayPause, lightboxItem?.type]);

  // Frame Capture Helper from Video element
  const captureFrameFromVideo = async (atTime) => {
    setIsExtractingFrame(true);
    const showToast = useAppStore.getState().showToast;
    try {
      let dataUrl = null;
      const videoEl = videoElRef.current;
      if (videoEl && videoEl.videoWidth > 0) {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = videoEl.videoWidth || 1280;
          canvas.height = videoEl.videoHeight || 720;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
          dataUrl = canvas.toDataURL('image/png');
        } catch (canvasErr) {
          console.warn("[Lightbox] Direct canvas capture tainted, falling back to proxy frame extraction:", canvasErr);
        }
      }

      if (!dataUrl) {
        const timeToSeek = atTime !== undefined ? atTime : (videoEl?.currentTime || 0);
        dataUrl = await extractVideoFrame(lightboxItem.url, timeToSeek);
      }

      setIsExtractingFrame(false);
      return dataUrl;
    } catch (err) {
      setIsExtractingFrame(false);
      console.error("[Lightbox] Frame capture failed:", err);
      if (showToast) showToast("Could not capture video frame screenshot.", "error");
      return null;
    }
  };

  // Set as Start Frame (FF)
  const handleSetAsStartFrame = async () => {
    const showToast = useAppStore.getState().showToast;
    if (lightboxItem.type === 'image') {
      if (setFirstFrameImage) setFirstFrameImage(lightboxItem.url);
      if (setFirstFramePreview) setFirstFramePreview(lightboxItem.url);
      if (setOmniFirstFrameImage) setOmniFirstFrameImage(lightboxItem.url);
      if (setOmniFirstFramePreview) setOmniFirstFramePreview(lightboxItem.url);
      if (showToast) showToast("Set as First Frame (FF)!", "success");
      setLightboxItem(null);
      return;
    }

    if (showToast) showToast("Extracting video frame screenshot...", "info");
    const frame = await captureFrameFromVideo();
    if (!frame) return;

    if (setFirstFrameImage) setFirstFrameImage(frame);
    if (setFirstFramePreview) setFirstFramePreview(frame);
    if (setOmniFirstFrameImage) setOmniFirstFrameImage(frame);
    if (setOmniFirstFramePreview) setOmniFirstFramePreview(frame);
    if (showToast) showToast("Captured frame set as First Frame (FF)!", "success");
    setLightboxItem(null);
  };

  // Set as End Frame (LF)
  const handleSetAsEndFrame = async () => {
    const showToast = useAppStore.getState().showToast;
    if (lightboxItem.type === 'image') {
      if (setLastFrameImage) setLastFrameImage(lightboxItem.url);
      if (setLastFramePreview) setLastFramePreview(lightboxItem.url);
      if (setOmniLastFrameImage) setOmniLastFrameImage(lightboxItem.url);
      if (setOmniLastFramePreview) setOmniLastFramePreview(lightboxItem.url);
      if (showToast) showToast("Set as Last Frame (LF)!", "success");
      setLightboxItem(null);
      return;
    }

    if (showToast) showToast("Extracting video frame screenshot...", "info");
    const frame = await captureFrameFromVideo();
    if (!frame) return;

    if (setLastFrameImage) setLastFrameImage(frame);
    if (setLastFramePreview) setLastFramePreview(frame);
    if (setOmniLastFrameImage) setOmniLastFrameImage(frame);
    if (setOmniLastFramePreview) setOmniLastFramePreview(frame);
    if (showToast) showToast("Captured frame set as Last Frame (LF)!", "success");
    setLightboxItem(null);
  };

  // Extract Screenshot to Gallery as a Standalone Image
  const handleExtractScreenshotToGallery = async () => {
    const showToast = useAppStore.getState().showToast;
    if (showToast) showToast("Capturing full-resolution screenshot...", "info");
    const frame = await captureFrameFromVideo();
    if (!frame) return;

    const newId = 'frame_' + Date.now();
    const cleanPrompt = lightboxItem.prompt ? lightboxItem.prompt.replace(/^Screenshot:\s*/i, '').trim() : 'Studio Video Screenshot';
    const storeState = useAppStore.getState();
    const activeProj = lightboxItem.projectId || storeState.activeProjectId || 'default';
    const activeUserId = userId || storeState.userProfile?.id || 'anon';

    const newImageItem = {
      id: newId,
      type: 'image',
      url: frame,
      prompt: cleanPrompt,
      engine: 'Screenshot',
      aspect: lightboxItem.aspect || '16:9',
      ts: Date.now(),
      timestamp: Date.now(),
      projectId: activeProj
    };

    if (setGallery) {
      setGallery(prev => [newImageItem, ...prev]);
    }

    try {
      if (activeUserId && activeUserId !== 'anon') {
        const csUserKey = `cinematic_studio_gallery_${activeUserId}`;
        const existing = JSON.parse(localStorage.getItem(csUserKey) || '[]');
        localStorage.setItem(csUserKey, JSON.stringify([newImageItem, ...existing]));
      }
      const csStudioG = JSON.parse(localStorage.getItem('cs_studio_gallery') || '[]');
      localStorage.setItem('cs_studio_gallery', JSON.stringify([newImageItem, ...csStudioG]));
      const csG = JSON.parse(localStorage.getItem('cs_gallery') || '[]');
      localStorage.setItem('cs_gallery', JSON.stringify([newImageItem, ...csG]));
    } catch (e) {
      console.debug("[Lightbox] LocalStorage sync:", e);
    }

    if (showToast) showToast("Screenshot captured and added to your project gallery!", "success");

    try {
      fetch(getApiUrl('/api/save-asset'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: frame,
          fileName: `screenshot_${Date.now()}.png`,
          userId: activeUserId,
          type: 'image',
          aspect: lightboxItem.aspect || '16:9',
          prompt: cleanPrompt,
          engine: 'Screenshot',
          projectId: activeProj,
          metadata: {
            aspect: lightboxItem.aspect || '16:9',
            projectId: activeProj,
            engine: 'Screenshot',
            prompt: cleanPrompt
          }
        })
      }).then(r => r.json()).then(data => {
        const savedUrl = data.url || data.path;
        if (savedUrl) {
          if (setGallery) {
            setGallery(prev => prev.map(item => item.id === newId ? { ...item, url: savedUrl } : item));
          }
          try {
            if (activeUserId && activeUserId !== 'anon') {
              const csUserKey = `cinematic_studio_gallery_${activeUserId}`;
              const existing = JSON.parse(localStorage.getItem(csUserKey) || '[]');
              localStorage.setItem(csUserKey, JSON.stringify(existing.map(item => item.id === newId ? { ...item, url: savedUrl } : item)));
            }
          } catch (_err) {
            // Ignore storage write errors in restricted or offline contexts
          }
        }
      }).catch(err => console.debug("[Lightbox] Cloud save fallback:", err));
    } catch (saveErr) {
      console.debug("[Lightbox] Cloud save error:", saveErr);
    }
  };

  // Resend / Inject into Omni Reference Driving Video Payload
  const handleUseAsOmniRefVideo = () => {
    const showToast = useAppStore.getState().showToast;
    if (setOmniRefVideoPreview) {
      setOmniRefVideoPreview(lightboxItem.url);
    }
    if (setOmniMultiVideos) {
      setOmniMultiVideos(prev => {
        const next = Array.isArray(prev) ? [...prev] : ['', '', ''];
        next[0] = lightboxItem.url;
        return next;
      });
    }
    if (setPanelTab) {
      setPanelTab('omni');
    }
    if (showToast) showToast("Video loaded into Omni Reference Driving Video payload!", "success");
    setLightboxItem(null);
  };

  // Extend Video using Omni Flash Extension (+4s / +8s)
  const handleExtendScene = () => {
    try {
      useAppStore.getState().setExtensionSourceVideo?.(lightboxItem);
    } catch (_) {
      // Ignore optional store setter failures
    }

    if (handleExtendVideo) {
      handleExtendVideo(lightboxItem);
    }

    if (setPanelTab) {
      setPanelTab('omni-multi');
    }

    if (setShowSidePanel) {
      setShowSidePanel(true);
    }

    const showToast = useAppStore.getState().showToast;
    if (showToast) {
      showToast("Loaded clip into Extension Panel (+4s / +8s)", "info");
    }
    setLightboxItem(null);
  };

  // Video Edit with Omni 1.2
  const handleRemixScene = () => {
    if (handleUseAsRemixVideo) {
      handleUseAsRemixVideo(lightboxItem);
    } else {
      if (setMotionRefVideo) setMotionRefVideo(lightboxItem.url);
      if (setMotionRefVideoPreview) setMotionRefVideoPreview(lightboxItem.url);
      if (setOmniRefVideoPreview) setOmniRefVideoPreview(lightboxItem.url);
      if (setRemixEngine) setRemixEngine('omni');
      try {
        useAppStore.getState().setRemixEngine?.('omni');
      } catch (_) {
        // Ignore optional store setter failures
      }
      if (setPanelTab) setPanelTab('remix');
      if (setShowSidePanel) setShowSidePanel(true);
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast("Loaded video into Omni 1.2 Video Edit (@video1)!", "success");
    }
    setLightboxItem(null);
  };

  // Add Generation Prompt to Studio Input Textarea
  const handleAddPromptToStudio = () => {
    const showToast = useAppStore.getState().showToast;
    const textToAdd = lightboxItem.prompt || '';
    if (!textToAdd) return;

    if (setPromptText) {
      setPromptText(textToAdd);
    }
    if (setOmniPromptText) {
      setOmniPromptText(textToAdd);
    }
    if (showToast) showToast("Prompt copied to Studio input!", "success");
    setLightboxItem(null);
  };

  // Use as Style Reference (sets omniRefImages slot 0)
  const handleUseAsStyleReference = async () => {
    const showToast = useAppStore.getState().showToast;
    if (lightboxItem.type === 'image') {
      if (setFirstFrameImage) setFirstFrameImage(lightboxItem.url);
      if (setFirstFramePreview) setFirstFramePreview(lightboxItem.url);
      if (setOmniRefImages) {
        setOmniRefImages(prev => {
          const next = Array.isArray(prev) ? [...prev] : ['', '', '', '', ''];
          next[0] = lightboxItem.url;
          return next;
        });
      }
      if (setOmniRefPreviews) {
        setOmniRefPreviews(prev => {
          const next = Array.isArray(prev) ? [...prev] : ['', '', '', '', ''];
          next[0] = lightboxItem.url;
          return next;
        });
      }
      if (showToast) showToast("Set as Style Reference Image!", "success");
      setLightboxItem(null);
      return;
    }

    if (showToast) showToast("Extracting video frame...", "info");
    const frame = await captureFrameFromVideo();
    if (!frame) return;

    if (setOmniRefImages) {
      setOmniRefImages(prev => {
        const next = Array.isArray(prev) ? [...prev] : ['', '', '', '', ''];
        next[0] = frame;
        return next;
      });
    }
    if (setOmniRefPreviews) {
      setOmniRefPreviews(prev => {
        const next = Array.isArray(prev) ? [...prev] : ['', '', '', '', ''];
        next[0] = frame;
        return next;
      });
    }
    if (showToast) showToast("Extracted frame set as Style Reference Image!", "success");
    setLightboxItem(null);
  };

  return {
    gridImgRef,
    gridContainerRef,
    videoElRef,
    isExtractingFrame,
    overlayStyle,
    isVideoBuffering,
    isImageLoading,
    setIsImageLoading,
    isPlaying,
    showPlayPauseIndicator,
    isGridActive,
    showEditStoryModal,
    setShowEditStoryModal,
    storyEditInstruction,
    setStoryEditInstruction,
    isEditingStory,
    togglePlayPause,
    updateOverlay,
    handleCellClick,
    captureFrameFromVideo,
    handleSetAsStartFrame,
    handleSetAsEndFrame,
    handleExtractScreenshotToGallery,
    handleUseAsOmniRefVideo,
    handleExtendScene,
    handleRemixScene,
    handleAddPromptToStudio,
    handleUseAsStyleReference,
    handleEditStory
  };
}
